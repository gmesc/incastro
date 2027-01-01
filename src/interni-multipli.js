// Ripiani e cassa dei cassetti portati da un vano agli altri con una sola
// conferma. Logica pura, nessun campo nuovo nel file: ogni vano si prova da
// solo e chi non può riceverli resta com'è, con il motivo.
import {design,readProject,widthsOf} from './mobile.js'
import {decide} from './decisioni.js'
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
// La modifica si prova un vano alla volta: un errore o un avviso nuovo lascia quel vano com'era.
function each(q,targets,change){
  let now=q,known=new Set(issuesOf(design(q)))
  const out=[]
  for(const bay of targets){
    try{
      const trial=structuredClone(now)
      change(trial,bay)
      const next=readProject(trial),m=design(next),fresh=issuesOf(m).find(t=>!known.has(t))
      if(fresh)throw Error(fresh)
      out.push({bay,state:JSON.stringify(next.bays[bay])===JSON.stringify(now.bays[bay])?'same':'ok'})
      now=next
      known=new Set(issuesOf(m))
    }catch(e){out.push({bay,state:'skip',why:e.message})}
  }
  return {q:now,out}
}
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
// Un comando del percorso: `shelvesMany` con «all» o «same», `boxesMany`.
export function spread(key,q,bay,scope){
  if(key==='boxesMany'){
    const r=sameBoxes(q,bay,boxBays(q,bay))
    return {...r,notes:spreadNotes(q,r.out,'Stessa cassa')}
  }
  const r=sameShelves(q,bay,otherBays(q,bay,scope))
  return {...r,notes:spreadNotes(q,r.out,formatCount(q.bays[bay].n,'ripiano','ripiani'))}
}
