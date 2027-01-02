import {handleDrag3D} from './maniglie-drag3d.js'
import {jointAlerts} from './segnali-giunti.js'
import {frontAt,bayTarget} from './frontali-composizione.js'
import {rowLevels,shelfT} from './struttura.js'
import {attachHandle} from './maniglie3d.js'
import {studioCamera} from './render/camera.js'
import {finishMaps,studioLighting} from './render/look.js'
import {roomOverlay,markOverlap,previewStep,trialTenons,stepBounds,entryDistance} from './verifica3d.js'
import {proiezione} from './proiezione.js'
import {holeLabels} from './ispezione.js'
import {superfici,birchEdges,tintedMDF,coated} from './superfici.js'
import {panelCache} from './engine/panels.js'
import {attachDetails} from './engine/detail-solids.js'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {mats,fmt,round} from './mobile.js'
import {tenonGeometry} from './incastri.js'
import {faceCamera} from './sezione.js'
import {views,coordinate,onCap,sliceModel} from './viste.js'
import {sectionRenderer} from './sezione3d.js'
import {allPockets,panelFeatures,frontPart} from './ferramenta.js'
import {applianceMeshes,movingDoors} from './cucina3d.js'
import {openings,hardwareMeshes,finish} from './ferramenta3d.js'
import {movement,travelBox,fittingFrame} from './movimento3d.js'
import {putConnectors,kitDetail} from './kit3d.js'
import {explodedOffsets,betweenPanels} from './esploso.js'
import {mountMeshes,wallMarkers} from './sospensione3d.js'
import {rearHit,rearCorners} from './retro.js'

const V=T.Vector3,clamp=(a,l,h)=>Math.max(l,Math.min(h,a))
// Cursore a secchiello del modo «colore»; `copy` dove l'immagine non è ammessa.
const bucket='url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" stroke="#113d59" stroke-width="1.6" stroke-linejoin="round">'+
  '<path fill="#fff" d="M10.5 3.5 19 12l-6.5 6.5a2 2 0 0 1-2.8 0L4.5 13.3a2 2 0 0 1 0-2.8z"/><path fill="#0ba4e8" d="M20.5 15.5s1.5 2 1.5 3.2a1.5 1.5 0 0 1-3 0c0-1.2 1.5-3.2 1.5-3.2z"/></svg>')+'") 4 20,copy'

// Campione di legno procedurale, venatura parallela all'asse U. L'onda
// principale viene curvata localmente per simulare il taglio tangenziale.
export function wood(){
  let seed=7109
  const random=()=>((seed=Math.imul(16807,seed)>>>0)/4294967296)
  const data=Float32Array.from({length:65536},()=>random()-.5)
  const mix=(a,b,v)=>a+(b-a)*v*v*(3-2*v)
  function noise(x,y){
    const X=Math.floor(x),Y=Math.floor(y)
    const get=(a,b)=>data[(a&255)+(b&255)*256]
    return mix(mix(get(X,Y),get(X+1,Y),x-X),mix(get(X,Y+1),get(X+1,Y+1),x-X),y-Y)
  }
  const w=1536,h=768, canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const ctx=canvas.getContext('2d'), img=ctx.createImageData(w,h)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const s=x/w,t=y/h
    const j=t+noise(s*2,t*5)*.044+noise(s*7,t*17)*.004+noise(s*18,t*31)*.001
    const dx=s-.55,dy=j-.29,dy2=j-.75
    const ring=j+Math.sin(dx*5+1)*.041*Math.exp(-dy*dy*90)+.057*Math.cos(s*6)*Math.exp(-dy2*dy2*110)
    const q=(ring+noise(s*4,ring*26)*.01)*90
    const layer=noise(s*3,q*.32)*.14+noise(s*3,q*1.4)*.10
    const fiber=noise(s*56,j*512)
    const pores=Math.max(0,noise(s*120,j*790)-.21)*.31
    const f=clamp(.922+layer+.082*fiber+.05*(random()-.5)-pores-.073*Math.pow(Math.abs(Math.sin(q*Math.PI)),10),.57,1.0)
    let k=(y*w+x)*4
    img.data[k++]=255*f;img.data[k++]=255*f**1.15;img.data[k++]=255*f**1.32;img.data[k]=255
  }
  ctx.putImageData(img,0,0)
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping;tex.anisotropy=8
  return tex
}
function shadow(){
  const c=document.createElement('canvas')
  c.width=c.height=512
  const ctx=c.getContext('2d')
  for(const [blur,alpha] of [[48,.15],[20,.15],[6,.22]]){
    ctx.fillStyle='rgba(40,31,17,'+alpha+')'
    ctx.filter='blur('+blur+'px)'; ctx.fillRect(90,90,332,332)
  }
  return new T.CanvasTexture(c)
}
export function scene3D(host,pick,onOrbit,onMove,handles){
  const canvas=document.createElement('canvas')
  const options={alpha:true,preserveDrawingBuffer:true}
  const context=canvas.getContext('webgl2',{...options,antialias:true})||canvas.getContext('webgl2',options)
  if(!context)throw Error('WebGL 2 non disponibile')
  const r=new T.WebGLRenderer({...options,canvas,context,antialias:context.getContextAttributes()?.antialias})
  r.localClippingEnabled=true
  canvas.setAttribute('aria-label','Vista 3D del mobile. Trascina per ruotare e scorri per ingrandire.')
  host.prepend(canvas)
  const dims=host.querySelector('#dimensions,[data-dims]'),axes=host.querySelector('#axes,[data-axes]')
  r.setPixelRatio(Math.min(2,devicePixelRatio||1))
  const cam=new T.OrthographicCamera(-1,1,1,-1,.1,150000)
  const controls=new OrbitControls(cam,canvas)
  controls.enablePan=true;controls.zoomToCursor=true
  controls.minZoom=.001; controls.maxZoom=24
  const scene=new T.Scene(),root=new T.Group(),ray=new T.Raycaster()
  const keyLight=new T.DirectionalLight(0xffffff,1.8)
  keyLight.position.set(3,5,4)
  const hemi=new T.HemisphereLight(0xfff8ed,0xbabcca,1.8)
  scene.add(root,keyLight,hemi)
  const relief=finishMaps()
  let studio,lens,disposed=false
  function activeCamera(){
    if(!flags.realistic||!flags.perspective)return cam
    lens=studioCamera(cam,controls.target,true,lens)
    return lens
  }
  const sh=shadow(),cut=sectionRenderer(scene)
  let piece=null,animation,labels,closedBox,travelKey='',followFitting=false
  let p,m,sel='',width,height,center,span,flags={},box,down,auto=true,front=false,drag=null
  // Modo di puntamento deciso dal percorso: misure, vani, giunti, colore, vista.
  // Vive fuori da `flags`, che `update` sostituisce a ogni ridisegno. Sezione,
  // esploso, trasparenza, montaggio e pezzo isolato prevalgono come sempre;
  // con l'elenco dei componenti aperto i clic sono suoi.
  let aimMode='misure',aimKeep='',onPaint=null
  // Bozza del secchiello: per codice del pezzo, la vernice da mostrare al posto di quella del progetto.
  let draftCoats=null
  // Spazi scelti per un frontale su più vani: un contorno ciascuno, sulla bocca del vano.
  let spotList=[]
  const aiming=()=>flags.install||flags.section||flags.explode||flags.xray||flags.assembly||flags.drawPins||piece||kitGroup||
    host.hasAttribute('data-components')?'misure':aimMode
  const gripsOn=()=>aiming()==='misure'||aiming()==='vani'&&aimKeep==='maniglie'
  const guide=document.createElement('div')
  if(onMove)guide.id='guide';guide.hidden=true;host.append(guide)
  const project=pos=>{
    const q=pos.clone().project(cam)
    return [(q.x+1)*width/2,(1-q.y)*height/2]
  }
  // Dimensioni, inquadratura e selezione possono cambiare nello stesso evento.
  // Disegna una sola volta, con lo stato definitivo.
  const overlay=host.id==='host'?proiezione(host,cam,project,()=>({width,height,p,m,sel,flags,drag,piece,aim:aiming()})):null
  const alerts=handles?jointAlerts(host):null
  const panels=panelCache()
  const coat=superfici(r,draw)
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault()
    if(disposed)return
    const msg=document.createElement('p')
    msg.dataset.contextLost='';msg.setAttribute('role','status')
    msg.textContent='Vista 3D sospesa. Il progetto è ancora disponibile. Attendo il ripristino della grafica.'
    host.append(msg)
    animation?.stop()
  })
  canvas.addEventListener('webglcontextrestored',()=>{
    if(disposed)return
    host.querySelector('[data-context-lost]')?.remove()
    if(p)draw()
  })
  let fitZoom=1,lastDimensions,lastDetail,scheduled=false
  let measureDraw,original,activeArticles,spotted=false
  // Mantieni vivi i programmi WebGL finché i materiali della nuova scena
  // non li hanno acquisiti. Smaltire prima l'ultimo riferimento costringe
  // il driver a ricompilare anche gli shader invariati a ogni movimento.
  const retired=new Set()
  function releaseMaterials(){
    for(const material of retired)material.dispose()
    retired.clear()
  }
  function draw(){
    if(disposed||scheduled)return
    scheduled=true
    queueMicrotask(render)
  }
  let lastOrientation
  function drawAxes(){
    if(lastOrientation?.equals(cam.quaternion))return
    lastOrientation=cam.quaternion.clone()
    const a=cam.quaternion.clone().invert()
    axes.innerHTML=['X','Y','Z'].map((txt,i)=>{
      const q=new V().setComponent(i,1).applyQuaternion(a)
      const color=i===0?'var(--accento)':'#223a48'
      return '<g stroke="'+color+'"><path stroke-width="1.6" d="M36 36l'+q.x*22+' '+(-q.y*22)+'"/><text x="'+(36+q.x*30)+'" y="'+(39-q.y*30)+'" stroke="none" fill="'+color+'" font-weight="600" font-size="10" text-anchor="middle">'+txt+'</text></g>'
    }).join('')+'<circle cx="36" cy="36" r="2.4" fill="#59615b"/>'
  }
  function render(){
    scheduled=false
    // ResizeObserver tiene aggiornato il riquadro. Evita un ricalcolo
    // sincrono del layout a metà della scrittura di una quota.
    if(disposed||!p||r.getContext().isContextLost())return releaseMaterials()
    const visible=original?width&&height:host.clientWidth
    if(!visible)return releaseMaterials()
    try{r.render(scene,activeCamera())}
    finally{releaseMaterials()}
    measureDraw?.({width,height,model:m,flags,zoom:cam.zoom,point:(v,id)=>{
      const at=new V(...v),matrix=animation?.transforms.get(id)
      return project(matrix?at.applyMatrix4(matrix):at)
    }})
    flags.drawPins?.(position=>project(new V(...position)),width,height)
    alerts?.draw(m,position=>project(new V(...position)),width,height,
      flags.hideWarnings||original||drag||piece||flags.realistic||flags.install||flags.explode||flags.section||pulls?.group?.active(),!!flags.jointPins)
    drawAxes()
    dims.innerHTML=''
    if(flags.target&&!pulls?.group?.active()&&!flags.aperture&&cam.position.z>controls.target.z){
      const {x,y,z,w,h}=flags.target
      const points=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(([u,v])=>project(new V(u,v,z)).join(',')).join(' ')
      dims.innerHTML='<polygon data-active-vano points="'+points+'" fill="#0ba4e80d" stroke="#0684ba" stroke-width="2.25" stroke-linejoin="round"/>'
    }
    if(spotList.length&&!pulls?.group?.active()&&!flags.aperture&&!piece&&cam.position.z>controls.target.z)dims.innerHTML+=spotList.map(({x,y,z,w,h,tone})=>
      '<polygon data-spot-vano="'+(tone||'')+'" points="'+[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(([u,v])=>project(new V(u,v,z)).join(',')).join(' ')+
      '" fill="'+(tone?'#f59e0b24':'#0ba4e824')+'" stroke="'+(tone?'#b4640f':'#0684ba')+'" stroke-width="1.75" stroke-linejoin="round"'+(tone?' stroke-dasharray="6 4"':'')+'/>').join('')
    if(overlay){
      const scale=document.getElementById('scale'),percent=Math.round(cam.zoom/fitZoom*100)+'%'
      if(scale.textContent!==percent)scale.textContent=percent
      overlay.projectBays()
    }
    if(labels)labels.draw(dims,h=>{
      const point=new V(...h.point),transform=animation?.transforms.get(h.part)
      return project(transform?point.applyMatrix4(transform):point)
    },width,document.getElementById('modelExtra').offsetTop,flags.mountLabels!==false)
    if(pulls?.group?.active()||host.hasAttribute('data-measuring')||!flags.dims||flags.install||flags.explode||animation?.running||flags.aperture&&!piece&&!flags.section&&!flags.open)return
    const mid=project(center)
    // Trova, per ciascuna quota, lo spigolo esterno più distante dal centro.
    const lo=box.min.clone(),hi=box.max.clone()
    if(flags.section){
      const f=flags.frame
      ;(f.sign>0?lo:hi).setComponent(f.axis,coordinate(f,flags.slice))
    }
    const pts=Array.from({length:8},(_,i)=>project(new V(i&1?hi.x:lo.x,i&2?hi.y:lo.y,i&4?hi.z:lo.z)))
    const lines=[]
    for(let k=0;k<3;k++){
      const mask=1<<k,dx=pts[mask][0]-pts[0][0],dy=pts[mask][1]-pts[0][1],l=Math.hypot(dx,dy)
      if(l<32)continue
      let nx=-dy/l,ny=dx/l
      const vertical=k===1||Math.abs(ny)<.015
      if(vertical?(overlay?.right?nx<0:nx>0):ny<0){nx*=-1;ny*=-1}
      const dist=q=>(q[0]-mid[0])*nx+(q[1]-mid[1])*ny
      let start=pts[0]
      pts.forEach((pt,i)=>{if(!(i&mask)&&dist(pt)>dist(start)+.0001)start=pt})
      // In proiezione ortogonale ometti le quote collineari.
      if(lines.some(t=>Math.abs(t[0]*ny-t[1]*nx)<.015))continue
      lines.push([nx,ny])
      const gap=overlay?overlay.gapMM():width<480?22:34
      const x=start[0]+gap*nx,y=start[1]+gap*ny
      const ext=(x,y)=>'M'+(x-nx*(gap-5))+' '+(y-ny*(gap-5))+'l'+nx*(gap+1)+' '+ny*(gap+1)
      const tick=(x,y)=>'M'+(x-nx*4-dx/l*2)+' '+(y-ny*4-dy/l*2)+'l'+(nx*8+dx/l*4)+' '+(ny*8+dy/l*4)
      let deg=Math.atan2(dy,dx)*180/Math.PI
      if(deg>90)deg-=180
      if(deg< -90)deg+=180
      if(!piece&&!flags.section)overlay?.labelQuote(k,x+dx/2,y+dy/2,deg)
      dims.innerHTML+='<g stroke="#56645f" fill="none"><path opacity=".52" d="'+ext(x,y)+ext(x+dx,y+dy)+'"/><path d="M'+x+' '+y+'l'+dx+' '+dy+tick(x,y)+tick(x+dx,y+dy)+'"/></g><text transform="translate('+(x+dx/2)+' '+(y+dy/2)+') rotate('+deg+')" y="4.5" text-anchor="middle">'+(flags.section&&k===flags.frame.axis?'Residuo ':'')+fmt(hi.getComponent(k)-lo.getComponent(k))+'</text>'
    }
  }
  function fit(dir,reset=true){
    if(dir)pulls?.cancel()
    followFitting=false
    if(dir)front=dir==='front'
    if(!p||!width||!host.clientWidth)return
    const v=dir?new V(...(piece?faceCamera(piece,dir,flags.soloSide):views[dir]||views.iso)):cam.position.clone().sub(controls.target)
    if(!v.x&&!v.z)v.z=flags.soloSide==='under'&&dir==='face'?-1e-6:1e-6
    if(!v.lengthSq())v.fromArray(views.iso)
    if(reset){controls.target.copy(center);cam.position.copy(center).addScaledVector(v.normalize(),span*4)}
    cam.lookAt(controls.target)
    const bounds=new T.Box3(),inverse=cam.quaternion.clone().invert()
    for(let i=0;i<8;i++){
      const a=box.min,b=box.max
      bounds.expandByPoint(new V(i&1?b.x:a.x,i&2?b.y:a.y,i&4?b.z:a.z).sub(center).applyQuaternion(inverse))
    }
    const docked=host.hasAttribute('data-cm-dock')&&(width<540||height<480)
    const size=bounds.getSize(new V()),margin=docked?30:flags.dims&&!flags.explode?(width<480?78:128):65
    const verticalSpace=docked?4:piece||flags.section?218:flags.preview?6:95
    const zoom=overlay&&!piece&&!flags.section&&!docked?overlay.frameModel(size):Math.min(Math.max(90,width-margin)/size.x,Math.max(85,height-verticalSpace-margin)/size.y)
    controls.minZoom=Math.min(.001,zoom*.4)
    cam.far=Math.max(150000,span*8)
    cam.zoom=fitZoom=zoom
    cam.updateProjectionMatrix()
    controls.update();draw();auto=true
  }
  function frameSpace(){
    if(flags.install&&height&&width){
      const pad=document.getElementById('modelExtra')?.offsetHeight||0
      cam.setViewOffset(width,height,0,Math.min(height*.14,pad*.5),width,height)
    }else if(cam.view?.enabled)cam.clearViewOffset()
  }
  function resize(){
    if(width===host.clientWidth&&height===host.clientHeight)return
    width=host.clientWidth;height=host.clientHeight
    if(!width||!height)return
    r.setSize(width,height,false)
    cam.left=-width/2;cam.right=width/2;cam.top=height/2;cam.bottom=-height/2
    frameSpace()
    cam.updateProjectionMatrix()
    if(followFitting&&flags.install)focusFitting()
    else if(auto)fit()
    else if(overlay){
      const ratio=cam.zoom/fitZoom
      fit(null,false)
      cam.zoom=clamp(fitZoom*ratio,.02,24)
      cam.updateProjectionMatrix()
      auto=false;draw()
    }else draw()
  }
  function select(id){
    sel=id
    const marked=pulls?.group?.selection()??id
    root.children.forEach(obj=>{
      if(!obj.userData.part)return
      const hit=!piece&&(marked instanceof Set?marked.has(obj.name):obj.name===marked||m.combined&&marked&&obj.name.startsWith(marked+'-'))
      coat(obj.material,obj.userData.mat,hit,flags,obj.userData.tint)
      for(const child of obj.children)if(child.userData.accessory){
        const on=marked instanceof Set?marked.has(child.name):child.name===marked
        child.material.emissive.set(on?'#0084c4':'#000000')
      }
      const edge=obj.children[0].material
      edge.color.set(hit?'#075985':'#45240c');edge.opacity=flags.install?.105:hit||flags.technical?.96:flags.xray?.27:piece?.72:.42
      if(flags.drawPins){
        obj.material.transparent=true
        if(flags.positioning)obj.material.color.set('#aacbd3')
        obj.material.opacity=flags.positioning?.25:hit?.89:.39
        obj.material.depthWrite=!!hit&&!flags.positioning
        edge.opacity=hit?.92:.28
      }
    })
    if(flags.section)cut.update(m,flags.slice,id,flags.frame)
    draw()
  }
  const selection=()=>flags.install?flags.install.places.filter(o=>!flags.mountKey||flags.mountKey===o.key).map(o=>o.part).filter(Boolean):flags.movePart
  function bounds(next){
    box=next
    center=box.getCenter(new V());span=box.getSize(new V()).length()
  }
  function resetTravel(){
    travelKey=''
    bounds(closedBox)
    if(auto)fit()
  }
  function opening(animate,progress){
    if(flags.aperture){pulls?.cancel();pulls?.group?.change(false)}
    if(!animation)return
    const only=selection(),value=(flags.aperture||0)/100
    const key=JSON.stringify(only||'')
    if(value&&key!==travelKey){
      travelKey=key
      bounds(travelBox(m,closedBox,only))
      if(auto)fit()
    }
    animation.to(value,only,animate,(v,done)=>{
      if(done&&!value&&travelKey)resetTravel()
      if(followFitting&&flags.install?.kind==='connector')focusFitting()
      progress?.(Math.round(100*v),done)
    })
  }
  // Ingrandimento nella guida di montaggio. Si riusa il contesto WebGL
  // e si ripristina lo stesso passaggio alla chiusura del dettaglio.
  let kitGroup,activeKit,poseKit
  function releaseKit(){
    if(!kitGroup)return
    kitGroup.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
    scene.remove(kitGroup)
    kitGroup=activeKit=poseKit=null
    root.visible=true
  }
  function inspectKit(kit,amount,index=-1,frame=false){
    if(activeKit!==kit){
      releaseKit()
      activeKit=kit;kitGroup=new T.Group()
      poseKit=kitDetail(kitGroup,kit)
      root.visible=false;scene.add(kitGroup)
      frame=true
    }
    if(frame){
      poseKit(1)
      bounds(new T.Box3().setFromObject(kitGroup))
      fit('iso')
    }
    poseKit(amount,index)
    draw()
  }
  // Le bozze sostituiscono le geometrie della scena senza entrare nella
  // cronologia. L'inquadratura è quella in cui è iniziato il gesto.
  function preview(draft){
    if(draft){
      original??={p,m,flags,sel,articles:activeArticles}
      const options={...original.flags,target:null}
      if(draft.reveal!=null)Object.assign(options,{open:draft.reveal,aperture:0,movePart:'',targets:null})
      update(draft.view,draft.model,options,activeArticles,true)
      select(draft.selected??original.sel)
    }else if(original){
      const start=original
      original=null
      update(start.p,start.m,start.flags,start.articles,true)
      select(start.sel)
    }
  }
  function update(project,model,options,articles=new Map(),trial=false){
    if(!trial){original=null;activeArticles=articles}
    pulls?.cancel()
    releaseKit()
    animation?.stop()
    animation=null
    travelKey=''
    const first=!p||!!piece&&!options.single,previous=box
    p=project;m=model;flags=options
    labels?.clear()
    labels=holeLabels(host,flags.install?.places.find(o=>o.key===flags.mountKey))
    frameSpace()
    piece=m.parts.find(o=>o.id===flags.single)
    root.traverse(obj=>{
      if(!panels.owns(obj.geometry))obj.geometry?.dispose()
      if(obj.material)retired.add(obj.material)
      if(obj.isInstancedMesh)obj.dispose()
    })
    root.clear()
    panels.begin()
    const offsets=flags.explode?explodedOffsets(m,p):null
    const spread=flags.explode?Math.min(p.h,p.w)*.16:0
    const assembled=!piece&&!flags.explode&&!flags.section&&!flags.open
    const ghost=!!flags.install||flags.xray
    const moving=assembled&&flags.aperture
    const mobile=[]
    m.parts.forEach((o,i)=>{
      if(piece?o!==piece:(o.role==='door'||o.drawer)&&flags.open&&!flags.section)return
      const detail=!!piece||flags.assembly||flags.explode||flags.xray||flags.section
      const cuts=detail||flags.install||m.holesByPart?.[o.id]||m.connectors?.byPart?.[o.id]?allPockets(m,o.id):[]
      const milled=cuts.length||o.recess||o.notches?.length||o.cutouts?.length?cuts:null
      const {geo,edges}=panels.panel(p,m,o,i,detail||!!o.drawer||o.role==='door',milled,flags.realistic,draftCoats?draftCoats.get(o.id)||null:o.paint)
      const material=o.mat||p.mat
      const mat=flags.realistic?new T.MeshStandardMaterial({color:0xffffff,roughness:.6}):new T.MeshBasicMaterial({vertexColors:true,color:mats[material][1],transparent:!!ghost,opacity:flags.install?.067:flags.xray?.13:1,depthWrite:!ghost})
      if(geo.hasAttribute('ply')&&!ghost)mat.onBeforeCompile=birchEdges
      else if(o.tint&&material==='mdf')mat.onBeforeCompile=tintedMDF
      if(geo.hasAttribute('coat')&&!ghost)coated(mat,geo.userData.zones)
      if(flags.realistic)relief.add(mat,material,document.querySelector('#finishes [data-wood="'+material+'"] img'),draw)
      const mesh=new T.Mesh(geo,mat)
      mesh.userData.tint=o.tint
      // La vernice mostrata (bozza compresa): chi rifà la geometria del pezzo la ritrova qui.
      mesh.userData.coat=draftCoats?draftCoats.get(o.id)||null:o.paint
      mesh.position.fromArray(o.xyz.map((v,k)=>v+o.size[k]/2));mesh.name=o.id;mesh.userData.part=true;mesh.userData.mat=material
      if(o.drawer||o.role==='door'||o.travel||o.moveWith)mobile.push(mesh)
      if(flags.explode)mesh.position.add(offsets.panels.get(o.id))
      mesh.add(new T.LineSegments(edges,new T.LineBasicMaterial({transparent:true,depthWrite:false})))
      if(o.operations&&!flags.install)attachDetails(mesh,o)
      if(o.handle&&!piece&&!flags.section&&!flags.install)attachHandle(mesh,o)
      if(o.bevel==='top')wallMarkers(mesh,o,m)
      root.add(mesh)
    })
    panels.finish()
    if(flags.explode||flags.xray||flags.section||flags.install?.kind==='peg'||flags.dominoOnly?.size){
      // Una sola chiamata di disegno per formato e orientamento. Gli
      // identificatori delle istanze rinviano alle righe di tracciatura.
      const kinds=new Map()
      for(const o of m.tenons){
        if(flags.dominoOnly&&!flags.dominoOnly.has(o.joint))continue
        if(flags.install&&(articles.get(o.id)!==flags.install||flags.mountKey&&flags.mountKey!==o.id))continue
        const key=[o.d,o.length,o.axis,o.run??2].join('/')
        if(!kinds.has(key))kinds.set(key,[])
        kinds.get(key).push(o)
      }
      for(const list of kinds.values()){
        const mesh=new T.InstancedMesh(tenonGeometry(list[0]),
          new T.MeshStandardMaterial({roughness:.7}),list.length)
        mesh.userData.tenons=list
        for(const [index,o] of list.entries()){
          const center=new V(...o.center)
          if(flags.explode){
            const j=m.joints[o.joint]
            center.add(betweenPanels(offsets,j.edge,j.face))
          }
          mesh.setMatrixAt(index,new T.Matrix4().makeTranslation(center))
          const article=articles.get(o.id)
          mesh.setColorAt(index,new T.Color(flags.tint?flags.tint.get(o.id)||'#a08d74':flags.dominoOnly||flags.focus===o.id?'#e87419':article&&!flags.section?finish(article).peg:'#04755c'))
        }
        mesh.instanceMatrix.needsUpdate=true
        root.add(mesh)
      }
    }
    putConnectors(root,m.connectors,flags,offsets)
    const hardware=assembled?hardwareMeshes(root,m,new Map(),flags.technical,articles,flags.install,flags.mountKey):null
    const devices=!piece&&!flags.install&&!flags.explode&&!flags.noDevices&&m.devices?.length?applianceMeshes(root,m,flags):null
    mountMeshes(root,m,flags,spread,articles)
    closedBox=flags.explode||piece?new T.Box3().setFromObject(root):
      new T.Box3(new V(0,m.originY||0,-m.D-m.rear),new V(p.w,p.h+(m.originY||0),p.d-m.D-m.rear))
    if(devices)closedBox.union(new T.Box3().setFromObject(root))
    if(flags.room)roomOverlay(root,m,flags.room)
    if(flags.assembly){trialTenons(root,m);closedBox.expandByScalar(entryDistance(m))}
    if(assembled&&(mobile.length||devices&&movingDoors(m).length)){
      const only=selection()
      animation=movement(m,mobile,moves=>{hardware?.(moves);devices?.(moves)},openings(m,(moving||0)/100,only),draw)
      if(moving)travelKey=JSON.stringify(only||'')
    }
    bounds(travelKey?travelBox(m,closedBox,selection()):closedBox)
    if(flags.realistic){
      studio??=studioLighting(scene,r,keyLight,hemi)
      studio.set(flags.preset||0,closedBox,root,flags.wall)
    }
    if(!flags.realistic&&!flags.explode&&!piece&&!flags.section&&!flags.technical&&!flags.install&&!m.combined){
      const floor=new T.Mesh(new T.PlaneGeometry(p.w*1.6,p.d*1.87),new T.MeshBasicMaterial({map:sh,transparent:true,depthWrite:false}))
      floor.position.set(p.w/2,-1,p.d/2-m.D-m.rear)
      floor.rotation.x=-Math.PI/2;root.add(floor)
    }
    cut.apply(root,!!flags.section)
    pulls?.refresh(m)
    select(sel)
    const detail=piece?.id||flags.install?.id||!!flags.section
    if(!trial&&(first||!box.equals(previous)||lastDimensions!==flags.dims||lastDetail!==detail))fit(first?'iso':null)
    lastDimensions=flags.dims
    lastDetail=detail
  }
  controls.addEventListener('start',()=>{auto=false;followFitting=false})
  controls.addEventListener('change',draw)
  // La normale della faccia toccata orienta la prima quota. Sul fronte
  // restano disponibili anche i gesti storici per ripiani e divisori.
  function cast(e){
    const rect=canvas.getBoundingClientRect()
    ray.setFromCamera(new T.Vector2((e.clientX-rect.left)/width*2-1,1-(e.clientY-rect.top)/height*2),cam)
    return ray.intersectObjects(root.children,false).filter(a=>!flags.section||cut.plane.distanceToPoint(a.point)>=-.001)
  }
  // Pezzo e faccia del primo pannello incontrato dal raggio: `axis` è la
  // normale della faccia (-1 se obliqua), `side` il suo verso.
  function faceOf(first){
    const part=first?.object.userData.part&&first.face&&m.parts.find(o=>o.id===first.object.name)
    if(!part)return null
    const normal=first.face.normal.toArray(),axis=normal.findIndex(v=>Math.abs(v)>.98)
    return {id:part.id,part,axis,side:axis<0?0:Math.sign(normal[axis]),point:first.point.toArray()}
  }
  // Contorno sullo schermo di una faccia di un pezzo.
  function faceCorners(o,axis,side){
    const bit=1<<axis,k=side>0?bit:0,[a,b]=[1,2,4].filter(z=>z!==bit)
    const matrix=animation?.transforms.get(o.id)
    return [k,k+a,k+a+b,k+b].map(mask=>{
      const at=new V(...o.xyz.map((v,i)=>v+(mask&(1<<i)?o.size[i]:0)))
      return project(matrix?at.applyMatrix4(matrix):at).join(',')
    }).join(' ')
  }
  function quoteFace(first,part,face){
    const {axis,side}=faceOf(first)
    const key=part.role==='shelf'?(axis===1?'level':'depth'):
      ['partition','divider'].includes(part.role)?(axis===0?'left':'depth'):
      part.drawer?(axis===2&&part.role==='drawerSide'?'boxDepth':'side'):
      part.role==='base'?'base':part.role==='door'?'frontT':
      ['side','top','bottom','tabletop','wall','lid','leg'].includes(part.role)?['w','h','d'][axis]:''
    if(key)Object.assign(face,{part,key,axis,side})
  }
  // Modo «vani»: risponde il vano. Un frontale vale lo spazio che chiude; ripiani,
  // divisori e separatori restano pezzi solo dove il percorso li tiene vivi.
  function bayHit(results,space,face){
    const first=results.find(a=>a.object.userData.part)
    const part=first&&m.parts.find(o=>o.id===first.object.name)
    const shut=part&&(part.role==='door'||part.drawer)&&part.bay!=null
    let at
    if(!flags.targets)at=space||(overlay&&shut&&first===results[0]&&!p.builtin?{bay:part.bay,space:part.space??-1,front:part.id}:null)
    // Composizione: la bocca di un vano non risponde attraverso un altro modulo.
    else if(!part||!Number.isInteger(part.module))at=frontAt(flags.targets,ray.ray,first?.distance)
    else{
      const own=flags.targets.filter(t=>t.module===part.module)
      at=shut&&own.some(t=>t.bay===part.bay)?{module:part.module,bay:part.bay,space:part.space??0,front:part.id}:frontAt(own,ray.ray)
    }
    // La bocca del vano precede un divisorio visto in profondità.
    // Sulla costa, fuori dalla bocca, resta disponibile la quota del pezzo.
    if(!at){
      if(aimKeep==='interni'&&part&&first===results[0]&&['shelf','partition','divider'].includes(part.role)){
        if(face&&first.face)quoteFace(first,part,face)
        return part.id
      }
      return ''
    }
    // Negli Interni si sceglie il vano intero: gli spazi appartengono ai frontali.
    if(aimKeep!=='interni')return at
    return flags.targets?{module:at.module,bay:at.bay,space:0,whole:true}:{bay:at.bay,space:-1}
  }
  // Contorno sullo schermo del vano indicato da `bayHit`.
  function bayCorners(at){
    // Un vano del retro: la sua bocca sul piano posteriore della cassa.
    if(at?.rear!=null)return rearCorners(m,at.rear).map(v=>project(new V(...v)).join(',')).join(' ')
    if(!at||typeof at!=='object'||at.space==null)return ''
    const o=at.front&&m.parts.find(a=>a.id===at.front)
    const matrix=o&&flags.aperture?animation?.transforms.get(o.id):null
    // Un frontale chiuso vale con i suoi compagni: le due ante, tutta la pila dei cassetti.
    const shut=o&&!matrix?m.parts.filter(a=>a.module===o.module&&a.bay===o.bay&&a.space===o.space&&frontPart(a)):[]
    const mates=shut.length?shut:[o]
    const lo=k=>Math.min(...mates.map(a=>a.xyz[k])),hi=k=>Math.max(...mates.map(a=>a.xyz[k]+a.size[k]))
    const t=o?{x:lo(0),y:lo(1),z:hi(2),w:hi(0)-lo(0),h:hi(1)-lo(1)}:
      !flags.targets?null:at.whole?bayTarget(flags.targets,at.module,at.bay):
      at.w===undefined?flags.targets.find(a=>a.module===at.module&&a.bay===at.bay&&a.space===at.space):at
    if(!t)return overlay?.spaceCorners(at.bay,at.space)?.map(a=>a.join(',')).join(' ')||''
    return [[t.x,t.y+t.h],[t.x+t.w,t.y+t.h],[t.x+t.w,t.y],[t.x,t.y]].map(([u,v])=>{
      const at=new V(u,v,t.z)
      return project(matrix?at.applyMatrix4(matrix):at).join(',')
    }).join(' ')
  }
  function hit(e,face){
    const results=cast(e),mode=aiming()
    const space=overlay?.spaceAt(ray.ray)
    if(kitGroup){
      const hit=ray.intersectObjects(kitGroup.children,false)[0]
      return hit?.object.userData.kitPart||{kit:activeKit.id,id:''}
    }
    if(!flags.install&&!piece&&!flags.section&&!flags.explode&&!flags.xray&&!flags.assembly&&!pulls?.group?.active()&&(onMove||handles)){
      const accessories=root.children.flatMap(o=>o.userData.part?o.children.filter(v=>v.userData.accessory):[])
      const hit=accessories.length?ray.intersectObjects(accessories,false)[0]:null
      // Fuori dalle misure gli accessori rispondono nella loro sezione, oppure finché hanno un avviso.
      if(hit&&hit.distance<=(results[0]?.distance??Infinity)+.01&&(mode==='misure'||mode==='giunti'&&aimKeep==='accessori'||m.detailIssue))
        return {id:hit.object.name,accessory:hit.object.userData.accessory}
    }
    if(mode==='colore'){
      // Ferramenta e ombra a terra non fermano il secchiello: risponde il primo pannello.
      const paint=faceOf(results.find(a=>a.object.userData.part))
      return paint?{paint}:''
    }
    // Negli Interni, a modello ruotato, risponde anche il vano del retro.
    if(mode==='vani')return aimKeep==='interni'&&rearHit(m,ray.ray)||bayHit(results,space,face)
    // Solo vista: in composizione il pezzo dice quale modulo scegliere.
    if(mode==='vista')return m.combined&&results.find(a=>a.object.userData.part)?.object.name||''
    if(mode==='misure')return partHit(results,space,face)
    return jointHit(results)
  }
  function jointHit(results){
    const kit=results.find(a=>a.object.userData.kits)
    if(kit&&(flags.drawPins||flags.xray||kit===results[0]))return kit.object.userData.kits[kit.instanceId]
    const peg=results.find(a=>a.object.userData.tenons)
    if(peg&&(flags.drawPins||flags.xray||peg===results[0]))return peg.object.userData.tenons[peg.instanceId]
    return ''
  }
  function partHit(results,space,face){
    if(face||space){
      const first=results[0],part=first?.object.userData.part&&m.parts.find(o=>o.id===first.object.name)
      if(space&&(!part||!['shelf','partition','divider','drawerSide'].includes(part.role)))return space
      if(face&&part&&first.face)quoteFace(first,part,face)
    }
    if(flags.targets){
      const hit=results.find(a=>a.object.userData.part)
      const part=hit&&m.parts.find(o=>o.id===hit.object.name)
      // Il vano virtuale serve per lo spazio libero davanti alla schiena.
      // Un pannello effettivamente colpito mantiene la propria selezione.
      if(part&&part.role!=='back'&&hit===results[0])return part.id
      const target=frontAt(flags.targets,ray.ray,hit?.distance)
      if(target)return target
    }
    if(flags.assembly){
      const current=results.find(({object:o})=>o.visible&&o.userData.stageKit&&!o.material.depthTest)
      return current?.object.userData.stageKit||''
    }
    if(flags.section&&cut.plane.distanceToPoint(cam.position)<0){
      const point=ray.ray.intersectPlane(cut.plane,new V())
      if(point){
        const f=flags.frame,u=point.getComponent(f.u),v=point.getComponent(f.v)
        const {pieces,pegs}=sliceModel(m,f,flags.slice)
        const tenon=pegs.find(({cut:[x,y,X,Y]})=>x<=u&&u<=X&&y<=v&&v<=Y)
        if(tenon)return tenon.peg
        const cap=pieces.find(a=>onCap(a,u,v))
        if(cap)return cap.part.id
      }
    }
    if(!flags.section&&!flags.explode&&!m.combined){
      for(const {object,instanceId} of results){
        const item=object.userData.hardware?.[instanceId]||object.userData.fitting
        if(item?.article)return item
        if(flags.install&&object.userData.tenons)return {article:flags.install,group:object.userData.tenons[instanceId].id}
        if(!flags.install&&!flags.xray)break
      }
      if(flags.install)return ''
    }
    return jointHit(results)||results.find(a=>a.object.userData.part)?.object.name||''
  }
  // In proiezione frontale il mouse si converte in millimetri direttamente.
  // Mantieni una sagoma temporanea fino al rilascio per registrare un solo annullamento.
  function editable(e,id){
    if(original||!onMove||!front||flags.install||flags.explode||flags.xray||flags.section||flags.aperture||piece)return
    id??=hit(e)
    return m.parts.find(o=>o.id===id&&['divider','shelf'].includes(o.role))
  }
  const pulls=handles?handleDrag3D({
    canvas,host,root,camera:activeCamera,controls,draw,pick,api:handles,
    redraw:()=>{leave();select(sel)},retire:material=>retired.add(material),
    context:()=>({p,m,flags,busy:!!(original||piece||kitGroup||drag||animation?.running),grips:gripsOn()})
  }):null
  const preselect=document.createElementNS('http://www.w3.org/2000/svg','svg')
  preselect.setAttribute('class','dq-preselect')
  preselect.setAttribute('aria-hidden','true')
  if(onMove||handles)host.append(preselect)
  let hoverFrame=0
  function leave(){
    cancelAnimationFrame(hoverFrame);hoverFrame=0
    preselect.replaceChildren()
    canvas.style.cursor=''
  }
  function hover(e){
    hoverFrame=0
    if(!m||down||e.buttons||flags.section||flags.explode||flags.install||flags.xray||piece||!onMove&&!flags.targets||animation?.running)return leave()
    const face={},id=hit(e,face),board=editable(e,id),mode=aiming()
    if(id?.accessory){leave();canvas.style.cursor='pointer';return}
    if(mode!=='misure'&&!face.part){
      // Il vano sotto il puntatore prende il contorno, la faccia da colorare il suo; giunti e moduli solo il cursore.
      const corners=mode==='vani'?bayCorners(id):''
      preselect.innerHTML=corners?'<polygon class="dq-prevano" points="'+corners+'"/>':
        id?.paint?.axis>=0?'<polygon class="dq-prepaint" points="'+faceCorners(id.paint.part,id.paint.axis,id.paint.side)+'"/>':''
      canvas.style.cursor=corners?'cell':id?.paint?bucket:id&&mode!=='vani'?'pointer':''
      return
    }
    if(!face.part||face.part.id!==id)return leave()
    preselect.innerHTML='<polygon points="'+faceCorners(face.part,face.axis,face.side)+'"/>'
    canvas.style.cursor=board?board.role==='shelf'?'ns-resize':'ew-resize':'pointer'
  }
  canvas.addEventListener('pointerleave',leave)
  canvas.addEventListener('pointerdown',e=>{
    leave()
    if(drag){e.stopImmediatePropagation();return}
    down=e.button===0?[e.clientX,e.clientY]:null
    if(!down)return
    if(pulls?.group?.active()||e.shiftKey&&pulls?.group&&gripsOn())return
    const o=editable(e)
    if(!o)return
    e.stopImmediatePropagation()
    canvas.setPointerCapture(e.pointerId)
    const [i,j]=o.id.slice(1).split('.').map(v=>Number(v)-1)
    const shelf=o.role==='shelf',v=m.openings[i],ys=p.rows?rowLevels(p):v.ys
    const from=shelf?ys[j]:v.width
    const min=shelf?(j===0?40:ys[j-1]+shelfT(p,p.rows||p.bays[i],j-1)+40):100
    const max=shelf?((ys[j+1]??m.H)-o.t-40):(v.width+m.openings[i+1].width-100)
    drag={o,i,j,shelf,from,min:round(min),max:round(max),key:e.pointerId}
    controls.enabled=false
  },true)
  canvas.addEventListener('pointermove',e=>{
    if(!down){
      if(pulls?.hover(e)){preselect.replaceChildren();cancelAnimationFrame(hoverFrame);return}
      if(e.pointerType!=='touch'&&(onMove||handles)){
        cancelAnimationFrame(hoverFrame);hoverFrame=requestAnimationFrame(()=>hover(e))
      }
      return
    }
    if(Math.hypot(e.clientX-down[0],e.clientY-down[1])<=3&&!drag?.value)return
    if(!drag){down=null;front=false;onOrbit();return}
    if(e.pointerId!==drag.key)return
    const {o,shelf,from,min,max}=drag
    const delta=(shelf?down[1]-e.clientY:e.clientX-down[0])/cam.zoom
    const value=drag.value=clamp(Math.round(from+delta),min,max)
    const [x,y]=project(new V(o.xyz[0]+(shelf?0:value-from),o.xyz[1]+o.size[1]+(shelf?value-from:0),0))
    guide.hidden=false
    Object.assign(guide.style,{left:x+'px',top:y+'px',width:o.size[0]*cam.zoom+'px',height:o.size[1]*cam.zoom+'px'})
    guide.innerHTML='<b>'+(shelf?'Quota ':'Luce sx ')+fmt(value)+' mm</b>'
  })
  function release(e){
    if(drag&&e.pointerId!==drag.key)return
    const move=drag, click=down
    down=drag=null;controls.enabled=true;guide.hidden=true
    if(e.type!=='pointerup'||!click)return
    if(move?.value)onMove(move)
    else if(!piece){
      if(!move&&pulls?.click(e))return
      const face={},id=hit(e,face)
      // Nel modo «colore» il clic va allo strumento che tinge, se ce n'è uno.
      if(aiming()==='colore'&&!move){if(id?.paint)onPaint?.(id.paint,e);return}
      pick(move?.o.id||id,face.part?.id===id?face.key:undefined)
    }
    else if(m.connectors?.byPart[piece.id]){
      const part=hit(e)
      if(part?.kit)pick(part)
    }
  }
  function cancelMove(e){
    if(e.key!=='Escape'||!drag)return
    e.preventDefault();e.stopImmediatePropagation()
    const pointerId=drag.key
    release({pointerId})
    if(canvas.hasPointerCapture(pointerId))canvas.releasePointerCapture(pointerId)
  }
  if(onMove)window.addEventListener('keydown',cancelMove,true)
  canvas.addEventListener('pointerup',release)
  canvas.addEventListener('pointercancel',release)
  canvas.addEventListener('lostpointercapture',e=>{
    if(drag)release(e)
  })
  const observer=new ResizeObserver(resize)
  observer.observe(host)
  resize()
  function focusFitting(dir){
    if(!flags.install)return
    const place=flags.install?.places.find(o=>o.key===flags.mountKey)
    if(!place)return fit('iso')
    const focus=fittingFrame(root,m,flags.install,place,(flags.aperture||0)/100,animation?.transforms)
    if(!focus)return
    const {center:target,size}=focus
    const eye=dir&&views[dir]?new V(...views[dir]).normalize():focus.eye
    if(!eye.x&&!eye.z)eye.z=eye.y>0?1e-6:-1e-6
    controls.target.copy(target)
    cam.position.copy(target).addScaledVector(eye,span*3)
    const h=Math.max(80,height-(document.getElementById('modelExtra')?.offsetHeight||0)-195)
    const min=flags.install.kind==='connector'?32:65
    const breadth=Math.max(Math.hypot(size.x,size.z),min)
    const tall=Math.max(size.y+Math.abs(eye.y)*breadth,min)
    const z=Math.min((width-48)/(breadth*1.22),h/(tall*1.22))
    cam.zoom=clamp(z,.02,24)
    front=false;cam.updateProjectionMatrix();auto=false;followFitting=true;controls.update();draw()
  }
  function focusPocket(index){
    const pocket=piece&&panelFeatures(m,piece.id)[index]
    if(!pocket)return
    // Guarda dall'apertura verso il fondo, con un lieve scorcio.
    const v=new V(.18,.18,.31).setComponent(pocket.axis,-pocket.sign)
    controls.target.fromArray(pocket.point)
    cam.position.copy(controls.target).addScaledVector(v.normalize(),span*2)
    const extent=pocket.kind==='notch'?Math.max(pocket.w,pocket.h)+65:0
    cam.zoom=clamp(Math.min(width/Math.max(125,extent),height/Math.max(145,extent)),.1,24)
    cam.updateProjectionMatrix();auto=false;controls.update();draw()
  }
  function slice(value){
    if(!flags.section)return
    flags.slice=value;cut.update(m,value,sel,flags.frame);draw()
  }
  return {update,fit,select,resize,slice,focusPocket,opening,focusFitting,
    preview,measure(fn){measureDraw=fn;draw()},refresh:draw,
    toggleHandles:()=>pulls?.toggle(),selectingHandles:()=>!!pulls?.group?.active(),
    endHandles(){pulls?.cancel();pulls?.group?.change(false)},
    frameJoint(start,run,direction,length){
      const target=new V(...start)
      target.setComponent(run,start[run]+direction*length/2)
      const eye=new V(...(run===2?[-1,.35,.35]:run===0?[.28,.45,1]:[.5,.25,1])).normalize()
      controls.target.copy(target)
      cam.position.copy(target).addScaledVector(eye,span*4)
      cam.zoom=clamp(.72*(run===1?height:Math.min(width,height*3))/length,.02,24)
      cam.updateProjectionMatrix()
      controls.update();auto=false;draw()
    },
    // Il nodo di un conflitto da vicino: restano i pezzi coinvolti e le loro
    // file di tasselli. Come le bozze, non entra nella cronologia.
    spotlight(spot){
      if(!spot){
        if(!spotted)return
        spotted=false
        if(original)preview()
        return fit('iso')
      }
      original??={p,m,flags,sel,articles:activeArticles}
      spotted=true
      const ids=new Set(spot.ids),plan=spot.model.connectors
      update(spot.view,{...spot.model,parts:spot.model.parts.filter(o=>ids.has(o.id)),devices:[],
        ...(plan?{connectors:{...plan,groups:plan.groups.filter(g=>g.members.every(id=>ids.has(id)))}}:{})},
        {preview:true,open:true,positioning:true,dominoOnly:new Set(spot.rows),tint:spot.tint,drawPins:spot.draw},activeArticles,true)
      select(ids)
      this.frameJoint(...spot.frame)
    },
    refreshOutline(){if(m)overlay?.projectBays(true)},
    spots(list=[]){
      if(JSON.stringify(list)===JSON.stringify(spotList))return
      spotList=list
      if(m)draw()
    },
    // Modo di puntamento: che cosa risponde al puntatore. `keep` tiene vivi
    // in più interni, maniglie o accessori.
    aim(mode='misure',keep=''){
      if(mode===aimMode&&keep===aimKeep)return
      aimMode=mode;aimKeep=keep
      host.dataset.aim=mode
      leave()
      if(!gripsOn()&&!pulls?.group?.active())pulls?.cancel()
      if(m){overlay?.projectBays(true);draw()}
    },
    // Per gli strumenti che tingono: pezzo e faccia sotto il puntatore in
    // qualunque modo, e il gestore del clic nel modo «colore».
    faceAt:e=>m?faceOf(cast(e)[0]):null,
    paint(fn){onPaint=fn},
    // Anteprima della bozza del secchiello: una mappa codice → vernice, oppure nulla per tornare al progetto.
    coats(map){
      if(map===draftCoats)return
      draftCoats=map
      if(p)update(p,m,flags,activeArticles,!!original)
    },
    lighting(preset){studio?.set(preset,closedBox,root,flags.wall);draw()},
    snapshot(){
      cam.updateMatrixWorld(true);root.updateMatrixWorld(true)
      return {root,camera:activeCamera().clone(),floor:closedBox.min.y,wall:flags.wall?closedBox.min.z-4:undefined}
    },
    dispose(){
      leave();preselect.remove();window.removeEventListener('keydown',cancelMove,true)
      disposed=true;alerts?.dispose();pulls?.dispose();observer.disconnect();animation?.stop();controls.dispose();labels?.clear()
      releaseMaterials()
      scene.traverse(obj=>{
        obj.geometry?.dispose();obj.material?.dispose()
        if(obj.isInstancedMesh)obj.dispose()
      })
      studio?.dispose();sh.dispose();relief.dispose();coat.dispose()
      r.dispose();r.forceContextLoss();canvas.remove()
    },
    stats:()=>({...panels.stats(),...r.info.memory,calls:r.info.render.calls,triangles:r.info.render.triangles}),
    alarm(ids){markOverlap(root,ids);draw()},
    inspectKit,
    instruction(step,v,ghost,frame){
      releaseKit()
      previewStep(root,m,step,v,ghost)
      if(!frame)return draw()
      bounds(ghost?closedBox:stepBounds(m,step)??closedBox)
      fit(frame==='iso'?'iso':null)
    },
    roomFit(){bounds(new T.Box3().setFromObject(root));fit('iso')},
    objectFit(){bounds(closedBox);fit('iso')},
    zoom(n){auto=false;followFitting=false;cam.zoom=clamp(cam.zoom*n,.02,24);cam.updateProjectionMatrix();draw()}}
}
