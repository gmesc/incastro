// Ripiani, cassa dei cassetti e separatori portati a più vani con una sola
// conferma. Logica pura, nessun campo nuovo nel file: ogni vano si prova da
// solo e chi non può riceverli resta com'è, con il motivo.
import {design,readProject,widthsOf,levelsOf} from './mobile.js'
import {decide} from './decisioni.js'
import {changePartition} from './interni.js'
import {zoneAt,spaceName} from './spazi.js'
import {bayTitle} from './struttura.js'
import {formatCount} from './scelte-ui.js'
import {keepShell} from './percorso-composizione.js'

// Ciò che un comando su più vani non deve far nascere: interferenze e accessori sospesi, forature e incassi
// che non entrano, connettori rimasti senza posto.
const issuesOf=m=>[...(m.issues||[]),...(m.hardwareIssues||[]),...(m.recessIssues||[]),...(m.fitIssues||[]),...(m.connectors?.missing||[]).map(o=>o.reason)]
// Il numero di un gruppo di mortase (G26) scorre quando entra o esce un pezzo: lo stesso avviso rinumerato non è nuovo.
// Gli avvisi si contano per testo, così un secondo avviso uguale a uno che c'era già si vede.
const plainText=t=>t.replace(/\bG\d+\b(?!\.\d)/g,'G')
function tally(list,into=new Map()){
  const seen=new Map()
  for(const t of list){
    const k=plainText(t),n=(seen.get(k)||0)+1
    seen.set(k,n)
    if(n>(into.get(k)||0))into.set(k,n)
  }
  return into
}
function freshIssue(list,known){
  const seen=new Map()
  return list.find(t=>{
    const k=plainText(t),n=(seen.get(k)||0)+1
    seen.set(k,n)
    return n>(known.get(k)||0)
  })
}
// Gli avvisi che ci sono già non sono colpa del comando. Valgono anche quelli che una correzione locale dei giunti
// teneva nascosti: cambiando i ripiani la correzione decade, come dal campo del singolo vano, e l'avviso torna.
function knownIssues(q,m){
  const known=tally(issuesOf(m))
  if(q.corrections){
    const bare=structuredClone(q)
    delete bare.corrections
    try{tally(issuesOf(design(readProject(bare))),known)}catch{}
  }
  return known
}
const plain=q=>!q.rows&&!q.family&&!q.builtin
// Gli altri vani del mobile: tutti, oppure solo quelli larghi come questo, al millimetro
// (meno di mezzo millimetro di scarto: il decimo di resto di una divisione non li separa).
export function otherBays(q,bay,scope='all'){
  if(!plain(q)||!q.bays[bay])return []
  const w=widthsOf(q)
  return q.bays.flatMap((_,i)=>i!==bay&&(scope==='all'||Math.abs(w[i]-w[bay])<.5)?[i]:[])
}
// Gli altri vani che hanno già i cassetti.
export const boxBays=(q,bay)=>q.bays[bay]?.drawers?q.bays.flatMap((b,i)=>i!==bay&&b.drawers?[i]:[]):[]
// Le quote di «Costruzione dei cassetti»: la cassa, non la guida né il numero di cassetti.
export const boxKeys=['depth','height','sideT','innerT','rearT','floorT','floorMount','boxJoint','floorRise','under','over','rear']
// La modifica si prova un bersaglio alla volta (un vano, o uno spazio di un vano):
// un errore o un avviso nuovo lascia quel vano com'era. `guard(prima, dopo, bersaglio)` può rifiutarlo con un motivo.
// Il confronto parte dal progetto riletto, dove le chiavi hanno sempre lo stesso ordine qualunque gesto le abbia scritte:
// un vano che non cambia è «same» e non lascia traccia. Se nessun bersaglio cambia torna il progetto di ingresso, lo stesso oggetto.
function each(q,targets,change,guard){
  let now=readProject(structuredClone(q)),model=design(now),known=knownIssues(now,model)
  const out=[]
  for(const target of targets){
    const row=typeof target==='number'?{bay:target}:target
    try{
      const trial=structuredClone(now)
      change(trial,target)
      const next=readProject(trial)
      if(JSON.stringify(next.bays[row.bay])===JSON.stringify(now.bays[row.bay])){out.push({...row,state:'same'});continue}
      const m=design(next),found=issuesOf(m),fresh=freshIssue(found,known)||guard?.(model,m,target)
      if(fresh)throw Error(fresh)
      out.push({...row,state:'ok'})
      now=next;model=m
      known=tally(found)
    }catch(e){out.push({...row,state:'skip',why:e.message})}
  }
  return {q:out.some(o=>o.state==='ok')?now:q,out}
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
// Ante, frontali e casse dei cassetti di un vano, e i pannelli di schiena: pezzo per pezzo, con misure e posizione.
const piecesOf=(m,keep)=>JSON.stringify(m.parts.filter(keep).map(o=>[o.id,o.size,o.xyz]))
// Nella fase Interni i frontali non si vedono: un vano che riceve i ripiani non deve perdere né cambiare
// ante, cassetti o pannelli di schiena all'insaputa di chi conferma. Quel vano resta com'è, e si dice perché.
function keepsFronts(before,after,bay){
  const fronts=o=>o.bay===bay&&(o.role==='door'||!!o.drawer)
  if(piecesOf(before,fronts)!==piecesOf(after,fronts))return 'Ante o cassetti di questo vano cambierebbero insieme ai ripiani. Cambia i ripiani dal vano stesso.'
  const backs=o=>o.role==='back'
  return piecesOf(before,backs)===piecesOf(after,backs)?'':'La schiena divisa per vani cambierebbe insieme ai ripiani. Cambia i ripiani dal vano stesso.'
}
const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i])
// Stesso numero di ripiani e stesse quote del vano di partenza. Profondità, spessori e carichi restano del vano che riceve.
export const sameShelves=(q,bay,targets)=>each(q,targets,(trial,i)=>{
  const from=trial.bays[bay],to=trial.bays[i],want=levelsOf(trial,from)
  // Già lo stesso numero alle stesse quote: niente da scrivere, e le correzioni locali dei giunti restano dove sono.
  if(to.n===from.n&&equal(levelsOf(trial,to),want))return
  decide(trial,'shelves.'+i,from.n)
  to.levels=from.levels.slice()
  // Ripiani di altro spessore, distribuiti da soli, cadrebbero ad altre quote: allora si scrivono quelle del vano di partenza.
  if(!equal(levelsOf(trial,to),want))to.levels=want.slice()
},keepsFronts)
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
// `code` è la sigla del modulo nelle composizioni: il comando tocca solo quello, e l'esito lo nomina.
export function spreadNotes(q,out,what,code=''){
  const title=o=>(code?code+' · ':'')+bayTitle(q,o.bay)
  const names=state=>out.filter(o=>o.state===state).map(title)
  const ok=names('ok'),same=names('same')
  return [
    ...(ok.length?[what+' anche in '+ok.join(', ')]:[]),
    ...(same.length?[same.join(', ')+': '+(same.length===1?'era già così':'erano già così')]:[]),
    ...out.filter(o=>o.state==='skip').map(o=>title(o)+' resta com’è: '+o.why.replace(/\.$/,'')),
    ...(ok.length?['Un solo passaggio: Annulla riporta tutto a prima']:[])]
}
// Un comando del percorso: `shelvesMany` con «all» o «same», `boxesMany`, `partsMany` con «bay» o «all».
// `env.code` è la sigla del modulo in una composizione, `env.mode` il riferimento delle sue misure:
// con «Cassa» la cassa resta ferma, come nel campo del singolo vano.
export function spread(key,q,bay,scope,env={}){
  const {code='',mode}=env
  const done=(r,notes)=>{
    if(r.q!==q){
      keepShell(r.q,q,mode)
      if(q.corrections&&!r.q.corrections)notes.splice(-1,0,'Giunti e cave ricalcolati senza le precedenti correzioni locali')
    }
    return {...r,notes}
  }
  if(key==='boxesMany'){
    const r=sameBoxes(q,bay,boxBays(q,bay))
    return done(r,spreadNotes(q,r.out,'Stessa cassa',code))
  }
  if(key==='partsMany'){
    const r=addPartitions(q,freeSpaces(q,scope==='bay'?bay:undefined)),n=r.out.filter(o=>o.state==='ok').length
    const name=o=>(code?code+' · ':'')+bayTitle(q,o.bay)+(q.bays[o.bay].n?' · '+spaceName(o.space,q.bays[o.bay].n).toLowerCase():'')
    return done(r,[...(n?[formatCount(n,'separatore aggiunto','separatori aggiunti')+', al centro dello spazio: la quota si regola con Quote']:[]),
      ...r.out.filter(o=>o.state==='skip').map(o=>name(o)+' resta com’è: '+o.why.replace(/\.$/,'')),
      ...(n?['Un solo passaggio: Annulla riporta tutto a prima']:[])])
  }
  const r=sameShelves(q,bay,otherBays(q,bay,scope))
  return done(r,spreadNotes(q,r.out,formatCount(q.bays[bay].n,'ripiano','ripiani'),code))
}
