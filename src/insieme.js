import {clipBevels} from './coste.js'
import {familyCaption} from './famiglie.js'
import {materialSummary} from './finiture.js'
import {fmt} from './mobile.js'
import {backName} from './schiena.js'

const escapeText=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const number=i=>String(i).padStart(2,'0')

// Origine sul bordo del disegno. La rotazione porta lo stesso tratto di quota
// sull'asse verticale, con i numeri leggibili dal lato destro del foglio.
function dimension(x,y,length,mm,vertical=false,outside=1){
  const d=26*outside
  return `<g class="tq-measure" transform="translate(${x} ${y}) rotate(${vertical?-90:0})">
    <path d="M0 ${3*outside}V${d+6*outside} M${length} ${3*outside}V${d+6*outside}"/>
    <path d="M-3 ${d}h${length+6} M-4 ${d+4}l8 -8 M${length-4} ${d+4}l8 -8"/>
    <text x="${length/2}" y="${outside<0?d-7:d+19}">${fmt(mm)}</text>
  </g>`
}

// Per i vani stretti riportiamo le luci nel cartiglio senza affollare le linee.
const fits=(mm,s)=>mm*s>=fmt(mm).length*11+15
const intersects=(part,axis,x)=>part.xyz[axis]<x&&x<part.xyz[axis]+part.size[axis]
function panel(x,y,w,h){
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`
}

function projection(o,axis,c,draw){
  const [u,v]=[[2,1],[0,2],[0,1]][axis]
  const loop=clipBevels(o,{axis,u,v},c,[o.xyz[u],o.xyz[v],o.xyz[u]+o.size[u],o.xyz[v]+o.size[v]])
  return loop.length<3?'':'<polygon points="'+loop.map(draw).join(' ')+'"/>'
}
function front(p,m,s){
  const W=p.w*s,H=p.h*s
  const panels=m.parts.filter(q=>!q.drawer&&!['door','back','cleat'].includes(q.role)&&(q.role!=='base'||q.id==='Z1')&&
      (p.family!=='volume'||intersects(q,2,-p.d/2)))
    .sort((a,b)=>a.xyz[2]-b.xyz[2])
    .map(o=>projection(o,2,o.xyz[2]+o.size[2]/2,([x,y])=>[x*s,H-y*s])).join('')
  const lights=m.openings.every(o=>fits(o.width,s))?m.openings.map(o=>
    dimension(o.x*s,0,o.width*s,o.width,false,-1)).join(''):''
  return `<g transform="translate(${(600-W)/2} ${(400-H)/2})">
    ${panels}${lights}
    ${dimension(0,H,W,p.w)}${dimension(0,H,H,p.h,true,-1)}
    ${p.family?'':dimension(W,H-(p.base+p.t)*s,m.H*s,m.H,true)}
  </g>`
}

function side(p,m,s,bay){
  const W=p.d*s,H=p.h*s,o=m.openings[bay]
  if(p.family){
    const leg=m.parts.find(o=>o.role==='leg')
    const section=leg?leg.xyz[0]+leg.size[0]/2:p.w/2
    const structure=m.parts.filter(q=>intersects(q,0,section)).map(o=>projection(o,0,section,([z,y])=>[-z*s,H-y*s])).join('')
    return '<g transform="translate('+(400-W)/2+' '+(400-H)/2+')">'+structure+
      dimension(0,0,W,p.d,false,-1)+dimension(W,H,H,p.h,true)+'</g>'
  }
  // La sezione passa a un quarto della luce, lontano dalla fuga fra le ante.
  const panels=m.parts.filter(q=>intersects(q,0,o.x+o.width/4))
    .map(({xyz:[,y,z],size:[,h,d]})=>panel((p.d-m.D-m.rear-z-d)*s,H-(y+h)*s,d*s,h*s)).join('')
  const levels=[0,...o.ys.map(y=>y+p.t)]
  const clear=levels.map((y,i)=>(o.ys[i]??m.H)-y)
  const lights=clear.every(v=>fits(v,s))?clear.map((v,i)=>
    dimension(W,H-(p.base+p.t+levels[i])*s,v*s,v,true)).join(''):''
  return `<g transform="translate(${(400-W)/2} ${(400-H)/2})">
    ${panels}${lights}
    ${dimension(0,0,W,p.d,false,-1)}
    ${p.base?dimension(0,H,p.base*s,p.base,true,-1):''}
  </g>`
}

function plan(p,m,scale){
  const s=Math.min(scale,154/p.d),W=p.w*s,D=p.d*s
  // Piano di sezione nell'ultima apertura, sopra tutti i ripiani.
  const y=p.family==='volume'?p.h/2:p.h-(p.table?.topT||p.t)-10
  const panels=m.parts.filter(q=>intersects(q,1,y))
    .map(o=>projection(o,1,y,([x,z])=>[x*s,(m.D+m.rear+z)*s])).join('')
  return `<g transform="translate(${(600-W)/2} ${(200-D)/2})">
    ${panels}
    ${dimension(0,(m.D+m.rear)*s,m.D*s,m.D,true,-1)}
    ${m.D!==p.d?dimension(W,D,D,p.d,true):''}
  </g>`
}

function caption(i,name,note=''){
  return `<figcaption><b>${number(i)}</b>${name}<span>${note}</span></figcaption>`
}
function view(i,name,note,box,content){
  return `<figure>${caption(i,name,note)}
    <svg viewBox="0 0 ${box}" role="img" aria-label="${name}, ${note}">${content}</svg></figure>`
}

export function tavole(p,m,ui){
  const scale=Math.min(480/p.w,294/p.h,280/p.d)
  const frontBay=p.bays.findIndex(b=>b.doors||b.drawers)
  const bay=Math.max(0,frontBay)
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
    ['Luci da sinistra',m.openings.map(o=>fmt(o.width)).join(' · ')]
  ]
  return `<section class="tq">
    <div class="head">
      <div><h1>Tavole quotate</h1><p>${escapeText(p.name)} · ${escapeText(materialSummary(m))} · Quote in mm · Fuori scala</p></div>
      <div>${m.connectors?.cuts.length?ui.act('lockSheets','Connettori smontabili','joint','outline'):''}${ui.act('toDraw','Tavole dei pannelli','ruler','outline')}${ui.act('toLab','Laboratorio','lab','outline')}${ui.printTools('','printBoard','Stampa tavola')}</div>
    </div>
    <div class="tq-sheet">
      ${view(1,'Fronte',p.volume?'Sezione a metà profondità':frontBay===-1?'Prospetto':'Solo struttura','600 400',front(p,m,scale))}
      ${view(2,'Fianco',p.table?'Sezione sulla gamba':p.volume?'Sezione in mezzeria':'Sezione del vano '+(bay+1),'400 400',side(p,m,scale,bay))}
      ${view(3,'Pianta',p.table?'Sotto il piano':p.volume?'Sezione a metà altezza':'Sezione sotto il cielo','600 200',plan(p,m,scale))}
      <figure>${caption(4,'Dati costruttivi','mm')}
        <dl>${rows.map(([label,val])=>`<div><dt>${label}</dt><dd>${val}</dd></div>`).join('')}</dl>
      </figure>
    </div>
  </section>`
}
