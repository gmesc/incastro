import {Vector3} from 'three'
import {routeBox,routesOf} from './cave.js'

// Una scanalatura può fermarsi sulla faccia di un ripiano o proseguire sul
// tratto adiacente. Costruisci il contorno dell'unione per piano prima di
// triangolare. Le linee di suddivisione non tagliano le asole DOMINO.
function contours(tiles,width){
  const edges=new Map()
  const link=(a,b)=>{
    const reverse=edges.get(b)
    if(reverse?.delete(a)){
      if(!reverse.size)edges.delete(b)
    }else{
      if(!edges.has(a))edges.set(a,new Set())
      edges.get(a).add(b)
    }
  }
  for(const a of tiles){
    link(a,a+1);link(a+1,a+width+1);link(a+width+1,a+width);link(a+width,a)
  }
  const loops=[]
  while(edges.size){
    const start=edges.keys().next().value,loop=[]
    let a=start,d=0
    do{
      const ends=edges.get(a)
      let b=ends.values().next().value
      if(ends.size>1){
        // Al contatto per un solo vertice rimani sulla stessa isola.
        const left=Math.abs(d)===1?d*width:-d/width
        if(ends.has(a+left))b=a+left
      }
      if(b-a!==d)loop.push(a)
      if(ends.delete(b)&&!ends.size)edges.delete(a)
      d=b-a;a=b
    }while(a!==start)
    if(loop[1]-start===d||Math.sign(loop[1]-start)===Math.sign(d)&&
      ((loop[1]-start)%width===0)===(Math.abs(d)===width))loop.shift()
    loops.push(loop.map(i=>[i%width,Math.floor(i/width)]))
  }
  return loops
}

function area(loop){
  return loop.reduce((s,[x,y],i)=>{
    const [u,v]=loop[(i+1)%loop.length]
    return s+x*v-y*u
  },0)/2
}
export function contains(loop,x,y){
  let inside=false
  for(const [i,[a,b]] of loop.entries()){
    const [c,d]=loop[(i+1)%loop.length]
    if((b>y)!==(d>y)&&x<a+(c-a)*(y-b)/(d-b))inside=!inside
  }
  return inside
}
export function routedSurfaces(part,groove,surface){
  const cuts=routesOf(part,groove).map(r=>routeBox(part,r,false))
  const coord=part.size.map((n,k)=>{
    const vals=[-n/2,n/2]
    for(const {lo,hi} of cuts)for(const x of [lo[k],hi[k]])if(Math.abs(x)<n/2-.0006)vals.push(x)
    return [...new Set(vals)].sort((a,b)=>a-b)
  })
  const size=coord.map(a=>a.length-1)
  const [nx,ny,nz]=size
  const cell=([i,j,k])=>i+nx*(j+ny*k)
  const wood=new Uint8Array(nx*ny*nz).fill(1)
  // Le estremità cadono sulla griglia anche con profondità differenti.
  for(const {lo,hi} of cuts){
    const a=coord.map((c,k)=>c.findIndex(x=>x>=lo[k]-.0006))
    const b=coord.map((c,k)=>c.findIndex(x=>x>=hi[k]-.0006))
    for(let i=a[0];i<b[0];i++)for(let j=a[1];j<b[1];j++)for(let k=a[2];k<b[2];k++)wood[cell([i,j,k])]=0
  }
  for(let axis=0;axis<3;axis++){
    const u=(axis+1)%3,v=(axis+2)%3
    const t=[0,0,0],stride=coord[u].length
    for(let z=0;z<=size[axis];z++){
      const tiles=[[],[]]
      for(t[u]=0;t[u]<size[u];t[u]++)for(t[v]=0;t[v]<size[v];t[v]++){
        t[axis]=z-1
        const left=z>0&&!!wood[cell(t)]
        t[axis]=z
        const right=z<size[axis]&&!!wood[cell(t)]
        if(left!==right)tiles[Number(left)].push(t[u]+stride*t[v])
      }
      for(const [side,list] of tiles.entries()){
        if(!list.length)continue
        const loops=contours(list,stride)
        const holes=loops.filter(l=>area(l)<0)
        const points=loop=>loop.map(([i,j])=>new Vector3().setComponent(axis,coord[axis][z])
          .setComponent(u,coord[u][i]).setComponent(v,coord[v][j]))
        for(const loop of loops)if(area(loop)>0){
          const windows=holes.filter(h=>contains(loop,h[0][0],h[0][1])).map(points)
          surface(points(loop),axis,side?1:-1,z===0||z===size[axis]?1:axis===2?.7:.52,windows)
        }
      }
    }
  }
}

// Due finestre allineate possono venire unite dal triangolatore con un unico
// lato lungo. Suddividi quel lato sui vertici intermedi delle finestre per
// ottenere gli stessi spigoli sulla faccia e sulle pareti delle sedi.
export function matchRims(triangles,vertices,u,v){
  const xy=vertices.map(a=>[Math.fround(a.getComponent(u)),Math.fround(a.getComponent(v))])
  const lines=[new Map(),new Map()]
  for(const [i,p] of xy.entries())for(const k of [0,1]){
    if(!lines[k].has(p[k]))lines[k].set(p[k],[])
    lines[k].get(p[k]).push(i)
  }
  const done=[],queue=[...triangles]
  while(queue.length){
    const t=queue.pop()
    // Un vertice replicato da Earcut o un segmento allineato non
    // delimita una faccia. Non rimettere il triangolo degenere in coda.
    const [a,b,c]=t.map(i=>xy[i])
    if((b[0]-a[0])*(c[1]-a[1])===(c[0]-a[0])*(b[1]-a[1]))continue
    let split=false
    for(let i=0;i<3&&!split;i++){
      const a=t[i],b=t[(i+1)%3],c=t[(i+2)%3]
      for(const k of [0,1])if(xy[a][k]===xy[b][k]){
        const m=1-k,x=xy[a][m],y=xy[b][m]
        const mid=lines[k].get(xy[a][k]).filter(j=>xy[j][m]>Math.min(x,y)&&xy[j][m]<Math.max(x,y))
        if(!mid.length)continue
        mid.sort((q,r)=>Math.sign(y-x)*(xy[q][m]-xy[r][m]))
        const line=[a,...mid,b]
        for(let n=1;n<line.length;n++)queue.push([line[n-1],line[n],c])
        split=true
        break
      }
    }
    if(!split)done.push(t)
  }
  return done
}
