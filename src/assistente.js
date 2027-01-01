import {boreCount,openerOrders} from './aperture.js'
import {gripJobs} from './prese.js'
import {processDefaults} from './opzioni.js'
import {connectorWarning} from './connettori.js'
import {connectorCost} from './serraggio.js'
import {fleetDefaults} from './parco.js'
import {isHanging,railCost} from './sospensioni.js'
import {materialSummary} from './finiture.js'
import {design,validate,stockOf,widthsOf,round,fmt,floorSides,bottomMount} from './mobile.js'
import {plan} from './tagli.js'
import {shelfCheck,observations} from './verifiche.js'
import {sawNames,sawWork} from './seghe.js'
import {openCase} from './incasso.js'
import {loadPath} from './appoggi.js'
import {setDoorHand} from './spazi.js'

export const priorities={balance:'Equilibrio',stiff:'Rigidezza',cost:'Costo',waste:'Meno sfrido',easy:'Facilità'}
export const fitName={between:'Tra i fianchi',cover:'Intero'}
export const bottomName=p=>floorSides(p)?'Tra i fianchi a pavimento':fitName[bottomMount(p)]
const both=(flag,now,other)=>flag?[now,other]:[now]
const flip=k=>k==='cover'?'between':'cover'
const sum=(arr,fn)=>arr.reduce((s,v)=>s+fn(v),0)
const money=n=>Math.round(n*100)/100
const square=r=>r.w*r.h/1e6
const minside=r=>Math.min(r.w,r.h)
const scale=n=>Math.round(n*10)/10

export function materialBalance(layout,stock,offcut){
  let gross=0,parts=0,recoverable=0,small=0,kerf=0,trim=0,count=0
  for(const s of layout.sheets){
    gross+=square(s)
    parts+=sum(s.items,square)
    for(const r of s.offcuts){
      if(minside(r)>=offcut){recoverable+=square(r);count++}
      else small+=square(r)
    }
    kerf+=sum(s.cuts,c=>c.length*(c.kerf??stock.kerf)/1e6)
    trim+=square(s)-(s.w-2*stock.trim)*(s.h-2*stock.trim)/1e6
  }
  return {gross,parts,recoverable,small,kerf,trim,count,waste:kerf+trim+small,unused:gross-parts}
}

function splitBay(q){
  if(q.bays.length===6)throw Error('Sono già presenti sei vani.')
  const widths=widthsOf(q)
  let i=-1
  for(const [k,b] of q.bays.entries())
    if(!b.zones&&!b.drawers&&!b.partitions?.length&&b.n&&b.doors!==1&&widths[k]>=200+q.t&&(i<0||widths[k]>widths[i]))i=k
  if(i<0)throw Error('Serve un vano con ripiani senza cassetti, due luci da almeno 100 mm e nessuna anta singola.')
  const b=q.bays[i],width=round(widths[i]-q.t),left=scale(width/2)
  const newBay=()=>({...structuredClone(b),doors:b.doors/2})
  const a=newBay(),c=newBay()
  if(a.doors){setDoorHand(a,0,'sx');setDoorHand(c,0,'dx')}
  if(q.dividerDepth&&i<q.dividerDepth.length)q.dividerDepth.splice(i,0,0)
  if(q.dividerT&&i<q.dividerT.length)q.dividerT.splice(i,0,0)
  q.bays.splice(i,1,a,c)
  widths.splice(i,1,left,round(width-left))
  q.widths=widths.slice(0,-1)
  // Il divisorio è un'aggiunta esplicita. Non proporne automaticamente
  // un altro dopo l'applicazione della variante.
  q.estimate.split=false
  return i+1
}

export function solutions(p){
  const e=p.estimate,options=[]
  const mounted=isHanging(p),cabinet=!p.family
  const noBox=p.builtin?.kind==='dishwasher'
  const backs=!cabinet||openCase(p.builtin)?['none']:mounted?['groove']:p.back?both(e.backs,p.backMode,p.backMode==='groove'?'applied':'groove')
    :e.backs?['none','applied','groove']:['none']
  const saws=[p.stock.saw,...(e.saws?['tsc','mixed','dewalt'].filter(k=>k!==p.stock.saw):[])]
  for(const t of both(e.thickness&&p.t!==e.altT,p.t,e.altT))
  for(const split of both(cabinet&&e.split&&!p.builtin,false,true))
  for(const backMode of backs)
  for(const bottomFit of both(cabinet&&e.fits&&!noBox&&!floorSides(p),p.bottomFit,flip(p.bottomFit)))
  for(const topFit of both(cabinet&&e.fits&&!openCase(p.builtin),p.topFit,flip(p.topFit)))
  for(const saw of saws){
    const current=options.length===0,q=structuredClone(p)
    q.t=t;q.backMode=backMode==='none'?'applied':backMode;q.topFit=topFit;q.bottomFit=bottomFit;q.stock.saw=saw
    if(backMode!=='none'&&!p.back)q.back=e.backT
    if(t!==p.t){
      q.estimate.bodyPrice=e.altPrice
      q.estimate.altPrice=e.bodyPrice
      q.estimate.altT=p.t
    }
    const id=options.length,changes=[split,t!==p.t,backMode!==backs[0],bottomFit!==p.bottomFit,topFit!==p.topFit,saw!==p.stock.saw].filter(Boolean).length
    const o={id,current,changes,q,split}
    try{
      if(split)o.bay=splitBay(q)
      validate(q)
    }catch(err){o.reason=err.message}
    options.push(o)
  }
  return options
}

function makePlan(m,s,cache){
  if(!cache)return plan(m.parts,s)
  const key=JSON.stringify([s,m.parts.map(p=>[p.id,p.blank?.a??p.a,p.blank?.b??p.b,p.t,p.material,p.grain,p.offer,p.tint,p.layers,p.sequence,p.grainOrigin])])
  if(!cache.has(key)){
    if(cache.size>=128)cache.delete(cache.keys().next().value)
    cache.set(key,plan(m.parts,s))
  }
  return cache.get(key)
}

export function sheetEstimate(p,m,layout){
  const e=p.estimate
  const main=new Set(m.parts.filter(o=>!o.offer&&(o.mat||p.mat)===p.mat).map(o=>o.material))
  const category=q=>main.has(q.material)&&q.t===p.t?'body':main.has(q.material)&&q.t===p.back?'back':'other'
  const sheets=layout.sheets.length,body=layout.sheets.filter(q=>category(q)==='body').length
  const backSheets=layout.sheets.filter(q=>category(q)==='back').length,otherSheets=sheets-body-backSheets
  const boardCost=key=>money(sum(layout.sheets.filter(q=>category(q)===key),q=>q.offer?.price??e[key+'Price']))
  return {sheets,body,backSheets,otherSheets,boardCost}
}

export function evaluate(o,cache,prepared){
  if(o.reason)return {...o,status:'excluded'}
  const {q:p}=o,m=prepared?.model??design(p),s=stockOf(p),e=p.estimate,layout=prepared?.layout??makePlan(m,s,cache)
  const rows=shelfCheck(p,m),worst=rows[0],sag=worst?.sag??null
  const {sheets,body,backSheets,otherSheets,boardCost}=sheetEstimate(p,m,layout)
  const hinges=m.hinges.length,slidePairs=m.drawers.length,bores=boreCount(m)
  const {cuts,passes,trimCuts,changes:transfers,runs,longest,maxStop,bench,maxCross,crossCount}=sawWork(layout,s)
  const dowels=m.tenons.length,mortises=m.mortises.length
  const hardware=m.inventory.map(item=>({...item,unit:e['price'+item.key]||e.dowelPrice}))
  const cutterChanges=Math.max(0,new Set(hardware.map(item=>item.d)).size-1)
  const routes=m.parts.flatMap(r=>[...(r.groove?[r.groove]:[]),...r.routes||[]]),channels=routes.length
  const channelLength=sum(routes,r=>r.length)/1000
  const material=materialBalance(layout,s,e.offcut)
  const tools=[]
  for(const [key,count] of Object.entries(runs))
    if(count)tools.push({name:sawNames[key],count,unit:'tagli',minutes:count*e[key]})
  // I due smussi si eseguono dopo il sezionamento dei listelli. Si
  // conteggia a parte la preparazione per il taglio inclinato.
  if(m.mount?.mode==='cleat'){
    const saw=s.saw==='mixed'?'tsc':s.saw
    tools.push({name:sawNames[saw]+' · listelli a 45°',count:2,unit:'smussi',minutes:2*e[saw]})
  }
  const bevels=sum(m.parts,o=>o.mitres?.length||0)
  if(bevels)tools.push({name:'Coste a 45°',count:bevels,unit:'tagli inclinati',minutes:bevels*e.tsc})
  if(mortises)tools.push({name:p.domino.machine==='xl'?'DF 700 XL':'DF 500',count:mortises,unit:'mortase',minutes:mortises*(p.domino.machine==='xl'?(p.fleet?.xlTime??fleetDefaults().xlTime):e.mortise)})
  if(channels)tools.push({name:'OF 1400',count:channels,unit:'cave',minutes:channels*e.channel})
  const grips=new Map()
  for(const part of m.parts)if(part.recess)for(const {setup} of gripJobs(part.recess))grips.set(setup,(grips.get(setup)||0)+1)
  for(const [name,count] of grips)tools.push({name,count,unit:'pezzi',minutes:count*(p.process?.gripTime??processDefaults().gripTime)})
  if(m.notches.length)tools.push({name:m.parts.some(o=>o.role==='back'&&o.notches)?'Scassi ferramenta':'Scassi guide',count:m.notches.length,unit:'scassi',minutes:m.notches.length*e.notch})
  if(bores)tools.push({name:'Foratura ferramenta',count:bores,unit:'fori',minutes:bores*e.drill})
  if(e.sanding)tools.push({name:'ETS 125',count:m.parts.length,unit:'pezzi',minutes:m.parts.length*e.sanding})
  const toolTime=sum(tools,r=>r.minutes)
  const time={setup:tools.length*e.setup,transfer:transfers*e.transfer,cutter:cutterChanges*e.cutter,fitBack:p.back?e.fitBack:0,assembly:e.assembly*m.parts.length,tools:toolTime}
  const minutes=sum(Object.values(time),v=>v)
  const openingItems=openerOrders([{q:p,model:m}])
  const openingCost=sum(openingItems,o=>o.qty*(o.price||0))
  const clamps=connectorCost(m.connectors),kits=m.connectors?.groups.length||0
  const prices={body:boardCost('body'),back:boardCost('back'),other:boardCost('other'),
    hinges:money(sum(m.hinges,h=>p.bays[h.bay].hinge.spec?.price||e.hingePrice)),
    slides:money(sum(m.drawers,d=>p.bays[d.bay].drawers.spec?.price||e.slidePrice)),
    labour:money(minutes*e.rate/60),dowels:money(sum(hardware,q=>q.n*q.unit)),connectors:clamps.cost,
    fixing:p.back&&p.backMode==='applied'?e.backFix:0,extras:money(e.extras+openingCost+(m.mount?.mode==='rail'?railCost(p.hanging):0))}
  const cost=money(sum(Object.values(prices),v=>v))
  const notes=observations(p,m,layout,rows)
  const blocks=[],cautions=[]
  if(layout.unplaced.length)blocks.push('Pezzi fuori formato · '+layout.unplaced.join(', ')+'.')
  if(m.fitIssues?.length)blocks.push(...m.fitIssues)
  if(m.issues.length)blocks.push(...m.issues)
  for(const item of m.connectors?.missing||[])blocks.push(connectorWarning(item))
  if(m.hardwareIssues.length)blocks.push('Forature sospese. '+m.hardwareIssues[0])
  if(grips.size&&p.fleet?.router===false)cautions.push('Fresatrice per le prese non disponibile. Verifica la dotazione.')
  for(const part of m.parts)if(part.recessNote)cautions.push(part.recessNote)
  if(m.hardwareWarnings.length)cautions.push(m.hardwareWarnings[0])
  const unpricedOpeners=openingItems.some(o=>o.price==null)
  if(clamps.note)cautions.push('Connettori · '+clamps.note+'. Costo incompleto.')
  if(unpricedOpeners)cautions.push('Aperture a pressione · articoli senza prezzo esclusi dalla stima.')
  if(m.alerts.length)cautions.push('Controlla il profilo DOMINO manuale rispetto alla proposta.')
  if(worst?.high)cautions.push('Freccia oltre l’obiettivo di '+fmt(p.load.limit)+' mm.')
  const fence=s.fence??e.fence,cross=s.cross??e.cross,benchName=s.bench==='csc'?'CSC SYS 50':'DWE 7492'
  if(maxStop>fence)
    cautions.push(bench.filter(c=>c.size>fence).length+' quote dal bordo oltre '+fmt(fence)+' mm. Controlla la sequenza al banco '+benchName+'.')
  if(maxCross>cross)
    cautions.push('Trasversali al banco '+benchName+' da verificare · corsa fino a '+fmt(maxCross)+' mm. Il limite della guida parallela non si applica.')
  if(e.rail&&longest>e.rail)
    cautions.push('Taglio più lungo di '+fmt(e.rail)+' mm utili sul binario, rifili inclusi.')
  for(const note of notes)if(note.alert&&note.tab==='groove')cautions.push(note.head+'.')
  const status=blocks.length?'excluded':cautions.length?'review':'ready'
  return {...o,status,materialLabel:materialSummary(m),reason:blocks.join(' '),cautions,unpricedOpeners,unpricedConnectors:clamps.note,kits,notes,sheets,body,backSheets,otherSheets,hinges,slidePairs,bores,kerf:s.kerf,support:loadPath(p,m),
    cuts,passes,trimCuts,maxStop,longest,maxCross,crossCount,transfers,runs,tools,time,minutes,dowels,mortises,hardware,cutterChanges,channels,channelLength,bevels,
    parts:m.parts.length,supportCount:m.parts.filter(o=>o.support).length,innerD:m.innerD,lights:m.openings.map(r=>r.width),insideH:m.H,
    side:m.parts.find(o=>o.role==='side')?.a??null,sag,worst:worst?.ids||[],material,prices,cost:blocks.length?null:cost,
    yield:layout.yield,waste:material.waste,effort:minutes,
    // Quote e riferimenti soltanto. Nessuna graduatoria di resistenza dei giunti.
    covered:bottomMount(p)==='cover',remaining:m.groove?round(p.t-m.groove.depth):null}
}

const keys=['cost','waste','effort','sag']
const first={cost:'cost',waste:'waste',easy:'effort',stiff:'sag'}
const diff=(a,b)=>Math.abs(a-b)<1e-8?0:a-b
function rank(rows,priority){
  const eligible=rows.filter(o=>o.status==='ready')
  const ranges={}
  for(const k of keys){
    const values=eligible.map(o=>o[k]).filter(Number.isFinite)
    if(!values.length)continue
    const min=Math.min(...values),max=Math.max(...values)
    if(diff(max,min))ranges[k]={min,max}
  }
  const active=Object.keys(ranges)
  for(const o of eligible){
    // Stessa importanza ai criteri che variano. Una misura costante o
    // assente (mobile senza ripiani) non altera le distanze.
    // Non amplificare centesimi di millimetro fino a valere quanto una
    // variazione di prezzo importante. La freccia è riferita all'obiettivo.
    o.distance=sum(active,k=>(o[k]-ranges[k].min)/(k==='sag'?o.q.load.limit:ranges[k].max))/(active.length||1)
    o.efficient=!eligible.some(r=>active.every(k=>diff(r[k],o[k])<=0)&&active.some(k=>diff(r[k],o[k])<0))
  }
  const order={ready:0,review:1,excluded:2}
  const k=first[priority]
  rows.sort((a,b)=>{
    const before=order[a.status]-order[b.status]
    if(before)return before
    if(a.status==='excluded')return a.id-b.id
    if(k&&Number.isFinite(a[k])&&diff(a[k],b[k]))return diff(a[k],b[k])
    return (a.status==='ready'?diff(a.distance,b.distance):0)||
      diff(a.cost,b.cost)||diff(a.minutes,b.minutes)||a.support.missing-b.support.missing||a.changes-b.changes||a.id-b.id
  })
  return {recommended:rows.find(o=>o.status==='ready'),active}
}

export function compare(p,cache){
  const rows=solutions(p).map(o=>evaluate(o,cache))
  const current=rows[0]
  const {recommended,active}=rank(rows,p.estimate.priority)
  return {rows,recommended,current,active}
}
