import {fmt,round} from './misure.js'
import {mats} from './finiture.js'
import {seatLabel} from './composizione.js'

// Assonometria vettoriale dai pezzi reali. Utilizzabile senza WebGL anche
// nella stampa. Gli assi obliqui rispettano la profondità della composizione.
export function axon(result,reverse=false){
  const {view:v,model:m}=result
  const W=v.w+.42*v.d,H=v.h+.27*v.d,k=Math.min(286/W,142/H)
  const project=([x,y,z])=>[(150-W*k/2)+(x-z*.42)*k,(82+H*k/2)+(z*.27-y+m.originY)*k].map(n=>round(n))
  const poly=(pts,colour,opacity=1)=>`<polygon points="${pts.map(p=>project(p).join(',')).join(' ')}" fill="${colour}" stroke="#453d34" stroke-opacity=".55" stroke-width=".45" opacity="${opacity}" stroke-linejoin="round"/>`
  const items=m.parts.map(o=>{
    const [a,y,b]=o.xyz,[w,h,d]=o.size,x=reverse?v.w-a-w:a,z=reverse?-v.d-b-d:b
    return {o,x,y,z,w,h,d,order:z+d+.03*(x+w)+.17*(y+h)}
  }).sort((a,b)=>a.order-b.order)
  // Ordine di occultamento. Bastano i tre assi normali ai lati
  // dell'esagono proiettato per scartare i pezzi disgiunti.
  const span=a=>[[a.x-(a.z+a.d)*.42,a.x+a.w-a.z*.42],[a.y-(a.z+a.d)*.27,a.y+a.h-a.z*.27],
    [a.x*.27-a.y*.42-a.h*.42,(a.x+a.w)*.27-a.y*.42]]
  const bounds=items.map(span),paint=[],seen=new Set()
  const visit=(a,i)=>{
    if(seen.has(a))return
    seen.add(a)
    for(const [j,b] of items.entries()){
      if(seen.has(b)||bounds[i].some(([s,e],n)=>s>=bounds[j][n][1]-.001||e<=bounds[j][n][0]+.001))continue
      if(b.z+b.d<=a.z+.001||b.y+b.h<=a.y+.001||b.x+b.w<=a.x+.001)visit(b,j)
    }
    paint.push(a)
  }
  items.forEach(visit)
  let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 164" class="im-axon" aria-hidden="true">'
  for(const {o,x,y,z,w,h,d} of paint){
    const col=o.tint||mats[o.mat||v.mat][1],X=x+w,Y=y+h,Z=z+d
    const top=[[x,Y,z],[X,Y,z],[X,Y,Z],[x,Y,Z]]
    const right=[[X,y,z],[X,y,Z],[X,Y,Z],[X,Y,z]]
    const face=[[x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z]]
    svg+=poly(right,col)+poly(right,'#251b0a',.18)+poly(top,col)+poly(top,'#fff',.17)+poly(face,col)
    for(const cut of o.cutouts||[]){
      const cx=x+(reverse?w-cut.x:cut.x),cz=z+(reverse?cut.y:d-cut.y)
      const [u,v]=project([cx-cut.w/2,Y,cz-cut.d/2])
      svg+=`<rect width="${cut.w}" height="${cut.d}" rx="${cut.r}" fill="#586563" stroke="#453d34" stroke-width=".5" vector-effect="non-scaling-stroke" transform="matrix(${k} 0 ${-.42*k} ${.27*k} ${u} ${v})"/>`
    }
    if(o.recess&&!o.recess.inner&&!!o.turned===reverse){
      const r=o.recess,[u,g]=project([x+r.x-r.w/2,y+r.y+r.h/2,Z])
      svg+=`<rect x="${u}" y="${g}" width="${k*r.w}" height="${k*r.h}" rx="${k*r.r}" fill="#534531"/>`
    }
  }
  return svg+'</svg>'
}
export function planView(result,cover=false){
  const {view:v,model:m,seats}=result
  const {left=0,back=0,w:width,d:depth}=m.coverExcess||v
  const D=m.D,k=Math.min(550/width,210/depth),w=width*k,h=depth*k
  const X0=(610-w)/2,X=X0+left*k,Z=38+back*k
  const rect=(x,z,dx,dz,fill,stroke,attr='')=>`<rect x="${round(X+x*k)}" y="${round(Z+(D+z)*k)}" width="${round(dx*k)}" height="${round(dz*k)}" fill="${fill}" stroke="${stroke}" stroke-width=".9" ${attr}/>`
  const label=(x,y,s,c='#214251',size=12)=>`<text x="${round(x)}" y="${round(y)}" text-anchor="middle" fill="${c}" font-family="Arial, sans-serif" font-size="${size}" font-weight="600">${s}</text>`
  let svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 610 ${h+78}" class="im-plan" role="img" aria-label="Pianta quotata ${cover?'degli zoccoli':'dei moduli e degli sbalzi'}">`
  for(const o of result.worktops)svg+=rect(o.xyz[0],o.xyz[2],o.size[0],o.size[2],'#f0e8d9','#86714d')
  for(const u of result.units.filter(q=>!q.wall&&!q.rise)){
    const z=u.z-D,back=u.side==='rear',colour=back?'#c4dbd3':'#c4d8e5'
    svg+=rect(u.x,z,u.q.w,u.q.d,cover?'#faf9f6':colour,'#647782','stroke-dasharray="4 2"')
    if(!cover)svg+=rect(u.x,back?z:z+u.q.d-10,u.q.w,10,back?'#42725f':'#3b627a','none')
    if(u.q.w*k>32)svg+=label(X+(u.x+u.q.w/2)*k,Z+(u.z+u.q.d/2)*k+4,u.id)
  }
  if(cover)for(const o of m.parts.filter(q=>q.xyz[1]===0&&['base','side'].includes(q.role)))
    svg+=rect(o.xyz[0],o.xyz[2],o.size[0],o.size[2],'#b79c74','#97784b')
  for(const o of cover?result.covers:result.levels)svg+=rect(o.xyz[0],o.xyz[2],o.size[0],o.size[2],cover?o.tint||mats[o.mat][1]:'#bc784e','#563b2e','fill-opacity=".8"')
  if(!cover){
    for(const o of result.worktops)for(const c of o.cutouts)svg+=rect(o.xyz[0]+c.x-c.w/2,o.xyz[2]+o.size[2]-c.y-c.d/2,c.w,c.d,'white','#535962','rx="'+c.r*k+'"')
    let n=0
    if(seats?.count)for(const z of seats.zones)for(const [x,y,a,b] of z.boxes)
      svg+=rect(x,y,a,b,'#9fd8be','#266b57','fill-opacity=".82"')+label(X+(x+a/2)*k,Z+(y+D+b/2)*k+4,String(++n),'#205340')
  }
  svg+=label(305,14,fmt(width)+' mm')+label(305,30,'RETRO','#566c73',10)+label(305,h+57,'FRONTE','#566c73',10)+
    `<g transform="translate(${X0+w+18} ${38+h/2}) rotate(90)">${label(0,0,fmt(depth)+' mm')}</g>`
  return svg+'</svg>'
}
export function sharedSummary(result){
  const {worktops,covers,levels,seats}=result
  const measure=o=>[o.a,o.b,o.t].map(fmt).join(' × ')
  return [result.shared?.length?'Pannelli condivisi · '+result.shared.length:'',
    worktops.length?'PT1 · '+measure(worktops[0])+' mm':'',
    covers.length?'CZ1 · fascia unica '+fmt(covers[0].a)+' mm':'',
    levels.length?levels[0].name+' · H '+fmt(round(levels[0].xyz[1]+levels[0].size[1]))+' mm':'',
    result.model.coverExcess?.text,seats?.count?seatLabel(seats):''].filter(Boolean).join('   /   ')
}
