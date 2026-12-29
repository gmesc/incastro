import {handleParts} from './maniglie.js'
import {projectingPins} from './schiena.js'
import {engine} from './engine/kernel.js'
import {Vector3 as V} from 'three'
import {round} from './misure.js'
import {motions,openings} from './ferramenta3d.js'
import {movingDoors} from './cucina3d.js'

const axes=[new V(1,0,0),new V(0,1,0),new V(0,0,1)]
const stable=1e-6
export function roomBoxes(m,room){
  if(!room)return []
  return room.items.map(({x,y,z,w,h,d,name,type},i)=>({
    id:'LO'+(i+1),role:'obstacle',type,name,xyz:[x-room.x,y-room.y,z-room.z-m.D-m.rear],size:[w,h,d]
  }))
}
// Sei semispazi in coordinate del modello. N punta verso l'interno.
// Il rilievo può restringersi in pianta e in altezza verso destra.
export function roomPlanes(m,r){
  if(!r)return []
  const origin=new V(r.x,r.y,r.z+m.D+m.rear)
  const plane=(id,name,a,b,c,limit)=>{
    const normal=new V(a,b,c),length=normal.length()
    return {id,name,normal:normal.normalize(),distance:normal.dot(origin)-limit/length}
  }
  return [
    plane('LS','Parete sinistra',1,0,-r.left/r.d,0),plane('LD','Parete destra',-1,0,r.right/r.d,-r.w),
    plane('LP','Pavimento',0,1,0,0),plane('LC','Soffitto',r.slope/r.w,-1,0,-r.h),
    plane('LR','Parete posteriore',0,0,1,0),plane('LF','Parete frontale',0,0,-1,-r.d)
  ]
}
export function obb(o,tr){
  const half=o.size.map(v=>v/2),center=new V(...o.xyz).add(new V(...half))
  if(tr)center.applyMatrix4(tr)
  const local=tr?axes.map(v=>v.clone().transformDirection(tr)):axes
  const box={o,half,center,local}
  box.bounds=tr?axes.map(v=>radius(box,v)):half
  return box
}
const radius=(a,v)=>a.half[0]*Math.abs(a.local[0].dot(v))+a.half[1]*Math.abs(a.local[1].dot(v))+a.half[2]*Math.abs(a.local[2].dot(v))
export const wallSpace=(a,p)=>p.normal.dot(a.center)+p.distance-radius(a,p.normal)
// Teorema degli assi separatori per parallelepipedi orientati. Gli assi
// quasi paralleli non sono affidabili come normali di separazione.
// Valore negativo = compenetrazione, positivo = separazione proiettata.
export function separation(a,b,limit=Infinity){
  if(engine())return engine().separation(a,b,limit)
  const v=new V().subVectors(b.center,a.center)
  let max=-Infinity
  const cross=new V()
  function test(n){
    max=Math.max(max,Math.abs(n.dot(v))-radius(a,n)-radius(b,n))
    return max>=limit
  }
  for(const n of a.local)if(test(n))return max
  for(const n of b.local)if(test(n))return max
  for(const u of a.local)for(const w of b.local){
    cross.crossVectors(u,w)
    if(cross.lengthSq()>1e-14&&test(cross.normalize()))return max
  }
  return max
}
function near(a,b,limit){
  for(let i=0;i<3;i++)if(Math.abs(a.center.getComponent(i)-b.center.getComponent(i))>=a.bounds[i]+b.bounds[i]+limit-stable)return false
  return true
}
export function motionOptions(m){
  const options=movingDoors(m).map(o=>({id:o.id,name:o.name,measure:o.slide?.travel??(o.angle||90),unit:o.slide?'mm':'°'}))
  for(const d of m.drawers||[])options.push({id:d.face,name:'Cassetto '+d.code+
    (d.coveredBy?' interno · dopo '+d.coveredBy:d.coverCount?' · frontale alto':''),
    measure:d.travel,unit:'mm',...(d.coveredBy?{coveredBy:d.coveredBy}:{})})
  for(const o of m.parts)if(o.travel)options.push({id:o.id,name:o.name,measure:o.travel,unit:'mm'})
  return options
}
// Volumi di ingombro degli apparecchi. Le cornici, la vasca e il collo del
// rubinetto hanno occupazioni diverse dalla scatola del prodotto intero.
export function collisionDevices(m){
  return (m.devices||[]).flatMap(a=>{
    const [x,y,z]=a.xyz,[w,h,d]=a.size
    const item=(xyz,size,tag='')=>({...a,id:a.id+tag,name:a.name,role:'device',xyz,size})
    if(a.toe&&a.kind==='dishwasher')return [item([x,y+a.toeH,z],[w,h-a.toeH,d]),item(a.xyz,[w,a.toeH,d-a.toe],'-P')]
    if(a.kind==='tap')return [item(a.xyz,a.size),item([x,y+h*.68,z],[w,h*.32,d+a.reach],'-B')]
    if(a.kind==='sink'||a.kind==='hob'){
      const [W,D]=a.cut
      return [item([x+(w-W)/2,y,z+(d-D)/2],[W,h,D])]
    }
    if(a.kind==='hood'){
      const [,W,cy,D]=a.core
      const [cx,dy,diameter,H]=a.duct
      const offset=a.depthOffset||0
      return [item([x+(w-W)/2,y,offset-cy-D/2],[W,h,D]),item([x,y-11,z],[w,11,d],'-F'),
        ...(diameter&&H>h?[item([(a.moduleX||0)+cx-diameter/2,y+h,offset-dy-diameter/2],[diameter,H-h,diameter],'-T')]:[])]
    }
    if(a.kind==='oven')return [item([x+(w-a.bodyW)/2,y,z],[a.bodyW,Math.min(h,a.opening),d])]
    return [item(a.xyz,a.size)]
  })
}
function entries(m,room){
  const panels=m.parts.map(o=>o.trimmedHeight?{...o,size:[o.size[0],o.trimmedHeight,o.size[2]]}:o)
  const boxes=panels.concat(m.parts.flatMap(handleParts),movingDoors(m).filter(o=>o.id.endsWith('-SPORT')),collisionDevices(m),projectingPins(m))
  const fronts=new Map()
  for(const d of m.drawers||[])for(const key of ['face','left','right','inner','back','floor'])fronts.set(d[key],d.face)
  const members=boxes.map(o=>({o,group:o.owner||fronts.get(o.id)||o.moveWith||(o.role==='door'||o.travel?o.id:''),home:obb(o)}))
  return {members,obstacles:roomBoxes(m,room).map(o=>obb(o)),planes:roomPlanes(m,room)}
}
export function roomCheck(m,room){
  const out=[]
  if(!room)return out
  const {members,obstacles,planes}=entries(m,room)
  const worst=new Map()
  for(const {home:a,o} of members){
    for(const b of obstacles)if(near(a,b,0)){
      const v=separation(a,b)
      if(v< -stable)out.push({a:o.id,b:b.o.id,name:b.o.name,space:round(v)})
    }
    for(const b of planes){
      const v=wallSpace(a,b)
      if(v< -stable&&(!worst.has(b.id)||v<worst.get(b.id).space))worst.set(b.id,{a:o.id,b:b.id,name:b.name,space:round(v)})
    }
  }
  return [...out,...worst.values()]
}
function hitsParentOnly(hit,active,id){
  return !active.some(q=>q.group===id&&(q.o.id===hit.a||q.o.id===hit.b))
}
export function compileMotion(m,room,selected='',margin=0,individual=false){
  // Il collaudo degli interni include il movimento obbligato del portante.
  // Nella prova di tutti gli altri frontali gli interni restano chiusi.
  const nested=individual&&!selected?(m.drawers||[]).filter(d=>d.coveredBy):[]
  if(nested.length){
    const outside=compileMotion(m,room,motionOptions(m).filter(o=>!o.coveredBy).map(o=>o.id),margin,true)
    const inside=nested.map(d=>({id:d.face,check:compileMotion(m,room,d.face,margin)}))
    const active=outside.active.concat(inside.flatMap(({id,check})=>check.active.filter(q=>q.group===id)))
    return {active,at(t){
      const rows=outside.at(t)
      for(const {id,check} of inside)for(const hit of check.at(t)){
        if(!hit.a||hitsParentOnly(hit,check.active,id))continue
        rows.push({...hit,front:id,key:id+' · '+hit.key})
      }
      return rows
    }}
  }
  const {members,obstacles,planes}=entries(m,room)
  const pose=openings(m,1,selected),active=members.filter(q=>pose.get(q.group))
  const rest=members.filter(q=>!pose.get(q.group)).map(q=>q.home).concat(obstacles)
  // Il contatto di montaggio già presente a riposo non è un urto. Le
  // luci minime già insufficienti restano disponibili nell'assistente.
  const baseline=new Map()
  for(const {home:a,o} of active){
    for(const b of rest)if(near(a,b,margin))baseline.set(o.id+'/'+b.o.id,separation(a,b))
    for(const wall of planes)baseline.set(o.id+'/'+wall.id,wallSpace(a,wall))
  }
  for(let i=0;i<active.length;i++)for(let j=i+1;j<active.length;j++){
    const a=active[i].home,b=active[j].home
    if(near(a,b,margin)){
      const gap=separation(a,b)
      baseline.set(a.o.id+'/'+b.o.id,gap)
      if(individual)baseline.set(b.o.id+'/'+a.o.id,gap)
    }
  }
  const fronts=individual?new Map(active.map(q=>[q.o.id,q.group])):null
  const batch=engine()?.contacts(active,rest,margin,individual)
  function at(t){
    const tr=motions(m,t,selected),list=[]
    const moved=active.map(q=>({group:q.group,box:obb(q.o,tr.get(q.o.owner||q.o.id))}))
    function record(a,b,space){
      const key=a.id+'/'+b.id,previous=baseline.get(key)
      if(space>=margin-stable||previous!=null&&space>=previous-stable)return
      list.push({key,a:a.id,b:b.id,name:b.name,space:round(space),collision:space< -stable,...(fronts?{front:fronts.get(a.id)}:{})})
    }
    if(batch){
      batch(moved,record,a=>{for(const wall of planes)record(a.o,wall,wallSpace(a,wall))})
      return list
    }
    function compare(a,b){
      if(near(a,b,margin))record(a.o,b.o,separation(a,b,margin))
    }
    for(const [i,{group,box:a}] of moved.entries()){
      for(const b of rest)compare(a,b)
      // Nella prova singola ogni cassetto si muove come un insieme. Gli
      // altri frontali restano chiusi. Un solo calcolo delle pose per t.
      if(individual){
        for(const b of active)if(b.group!==group)compare(a,b.home)
      }else for(let j=i+1;j<moved.length;j++)if(moved[j].group!==group)compare(a,moved[j].box)
      for(const wall of planes)record(a.o,wall,wallSpace(a,wall))
    }
    return list
  }
  return {at,active}
}
export function simulate(m,{room,selected='',margin=0,steps=120,individual=false,progress}={}){
  const {at,active}=compileMotion(m,room,selected,margin,individual)
  if(!active.length)return {hits:[],steps:0}
  steps=Math.min(720,Math.max(12,Math.ceil(steps)))
  const found=new Map()
  for(let i=1;i<=steps;i++){
    if(i%24===0)progress?.(i/(steps+1))
    const t=i/steps
    for(const row of at(t)){
      const old=found.get(row.key)
      if(old){
        old.last=t
        if(row.space<old.worst){old.worst=row.space;old.peak=t}
        if(!old.collision&&row.collision){old.collision=true;old.impact=t}
        continue
      }
      found.set(row.key,{...row,first:t,last:t,peak:t,worst:row.space,impact:row.collision?t:null})
    }
  }
  // Affinamento solo degli attraversamenti osservati, senza assumere
  // monotonia sull'intero arco di apertura.
  const hits=[...found.values()].sort((a,b)=>a.first-b.first)
  function refine(t,hit,collision){
    let lo=t-1/steps,hi=t
    for(let i=0;i<8;i++){
      const pivot=(lo+hi)/2
      if(at(pivot).some(r=>r.key===hit.key&&(!collision||r.collision)))hi=pivot
      else lo=pivot
    }
    return hi
  }
  for(const h of hits.slice(0,15)){
    h.first=refine(h.first,h,false)
    if(h.impact)h.impact=refine(h.impact,h,true)
  }
  progress?.(1)
  return {hits:hits.sort((a,b)=>a.first-b.first),steps}
}
