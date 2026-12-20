import {family,thread,unitCount} from './fissaggi.js'
import {fmt,round} from './misure.js'

// I file di progetto conservano anche il riferimento usato per il preforo.
// Nessun diametro viene ricavato dal filetto metrico o dall'ingombro esterno.
const assert=(ok,msg)=>{if(!ok)throw Error(msg)}
const real=(n,lo,hi)=>Number.isFinite(n)&&n>=lo&&n<=hi&&Math.abs(n-round(n))<1e-7
export function insertFaces(o){
  if(o.role==='door')return ['inside']
  if(o.role==='drawerFace')return ['innerFace']
  if(o.kind==='V'&&!o.bevel&&o.role!=='back')return ['sx','dx']
  if(o.kind==='H'&&!o.bevel)return ['upper','under']
  return []
}
export function insertSpec(item){
  assert(family(item)==='insert','Scegli una bussola da avvitare nel legno.')
  const d=item.raw.dimensioni||{},job=item.raw.lavorazioni_montaggio||{}
  const pilot=job.preforo_tenero_min_mm!==undefined?[job.preforo_tenero_min_mm,job.preforo_duro_min_mm,job.preforo_duro_max_mm]:null
  const countersink=job.svasatura_gradi!==undefined?[job.svasatura_gradi,job.svasatura_min_mm,job.svasatura_max_mm]:null
  return {thread:thread(item),body:d.diametro_mm||0,length:d.lunghezza_mm||0,
    ...(pilot?{pilot}:{}),...(countersink?{countersink}:{}),
    min:job.preforo_min_mm||job.foro_diametro_mm||0,max:job.preforo_max_mm||job.foro_diametro_mm||0,
    limit:job.profondita_min_mm||0,pack:unitCount(item)}
}
export function boreLimits(spec,wood){
  if(spec.pilot){
    if(wood==='soft')return [spec.pilot[0],0]
    if(wood==='hard')return spec.pilot.slice(1)
    return [0,0]
  }
  return [spec.min,spec.max]
}
export function readInserts(v){
  assert(v&&Array.isArray(v.seats)&&v.seats.length>0&&v.seats.length<=120,'Indica da 1 a 120 sedi per articolo.')
  const {thread,body,length,min,max,limit,pack,pilot,countersink}=v
  assert(typeof thread==='string'&&/^M[1-9]\d?(?:\.\d{1,2})?$/.test(thread)&&real(body,.1,120)&&real(length,.1,300)&&body>+thread.slice(1),
    'Completa sulla scheda il filetto interno, il diametro esterno e la lunghezza del corpo.')
  assert([min,max,limit].every(n=>real(n,0,500))&&(!max||max>=min)&&Number.isInteger(pack)&&pack>0&&pack<=100000,'Controlla quote e confezione dell’inserto.')
  if(pilot!==undefined)assert(Array.isArray(pilot)&&pilot.length===3&&pilot.every(k=>real(k,.1,body)&&k<body)&&pilot[1]<=pilot[2],
    'Intervallo di foratura per legno tenero o duro incompleto.')
  if(countersink!==undefined)assert(Array.isArray(countersink)&&countersink.length===3&&countersink[0]===90&&real(countersink[1],body,200)&&real(countersink[2],countersink[1],200),
    'Servono l’angolo di 90° e i limiti della svasatura.')
  const seats=v.seats.map(o=>{
    assert(o&&typeof o.part==='string'&&/^[A-Z]{1,3}\d{1,3}(\.\d{1,3})?$/.test(o.part)&&['sx','dx','inside','innerFace','upper','under'].includes(o.side),'Verifica faccia e pannello delle sedi.')
    const {part,side,d,depth,u,v,wood,flare}=o
    assert(real(u,0,20000)&&real(v,0,20000),'Indica le due coordinate del centro in mm.')
    if(pilot)assert(['soft','hard','custom'].includes(wood),'Seleziona il supporto della singola sede.')
    const [low,high]=boreLimits({pilot,min,max},wood)
    assert(real(d,.1,120)&&d>=low&&(!high||d<=high)&&d<body,'Controlla il diametro del preforo sulla scheda del produttore.')
    if(countersink)assert(real(flare,countersink[1],countersink[2])&&(flare-d)/2<depth,'Controlla il diametro e l’affondo della svasatura a 90°.')
    else assert(flare===undefined,'La nuova scheda non conferma la svasatura già prevista.')
    assert(real(depth,.1,300)&&depth>=Math.max(length,limit),'Controlla la profondità minima della sede e la lunghezza del corpo.')
    return {part,side,d,depth,u,v,...(pilot?{wood}:{}),...(countersink?{flare}:{})}
  })
  return {thread,body,length,min,max,limit,pack,seats,...(pilot?{pilot:[...pilot]}:{}),...(countersink?{countersink:[...countersink]}:{})}
}
export function insertPoint(piece,seat){
  const {side,u,v}=seat,[x,y,z]=piece.xyz,[w,h,d]=piece.size
  if(side==='sx'||side==='dx')return [side==='dx'?x+w:x,y+v,z+d-u]
  if(side==='upper'||side==='under')return [x+u,side==='upper'?y+h:y,z+d-v]
  return [side==='inside'&&piece.hand==='dx'?x+w-u:x+u,y+v,z]
}
export function insertRows(p,pieces,drill,issue,warnings){
  for(const [i,a] of (p.fittings||[]).entries()){
    if(!a.inserts)continue
    const {thread,body,length,seats,pack}=readInserts(a.inserts)
    if(a.qty*pack<seats.length)warnings.add(thread+' · Quantità acquistata inferiore alle '+seats.length+' sedi.')
    for(const [j,seat] of seats.entries()){
      const part=pieces.get(seat.part),label='IT'+(i+1)+'.'+(j+1)
      if(!part||!insertFaces(part).includes(seat.side)){
        issue(label,'Pannello o faccia non disponibili. Rivedi le sedi dell’inserto nello Shop.');continue
      }
      const point=insertPoint(part,seat)
      const hole=drill(part,seat.side,point,seat.d,seat.depth,'threaded','Bussola '+thread,label,a.code||thread,part.bay??0,{articleId:a.id,nominal:thread,body,length,
        ...(seat.wood?{wood:seat.wood}:{}),...(seat.flare?{flare:seat.flare}:{})})
      if(!hole||Math.abs(hole.u-seat.u)>.001||Math.abs(hole.v-seat.v)>.001)issue(label,'Controlla i riferimenti U e V.')
    }
  }
}
export function slotLimits(spec){
  if(spec.pilot||spec.countersink){
    const info=[]
    if(spec.pilot){
      const [soft,a,b]=spec.pilot
      info.push('Tenero da Ø '+fmt(soft),'Duro Ø '+fmt(a)+'–'+fmt(b))
    }
    if(spec.limit)info.push('Profondità min. '+fmt(spec.limit))
    if(spec.countersink)info.push('Svasatura 90° Ø '+fmt(spec.countersink[1])+'–'+fmt(spec.countersink[2]))
    return info.join(' · ')+' mm'
  }
  return (spec.min?'Preforo Ø '+fmt(spec.min)+(spec.max>spec.min?'–'+fmt(spec.max):'')+' mm':'Ø preforo da indicare')+
    ' · '+(spec.limit?'profondità minima '+fmt(spec.limit)+' mm':'profondità da indicare')
}
