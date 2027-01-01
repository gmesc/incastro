import {clipBevels} from './coste.js'
import {familyCaption} from './famiglie.js'
import {materialSummary} from './finiture.js'
import {fmt} from './mobile.js'
import {spaceBounds} from './spazi.js'
import {backName} from './schiena.js'

const escapeText=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const number=i=>String(i).padStart(2,'0')

// Origine sul bordo del disegno. La rotazione porta lo stesso tratto di quota
// sull'asse verticale, con i numeri leggibili dal lato destro del foglio.
function dimension(x,y,length,mm,vertical=false,outside=1,key=''){
  const d=26*outside
  return `<g class="tq-measure"${key?` data-tq-mode="${key}"`:``} transform="translate(${x} ${y}) rotate(${vertical?-90:0})">
    <path d="M0 ${3*outside}V${d+6*outside} M${length} ${3*outside}V${d+6*outside}"/>
    <path d="M-3 ${d}h${length+6} M-4 ${d+4}l8 -8 M${length-4} ${d+4}l8 -8"/>
    <text x="${length/2}" y="${outside<0?d-7:d+19}">${fmt(mm)}</text>
  </g>`
}

// Per i vani stretti riportiamo le luci nel cartiglio senza affollare le linee.
const fits=(mm,s)=>mm*s>=fmt(mm).length*11+15
const intersects=(part,axis,x)=>part.xyz[axis]<x&&x<part.xyz[axis]+part.size[axis]
function panel(x,y,w,h,id){
  return `<rect data-tq-part="${id}" x="${x}" y="${y}" width="${w}" height="${h}"/>`
}

function projection(o,axis,c,draw){
  const [u,v]=[[2,1],[0,2],[0,1]][axis]
  const loop=clipBevels(o,{axis,u,v},c,[o.xyz[u],o.xyz[v],o.xyz[u]+o.size[u],o.xyz[v]+o.size[v]])
  return loop.length<3?'':'<polygon data-tq-part="'+o.id+'" points="'+loop.map(draw).join(' ')+'"/>'
}
function front(p,m,s,bay,part,mode,doors){
  const W=p.w*s,H=p.h*s
  const panels=m.parts.filter(q=>!q.drawer&&!['door','back','cleat','rearDivider','rearShelf'].includes(q.role)&&(q.role!=='base'||q.id==='Z1')&&
      (p.family!=='volume'||intersects(q,2,-p.d/2)))
    .sort((a,b)=>a.xyz[2]-b.xyz[2])
    .map(o=>projection(o,2,o.xyz[2]+o.size[2]/2,([x,y])=>[x*s,H-y*s])).join('')
  const openings=m.openings.filter(o=>!p.rows||o.row===m.openings[bay]?.row)
  const faces=doors.map(o=>panel(o.xyz[0]*s,H-(o.xyz[1]+o.size[1])*s,o.size[0]*s,o.size[1]*s,o.id)).join('')
  const lights=doors.length?doors.map(o=>fits(o.size[0],s)?
    dimension(o.xyz[0]*s,0,o.size[0]*s,o.size[0],false,-1,'doorWidth.'+o.id):'').join(''):
    openings.every(o=>fits(o.width,s))?openings.map((o,i)=>
    dimension(o.x*s,0,o.width*s,o.width,false,-1,i<openings.length-1?'left.D'+(m.openings.indexOf(o)+1):'')).join(''):''
  const left=part?.role==='partition'&&mode?.key==='left'?
    dimension((part.xyz[0]-mode.value)*s,H-(part.xyz[1]+part.size[1]/2)*s,mode.value*s,mode.value,false,1,'left.'+part.id):''
  const thick=part&&mode?.key==='thick'&&mode.axis===0?
    dimension(part.xyz[0]*s,H-(part.xyz[1]+part.size[1]/2)*s,part.t*s,part.t,false,1,'thick.'+part.id):''
  return `<g transform="translate(${(600-W)/2} ${(400-H)/2})">
    ${panels}${faces}${lights}${left}${thick}
    ${dimension(0,H,W,p.w,false,1,'w')}${dimension(0,H,H,p.h,true,-1,'h')}
    ${p.family?'':dimension(W,H-(p.base+p.t)*s,m.H*s,m.H,true)}
  </g>`
}

function side(p,m,s,bay,part,mode){
  const W=p.d*s,H=p.h*s,o=m.openings[bay]
  if(p.family){
    const leg=m.parts.find(o=>o.role==='leg')
    const section=leg?leg.xyz[0]+leg.size[0]/2:p.w/2
    const structure=m.parts.filter(q=>intersects(q,0,section)).map(o=>projection(o,0,section,([z,y])=>[-z*s,H-y*s])).join('')
    return '<g transform="translate('+(400-W)/2+' '+(400-H)/2+')">'+structure+
      dimension(0,0,W,p.d,false,-1,'d')+dimension(W,H,H,p.h,true,1,'h')+'</g>'
  }
  // Il piano passa per il pezzo selezionato. Senza selezione evita la
  // fuga tra le ante. Le luci usano gli spessori locali di ciascun piano.
  const inside=part&&(part.drawer||part.role==='partition'||part.role==='divider'||part.role==='door')
  const focused=mode?.target?m.parts.find(p=>p.id===mode.target)||part:part
  const cut=inside?focused.xyz[0]+focused.size[0]/2:o.x+o.width/4
  const x=q=>(p.d-m.D-m.rear-q.xyz[2]-q.size[2])*s
  const panels=m.parts.filter(q=>intersects(q,0,cut))
    .map(q=>panel(x(q),H-(q.xyz[1]+q.size[1])*s,q.size[2]*s,q.size[1]*s,q.id)).join('')
  const clear=Array.from({length:o.ys.length+1},(_,i)=>spaceBounds(p,o.ys,i,i,bay))
  const vertical=part&&mode?.axis===1&&['side','level','thick'].includes(mode.key)?mode:null
  const lights=!vertical&&!inside&&clear.every(({low,high})=>fits(high-low,s))?clear.map(({low,high})=>
    dimension(W,H-low*s,(high-low)*s,high-low,true)).join(''):''
  const at=vertical&&focused
  const origin=at&&(vertical.key==='level'?p.base+p.t:at.xyz[1])
  const elevation=at?dimension(W,H-origin*s,vertical.value*s,vertical.value,true,1,vertical.key+'.'+part.id):''
  const local=part&&['depth','boxDepth','back','frontT','drawerFrontT'].includes(mode?.key)?mode:null
  const target=local&&focused
  const depth=target?dimension(x(target),H,local.value*s,local.value,false,1,local.key+'.'+part.id):''
  return `<g transform="translate(${(400-W)/2} ${(400-H)/2})">
    ${panels}${lights}${depth}${elevation}
    ${dimension(0,0,W,p.d,false,-1,'d')}
    ${p.base?dimension(0,H,p.base*s,p.base,true,-1,'base'):''}
  </g>`
}

function plan(p,m,scale,sectionY){
  const s=Math.min(scale,154/p.d),W=p.w*s,D=p.d*s
  const y=sectionY??(p.family==='volume'?p.h/2:p.h-(p.table?.topT||p.t)-10)
  const panels=m.parts.filter(q=>intersects(q,1,y))
    .map(o=>projection(o,1,y,([x,z])=>[x*s,(m.D+m.rear+z)*s])).join('')
  return `<g transform="translate(${(600-W)/2} ${(200-D)/2})">
    ${panels}
    ${dimension(0,(m.D+m.rear)*s,m.D*s,m.D,true,-1,m.D===p.d?'d':'')}
    ${m.D!==p.d?dimension(W,D,D,p.d,true,1,'d'):''}
  </g>`
}

function caption(i,name,note=''){
  return `<figcaption><b>${number(i)}</b>${name}<span>${note}</span></figcaption>`
}
function view(i,name,note,box,content){
  return `<figure>${caption(i,name,note)}
    <svg viewBox="0 0 ${box}" role="img" aria-label="${name}, ${note}">${content}</svg></figure>`
}

export function sheetViews(p,m,ui,{id,mode,bay:chosen}={}){
  const scale=Math.min(480/p.w,294/p.h,280/p.d)
  const frontBay=p.bays.findIndex(b=>b.doors||b.drawers)
  const part=m.parts.find(o=>o.id===id)
  const bay=m.openings[chosen]?chosen:Math.max(0,frontBay)
  const doors=mode?.key==='doorWidth'?m.parts.filter(o=>o.id===id||o.id===mode.partner).sort((a,b)=>a.xyz[0]-b.xyz[0]):[]
  const cut=part&&!p.family&&(part.drawer||doors.length||['partition','divider','shelf'].includes(part.role))
  const sectionY=cut?part.xyz[1]+part.size[1]/2:null
  const rows=p.family?[
    ['Ingombro L × H × P',ui.dims(p.w,p.h,p.d)],
    ['Costruzione',familyCaption(p)],
    ['Spessore pannelli',fmt(p.t)],
    ...(p.table?[['Piano',fmt(p.table.topT)+' mm · sbalzo '+fmt(p.table.inset)]]:[]),
    ['Coste a 45°',m.parts.reduce((n,o)=>n+(o.mitres?.length||0),0)],
    ['DOMINO',m.tenons.length]
  ]:[
    ['Ingombro L × H × P',ui.dims(p.w,p.h,p.d)],
    ['Spessore pannelli',fmt(p.t)],
    ['Schiena',p.back?backName(p)+' · '+fmt(p.back):'Assente'],
    ['Zoccolo',p.base?fmt(p.base):'Assente'],
    ['Profondità utile',fmt(m.innerD)],
    ['Luci da sinistra',m.openings.map(o=>fmt(o.width)).join(' · ')],
    ...(doors.length?[[doors.length===2?'Larghezza ante':'Larghezza anta',doors.map(o=>fmt(o.size[0])).join(' · ')]]:[]),
    ...(doors.length===2?[['Fuga centrale',fmt(doors[1].xyz[0]-doors[0].xyz[0]-doors[0].size[0])]]:[])
  ]
  return `
      ${view(1,'Fronte',p.volume?'Sezione a metà profondità':doors.length?doors.map(o=>o.id).join(' · '):frontBay===-1?'Prospetto':'Solo struttura','600 400',front(p,m,scale,bay,part,mode,doors))}
      ${view(2,'Fianco',p.table?'Sezione sulla gamba':p.volume?'Sezione in mezzeria':cut?'Sezione · '+part.id:'Sezione del vano '+(bay+1),'400 400',side(p,m,scale,bay,part,mode))}
      ${view(3,'Pianta',p.table?'Sotto il piano':p.volume?'Sezione a metà altezza':cut?'Sezione · '+part.id:'Sezione sotto il cielo','600 200',plan(p,m,scale,sectionY))}
      <figure>${caption(4,'Dati costruttivi','mm')}
        <dl>${rows.map(([label,val])=>`<div><dt>${label}</dt><dd>${val}</dd></div>`).join('')}</dl>
      </figure>
  `
}

export function tavole(p,m,ui,options){
  return `<section class="tq">
    <div class="head">
      <div><h1>Tavole quotate</h1><p>${escapeText(p.name)} · ${escapeText(materialSummary(m))} · Quote in mm · Fuori scala</p></div>
      <div>${m.connectors?.cuts.length?ui.act('lockSheets','Connettori smontabili','joint','outline'):''}${ui.act('toDraw','Tavole dei pannelli','ruler','outline')}${ui.act('toLab','Laboratorio','lab','outline')}${ui.printTools('','printBoard','Stampa tavola')}</div>
    </div>
    <div class="tq-sheet">
      ${sheetViews(p,m,ui,options)}
    </div>
  </section>`
}
