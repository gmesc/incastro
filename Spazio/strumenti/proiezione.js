// Nel modulo della scena, con la stessa proiezione del raycaster.
  const pins=document.getElementById('pins'), keys=document.getElementById('bayKeys')
  const quotes=document.getElementById('measurements'), outline=pins.querySelector('svg')
  host.append(pins,quotes)
  function labelQuote(k,x,y,deg){
    const b=quotes.children[k]
    if(x<8||y<8||x>width-8||y>height-8)return
    b.hidden=false
    b.style.left=x+'px';b.style.top=y+'px'
    b.style.transform='translate(-50%,-50%) rotate('+deg+'deg)'
    const val=fmt(p['whd'[k]])
    if(b.textContent!==val)b.textContent=val
    b.setAttribute('aria-label',b.title+' · '+val+' mm')
  }
  function projectBays(){
    for(const key of quotes.children)key.hidden=true
    const normal=new V(0,0,1).applyQuaternion(cam.quaternion)
    pins.hidden=!!sel||flags.explode||flags.xray||normal.z<.4||!!drag
    if(pins.hidden)return
    // Le maniglie si ritirano se il vano proiettato diventa troppo stretto.
    const slots=m.openings.map(({x,width:w},i)=>{
      const y=p.base+p.t,z=p.bays[i].doors&&!flags.open?p.t:0
      const at=(x,y)=>project(new V(x,y,z))
      const corners=[at(x,y+m.H),at(x+w,y+m.H),at(x+w,y),at(x,y)]
      const [cx,cy]=at(x+w/2,y+m.H)
      const spanX=Math.abs(corners[0][0]-corners[1][0])
      const spanY=Math.abs(corners[0][1]-corners[3][1])
      return {corners,cx,cy:cy+Math.min(spanY*.5,Math.max(27,Math.min(spanY*.11,52))),spanX,spanY}
    })
    let d='',marks=''
    slots.forEach(({corners,cx,cy,spanX,spanY},i)=>{
      const el=keys.children[i]
      if(!el)return
      el.hidden=spanX<31||spanY<44||cx<14||cy<16||cx>width-14||cy>height-16
      el.style.left=cx+'px';el.style.top=cy+'px'
      if(el.getAttribute('aria-pressed')!=='true')return
      d='M'+corners.join('L')+'Z'
      for(const [j,point] of corners.entries()){
        const end=q=>{
          const dx=q[0]-point[0],dy=q[1]-point[1]
          const l=Math.min(14/Math.hypot(dx,dy),.24)
          return [point[0]+dx*l,point[1]+dy*l]
        }
        marks+='M'+end(corners[(j+3)%4])+'L'+point+'L'+end(corners[(j+1)%4])
      }
    })
    outline.children[0].setAttribute('d',d)
    outline.children[1].setAttribute('d',marks)
    outline.children[2].setAttribute('d',marks)
  }
  let lastDimensions
  // La cornice dipende solo dal formato di schermo. Il pannello può muoversi
  // liberamente senza diventare un riferimento per la camera.
  const toolbox=document.getElementById('toolbox')
  let quoteRight=false
  function gapMM(){
    return height<380?19:width<520?26:width<1000?33:38
  }
  function frameModel(size){
    const layout=getComputedStyle(toolbox)
    const bottom=layout.flexDirection==='column-reverse'
    const gap=flags.dims&&!flags.explode?gapMM():0
    const short=height<380
    const edge=bottom?10:parseFloat(getComputedStyle(document.getElementById('cam')).left)
    const panel=bottom?0:parseFloat(layout.maxWidth)
    const mx=bottom?gap+22:edge+panel+14
    const my=bottom?clamp(height*.21,78,194)+edge+gap+15:
      (short?52:edge+56)+gap
    cam.zoom=fitZoom=Math.min(Math.max(74,width-2*mx)/size.x,Math.max(64,height-2*my)/size.y)
    const freeX=Math.floor((width-size.x*fitZoom)/2)
    const freeY=Math.floor((height-size.y*fitZoom)/2)
    // In verticale la bolla cresce dal basso. Negli altri casi usa la
    // colonna a sinistra e, se serve, lascia la quota d'altezza a destra.
    const room=freeX-edge-14
    const below=Math.max(72,freeY-gap-15-edge)
    toolbox.style.setProperty('--flyout-height',below+'px')
    toolbox.toggleAttribute('data-low',bottom&&below<164)
    quoteRight=!bottom&&room<panel+gap+14
  }

  // Una sola mappa per la selezione e per la vista 3D. La mappa attiva
  // sostituisce la precedente per limitare la memoria video.
  let coating,materialKey
  function coat(mat,selected){
    if(materialKey!==p.mat){
      coating?.dispose()
      coating=null
      materialKey=p.mat
      const img=document.querySelector('#finishes [data-wood="'+p.mat+'"] img')
      const init=()=>{
        if(img!==document.querySelector('#finishes [data-wood="'+p.mat+'"] img')||coating||!img.naturalWidth)return
        coating=new T.Texture(img)
        coating.colorSpace=T.SRGBColorSpace
        coating.wrapS=coating.wrapT=T.MirroredRepeatWrapping
        coating.anisotropy=Math.min(8,r.capabilities.getMaxAnisotropy())
        coating.needsUpdate=true
      }
      if(img.complete)init()
      else img.addEventListener('load',()=>{init();select(sel)},{once:true})
    }
    const map=selected?null:coating
    if(!!mat.map!==!!map)mat.needsUpdate=true
    mat.map=map
    mat.color.set(selected?'#46bdf6':map?0xffffff:mats[p.mat][1])
  }
  // Sul bordo a vista del multistrato alterna le facce delle impiallacciature.
  // La densità è indicativa. Alle scale piccole sfuma nel colore medio per
  // evitare lo sfarfallio delle linee durante la rotazione.
  function birchEdges(shader){
    shader.vertexShader='attribute float ply; varying float vPly;\n'+
      shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n vPly=ply;')
    shader.fragmentShader='varying float vPly;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    #ifdef USE_MAP
      float sizePx=fwidth(vPly);
      if(vPly>0.5){
        float contrast=1.0-smoothstep(0.50,1.52,sizePx);
        float layer=0.5+0.5*sin(3.14159265*vPly)*contrast;
        float line=1.0-smoothstep(0.015,0.10+min(0.4,sizePx*0.45),abs(fract(vPly+0.5)-0.5));
        line*=1.0-smoothstep(0.25,0.82,sizePx);
        diffuseColor.rgb*=mix(vec3(1.0,0.98,0.95),vec3(0.62,0.50,0.42),layer)*(1.0-0.25*line);
      }
    #endif`)
  }
