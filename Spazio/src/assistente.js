import {design,validate,stockOf,widthsOf,round,fmt} from './mobile.js'
import {plan} from './tagli.js'
import {shelfCheck,observations} from './verifiche.js'
import {sawNames,sawWork} from './seghe.js'
import {loadPath} from './appoggi.js'

export const priorities={balance:'Equilibrio',stiff:'Rigidezza',cost:'Costo',waste:'Meno sfrido',easy:'Facilità'}
export const fitName={between:'Tra i fianchi',cover:'Intero'}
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
    if(b.n&&b.doors!==1&&widths[k]>=200+q.t&&(i<0||widths[k]>widths[i]))i=k
  if(i<0)throw Error('Serve un vano con ripiani, due luci da almeno 100 mm e nessuna anta singola.')
  const b=q.bays[i],width=round(widths[i]-q.t),left=scale(width/2)
  const newBay=()=>({...structuredClone(b),doors:b.doors/2})
  q.bays.splice(i,1,newBay(),newBay())
  widths.splice(i,1,left,round(width-left))
  q.widths=widths.slice(0,-1)
  // Il divisorio è un'aggiunta esplicita. Non proporne automaticamente
  // un altro dopo l'applicazione della variante.
  q.estimate.split=false
  return i+1
}

export function solutions(p){
  const e=p.estimate,options=[]
  const backs=p.back?both(e.backs,p.backMode,p.backMode==='groove'?'applied':'groove')
    :e.backs?['none','applied','groove']:['none']
  const saws=[p.stock.saw,...(e.saws?Object.keys(sawNames).filter(k=>k!==p.stock.saw):[])]
  for(const t of both(e.thickness&&p.t!==e.altT,p.t,e.altT))
  for(const split of both(e.split,false,true))
  for(const backMode of backs)
  for(const bottomFit of both(e.fits,p.bottomFit,flip(p.bottomFit)))
  for(const topFit of both(e.fits,p.topFit,flip(p.topFit)))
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
  const key=JSON.stringify([s,m.parts.map(p=>[p.id,p.a,p.b,p.t,p.material,p.grain])])
  if(!cache.has(key)){
    if(cache.size>=128)cache.delete(cache.keys().next().value)
    cache.set(key,plan(m.parts,s))
  }
  return cache.get(key)
}

export function evaluate(o,cache){
  if(o.reason)return {...o,status:'excluded'}
  const {q:p}=o,m=design(p),s=stockOf(p),e=p.estimate,layout=makePlan(m,s,cache)
  const rows=shelfCheck(p,m),worst=rows[0],sag=worst?.sag??null
  const sheets=layout.sheets.length,body=layout.sheets.filter(q=>q.t===p.t).length
  const {cuts,passes,trimCuts,changes:transfers,runs,longest,maxStop,bench,maxCross,crossCount}=sawWork(layout,s)
  const dowels=m.tenons.length,mortises=m.mortises.length
  const hardware=m.inventory.map(item=>({...item,unit:e['price'+item.key]||e.dowelPrice}))
  const cutterChanges=Math.max(0,new Set(hardware.map(item=>item.d)).size-1)
  const routes=m.parts.filter(r=>r.groove),channels=routes.length
  const channelLength=sum(routes,r=>r.groove.length)/1000
  const material=materialBalance(layout,s,e.offcut)
  const tools=[]
  for(const [key,count] of Object.entries(runs))
    if(count)tools.push({name:sawNames[key],count,unit:'tagli',minutes:count*e[key]})
  if(mortises)tools.push({name:'DF 500',count:mortises,unit:'mortase',minutes:mortises*e.mortise})
  if(channels)tools.push({name:'OF 1400',count:channels,unit:'cave',minutes:channels*e.channel})
  if(e.sanding)tools.push({name:'ETS 125',count:m.parts.length,unit:'pezzi',minutes:m.parts.length*e.sanding})
  const toolTime=sum(tools,r=>r.minutes)
  const time={setup:tools.length*e.setup,transfer:transfers*e.transfer,cutter:cutterChanges*e.cutter,fitBack:p.back?e.fitBack:0,assembly:e.assembly*m.parts.length,tools:toolTime}
  const minutes=sum(Object.values(time),v=>v)
  const prices={body:money(body*e.bodyPrice),back:money((sheets-body)*e.backPrice),
    labour:money(minutes*e.rate/60),dowels:money(sum(hardware,q=>q.n*q.unit)),
    fixing:p.back&&!m.groove?e.backFix:0,extras:e.extras}
  const cost=money(sum(Object.values(prices),v=>v))
  const notes=observations(p,m,layout,rows)
  const blocks=[],cautions=[]
  if(layout.unplaced.length)blocks.push('Pezzi fuori formato · '+layout.unplaced.join(', ')+'.')
  if(m.issues.length)blocks.push(...m.issues)
  if(m.alerts.length)cautions.push('Controlla il profilo DOMINO manuale rispetto alla proposta.')
  if(worst?.high)cautions.push('Freccia oltre l’obiettivo di '+fmt(p.load.limit)+' mm.')
  if(maxStop>e.fence)
    cautions.push(bench.filter(c=>c.size>e.fence).length+' quote dal bordo oltre '+fmt(e.fence)+' mm. Controlla la sequenza al banco.')
  if(maxCross>e.cross)
    cautions.push('Trasversali DWE da verificare · corsa fino a '+fmt(maxCross)+' mm. Il limite della guida parallela non si applica.')
  if(e.rail&&longest>e.rail)
    cautions.push('Taglio più lungo di '+fmt(e.rail)+' mm utili sul binario, rifili inclusi.')
  for(const note of notes)if(note.alert&&note.tab==='groove')cautions.push(note.head+'.')
  const status=blocks.length?'excluded':cautions.length?'review':'ready'
  return {...o,status,reason:blocks.join(' '),cautions,notes,sheets,body,kerf:s.kerf,support:loadPath(p,m),
    cuts,passes,trimCuts,maxStop,longest,maxCross,crossCount,transfers,runs,tools,time,minutes,dowels,mortises,hardware,cutterChanges,channels,channelLength,
    parts:m.parts.length,innerD:m.innerD,lights:m.openings.map(r=>r.width),insideH:m.H,
    side:m.parts[0].a,sag,worst:worst?.ids||[],material,prices,cost:blocks.length?null:cost,
    yield:layout.yield,waste:material.waste,effort:minutes,
    // Quote e riferimenti soltanto. Nessuna graduatoria di resistenza dei giunti.
    covered:p.bottomFit==='cover',remaining:m.groove?round(p.t-m.groove.depth):null}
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
