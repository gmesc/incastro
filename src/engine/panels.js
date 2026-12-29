import * as T from 'three'
import {engine} from './kernel.js'
import {mats,plyCount} from '../finiture.js'
import {machinedGeometry} from '../incastri.js'
import {boxGeometry,cleatGeometry,grooveGeometry} from '../geometria.js'
import {frontPart} from '../ferramenta.js'
const clamp=T.MathUtils.clamp
const grainAxis={V:1,H:0,T:2,F:1,P:0}
// Ambientazione delle superfici secondo le distanze dai pannelli adiacenti.
// La luce attenua sul fondo di ciascun vano e alle giunzioni reali.
function panelGeometry(p,m,piece,idx,exploded,milled,others,physical){
  const axis=grainAxis[piece.kind]
  const lightPreview=m.combined&&m.parts.length>120
  const density=v=>physical?1:lightPreview?Math.min(10,Math.ceil(v/80)):Math.min(65,Math.ceil(v/22))
  const g=piece.bevel?cleatGeometry(piece):
    milled||piece.operations||piece.routes?.length||piece.recess||piece.mitres?.length?machinedGeometry(piece,piece.channel||m.groove,milled||[]):
    piece.groove?grooveGeometry(piece,piece.channel||m.groove,!lightPreview&&!physical):boxGeometry(piece.size,piece.size.map(density))
  const {position:q,normal:n,uv,shade}=g.attributes
  const key=piece.mat||p.mat
  const scale=mats[key][2]?1680:510
  const edge=(piece.layers??(key==='betulla'))?{V:0,T:0,H:1,F:2,P:2}[piece.kind]:null
  const layers=edge!=null?piece.layers||plyCount(piece.t):0
  if(engine()){
    const surface=engine().surface({position:q.array,normal:n.array,shade:shade?.array,
      axis,scale,edge,layers,t:piece.t,origin:piece.grainOrigin,side:piece.kind==='F'?1:-1,
      offset:[.5+(idx*.297%1-.5)*.29,.5+(idx*.619%1-.5)*.61],physical,
      center:piece.xyz.map((x,i)=>x+piece.size[i]/2),extent:[p.w,p.h,p.base,m.D],
      open:piece.role!=='base'&&!frontPart(piece)&&!exploded,back:p.back,rear:piece.role==='back',
      foot:!exploded&&piece.role==='base',neighbors:others})
    g.setAttribute('uv',new T.BufferAttribute(surface.uv,2))
    if(surface.ply)g.setAttribute('ply',new T.BufferAttribute(surface.ply,1))
    if(surface.colors)g.setAttribute('color',new T.BufferAttribute(surface.colors,3))
    return g
  }
  const ply=edge==null?null:new Float32Array(q.count)
  const colors=[]
  for(let i=0;i<q.count;i++){
    const v=[q.getX(i),q.getY(i),q.getZ(i)], a=[n.getX(i),n.getY(i),n.getZ(i)]
    const face=a.map(Math.abs).indexOf(Math.max(...a.map(Math.abs)))
    const u=face===axis?(face+1)%3:axis
    const b=3-u-face
    if(piece.grainOrigin&&face===2){
      const [ox,oy]=piece.grainOrigin
      uv.setXY(i,(v[u]+ox)/scale,((piece.kind==='F'?v[b]:-v[b])+oy)*2/scale)
    }else uv.setXY(i,v[u]/scale+.5+(idx*.297%1-.5)*.29,v[b]*2/scale+.5+(idx*.619%1-.5)*.61)
    if(ply&&face!==edge)ply[i]=1+layers*(v[edge]/piece.t+.5)
    if(physical)continue
    const [x,y,z]=v.map((r,k)=>r+piece.xyz[k]+piece.size[k]/2)
    let light=1.12+a[1]*.18-a[0]*.16+a[2]*.045
    if(face===axis)light*=.89
    if(shade)light*=shade.getX(i)
    const open=piece.role!=='base'&&!frontPart(piece)&&!exploded
    const inner=open&&((face===0&&x>1&&x<p.w-1)||(face===1&&y>p.base+1&&y<p.h-1)||(face===2&&piece.role==='back'&&a[2]>0))
    if(inner){
      const deep=clamp(-z/m.D,0,1)
      light*=1-(p.back?.46:.25)*Math.sqrt(deep)*(p.back?1:Math.sin(Math.PI*deep))
      if(piece.role==='back')light*=1.12
    }
    const coords=[x,y,z]
    for(const o of others){
      if(a[face]>0?o.xyz[face]+o.size[face]<coords[face]+.05:o.xyz[face]>coords[face]-.05)continue
      const du=Math.max(o.xyz[u]-coords[u],coords[u]-o.xyz[u]-o.size[u],0)
      const dv=Math.max(o.xyz[b]-coords[b],coords[b]-o.xyz[b]-o.size[b],0)
      const dist=Math.sqrt(du*du+dv*dv)
      if(dist<170)light*=1-.25*Math.exp(-dist/25)-.18*Math.exp(-dist/75)
    }
    if(!exploded&&piece.role==='base')light*=.54
    colors.push(light,light,light)
  }
  if(ply)g.setAttribute('ply',new T.BufferAttribute(ply,1))
  if(!physical)g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return g
}

function outlines(g){
  if(!engine()||!g.index||g.index.count>1500000)return new T.EdgesGeometry(g,22)
  const vertices=engine().edges(g.attributes.position.array,g.index.array,22)
  return new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(vertices,3))
}

// Una generazione per vista. Non trattenere l'intera storia dei modelli in GPU.
// Le ombre di contatto dipendono anche dai vicini, finitura e grana dagli assi.
export function panelCache(){
  const owned=new WeakSet()
  let previous=new Map(),next,reused=0
  function panel(p,m,o,i,exploded,milled,physical=false){
    const light=m.combined&&m.parts.length>120
    const neighbors=physical||exploded||light?[]:m.parts.filter(b=>b!==o&&!frontPart(b)&&
      b.xyz.every((x,k)=>x<=o.xyz[k]+o.size[k]+1&&x+b.size[k]>=o.xyz[k]-1))
    const signature=JSON.stringify([i,physical,light,exploded,o.kind,o.role,o.size,o.xyz,o.a,o.b,o.t,
      o.mat||p.mat,o.layers,o.turned,o.grainOrigin,o.bevel,o.mitres,o.groove,o.routes,o.channel||m.groove,o.notches,o.cutouts,o.recess,o.operations,
      milled,p.w,p.h,p.base,p.back,m.D,neighbors.map(b=>[b.xyz,b.size])])
    let entry=previous.get(o.id)
    if(entry?.signature===signature)reused++
    else{
      const geo=panelGeometry(p,m,o,i,exploded,milled,neighbors,physical)
      const source=milled||o.operations||o.routes?.length||o.recess||o.bevel||o.mitres?.length?geo:o.groove?grooveGeometry(o,o.channel||m.groove,false):boxGeometry(o.size)
      const edges=outlines(source)
      if(source!==geo)source.dispose()
      owned.add(geo);owned.add(edges)
      entry={signature,geo,edges}
    }
    next.set(o.id,entry)
    return entry
  }
  return {panel,owns:g=>owned.has(g),
    begin(){next=new Map();reused=0},
    finish(){
      for(const [id,entry] of previous)if(next.get(id)!==entry){
        entry.geo.dispose();entry.edges.dispose()
      }
      previous=next
    },
    stats:()=>({pieces:previous.size,reused})
  }
}
