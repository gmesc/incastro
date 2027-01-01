// Ripiani, cassa dei cassetti e separatori portati a più vani con una sola
// conferma. Logica pura, nessun campo nuovo nel file: ogni vano si prova da
// solo e chi non può riceverli resta com'è, con il motivo.
import {design,readProject,widthsOf} from './mobile.js'
import {decide} from './decisioni.js'
import {changePartition} from './interni.js'
import {zoneAt,spaceName} from './spazi.js'
import {bayTitle} from './struttura.js'
import {formatCount} from './scelte-ui.js'

const issuesOf=m=>[...(m.hardwareIssues||[]),...(m.recessIssues||[]),...(m.fitIssues||[])]
const plain=q=>!q.rows&&!q.family&&!q.builtin
// Gli altri vani del mobile: tutti, oppure solo quelli larghi come questo, al millimetro.
export function otherBays(q,bay,scope='all'){
  if(!plain(q)||!q.bays[bay])return []
  const w=widthsOf(q).map(Math.round)
  return q.bays.flatMap((_,i)=>i!==bay&&(scope==='all'||w[i]===w[bay])?[i]:[])
}
// Gli altri vani che hanno già i cassetti.
export const boxBays=(q,bay)=>q.bays[bay]?.drawers?q.bays.flatMap((b,i)=>i!==bay&&b.drawers?[i]:[]):[]
// Le quote di «Costruzione dei cassetti»: la cassa, non la guida né il numero di cassetti.
export const boxKeys=['depth','height','sideT','innerT','rearT','floorT','floorMount','boxJoint','floorRise','under','over','rear']
// La modifica si prova un bersaglio alla volta (un vano, o uno spazio di un vano):
// un errore o un avviso nuovo lascia quel vano com'era.
function each(q,targets,change){
  let now=q,known=new Set(issuesOf(design(q)))
  const out=[]
  for(const target of targets){
    const row=typeof target==='number'?{bay:target}:target
    try{
      const trial=structuredClone(now)
      change(trial,target)
      const next=readProject(trial),m=design(next),fresh=issuesOf(m).find(t=>!known.has(t))
      if(fresh)throw Error(fresh)
      out.push({...row,state:JSON.stringify(next.bays[row.bay])===JSON.stringify(now.bays[row.bay])?'same':'ok'})
      now=next
      known=new Set(issuesOf(m))
    }catch(e){out.push({...row,state:'skip',why:e.message})}
  }
  return {q:now,out}
}
// Gli spazi che possono prendere un separatore verticale: senza cassetti e senza un separatore già presente.
// Con `bay` solo quelli del vano, altrimenti di tutto il mobile.
export function freeSpaces(q,bay){
  if(q.family||q.builtin)return []
  return q.bays.flatMap((b,i)=>bay!==undefined&&i!==bay?[]:Array.from({length:b.n+1},(_,space)=>({bay:i,space}))
    .filter(o=>!zoneAt(b,o.space)?.count&&!b.partitions?.some(s=>s.space===o.space)))
}
// Un separatore al centro di ogni spazio indicato. La quota si regola poi sul singolo pezzo.
export const addPartitions=(q,targets)=>each(q,targets,(trial,o)=>changePartition(trial,o.bay,o.space,{}))
// Stesso numero di ripiani e stesse quote del vano di partenza. Profondità, spessori e carichi restano del vano che riceve.
export const sameShelves=(q,bay,targets)=>each(q,targets,(trial,i)=>{
  const from=trial.bays[bay]
  decide(trial,'shelves.'+i,from.n)
  trial.bays[i].levels=from.levels.slice()
})
// Stessa cassa del vano di partenza in ogni vano con cassetti.
export const sameBoxes=(q,bay,targets)=>each(q,targets,(trial,i)=>{
  const from=trial.bays[bay].drawers,b=trial.bays[i],height=b.drawers.height
  for(const k of boxKeys){
    if(from[k]===undefined)delete b.drawers[k]
    else b.drawers[k]=from[k]
  }
  // Un'altezza comune toglie le sponde personalizzate, come nel campo del singolo vano.
  if(b.drawers.height!==height)delete b.sideHeights
})
// Frasi per l'esito, senza punto finale: chi ha ricevuto, chi era già così, chi resta com'è e perché.
export function spreadNotes(q,out,what){
  const names=state=>out.filter(o=>o.state===state).map(o=>bayTitle(q,o.bay))
  const ok=names('ok'),same=names('same')
  return [
    ...(ok.length?[what+' anche in '+ok.join(', ')]:[]),
    ...(same.length?[same.join(', ')+': '+(same.length===1?'era già così':'erano già così')]:[]),
    ...out.filter(o=>o.state==='skip').map(o=>bayTitle(q,o.bay)+' resta com’è: '+o.why.replace(/\.$/,'')),
    ...(ok.length?['Un solo passaggio: Annulla riporta tutto a prima']:[])]
}
// Un comando del percorso: `shelvesMany` con «all» o «same», `boxesMany`, `partsMany` con «bay» o «all».
export function spread(key,q,bay,scope){
  if(key==='boxesMany'){
    const r=sameBoxes(q,bay,boxBays(q,bay))
    return {...r,notes:spreadNotes(q,r.out,'Stessa cassa')}
  }
  if(key==='partsMany'){
    const r=addPartitions(q,freeSpaces(q,scope==='bay'?bay:undefined)),n=r.out.filter(o=>o.state==='ok').length
    const name=o=>bayTitle(q,o.bay)+(q.bays[o.bay].n?' · '+spaceName(o.space,q.bays[o.bay].n).toLowerCase():'')
    return {...r,notes:[...(n?[formatCount(n,'separatore aggiunto','separatori aggiunti')+', al centro dello spazio: la quota si regola con Quote']:[]),
      ...r.out.filter(o=>o.state==='skip').map(o=>name(o)+' resta com’è: '+o.why.replace(/\.$/,'')),
      ...(n?['Un solo passaggio: Annulla riporta tutto a prima']:[])]}
  }
  const r=sameShelves(q,bay,otherBays(q,bay,scope))
  return {...r,notes:spreadNotes(q,r.out,formatCount(q.bays[bay].n,'ripiano','ripiani'))}
}
