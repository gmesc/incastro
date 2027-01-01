import * as T from 'three'
import {gripSource,dragPlacement} from './trascina-prese.js'
import {frontFaces,planHandles,faceKey,groupDrag} from './gruppi-prese.js'
import {frontSelection} from './selezione-prese-3d.js'
import {worldId} from './quote-modello.js'
import {panelCache} from './engine/panels.js'
import {attachDetails} from './engine/detail-solids.js'
import {attachHandle} from './maniglie3d.js'
import {handleParts} from './maniglie.js'
import {allPockets} from './ferramenta.js'

const V=T.Vector3
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h))

// Il foro non ha triangoli da intercettare. Verifica anche il contorno
// della lavorazione sul piano della faccia guardando dal lato giusto.
function inside(loop,x,y,tolerance){
  let hit=false
  for(let i=0;i<loop.length;i++){
    const [a,b]=loop[i],[c,d]=loop[(i+1)%loop.length],dx=c-a,dy=d-b
    if((b>y)!==(d>y)&&x<a+dx*(y-b)/dy)hit=!hit
    const t=clamp(((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1),0,1)
    if(Math.hypot(x-a-dx*t,y-b-dy*t)<=tolerance)return true
  }
  return hit
}
function frame(o){
  const [x,y,z]=o.xyz,[w,,t]=o.size,sign=o.turned?-1:1
  const corner=new V(x+(o.turned?w:0),y,z+(o.turned?0:t))
  return {
    point:(a,b,c=0)=>new V(corner.x+sign*a,y+b,corner.z+sign*c),
    local:v=>[(v.x-corner.x)*sign,v.y-y],
    plane:new T.Plane(new V(0,0,sign),-sign*corner.z)
  }
}
function candidates(units,m,accept){
  const map=new Map(m.parts.map(o=>[o.id,o]))
  const items=[]
  for(const u of units){
    if(u.model.detailIssue)continue
    for(const o of frontFaces(u)){
      const world=map.get(worldId(u,o.id))
      if(!world||accept&&!accept(u,o))continue
      const source=gripSource(u,o)
      const space=frame(world)
      const boxes=(source?.boxes||[]).map(({lo:[x,y,z],size:[w,h,t]})=>new T.Box3().setFromPoints([
        space.point(x,y,z-o.t),space.point(x+w,y+h,z+t-o.t)]))
      items.push({u,o,key:faceKey(u,o),ids:source?.ids||[o.id],source,space,boxes,world})
    }
  }
  return items
}

// La geometria provvisoria usa le stesse lavorazioni del modello. Mantieni
// il pannello e le sue risorse originali intatti fino alla conferma.
function livePanels(root,context,retire){
  const shown=[],cache=panelCache(),fittings=new Map()
  // Pomoli e ponti si muovono rigidamente. Durante il gesto i montanti
  // coprono i fori di fissaggio, che vengono comunque verificati a ogni posa.
  // Tasche e prese passanti richiedono invece il pannello lavorato per intero.
  function fitting(o){
    const op=o.operations?.find(v=>v.group===0&&['rod','bridge','knob'].includes(v.variant))
    if(!op)return null
    const origin=handleParts(o)[0].xyz
    let row=fittings.get(o.id)
    if(!row){
      const group=new T.Group()
      attachDetails(group,{...o,operations:[op]})
      if(o.handle)attachHandle(group,o)
      row={group,origin}
      fittings.set(o.id,row)
    }
    row.group.position.fromArray(origin.map((v,k)=>v-row.origin[k]))
    return row.group
  }
  function release(child){
    child.geometry?.dispose()
    if(child.material)retire(child.material)
  }
  function clear(){
    for(const {old,mesh} of shown){
      old.visible=true
      root.remove(mesh)
      for(const child of mesh.children.slice(1))if(child.isGroup)mesh.remove(child);else release(child)
    }
    shown.length=0
  }
  function show(updated){
    const {p,m,flags}=context()
    const originals=new Map(root.children.filter(v=>v.userData.part).map(v=>[v.name,v]))
    const index=new Map(m.parts.map((o,i)=>[o.id,i]))
    clear()
    cache.begin()
    try{
      for(const unit of updated){
        const ids=new Set(unit.added.flatMap(d=>d.target.split('|')))
        const drawers=new Set(unit.model.parts.filter(o=>ids.has(o.id)&&o.drawer).map(o=>o.drawer))
        for(const local of unit.model.parts){
          if(!ids.has(local.id)&&!(local.role==='drawerInner'&&drawers.has(local.drawer)))continue
          const name=worldId(unit,local.id),old=originals.get(name),i=index.get(name)
          if(!old)throw Error(name+' · Frontale non visibile.')
          const o={...m.parts[i],operations:local.operations,handle:local.handle,handlePose:local.handlePose,recess:local.recess}
          const hardware=fitting(o)
          const panel=hardware?{...o,operations:o.operations.filter(op=>op.group!==0)}:o
          // Stessa vernice del pezzo mostrato: il materiale riusato la cerca nella geometria.
          const {geo,edges}=cache.panel(p,m,panel,i,true,allPockets(m,name),flags.realistic,old.userData.coat)
          const mesh=new T.Mesh(geo,old.material)
          mesh.position.copy(old.position);mesh.quaternion.copy(old.quaternion)
          mesh.add(new T.LineSegments(edges,old.children[0].material))
          shown.push({old,mesh})
          if(panel.operations)attachDetails(mesh,panel)
          if(hardware)mesh.add(hardware)
          else if(o.handle)attachHandle(mesh,o)
          old.visible=false
          root.add(mesh)
        }
      }
    }catch(error){clear();throw error}
    finally{cache.finish()}
  }
  function dispose(){
    clear();cache.begin();cache.finish()
    for(const {group} of fittings.values())group.traverse(release)
    fittings.clear()
  }
  return {show,dispose}
}

export function handleDrag3D({canvas,host,root,camera,context,controls,draw,api,pick,redraw,retire}){
  let items=[],drag,raf=0
  const raycaster=new T.Raycaster(),live=livePanels(root,context,retire)
  const group=api.commit?frontSelection({host,api,redraw,dragging:()=>!!drag,cancel}):null
  const hint=document.createElement('div')
  hint.className='hp-drag-label';hint.hidden=true
  const lines=document.createElementNS('http://www.w3.org/2000/svg','svg')
  lines.setAttribute('class','hp-drag-lines')
  host.append(lines,hint)
  function rayAt(e){
    const b=canvas.getBoundingClientRect()
    const cam=camera()
    cam.updateMatrixWorld()
    raycaster.setFromCamera({x:2*(e.clientX-b.left)/b.width-1,y:1-2*(e.clientY-b.top)/b.height},cam)
    return raycaster.ray
  }
  function project(v){
    const q=v.clone().project(camera())
    return [(1+q.x)*canvas.clientWidth/2,(1-q.y)*canvas.clientHeight/2]
  }
  function mm(point){
    const a=project(point),b=project(point.clone().add(new V(0,1,0)))
    return clamp(1/(Math.hypot(b[0]-a[0],b[1]-a[1])||.01),.05,12)
  }
  function ready(){
    const {flags,busy}=context()
    return items.length&&!busy&&!flags.install&&!flags.explode&&!flags.assembly&&!flags.section&&!flags.drawPins&&!flags.single&&
      !flags.open&&!flags.aperture&&!flags.xray&&!flags.positioning
  }
  // Il modo di puntamento può spegnere le maniglie. La selezione avviata dal comando resta attiva.
  const enabled=()=>ready()&&(context().grips!==false||!!group?.active())
  function find(e,click=false){
    if(!enabled()||e.buttons>1||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey&&!click)return
    const ray=rayAt(e),pt=new V()
    let best,distance=Infinity
    for(const item of items){
      const {space,source,boxes}=item
      if(!source||space.plane.normal.dot(ray.direction)>-.13||!ray.intersectPlane(space.plane,pt))continue
      const [x,y]=space.local(pt),[w,h]=source.o.size
      if(x< -120||x>w+120||y< -120||y>h+120)continue
      const ratio=mm(pt),tol=Math.min(24,ratio*(e.pointerType==='touch'?10:4))
      let d=Infinity
      if(boxes.length){
        for(const box of boxes){
          const q=ray.intersectBox(box.clone().expandByVector(new V(tol,tol,0)),new V())
          if(q)d=Math.min(d,q.distanceTo(ray.origin))
        }
      }else{
        const [l,b,r,t]=source.rect
        if(x<l-tol||x>r+tol||y<b-tol||y>t+tol)continue
        if(source.outline&&!inside(source.outline,x,y,tol))continue
        d=pt.distanceTo(ray.origin)
      }
      if(d<distance){best={...item,start:[x,y],ratio};distance=d}
    }
    if(!best)return
    const front=raycaster.intersectObjects(root.children.filter(v=>v.userData.part&&v.visible),false)[0]
    if(front&&front.object.name!==best.world.id&&front.distance<distance-.3)return
    return best
  }
  function faceAt(e){
    const grip=find(e,true)
    if(grip)return grip
    rayAt(e)
    const first=raycaster.intersectObjects(root.children.filter(v=>v.userData.part&&v.visible),false)[0]
    return first&&items.find(f=>f.world.id===first.object.name)
  }
  function click(e){
    if(!group||!enabled()||!group.active()&&!e.shiftKey)return false
    const item=faceAt(e)
    if(item)group.toggle(item)
    return group.active()
  }
  function hover(e){
    if(drag)return true
    if(enabled()&&group&&(group.active()||e.shiftKey)){
      const item=faceAt(e)
      canvas.style.cursor=!item?'grab':!e.shiftKey&&item.start&&group.keys.has(item.key)?'move':'pointer'
      return true
    }
    if(!find(e))return false
    canvas.style.cursor='move'
    return true
  }
  function begin(e){
    if(drag){e.stopImmediatePropagation();return}
    if(e.button!==0||!e.isPrimary)return
    const item=find(e)
    if(!item)return
    const selected=group?.active()?group.keys:api.keys?.()
    if(selected&&!selected.has(item.key))return
    e.stopImmediatePropagation()
    let plan
    try{if(selected)plan=groupDrag(api.units(),selected)}
    catch(error){api.error(error.message);return}
    drag={...item,plan,pointer:e.pointerId,x:e.clientX,y:e.clientY,enabled:controls.enabled}
    canvas.setPointerCapture(e.pointerId)
    controls.enabled=false
    canvas.style.cursor='grabbing'
    window.addEventListener('keydown',escape,true)
    window.addEventListener('blur',cancel)
  }
  function guides(move,error){
    const {space,source}=drag,{x,y}=move,[w,h]=source.o.size
    const p=(u,v)=>project(space.point(u,v))
    const [cx,cy]=p(x,y),[ax,ay]=p(source.seam|| (x<w/2?0:w),y),[bx,by]=p(x,y<h/2?0:h)
    const color=error?'#b33a28':'#047ba7'
    lines.innerHTML='<path d="M'+ax+' '+ay+'L'+cx+' '+cy+'L'+bx+' '+by+'" stroke="'+color+'" stroke-dasharray="4 3" stroke-width="2" fill="none"/>'+
      [[cx,cy],[ax,ay],[bx,by]].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="3.5" stroke="white" fill="'+color+'"/>').join('')
    hint.hidden=false
    hint.textContent=error||drag.world.id+' · '+move.label
    hint.classList.toggle('hp-invalid',!!error)
    hint.style.left=clamp(cx-hint.offsetWidth/2,4,canvas.clientWidth-hint.offsetWidth-5)+'px'
    hint.style.top=clamp(cy>70?cy-hint.offsetHeight-34:cy+32,4,canvas.clientHeight-hint.offsetHeight-4)+'px'
  }
  function preview(){
    raf=0
    const {source,delta,ratio}=drag
    const move=dragPlacement(source,...delta,Math.min(10,ratio*4))
    const key=JSON.stringify([move.s,move.a])
    if(drag.key===key)return
    drag.key=key
    try{
      const updated=drag.plan?drag.plan(move):planHandles([source.u],new Set(move.keys),move.s,move.a)
      live.show(updated)
      drag.valid=move;drag.updated=updated;drag.error=''
    }catch(e){
      live.dispose()
      drag.error=e.message;drag.valid=null;drag.updated=null
    }
    guides(move,drag.error)
    draw()
  }
  function move(e){
    if(!drag)return
    e.stopImmediatePropagation()
    if(drag.pointer!==e.pointerId)return
    if(!drag.delta&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4)return
    const pt=rayAt(e).intersectPlane(drag.space.plane,new V())
    if(!pt)return
    drag.delta=drag.space.local(pt).map((v,i)=>v-drag.start[i])
    if(!raf)raf=requestAnimationFrame(preview)
  }
  function cancel(){
    if(!drag)return
    cancelAnimationFrame(raf);raf=0
    const {pointer,enabled}=drag
    drag=null
    if(canvas.hasPointerCapture(pointer))canvas.releasePointerCapture(pointer)
    window.removeEventListener('keydown',escape,true)
    window.removeEventListener('blur',cancel)
    controls.enabled=enabled;canvas.style.cursor=''
    lines.replaceChildren();hint.hidden=true
    live.dispose();draw()
  }
  function escape(e){
    if(e.key==='Escape'){
      e.preventDefault();e.stopImmediatePropagation()
      cancel()
    }
  }
  function end(e){
    if(!drag||drag.pointer!==e.pointerId)return
    e.stopImmediatePropagation()
    if(e.type!=='pointerup')return cancel()
    move(e)
    if(raf){cancelAnimationFrame(raf);preview()}
    const {valid,error,delta,world,updated,plan}=drag
    cancel()
    if(!delta){
      if(!click(e))pick(world.id)
      return
    }
    if(valid&&plan&&group){
      try{group.commit(updated)}catch(err){api.error(err.message)}
    }else if(valid)api.drop(valid)
    else if(error)api.error(error)
  }
  const listeners={pointerdown:begin,pointermove:move,pointerup:end,pointercancel:end,lostpointercapture:end}
  for(const [name,fn] of Object.entries(listeners))canvas.addEventListener(name,fn,true)
  return {
    hover,cancel,click,group,
    toggle(){
      if(group.active())group.change(false)
      else if(ready())group.change(true)
      else api.error('Chiudi i frontali e torna alla vista del mobile per selezionare le ante.')
    },
    refresh(m){
      items=candidates(api.units(),m,api.accept)
      group?.refresh(m,items,enabled())
    },
    dispose(){
      cancel();group?.dispose();lines.remove();hint.remove()
      for(const [name,fn] of Object.entries(listeners))canvas.removeEventListener(name,fn,true)
    }
  }
}
