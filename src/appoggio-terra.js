// L'appoggio a terra è una scelta sola. Il cambio adegua nello stesso
// passaggio ciò che con il nuovo appoggio non vale più, e dice che cosa.
import {decide} from './decisioni.js'
import {isHanging,setHanging} from './sospensioni.js'
import {mitreOptions} from './coste.js'
import {fitSupports,plinthDefaults,plinthDimensions} from './rinforzi.js'
import {isWall,moduleCode} from './cucina.js'
import {fmt} from './misure.js'

const wheels=q=>q.details?.find(d=>d.id==='casters')
export const supportOf=q=>wheels(q)?'wheels':isHanging(q)?'hanging':!q.base?'ground':q.floorSides?'sides':'plinth'
export const supportNames={plinth:'Zoccolo',sides:'Fianchi a terra',wheels:'Ruote',hanging:'Sospeso a parete',ground:'Nessuno'}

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
    for(const [own,where] of [[k=>/^Z/.test(k),'dello zoccolo'],[k=>!/^Z/.test(k),'del fondo']]){
      const n=had.filter(k=>own(k)&&!free.has(k)).length
      if(n)notes.push((n===1?'Tolto 1 spigolo':'Tolti '+n+' spigoli')+' a 45° '+where)
    }
  }
  const moved=fitSupports(q)
  if(moved)notes.push(moved.removed?'Traversi di rinforzo tolti: tra i fianchi non c’è più spazio':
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
    moved.push({index:i,field,from:z[field],to})
    z[field]=to
  }
  if(!moved.length)return moved
  const after=trial()
  if(after&&!moved.some(o=>after.units[o.index].model.rearSuggestion))return moved
  for(const o of moved){
    const z=project(file,o.index).plinth
    if(o.from===undefined)delete z[o.field];else z[o.field]=o.from
  }
  return []
}
export const rearNote=o=>'Traversa posteriore arretrata a '+fmt(o.to)+' mm per liberare la cava della schiena'

// Le basi che un coprizoccolo collega: tutte quelle a terra con un appoggio alto.
export const coverBases=file=>file.modules.flatMap((a,i)=>!isWall(a.type)&&!a.rise&&a.q.base>0&&!a.q.family&&!isHanging(a.q)&&!wheels(a.q)?[i]:[])
export const canReachFloor=q=>!q.family&&q.builtin?.kind!=='dishwasher'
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
