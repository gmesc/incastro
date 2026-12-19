import {loadCaption} from './misure.js'
import {inventoryText} from './domino.js'
import {fmt,mats} from './mobile.js'
import {sawNames} from './seghe.js'
import {priorities,fitName} from './assistente.js'
import {supportNotes} from './appoggi.js'
import {sheetPages} from './stampa.js'

const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const table=(headers,rows)=>'<table><thead><tr>'+headers.map(o=>'<th>'+esc(o)+'</th>').join('')+'</tr></thead><tbody>'+
  rows.map(row=>'<tr>'+row.map(o=>'<td>'+esc(o)+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
const pages=(name,content)=>content.map((body,i)=>'<article class="sp-page"><div class="sp-head"><strong>Incastro</strong><span>'+
  esc(name)+'</span><span>Quote in mm · Pag. '+(i+1)+' / '+content.length+'</span></div>'+body+'</article>').join('')
const euro=v=>v.toLocaleString('it-IT',{minimumFractionDigits:2,maximumFractionDigits:2})+' €'
const area=v=>fmt(v)+' m²'
const minute=n=>fmt(Math.round(n*10)/10)+' min'
const state={ready:'Confrontabile',review:'Da verificare',excluded:'Esclusa'}
const back=q=>!q.back?'Assente':(q.backMode==='groove'?'In cava':'Applicata')+' · '+fmt(q.back)
const valid=o=>o?.status&&o.status!=='excluded'
const sag=o=>o.sag==null?'Senza ripiani':fmt(o.sag)+' mm'
export function comparisonBook(p,report,selected){
  const c=report.current,r=selected||report.recommended
  const params=p.estimate
  const choice=r===report.recommended?'Consiglio':r?.current?'Attuale':'In esame'
  const data=[
    ['Fondo e cielo',o=>fitName[o.q.bottomFit]+' / '+fitName[o.q.topFit]],
    ['Spessore corpo e schiena',o=>fmt(o.q.t)+' / '+back(o.q)],
    ['Sega',o=>sawNames[o.q.stock.saw]],
    ['Luci dei vani',o=>o.lights.map(fmt).join(' · ')],
    ['Profondità e altezza interne',o=>fmt(o.innerD)+' × '+fmt(o.insideH)],
    ['Freccia massima iniziale',sag],
    ['Fogli e pezzi',o=>o.sheets+' / '+o.parts],
    ['Pezzi · recupero · sfrido',o=>[o.material.parts,o.material.recoverable,o.waste].map(area).join(' · ')],
    ['Passate TSC / DWE inclusi rifili',o=>o.runs.tsc+' / '+o.runs.dewalt],
    ['Cambi sega · mortase · cave',o=>[o.transfers,o.mortises,o.channels].join(' · ')],
    ['DOMINO · cambi fresa',o=>o.dowels?inventoryText(o.hardware)+' · '+o.cutterChanges:'Esclusi'],
    ['Tempo stimato',o=>minute(o.minutes)],
    ['Fogli corpo + schiena',o=>euro(o.prices.body+o.prices.back)],
    ['Tasselli, fissaggi ed extra',o=>euro(o.prices.dowels+o.prices.fixing+o.prices.extras)],
    ['Manodopera',o=>euro(o.prices.labour)],
    ['Costo totale stimato',o=>euro(o.cost)]
  ]
  const cols=r&&r!==c?[c,r]:[c]
  const notes=o=>o.reason||o.cautions?.join(' ')
  const info=cols.filter(notes).map(o=>'<p class="sp-alert"><b>'+(o===c?'Attuale':choice)+'</b> · '+esc(notes(o))+'</p>').join('')
  const best=report.rows.filter(o=>o.status==='ready')
  const alternatives=[]
  for(const [key,label,format] of [['sag','Rigidezza',v=>fmt(v)+' mm'],['cost','Costo',euro],['waste','Sfrido',area],['effort','Facilità',minute]]){
    const a=best.filter(o=>Number.isFinite(o[key])).sort((x,y)=>x[key]-y[key])[0]
    if(a)alternatives.push([label,format(a[key]),fmt(a.q.t),fitName[a.q.bottomFit],fitName[a.q.topFit],back(a.q),sawNames[a.q.stock.saw],a.bay||'—'])
  }
  const title='<div class="sp-title"><h2>Confronto costruttivo</h2><span>'+priorities[params.priority]+' · '+best.length+' di '+report.rows.length+' confrontabili</span></div>'
  const head='<div class="sp-summary"><p><b>'+[p.w,p.h,p.d].map(fmt).join(' × ')+' mm</b> · '+mats[p.mat][0]+' · '+loadCaption(p)+(p.bays.some(b=>b.n)?(p.load.mode==='center'?' al centro':' distribuiti')+' più peso proprio':'')+' · obiettivo '+fmt(p.load.limit)+' mm.</p>'+
    '<p>E '+fmt(p.load.E)+' MPa · densità '+fmt(p.load.rho)+' kg/m³ · avanzi da '+fmt(params.offcut)+' mm sui due lati · '+euro(params.rate)+'/h.</p></div>'
  const body=table(['Parametro',...cols.map(o=>o.current?'Attuale':choice+' · '+state[o.status])],
    data.map(([name,get])=>[name,...cols.map(o=>valid(o)?get(o):'—')]))
  const a=valid(r)?r:valid(c)?c:null
  const structural=a?'<h3>Appoggi · '+(a===c?'attuale':choice.toLowerCase())+'</h3><p>'+esc(supportNotes(a.q,a.support))+'</p>'+
    '<p>Reazioni dai soli ripiani, in N · '+a.support.seats.map(x=>x.id+' '+fmt(Math.round(x.force*10)/10)).join(' · ')+'</p>':''
  const highlights=alternatives.length?'<h3>Minimi tra le soluzioni confrontabili</h3>'+
    table(['Priorità','Valore','Sp.','Fondo','Cielo','Schiena','Sega','Vano diviso'],alternatives):
    '<p class="sp-alert">Nessuna proposta soddisfa i controlli. Verifica i parametri e gli avvisi.</p>'
  const rates='<h3>Ipotesi del preventivo</h3><p>Fogli corpo e alternativa '+euro(params.bodyPrice)+' e '+euro(params.altPrice)+' · foglio schiena '+euro(params.backPrice)+
    ' · tassello '+fmt(params.dowelPrice)+' €'+[...new Map(cols.filter(valid).flatMap(o=>o.hardware).filter(h=>h.unit!==params.dowelPrice).map(h=>[h.key,' · '+h.label+' a '+fmt(h.unit)+' €'])).values()].join('')+' · fissaggi schiena applicata '+euro(params.backFix)+' · altre spese '+euro(params.extras)+'.</p>'+
    '<p>Minuti per operazione · preparazione '+fmt(params.setup)+' · TSC '+fmt(params.tsc)+' · DWE '+fmt(params.dewalt)+' · cambio sega '+fmt(params.transfer)+
    ' · cambio fresa DF '+fmt(params.cutter)+' · mortasa '+fmt(params.mortise)+' · cava '+fmt(params.channel)+' · posa schiena '+fmt(params.fitBack)+' · levigatura '+fmt(params.sanding)+' · montaggio '+fmt(params.assembly)+'.</p>'+
    '<p class="sp-alert">Valori iniziali di esempio. Le stime non determinano portata, resistenza dei giunti o stabilità. Controlla appoggi, ancoraggi, utensili e singole passate. Verifica prezzi e tempi prima del preventivo.</p>'
  return pages(p.name,[title+head+body+info+structural+highlights+rates])
}

export function cutBook(result,cut){
  const {layout,parts,stock,blocked}=cut
  if(blocked||layout.unplaced.length)return '<p>Piano sospeso. Controlla i pezzi selezionati e il formato del foglio.</p>'
  const map=new Map()
  layout.sheets.forEach((s,i)=>s.items.forEach(a=>map.set(a.id,i+1)))
  const reference=new Map(result.panels.map(o=>[o.id,o]))
  const blocks=[]
  for(let i=0;i<parts.length;i+=29){
    const rows=parts.slice(i,i+29).map(o=>[o.id,o.name,fmt(o.a),fmt(o.b),fmt(o.t),o.grain?'Su A':'Libera',reference.get(o.id).features.length,map.get(o.id)])
    blocks.push('<div class="sp-title"><h2>Pannelli riconosciuti · grezzi</h2><span>'+parts.length+' inclusi su '+result.panels.length+'</span></div>'+
      '<p>Materiale ipotizzato · '+esc(parts[0].material)+'. A sul foglio segue la vena se vincolata. Le quote precedono gli scavi. Verifica dimensioni, bordi e orientamento.</p>'+
      '<p class="sp-alert">'+result.unknown+' triangoli non attribuiti a pannelli, '+(result.panels.length-parts.length)+' pezzi esclusi manualmente. Per i contatti e le lavorazioni consulta i CSV. Il sistema di fissaggio va definito.</p>'+
      table(['Codice','Pannello','A','B','Spessore','Vena','Scavi','Foglio'],rows))
  }
  layout.sheets.forEach((s,i)=>blocks.push(...sheetPages(s,i+1,layout.sheets.length,stock)))
  return pages('Taglio da modello 3D',blocks)
}

export function kitchenBook(result){
  const {view,model,layout,stock,units,issues,conflicts}=result
  if(conflicts.length||layout.unplaced.length)return '<h2>Piano cucina sospeso</h2><p>'+esc(conflicts.join(' ')+' '+layout.unplaced.join(', '))+'</p>'
  const blocks=[]
  const size=o=>[o.w,o.h,o.d].map(fmt).join(' × ')
  for(let i=0;i<units.length;i+=14){
    const group=units.slice(i,i+14)
    blocks.push('<div class="sp-title"><h2>Composizione · '+size(view)+'</h2><span>'+units.length+' moduli · '+model.parts.length+' pannelli · '+layout.sheets.length+' fogli</span></div>'+
      '<p>Bordi posteriori allineati alla parete. Ingombri con frontali, schiene e zoccoli, senza piano di lavoro. X da sinistra, Y dal pavimento. Le quote non comprendono staffe e ferramenta.</p>'+
      table(['Modulo','Ingombro L × H × P','X','Y','Pezzi','DOMINO','Cave'],group.map(u=>[u.id,size(u.q),fmt(u.x),fmt(u.y),u.model.parts.length,u.model.issues.length?'Sospesi':u.model.tenons.length,u.model.parts.filter(p=>p.groove).length]))+
      '<p>Il prefisso del pezzo identifica il modulo. Il numero della fila DOMINO è locale al modulo. Controlla ancoraggi, interferenze e giochi prima di lavorare.</p>'+
      '<p>Tasselli previsti · '+esc(inventoryText(model.inventory)||'Nessuno')+'</p>'+
      (issues.length?'<p class="sp-alert">Ci sono giunzioni sospese. Apri i moduli segnalati prima di lavorare.</p>':''))
  }
  const sheets=new Map()
  layout.sheets.forEach((s,i)=>s.items.forEach(o=>sheets.set(o.id,i+1)))
  for(let i=0;i<model.parts.length;i+=25){
    const rows=model.parts.slice(i,i+25).map(o=>[o.id,o.name,fmt(o.a),fmt(o.b),fmt(o.t),o.material,o.grain?'Su A':'Libera',sheets.get(o.id)])
    blocks.push('<div class="sp-title"><h2>Distinta di taglio</h2><span>Quote nette in mm · bordi esclusi</span></div>'+
      table(['Codice','Pannello','A','B','Sp.','Materiale','Vena','Foglio'],rows))
  }
  layout.sheets.forEach((s,i)=>blocks.push(...sheetPages(s,i+1,layout.sheets.length,stock)))
  return pages(view.name,blocks)
}
