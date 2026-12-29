import {openerNeeds,openerOrders,openerFit,openerKey,openers} from './aperture.js'
import {localThickness} from './struttura.js'
import {packSize,tableNeeds,tableKinds,tableKey,tableItems} from './famiglie.js'
import {family} from './fissaggi.js'
import {productRef,checkFit,isApplianceDoor} from './incasso.js'
import {design,stockOf} from './mobile.js'
import {ensureHinge,concealedDefaults,frontThickness,hingeDefaults} from './ferramenta.js'
import {specDefaults,checkNote,wallType} from './compatibilita.js'
import {setHanging} from './sospensioni.js'
import {fmt,round,massOf} from './misure.js'
import {fitsCleat,setFinish,targetsFor} from './finiture.js'
import {cash,clean,fold} from './shop-dati.js'
import {plan} from './tagli.js'
import {applyProfile} from './profilo-articolo.js'

const range=s=>{
  if(typeof s==='number')return [s,s]
  const a=(String(s||'').replaceAll(',','.').match(/\d+(?:\.\d+)?/g)||[]).map(Number)
  if(!a.length)return []
  return a.length===1&&/max/i.test(s)?[0,a[0]]:[a[0],a[1]??a[0]]
}
const between=(n,[min,max])=>min!=null&&n>=min&&n<=max
const mountOf=r=>{
  const t=fold(r.raw.estensione_o_apertura?.tipo_battuta)
  return /interna|a filo/.test(t)?'inset':/sormonto|intera/.test(t)?'overlay':''
}
const matched=(targets,yes,no)=>({ok:!!targets.length,targets,reason:targets.length?yes:no})
const matchBay=(i)=>'vano'+(i+1)
export const bayNumber=target=>/^vano[1-9]\d?$/.test(target)?+target.slice(4)-1:0
export const boardParts=(m,target)=>!target||target==='mobile'?m.parts:m.parts.filter(o=>o.id===target)
export const targetName=(m,target)=>target==='mobile'?'Mobile intero':/^vano/.test(target)?'Vano '+target.slice(4):
  (m.parts.find(o=>o.id===target)?.name||'Pezzo assente')+' · '+target
const solidBoard=a=>['noce','rovere'].includes(a.mat)&&!a.layers&&
  (a.raw?.legno_massello===true||/\b(massello|massiccio|solid wood)\b/i.test(a.name))&&
  !/impiallacc|multistrat|compensat|truciol|nobilitat|laminat|mdf/i.test(a.name)
export function fitsBoard(a,o,s,grain=a.grain){
  if(!fitsCleat(o,a.mat)||o.solid&&(!solidBoard(a)||!grain))return false
  const kerf=stockOf(s).kerf
  const fits=(size,total)=>{
    const left=round(total-2*s.stock.trim-size)
    return left===0||left>=kerf
  }
  return fits(o.a,a.w)&&fits(o.b,a.h)||!grain&&fits(o.b,a.w)&&fits(o.a,a.h)
}
function fitsUnit(a,p,m){
  const b=p.builtin,n=m.niche
  if(!b||!n||b.kind!==a.raw.categoria_incastro)return false
  let r
  try{r=productRef(a)}catch{return false}
  if(r.minBase>p.w||r.base&&r.base!==p.w)return false
  if(b.kind==='sink'||b.kind==='hob')return !!(r.minBase||r.w)&&(!r.w||r.w<=p.w)&&(!r.cutW||r.cutW<=n.w)
  if(!r.w||!r.h||!r.d||r.d>n.d)return false
  if(checkFit({...b,w:r.w,h:r.h,d:r.d,ref:r},n).length)return false
  if(isApplianceDoor(b))return r.w<=n.w&&r.h<=n.h
  if(b.kind==='hood')return r.w<=p.w&&r.h<=n.h&&(!r.cutW||r.cutW===b.cutW)&&(!r.cutD||r.cutD===b.cutD)
  return b.kind==='oven'&&r.w<=p.w&&r.h<=p.h-p.base
}
// La composizione ha un proprio sistema di riferimenti. Con uno scasso
// esistente il filtro confronta le quote dichiarate con quel foro, senza
// ridisegnarlo e senza cambiare gli articoli già presenti nel progetto.
export function kitchenMatch(a,kitchen){
  if(a.kind==='opener'&&kitchen)return kitchen.units.filter(u=>assess(a,u.q,u.model).ok).map(u=>u.id)
  if(!kitchen||!['appliance','hood','tap','sink'].includes(a.kind))return []
  let r
  try{r=productRef(a)}catch{return []}
  const found=[],assigned=new Set(),kind=a.raw.categoria_incastro
  for(const d of kitchen.model.devices||[]){
    if(!d.part||d.kind!==kind)continue
    if(d.baseId)assigned.add(d.baseId)
    const top=kitchen.worktops?.find(o=>o.id===d.part),cut=top?.cutouts?.find(c=>c.id===d.id)
    if(!cut||cut.issue||r.minT>top.t||r.maxT<top.t)continue
    if(kind==='tap'){
      if(r.diameter===cut.w)found.push(d.id)
      continue
    }
    const unit=kitchen.units.find(u=>u.id===d.baseId)
    if(!unit||!fitsUnit(a,unit.q,unit.model))continue
    if(!r.cutW||!r.cutD||r.cutW!==cut.w||r.cutD!==cut.d||r.radius!=null&&r.radius!==cut.r)continue
    // Per il filtro rapido mantieni l'inviluppo già verificato. Un nuovo
    // ingombro si può comunque provare nell'editor del piano.
    if(r.w<=d.size[0]&&r.h<=d.size[1]&&r.d<=d.size[2])found.push(d.id)
  }
  for(const u of kitchen.units){
    if(!assigned.has(u.id)&&fitsUnit(a,u.q,u.model))found.push(u.id)
  }
  return found
}
// Per i profili disegnati nello Shop valgono le quote correnti della
// scheda, anche quando il JSON di provenienza aveva altre dimensioni.
function profileMatch(a,p,m,bays){
  if(a.raw.profilo_da_verificare)return matched([],'','Controlla le quote nell’Editor ferramenta prima di confermare la compatibilità.')
  const profile=a.raw.profilo_incastro,wall=wallType(a.kind),door=a.kind==='hinge'
  if(p.family||p.builtin||!wall&&p.sliding)return matched([],'','Verifica il progetto e il tipo di frontale.')
  const candidates=wall?m.mount?.mode==='rail'?[0]:[]:bays.filter(i=>door?p.bays[i].doors:p.bays[i].drawers)
  let reason=wall?'Richiede un pensile con sospensione a binario.':door?'Inserisci un’anta nel vano.':'Inserisci i cassetti nel vano.'
  const targets=[]
  for(const i of candidates){
    const pose=p.bays[i]?.fronts?.[door?'door':'drawer']||'overlay'
    if(!wall&&profile.spec.mount&&profile.spec.mount!==pose){reason='La posa del frontale è diversa da quella prevista dall’articolo.';continue}
    try{
      const q=structuredClone(p)
      applyProfile(q,i,profile)
      const trial=design(q)
      const limit=trial.compatibility.find(c=>c.type===a.kind&&(wall||c.bay===i)&&c.state==='warn')
      const issue=trial.hardwareIssues[0]||trial.recessIssues?.[0]||(limit&&checkNote(limit))
      if(issue){reason=issue;continue}
      targets.push(wall?'mobile':matchBay(i))
    }catch(e){reason=e.message}
  }
  return matched(targets,'Il profilo rispetta gli ingombri e i limiti indicati. Controlla le quote mancanti e la portata sulla scheda.',reason)
}
export function assess(a,p,m,target=''){
  const d=a.raw.dimensioni||{},w=a.raw.lavorazioni_montaggio||{}
  const mobile=ok=>ok?['mobile']:[]
  const product=a.kind==='opener'&&openers[openerKey(a.id)]
  if(product){
    const doors=m.parts.filter(o=>o.role==='door'&&!o.drive&&!o.slide&&!o.bevel)
    const valid=doors.filter(o=>!openerFit(product,o,p))
    return matched(valid.map(o=>o.id),product.fit+'. Prova l’appoggio e verifica la dima.',
      doors.length?openerFit(product,doors[0],p):'Aggiungi un’anta a battente per provare l’apertura.')
  }
  if(Object.hasOwn(tableKinds,a.kind)){
    const valid=p.family==='table'&&(a.kind!=='plankJoin'||p.table.top==='solid')
    const key=tableKey(a.id)
    return matched(mobile(valid),key?tableItems[key][2]:'Verifica fissaggi, appoggi e prestazioni sulla scheda del produttore.',
      a.kind==='plankJoin'?'Occorre un tavolo con piano in massello.':'Scegli Tavoli dal menu Progetto.')
  }
  if(a.kind==='board'){
    const pieces=boardParts(m,target)
    const fits=pieces.filter(o=>fitsBoard(a,o,p)),exact=fits.filter(o=>o.t===a.t)
    const reason=!fits.length?'Formato utile insufficiente o materiale non previsto per il pezzo.':
      'Formato sufficiente. Lo spessore di '+fmt(a.t)+' mm richiede una modifica al progetto.'
    return {...matched(exact.map(o=>o.id),exact.length+(exact.length===1?' pannello compatibile':' pannelli compatibili')+' per formato, vena e spessore.',reason),possible:fits.map(o=>o.id)}
  }
  const part=m.parts.find(o=>o.id===target)
  const bays=p.bays.flatMap((b,i)=>part?.bay!=null&&part.bay!==i?[]:[i])
  if(a.raw.profilo_incastro)return profileMatch(a,p,m,bays)
  if(a.kind==='hinge'){
    const limits=range(d.spessore_anta_compatibile_mm),mount=mountOf(a),t=frontThickness(p)
    const fits=bays.filter(i=>{
      const b=p.bays[i]
      return b.doors&&mount===(b.fronts?.door||'overlay')&&between(t,limits)&&d.profondita_scodellino_mm<t
    }).map(matchBay)
    return matched(fits,'Posa e spessore anta compatibili. Verifica la basetta e il carico.','Occorre un’anta con posa e spessore compatibili con la scheda.')
  }
  if(a.kind==='guide'){
    const fits=bays.filter(i=>{
      const r=p.bays[i].drawers,boxes=m.drawers.filter(o=>o.bay===i)
      if(!r?.concealed||!between(r.sideT,range(d.spessore_fianco_cassetto_mm)))return false
      const limit=a.raw.specifiche_tecniche?.carico_ottimale_lavoro_kg
      return boxes.length&&boxes.every(b=>{
        const depth=round(m.innerD+b.frontZ),end=round(b.length+r.setback)
        const kg=(r.extraKg||0)+m.parts.filter(o=>o.drawer===b.code).reduce((sum,o)=>sum+massOf(o,p.load),0)
        return depth>=d.profondita_interna_mobile_min_mm&&b.length===d.lunghezza_nominale_NL_mm&&end>=b.boxD&&end<=depth&&
          (!limit||kg<=limit)&&(!/NL\s*-\s*10/i.test(w.formula_lunghezza_cassetto_mm)||b.boxD===b.length-10)
      })
    }).map(matchBay)
    return matched(fits,'Guida a scomparsa, lunghezza, sponde e profondità coerenti. Controlla ganci e scassi.','Controlla guida, profondità utile, lunghezza cassetto, sponde e carico previsto.')
  }
  if(a.kind==='peg'){
    const count=m.tenons.filter(o=>o.d===d.spessore_mm&&o.length===d.lunghezza_mm).length
    return matched(mobile(count),count+' tasselli nelle misure del progetto.','Nessun tassello previsto in questa misura.')
  }
  if(a.kind==='pin'){
    const n=m.parts.filter(o=>o.role==='shelf').length
    return matched(mobile(!p.fixed&&n>0&&d.lunghezza_perno_inserimento_mm<p.t),'Sono presenti ripiani mobili. Posizione dei fori da definire.','Servono ripiani mobili e fianchi di spessore sufficiente.')
  }
  if(a.kind==='hanger'||a.kind==='rail'){
    const wall=m.mount?.mode==='rail'
    if(!wall)return matched([],'','Richiede un pensile con sospensione a binario.')
    if(a.kind==='rail'){
      const ok=a.maker!=='IKEA'&&d.lunghezza_mm>=m.mount.span&&d.larghezza_altezza_mm>0&&d.profondita_mm<=m.mount.recess
      return matched(mobile(ok),'Lunghezza e ingombro disponibili. Verifica accoppiamento e fissaggi.','Controlla lunghezza, ingombro e sistema di aggancio. Servono quote complete.')
    }
    const free=m.mount.recess
    const ok=(d.ritorno_schienale_min_mm>0||d.ritorno_schienale_max_mm>0||d.ritorno_schienale_richiesto_mm>0)&&
      free>=(d.ritorno_schienale_min_mm||0)&&(!d.ritorno_schienale_max_mm||free+p.back<=d.ritorno_schienale_max_mm)&&
      (!d.ritorno_schienale_richiesto_mm||d.ritorno_schienale_richiesto_mm===free)&&(!w.foro_fianco_profondita_mm||p.t>w.foro_fianco_profondita_mm)
    return matched(mobile(ok),'Arretramento della schiena coerente. Verifica binario, carico e fori.','Arretramento o schema di montaggio da verificare sul prodotto.')
  }
  if(a.kind==='flap')return matched([],'',between(p.h-p.base,range(d.altezza_mobile_compatibile_mm))&&m.innerD>=d.profondita_interna_mobile_min_mm?'Ingombro compatibile. Verifica fattore di carico e attacchi per ribalta.':'La ribalta richiede una verifica di ingombro e carico.')
  if(['appliance','hood','tap','sink'].includes(a.kind)){
    const ok=fitsUnit(a,p,m)
    return matched(mobile(ok),'Tipo di modulo e limiti dichiarati coerenti. Conferma la dima nella composizione.','Usa in cucina per scegliere un modulo o il piano e verificare l’incasso.')
  }
  if(a.kind==='connector'&&family(a)!=='misc'){
    const spec=a.raw.specifiche_tecniche||{}
    if(w.profondita_min_mm){
      const pieces=m.parts.filter(o=>o.t>w.profondita_min_mm&&(!target||target==='mobile'||o.id===target))
      return matched(pieces.map(o=>o.id),'Spessore superiore alla profondità minima su '+pieces.length+' pezzi. Verifica il residuo e la dima.','La profondità minima raggiunge il lato opposto.')
    }
    if(spec.spessore_min_mm)return matched(mobile(p.t>=spec.spessore_min_mm&&(!spec.spessore_max_mm||p.t<=spec.spessore_max_mm)),
      'Spessore del corpo nel campo dichiarato. Verifica lavorazioni e accoppiamento.','Spessore fuori campo.')
    return matched([],'','Confronta quote, famiglia e parti abbinate prima della posa.')
  }
  if(['woodScrew','machineScrew'].includes(a.kind))return matched([],'','Scegli lunghezza e presa in base al pacco reale e alla controparte.')
  if(a.kind==='connector'){
    const ok=between(p.t,range(d.spessore_pannello_compatibile_mm))
    return matched([],'',ok?'Spessore compatibile. Il modello non prevede queste lavorazioni.':'Lo spessore o lo schema di lavorazione non corrisponde.')
  }
  return matched([],'','Dati insufficienti per verificare le dimensioni.')
}

const snapshot=a=>({id:a.id,name:clean(a.name,90),maker:clean(a.maker),code:clean(a.code),sku:clean(a.raw.numero_catalogo,100),seller:clean(a.seller,100),price:a.cost})
function tag(a){
  const name=clean(a.name,90).replace(/^(SWISS KRONO|Exclusivholz|Oecoplan|COMMODO)\s+/i,'').replace(/^Pannello\s+/i,'')
  const sku=clean(a.raw.numero_catalogo||a.code,22)
  return (name.length>35?name.slice(0,32).trim()+'…':name)+' · '+sku
}
export function boardFinish(a,options={}){
  return {mat:a.mat,grain:options.grain??a.grain,tint:options.tint??a.tint,layers:a.layers,
    offer:{...snapshot(a),name:tag(a),w:a.w,h:a.h,t:a.t,price:a.total,rho:a.rho,...(solidBoard(a)?{solid:true}:{})}}
}
function thickness(q,o,t){
  if(o.role==='tabletop'){q.table.topT=t;return 'piano del tavolo'}
  if(o.role==='back'){q.back=t;return 'schiena'}
  if(o.role==='divider'||o.role==='shelf'){localThickness(q,o.id,t);return o.id+' · '+o.name}
  if(o.role==='door'){q.frontT=t;return q.drawerFrontT?'ante di tutti i vani':'ante e frontali che ne seguono lo spessore'}
  if(o.role==='drawerFace'){q.drawerFrontT=t;return 'frontali dei cassetti di tutti i vani'}
  if(o.drawer){
    const [key,label]=({drawerBottom:['floorT','fondi'],drawerSide:['sideT','sponde e pezzi collegati'],
      drawerInner:['innerT','controfrontali'],drawerBack:['rearT','retro']})[o.role]
    q.bays[o.bay].drawers[key]=t
    return label+' dei cassetti nel vano '+(o.bay+1)
  }
  if(o.role==='cleat'){q.hanging.thickness=t;return 'entrambi i listelli'}
  q.t=t
  return 'struttura e pezzi che ne seguono lo spessore'
}

// La proposta non modifica il progetto. Dopo la variazione dello spessore
// ricalcola le luci, tutte le lavorazioni e i formati prima di confermare.
export function proposeBoard(p,m,a,id,scope='one',options={}){
  const o=m.parts.find(r=>r.id===id)
  if(!o)throw Error('Seleziona un pannello esistente.')
  const targets=scope==='compatible'?m.parts.filter(r=>r.t===a.t&&fitsBoard(a,r,p,options.grain??a.grain)):targetsFor(m,o,scope)
  if(!targets.length)throw Error('Nessun pannello già compatibile con questo formato e spessore.')
  if(targets.some(o=>o.solid)&&(!solidBoard(a)||!(options.grain??a.grain)))throw Error('Per le tavole del piano scegli un articolo in massello con vena.')
  const ids=targets.map(o=>o.id),value=boardFinish(a,options)
  if(!targets.every(o=>fitsCleat(o,a.mat)))throw Error('Per i listelli della sospensione seleziona legno o multistrato.')
  const q=setFinish(p,ids,value)
  const changes=new Set()
  for(const part of targets)if(part.t!==a.t)changes.add(thickness(q,part,a.t))
  const next=design(q),layout=plan(next.parts,stockOf(q))
  const wrong=next.parts.find(o=>o.stockIssue)
  if(wrong)throw Error(wrong.stockIssue+' Rimuovi prima il vincolo sul relativo articolo.')
  const missing=layout.unplaced.filter(i=>ids.includes(i))
  if(missing.length)throw Error('Non entrano nel foglio con rifilo e vena selezionati · '+missing.join(', ')+'.')
  const warnings=[...next.issues,...next.hardwareIssues,...next.hardwareWarnings]
  if(layout.unplaced.length)warnings.push('Altri pezzi fuori formato · '+layout.unplaced.join(', ')+'.')
  const sheets=layout.sheets.filter(s=>s.offer?.id===a.id)
  if(sheets.some(o=>o.offer.price==null))warnings.push('Prezzo non disponibile. L’assistente userà la stima di laboratorio per questi fogli.')
  const cost=sheets.every(o=>o.offer.price!=null)?cash(sheets.reduce((s,o)=>s+o.offer.price,0)):null
  return {q,ids,changes:[...changes],warnings,count:sheets.length,cost}
}

// Anche senza catalogo riconosciamo il tipo di posa e le quote nominali.
export function mountingType(a){
  const p=a.raw?.profilo_incastro
  if(p?.type==='hinge')return p.spec.mount
  if(p?.type==='guide')return p.hidden?'concealed':'lateral'
  if(a.kind==='hinge'&&a.raw)return mountOf(a)
  if(a.kind!=='guide')return ''
  const name=fold(a.name)
  if(/movento|tandem\b|scomparsa|sottofondo/.test(name)||a.raw?.lavorazioni_montaggio?.lavorazioni_schienale_cassetto)return 'concealed'
  return /lateral[ei]/.test(name)?'lateral':''
}
// Confronto locale. Una misura mancante non diventa un dato dello Shop.
// Stessi riferimenti di hardwareDraft, anche senza un’anta nel vano attivo.
export function shopCup(a,p,bay){
  if(a.kind!=='hinge'||a.missing)return null
  const w=a.raw.lavorazioni_montaggio||{},d=a.raw.dimensioni||{},profile=a.raw.profilo_incastro
  const source=profile?.type==='hinge'?profile.values:null
  const get=(key,fallback)=>source?Number(String(source['h.'+key]??'').replace(',','.')):fallback
  const example=hingeDefaults(),limits=range(w.distanza_bordo_tazza_K_mm)
  const keep=(n,min=0)=>Number.isFinite(n)&&n>min&&n<=20000
  const size=get('cup',w.foro_tazza_diametro_mm||d.diametro_scodellino_mm)
  const deep=get('cupDepth',w.foro_tazza_profondita_mm||d.profondita_scodellino_mm)
  const k=limits.length===2&&limits.every(n=>keep(n,-1))&&limits[0]<=limits[1]?limits:[]
  const current=p.bays?.[bay]?.hinge?.rim
  const rim=get('rim',k.length?Math.min(k[1],Math.max(k[0],current??example.rim)):current)
  const missing=[]
  if(!keep(size))missing.push('diametro')
  if(!keep(deep))missing.push('profondità')
  if(!keep(rim,-1))missing.push('bordo')
  return {d:keep(size)?size:example.cup,depth:keep(deep)?deep:example.cupDepth,
    rim:keep(rim,-1)?rim:example.rim,t:p.frontT||p.t,limits:k,missing,
    edge:source?'profilo dello Shop':k.length?'intervallo di origine':current!=null?'vano '+(bay+1):'esempio',
    unchecked:!!a.raw.profilo_da_verificare}
}
export function mountingSize(a){
  const p=a.raw?.profilo_incastro
  if(p){
    const keys={guide:['r.length'],hinge:['h.cup','h.cupDepth'],hanger:['a.plateD'],rail:['a.railHeight']}[p.type]
    if(keys&&p.type!=='rail'){
      const dims=keys.map(k=>Number(p.values[k].replace(',','.')))
      return dims.every(n=>n>0)?dims:null
    }
  }
  const d=a.raw?.dimensioni||{},w=a.raw?.lavorazioni_montaggio||{}
  const values={
    peg:[d.spessore_mm,d.lunghezza_mm],
    hinge:[w.foro_tazza_diametro_mm||d.diametro_scodellino_mm,w.foro_tazza_profondita_mm||d.profondita_scodellino_mm],
    guide:[d.lunghezza_nominale_NL_mm],rail:[d.lunghezza_mm],hanger:[w.foro_fianco_diametro_mm]
  }[a.kind]
  return values?.length&&values.every(n=>Number.isFinite(n)&&n>=.001&&n<=20000)?values:null
}
export function associate(p,a,qty,target='mobile'){
  if(!Number.isInteger(qty)||qty<1||qty>100000)throw Error('Indica un numero intero di unità di vendita.')
  const q=structuredClone(p),inserts=q.fittings?.find(f=>f.id===a.id&&f.target===target)?.inserts
  q.fittings=(q.fittings||[]).filter(f=>!(f.id===a.id&&f.target===target))
  const size=mountingSize(a),mount=mountingType(a)
  q.fittings.push({...snapshot(a),kind:a.kind,unit:clean(a.unit,110),qty,target,...(inserts?{inserts}:{}),...(size?{size}:{}),...(mount?{mount}:{})})
  return q
}
export function unlink(p,a,target){
  if(a.kind==='board')return setFinish(p,[target],null)
  const q=structuredClone(p)
  q.fittings=(q.fittings||[]).filter(f=>f.id!==a.id||f.target!==target)
  if(!q.fittings.length)delete q.fittings
  return q
}
export function deviceUsage({q,id=''}){
  const b=q.builtin,ref=b?.ref
  const kind=['hood','sink','tap'].includes(b?.kind)?b.kind:'appliance'
  return ref?[{ref,kind,target:id||'incasso',label:'Incasso '+id}]:[]
}
export function kitchenUsage(ctx){
  if(!ctx)return []
  const items=[]
  for(const u of ctx.units){
    const b=u.q.builtin
    if(!b?.ref)continue
    // Una base e la rispettiva dima indicano lo stesso prodotto acquistato.
    if(ctx.model.devices.some(a=>a.part&&a.baseId===u.id&&a.kind===b.kind))continue
    items.push(...deviceUsage(u))
  }
  for(const a of ctx.model.devices)if(a.part&&a.ref)items.push({ref:a.ref,kind:['tap','sink'].includes(a.kind)?a.kind:'appliance',target:a.id,label:a.id})
  return items
}
export function usage(p,m,library=[],kitchen=null){
  const refs=new Map()
  const add=(id,row)=>{if(!refs.has(id))refs.set(id,[]);refs.get(id).push(row)}
  for(const o of m.parts)add(o.offer?.id||'base:'+(o.mat||p.mat)+(o.tint||'')+(o.layers?'/'+o.layers:''),{target:o.id,label:o.id,qty:1,offer:o.offer,mat:o.mat||p.mat,tint:o.tint||'',layers:o.layers,grain:o.grain})
  for(const a of openerNeeds(p,m))if(!a.extra)add(a.id,{target:a.target,label:a.target,qty:1,offer:a,requirement:true})
  for(const a of tableNeeds(p))add(a.id,{target:'mobile',label:'Tavolo',qty:a.qty,offer:a,profile:true,requirement:true})
  for(const a of p.fittings||[])add(a.id,{target:a.target,label:targetName(m,a.target),qty:a.qty,offer:a})
  for(const u of kitchen?.units||[]){
    // Riferimenti della composizione, separati dalle destinazioni locali.
    // Le azioni di una scheda non devono scollegare il pezzo omonimo.
    const placed=(id,local,values)=>add(id,{...values,target:u.id+'-'+local,unitId:u.id,
      label:'Cucina · '+u.id+' · '+targetName(u.model,local)})
    for(const o of u.model.parts)if(o.offer)placed(o.offer.id,o.id,{qty:1,offer:o.offer,mat:o.mat||u.q.mat,tint:o.tint})
    for(const a of openerNeeds(u.q,u.model))if(!a.extra)placed(a.id,a.target,{qty:1,offer:a,requirement:true})
    for(const a of u.q.fittings||[])placed(a.id,a.target,{qty:a.qty,offer:a})
  }
  for(const {ref,kind,target,label} of [...deviceUsage({q:p}),...kitchenUsage(kitchen)]){
    add(ref.id,{offer:{...ref,kind,unit:'1 pezzo'},label:(target==='incasso'?'':'Cucina · ')+label,target,qty:1,device:true,profile:true})
  }
  // Un progetto precedente allo Shop può già avere una scheda nell'editor.
  // Su più offerte con lo stesso MPN cerchiamo il nome esatto o lasciamo
  // l'abbinamento all'utente, senza aggiungere un acquisto automatico.
  function identify(kind,spec,target){
    if(!spec?.code||!spec.maker||!library.length)return
    const candidates=library.filter(a=>a.kind===kind&&fold(clean(a.code,70))===fold(spec.code)&&fold(clean(a.maker,70))===fold(spec.maker))
    const hits=candidates.length<=1?candidates:candidates.filter(a=>fold(clean(a.name,70))===fold(spec.name))
    if(hits.length!==1||refs.get(hits[0].id)?.some(r=>r.target===target))return
    const a=hits[0]
    add(a.id,{target,label:targetName(m,target),qty:orderQty(a,p,m,target),profile:true})
  }
  for(const [i,b] of p.bays.entries()){
    if(b.doors)identify('hinge',b.hinge?.spec,matchBay(i))
    if(b.drawers)identify('guide',b.drawers.spec,matchBay(i))
  }
  if(m.mount?.mode==='rail'){
    identify('hanger',p.hanging?.hangerSpec,'mobile')
    identify('rail',p.hanging?.railSpec,'mobile')
  }
  return refs
}

export function orderQty(a,p,m,target){
  const i=bayNumber(target),unit=fold(a.unit)
  if(Object.hasOwn(tableKinds,a.kind)){
    const need=m.tableHardware?.find(o=>o.id===a.id||!tableKey(a.id)&&o.kind===a.kind)
    const size=packSize(unit)
    return need?Math.max(1,Math.ceil(need.qty/Math.max(1,size))):1
  }
  if(a.kind==='hanger')return /coppia|2 pezzi|25 pezzi/.test(unit)?1:2
  if(a.kind==='hinge')return Math.max(1,m.hinges.filter(o=>o.bay===i).length)
  if(a.kind==='guide')return Math.max(1,m.drawers.filter(o=>o.bay===i).length)
  if(a.kind==='peg'){
    const d=a.raw.dimensioni||{},n=m.tenons.filter(o=>o.d===d.spessore_mm&&o.length===d.lunghezza_mm).length
    const pack=unit.match(/(\d+)\s*(?:pezzi|pz)/)
    if(pack&&+pack[1]>0)return Math.max(1,Math.ceil(n/+pack[1]))
  }
  return 1
}
export function cupPattern(r){
  const w=r.raw.lavorazioni_montaggio||{}
  const t=textNumbers(w.schema_fori_viti_tazza_mm||w.fori_espansione_inserta)
  const a=t.match(/interasse\s*(\d+(?:\.\d+)?)\s*mm.*?offset\s*(\d+(?:\.\d+)?)/i)||t.match(/TH\s*(\d+)\s*[x×]\s*(\d+(?:\.\d+)?)/i)
  return a&&+a[1]>0&&+a[1]<=300&&+a[2]<=150?{pitch:+a[1],offset:+a[2]}:null
}
const textNumbers=v=>String(v||'').replace(/(\d),(\d)/g,'$1.$2')
export function insertionPattern(a){
  const w=a.raw?.lavorazioni_montaggio||{}
  const s=textNumbers(w.fori_espansione_inserta).match(/Ø\s*([\d.]+)\s*mm.*?profondità\s*([\d.]+)/i)
  return s&&+s[1]>0&&+s[2]>0?{d:+s[1],depth:+s[2]}:null
}
export const firstScrew=r=>{
  const t=textNumbers(r.raw.lavorazioni_montaggio?.posizione_fissaggio_mobile)
  const s=t.match(/prima vite a\s*(\d+(?:\.\d+)?)\s*mm/i)
  return s&&+s[1]>0&&+s[1]<=1800?+s[1]:null
}
export const canDraft=(a,p,i)=>a.kind==='hinge'?!!p.bays[i]?.doors:a.kind==='guide'?!!p.bays[i]?.drawers:
  !p.base&&(!!a.raw.profilo_incastro||a.kind==='hanger'&&!!a.raw.lavorazioni_montaggio?.foro_fianco_diametro_mm||a.kind==='rail'&&!!a.raw.dimensioni?.lunghezza_mm&&a.maker!=='IKEA'&&!/^PIASTRA/.test(a.id))

// Le quote non dichiarate non vengono ricostruite. Il passaggio all'editor
// è una bozza: la geometria cambia solo dopo la conferma nel modulo.
export function hardwareDraft(p,m,a,i){
  if(!canDraft(a,p,i))throw Error('Configura prima il vano o la sospensione del pensile.')
  const q=structuredClone(p),b=q.bays[i],kind=a.kind
  const r=a.raw,d=r.dimensioni||{},w=r.lavorazioni_montaggio||{},tech=r.specifiche_tecniche||{}
  if(!r.profilo_incastro)for(const value of [r.estensione_o_apertura?.angolo_apertura_gradi,r.estensione_o_apertura?.corsa_estrazione_mm,
    d.diametro_scodellino_mm,d.profondita_scodellino_mm,d.lunghezza_nominale_NL_mm,d.profondita_mm,
    d.altezza_mm,d.larghezza_altezza_mm,d.lunghezza_mm,d.ritorno_schienale_min_mm,w.foro_tazza_diametro_mm,
    w.foro_tazza_profondita_mm,w.foro_fianco_diametro_mm,w.foro_fianco_profondita_mm,tech.carico_ottimale_lavoro_kg]){
    if(value!=null&&(!Number.isFinite(value)||value<0||value>20000))throw Error('La scheda contiene quote non numeriche. Controlla i campi da proporre.')
  }
  const text=v=>clean(v,70)
  const spec={...specDefaults(kind),name:text(a.name),code:text(a.code),maker:a.maker==='Non indicato'?'':text(a.maker),price:cash(a.cost||0)}
  const notes=[]
  if(r.profilo_incastro){
    applyProfile(q,i,r.profilo_incastro)
    notes.push('Profilo dello Shop. Verifica la posa e le misure effettive prima di lavorare.')
  }else if(kind==='hinge'){
    const h=ensureHinge(b)
    const [lo,hi]=range(d.spessore_anta_compatibile_mm)
    spec.minT=lo||0;spec.maxT=hi||0;spec.mount=mountOf(a)
    spec.maxOpen=r.estensione_o_apertura?.angolo_apertura_gradi||0
    if(spec.maxOpen)h.angle=spec.maxOpen
    h.spec=spec
    h.cup=w.foro_tazza_diametro_mm||d.diametro_scodellino_mm||h.cup
    h.cupDepth=w.foro_tazza_profondita_mm||d.profondita_scodellino_mm||h.cupDepth
    const k=range(w.distanza_bordo_tazza_K_mm)
    if(k.length)h.rim=Math.min(k[1],Math.max(k[0],h.rim))
    const pattern=cupPattern(a)
    if(pattern){h.fixPitch=pattern.pitch;h.fixOffset=pattern.offset;h.fixHoles=[]}
    const insertion=insertionPattern(a)
    if(insertion){h.fixD=insertion.d;h.fixDepth=insertion.depth}
    notes.push('Verifica il verso dello scarto, la quota K, i centri verticali e la basetta.'+
      (insertion?'':' Il diametro della vite non determina il preforo.'))
  }else if(kind==='guide'){
    const drawer=b.drawers,slide=drawer.concealed??=concealedDefaults()
    const length=d.lunghezza_nominale_NL_mm
    if(length)drawer.length=length
    if(length&&/NL\s*-\s*10/i.test(w.formula_lunghezza_cassetto_mm))drawer.depth=round(length-10)
    if(r.estensione_o_apertura?.corsa_estrazione_mm)drawer.travel=r.estensione_o_apertura.corsa_estrazione_mm
    const [lo,hi]=range(d.spessore_fianco_cassetto_mm)
    spec.minT=lo||0;spec.maxT=hi||0
    spec.maxKg=tech.carico_ottimale_lavoro_kg||0
    drawer.spec=spec
    const match=textNumbers(w.lavorazioni_schienale_cassetto).match(/Ø\s*([\d.]+)\s*mm\s*prof\.\s*([\d.]+)/i)
    if(match){slide.hookD=+match[1];slide.hookDepth=+match[2]}
    const first=firstScrew(a),pitch=w.interasse_fori_fissaggio_mm
    if(first){
      const front=m.drawers.find(o=>o.bay===i)?.frontZ||0
      drawer.caseHoles=[[round(first+front),0]]
      if(Number.isFinite(pitch))drawer.caseHoles.push([round(first+front+pitch),0])
      drawer.caseN=drawer.caseHoles.length
    }
    if(first)notes.push('Prima vite a '+fmt(first)+' mm dal fronte del mobile.'+(drawer.caseN===1?' È noto un solo centro. Completa gli altri in Fori delle guide.':''))
    if(w.lavorazioni_schienale_cassetto)notes.push('Retro indicato in scheda · '+clean(w.lavorazioni_schienale_cassetto,230)+'.')
    notes.push('Controlla scassi, quota verticale, clip e giochi. Il passo del sistema non determina tutti i centri.')
  }else{
    setHanging(q,'mode','rail')
    const h=q.hanging
    h.kitPrice=0
    if(kind==='hanger'){
      h.plateD=w.foro_fianco_diametro_mm
      if(w.foro_fianco_profondita_mm)h.plateDepth=w.foro_fianco_profondita_mm
      if(d.ritorno_schienale_min_mm)q.groove.offset=Math.max(q.groove.offset,d.ritorno_schienale_min_mm)
      spec.price=cash(spec.price*orderQty(a,p,m,'mobile'))
      h.hangerSpec=spec
    }else{
      h.railHeight=d.larghezza_altezza_mm||d.altezza_mm||h.railHeight
      if(d.profondita_mm)h.railDepth=d.profondita_mm
      spec.maxWidth=d.lunghezza_mm
      h.railSpec=spec
    }
    notes.push('Controlla i centri, gli accessi sulla schiena e l’accoppiamento. Il prezzo delle attaccaglie è riferito alla coppia.')
  }
  const target=['hinge','guide'].includes(kind)?matchBay(i):'mobile'
  let draftModel=m
  try{draftModel=design(q)}catch{/* L’editor permette la correzione delle quote incompatibili. */}
  const qty=orderQty(a,q,draftModel,target)
  if(q.fittings)q.fittings=q.fittings.filter(o=>o.target!==target||o.kind!==kind)
  return {q:associate(q,a,qty,target),notes}
}

// Righe d'acquisto dai fogli effettivamente necessari e dalle quantità
// assegnate. Un articolo modificato nel catalogo non cambia i preventivi
// salvati. Prezzi o varianti differenti rimangono su righe distinte.
export function purchases(p,layout,composition=null){
  const rows=new Map()
  const add=(a,unit,variant,target,qty)=>{
    const key=JSON.stringify([a.id,a.price,a.code,a.sku,a.seller,unit,variant])
    if(!rows.has(key))rows.set(key,{...a,unit,variant,targets:[],qty:0})
    const r=rows.get(key)
    r.qty+=qty
    r.targets.push(...(Array.isArray(target)?target:[target]))
    r.subtotal=r.price==null?null:cash(r.qty*r.price)
  }
  for(const [i,s] of layout.sheets.entries()){
    if(!s.offer)continue
    const format=[s.w,s.h,s.t].map(fmt).join(' × ')+' mm'
    add(s.offer,'foglio',s.material+' · '+format,'N. '+(i+1)+' ('+s.items.map(o=>o.id).join(', ')+')',1)
  }
  for(const u of composition?.units||[{q:p,id:''}])for(const a of u.q.fittings||[])
    add(a,a.unit,'',(u.id?u.id+' · ':'')+(a.target==='mobile'?'Mobile':'Vano '+a.target.slice(4)),a.qty)
  // Le confezioni si arrotondano solo dopo aver raccolto tutte le ante.
  const units=composition?.units||(p.details?.some(s=>s.id==='opener')?[{q:p,model:design(p)}]:[])
  for(const a of openerOrders(units))add(a,a.unit,a.variant,a.targets,a.qty)
  if(!composition)for(const a of tableNeeds(p))add(a,a.unit,'Fabbisogno da confermare','Tavolo',a.qty)
  const devices=composition?kitchenUsage(composition):deviceUsage({q:p})
  // Il modello singolo non deve duplicare gli incassi della cucina.
  for(const {ref,label} of devices)add(ref,'pezzo','Incasso',label,1)
  const list=[...rows.values()]
  return {list,total:cash(list.reduce((s,r)=>s+(r.subtotal||0),0)),unknown:list.filter(r=>r.subtotal==null).length,
    generic:layout.sheets.filter(s=>!s.offer).length,unplaced:layout.unplaced}
}
export function purchaseRows(summary){
  const label=x=>x==null?'':fmt(x)
  return [['ID Shop','Modello o articolo','Produttore','Codice produttore','Rivenditore','N. catalogo','Materiale e formato','Destinazione','Unità di vendita','Quantità','CHF per unità','CHF totale'],
    ...summary.list.map(r=>[r.id,r.name,r.maker,r.code,r.seller||'',r.sku||'',r.variant,r.targets.join(' · '),r.unit,r.qty,label(r.price),label(r.subtotal)])]
}
