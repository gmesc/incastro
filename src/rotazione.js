import {round} from './misure.js'

// Mezzo giro attorno al centro della cassa. Il vettore contiene il doppio
// del centro nei due assi ribaltati. La trasformazione è la propria inversa.
export const turnPoint=(v,c)=>[round(c[0]-v[0]),v[1],round(c[2]-v[2])]
export const turnStart=(v,size,c)=>[round(c[0]-v[0]-size[0]),v[1],round(c[2]-v[2]-size[2])]
export const centerOf=o=>o.xyz.map((v,j)=>2*v+o.size[j])
export const turnHole=(a,c)=>({...a,point:turnPoint(a.point,c),sign:a.axis===1?a.sign:-a.sign})
export function faceRear(model,units,D){
  const frames=new Map(units.filter(u=>u.side==='rear').map(u=>[u.id,[2*u.x+u.q.w,0,2*(u.z-D)+u.q.d]]))
  if(!frames.size)return
  const frame=id=>frames.get(id?.slice(0,3))
  // Per le bielle si calcola il cinematismo in coordinate locali, poi si
  // ruota il gruppo finito. Le sedi per CNC e verifica restano nel mondo.
  const visible={parts:model.parts,slides:model.slides,hinges:model.hinges,holes:model.holes}
  const turned=new Map()
  for(const [id,c] of frames){
    const inGroup=o=>(o.part||o.group||o.id)?.startsWith(id+'-')
    const group=Object.fromEntries(Object.entries(visible).map(([k,list])=>[k,list.filter(inGroup).map(o=>({...o}))]))
    turned.set(id,{c,group})
  }
  model.rearHardware=[...turned.values()]
  for(const o of model.parts){
    const c=frame(o.id)
    if(!c)continue
    o.turned=true
    o.xyz=turnStart(o.xyz,o.size,c)
    if(o.pivot!=null)o.pivot=round(c[0]-o.pivot)
    if(o.centerX!=null)o.centerX=round(c[0]-o.centerX)
    if(model.byPart[o.id])model.byPart[o.id]=model.byPart[o.id].map(h=>turnHole(h,c))
  }
  for(const h of model.holes){
    const c=frame(h.part)
    if(c)Object.assign(h,turnHole(h,c))
  }
  for(const o of model.tenons){
    const c=frame(o.id)
    if(c)Object.assign(o,turnHole(o,c),{center:turnPoint(o.center,c)})
  }
  for(const h of new Set([...(model.connectors?.cuts||[]),...(model.connectors?.pockets||[])])){
    const c=frame(h.part)
    if(c)Object.assign(h,turnHole(h,c))
  }
  for(const d of model.drawers)if(frame(d.face))d.turned=true
  for(const h of model.hinges){
    const c=frame(h.door)
    if(c)Object.assign(h,{cup:turnPoint(h.cup,c),mount:turnPoint(h.mount,c),dir:-h.dir})
  }
  for(const g of model.slides){
    const c=frame(g.board)
    if(!c)continue
    const [x,y,z]=turnPoint([g.x,g.y,g.z],c)
    if(g.hidden)g.hidden={...g.hidden,hook:turnPoint(g.hidden.hook,c),clips:g.hidden.clips.map(v=>turnPoint(v,c))}
    Object.assign(g,{x,y,z,dir:-g.dir})
  }
}
