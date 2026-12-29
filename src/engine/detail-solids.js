import {BufferGeometry,Float32BufferAttribute,Mesh,MeshStandardMaterial} from 'three'

let kernel
export function setSolidKernel(api){api.setup();kernel=api}
export const plane=axis=>[[2,1],[0,2],[0,1]][axis]

// Le coordinate di tutti i prismi sono relative al minimo del pezzo.
// Le pareti nere e la luce delle cave vengono ricavate dalle normali reali.
function construct(piece,base,steps){
  if(!kernel)throw Error('Motore per i dettagli non disponibile. Riapri Incastro.')
  const {Manifold:M}=kernel,owned=[]
  const keep=obj=>{owned.push(obj);return obj}
  try{
    let body
    if(base){
      const mesh=new kernel.Mesh({numProp:3,vertProperties:base.attributes.position.array,triVerts:Uint32Array.from(base.index.array)})
      body=keep(new M(mesh.merge()))
    }
    const half=piece.size.map(x=>x/2)
    for(const {axis,lo,hi,loop,kind,taper} of steps){
      const [u,v]=plane(axis)
      const origin=[half[u],half[v]],scale=[1,1]
      // La bocca è sul lato superiore dell'estrusione. Il profilo parte
      // dal fondo allargato e si restringe fino al bordo di presa.
      if(taper){origin[taper.axis]=taper.center;scale[taper.axis]=taper.factor}
      const poly=loop.map(pt=>[pt[0]-origin[0],pt[1]-origin[1]])
      const sign=axis===2?1:-1
      if(poly.reduce((n,[x,y],j)=>n+x*poly[(j+1)%poly.length][1]-y*poly[(j+1)%poly.length][0],0)<0)poly.reverse()
      const XYZ=[0,1,2].map(j=>[+(j===u),+(j===v),j===axis?sign:0])
      const offset=[0,0,0];offset[axis]=(sign>0?lo:hi)-half[axis]
      offset[u]=origin[0]-half[u];offset[v]=origin[1]-half[v]
      const matrix=[0,1,2].flatMap(k=>[...XYZ.map(row=>row[k]),0]).concat(offset,1)
      const solid=keep(keep(M.extrude([poly],hi-lo,0,0,scale)).transform(matrix))
      body=!body?solid:keep(kind==='remove'?body.subtract(solid):body.add(solid))
    }
    const out=body.getMesh(),pos=[],indices=[],shade=[]
    if(!out.triVerts.length)throw Error('Il taglio elimina il pezzo.')
    const p=out.vertProperties
    for(const i of out.triVerts){
      const k=i*out.numProp
      pos.push(p[k],p[k+1],p[k+2]);indices.push(indices.length);shade.push(1)
    }
    const g=new BufferGeometry()
    g.setIndex(indices)
    g.setAttribute('position',new Float32BufferAttribute(pos,3))
    g.setAttribute('uv',new Float32BufferAttribute(new Float32Array(indices.length*2),2))
    g.setAttribute('shade',new Float32BufferAttribute(shade,1))
    g.computeVertexNormals()
    return g
  }catch(e){throw Error(piece.id+' · Geometria dei dettagli non valida. '+e.message)}
  finally{for(const item of owned.reverse())item.delete();base?.dispose()}
}
export function detailedPanel(piece,base){
  const cuts=piece.operations?.flatMap(op=>op.solids.filter(s=>s.kind!=='item'))
  return cuts?.length?construct(piece,base,cuts):base
}
export function eachFitting(o,fn){
  let j=0
  for(const op of o.operations||[])for(const s of op.solids)if(s.kind==='item'){
    const geo=construct(o,null,[s])
    if(o.turned)geo.rotateY(Math.PI)
    fn(geo,s,o.id+'_DT'+(++j),op)
  }
}
export function attachDetails(mesh,o){
  eachFitting(o,(geo,s,id,op)=>{
    const part=new Mesh(geo,new MeshStandardMaterial({color:s.color,roughness:.65}))
    part.name=id
    if(op.group===2||op.variant==='rail')part.userData.accessory={variant:op.variant,target:op.target,board:op.accessory}
    mesh.add(part)
  })
}
