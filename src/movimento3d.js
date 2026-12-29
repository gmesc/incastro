import {Box3,Matrix4,Vector3 as V} from 'three'
import {movingDoors} from './cucina3d.js'
import {motions,openings,interpolateOpenings} from './ferramenta3d.js'

// I pannelli e la ferramenta condividono la stessa trasformazione. La
// geometria lavorata rimane in GPU anche durante il trascinamento.
export function movement(m,panels,hardware,initial,draw){
  let pose=initial,frame=0,transforms
  const moving=panels.map(mesh=>({mesh,home:mesh.position.clone()}))
  function apply(values){
    pose=values
    transforms=motions(m,pose)
    for(const {mesh,home} of moving){
      const tr=transforms.get(mesh.name)
      mesh.position.copy(home).applyMatrix4(tr)
      mesh.quaternion.setFromRotationMatrix(tr)
    }
    hardware?.(transforms)
  }
  const stop=()=>{cancelAnimationFrame(frame);frame=0}
  function to(value,only,animate,progress){
    stop()
    const final=openings(m,value,only),start=pose
    const code=only&&!Array.isArray(only)?m.parts.find(o=>o.id===only)?.drawer:null
    const target=code&&m.drawers.find(d=>d.code===code&&d.coveredBy)
    const delta=Math.max(0,...Array.from(final,([k,v])=>Math.abs(start.get(k)-v)))
    if(!animate||!delta||matchMedia('(prefers-reduced-motion: reduce)').matches){
      apply(final);draw();progress(value,true)
      return
    }
    let begun
    function tick(now){
      begun??=now
      const t=Math.min(1,(now-begun)/Math.max(160,680*delta)),ease=t*t*(3-2*t)
      const values=interpolateOpenings(m,start,final,ease)
      apply(values)
      const fraction=target?(values.get(target.coveredBy)+values.get(target.face))/2:Math.max(0,...values.values())
      progress(t===1?value:fraction,t===1)
      draw()
      frame=t<1?requestAnimationFrame(tick):0
    }
    frame=requestAnimationFrame(tick)
  }
  apply(initial)
  return {to,stop,get transforms(){return transforms},get running(){return !!frame}}
}

// Inquadra la corsa completa una sola volta, così lo zoom resta costante
// mentre si sposta il cursore. Le quote esterne restano quelle del mobile.
export function travelBox(m,closed,only){
  const box=closed.clone()
  for(const step of [.5,1]){
    const transforms=motions(m,step,only)
    for(const o of [...m.parts.filter(q=>q.drawer||q.travel||q.moveWith),...movingDoors(m)]){
      if(!transforms.has(o.id))continue
      const lo=new V(...o.xyz)
      box.union(new Box3(lo,lo.clone().add(new V(...o.size))).applyMatrix4(transforms.get(o.id)))
    }
  }
  return box
}

export function fittingFrame(root,m,article,place,fraction,transforms){
  const seat=place.holes?.find(h=>h.kind==='threaded')
  if(seat){
    // La normale esterna della faccia segue la rotazione dell'anta.
    const tr=transforms?.get(seat.part)
    const axis=new V().setComponent(seat.axis,seat.sign)
    const center=new V(...seat.point).addScaledVector(axis,seat.length/2)
    const eye=new V(.32,.28,.32).setComponent(seat.axis,-seat.sign).normalize()
    if(tr){eye.transformDirection(tr);center.applyMatrix4(tr)}
    const side=Math.max(30,seat.body*2.2,seat.length*1.4)
    return {center,eye,size:new V(side,side,side)}
  }
  const box=new Box3(),matrix=new Matrix4()
  const rail=m.slides?.find(g=>g.group===place.key)
  for(const mesh of root.children){
    if(mesh.userData.fitting?.group===place.key)box.expandByObject(mesh)
    const batch=mesh.userData.hardware
    if(!batch)continue
    mesh.geometry.computeBoundingBox()
    for(const [i,item] of batch.entries()){
      if(item.group!==place.key)continue
      mesh.getMatrixAt(i,matrix)
      const b=mesh.geometry.boundingBox.clone().applyMatrix4(matrix)
      if(rail&&item.part&&item.part!==rail.wall){
        const dz=item.factor*rail.travel
        b.min.z-=fraction*dz
        b.max.z+=(1-fraction)*dz
      }
      box.union(b)
    }
  }
  if(place.center)box.setFromCenterAndSize(new V(...place.center),new V(55,55,55))
  if(box.isEmpty())return
  const {dir}=place
  const eye={
    hinge:[dir,.5,-.78],guide:[dir,-.56,.47],rail:[.24,.36,-1],
    hanger:[dir,.35,-.78],peg:[.74,.49,1]
  }[article.kind]
  return {center:box.getCenter(new V()),size:box.getSize(new V()),eye:new V(...(eye||[.75,.6,1])).normalize()}
}
