// Misure in mm, masse in kg, forze in N. Nessun arrotondamento nei bilanci.
export const round=v=>Math.round(v*1000)/1000
export const fmt=v=>String(round(v)).replace('.',',')
export const massOf=(piece,load)=>piece.a*piece.b*piece.t*(piece.rho||load.rho)/1e9
export const gravity=9.80665
export const reaction=(piece,load)=>(load.kg+massOf(piece,load))*gravity/2

// Una voce assente (o null) eredita il carico generale. Un carico zero
// è esplicito e lascia solo il peso proprio. Gli indici seguono il vano.
export function shelfLoad(p,id){
  // I ripiani sul retro (RT…) non hanno un carico proprio: vale quello generale.
  if(id.startsWith('RT'))return p.load
  const [bay,index]=id.slice(1).split('.').map(v=>Number(v)-1)
  const kg=(p.rows||p.bays[bay]).loads?.[index]
  return kg==null?p.load:{...p.load,kg}
}
export const loadBays=p=>p.rows?[{n:p.rows.bands.length-1,loads:p.rows.loads}]:p.bays
export const loadNotes=p=>loadBays(p).flatMap((b,i)=>(b.loads||[]).flatMap((kg,k)=>kg==null?[]:
  ['R'+(i+1)+'.'+(k+1)+' '+fmt(kg)+' kg']))
export function loadCaption(p){
  const kg=loadBays(p).flatMap(b=>Array.from({length:b.n},(_,k)=>b.loads?.[k]??p.load.kg))
  if(!kg.length)return 'Senza ripiani'
  const min=Math.min(...kg),max=Math.max(...kg)
  return (min===max?fmt(min):fmt(min)+'–'+fmt(max))+' kg per ripiano'
}
export function loadAction(p,act){
  const n=loadNotes(p).length
  return loadBays(p).some(b=>b.n)?act('loads','Carichi singoli'+(n?' · '+n:''),'edit','link'):''
}

const chf=new Intl.NumberFormat('it-IT',{style:'currency',currency:'CHF',currencyDisplay:'code'})
export const franchi=x=>x==null?'—':chf.format(x)
