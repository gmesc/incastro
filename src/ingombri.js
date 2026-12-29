// I riferimenti sono quelli delle tavole. La luce del corpo resta distinta
// dalla profondità effettiva dei ripiani arretrati e delle casse cassetto.
import {smartCaption} from './schiene-smart.js'
import {fmt,round} from './misure.js'
import {projection} from './posa.js'
import {bottomMount,floorSides} from './mobile.js'
import {handleParts} from './maniglie.js'
import {esc} from './shop-dati.js'
import {backName,insetOf,dominoMode,passOptions,passNote} from './schiena.js'
import {backPass} from './domino.js'

export const mm=v=>fmt(v)+' mm'
export const dimsMM=(...values)=>values.map(fmt).join(' × ')+' mm'

function span(values){
  const a=Math.min(...values),b=Math.max(...values)
  return a===b?mm(a):fmt(a)+'–'+mm(b)
}

export function usableMeasures(q,m){
  if(q.table)return [['Spessore piano',mm(q.table.topT)],['Sotto il piano',mm(q.h-q.table.topT)],
    ['Sotto le fasce',mm(q.h-q.table.topT-q.table.apron)]]
  if(q.volume){
    const caps=m.parts.filter(o=>['lid','bottom','top'].includes(o.role))
    return [['Fra le pareti',dimsMM(q.w-2*q.t,q.d-2*q.t)],['Altezza interna',mm(q.h-caps.length*q.t)]]
  }
  if(q.builtin&&m.niche)return [['Nicchia · L × H × P',dimsMM(m.niche.w,m.niche.h,m.niche.d)]]
  const rows=[[q.details?.some(d=>d.id==='casters')?'Cassa senza ruote':'Cassa senza zoccolo',mm(q.h-q.base)],['Luce verticale',mm(m.H)],['Profondità interna',mm(m.innerD)]]
  if(m.smart&&m.smart.covered<m.smart.total)rows.push(['Vani senza schiena',mm(m.D)])
  const shelves=m.parts.filter(o=>o.role==='shelf')
  if(shelves.length)rows.push(['Profondità ripiani',span(shelves.map(o=>o.size[2]))])
  if(m.drawers.length)rows.push(['Profondità cassetti',span(m.drawers.map(o=>o.boxD))])
  const handles=m.parts.flatMap(handleParts),proud=backPass(q)?.proud||0
  if(proud)rows.push(['Con DOMINO sul retro',mm(q.d+proud)])
  if(handles.length){
    const front=Math.max(projection(q),...handles.map(o=>o.xyz[2]+o.size[2]))
    rows.push([proud?'Con DOMINO e maniglie · stima':'Con maniglie · stima',mm(q.d+proud-projection(q)+front)])
  }
  return rows
}

export function measureList(q,m){
  return '<dl class="measureList">'+usableMeasures(q,m).map(([label,value])=>
    '<div><dt>'+label+'</dt><dd>'+value+'</dd></div>').join('')+'</dl>'
}

export function backCaption(q){
  if(!q.back)return 'Senza schiena'
  if(q.smartBack?.groups)return backName(q)+' · '+[...new Set(q.smartBack.groups.map(g=>fmt(g.t)))].join(' / ')+' mm'
  return (q.smartBack?'Schiena · ':'Schiena S1 · ')+backName(q)+' · spessore '+mm(q.back)
}
export function passField(q,select){
  const pass=backPass(q)
  if(!pass)return ''
  const options=passOptions(pass)
  return (pass.excess?select('backEnd','Estremità',q.backEnd||'',q.backEnd?options.slice(1):options):'')+
    '<p class="note">'+passNote(q,pass)+'</p>'
}
// Pianta del nodo reale F1–S1, guardando dall’alto, con il fronte in basso.
// Quando il calcolo è sospeso mostriamo solo i pannelli, senza tasselli.
export function backDetail(p,m){
  if(!dominoMode(p.backMode))return ''
  if(m.smart)return '<p class="note">'+smartCaption(m)+'. '+(m.smart.panels.some(s=>s.kind==='domino')?'Tasselli automatici sugli appoggi delle schiene DOMINO.':'Controlla gli appoggi di ogni pannello.')+'</p>'
  const s=m.parts.find(o=>o.id==='S1'),f=m.parts.find(o=>o.id==='F1')||m.sharedLeft
  if(!s||!f)return ''
  const j=m.joints.findIndex(o=>o.edge==='F1'&&o.face==='S1'||o.edge==='S1'&&o.face==='F1')
  const pin=m.tenons.find(o=>o.joint===j)
  const outer=p.backMode==='dominoOuter',inset=insetOf(p)
  const start=Math.min(s.xyz[2],f.xyz[2]),k=Math.min(1.75,88/(Math.min(inset,25)+p.back+Math.max(25,p.t,pin?.length||0)),100/(p.t+40))
  const rise=pin?m.joints[j].profile.proud||0:0
  const x=v=>10+v*k,y=v=>9+(v-start+rise)*k
  const fx=x(f.size[0]),fy=y(f.xyz[2]),sx=x(s.xyz[0]),sy=y(s.xyz[2]-Math.max(inset-25,0))
  const block=(a,b,w,h,color)=>'<rect x="'+a+'" y="'+b+'" width="'+w+'" height="'+h+'" fill="'+color+'" stroke="#476057"/>'
  const size=pin?[pin.length,pin.d]:[]
  if(outer)size.reverse()
  const peg=pin?block(x(pin.center[0]-size[0]/2),y(pin.center[2]-size[1]/2-Math.max(inset-25,0)),size[0]*k,size[1]*k,'#2b7858'):''
  const pass=backPass(p)
  const note=outer?pass?pass.proud?'Sporgenza '+mm(pass.proud):pass.excess&&!p.backEnd?'Passante':'Tasselli a filo':'A copertura':
    inset?'Rientro '+mm(inset):'A filo del retro'
  const count=m.byPart.S1?.length||0,choosing=pass?.excess&&!p.backEnd
  return '<figure class="backDetail"><svg role="img" viewBox="0 0 258 106" aria-label="Pianta del nodo posteriore sinistro. '+note+'. Fronte in basso.">'+
    block(10,fy,fx-10,98-fy,'#f1d6ab')+block(sx,sy,114-sx,p.back*k,'#b7dbe4')+
    (inset>25?'<path stroke="#476057" d="M7 23l'+(fx-4)+' -4" stroke-width="5"/><path stroke="#fff" d="M7 23l'+(fx-4)+' -4" stroke-width="3"/>':'')+
    peg+'<g fill="#203d36" font-size="12"><text x="91" y="'+(sy+(p.back*k<10?p.back*k+14:p.back*k/2+4))+'">S1</text>'+
    '<text x="'+(fx+6)+'" y="94">F1</text><text x="125" y="18" font-weight="600">'+note+'</text>'+
    '<text x="125" y="38">S1 · '+mm(p.back)+'</text><text x="125" y="56">F1 · '+mm(p.t)+'</text>'+
    '<text x="125" y="79" fill="#216349">'+(pin?'G'+(j+1)+' · '+m.joints[j].profile.label:choosing?'DOMINO '+pass.label:'Giunti sospesi')+'</text>'+
    '<text x="125" y="96">'+(count?count+' tasselli su S1':choosing?'Scegli la finitura':'Verifica le quote')+'</text></g></svg>'+
    '<figcaption>Pianta · angolo posteriore sinistro<br>S1 · '+dimsMM(...s.size)+'</figcaption></figure>'
}
export function bottomCaption(q){
  return 'Fondo B1 '+(bottomMount(q)==='between'?'tra i fianchi':'sotto i fianchi')+
    (floorSides(q)?' · fianchi a terra':'')
}
export function depthBudget(q,m){
  if(q.family||q.builtin)return ''
  const front=projection(q),rear=round(q.d-m.innerD-front)
  const parts=[[rear,m.groove?'Retro e cava':insetOf(q)?'Rientro e schiena':'Schiena','rear'],[m.innerD,'Interno','inside'],[front,'Frontali','front']].filter(([v])=>v>0)
  return '<div class="depthBudget"><div aria-hidden="true">'+parts.map(([n,,type])=>'<i class="'+type+'" style="flex:'+n+'"></i>').join('')+
    '</div><div>'+parts.map(([n,label,type])=>'<span><i class="'+type+'"></i>'+esc(label)+' '+mm(n)+'</span>').join('')+'</div></div>'
}
