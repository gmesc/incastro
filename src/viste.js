import {round} from './misure.js'
import {allPockets} from './ferramenta.js'
import {apertureSections,bevelSections,removeRect,sectionAt,sectionStops} from './sezione.js'
import {visibleMounts} from './sospensione3d.js'

// Coordinate del mobile. Il verso del taglio punta dall'osservatore verso
// l'interno. Le proiezioni e le asportazioni usano sempre gli stessi assi.
export const views={
  iso:[.62,.42,1],front:[0,0,1],rear:[0,0,-1],
  side:[-1,0,0],right:[1,0,0],top:[0,1,0],bottom:[0,-1,0]
}
export const opposite={front:'rear',side:'right',top:'bottom'}
export const names={front:'Fronte',rear:'Retro',side:'Lato sx',right:'Lato dx',top:'Alto',bottom:'Basso'}
const labels={front:'Dal fronte',rear:'Dal retro',side:'Da sinistra',right:'Da destra',top:'Dall’alto',bottom:'Dal basso'}
export function sectionFrame(p,m,dir){
  const view=Object.hasOwn(names,dir)?dir:'front'
  const axis=views[view].findIndex(n=>n!==0),sign=-views[view][axis]
  const [u,v]=[0,1,2].filter(k=>k!==axis)
  const extent=[p.w,p.h,p.d],low=[0,0,-m.D-m.rear]
  // La quota frontale storica è riferita al bordo della cassa (Z = 0).
  // Dal retro si può raggiungere anche la faccia dei frontali sporgenti.
  const limit=round(view==='front'?m.D+m.rear:extent[axis])
  const start=round(low[axis]+(sign<0?limit:0))
  return {view,axis,sign,start,limit,u,v,label:labels[view]}
}
export const coordinate=(f,depth)=>round(f.start+f.sign*depth)
export const inSection=(f,depth,pos)=>f.sign*(pos[f.axis]-coordinate(f,depth))>=-.001
export function sectionMarks(m,f){
  if(f.view==='front')return sectionStops(m).filter(s=>s.at>=0&&s.at<=f.limit)
  const groups=new Map(),k=f.axis
  const add=(coord,name)=>{
    const d=round((coord-f.start)*f.sign)
    if(!(d>0&&d<f.limit))return
    if(!groups.has(d))groups.set(d,new Set())
    groups.get(d).add(name)
  }
  for(const o of m.tenons)add(o.center[k],'G'+(o.joint+1))
  for(const h of m.holes||[])add(h.point[k]+(k===h.axis?h.sign*h.depth/2:0),h.label)
  for(const part of m.parts){
    for(const cut of part.cutouts||[])add(part.xyz[k]+[cut.x,part.t/2,part.size[2]-cut.y][k],cut.id+' · '+cut.label)
    if(part.bevel)add(part.xyz[k]+part.size[k]/2,'Listelli a 45°')
    for(const n of part.notches||[])add(part.xyz[k]+[n.u+n.w/2,n.v+n.h/2,part.t/2][k],'Scassi '+part.id)
    if(k!==2&&part.size[k]===part.t)add(part.xyz[k]+part.t/2,part.id+' · '+part.name)
  }
  if(k===2&&m.groove)add(-m.D+m.groove.offset+m.groove.width/2,'Schiena in cava')
  for(const o of visibleMounts(m))add(o.xyz[k]+o.size[k]/2,o.kind==='rail'?'Binario a parete':'Ganci')
  return [...groups].sort(([a],[b])=>a-b).map(([at,group])=>{
    const a=[...group]
    return {at,name:a.slice(0,3).join(', ')+(a.length>3?' +'+(a.length-3):'')}
  })
}
const between=(v,a,b)=>v>a+1e-6&&v<b-1e-6
const project=(f,a,b)=>[a[f.u],a[f.v],b[f.u],b[f.v]]
const end=o=>o.xyz.map((x,i)=>x+o.size[i])
const cutBox=(f,c,lo,hi)=>between(c,lo[f.axis],hi[f.axis])?project(f,lo,hi):null
const faces={dx:[0,1],sx:[0,-1],sopra:[1,1],sotto:[1,-1]}

// Sezione di un cilindro o di una capsula estrusa. Le asole DOMINO sono
// allungate lungo Z. La sezione perpendicolare alla fresa è suddivisa
// in fasce lungo il diametro, lasciando libere anche le mortase cieche.
export function cutFeature(o,f,c,peg=false){
  if(o.flare&&!peg)return bevelSections(o,f.axis,c).flatMap(h=>cutFeature(h,f,c))
  const k=o.axis,a=f.axis,x=peg?o.center:o.point,r=o.d/2
  const lo=[...x],hi=[...x]
  lo[k]-=peg?o.length/2:Math.max(0,-o.sign*o.depth)
  hi[k]+=peg?o.length/2:Math.max(0,o.sign*o.depth)
  const along=i=>i===2&&!o.round?(o.width-o.d)/2:0
  if(k!==a){
    const i=3-k-a,q=Math.max(0,Math.abs(c-x[a])-along(a))
    if(q>=r)return []
    const w=Math.sqrt(r*r-q*q)+along(i)
    lo[i]-=w;hi[i]+=w
    return [project(f,lo,hi)]
  }
  if(!between(c,lo[k],hi[k]))return []
  const strips=[],i=f.u,j=f.v
  for(let n=0;n<32;n++){
    const l=r*(n/16-1),h=r*((n+1)/16-1),w=Math.sqrt(r*r-((l+h)/2)**2)+along(j)
    strips.push([x[i]+l,x[j]-w,x[i]+h,x[j]+w])
  }
  return strips
}

export function sliceModel(m,f,depth){
  const c=coordinate(f,depth)
  if(f.axis===2)return sectionAt(m,-c)
  const pieces=[],pegs=[],mounts=[]
  for(const part of m.parts){
    const lo=part.xyz,hi=end(part)
    const outline=cutBox(f,c,lo,hi)
    if(!outline)continue
    let polygon=null
    if(part.bevel){
      const s=part.size[2],bottom=part.bevel==='bottom'
      if(f.axis===0){
        polygon=[[lo[1],lo[2]],[hi[1]-(bottom?0:s),lo[2]],[hi[1],hi[2]],[lo[1]+(bottom?s:0),hi[2]]]
      }else if(bottom)outline[3]=Math.min(hi[2],lo[2]+c-lo[1])
      else outline[1]=Math.max(lo[2],hi[2]+c-hi[1])
    }
    let patches=[outline]
    const subtract=hole=>{if(hole)patches=patches.flatMap(box=>removeRect(box,hole))}
    if(part.groove){
      const g=part.channel||m.groove,[i,sign]=faces[part.groove.face]
      const a=[...lo],b=[...hi]
      a[2]+=g.offset;b[2]=a[2]+g.width
      if(sign>0)a[i]=b[i]-g.depth
      else b[i]=a[i]+g.depth
      subtract(cutBox(f,c,a,b))
    }
    for(const hole of apertureSections(part,f.axis,c))subtract(hole)
    for(const n of part.notches||[]){
      const x=lo[0]+n.u,y=lo[1]+n.v
      subtract(cutBox(f,c,[x,y,lo[2]],[x+n.w,y+n.h,hi[2]]))
    }
    for(const h of allPockets(m,part.id))for(const hole of cutFeature(h,f,c))subtract(hole)
    pieces.push({part,patches,outline,polygon})
  }
  for(const peg of m.tenons)for(const cut of cutFeature(peg,f,c,true)) pegs.push({peg,cut,bands:peg.axis===f.axis})
  for(const mount of visibleMounts(m)){
    const cut=cutBox(f,c,mount.xyz,end(mount))
    if(cut)mounts.push({mount,cut})
  }
  return {pieces,pegs,mounts}
}
export function onCap(piece,x,y){
  if(piece.polygon){
    const [a,b,c,d]=piece.polygon
    if(y<a[1]||y>d[1])return false
    const t=(y-a[1])/(d[1]-a[1])
    return x>=a[0]+(d[0]-a[0])*t&&x<=b[0]+(c[0]-b[0])*t
  }
  return piece.patches.some(([u,v,U,V])=>x>=u&&x<=U&&y>=v&&y<=V)
}
