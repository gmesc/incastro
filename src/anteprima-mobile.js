import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {tenonGeometry} from './incastri.js'
import {panelCache} from './engine/panels.js'
import {attachDetails} from './engine/detail-solids.js'
import {attachHandle} from './maniglie3d.js'
import {superfici,birchEdges,tintedMDF} from './superfici.js'
import {applianceMeshes,movingDoors} from './cucina3d.js'
import {openings,hardwareMeshes,motions} from './ferramenta3d.js'
import {movement,travelBox} from './movimento3d.js'
import {simpleView} from './vista-compatibile.js'

const V=T.Vector3
export const movable=m=>!!(m.drawers?.length||movingDoors(m).length||m.parts.some(o=>o.role==='lid'||o.travel))
function fallback(host){
  const scene=simpleView(host,document.createElement('span'),()=>{},()=>{})
  let ctx
  function show(open){
    const model=ctx.model,poses=motions(model,open?1:0)
    for(const o of model.parts)if(o.role==='lid')poses.set(o.id,new T.Matrix4().makeTranslation(0,open?ctx.view.h*.22:0,0))
    scene.update(ctx.view,model,open,poses)
  }
  return {update(next,open=false){ctx=next;show(open)},show,fit:scene.fit,dispose:scene.dispose,measure:scene.measure}
}
function shadowTexture(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=256
  const c=canvas.getContext('2d')
  const patch=(size,blur,opacity)=>{
    c.fillStyle='rgba(43,51,61,'+opacity+')'
    c.shadowColor=c.fillStyle;c.shadowBlur=blur
    c.fillRect(128-size/2,128-size/2,size,size)
  }
  patch(146,30,.085);patch(118,24,.095)
  return new T.CanvasTexture(canvas)
}

// Le due viste di avvio hanno una camera indipendente dal banco. Condividono
// geometrie, campioni dello Shop e cinematismi di ante, guide e incassi.
export function preview3D(host){
  const canvas=document.createElement('canvas')
  const options={alpha:true,antialias:true,preserveDrawingBuffer:true}
  const context=canvas.getContext('webgl2',options)||canvas.getContext('webgl2',{...options,antialias:false})
  if(!context)return fallback(host)
  const renderer=new T.WebGLRenderer({...options,canvas,context})
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1))
  const scene=new T.Scene(),root=new T.Group(),panels=panelCache()
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,180000)
  const orbit=new OrbitControls(camera,canvas)
  orbit.enablePan=false;orbit.enableDamping=false;orbit.minZoom=.008;orbit.maxZoom=12
  orbit.zoomSpeed=.58;orbit.rotateSpeed=.67
  const sky=new T.HemisphereLight(0xfff6eb,0xc7d5e1,1.95),sun=new T.DirectionalLight(0xffffff,1.5)
  sun.position.set(-1,3,4)
  const texture=shadowTexture()
  const shadow=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}))
  shadow.rotation.x=-Math.PI/2
  scene.add(root,sky,sun,shadow)
  canvas.setAttribute('role','img')
  canvas.setAttribute('aria-label','Anteprima 3D. Trascina per ruotare e scorri per ingrandire.')
  host.prepend(canvas)
  let data,animation,closed,opened,disposed=false,inBuild=false,open=false,frame=0
  const direction=new V(.56,.32,1)
  let onMeasure
  const draw=()=>{
    if(disposed||inBuild||!data||!host.clientWidth)return
    renderer.render(scene,camera)
    if(!onMeasure)return
    const width=host.clientWidth,height=host.clientHeight
    onMeasure({width,height,model:data.model,zoom:camera.zoom,point:(v,id)=>{
      const at=new V(...v),matrix=animation?.transforms.get(id)
      if(matrix)at.applyMatrix4(matrix)
      at.project(camera)
      return [(at.x+1)*width/2,(1-at.y)*height/2]
    }})
  }
  const finish=superfici(renderer,draw)
  function fit(view){
    if(!closed||!host.clientHeight||!host.clientWidth)return
    const w=host.clientWidth,h=host.clientHeight
    renderer.setSize(w,h,false)
    camera.left=-w/2;camera.top=h/2;camera.right=w/2;camera.bottom=-h/2
    const box=open?opened:closed,center=box.getCenter(new V())
    const facing=view==='rear'?new V(-.46,.23,-1):view==='front'?new V(0,0,1):view==='iso'?direction.clone():
      camera.position.clone().sub(orbit.target)
    camera.position.copy(center).addScaledVector(facing.normalize(),66000)
    orbit.target.copy(center)
    camera.lookAt(center)
    camera.updateMatrixWorld()
    const projected=box.clone().applyMatrix4(camera.matrixWorldInverse).getSize(new V())
    camera.zoom=Math.min(.88*w/Math.max(1,projected.x),.83*h/Math.max(1,projected.y))
    camera.updateProjectionMatrix()
    orbit.update()
    draw()
  }
  const observer=new ResizeObserver(()=>fit())
  observer.observe(host)
  orbit.addEventListener('change',draw)
  const lids=[]
  function positionLids(n){for(const o of lids)o.mesh.position.y=o.home+o.offset*n}
  function show(value,selected=''){
    if(!data)return
    open=value
    if(open)fit()
    const goal=value?1:0
    const end=()=>{if(!open)fit();draw()}
    if(animation)animation.to(goal,selected,true,(n,done)=>{positionLids(n);if(done)end()})
    else{positionLids(goal);end()}
  }
  function reset(){
    animation?.stop()
    lids.length=0
    root.traverse(o=>{
      if(o.geometry&&!panels.owns(o.geometry))o.geometry.dispose()
      if(Array.isArray(o.material))o.material.forEach(m=>m.dispose())
      else o.material?.dispose()
      if(o.isInstancedMesh)o.dispose()
    })
    root.clear()
  }
  function update(ctx,value=open,view,selected=''){
    if(disposed)return
    inBuild=true
    const first=!data
    data=ctx;open=value
    const {view:p,model:m}=ctx
    reset()
    const mobile=[]
    panels.begin()
    for(const [i,o] of m.parts.entries()){
      const moving=!!o.drawer||o.role==='door'||!!o.travel||!!o.moveWith
      const milled=o.role==='back'&&m.byPart[o.id]?.some(s=>m.joints[s.joint]?.profile.through)?
        m.byPart[o.id]:o.cutouts?.length||o.notches?.length?[]:null
      const {geo,edges}=panels.panel(p,m,o,i,moving,milled)
      const mat=new T.MeshBasicMaterial({vertexColors:true})
      const material=o.mat||p.mat
      if(geo.hasAttribute('ply'))mat.onBeforeCompile=birchEdges
      else if(o.tint&&material==='mdf')mat.onBeforeCompile=tintedMDF
      finish(mat,material,false,{},o.tint)
      const mesh=new T.Mesh(geo,mat)
      mesh.name=o.id
      mesh.position.fromArray(o.xyz.map((v,k)=>v+o.size[k]/2))
      mesh.add(new T.LineSegments(edges,new T.LineBasicMaterial({color:0x37210d,opacity:.22,transparent:true,depthWrite:false})))
      if(o.operations)attachDetails(mesh,o)
      if(o.handle)attachHandle(mesh,o)
      if(moving)mobile.push(mesh)
      if(o.role==='lid')lids.push({mesh,home:mesh.position.y,offset:o.size[0]*.2})
      root.add(mesh)
    }
    panels.finish()
    for(const t of m.tenons)if(m.joints[t.joint]?.profile.through){
      const pin=new T.Mesh(tenonGeometry(t),new T.MeshBasicMaterial({color:0xa57949}))
      pin.position.fromArray(t.center)
      root.add(pin)
    }
    const hardware=hardwareMeshes(root,m,new Map())
    const devices=m.devices?.length?applianceMeshes(root,m):null
    closed=new T.Box3().setFromObject(root)
    opened=travelBox(m,closed,'')
    const size=closed.getSize(new V())
    closed.getCenter(shadow.position)
    shadow.position.y=closed.min.y-.3
    shadow.scale.set(size.x*1.65,size.z*1.75,1)
    shadow.visible=closed.min.y<1
    if(lids.length)opened.max.y+=Math.max(...lids.map(o=>o.offset))
    positionLids(+open)
    animation=mobile.length||devices?movement(m,mobile,moves=>{hardware?.(moves);devices?.(moves)},openings(m,+open,selected),draw):null
    inBuild=false
    fit(view||(first?'iso':undefined))
    cancelAnimationFrame(frame)
    frame=requestAnimationFrame(draw)
  }
  function dispose(){
    if(disposed)return
    disposed=true
    observer.disconnect()
    cancelAnimationFrame(frame)
    reset()
    panels.begin();panels.finish()
    orbit.dispose();finish.dispose()
    shadow.geometry.dispose();shadow.material.dispose();texture.dispose()
    renderer.dispose();renderer.forceContextLoss();canvas.remove()
  }
  return {update,show,fit,dispose,measure(fn){onMeasure=fn;draw()}}
}
