import {Vector3 as V,MathUtils} from 'three'
import {fmt} from './misure.js'
import {spaceBounds,zoneAt} from './spazi.js'
import {inset,frontThickness} from './posa.js'
const {clamp}=MathUtils

// Solo il modello singolo possiede strumenti e quote editabili.
export function proiezione(host,cam,project,state){
  const pins=document.getElementById('pins'), keys=document.getElementById('bayKeys')
  const quotes=document.getElementById('measurements'), outline=pins.querySelector('svg')
  const workspace=document.getElementById('workspace')
  // Il vano risponde al puntatore nel modo «vani» del percorso; fuori dal percorso, con lo strumento Ripiani.
  const selecting=()=>{
    const {aim}=state()
    return (aim==='vani'||aim==='misure'&&workspace.dataset.tool==='shelves'&&!workspace.hasAttribute('data-percorso'))&&!workspace.classList.contains('expanded')
  }
  function frontZ(p,i,j,flags){
    const b=p.bays[i],z=zoneAt(b,j)
    return z&&!flags.open&&!inset(b,z.doors?'door':'drawer')?frontThickness(p,z.doors?'door':'drawer'):0
  }
  // Intersezione con il piano di ogni apertura. I frontali possono essere
  // a filo o sporgenti anche nello stesso vano. Le coste restano trascinabili.
  function spaceAt(ray){
    if(!selecting()||ray.direction.z>-.4)return
    const {m,p,flags,piece,aim}=state()
    // Nel modo «vani» il vano si sceglie anche a frontali nascosti, come negli Interni.
    if(piece||p.builtin||flags.open&&aim!=='vani'||flags.aperture||flags.install||flags.section||flags.explode||flags.xray)return
    for(const [bay,{x,width,ys}] of m.openings.entries()){
      for(let j=0;j<=ys.length;j++){
        const z=frontZ(p,bay,j,flags)
        const point=ray.at((z-ray.origin.z)/ray.direction.z,new V())
        if(point.x<x||point.x>x+width)continue
        const {low,high}=spaceBounds(p,ys,j,j,bay)
        if(low<=point.y&&point.y<=high)return {bay,space:j}
      }
    }
  }
  // Contorno sullo schermo di uno spazio, o del vano intero con `space` negativo.
  function spaceCorners(bay,space){
    const {m,p,flags}=state(),o=m.openings[bay]
    if(!o)return null
    const {x,width:w,ys,y=p.base+p.t,height=m.H}=o,part=space>=0&&space<=ys.length
    const {low,high}=part?spaceBounds(p,ys,space,space,bay):{low:y,high:y+height}
    const z=part?frontZ(p,bay,space,flags):p.bays[bay].doors&&!flags.open?p.frontT||p.t:0
    return [[x,high],[x+w,high],[x+w,low],[x,low]].map(([u,v])=>project(new V(u,v,z)))
  }
  host.append(pins,quotes)
  function labelQuote(k,x,y,deg){
    const {width,height,p}=state(),b=quotes.children[k]
    if(x<8||y<8||x>width-8||y>height-8)return
    b.hidden=false
    b.style.left=x+'px';b.style.top=y+'px'
    b.style.transform='translate(-50%,-50%) rotate('+deg+'deg)'
    const val=fmt(p['whd'[k]])
    if(b.textContent!==val)b.textContent=val
    b.setAttribute('aria-label',b.title+' · '+val+' mm')
  }
  function projectBays(onlyOutline=false){
    if(!onlyOutline)for(const key of quotes.children)key.hidden=true
    const {width,height,m,p,flags,sel,drag,piece}=state()
    if(piece||flags.section||flags.install||flags.aperture){pins.hidden=true;return}
    const normal=new V(0,0,1).applyQuaternion(cam.quaternion)
    pins.hidden=!!sel||flags.explode||flags.xray||normal.z<.4||!!drag
    if(pins.hidden)return
    // Le maniglie si ritirano se il vano proiettato diventa troppo stretto.
    const slots=m.openings.map(({x,width:w,y=p.base+p.t,height=m.H},i)=>{
      const z=p.bays[i].doors&&!flags.open?p.frontT||p.t:0
      const at=(x,y)=>project(new V(x,y,z))
      const corners=[at(x,y+height),at(x+w,y+height),at(x+w,y),at(x,y)]
      const [cx,cy]=at(x+w/2,y+height)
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
      const space=Number(outline.dataset.space),{x,width:w,ys}=m.openings[i]
      if(selecting()&&space>=0&&space<=ys.length){
        const {low,high}=spaceBounds(p,ys,space,space,i)
        const z=frontZ(p,i,space,flags),at=(x,y)=>project(new V(x,y,z))
        corners=[at(x,high),at(x+w,high),at(x+w,low),at(x,low)]
      }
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
  // La cornice dipende solo dal formato di schermo. Il pannello può muoversi
  // liberamente senza diventare un riferimento per la camera.
  const toolbox=document.getElementById('toolbox')
  let quoteRight=false
  function gapMM(){
    const {width,height}=state()
    return height<380?19:width<520?26:width<1000?33:38
  }
  function frameModel(size){
    const {width,height,flags}=state()
    const layout=getComputedStyle(toolbox)
    const bottom=layout.flexDirection==='column-reverse'
    const gap=flags.dims&&!flags.explode?gapMM():0
    const short=height<380
    const edge=bottom?10:parseFloat(getComputedStyle(document.getElementById('cam')).left)
    // Il percorso ha già una colonna o una riga propria. Riservare anche
    // lo spazio della vecchia bolla nascosta riduceva il mobile due volte.
    const embedded=layout.display==='none'
    const panel=bottom||embedded?0:parseFloat(layout.maxWidth)
    const mx=bottom?gap+22:edge+(embedded?gap:panel)+14
    const my=bottom&&!embedded?clamp(height*.21,78,194)+edge+gap+15:
      (short?52:edge+(bottom?45:56))+gap
    const fitZoom=Math.min(Math.max(74,width-2*mx)/size.x,Math.max(64,height-2*my)/size.y)
    const freeX=Math.floor((width-size.x*fitZoom)/2)
    const freeY=Math.floor((height-size.y*fitZoom)/2)
    // In verticale la bolla cresce dal basso. Negli altri casi usa la
    // colonna a sinistra e, se serve, lascia la quota d'altezza a destra.
    const room=freeX-edge-14
    const below=Math.max(72,freeY-gap-15-edge)
    toolbox.style.setProperty('--flyout-height',below+'px')
    toolbox.toggleAttribute('data-low',bottom&&below<164)
    quoteRight=!bottom&&room<panel+gap+14
    return fitZoom
  }

  return {projectBays,spaceAt,spaceCorners,labelQuote,frameModel,gapMM,get right(){return quoteRight}}
}
