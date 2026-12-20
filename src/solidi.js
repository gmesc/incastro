import {round} from './mobile.js'

// Analisi in mm nel sistema del mobile. Le tolleranze sotto assorbono gli
// errori della rappresentazione in virgola mobile della mesh. Il gioco dei
// giunti viene applicato solo dopo aver verificato la topologia dei pezzi.
const A=[0,1,2]
export const faceLimit=120000
const dist=(a,b)=>Math.abs(a-b)
const snap=value=>{
  const near=Math.round(value*100)/100
  return dist(value,near)<.0012?near:round(value)
}
const other=k=>A.filter(i=>i!==k)
const areaOK=(a,b)=>dist(a,b)<=.001+Math.abs(b)*.00001
const key=(lo,hi)=>lo.join(',')+'/'+hi.join(',')

// Stima l'orientamento comune delle pareti verticali anche se il mobile
// è ruotato nel piano. Il quarto armonico rende equivalenti i quattro lati.
export function yawOf({positions:p},up){
  if(p.length/9>faceLimit)return 0
  let w=0,s=0,c=0
  for(let i=0;i<p.length;i+=9){
    const a=p[i+3]-p[i],b=p[i+4]-p[i+1],d=p[i+5]-p[i+2]
    const e=p[i+6]-p[i],f=p[i+7]-p[i+1],g=p[i+8]-p[i+2]
    const nx=b*g-d*f,ny=d*e-a*g,nz=a*f-b*e
    const z=up==='Z'?-ny:nz,area=Math.hypot(nx,z)
    if(!area||Math.abs(up==='Z'?nz:ny)>area*.0001)continue
    const angle=4*Math.atan2(z,nx)
    w+=area;c+=area*Math.cos(angle);s+=area*Math.sin(angle)
  }
  const yaw=Math.atan2(s,c)/4
  return w&&Math.hypot(s,c)>.96*w&&Math.abs(yaw)>.00001?yaw:0
}

export function frameOf(model,{unit=model.unit,up=model.up,swap=false,reverse=false,align=true}={}){
  const yaw=align?yawOf(model,up):0
  const angle=yaw+(swap?Math.PI/2:0)+(reverse?Math.PI:0)
  const c=Math.cos(angle),s=Math.sin(angle),p=model.positions
  const scale=Math.hypot(...model.size)*unit/2
  const lo=[Infinity,Infinity,Infinity],hi=lo.map(v=>-v)
  function transform(i,q){
    const x=p[i],y=up==='Z'?p[i+2]:p[i+1],z=up==='Z'?-p[i+1]:p[i+2]
    q[0]=(x*c+z*s)*scale;q[1]=y*scale;q[2]=(z*c-x*s)*scale
  }
  const q=[0,0,0]
  for(let i=0;i<p.length;i+=3){
    transform(i,q)
    for(let j=0;j<3;j++){
      lo[j]=Math.min(lo[j],q[j]);hi[j]=Math.max(hi[j],q[j])
    }
  }
  const size=hi.map((x,i)=>snap(x-lo[i]))
  function point(i){
    transform(i,q)
    return [snap(q[0]-lo[0]),snap(q[1]-lo[1]),snap(q[2]-lo[2])]
  }
  return {size,angle,yaw,point,scale,up,lo}
}

function triangleData(model,frame){
  const vertices=[],ids=new Map(),faces=[]
  const index=i=>{
    const v=frame.point(i),key=v.join(',')
    if(!ids.has(key)){ids.set(key,vertices.length);vertices.push(v)}
    return ids.get(key)
  }
  for(let i=0;i<model.positions.length;i+=9){
    const ids=[index(i),index(i+3),index(i+6)]
    const [a,b,c]=ids.map(j=>vertices[j])
    const lo=A.map(k=>Math.min(a[k],b[k],c[k]))
    const hi=A.map(k=>Math.max(a[k],b[k],c[k]))
    const axis=A.findIndex(k=>hi[k]===lo[k])
    const u=b.map((n,k)=>n-a[k]),v=c.map((n,k)=>n-a[k])
    const area=Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])/2
    faces.push({ids,lo,hi,area,axis})
  }
  return {faces,vertices}
}
function bounds(faces,list){
  const lo=[Infinity,Infinity,Infinity],hi=lo.map(v=>-v)
  for(const i of list){
    const t=faces[i]
    for(let k=0;k<3;k++){
      lo[k]=Math.min(lo[k],t.lo[k]);hi[k]=Math.max(hi[k],t.hi[k])
    }
  }
  const size=hi.map((x,i)=>round(x-lo[i]))
  return {lo,hi,size}
}
function edges({faces,vertices},list){
  const map=new Map(),base=vertices.length
  for(const i of list){
    const f=faces[i].ids
    for(let j=0;j<3;j++){
      const a=f[j],b=f[(j+1)%3],key=a<b?a*base+b:b*base+a
      const old=map.get(key)
      if(!old)map.set(key,[i])
      else old.push(i)
    }
  }
  return map
}
// Un bordo comune a tre o più triangoli può appartenere a pezzi distinti.
// Non saldare da quel bordo. Gli spigoli vengono ricontrollati per solido.
function components(data,list,map=edges(data,list)){
  const root=new Map(list.map(i=>[i,i]))
  function find(i){
    while(root.get(i)!==i){root.set(i,root.get(root.get(i)));i=root.get(i)}
    return i
  }
  for(const pair of map.values())if(pair.length===2)root.set(find(pair[0]),find(pair[1]))
  const groups=new Map()
  for(const i of list){
    const key=find(i)
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(i)
  }
  return [...groups.values()]
}
function closed(map){
  for(const pair of map.values())if(pair.length!==2)return false
  return true
}
// Due tasche combacianti perdono il collegamento al proprio grezzo quando
// nell'STL i quattro triangoli condividono il bordo dell'imbocco. Per ogni
// apertura prova solo il frammento contenuto nel corpo corrispondente. Con
// più soluzioni o un bordo ancora aperto non viene prodotto alcun pannello.
function recoverPockets(data,groups,map,used,accept){
  if(groups.length<2||groups.length>12000)return
  const owner=new Map(),bodies=groups.map((list,i)=>{
    for(const t of list)owner.set(t,i)
    return bounds(data.faces,list)
  })
  const adjacent=new Map()
  for(const list of map.values()){
    if(list.length!==4)continue
    const neighbors=new Set(list.map(t=>owner.get(t)))
    for(const k of neighbors){
      if(!adjacent.has(k))adjacent.set(k,[])
      adjacent.get(k).push(neighbors)
    }
  }
  for(const [k,edges] of adjacent){
    const body=bodies[k],shell=groups[k]
    if(used[shell[0]]||shell.length<12||body.size.some(n=>n<=0))continue
    const inside=new Set()
    let valid=true
    for(const around of edges){
      const possible=[...around].filter(i=>{
        if(i===k||used[groups[i][0]])return false
        const h=bodies[i]
        return A.every(j=>h.lo[j]>=body.lo[j]&&h.hi[j]<=body.hi[j]&&h.size[j]>0)&&
          A.filter(j=>h.size[j]<body.size[j]).length>=2
      })
      if(possible.length!==1){valid=false;break}
      inside.add(possible[0])
    }
    if(!valid||!inside.size)continue
    const combined=shell.concat([...inside].flatMap(i=>groups[i]))
    const panel=inspect(data,combined)
    if(panel&&panel.features.length&&!accept(panel))return
  }
}
function planeOf(t,box){
  const k=t.axis
  if(k<0)return -1
  return t.lo[k]===box.lo[k]?k*2:t.lo[k]===box.hi[k]?k*2+1:-1
}
function boundary(box,hole){
  const touching=[]
  for(const i of A){
    if(box.lo[i]===hole.lo[i])touching.push(i*2)
    if(box.hi[i]===hole.hi[i])touching.push(i*2+1)
  }
  return touching
}

// Intaglio passante a sezione rettangolare. Verifica le due pareti
// dell'angolo o le tre di un'apertura rientrata e sottrai il rettangolo
// da ogni faccia esterna interessata, comprese entrambe le facce piane.
function throughNotch(data,list,hole,open,missing,axis){
  const areas=new Array(6).fill(0)
  for(const i of list){
    const t=data.faces[i],side=planeOf(t,hole)
    if(side<0||open.includes(side))return
    areas[side]+=t.area
  }
  for(let side=0;side<6;side++){
    const [i,j]=other(Math.floor(side/2)),area=hole.size[i]*hole.size[j]
    if(open.includes(side))missing[side]+=area
    else if(!areaOK(areas[side],area))return
  }
  const [u,v]=other(axis)
  return {...hole,type:'notch',axis,through:true,w:hole.size[u],h:hole.size[v],depth:hole.size[axis]}
}

function channel(data,list,box,hole,open,missing){
  const run=A.find(k=>open.includes(2*k)&&open.includes(2*k+1))
  if(run===undefined)return
  const plane=open.find(x=>Math.floor(x/2)!==run),axis=Math.floor(plane/2)
  const sign=plane%2?1:-1,cross=3-axis-run
  const depth=hole.size[axis],width=hole.size[cross],length=hole.size[run]
  const areas=new Array(6).fill(0)
  for(const i of list){
    const t=data.faces[i],face=planeOf(t,hole)
    if(face<0)return
    areas[face]+=t.area
  }
  const floor=plane^1
  if(!areaOK(areas[floor],length*width)||!areaOK(areas[cross*2],length*depth)||
    !areaOK(areas[cross*2+1],length*depth)||areas[plane]||areas[run*2]||areas[run*2+1])return
  missing[plane]+=length*width
  missing[run*2]+=depth*width;missing[run*2+1]+=depth*width
  return {...hole,type:'groove',axis,sign,run,cross,width,depth,length,
    offset:round(hole.lo[cross]-box.lo[cross])}
}

// Scavo a sezione costante su una o due facce opposte. La maglia deve
// contenere un unico contorno chiuso per imbocco. Non si identifica il
// produttore o la ferramenta a partire dalla sagoma della tasca.
function pocket(data,list,box,hole,open,missing){
  const plane=open[0],axis=Math.floor(plane/2)
  const sign=plane%2?1:-1,through=open.length===2
  if(through&&open[1]!== (plane^1))return
  const [u,v]=other(axis),depth=hole.size[axis]
  const outline=new Map(),bottom=sign===1?hole.lo[axis]:hole.hi[axis]
  let floor=0,wall=0
  const point=(k)=>{const p=data.vertices[k];return [p[u],p[v]]}
  for(const i of list){
    const t=data.faces[i]
    if(t.axis===axis){
      if(through||t.lo[axis]!==bottom)return
      floor+=t.area
      continue
    }
    const proj=t.ids.map(point)
    if(new Set(proj.map(p=>p.join(','))).size!==2)return
    wall+=t.area
    for(let n=0;n<3;n++){
      const a=t.ids[n],b=t.ids[(n+1)%3]
      const side=sign>0?box.hi[axis]:box.lo[axis]
      if(data.vertices[a][axis]!==side||data.vertices[b][axis]!==side)continue
      for(const [x,y] of [[a,b],[b,a]]){
        if(!outline.has(x))outline.set(x,[])
        outline.get(x).push(y)
      }
    }
  }
  if(outline.size<4||[...outline.values()].some(pair=>pair.length!==2))return
  let i=outline.keys().next().value,prev=-1,area=0,perimeter=0
  const seen=new Set(),points=[]
  while(!seen.has(i)){
    seen.add(i)
    const j=outline.get(i).find(x=>x!==prev)
    if(j===undefined)return
    const a=point(i),b=point(j)
    points.push(a)
    perimeter+=Math.hypot(a[0]-b[0],a[1]-b[1])
    area+=a[0]*b[1]-b[0]*a[1]
    prev=i;i=j
  }
  area=Math.abs(area)/2
  if(seen.size!==outline.size||!areaOK(perimeter*depth,wall)||(!through&&!areaOK(area,floor)))return
  const center=hole.lo.map((v,k)=>round(v+hole.size[k]/2))
  center[axis]=sign>0?box.hi[axis]:box.lo[axis]
  const w=hole.size[u],h=hole.size[v],r=Math.min(w,h)/2
  const radius=Math.hypot(points[0][0]-center[u],points[0][1]-center[v])
  const circular=points.length>=8&&points.every(([x,y])=>
    Math.abs(Math.hypot(x-center[u],y-center[v])-radius)<Math.max(.004,radius*.002))
  const slot=points.length>=8&&points.every(([x,y])=>{
    const dx=Math.max(0,Math.abs(x-center[u])-w/2+r)
    const dy=Math.max(0,Math.abs(y-center[v])-h/2+r)
    return Math.abs(Math.hypot(dx,dy)-r)<Math.max(.003,r*.015)
  })
  const type=areaOK(w*h,area)?'rect':circular?'bore':slot?'slot':'pocket'
  for(const index of open)missing[index]+=area
  return {...hole,type,axis,sign,center,through,depth,w,h,area}
}

function inspect(data,list){
  if(list.length<12)return
  const box=bounds(data.faces,list)
  const sizes=[...box.size].sort((a,b)=>a-b)
  if(sizes[0]<.5||sizes[0]>100||sizes[1]<sizes[0]*1.08||sizes[1]<10||sizes[2]>12000)return
  const axis=box.size.indexOf(sizes[0])
  const outside=new Array(6).fill(0),missing=new Array(6).fill(0),inner=[],features=[]
  for(const i of list){
    const triangle=data.faces[i],face=planeOf(triangle,box)
    if(triangle.area<1e-10)return
    if(face===-1)inner.push(i)
    else outside[face]+=triangle.area
  }
  if(outside.some(area=>area===0)||!closed(edges(data,list)))return
  if(inner.length){
    const all=components(data,inner)
    if(all.length>512)return
    for(const part of all){
      const hole=bounds(data.faces,part)
      if(hole.size.some(n=>n<=0))return
      const open=boundary(box,hole)
      if(!open.length||open.length>4)return
      const notch=open.length>=3&&open.includes(2*axis)&&open.includes(2*axis+1)
      const feature=notch?throughNotch(data,part,hole,open,missing,axis)
        :open.length===4?null:open.length===3?channel(data,part,box,hole,open,missing)
        :pocket(data,part,box,hole,open,missing)
      if(!feature)return
      features.push(feature)
    }
  }
  for(const k of A){
    const [u,v]=other(k),expected=box.size[u]*box.size[v]
    for(const f of [2*k,2*k+1])if(!areaOK(outside[f]+missing[f],expected))return
  }
  return {...box,axis,t:sizes[0],triangles:list,features}
}

// Due parallelepipedi possono condividere una faccia intera in uno STL.
// In quel caso i lati hanno quattro triangoli incidenti. Cerca i sei
// rettangoli, consumando esattamente una coppia di triangoli per faccia.
function rectangles(data,rest,accept){
  if(rest.length<12)return
  const rects=new Map(),corners=new Map()
  for(const i of rest){
    const {axis:k,lo,hi,ids}=data.faces[i]
    if(k<0)continue
    const [u,v]=other(k)
    let mask=0
    for(const id of ids){
      const p=data.vertices[id]
      if(!(p[u]===lo[u]||p[u]===hi[u])||!(p[v]===lo[v]||p[v]===hi[v])){mask=0;break}
      mask|=1<<((p[u]===hi[u]?1:0)+(p[v]===hi[v]?2:0))
    }
    if(![7,11,13,14].includes(mask))continue
    const keyR=key(lo,hi)
    if(!rects.has(keyR))rects.set(keyR,{lo,hi,k,tri:new Map()})
    const set=rects.get(keyR).tri
    if(!set.has(mask))set.set(mask,[])
    set.get(mask).push(i)
  }
  for(const r of rects.values()){
    const at=r.lo.join(',')
    r.pairs=[]
    for(const [a,b] of [[7,14],[11,13]]){
      const m=r.tri.get(a),n=r.tri.get(b)
      while(m?.length&&n?.length)r.pairs.push([m.pop(),n.pop()])
    }
    if(!r.pairs.length)continue
    if(!corners.has(at))corners.set(at,[[],[],[]])
    corners.get(at)[r.k].push(r)
  }
  let steps=0
  for(const lists of corners.values())for(const r of lists[0])for(const s of lists[1]){
    if(++steps>120000)return
    if(r.hi[2]!==s.hi[2]||!r.pairs.length||!s.pairs.length)continue
    const lo=r.lo,hi=[s.hi[0],r.hi[1],r.hi[2]]
    const faces=[]
    for(const k of A){
      const min=[...lo],max=[...hi]
      min[k]=hi[k];max[k]=lo[k]
      faces.push(rects.get(key(lo,max)),rects.get(key(min,hi)))
    }
    while(faces.every(r=>r?.pairs.length)){
      const part=inspect(data,faces.flatMap(r=>r.pairs.at(-1)))
      if(!part||!accept(part))break
      for(const r of faces)r.pairs.pop()
    }
  }
}

// Un prisma oblungo è solo un candidato. Si classifica come tassello
// in riconoscimento.js esclusivamente quando riempie una coppia di asole.
// Si controllano chiusura, due fondi, profilo, lunghezza e area laterale.
function oblongPrism(data,list){
  if(list.length<28)return
  const box=bounds(data.faces,list)
  const [u,v,axis]=[0,1,2].sort((i,j)=>box.size[i]-box.size[j])
  const d=box.size[u],width=box.size[v],length=box.size[axis]
  if(d<1||d>40||width<d+.5||length>300||!closed(edges(data,list)))return
  const center=box.lo.map((x,k)=>round((box.hi[k]+x)/2)),r=d/2
  const rings=[new Map(),new Map()],areas=[0,0]
  let wall=0
  for(const i of list){
    const t=data.faces[i]
    if(t.area<1e-9)return
    const section=new Set()
    for(const id of t.ids){
      const p=data.vertices[id],k=p[axis]===box.lo[axis]?0:p[axis]===box.hi[axis]?1:-1
      if(k===-1)return
      const x=p[u]-center[u],y=p[v]-center[v]
      const dist=Math.hypot(x,Math.max(0,Math.abs(y)-(width-d)/2))
      if(Math.abs(dist-r)>.006)return
      const key=x+','+y
      section.add(key);rings[k].set(key,[x,y])
    }
    if(t.axis===axis)areas[t.lo[axis]===box.lo[axis]?0:1]+=t.area
    else{
      if(section.size!==2)return
      wall+=t.area
    }
  }
  if(rings[0].size<8||rings[0].size!==rings[1].size||![...rings[0].keys()].every(k=>rings[1].has(k)))return
  const pts=[...rings[0].values()].sort(([x,y],[a,b])=>Math.atan2(y,x)-Math.atan2(b,a))
  let area=0,perimeter=0
  for(const [i,[x,y]] of pts.entries()){
    const [a,b]=pts[(i+1)%pts.length]
    area+=(x*b-y*a)/2
    perimeter+=Math.hypot(a-x,b-y)
  }
  if(!areas.every(a=>areaOK(a,area))||!areaOK(wall,length*perimeter))return
  return {...box,axis,d,width,length,center,triangles:list}
}


export function solids(model,frame){
  const n=model.positions.length/9,panels=[],used=new Uint8Array(n)
  function limit(reason){return {panels:[],unknown:n,reason}}
  if(n>faceLimit)return limit('Oltre 120.000 triangoli. Semplifica il file o esporta il solo mobile per analizzare i pezzi.')
  if(Math.max(...frame.size)>30000||Math.max(...frame.size)<10)
    return limit('Controlla la scala del modello e l’unità di misura prima di cercare i pannelli.')
  const data=triangleData(model,frame)
  let exceeded=false
  function accept(piece){
    if(panels.length>=300){exceeded=true;return false}
    if(piece.triangles.some(i=>used[i]))return false
    panels.push(piece)
    for(const i of piece.triangles)used[i]=1
    return true
  }
  function process(list){
    if(list.length<12||exceeded)return
    const map=edges(data,list)
    const groups=components(data,list,map)
    for(const group of groups){
      const p=inspect(data,group)
      if(p&&!accept(p))break
    }
    if(!exceeded)recoverPockets(data,groups,map,used,accept)
  }
  const groups=model.groups||[0]
  const indices=Array.from({length:n},(_,i)=>i)
  if(groups.length>1)for(let i=0;i<groups.length;i++){
    const start=groups[i],end=groups[i+1]??n
    if(end-start>=12)process(indices.slice(start,end))
  }
  const unused=()=>indices.filter(i=>!used[i])
  // Un oggetto può essere stato suddiviso in gruppi per materiale.
  process(unused())
  if(!exceeded)rectangles(data,unused(),accept)
  if(exceeded)return limit('Più di 300 pannelli. Esporta un singolo modulo per volta.')
  const rest=unused(),prisms=[]
  if(rest.length>=28&&panels.some(a=>a.features.some(f=>f.type==='slot'))){
    for(const cluster of components(data,rest)){
      const prism=oblongPrism(data,cluster)
      if(prism)prisms.push(prism)
    }
  }
  return {panels,unknown:rest.length,prisms}
}
