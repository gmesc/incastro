import {gripSketchFront} from './scelta-maniglie.js'
import {handleParts} from './maniglie.js'
import {colourOf} from './finiture.js'
import {views} from './viste.js'
import {componentBoxes,componentHit} from './componenti.js'

// La vista di riserva usa gli ingombri dei pannelli. Il browser compone le
// sei facce in 3D. L'origine CSS è al centro e l'asse verticale punta in basso.
const faces=[
  {axes:[0,1,2],turn:'',light:1},
  {axes:[0,1,2],turn:'rotateY(180deg)',light:.86},
  {axes:[2,1,0],turn:'rotateY(90deg)',light:.79},
  {axes:[2,1,0],turn:'rotateY(-90deg)',light:.9},
  {axes:[0,2,1],turn:'rotateX(90deg)',light:1.13},
  {axes:[0,2,1],turn:'rotateX(-90deg)',light:.71}
]

function panel(piece,center,project,poses){
  const box=document.createElement('div')
  box.dataset.panel=piece.owner||piece.id
  box.style.setProperty('--panel-color',colourOf(piece,project))
  const [x,y,z]=piece.xyz.map((v,i)=>v+piece.size[i]/2)
  const transform=poses?.get(piece.parent||piece.owner||piece.id)?.elements
  if(transform){
    const e=transform.map((v,k)=>v*(k%4===1?-1:1)*(Math.floor(k/4)===1?-1:1))
    for(let i=0;i<3;i++)e[12+i]+=e[i]*x-e[4+i]*y+e[8+i]*z-(i===1?-1:1)*center[i]
    box.style.transform='matrix3d('+e.join(',')+')'
  }else box.style.transform='translate3d('+(x-center[0])+'px,'+(center[1]-y)+'px,'+(z-center[2])+'px)'
  for(const {axes:[u,v,d],turn,light} of faces){
    const side=document.createElement('div')
    side.style.width=piece.size[u]+'px'
    side.style.height=piece.size[v]+'px'
    side.style.transform='translate(-50%,-50%) '+turn+' translateZ('+(piece.size[d]/2)+'px)'
    side.style.filter='brightness('+light+')'
    if(d===2&&!!turn===!!piece.turned&&piece.recess&&!piece.recess.inner){
      const [w,h]=piece.size
      side.innerHTML='<svg width="100%" height="100%" viewBox="0 0 '+w+' '+h+'" aria-hidden="true">'+
        gripSketchFront(piece,v=>v-piece.xyz[0],v=>piece.xyz[1]+h-v,1)+'</svg>'
    }
    box.append(side)
  }
  return box
}

export function simpleView(host,scaleLabel,selectPiece,changeView){
  const surface=document.createElement('div'),model=document.createElement('div')
  surface.className='simple-view'
  surface.setAttribute('role','img')
  surface.setAttribute('aria-label','Ingombri 3D dei pannelli. Trascina per ruotare.')
  surface.append(model)
  host.append(surface)
  let width,height,depth,yaw,pitch,zoom=1,drag,previous,previousOpen,small=false
  let dataCenter,transforms,currentProject,original,measureDraw,selected
  function draw(){
    if(!width||!host.clientWidth)return
    const sin=Math.abs(Math.sin(yaw)),cos=Math.abs(Math.cos(yaw))
    const w=width*cos+depth*sin
    const h=height*Math.cos(pitch)+(width*sin+depth*cos)*Math.abs(Math.sin(pitch))
    const freeWidth=host.clientWidth-(host.clientWidth>800?220:42)
    const freeHeight=Math.max(95,host.clientHeight-(small?38:210))
    const scale=zoom*Math.min(Math.max(90,freeWidth)/w,freeHeight/h)
    model.style.transform='scale3d('+scale+','+scale+','+scale+') rotateX('+(-pitch)+'rad) rotateY('+(-yaw)+'rad)'
    scaleLabel.textContent=Math.round(100*zoom)+'%'
    if(!measureDraw)return
    const w0=host.clientWidth,h0=host.clientHeight
    measureDraw({width:w0,height:h0,model:previous,zoom:scale,point:(v,id)=>{
      // Stessa trasformazione del contenitore CSS, anche senza WebGL.
      const e=transforms?.get(id)?.elements
      const [x,y,z]=dataCenter.map((c,k)=>(e?e[k]*v[0]+e[k+4]*v[1]+e[k+8]*v[2]+e[k+12]:v[k])-c)
      const u=x*Math.cos(yaw)-z*Math.sin(yaw),d=x*Math.sin(yaw)+z*Math.cos(yaw)
      return [w0/2+scale*u,h0/2+scale*(d*Math.sin(pitch)-y*Math.cos(pitch))]
    }})
  }
  function fit(direction){
    if(direction){
      const [x,y,z]=views[direction]||views.iso
      yaw=Math.atan2(x,z)
      pitch=Math.atan2(y,Math.hypot(x,z))
    }
    zoom=1
    draw()
  }
  function adjustZoom(factor){
    zoom=Math.min(6,Math.max(.25,zoom*factor))
    draw()
  }
  function update(project,data,open,poses,trial=false){
    if(!trial)original=null
    currentProject=project;transforms=poses
    if(data===previous&&open===previousOpen&&!poses)return
    small=!!poses
    previous=data
    previousOpen=open
    width=project.w
    height=project.h
    depth=project.d
    const center=dataCenter=[width/2,height/2+(data.originY||0),depth/2-data.D-data.rear]
    if(poses&&open){
      const extra=Math.max(0,...data.parts.filter(o=>o.role==='door'||o.drawer).map(o=>Math.abs(o.role==='door'?o.size[0]:o.size[2])))
      depth+=extra
      center[2]+=extra/2
      height*=1.15
    }
    const pieces=data.parts.filter(piece=>poses||!open||piece.role!=='door'&&!piece.drawer)
    model.replaceChildren(...pieces.concat(pieces.flatMap(handleParts),componentBoxes({parts:pieces})).map(piece=>panel(piece,center,project,poses)))
    draw()
  }
  surface.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return
    surface.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch,piece:e.target.closest('[data-panel]')?.dataset.panel}
  }
  surface.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(!drag.moved&&Math.hypot(dx,dy)<4)return
    if(!drag.moved)changeView()
    drag.moved=true
    yaw=drag.yaw-dx*.009
    pitch=Math.min(Math.PI/2,Math.max(-Math.PI/2,drag.pitch+dy*.009))
    draw()
  }
  surface.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return
    if(!drag.moved)selectPiece(componentHit(drag.piece||''))
    drag=null
  }
  surface.onlostpointercapture=()=>{drag=null}
  surface.onwheel=e=>{
    if(e.ctrlKey)return
    e.preventDefault()
    adjustZoom(e.deltaY>0?1/1.12:1.12)
  }
  const observer=new ResizeObserver(draw)
  observer.observe(host)
  fit('iso')
  function select(id){
    selected=id
    for(const box of model.children)box.toggleAttribute('data-chosen',id instanceof Set?id.has(box.dataset.panel):box.dataset.panel===id)
  }
  function preview(draft){
    if(draft){
      original??={project:currentProject,model:previous,open:previousOpen,selected}
      update(draft.view,draft.model,draft.reveal??original.open,null,true)
      select(draft.selected??original.selected)
    }else if(original){
      const {project,model,open,selected}=original
      update(project,model,open)
      select(selected)
    }
  }
  return {fit,zoom:adjustZoom,update,select,preview,measure(fn){measureDraw=fn;draw()},refresh:draw,
    dispose(){observer.disconnect();surface.remove()}
  }
}

