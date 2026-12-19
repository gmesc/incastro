import {ShapeUtils,Vector2} from 'three'

// Due scavi ciechi, costruiti con triangoli indipendenti dal lettore.
export function bores(half=0,delta=0){
  let s='# Solo geometria dimostrativa | mm | Y up\n',index=0
  for(const right of [false,true]){
    s+='o grezzo\n'
    const back=right?20:-500,depth=right?12:-18,h=right?350:10
    const ext=[[-h,-150],[h,-150],[h,150],[-h,150]]
    const rim=[]
    for(let i=0;i<(half?26:18);i++){
      const angle=half?(i<13?i:i-1)*Math.PI/12:Math.PI*2*i/18
      rim.push([2.5*Math.cos(angle),2.5*Math.sin(angle)+(i<13?half:-half)+(right?delta:0)])
    }
    const vertex=(x,[y,z])=>{s+='v '+[x,y,z].map(v=>Math.round(v*1e5)/1e5).join(' ')+'\n';return ++index}
    const ring=(x,pts)=>pts.map(v=>vertex(x,v))
    const start=ring(0,ext),end=ring(back,ext),hole=ring(0,rim),bottom=ring(depth,rim)
    const tri=(...ids)=>{s+='f '+ids.join(' ')+'\n'}
    const bridge=(a,b)=>a.forEach((j,i)=>{
      const k=(i+1)%a.length
      tri(j,b[i],b[k]);tri(j,b[k],a[k])
    })
    const vec=v=>v.map(pt=>new Vector2(...pt)),face=[...start,...hole]
    for(const indices of ShapeUtils.triangulateShape(vec(ext),[vec(rim)]))tri(...indices.map(i=>face[i]))
    bridge(start,end);bridge(hole,bottom)
    for(const b of [end,bottom])for(let i=1;i<b.length-1;i++)tri(b[0],b[i],b[i+1])
  }
  return s
}
