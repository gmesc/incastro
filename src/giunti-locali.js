import {round} from './misure.js'
import {firstCam,camProfile} from './eccentrici.js'
import {contact} from './giunti-pannelli.js'

export const localTypes=['m6','cam34','kv','msv','domino','glued']
export const maxFixings=32
export const woodOnly=k=>k==='domino'||k==='glued'
export const fixingTypes=localTypes.filter(k=>!woodOnly(k))
export const asRow=value=>Array.isArray(value)?value:fixingTypes.includes(value)?[{key:value,at:null}]:[]
const hasThrough=v=>asRow(v).some(o=>o.key==='msv')
export const noDomino='Nessun tassello previsto su questo giunto. Attiva prima i DOMINO in legno.'
export const hasLocal=file=>!!file?.fastenerOverrides&&Object.keys(file.fastenerOverrides).length>0
const structural=new Set(['side','divider','partition','top','bottom','shelf','base'])
// Anche divisori e ripiani dei vani sul retro sono pezzi di struttura.
structural.add('rearDivider').add('rearShelf')
const part=/^(?:U[1-9]\d{0,6}-)?[A-Z][A-Z0-9.\-]{0,30}$/
// Il rinvio è una decisione sul singolo contatto, mai un silenziamento
// globale. Se cambiano le quote del contatto va riconfermato.
function assemblyChoice(value){
  const {length,edgeT,faceT,note=''}=value
  if(typeof note!=='string'||note.length>160||/[\u0000-\u001f]/.test(note))throw Error('Nota di montaggio non valida. Usa una riga di massimo 160 caratteri.')
  if(![length,edgeT,faceT].every(n=>Number.isFinite(n)&&n>0&&n<=100000&&round(n)===n))
    throw Error('Quote del giunto manuale non valide.')
  return {mode:'assembly',length,edgeT,faceT,note:note.trim()}
}
// Quote manuali dei tasselli in legno, dall'inizio del contatto. Stanno sulla
// prima voce della serie oppure, senza ferramenta, in una scelta di soli tasselli.
export const woodOf=v=>Array.isArray(v)?v[0]?.wood:v?.mode==='wood'?v.wood:undefined
function woodQuotes(list){
  if(!Array.isArray(list)||!list.length||list.length>maxFixings||
      list.some((v,k)=>!Number.isFinite(v)||v<0||v>100000||round(v)!==v||k&&v<=list[k-1]))
    throw Error('Quote dei tasselli non valide.')
  return [...list]
}
// Le quote di un modulo, con i nomi dei suoi pezzi. Un pannello in comune
// fra due moduli non ha una quota manuale.
export function woodMarks(overrides,prefix=''){
  const marks={}
  for(const [ref,value] of Object.entries(overrides||{})){
    const wood=woodOf(value),pair=ref.split('|')
    if(wood&&pair.every(id=>id.startsWith(prefix)&&!id.includes('+')&&(prefix||!/^U\d+-/.test(id))))
      marks[pair.map(id=>id.slice(prefix.length)).join('|')]=wood
  }
  return marks
}
export const canDefer=q=>!!q.problem&&!q.kits.length&&!q.problem.orphan&&!q.problem.stale&&!hasThrough(q.custom)&&!hasThrough(q.opposite?.custom)

export function deferJoints(file,items,note=''){
  const next=structuredClone(file)
  if(!items.length)throw Error('Seleziona un giunto da verificare.')
  for(const item of items){
    if(!canDefer(item))
      throw Error('Controlla prima i fissaggi presenti e i collegamenti passanti.')
    ;(next.fastenerOverrides??={})[item.ref]=assemblyChoice({...item,length:item.c.length,note})
  }
  next.modules?.forEach((entry,i)=>{entry.joinId??=i+1})
  return next
}
export function readFasteners(data){
  const valid=s=>s.split('+').every(id=>part.test(id))
  if(!data||typeof data!=='object'||Array.isArray(data)||Object.keys(data).length>5000)
    throw Error('Elenco delle scelte per giunto non valido.')
  const result={}
  for(const [key,value] of Object.entries(data)){
    const pair=key.split('|')
    if(key.length>1024||pair.length!==2||pair[0]===pair[1]||!pair.every(valid)||!(localTypes.includes(value)||Array.isArray(value)||value?.mode==='assembly'||value?.mode==='wood'))
      throw Error('Riferimento o ferramenta per giunto non validi.')
    if(value?.mode==='assembly')result[key]=assemblyChoice(value)
    else if(value?.mode==='wood')result[key]={mode:'wood',wood:woodQuotes(value.wood),...(value.glued===true?{glued:true}:{})}
    else if(Array.isArray(value)){
      if(!value.length||value.length>maxFixings)throw Error('Numero di fissaggi per giunto non valido.')
      const layout=value[0]?.layout
      if(layout!==undefined&&!['near','replace'].includes(layout)&&!(typeof layout==='string'&&/^[DS]{2,32}$/.test(layout)&&layout.includes('D')&&layout.split('S').length===value.length+1))
        throw Error('Schema del giunto non valido.')
      const entries=value.map((o,i)=>{
        if(!fixingTypes.includes(o?.key)||!(o.at===null||Number.isFinite(o.at)&&o.at>=0&&o.at<=100000&&round(o.at)===o.at))
          throw Error('Tipo o quota del fissaggio non validi.')
        if(i&&o.eccentric!==undefined)throw Error('Indica una sola coppia per giunto.')
        return {key:o.key,at:o.at,...(!i&&layout?{layout}:{})}
      })
      if(value[0].wood!==undefined){
        // Uno schema che ridistribuisce i tasselli decide già le loro quote.
        const marks=woodQuotes(value[0].wood)
        // Un solo tassello individuato per quota: la fila originaria resta
        // esplicita, così il ricalcolo elimina esclusivamente quel centro.
        const exact=layout==='replace'&&entries.length===1&&marks.includes(entries[0].at)&&entries[0].key!=='msv'
        if(layout&&layout!=='near'&&!exact)throw Error('Quote dei tasselli non ammesse con una sequenza.')
        entries[0].wood=marks
      }
      if(value[0].eccentric!==undefined){
        if(!entries.some(o=>o.key==='cam34'))throw Error('La coppia richiede un eccentrico sul giunto.')
        const {housing,bolt}=camProfile(value[0])
        entries[0].eccentric={housing,bolt}
      }
      result[key]=entries
    }else result[key]=value
  }
  return result
}

// Il codice K è progressivo e cambia quando un MSV sostituisce due kit.
// I riferimenti locali seguono il modulo salvato, anche riordinando le
// casse. Un passante viene riconosciuto dai pezzi che lo compongono.
export function identifyUnits(modules,overrides){
  if(!overrides&&!modules.some(u=>u.joinId!=null))return
  const used=new Set()
  let high=0
  for(const u of modules)if(u.joinId!=null){
    if(!Number.isInteger(u.joinId)||u.joinId<=0||u.joinId>9999999||used.has(u.joinId))
      throw Error('Identificatore del modulo per i giunti non valido o duplicato.')
    used.add(u.joinId)
    high=Math.max(high,u.joinId)
  }
  for(const key of Object.keys(overrides||{}))for(const m of key.matchAll(/U(\d+)-/g))high=Math.max(high,+m[1])
  for(const u of modules)if(u.joinId==null){
    if(high>=9999999)throw Error('Identificatori dei moduli esauriti.')
    u.joinId=++high
  }
}
// Un modulo tolto o assorbito porta via le sue scelte per giunto.
export function dropUnitChoices(file,joinId){
  if(joinId==null||!file.fastenerOverrides)return
  const mark=new RegExp('(^|[|+])U'+joinId+'-')
  for(const key of Object.keys(file.fastenerOverrides))if(mark.test(key))delete file.fastenerOverrides[key]
  if(!Object.keys(file.fastenerOverrides).length)delete file.fastenerOverrides
}
export function assemblyRefs(units){
  const refs={}
  for(const u of units){
    const prefix='U'+(u.joinId??u.index+1)+'-'
    for(const o of u.model.parts)refs[u.id+'-'+o.id]=prefix+o.id
    for(const [local,id] of Object.entries(u.shared||{}))(refs[id]??=[]).push(prefix+local)
  }
  for(const id of Object.keys(refs))if(Array.isArray(refs[id]))refs[id]=refs[id].sort().join('+')
  return refs
}
export const contactRef=(m,a,b)=>(m.fastenerRefs?.[a]||a)+'|'+(m.fastenerRefs?.[b]||b)
export const structuralPair=({a,b})=>structural.has(a.role)&&structural.has(b.role)
// I serraggi su una schiena unita a DOMINO si inseriscono solo su richiesta.
export const editablePair=({a,b})=>structuralPair({a,b})||a.role==='back'&&structural.has(b.role)||b.role==='back'&&structural.has(a.role)

// Conta i tasselli effettivamente generati, anche dopo la fusione dei passanti.
// La sola presenza del contatto non garantisce che ci siano mortase.
export function dominoContacts(model){
  const result=new Map()
  for(const {joint} of model.tenons||[]){
    const j=model.joints[joint]
    if(!j)continue
    const ref=contactRef(model,j.edge,j.face)
    if(!result.has(ref))result.set(ref,{joint,count:0,label:j.profile.label})
    result.get(ref).count++
  }
  return result
}

export function jointChoices(file,model,focus){
  const wood=dominoContacts(model)
  const parts=new Map(model.parts.map(o=>[o.id,o]))
  const plan=model.connectors
  const onlyWood=new Set(plan?.dominoOnly)
  const byContact=new Map()
  for(const kit of plan?.groups||[]){
    const [edge,face,other]=kit.members
    for(const id of [edge,other])if(id){
      const key=id+'|'+face
      if(!byContact.has(key))byContact.set(key,[])
      byContact.get(key).push(kit)
    }
  }
  const choices=[]
  for(const [edge,face] of model.interfaces||[]){
    const a=parts.get(edge),b=parts.get(face)
    if(!a||!b||a.bevel||b.bevel||!editablePair({a,b}))continue
    const c=contact(a,b)
    if(!c)continue
    const ref=contactRef(model,edge,face),kits=byContact.get(edge+'|'+face)||[]
    const kit=kits.find(k=>k.id===focus)||kits[0]
    const hole=kit?.holes.find(h=>h.part===edge&&h.axis===c.axis)
    const point=hole?[...hole.point]:[...c.anchor]
    if(!hole){
      point[c.cross]=round(a.xyz[c.cross]+a.t/2)
      point[c.run]=round(point[c.run]+c.length/2*(c.run===2?-1:1))
    }
    const pin=[...point]
    // Si distinguono i due lati dello stesso piano anche dal fronte.
    pin[c.axis]-=c.sign*Math.min(42,a.size[c.axis]/3)
    const custom=file.fastenerOverrides?.[ref]
    const problem=plan?.missing.find(t=>t.ref===ref)
    const back=a.role==='back'?a:b.role==='back'?b:null
    const domino=wood.get(ref)
    const reversed=a.turned&&c.run!==1
    const direction=(c.run===2?-1:1)*(reversed?-1:1)
    const start=[...point]
    start[c.run]=c.anchor[c.run]-(reversed?direction*c.length:0)
    const offset=p=>round((p[c.run]-start[c.run])*direction)
    const positions=kits.map(k=>({key:k.key,at:offset(k.holes.find(h=>h.part===edge&&h.axis===c.axis).point),id:k.id}))
    choices.push({edge,face,edgeT:a.t,faceT:b.t,ref,c,point,pin,kit,kits,positions,start,direction,custom,inherited:plan?.inherited?.[ref],rule:plan?.clamping?.refs[ref],skipped:plan?.patternSkipped?.[ref],problem,back,domino,dominoOnly:onlyWood.has(domino?.joint),glued:!!plan?.glued?.includes(domino?.joint)})
  }
  const lookup=new Map(choices.map(o=>[o.ref,o]))
  for(const q of choices)q.opposite=lookup.get(plan?.opposites?.[q.ref])
  for(const q of choices)if(hasThrough(q.custom)&&hasThrough(q.opposite?.custom))q.problem??=q.opposite.problem
  return choices
}
// La coppia appartiene al contatto come lo schema. La posizione dei
// fissaggi e la numerazione dei kit possono cambiare indipendentemente.
function keepPair(row,previous){
  const pair=previous?.[0]?.eccentric
  if(pair&&!row[0]?.eccentric&&row.some(o=>o.key==='cam34'))row[0].eccentric={...pair}
}
export function chooseJointCam(file,item,{housing,bolt},fresh=[{key:'cam34',at:null}]){
  const current=asRow(item.custom||item.inherited)
  const row=structuredClone(current.some(o=>o.key==='cam34')?current:fresh)
  row[0].eccentric={housing,bolt}
  return chooseFastener(file,item,row)
}
export function chooseFastener(file,item,kind){
  const next=structuredClone(file)
  const map={...next.fastenerOverrides}
  const detailed=Array.isArray(kind)
  if(detailed){
    kind=readFasteners({[item.ref]:kind})[item.ref]
    keepPair(kind,map[item.ref])
  }
  const placed=kind?.mode==='wood'
  if(placed)kind=readFasteners({[item.ref]:kind})[item.ref]
  if(!detailed&&!placed&&!localTypes.includes(kind)&&kind!=='auto')throw Error('Scegli una ferramenta valida.')
  if((woodOnly(kind)||placed)&&!item.inherited&&!item.domino&&!item.custom?.[0]?.layout&&!item.opposite?.custom?.[0]?.layout)throw Error(noDomino)
  if(hasThrough(kind)&&!item.opposite)throw Error('Per MSV servono due elementi allineati sui lati opposti dello stesso pannello.')
  const mate=item.opposite
  if(mate&&(hasThrough(item.custom)||hasThrough(kind))){
    const rest=asRow(mate.custom).filter(o=>o.key!=='msv').map(({key,at})=>({key,at}))
    if(mate.custom?.[0]?.layout&&rest.length&&!hasThrough(mate.custom))
      throw Error('Rimuovi prima lo schema sul lato opposto per inserire un MSV.')
    const shift=(item.start[item.c.run]-mate.start[item.c.run])*item.direction
    for(const entry of asRow(kind))if(entry.key==='msv'){
      const at=entry.at===null?null:round(entry.at+shift)
      if(at!==null&&at<0)throw Error('Quota fuori dal tratto comune del passante.')
      rest.push({key:'msv',at})
    }
    keepPair(rest,map[mate.ref])
    if(rest.length)map[mate.ref]=rest
    else if(hasThrough(mate.custom))delete map[mate.ref]
  }
  if(!kind[0]?.eccentric&&asRow(kind).some(o=>o.key==='cam34'))firstCam(next)
  if(kind==='auto')delete map[item.ref]
  else map[item.ref]=kind
  if(kind==='msv')map[item.opposite.ref]=kind
  if(Object.keys(map).length){
    next.fastenerOverrides=map
    // Prima della prima scelta i riferimenti virtuali coincidono con
    // l'ordine iniziale. Fissali prima di ricalcolare la composizione.
    next.modules?.forEach((entry,i)=>{entry.joinId??=i+1})
  }else delete next.fastenerOverrides
  return next
}

// Sostituire e aggiungere sono due gesti distinti, scritti con le serie che
// readFasteners legge da sempre: nessun campo nuovo nei file.
// wood · i tasselli che il giunto ha senza connettori: è la fila da cui si toglie.
export const swapLayout=(n,wood)=>n===2&&wood>2?'S'+'D'.repeat(wood-2)+'S':'replace'
// n connettori al posto di n tasselli: numero di posizioni e passo restano.
// Uno cade al centro, due agli estremi come nella regola di serraggio.
export function swapRow(q,key,n=1,wood=q.domino?.count||0){
  if(!wood||!fixingTypes.includes(key))return null
  const layout=swapLayout(n,wood)
  return Array.from({length:n},(_,i)=>({key,at:null,...(!i?{layout}:{})}))
}
// Un solo connettore senza quota né schema si salva come sempre: con il nome del tipo.
const plain=row=>row.length===1&&row[0].at===null&&Object.keys(row[0]).length===2?row[0].key:row
// Accanto ai tasselli, che restano tutti.
export const addRow=(key,n=1)=>plain(Array.from({length:n},()=>({key,at:null})))
// Cambia solo il tipo: numero, quote, schema e tasselli spostati a mano restano.
// La coppia dell'eccentrico vale solo finché sul giunto c'è un eccentrico.
export function retype(q,key){
  const row=asRow(q.custom||q.inherited)
  const list=row.length?row:q.positions.map(()=>({at:null}))
  return plain(list.map(({eccentric,...o})=>({...o,key,...(eccentric&&key==='cam34'?{eccentric}:{})})))
}
// Che cosa c'è su un giunto: tasselli in legno e connettori per tipo.
const kitWords={m6:['M6','M6'],cam34:['eccentrico','eccentrici'],kv:['KV','KV'],msv:['MSV','MSV'],
  kv32:['KV-LR32','KV-LR32'],msv32:['MSV-LR32','MSV-LR32'],ev:['SV D14','SV D14'],fv:['SV D14','SV D14']}
export function tally(wood,keys){
  const kits=[]
  for(const key of keys){
    const same=kits.find(o=>o.key===key)
    if(same)same.n++
    else kits.push({key,n:1})
  }
  return {wood,kits}
}
// short · «3 tasselli + 2 KV» per il prima/dopo di una riga; per esteso nelle righe di stato.
export function countText({wood,kits},short=false){
  const pegs=(wood?wood+(wood===1?' tassello':' tasselli'):'nessun tassello')+(short?'':' in legno')
  return [pegs,...kits.map(({key,n})=>n+' '+(kitWords[key]||[key,key])[n===1?0:1])].join(' + ')
}
// Lo stato di un giunto dice anche quando di connettori non ce n'è.
export function jointCount(q){
  const count=tally(q.domino?.count||0,q.kits.map(k=>k.key))
  return {...count,text:countText(count)+(count.kits.length?'':' · nessun connettore')}
}
// Una scelta su più giunti in un file solo: chi conferma scrive un solo
// passaggio in cronologia. `rowOf(q)` dà la scelta per quel giunto e può
// rifiutarla con un errore: il giunto resta com'è e finisce in `skipped`.
// A ogni giro il giunto e il suo opposto rileggono la scelta dal file in
// costruzione: un MSV tolto da un lato non riscrive l'altro con dati vecchi.
export function applyToJoints(file,items,rowOf){
  let next=file
  const done=[],skipped=[]
  for(const q of items){
    const now=ref=>next.fastenerOverrides?.[ref]
    const item={...q,custom:now(q.ref),opposite:q.opposite&&{...q.opposite,custom:now(q.opposite.ref)}}
    try{
      next=chooseFastener(next,item,rowOf(item))
      done.push(q.ref)
    }catch(e){skipped.push({ref:q.ref,reason:e.message})}
  }
  return {file:next,done,skipped}
}
