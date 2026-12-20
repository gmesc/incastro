import * as T from 'three'
import {roomBoxes} from './collisioni.js'
import {tenonGeometry} from './incastri.js'

export function roomOverlay(root,m,r){
  if(!r)return
  const base=new T.Vector3(-r.x,-r.y,-r.z-m.D-m.rear)
  const left=r.left,right=r.w+r.right
  const floor=[[0,0],[r.w,0],[right,r.d],[left,r.d]]
  const xyz=([x,z],top)=>new T.Vector3(x,top?r.h+r.slope*x/r.w:0,z).add(base)
  function draw(pts,id){
    const line=new T.Line(new T.BufferGeometry().setFromPoints(pts),new T.LineBasicMaterial({color:0x61798b,transparent:true,opacity:.64}))
    line.userData.roomId=id
    root.add(line)
  }
  for(const [i,key] of ['LR','LD','LF','LS'].entries()){
    const a=floor[i],b=floor[(i+1)%4]
    draw([xyz(a,0),xyz(a,1),xyz(b,1),xyz(b,0),xyz(a,0)],key)
  }
  for(const b of roomBoxes(m,r)){
    const geo=new T.BoxGeometry(...b.size)
    const item=new T.Mesh(geo,new T.MeshStandardMaterial({color:0xb68b52,transparent:true,opacity:.28,depthWrite:false}))
    item.position.fromArray(b.xyz.map((x,i)=>x+b.size[i]/2))
    item.add(new T.LineSegments(new T.EdgesGeometry(geo),new T.LineBasicMaterial({color:0x8d6942})))
    item.userData.roomId=b.id
    root.add(item)
  }
}
export function markOverlap(root,ids){
  const keys=new Set(ids)
  for(const obj of root.children){
    const data=obj.userData
    const id=data.part?obj.name:data.device?obj.name:data.roomId
    if(!id)continue
    const marked=keys.has(id)||keys.has(data.device?.id)||keys.has(data.device?.id+'-B')||keys.has(data.device?.id+'-T')||keys.has(data.device?.id+'-F')
    obj.traverse(child=>{
      if(!child.material?.color)return
      const mat=child.material,where=child.userData
      if(marked){
        where.baseTint??=mat.color.clone()
        mat.color.set(0xf03821)
      }else if(where.baseTint){mat.color.copy(where.baseTint);delete where.baseTint}
    })
  }
}
export function previewStep(root,m,{step,prior,installed,tops},fraction,ghost){
  const active=new Set(step.ids),end=step.purpose==='end'
  for(const o of root.children){
    const d=o.userData
    if(!d.part){
      if(d.device)o.visible=end||installed.has(d.device.module??0)&&!d.device.part||tops.has(d.device.part)
      else if(d.stageJoint!=null)o.visible=!end&&step.joints.includes(d.stageJoint)
      else o.visible=end
      continue
    }
    const current=active.has(o.name),past=prior.has(o.name),future=!current&&!past
    const mat=o.material
    d.origin??=o.position.clone()
    d.baseColour??=mat.color.clone()
    o.position.copy(d.origin)
    o.visible=!future||ghost
    if(current)o.position.addScaledVector(new T.Vector3(...step.dir),Math.min(270,Math.max(110,m.D*.35))*(1-fraction))
    mat.transparent=!!future;mat.opacity=future?.07:1;mat.depthWrite=!future
    o.children[0].material.opacity=future?.095:current?1:.43
    if(current)mat.color.set(0x42c4d8)
    else mat.color.copy(d.baseColour)
  }
}
export function trialTenons(root,m){
  const templates=new Map()
  for(const t of m.tenons){
    const k=[t.d,t.length,t.axis].join('-')
    if(!templates.has(k))templates.set(k,tenonGeometry(t))
    const node=new T.Mesh(templates.get(k),new T.MeshStandardMaterial({color:0xb06414,roughness:.7}))
    node.position.fromArray(t.center)
    node.userData.stageJoint=t.joint
    root.add(node)
  }
}
