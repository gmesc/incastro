import {BoxGeometry,CylinderGeometry,Mesh,MeshStandardMaterial} from 'three'
import {handleParts} from './maniglie.js'

export function handleGeometry(o){
  const [w,h,d]=o.size
  if(o.axis==null)return new BoxGeometry(w,h,d)
  const r=(o.axis===0?h:w)/2
  const geometry=new CylinderGeometry(r,r,o.size[o.axis],24)
  return o.axis===0?geometry.rotateZ(Math.PI/2):o.axis===2?geometry.rotateX(Math.PI/2):geometry
}
export function attachHandle(mesh,panel){
  for(const piece of handleParts(panel)){
    const item=new Mesh(handleGeometry(piece),new MeshStandardMaterial({color:piece.tint,roughness:.36,metalness:.46}))
    item.name=piece.id
    item.position.fromArray(piece.xyz.map((a,k)=>a+piece.size[k]/2-panel.xyz[k]-panel.size[k]/2))
    mesh.add(item)
  }
}
