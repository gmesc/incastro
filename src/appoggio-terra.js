// L'appoggio a terra è una scelta sola. Il cambio adegua nello stesso
// passaggio ciò che con il nuovo appoggio non vale più, e dice che cosa.
import {decide} from './decisioni.js'
import {isHanging,setHanging} from './sospensioni.js'
import {mitreOptions} from './coste.js'
import {fitSupports,restoreSupports,plinthDefaults,plinthDimensions} from './rinforzi.js'
import {isWall,moduleCode} from './cucina.js'
import {fmt} from './misure.js'

const wheels=q=>q.details?.find(d=>d.id==='casters')
export const supportOf=q=>wheels(q)?'wheels':isHanging(q)?'hanging':!q.base?'ground':q.floorSides?'sides':'plinth'
export const supportNames={plinth:'Zoccolo',sides:'Fianchi a terra',wheels:'Ruote',hanging:'Sospeso a parete',ground:'Nessuno'}

// Gli spigoli a 45° che il nuovo appoggio non ammette più, detti per posto.
export function mitreNotes(had=[],kept=[]){
  const notes=[],left=new Set(kept)
  for(const [own,where] of [[k=>/^Z/.test(k),'dello zoccolo'],[k=>!/^Z/.test(k),'del fondo']]){
    const n=had.filter(k=>own(k)&&!left.has(k)).length
    if(n)notes.push((n===1?'Tolto 1 spigolo':'Tolti '+n+' spigoli')+' a 45° '+where)
  }
  return notes
}
// La traversa posteriore arretrata per i fianchi a terra torna alla quota di
// prima, se nel frattempo nessuno l'ha cambiata. Il ricordo si toglie comunque.
export function restoreRear(q){
  const z=q.plinth,kept=z?.rearBefore
  if(!kept)return false
  delete z.rearBefore
  if(z[kept.field]!==kept.to)return false
  if(kept.from===undefined)delete z[kept.field];else z[kept.field]=kept.from
  return true
}
export const rearBack=q=>(rear=>'Traversa posteriore riportata '+(rear?'a '+fmt(rear)+' mm dal retro':'a filo del retro'))(plinthDimensions(q).rear)
// Restituisce le righe da mostrare: spigoli a 45° tolti e traversi spostati.
export function changeSupport(q,value,locked=false){
  const set=wheels(q),had=q.mitres||[]
  if(set){
    q.details=q.details.filter(d=>d!==set)
    if(!q.details.length)delete q.details
    decide(q,'base',0,locked)
  }
  if(isHanging(q)&&value!=='hanging')setHanging(q,'mode','none')
  if(value==='hanging'||value==='ground'){
    q.floorSides=false
    if(q.base)decide(q,'baseOn',false,locked)
    if(value==='hanging')setHanging(q,'mode','cleat')
  }else{
    if(!q.base)decide(q,'baseOn',true,locked)
    q.floorSides=value==='sides'
  }
  const notes=[]
  if(had.length){
    const free=new Set(mitreOptions(q).map(o=>o.key))
    q.mitres=had.filter(k=>free.has(k))
    notes.push(...mitreNotes(had,q.mitres))
    const suspended=had.filter(k=>!free.has(k)&&/^(Z|B)/.test(k))
    if(suspended.length)q.mitresBefore=[...new Set([...(q.mitresBefore||[]),...suspended])]
  }
  if(value==='plinth'&&q.mitresBefore){
    const free=new Set(mitreOptions(q).map(o=>o.key))
    const restored=q.mitresBefore.filter(k=>free.has(k)&&!q.mitres?.includes(k))
    if(restored.length){
      q.mitres=[...(q.mitres||[]),...restored]
      notes.push(restored.length===1?'Ripristinato 1 spigolo a 45°':'Ripristinati '+restored.length+' spigoli a 45°')
    }
    if(q.mitresBefore.some(k=>!free.has(k)))notes.push('Gli spigoli a 45° incompatibili con il nuovo telaio restano esclusi.')
    delete q.mitresBefore
  }
  if(value!=='sides'&&restoreRear(q)&&value==='plinth')notes.push(rearBack(q))
  const s=q.supports
  // I traversi tolti al ritorno sullo zoccolo tornano con i fianchi a terra, se i loro centri valgono ancora.
  if(value==='sides'&&s?.modeBefore){
    if(s.mode!=='none')delete s.modeBefore
    else if(restoreSupports(q))notes.push('Traversi di rinforzo ripristinati')
    else notes.push(q.plinth?.rails===1?'Traversi di rinforzo ancora tolti: con una sola traversa non si usano':'Traversi di rinforzo ancora tolti: i centri di prima non entrano più tra i fianchi')
  }
  const moved=fitSupports(q)
  // La rimozione scatta solo verso lo zoccolo: il suo telaio è più stretto del campo tra i fianchi.
  if(moved)notes.push(moved.removed?'Traversi di rinforzo tolti: nel telaio dello zoccolo non c’è spazio per tutti':
    'Traversi di rinforzo riportati tra '+fmt(moved.min)+' e '+fmt(moved.max)+' mm da sinistra')
  return notes
}

const project=(file,i)=>file.modules?file.modules[i].q:file
// Con i fianchi a terra la cava della schiena scende fino al pavimento: la
// traversa posteriore arretra del minimo che la libera. Si prova sul modello
// intero e, se non basta, le quote scelte restano com'erano.
export function freeBackGroove(file,targets,preview){
  const trial=()=>{try{return preview(file)}catch{return null}}
  const moved=[],first=trial()
  if(!first)return moved
  for(const i of targets){
    const q=project(file,i),m=first.units[i]?.model
    if(!q.floorSides||!m?.rearSuggestion)continue
    const z=q.plinth??=plinthDefaults(),field=z.mode==='flush'?'flushRear':'rear',from=plinthDimensions(q).rear
    const to=m.rearSuggestion
    if(!Number.isFinite(to)||to<=from)continue
    moved.push({index:i,field,from:z[field],to,memo:z.rearBefore})
    // La quota di prima resta nel telaio: torna con lo zoccolo.
    z.rearBefore={field,to,...(z[field]===undefined?{}:{from:z[field]})}
    z[field]=to
  }
  if(!moved.length)return moved
  const after=trial()
  if(after&&!moved.some(o=>after.units[o.index].model.rearSuggestion))return moved
  for(const o of moved){
    const z=project(file,o.index).plinth
    if(o.from===undefined)delete z[o.field];else z[o.field]=o.from
    if(o.memo)z.rearBefore=o.memo;else delete z.rearBefore
  }
  return []
}
// Le scelte per giunto rimaste senza giunto con il nuovo appoggio (traverse
// che cambiano pannello d'arrivo): si tolgono nello stesso passaggio e si dice
// quante. Quelle già orfane prima del cambio non c'entrano e restano segnalate.
export function dropLostChoices(file,before,preview,value){
  const lost=m=>(m?.connectors?.missing||[]).filter(o=>o.orphan&&o.ref).map(o=>o.ref)
  if(!file.fastenerOverrides)return ''
  let after
  try{after=preview(file).model}catch{return ''}
  const old=new Set(lost(before)),refs=lost(after).filter(r=>!old.has(r)&&r in file.fastenerOverrides)
  if(!refs.length)return ''
  for(const r of refs)delete file.fastenerOverrides[r]
  if(!Object.keys(file.fastenerOverrides).length)delete file.fastenerOverrides
  const with_='con «'+supportNames[value]+'» '
  return refs.length===1?'Tolta 1 scelta per singolo giunto: '+with_+'quel giunto non esiste più':
    'Tolte '+refs.length+' scelte per singolo giunto: '+with_+'quei giunti non esistono più'
}
export const rearNote=o=>'Traversa posteriore arretrata a '+fmt(o.to)+' mm per liberare la cava della schiena'

// Le basi che un coprizoccolo collega: tutte quelle a terra con un appoggio alto.
export const coverBases=file=>file.modules.flatMap((a,i)=>!isWall(a.type)&&!a.rise&&a.q.base>0&&!a.q.family&&!isHanging(a.q)&&!wheels(a.q)?[i]:[])
export const canReachFloor=q=>!q.family&&q.builtin?.kind!=='dishwasher'
// Una base che entra in una fila tenuta a terra dal coprizoccolo nasce con i
// fianchi a terra come le altre: altrimenti la fascia non potrebbe passare.
// `skip` · il posto del modulo sostituito, che non conta fra i vicini.
export function joinFloorRow(file,entry,skip=-1){
  const row=coverBases(file).filter(i=>i!==skip),q=entry.q
  if(file.cover&&file.cover.mode!=='none'&&row.length&&row.every(i=>file.modules[i].q.floorSides)&&
    !isWall(entry.type)&&!entry.rise&&q.base>0&&canReachFloor(q)&&!isHanging(q)&&!wheels(q))q.floorSides=true
  return entry
}
// Il modulo da aggiungere non esiste ancora: se la fila a terra non può
// accoglierlo lo si dice prima, senza un codice che l'elenco non mostra e
// senza adeguarne le misure di nascosto. `units` · le posizioni con il modulo in coda.
export function addIssue(file,units){
  const u=units.at(-1),q=u.q,row=coverBases(file).filter(i=>i<units.length-1)
  if(!file.cover||file.cover.mode==='none'||!row.length||!row.every(i=>file.modules[i].q.floorSides)||u.wall||u.y||!(q.base>0)||isHanging(q)||wheels(q))return
  const way=' Riporta le basi sullo zoccolo o togli il coprizoccolo, poi aggiungilo.',mm=v=>fmt(v)+' mm'
  if(!canReachFloor(q))return 'Il modulo da aggiungere '+(q.builtin?.kind==='dishwasher'?'è un vano lavastoviglie senza fianchi':'non ha fianchi da portare a terra')+
    ': il coprizoccolo tra i fianchi a terra non può attraversarlo.'+way
  const first=units[row[0]],out=a=>a.out||0,gaps=[]
  if(q.d!==first.q.d)gaps.push('è profondo '+mm(q.d)+', la fila '+mm(first.q.d))
  if(out(u)!==out(first))gaps.push('dista dal retro '+mm(out(u))+', la fila '+mm(out(first)))
  if(q.base!==first.q.base)gaps.push('ha l’appoggio alto '+mm(q.base)+', la fila '+mm(first.q.base))
  if(gaps.length)return 'Il modulo da aggiungere '+gaps.join('; ')+'.'+way
}
// Prima di provare: il modulo che non può seguire gli altri, detto per nome.
export function rowSupportIssue(file,targets,value){
  if(value!=='sides')return
  const stuck=targets.find(i=>!canReachFloor(file.modules[i].q))
  if(stuck===undefined)return
  const q=file.modules[stuck].q
  return moduleCode(stuck)+(q.builtin?.kind==='dishwasher'?' è un vano lavastoviglie senza fianchi':' non ha fianchi da portare a terra')+
    ': il coprizoccolo tra i fianchi a terra non può attraversarlo. Togli il coprizoccolo in Scocca oppure lascia lo zoccolo.'
}
// Righe uguali su più moduli si leggono una volta, con i moduli davanti.
export function groupNotes(rows){
  const by=new Map()
  for(const [id,text] of rows)by.set(text,[...(by.get(text)||[]),id])
  return [...by].map(([text,ids])=>(ids.some(Boolean)?ids.join(', ')+' · ':'')+text)
}
