import {cutProfile} from './prese.js'

// Una presa è quotata sul fronte della singola anta anche quando la
// cassa guarda il retro dell'isola. I tagli si fanno nel mondo montato.
export function recessCenter(o){
  const [x,y,z]=o.xyz,r=o.recess
  return [x+(o.turned?o.size[0]-r.x:r.x),y+r.y,z+(o.turned?r.depth/2:o.t-r.depth/2)]
}

// Intersezioni della stessa successione di profili usata dalla maglia.
// Le fasce rettangolari conservano il fondo delle tasche cieche e
// permettono di selezionare solo il legno rimasto sul piano di sezione.
export function recessSections(o,axis,c){
  const r=o.recess,center=recessCenter(o),dims=[r.w,r.h]
  const face=o.xyz[2]+(o.turned?0:o.t),dir=o.turned?1:-1
  const rows=[],profile=cutProfile(r)
  if(r.type==='lip'){
    const a=r.axis,run=1-a,sign=o.turned&&!a?-r.sign:r.sign
    const edge=o.xyz[a]+(sign>0?o.size[a]:0)
    const start=o.xyz[run],end=start+o.size[run]
    const span=w=>sign>0?[edge-w,edge]:[edge,edge+w]
    for(let i=1;i<profile.length;i++){
      const [x,z]=profile[i-1],[y,d]=profile[i]
      if(axis===2){
        const depth=dir*(c-face)
        if(depth<z||depth>=d)continue
        const [l,h]=span(x+(y-x)*(depth-z)/(d-z))
        return [a?[start,l,end,h]:[l,start,h,end]]
      }
      if(axis===a){
        const diff=sign*(edge-c)
        if(Math.max(x,y)<=diff)continue
        const where=x===y?z:z+(d-z)*(diff-x)/(y-x)
        const p=face+dir*(x>=diff?z:where),q=face+dir*(y>=diff?d:where)
        rows.push([start,Math.min(p,q),end,Math.max(p,q)])
      }else for(let n=0;n<3;n++){
        const [l,h]=span(x+(y-x)*(n+.5)/3)
        const p=face+dir*(z+(d-z)*n/3),q=face+dir*(z+(d-z)*(n+1)/3)
        rows.push([l,Math.min(p,q),h,Math.max(p,q)])
      }
    }
    return rows
  }
  if(axis===2){
    const depth=dir*(c-face)
    if(depth<0||depth>=r.depth)return []
    const j=profile.findIndex((p,i)=>i>0&&p[1]>=depth)
    if(j<1)return []
    const [a,lo]=profile[j-1],[b,hi]=profile[j]
    const offset=a+(b-a)*(depth-lo)/(hi-lo)
    const [x,y]=center,rad=r.r+offset,flatX=r.w/2-r.r,flatY=r.h/2-r.r
    if(flatY>0)rows.push([x-flatX-rad,y-flatY,x+flatX+rad,y+flatY])
    for(let i=0;i<32;i++){
      const v=rad*i/32,w=rad*(i+1)/32
      const u=flatX+Math.sqrt(rad**2-((v+w)/2)**2)
      rows.push([x-u,y+flatY+v,x+u,y+flatY+w],[x-u,y-flatY-w,x+u,y-flatY-v])
    }
    return rows
  }
  const other=1-axis,mid=center[other],flat=dims[other]/2-r.r
  const distance=Math.max(0,Math.abs(c-center[axis])-dims[axis]/2+r.r)
  for(let j=1;j<profile.length;j++){
    const [a,lo]=profile[j-1],[b,hi]=profile[j]
    if(distance>=r.r+Math.max(a,b))continue
    const n=a===b?1:3
    for(let i=0;i<n;i++){
      const rad=r.r+a+(b-a)*(i+.5)/n
      if(rad<=distance)continue
      const span=flat+Math.sqrt(rad*rad-distance*distance)
      const z1=face+dir*(lo+(hi-lo)*i/n),z2=face+dir*(lo+(hi-lo)*(i+1)/n)
      rows.push([mid-span,Math.min(z1,z2),mid+span,Math.max(z1,z2)])
    }
  }
  return rows
}
