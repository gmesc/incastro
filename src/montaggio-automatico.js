import {clampable,clampActive,clampLevels,pickFastening,jointPlace} from './regola-serraggio.js'
import {setFastening,clampSummary,festool} from './serraggio.js'
import {jointChoices,applyToJoints,swapRow,addRow,jointCount,countText,dominoContacts,woodOf,asRow} from './giunti-locali.js'
import {solid} from './conflitti-giunti.js'
import {sumCounts,loadOf,noWood} from './sostituzione-giunti.js'
import {design,readProject} from './mobile.js'
import {cornerPair,commonPanel} from './spigoli-scocca.js'
import {readKitchen,assemble} from './cucina.js'
import {isRear} from './retro.js'

// Montaggio automatico: le tre domande del falegname si leggono dal file,
// senza campi nuovi.
//   demount  dry | glued         il mobile si smonta?
//   clamp    wood | mixed | ''   con che cosa si serra ('' · nessuna regola per tutto il mobile)
//   count    ess | manual | ''   quanti connettori ('' · dove il livello non vale, come con M6)
export function assemblyChoice(file){
  const f=file?.fastening
  if(f==='glued')return {demount:'glued',clamp:'',count:''}
  if(f==='domino')return {demount:'dry',clamp:'wood',count:''}
  if(!f||f==='manual')return {demount:'dry',clamp:'',count:''}
  return {demount:'dry',clamp:'mixed',count:!clampable(file)?'':clampActive(file)&&file.clamping==='ess'&&!file.jointPattern?'ess':'manual'}
}
// La risposta a una delle prime due domande, scritta nel file. Se la risposta
// è già quella restituisce null: non c'è nulla da mettere in cronologia.
export function chooseAssembly(file,value){
  const now=assemblyChoice(file)
  switch(value){
    case 'glued':return now.demount==='glued'?null:setFastening(file,'glued')
    case 'dry':return now.demount==='dry'?null:setFastening(file,'domino')
    case 'wood':return now.clamp==='wood'?null:setFastening(file,'domino')
    case 'mixed':return now.clamp==='mixed'?null:pickFastening(file,'d8')
  }
  throw Error('Scelta di montaggio non valida.')
}
export const modelOf=file=>file.modules?assemble(readKitchen(file)).model:design(readProject(file))
// Il nome della regola che vale ora, come lo legge chi sceglie.
export function ruleName(file){
  if(!clampable(file))return ''
  if(file.jointPattern)return 'Sequenza personalizzata'
  if(!file.clamping)return 'Un connettore per giunto'
  return file.clamping==='ess'?'Meccanici essenziali':'«'+clampLevels.find(([key])=>key===file.clamping)[1]+'»'
}

// Su quali giunti stanno i connettori, in parole: «8 sugli spigoli di scocca ·
// 2 sul divisorio D2». Un MSV vale una volta sola anche se tocca due giunti.
const placeText={
  corner:()=>'sugli spigoli di scocca',
  span:ids=>ids.length===1?'sul divisorio '+ids[0]:'su '+ids.length+' divisori',
  divider:ids=>ids.length===1?'sul divisorio '+ids[0]:'su '+ids.length+' divisori',
  tie:ids=>ids.length===1?'sul ripiano '+ids[0]:'su '+ids.length+' ripiani',
  shelf:ids=>ids.length===1?'sul ripiano '+ids[0]:'su '+ids.length+' ripiani',
  plinth:()=>'sullo zoccolo',
  other:()=>'su giunti interni',
  custom:()=>'scelti a mano'
}
export function clampWhere(file,model){
  const whole=solid(model)
  if(!whole.connectors?.opposites)return ''
  const parts=new Map(whole.parts.map(o=>[o.id,o])),seen=new Set(),rows=new Map()
  for(const q of jointChoices(file,whole)){
    const fresh=q.kits.filter(k=>!seen.has(k.id))
    if(!fresh.length)continue
    for(const k of fresh)seen.add(k.id)
    const place=q.custom?'custom':q.rule?.place||jointPlace(parts.get(q.edge),parts.get(q.face))
    const row=rows.get(place)||rows.set(place,{n:0,ids:new Set()}).get(place)
    row.n+=fresh.length
    row.ids.add(q.edge)
  }
  return Object.keys(placeText).filter(k=>rows.has(k)).map(k=>rows.get(k).n+' '+placeText[k]([...rows.get(k).ids])).join(' · ')
}
// Ciò che la regola non riesce a serrare, giunto per giunto e pannello per pannello:
//   bare     spigoli senza una sede per il connettore (a 45°, a denti)
//   reduced  giunti dove due connettori non entrano e ne resta uno
//   loose    pannelli di scocca rimasti senza nessun connettore, per altre ragioni
// Nelle composizioni la regola parla con i riferimenti dei moduli: qui tornano i nomi dei pezzi.
export function clampGaps(model){
  const plan=model.connectors,rule=plan?.clamping
  if(!rule||model.issues?.length)return {bare:[],reduced:[],loose:[]}
  const ids=new Map(Object.entries(model.fastenerRefs||{}).map(([id,name])=>[name,id]))
  const pieces=ref=>ref.split('|').map(name=>ids.get(name)||name)
  const bare=(rule.bare||[]).map(o=>({...o,name:o.edge+' ↔ '+o.face}))
  const reduced=Object.keys(plan.patternSkipped||{}).map(ref=>pieces(ref).join(' ↔ '))
  if(rule.level!=='ess')return {bare,reduced,loose:[]}
  // Un pannello senza connettori è già spiegato se ha uno spigolo non serrabile,
  // un avviso sul giunto o una scelta a mano: gli altri vanno detti.
  const held=new Set(plan.groups.flatMap(g=>g.members)),common=commonPanel(model)
  const told=new Set([...bare.flatMap(o=>[o.edge,o.face]),...plan.missing.flatMap(o=>o.ref?pieces(o.ref):[]),
    ...Object.keys(plan.fastenerOverrides||{}).flatMap(pieces)])
  const loose=model.parts.filter(o=>(['side','top','bottom'].includes(o.role)||common(o)&&['shelf','divider'].includes(o.role))&&!held.has(o.id)&&!told.has(o.id)).map(o=>o.id)
  return {bare,reduced,loose}
}
const gapCount=g=>g.bare.length+g.reduced.length+g.loose.length
// Ciò che la regola non può fare da sola, detto accanto all'anteprima.
export function clampNotes(model){
  const notes=[],open=model.connectors?.clamping?.open
  // Due tratti uguali dello stesso fianco si dicono una volta sola.
  if(open?.length)notes.push([...new Set(open.map(o=>o.part+' · '+o.span+' mm'))].join(', ')+' di luce senza un pannello fisso da serrare.')
  // I pezzi dei vani sul retro sono fissi ma non spezzano la luce: si dice, perché chi legge li vede nel modello.
  if(open?.length&&model.parts.some(isRear))notes.push('Divisori e ripiani sul retro non contano: restano sui tasselli.')
  const {bare,reduced,loose}=clampGaps(model),one=list=>list.length===1
  if(bare.length){
    const kind=bare.every(o=>o.mitre)?'a 45°':bare.some(o=>o.mitre)?'a 45° o a denti':'a denti o a vista'
    notes.push(bare.map(o=>o.name).join(', ')+' · '+(one(bare)?'spigolo '+kind+' non serrabile: va incollato.':'spigoli '+kind+' non serrabili: vanno incollati.'))
  }
  if(reduced.length)notes.push(reduced.join(', ')+' · due connettori non entrano: ne resta uno al centro.')
  if(loose.length)notes.push(loose.join(', ')+' · nessun connettore: '+(one(loose)?'resta':'restano')+' sui soli tasselli.')
  if(model.connectors?.clamping?.level==='ess'&&model.connectors.groups.length&&!model.tenons?.length)
    notes.push('Senza tasselli in legno nulla allinea i pannelli: ogni giunto interno prende un connettore.')
  if(!model.combined&&!model.parts.some(o=>o.role==='back'))notes.push('Senza schiena i connettori non controventano la cassa.')
  return notes
}
// I numeri di una regola sul progetto intero. Fra gli avvisi contano anche i
// giunti e i pannelli che la regola non è riuscita a serrare.
export function clampReport(file,model){
  const s=clampSummary(file,model)
  return {...s,missing:s.missing+gapCount(clampGaps(model))}
}
// Numeri di un livello sul progetto intero, prima di sceglierlo. Il livello
// attivo riusa il modello già pronto; gli altri si calcolano una volta per file.
const previews=new WeakMap()
export function levelPreview(file,model,level){
  const rows=previews.get(file)||previews.set(file,new Map()).get(file)
  if(!rows.has(level)){
    let row=null
    try{
      const active=clampActive(file)&&file.clamping===level&&!file.jointPattern
      const draft={...file,clamping:level}
      delete draft.jointPattern
      const m=active?model:modelOf(draft)
      row={...clampReport(draft,m),where:clampWhere(draft,m),notes:level==='ess'?clampNotes(m):[]}
    }catch{}
    rows.set(level,row)
  }
  return rows.get(level)
}
// Che cosa dà «Tasselli + connettori» su questo file, prima di sceglierlo.
const starts=new WeakMap()
export function startPreview(file){
  if(!starts.has(file)){
    let row=null
    try{
      const next=pickFastening(structuredClone(file),'d8'),m=modelOf(next)
      row={name:ruleName(next),...clampReport(next,m)}
    }catch{}
    starts.set(file,row)
  }
  return starts.get(file)
}

// Scelta di più giunti. I gruppi seguono il posto del giunto nella cassa.
export const jointGroups=[['corner','Spigoli di scocca'],['divider','Divisori'],['shelf','Ripiani fissi'],['plinth','Zoccolo']]
export const jointCode=q=>q.edge+' ↔ '+q.face
// Gli stessi giunti che hanno un bollino nel modello.
export function jointItems(file,model){
  const whole=solid(model)
  if(!whole?.connectors?.opposites)return []
  const parts=new Map(whole.parts.map(o=>[o.id,o])),common=commonPanel(whole)
  // Lo spigolo si legge dalla geometria, come nella regola: vale anche contro un pannello in comune.
  const place=q=>cornerPair({a:parts.get(q.edge),b:parts.get(q.face),c:q.c},common)?'corner':jointPlace(parts.get(q.edge),parts.get(q.face))
  return jointChoices(file,whole).filter(q=>!q.back&&(q.problem||q.kits.length||q.domino))
    .map(q=>({...q,place:place(q)}))
}
// Le soluzioni che si possono dare a più giunti insieme. Il connettore è
// quello del mobile: mai un MSV, che lega due giunti e va scelto sul singolo.
export const solutions=[
  ['two','Due connettori agli estremi, tasselli in mezzo'],
  ['swap','Un connettore al posto del tassello centrale'],
  ['add','Un connettore accanto ai tasselli'],
  ['domino','Soli tasselli in legno · a secco'],
  ['glued','Tasselli in legno incollati']
]
export const connectorKey=file=>festool(file)?'kv':file.fastening==='m6'?'m6':'cam34'
// wood · i tasselli che il giunto ha senza connettori. load · quanti ne chiede il carico.
// Due agli estremi come nella regola: in mezzo resta almeno un tassello, mai meno del carico.
function solutionRow(q,solution,key,wood,load){
  switch(solution){
    case 'two':return wood?[{key,at:null,layout:'S'+'D'.repeat(Math.max(1,wood-2,load))+'S'},{key,at:null}]:addRow(key,2)
    case 'swap':{
      if(!wood)throw Error(noWood)
      return swapRow(q,key,1,wood)
    }
    case 'add':return addRow(key,1)
    case 'domino':case 'glued':case 'auto':return solution
  }
  throw Error('Scegli una soluzione.')
}
const layoutOf=value=>asRow(value)[0]?.layout
const moved=value=>!!layoutOf(value)&&layoutOf(value)!=='near'
// I tasselli di partenza di ogni giunto. Dove una serie ha già ridisegnato la
// fila si chiede al calcolo, con quei giunti lasciati ai soli tasselli: una
// prova sola per tutti.
function woodBases(file,items,preview){
  const bases=new Map(items.map(q=>[q.ref,q.domino?.count||0]))
  const drawn=items.filter(q=>moved(q.custom||q.inherited)||moved(q.opposite?.custom||q.opposite?.inherited)||woodOf(q.custom))
  if(!drawn.length)return bases
  const plain=applyToJoints(file,drawn,()=>'domino')
  let wood=new Map()
  try{wood=dominoContacts(solid(preview(plain.file)))}catch{}
  for(const q of drawn)bases.set(q.ref,plain.done.includes(q.ref)?wood.get(q.ref)?.count||0:0)
  return bases
}
// Prova di una soluzione su più giunti, sul progetto intero e prima della
// conferma. Dove la soluzione non entra il giunto resta com'è e lo si dice:
// `file` porta solo i giunti riusciti, in un progetto solo.
// «auto» riporta alla regola i giunti che hanno una scelta a mano.
export function trialMany(file,model,items,solution,preview=modelOf){
  const key=connectorKey(file),skipped=[],auto=solution==='auto'
  const wood=auto?new Map():woodBases(file,items,preview)
  let list=auto?items.filter(q=>ruleChoice(q.custom)):items,result={file},draft=model,others=[]
  // Ogni giro toglie almeno un giunto rifiutato: la prova finisce sempre, e i
  // giunti buoni si applicano anche quando i rifiuti arrivano uno alla volta.
  while(list.length){
    result=applyToJoints(file,list,q=>solutionRow(q,solution,key,wood.get(q.ref)||0,loadOf(model,q)))
    skipped.push(...result.skipped)
    list=list.filter(q=>result.done.includes(q.ref))
    if(!list.length)break
    draft=preview(result.file)
    const missing=draft.connectors?.missing.filter(o=>o.ref)||[]
    const mine=o=>list.find(q=>q.ref===o.ref||q.opposite?.ref===o.ref&&o.key==='msv')
    const bad=auto?[]:missing.filter(mine)
    const known=new Set(model.connectors.missing.map(o=>o.ref+'/'+o.key))
    others=missing.filter(o=>!mine(o)&&!known.has(o.ref+'/'+o.key))
    if(!bad.length)break
    for(const o of bad)if(!skipped.some(s=>s.ref===mine(o).ref))skipped.push({ref:mine(o).ref,reason:o.detail||o.reason})
    list=list.filter(q=>!bad.some(o=>mine(o)===q))
    result={file};draft=model;others=[]
  }
  if(result.file===file)list=[]
  const done=list.length>0
  const after=done?new Map(jointChoices(result.file,solid(draft)).map(q=>[q.ref,q])):new Map()
  const then=list.map(q=>after.get(q.ref)).filter(Boolean)
  const before=sumCounts(list.map(jointCount)),now=sumCounts(then.map(jointCount))
  const notes=[],plural=(n,one,many)=>n===1?one:n+' '+many
  const bare=list.filter(q=>q.domino?.count&&!after.get(q.ref)?.domino?.count).length
  if(bare)notes.push(plural(bare,'Un giunto resta','giunti restano')+' senza tasselli in legno: lì si perde l’allineamento.')
  // Un ripiano ha due giunti: si contano i ripiani, non i giunti.
  const light=new Set(list.filter(q=>{const load=loadOf(model,q),n=after.get(q.ref)?.domino?.count||0;return load&&n&&n<load&&n<(q.domino?.count||0)}).map(q=>q.edge)).size
  if(light)notes.push('Su '+plural(light,'un ripiano','ripiani')+' restano meno tasselli di quelli chiesti dal carico.')
  const lost=auto?0:list.filter(q=>woodOf(q.custom)).length
  if(lost)notes.push('Le quote a mano dei tasselli tornano alla regola su '+plural(lost,'un giunto','giunti')+'.')
  // Un MSV lega il giunto a quello opposto: se l'opposto non è fra i giunti
  // scelti e cambia anche lui, il prima e dopo lo dice.
  const chosen=new Set(list.map(q=>q.ref)),linked=[]
  for(const o of new Map(list.map(q=>q.opposite).filter(o=>o&&!chosen.has(o.ref)).map(o=>[o.ref,o])).values()){
    const then=after.get(o.ref)
    if(!then)continue
    const from=countText(jointCount(o),true),to=countText(jointCount(then),true)
    if(from!==to)linked.push({ref:o.ref,name:jointCode(o),text:from+' → '+to})
    else if(JSON.stringify(o.custom)!==JSON.stringify(then.custom))linked.push({ref:o.ref,name:jointCode(o),text:''})
  }
  for(const o of linked.slice(0,3))notes.push(o.text?'Cambia anche '+o.name+', che non è fra i giunti scelti: '+o.text+'.':
    'Anche '+o.name+', che non è fra i giunti scelti, perde la sua scelta a mano: i numeri restano.')
  if(linked.length>3)notes.push('Cambiano anche altri '+(linked.length-3)+' giunti opposti non scelti.')
  const names=new Map(items.map(q=>[q.ref,jointCode(q)]))
  return {file:done?result.file:null,refs:list.map(q=>q.ref),count:list.length,linked,
    text:done?countText(before,true)+' → '+countText(now,true):'',notes,
    skipped:skipped.map(o=>({...o,name:names.get(o.ref)})),
    // Un avviso nuovo su un giunto non scelto: la soluzione gli toglie il posto.
    blocked:done&&others.length?'La soluzione toglie il posto a un altro giunto · '+others[0].reason:'',
    summary:done?clampReport(result.file,draft):null}
}
// Le scelte che «Riporta alla regola» toglie: connettori e tasselli. Un rinvio
// al montaggio è la risposta a un avviso, non una scelta fuori regola: resta.
export const ruleChoice=value=>!!value&&value.mode!=='assembly'
export const ruleChoices=file=>Object.entries(file?.fastenerOverrides||{}).filter(([,value])=>ruleChoice(value)).map(([ref])=>ref)
// Scioglie soltanto il vincolo di incollaggio. Le posizioni personalizzate
// e le eccezioni sugli altri contatti non cambiano.
export function releaseGlue(file){
  const next=structuredClone(file)
  for(const [ref,value] of Object.entries(next.fastenerOverrides||{})){
    if(value==='glued')next.fastenerOverrides[ref]='domino'
    else if(value?.mode==='wood'&&value.glued)delete value.glued
  }
  return next
}
// Tutte le scelte di connettori e tasselli tornano alla regola, in un progetto solo.
export function clearChoices(file){
  const next=structuredClone(file)
  for(const ref of ruleChoices(next))delete next.fastenerOverrides[ref]
  if(next.fastenerOverrides&&!Object.keys(next.fastenerOverrides).length)delete next.fastenerOverrides
  return next
}
