import * as T from 'three'
import {sectionAt} from './sezione.js'

// Coperture sul piano di taglio, separate dal mobile per non rigenerare
// le mesh lavorate mentre si fa scorrere la sezione.
export function sectionRenderer(scene){
  const plane=new T.Plane(new T.Vector3(0,0,-1),0)
  const caps=new T.Group()
  scene.add(caps)
  const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
  const contour=new T.LineBasicMaterial({color:0x473726,depthTest:true})
  function clear(){
    for(const object of caps.children)object.geometry.dispose()
    caps.clear()
  }
  function apply(root,on){
    root.traverse(o=>{if(o.material)o.material.clippingPlanes=on?[plane]:null})
    if(!on)clear()
  }
  function update(m,depth,selected){
    clear()
    plane.constant=-depth
    const {pieces,pegs}=sectionAt(m,depth)
    const positions=[],colors=[],lines=[]
    const z=-depth
    function add([x,y,X,Y],color,outline=false){
      const c=new T.Color(color)
      positions.push(x,y,z,X,y,z,X,Y,z,x,y,z,X,Y,z,x,Y,z)
      for(let i=0;i<6;i++)colors.push(c.r,c.g,c.b)
      if(outline)border([x,y,X,Y])
    }
    function border([x,y,X,Y]){
      lines.push(x,y,z+.03,X,y,z+.03,X,y,z+.03,X,Y,z+.03,X,Y,z+.03,x,Y,z+.03,x,Y,z+.03,x,y,z+.03)
    }
    for(const {part,patches,outline} of pieces){
      for(const patch of patches)add(patch,part.id===selected?0xf1aa38:part.role==='back'?0xc5d8db:part.kind==='V'?0xe5ae70:0xf7d4a4)
      border(outline)
    }
    for(const {cut} of pegs)add(cut,0x0a8664,true)
    if(!positions.length)return
    const geom=new T.BufferGeometry()
    geom.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    geom.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    const edge=new T.BufferGeometry()
    edge.setAttribute('position',new T.Float32BufferAttribute(lines,3))
    caps.add(new T.Mesh(geom,mat),new T.LineSegments(edge,contour))
  }
  return {apply,update}
}
