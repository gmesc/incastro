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
export const entryDistance=m=>Math.min(270,Math.max(110,m.D*.35))
// Calcola il riquadro una sola volta per passaggio. Contiene sia l'inizio
// sia la fine della corsa e i pezzi già in opera, senza inseguire il moto.
export function stepBounds(m,{step,prior}){
  if(!step.ids.length)return null
  const active=new Set(step.ids),box=new T.Box3()
  const shift=new T.Vector3(...step.dir).multiplyScalar(entryDistance(m))
  for(const o of m.parts){
    if(!active.has(o.id)&&!prior.has(o.id))continue
    const lo=new T.Vector3(...o.xyz),hi=lo.clone().add(new T.Vector3(...o.size))
    box.expandByPoint(lo).expandByPoint(hi)
    if(active.has(o.id))box.expandByPoint(lo.add(shift)).expandByPoint(hi.add(shift))
  }
  return box.isEmpty()?null:box
}
export function previewStep(root,m,{step,prior,installed,tops},fraction,ghost){
  const active=new Set(step.ids),end=step.purpose==='end'
  const currentKits=new Set(step.kits?.map(k=>k.id))
  const shift=new T.Vector3(...step.dir).multiplyScalar(entryDistance(m)*(1-fraction))
  for(const o of root.children){
    const d=o.userData
    if(!d.part){
      if(d.stageKit){
        const part=d.stageKit,current=currentKits.has(part.kit)
        const moving=active.has(part.part)
        o.visible=end||current||prior.has(part.part)||moving
        if(part.code==='TAPPO'&&!end){
          o.visible=current?fraction>=.98:part.members.every(id=>prior.has(id))
        }
        o.position.setFromMatrixPosition(part.matrix)
        if(moving)o.position.add(shift)
        // Le fasi successive conservano i kit già posati. Solo la ferramenta
        // del giunto corrente risalta attraverso il legno.
        o.material.depthTest=!current
        o.material.depthWrite=!current
        o.material.emissive.set(current?0x095578:0)
        o.material.color.set(current?0x26b5f5:part.color)
        o.renderOrder=current?21:0
      }
      else if(d.device)o.visible=end||installed.has(d.device.module??0)&&!d.device.part||tops.has(d.device.part)
      else if(d.stageJoint!=null){
        o.visible=!end&&step.joints.includes(d.stageJoint)
        d.origin??=o.position.clone()
        o.position.copy(d.origin)
        const joint=m.joints[d.stageJoint]
        // Se le due pareti entrano assieme, i tasselli interni seguono
        // il gruppo. Negli altri casi restano nel pezzo già montato.
        if(o.visible&&active.has(joint.edge)&&active.has(joint.face))o.position.add(shift)
      }
      else o.visible=end
      continue
    }
    const current=active.has(o.name),past=prior.has(o.name),future=!current&&!past
    const mat=o.material
    d.origin??=o.position.clone()
    d.baseColour??=mat.color.clone()
    o.position.copy(d.origin)
    o.visible=!future||ghost
    if(current)o.position.add(shift)
    mat.transparent=!!future;mat.opacity=future?.07:1;mat.depthWrite=!future
    o.children[0].material.opacity=future?.095:current?1:.43
    if(current)mat.color.set(0x42c4d8)
    else mat.color.copy(d.baseColour)
  }
}
export function trialTenons(root,m){
  const templates=new Map()
  for(const t of m.tenons){
    const k=[t.d,t.length,t.axis,t.run??2].join('-')
    if(!templates.has(k))templates.set(k,tenonGeometry(t))
    const node=new T.Mesh(templates.get(k),new T.MeshBasicMaterial({color:0xef8b1d,transparent:true,opacity:.96,depthTest:false,depthWrite:false}))
    node.position.fromArray(t.center)
    node.renderOrder=20
    node.userData.stageJoint=t.joint
    root.add(node)
  }
}
