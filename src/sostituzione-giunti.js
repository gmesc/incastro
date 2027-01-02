import {asRow,swapRow,addRow,retype,chooseFastener,applyToJoints,dominoContacts,jointCount,countText,woodOf} from './giunti-locali.js'
import {solid} from './conflitti-giunti.js'
import {dominoBase,automatic} from './serraggio.js'
import {clampActive,clampLevels} from './regola-serraggio.js'
import {esc} from './shop-dati.js'

// Un connettore su un giunto con i tasselli si mette in due modi, e chi lo
// mette lo sceglie in chiaro: al posto di un tassello oppure accanto alla fila.
export const ways={
  swap:['Sostituisci il tassello','Il connettore prende il posto di un tassello in legno.'],
  add:['Aggiungi accanto ai tasselli','I tasselli in legno restano tutti.']
}
export const noWood='Qui non ci sono tasselli in legno da sostituire.'
export const noneLeft='Non resta nessun tassello in legno: il giunto perde l’allineamento.'
const layoutOf=value=>asRow(value)[0]?.layout
const moved=value=>!!layoutOf(value)&&layoutOf(value)!=='near'
const stored=q=>asRow(q.custom||q.inherited)
// Quanti connettori ha chiesto il giunto, anche se uno non ha trovato posto.
export const fixings=q=>stored(q).length||q.kits.length
// Un MSV lega il giunto a quello opposto: la sua serie non si riscrive voce per voce.
const through=q=>stored(q).some(o=>o.key==='msv')||q.kits.some(k=>k.key.startsWith('msv'))

// Com'è oggi il giunto: i connettori hanno preso il posto dei tasselli («swap»)
// o stanno accanto («add»). Senza connettori non c'è ancora un modo: null.
// Il lato che riceve un MSV segue lo schema scritto sul lato opposto.
export function wayOf(q){
  if(!fixings(q))return null
  const mate=q.opposite&&(q.opposite.custom||q.opposite.inherited)
  return moved(q.custom||q.inherited)||stored(q).some(o=>o.key==='msv')&&moved(mate)?'swap':'add'
}
// I tasselli che il giunto ha senza connettori. Dove uno schema o una quota a
// mano hanno già ridisegnato la fila lo si chiede al calcolo, con il giunto
// lasciato ai soli tasselli; altrimenti basta contarli.
export function woodBase(preview,file,q){
  const drawn=moved(q.custom||q.inherited)||moved(q.opposite?.custom||q.opposite?.inherited)||woodOf(q.custom)
  if(!drawn)return q.domino?.count||0
  try{return dominoContacts(solid(preview(chooseFastener(file,q,'domino')).model)).get(q.ref)?.count||0}
  catch{return 0}
}
// Che cosa scrive la scelta di un tipo di connettore.
// · Giunto senza connettori: uno solo, nel modo scelto.
// · Giunto già serrato, modo uguale a com'è oggi: cambia solo il tipo.
// · Giunto già serrato, modo diverso: gli stessi connettori, con le loro quote,
//   passano all'altro modo.
// Dove c'è un MSV la serie si riscrive per intero, sempre nel modo scelto.
export function typeChoice(q,key,way,wood,at=null){
  const manual=woodOf(q.custom)
  if(way==='swap'&&at!==null&&manual){
    if(!manual.includes(at))throw Error('Seleziona una quota presente nella fila di tasselli.')
    if(key==='msv')throw Error('Per il passante occorre ricalcolare anche la fila opposta.')
    return [{key,at,layout:'replace',wood:[...manual]}]
  }
  const n=fixings(q)
  if(n&&way===wayOf(q)&&!through(q))return retype(q,key)
  const quotas=stored(q).length?stored(q).map(o=>o.at):Array(n||1).fill(null)
  const fixed=quotas.some(at=>at!==null)
  if(way==='add'){
    // Accanto ai tasselli vuol dire anche dove li si è spostati a mano.
    const pegs=woodOf(q.custom),row=quotas.map(at=>({key,at:pegs&&stored(q)[0]?.layout==='replace'?null:at}))
    if(pegs&&!q.ref.includes('+'))row[0].wood=[...pegs]
    return fixed||row[0].wood?row:addRow(key,row.length)
  }
  if(!wood)throw Error(noWood)
  return fixed?quotas.map((at,i)=>({key,at,...(!i?{layout:'replace'}:{})})):swapRow(q,key,quotas.length,wood)
}
export const typeOnly=(q,key,way)=>!!fixings(q)&&!through(q)&&way===wayOf(q)
// La stessa scelta ripetuta su più giunti, in un file solo. A ogni giro il
// giunto e il suo opposto rileggono la scelta dal file in costruzione: un MSV
// tolto da un lato non cancella ciò che si è appena scritto sull'altro.
// rowOf(t) · la serie per quel giunto. shared · la serie contiene un MSV.
export function repeatChoice(file,selected,rowOf,shared=false){
  for(const t of selected)
    if(t.opposite&&selected.some(s=>s.ref===t.opposite.ref)&&(shared||t.kits.some(k=>k.key==='msv')))
      throw Error('Seleziona un solo lato per ogni giunto MSV condiviso.')
  const chosen=new Map(selected.map(t=>[t.ref,t]))
  const result=applyToJoints(file,selected,item=>rowOf(chosen.get(item.ref)))
  const refused=result.skipped[0]
  if(refused)throw Error(chosen.get(refused.ref).edge+' ↔ '+chosen.get(refused.ref).face+' · '+refused.reason)
  return result.file
}

// Sul ripiano il carico chiede un numero minimo di tasselli: la regola di
// serraggio non scende sotto, la mano può, ma lo deve sapere.
export function loadOf(model,q){
  const row=q.domino&&solid(model).joints[q.domino.joint]
  return row&&['shelf','rearShelf'].includes(model.parts.find(o=>o.id===q.edge)?.role)?row.byLoad:0
}
// Prima e dopo, in parole, con ciò che va saputo prima di confermare.
export function effect(before,after,{load=0,lost=false}={}){
  const notes=[]
  if(before.wood&&!after.wood)notes.push(noneLeft)
  else if(after.wood<before.wood&&after.wood<load)notes.push('Sul ripiano '+(after.wood===1?'resta 1 tassello':'restano '+after.wood+' tasselli')+' in legno: il carico ne chiede '+load+'.')
  if(lost)notes.push('Le quote a mano dei tasselli tornano alla regola del progetto.')
  return {text:countText(before,true)+' → '+countText(after,true),notes}
}
export {jointCount,countText}
// Che cosa fa ai tasselli la regola di tutto il mobile: si legge accanto al
// comando che la cambia, perché quel comando vale subito per ogni giunto.
// wood · i tasselli del mobile: dove non ce ne sono non c'è nulla da dire su di loro.
export function generalEffect(file,wood=1){
  if(dominoBase(file))return 'Soli tasselli in legno. I connettori entrano solo nei giunti scelti qui sotto.'
  if(!automatic(file))return 'Nessun connettore automatico. Entrano solo nei giunti scelti qui sotto.'
  if(file.jointPattern)return 'Sequenza personalizzata: su ogni giunto tasselli e connettori seguono l’ordine scritto, al posto della fila di tasselli.'
  if(clampActive(file))return (file.clamping==='ess'?'Meccanici essenziali':'Livello «'+clampLevels.find(([key])=>key===file.clamping)[1]+'»')+(wood?': dove la regola mette due connettori, prendono il posto dei tasselli agli estremi. Dove ne mette uno, sta al centro accanto ai tasselli.':
    ': uno o due connettori dove la regola serra.')
  return 'Un connettore al centro di ogni giunto'+(wood?', aggiunto accanto ai tasselli in legno: restano tutti.':'.')
}

// Gruppo a due scelte, uguale nella finestra del giunto e in «Numero e posizione».
// La scelta non scrive nulla: dice come entra il connettore che si sta per confermare.
export function wayGroup(name,way,canSwap,extra='',manual=false){
  const swap=manual?['Sostituisci a quota scelta','Scegli il tassello da sostituire o ricalcola la fila.']:ways.swap
  const option=(value,off)=>'<label for="'+name+'-'+value+'"><input type="radio" id="'+name+'-'+value+'" name="'+name+'" value="'+value+'"'+
    (way===value?' checked':'')+(off?' disabled':'')+'><span><b>'+esc((value==='swap'?swap:ways[value])[0])+'</b><small>'+esc(off?noWood:(value==='swap'?swap:ways[value])[1])+'</small></span></label>'
  return '<fieldset class="joint-mode"><legend>Come mettere il connettore</legend>'+option('swap',!canSwap)+option('add')+extra+'</fieldset>'
}
// Somma di più giunti, per dire in una riga l'effetto di una ripetizione.
export function sumCounts(list){
  const total={wood:0,kits:[]}
  for(const {wood,kits} of list){
    total.wood+=wood
    for(const {key,n} of kits){
      const same=total.kits.find(o=>o.key===key)
      if(same)same.n+=n
      else total.kits.push({key,n})
    }
  }
  return total
}
