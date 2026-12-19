import {round} from './misure.js'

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
export function profileCut(o,depth,tenon=false){
  const c=tenon?o.center:o.point
  const end=Math.max(0,Math.abs(-depth-c[2])-(o.width-o.d)/2)
  if(end>=o.d/2)return null
  const r=Math.sqrt((o.d/2)**2-end**2)
  const lo=tenon?c[o.axis]-o.length/2:c[o.axis]+Math.min(0,o.sign*o.depth)
  const length=tenon?o.length:o.depth
  return o.axis?rect(c[0]-r,lo,2*r,length):rect(lo,c[1]-r,length,2*r)
}
export function sectionAt(m,depth){
  const pieces=[],pegs=[]
  for(const part of m.parts){
    const [x,y,z]=part.xyz,[w,h,l]=part.size
    if(!inside(-depth,z,z+l))continue
    const outline=rect(x,y,w,h)
    if(part.groove&&inside(-depth,z+m.groove.offset,z+m.groove.offset+m.groove.width)){
      const [axis,sign]=sideInfo[part.groove.face]
      outline[axis+(sign>0?2:0)]-=sign*m.groove.depth
    }
    let patches=[outline]
    for(const pocket of m.byPart[part.id]||[]){
      const cut=profileCut(pocket,depth)
      if(cut)patches=patches.flatMap(box=>removeRect(box,cut))
    }
    pieces.push({part,patches,outline})
  }
  for(const peg of m.tenons){
    const cut=profileCut(peg,depth,true)
    if(cut)pegs.push({peg,cut})
  }
  return {pieces,pegs}
}
export function sectionStops(m){
  const all=new Map()
  for(const peg of m.tenons){
    const z=round(-peg.center[2]),key='G'+(peg.joint+1)
    if(!all.has(z))all.set(z,new Set())
    all.get(z).add(key)
  }
  if(m.groove)all.set(round(m.D-m.groove.offset-m.groove.width/2),new Set(['Schiena in cava']))
  return [...all].sort(([a],[b])=>a-b).map(([at,names])=>{
    const list=[...names]
    return {at,name:list.slice(0,3).join(', ')+(list.length>3?' +'+(list.length-3):'')}
  })
}
export function faceCamera(piece,view,requestedSide){
  const vertical=piece.kind==='V',horizontal=piece.kind==='H'
  const side=requestedSide||piece.groove?.face||(vertical?(piece.id==='F2'?'sx':'dx'):horizontal?(piece.role==='top'?'sotto':'sopra'):piece.kind==='T'?'dx':'front')
  const normal={dx:[1,0,0],sx:[-1,0,0],sopra:[0,1,0],sotto:[0,-1,0],front:[0,0,1]}[side]
  const axis=vertical?1:horizontal?0:piece.kind==='F'?1:piece.kind==='T'?2:0
  if(view==='endFirst'||view==='endLast'){
    const dir=[0,0,0]
    dir[axis]=(view==='endFirst'?-1:1)*(piece.kind==='T'?-1:1)
    return dir
  }
  if(view==='verso')return normal.map(n=>-n)
  if(view==='face')return normal
  return normal.map((n,k)=>n+[.44,.33,.62][k]*(n<0?-1:1))
}
