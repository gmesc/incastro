import {routeBox} from './cave.js'
import {recessCenter,recessSections} from './sezione-prese.js'
import {round} from './misure.js'
import {sectionBevels} from './coste.js'
import {allPockets} from './ferramenta.js'
import {cleatSection} from './geometria.js'
import {visibleMounts} from './sospensione3d.js'

// Taglio virtuale nel piano XY alla quota z = -d, misurata dal fronte
// del corpo. Le maschere corrispondono al profilo usato in incastri.js.
const sideInfo={dx:[0,1],sx:[0,-1],sopra:[1,1],sotto:[1,-1]}
const rect=(x,y,w,h)=>[x,y,x+w,y+h]
const inside=(q,a,b)=>q>a+1e-6&&q<b-1e-6
export function removeRect(box,hole){
  const [x,y,u,v]=box
  const a=Math.max(x,hole[0]),b=Math.max(y,hole[1]),c=Math.min(u,hole[2]),d=Math.min(v,hole[3])
  if(c<=a||d<=b)return [box]
  return [[x,y,a,v],[c,y,u,v],[a,y,c,b],[a,d,c,v]].filter(([x,y,u,v])=>x<u&&y<v)
}
// Intersezione esatta con una sezione verticale. Per le facce orizzontali
// approssima solo i raggi raccordati, come per i fori della ferramenta.
export function apertureSections(part,axis,c){
  const [x,y,z]=part.xyz,[,t,d]=part.size,rows=part.recess?recessSections(part,axis,c):[]
  for(const cut of part.cutouts||[]){
    const X=x+cut.x,Z=z+d-cut.y,a=cut.w/2,b=cut.d/2,r=cut.r
    const inset=u=>r-Math.sqrt(Math.max(0,r*r-Math.max(0,u+r)**2))
    if(axis===2&&Math.abs(c-Z)<b){
      const half=a-inset(Math.abs(c-Z)-b)
      rows.push([X-half,y,X+half,y+t])
    }else if(axis===0&&Math.abs(c-X)<a){
      const half=b-inset(Math.abs(c-X)-a)
      rows.push([y,Z-half,y+t,Z+half])
    }else if(axis===1&&inside(c,y,y+t)){
      if(b>r)rows.push([X-a,Z-b+r,X+a,Z+b-r])
      if(r)for(let i=0;i<24;i++){
        const lo=b-r+i*r/24,hi=b-r+(i+1)*r/24,half=a-inset((lo+hi)/2-b)
        rows.push([X-half,Z+lo,X+half,Z+hi],[X-half,Z-hi,X+half,Z-lo])
      }
    }
  }
  return rows
}
export function profileCut(o,depth,tenon=false){
  const c=tenon?o.center:o.point
  if(o.axis===2){
    const lo=c[2]+(tenon?-o.length/2:Math.min(0,o.sign*o.depth))
    if(!inside(-depth,lo,lo+(tenon?o.length:o.depth)))return null
    const w=o.run===0?o.width:o.d,h=o.run===1?o.width:o.d
    return rect(c[0]-w/2,c[1]-h/2,w,h)
  }
  const run=o.run??2,extra=(o.width-o.d)/2
  const end=Math.max(0,Math.abs(-depth-c[2])-(run===2?extra:0))
  if(end>=o.d/2)return null
  const r=Math.sqrt((o.d/2)**2-end**2)+(run===2?0:extra)
  const lo=tenon?c[o.axis]-o.length/2:c[o.axis]+Math.min(0,o.sign*o.depth)
  const length=tenon?o.length:o.depth
  return o.axis?rect(c[0]-r,lo,2*r,length):rect(lo,c[1]-r,length,2*r)
}
// A 90° il raggio diminuisce di un millimetro per mm di profondità.
// Per la vista lungo l'asse della punta basta un disco alla quota esatta.
// Per un taglio laterale approssimiamo solo la parte inclinata a fasce.
export function bevelSections(h,axis,c){
  if(!h.flare)return [h]
  const k=h.axis
  const drill=(d,offset,depth)=>{
    const point=[...h.point]
    point[k]+=h.sign*offset
    return {...h,point,depth,d,width:d,flare:0}
  }
  if(k===axis)return [drill(Math.max(h.d,h.flare-2*Math.abs(c-h.point[k])),0,h.depth)]
  if(Math.abs(c-h.point[axis])>=h.flare/2)return []
  const len=(h.flare-h.d)/2,n=16
  const parts=Array.from({length:n},(_,i)=>drill(h.flare-(2*i+1)*len/n,i*len/n,len/n))
  parts.push(drill(h.d,len,h.depth-len))
  return parts
}
// Sezione di un cilindro o di una capsula estrusa. Le asole DOMINO sono
// allungate lungo l’asse della fila. La sezione perpendicolare alla fresa è suddivisa
// in fasce lungo il diametro, lasciando libere anche le mortase cieche.
export function cutFeature(o,f,c,peg=false){
  if(o.flare&&!peg)return bevelSections(o,f.axis,c).flatMap(h=>cutFeature(h,f,c))
  const k=o.axis,a=f.axis,x=peg?o.center:o.point,r=o.d/2
  const lo=[...x],hi=[...x]
  lo[k]-=peg?o.length/2:Math.max(0,-o.sign*o.depth)
  hi[k]+=peg?o.length/2:Math.max(0,o.sign*o.depth)
  const along=i=>i===(o.run??2)&&!o.round?(o.width-o.d)/2:0
  if(k!==a){
    const i=3-k-a,q=Math.max(0,Math.abs(c-x[a])-along(a))
    if(q>=r)return []
    const w=Math.sqrt(r*r-q*q)+along(i)
    lo[i]-=w;hi[i]+=w
    return [[lo[f.u],lo[f.v],hi[f.u],hi[f.v]]]
  }
  if(!inside(c,lo[k],hi[k]))return []

  // Il diametro è l'asse comune anche quando l'asola di faccia è più
  // larga. Il tassello e la mortasa usano esattamente le stesse fasce.
  const strips=[],swap=along(f.u)>0,i=swap?f.v:f.u,j=swap?f.u:f.v
  for(let n=0;n<32;n++){
    const l=r*(n/16-1),h=r*((n+1)/16-1),w=Math.sqrt(r*r-((l+h)/2)**2)+along(j)
    strips.push(swap?[x[j]-w,x[i]+l,x[j]+w,x[i]+h]:[x[i]+l,x[j]-w,x[i]+h,x[j]+w])
  }
  return strips
}

const front={axis:2,u:0,v:1}
export function sectionAt(m,depth){
  const pieces=[],pegs=[],mounts=[]
  for(const part of m.parts){
    const [x,y,z]=part.xyz,[w,h,l]=part.size
    if(!inside(-depth,z,z+l))continue
    const outline=rect(x,y,w,h)
    if(part.bevel){
      const [lo,hi]=cleatSection(part,-depth-z)
      outline[1]=y+lo
      outline[3]=y+hi
    }
    const groove=part.channel||m.groove
    if(part.groove){
      const start=z+(part.turned?l-groove.offset-groove.width:groove.offset)
      const [axis,normal]=sideInfo[part.groove.face],sign=part.turned&&axis===0?-normal:normal
      if(inside(-depth,start,start+groove.width))outline[axis+(sign>0?2:0)]-=sign*groove.depth
    }
    let patches=[outline]
    for(const r of part.routes||[]){
      const {lo,hi}=routeBox(part,r)
      if(inside(-depth,lo[2],hi[2]))patches=patches.flatMap(box=>removeRect(box,[lo[0],lo[1],hi[0],hi[1]]))
    }
    for(const hole of apertureSections(part,2,-depth))patches=patches.flatMap(box=>removeRect(box,hole))
    for(const n of part.notches||[])patches=patches.flatMap(box=>removeRect(box,rect(x+(part.turned?w-n.u-n.w:n.u),y+n.v,n.w,n.h)))
    for(const feature of allPockets(m,part.id))
      for(const cut of cutFeature(feature,front,-depth))patches=patches.flatMap(box=>removeRect(box,cut))
    pieces.push({part,patches,outline,...sectionBevels(part,patches,outline,front,-depth)})
  }
  for(const peg of m.tenons)for(const cut of cutFeature(peg,front,-depth,true))pegs.push({peg,cut,bands:peg.axis===2})
  for(const mount of visibleMounts(m)){
    const [x,y,z]=mount.xyz,[w,h,d]=mount.size
    if(inside(-depth,z,z+d))mounts.push({mount,cut:rect(x,y,w,h)})
  }
  return {pieces,pegs,mounts}
}
export function sectionStops(m){
  const all=new Map()
  for(const o of m.parts)if(o.recess){
    const z=round(-recessCenter(o)[2])
    if(!all.has(z))all.set(z,new Set())
    all.get(z).add('Presa '+o.id)
  }
  for(const peg of m.tenons){
    const z=round(-peg.center[2]),key='G'+(peg.joint+1)
    if(!all.has(z))all.set(z,new Set())
    all.get(z).add(key)
  }
  for(const o of m.parts)for(const cut of o.cutouts||[]){
    const z=round(cut.y-o.xyz[2]-o.size[2])
    if(!all.has(z))all.set(z,new Set())
    all.get(z).add(cut.id+' · '+cut.label)
  }
  for(const n of m.notches||[]){
    const o=m.parts.find(o=>o.id===n.part),z=round(-o.xyz[2]-o.t/2)
    if(!all.has(z))all.set(z,new Set())
    all.get(z).add('Scassi '+n.part)
  }
  for(const h of m.connectors?.pockets||[]){
    const z=round(-h.point[2]-(h.axis===2?h.sign*h.depth/2:0))
    if(!all.has(z))all.set(z,new Set())
    all.get(z).add(h.id)
  }
  for(const h of m.holes||[])if(h.side!=='inside'||h.point[2]<0){
    const z=round(-h.point[2]-(h.axis===2?h.sign*h.depth/2:0))
    if(!all.has(z))all.set(z,new Set())
    all.get(z).add(h.label)
  }
  for(const o of m.parts)for(const r of o.routes||[]){
    const {lo,hi}=routeBox(o,r)
    const z=round(-(lo[2]+hi[2])/2)
    if(!all.has(z))all.set(z,new Set())
    all.get(z).add((r.type==='track'?'Pista ':'Cava ')+r.source)
  }
  if(m.groove){
    const z=round(m.D-m.groove.offset-m.groove.width/2)
    if(!all.has(z))all.set(z,new Set())
    all.get(z).add('Schiena in cava')
  }
  for(const o of [...m.parts.filter(o=>o.bevel),...visibleMounts(m)]){
    const z=round(-o.xyz[2]-o.size[2]/2)
    if(!all.has(z))all.set(z,new Set())
    all.get(z).add(o.bevel?'Listelli a 45°':o.kind==='rail'?'Binario a parete':'Ganci')
  }
  return [...all].sort(([a],[b])=>a-b).map(([at,names])=>{
    const list=[...names]
    return {at,name:list.slice(0,3).join(', ')+(list.length>3?' +'+(list.length-3):'')}
  })
}
export function faceCamera(piece,view,requestedSide){
  const vertical=piece.kind==='V',horizontal=piece.kind==='H'
  const side=requestedSide||piece.groove?.face||(vertical?(piece.id==='F2'?'sx':'dx'):horizontal?(piece.role==='top'?'sotto':'sopra'):piece.kind==='T'?'dx':'front')
  const normal={dx:[1,0,0],sx:[-1,0,0],sopra:[0,1,0],sotto:[0,-1,0],front:[0,0,1],inside:[0,0,-1],rear:[0,0,-1],under:[0,-1,0]}[side]
  const axis=vertical?1:horizontal?0:piece.kind==='F'?1:piece.kind==='T'?2:0
  if(view==='endFirst'||view==='endLast'){
    const dir=[0,0,0]
    dir[axis]=(view==='endFirst'?-1:1)*(piece.kind==='T'?-1:1)
    return dir
  }
  if(view==='verso')return normal.map(n=>-n)
  if(view==='face')return normal
  // Inquadra il piano inclinato dal lato che lo lascia visibile.
  if(piece.bevel)return piece.bevel==='bottom'?[.75,-.55,1]:[.75,.55,-1]
  return normal.map((n,k)=>n+[.44,.33,.62][k]*(n<0?-1:1))
}
