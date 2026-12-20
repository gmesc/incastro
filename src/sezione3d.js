import * as T from 'three'
import {coordinate,sliceModel} from './viste.js'
import {mountColors} from './sospensione3d.js'

// Il piano vive nello spazio del mobile. Cambiare la camera non sposta il
// taglio. Aggiorniamo soltanto le coperture quando scorre il cursore.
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
  function update(m,depth,selected,f={axis:2,u:0,v:1,sign:-1,start:0}){
    clear()
    const c=coordinate(f,depth)
    plane.normal.set(0,0,0).setComponent(f.axis,f.sign)
    plane.constant=-f.sign*c
    const {pieces,pegs,mounts}=sliceModel(m,f,depth)
    const positions=[],colors=[],lines=[]
    const point=([x,y],gap=0)=>{
      const p=[]
      p[f.axis]=c-gap*f.sign;p[f.u]=x;p[f.v]=y
      return p
    }
    const corners=([x,y,X,Y])=>[[x,y],[X,y],[X,Y],[x,Y]]
    function add(loop,color,outline=false){
      const tint=new T.Color(color)
      for(let k=1;k+1<loop.length;k++)for(const i of [0,k,k+1]){
        positions.push(...point(loop[i]))
        colors.push(tint.r,tint.g,tint.b)
      }
      if(outline)border(loop)
    }
    function border(loop){
      loop.forEach((a,i)=>lines.push(...point(a,.03),...point(loop[(i+1)%loop.length],.03)))
    }
    for(const {part,patches,outline,polygon,polygons,contour} of pieces){
      const tint=part.id===selected?0xf1aa38:part.role==='back'?0xc5d8db:part.kind==='V'?0xe5ae70:0xf7d4a4
      if(polygons){
        for(const loop of polygons)add(loop,tint)
        if(polygons.length)border(contour)
      }else if(polygon)add(polygon,tint,true)
      else{
        for(const patch of patches)add(corners(patch),tint)
        if(patches.length)border(corners(outline))
      }
    }
    for(const {cut,bands} of pegs)add(corners(cut),0x0a8664,!bands)
    for(const {mount,cut} of mounts)add(corners(cut),mountColors[mount.kind],true)
    if(!positions.length)return
    const geom=new T.BufferGeometry()
    geom.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    geom.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    const edge=new T.BufferGeometry()
    edge.setAttribute('position',new T.Float32BufferAttribute(lines,3))
    caps.add(new T.Mesh(geom,mat),new T.LineSegments(edge,contour))
  }
  return {apply,update,plane}
}
