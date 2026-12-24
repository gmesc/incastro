import {Vector3} from 'three'

// Semiprofilo poligonale dell'apertura. z scorre lungo l'asse comune
// delle asole. Manteniamo i vertici originali sul bordo e sul fondo.
function profile(h){
  const r=h.d/2,b=(h.width-h.d)/2,n=h.round?8:6
  const half=Array.from({length:n+1},(_,i)=>({
    z:b+r*Math.sin(i*Math.PI/(2*n)),w:i===n?0:r*Math.cos(i*Math.PI/(2*n))
  }))
  return [...half.slice(b?0:1).reverse().map(({z,w})=>({z:-z,w})),...half]
}

// Interpola sulla corda della faccetta, non sull'arco teorico. In questo
// modo le due pareti condividono gli stessi spigoli all'intersezione.
function radiusAt(profile,z){
  if(z<profile[0].z||z>profile.at(-1).z)return 0
  const i=profile.findIndex(p=>p.z>=z),b=profile[i],a=profile[i-1]
  return z===b.z?b.w:a.w+(b.w-a.w)*(z-a.z)/(b.z-a.z)
}

export function crossedPockets(first,second,midpoint,polygon){
  const a=profile(first),b=profile(second)
  const levels=[...new Set([...a,...b].map(p=>p.z))].sort((u,v)=>u-v)
  function bore(h,other,own,across){
    const center=new Vector3(...h.point).sub(midpoint)
    const offset=(other.point[h.axis]-h.point[h.axis])*h.sign
    // Foro a T. Il canale del tirante termina nel vuoto della sede,
    // senza fondo interno e senza forare la parete opposta.
    const endsInside=(x,y)=>x.d<y.d&&Math.abs((y.point[x.axis]-x.point[x.axis])*x.sign-x.depth)<.001
    const branch=endsInside(h,other),socket=endsInside(other,h)
    const point=(depth,w,z)=>center.clone()
      .setComponent(h.axis,center.getComponent(h.axis)+h.sign*depth)
      .setComponent(other.axis,center.getComponent(other.axis)+other.sign*w)
      .setComponent(h.run,center.getComponent(h.run)+z)
    const ring=depth=>[...own.map(({z,w})=>point(depth,w,z)),
      ...own.slice(1,-1).reverse().map(({z,w})=>point(depth,-w,z))]
    if(!branch)polygon(ring(h.depth),new Vector3().setComponent(h.axis,-h.sign),.23)

    // La sezione ortogonale è l'unione di due rettangoli. Su ciascuna
    // parete conserviamo solo il tratto prima e quello dopo l'altro foro.
    const grid=levels.map(z=>({z,w:radiusAt(own,z),r:radiusAt(across,z)}))
    for(let i=1;i<own.length;i++){
      const start=own[i-1],end=own[i]
      const rows=grid.filter(p=>p.z>=start.z&&p.z<=end.z)
      const slope=(end.w-start.w)/(end.z-start.z)
      for(const side of [-1,1]){
        const normal=new Vector3().setComponent(other.axis,-side*other.sign).setComponent(h.run,slope).normalize()
        const at=(d,p)=>point(d,side*p.w,p.z)
        for(const sign of [-1,1]){
          if(branch&&sign===1)continue
          const base=sign<0?0:h.depth
          // Sulla parete integra della T conserviamo le stesse righe
          // e saldiamo a quota costante lungo tutta la generatrice.
          const level=p=>offset+sign*(socket&&side===1?0:p.r)
          const seam=p=>at(level(p),p)
          const wall=loop=>polygon(loop,normal,.46)
          if(own.length===levels.length){
            wall([at(base,start),at(base,end),seam(rows[1]),seam(rows[0])])
            continue
          }
          // Profili diversi (D8 o SV-V). Una linea intermedia raccorda
          // la suddivisione più fitta dell'incrocio al bordo senza giunti a T.
          const mid=p=>at((base+offset+sign*other.d/2)/2,p)
          // Vicino al fondo dell'eccentrico rimangono pochi decimi.
          // Fai partire il ventaglio dal lato con le corde più corte.
          const span=socket&&rows[1].z-start.z>end.z-rows.at(-2).z?rows.toReversed():rows
          const anchor=at(base,span[0])
          wall([anchor,at(base,span.at(-1)),mid(span.at(-1))])
          for(let k=1;k<span.length;k++){
            const p=span[k-1],q=span[k]
            wall([anchor,mid(q),mid(p)])
            wall([mid(p),mid(q),seam(q),seam(p)])
          }
        }
      }
    }
    return {o:h,rim:ring(0),center}
  }
  return [bore(first,second,a,b),bore(second,first,b,a)]
}
