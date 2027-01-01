import {fasteningText} from './serraggio.js'
import {backName} from './schiena.js'
import {planView,sharedSummary} from './viste-composizione.js'
import {cutSize} from './bordi.js'
import {shopFloorPages} from './allegati.js'
import {projectRows,comparisonFoot} from './verifiche-famiglie.js'
import {familyCaption} from './famiglie.js'
import {loadCaption} from './misure.js'
import {inventoryText} from './domino.js'
import {fmt,mats,floorSides} from './mobile.js'
import {sawNames} from './seghe.js'
import {priorities,fitName,bottomName} from './assistente.js'
import {supportNotes} from './appoggi.js'
import {sheetPages} from './stampa.js'

const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const table=(headers,rows)=>'<table><thead><tr>'+headers.map(o=>'<th>'+esc(o)+'</th>').join('')+'</tr></thead><tbody>'+
  rows.map(row=>'<tr>'+row.map(o=>'<td>'+esc(o)+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
const pages=(name,content)=>content.map((body,i)=>'<article class="sp-page"><div class="sp-head"><strong>Incastro</strong><span>'+
  esc(name)+'</span><span>Quote in mm · Pag. '+(i+1)+' / '+content.length+'</span></div>'+body+'</article>').join('')
import {franchi} from './misure.js'
const area=v=>fmt(v)+' m²'
const minute=n=>fmt(Math.round(n*10)/10)+' min'
const state={ready:'Confrontabile',review:'Da verificare',excluded:'Esclusa'}
const back=q=>!q.back?'Assente':backName(q)+' · '+fmt(q.back)
const valid=o=>o?.status&&o.status!=='excluded'
const sag=o=>o.sag==null?'Senza ripiani':fmt(o.sag)+' mm'
export function comparisonBook(p,report,selected){
  if(p.family){
    const [head,...rows]=projectRows(selected?{...report,rows:[selected]}:report)
    return pages(p.name,['<h2>Confronto · '+familyCaption(p)+'</h2>'+table(head.slice(0,-1),rows.map(r=>r.slice(0,-1)))+
      rows.filter(r=>r.at(-1)).map(r=>'<p>'+esc(r[0]+' · '+r.at(-1))+'</p>').join('')+'<p>'+comparisonFoot+'</p>'])
  }
  const c=report.current,r=selected||report.recommended
  const params=p.estimate
  const choice=r===report.recommended?'Consiglio':r?.current?'Attuale':'In esame'
  const data=[
    ['Fondo e cielo',o=>bottomName(o.q)+' / '+fitName[o.q.topFit]],
    ['Spessore corpo e schiena',o=>fmt(o.q.t)+' / '+back(o.q)],
    ['Sega',o=>sawNames[o.q.stock.saw]],
    ['Luci dei vani',o=>o.lights.map(fmt).join(' · ')],
    ['Profondità e altezza interne',o=>fmt(o.innerD)+' × '+fmt(o.insideH)],
    ['Freccia massima iniziale',sag],
    ['Fogli e pezzi',o=>o.sheets+' / '+o.parts],
    ['Pezzi · recupero · sfrido',o=>[o.material.parts,o.material.recoverable,o.waste].map(area).join(' · ')],
    ['Passate TSC / banco inclusi rifili',o=>o.runs.tsc+' / '+(o.runs.csc??o.runs.dewalt)],
    ['Cambi sega · mortase · cave',o=>[o.transfers,o.mortises,o.channels].join(' · ')],
    ['DOMINO · cambi fresa',o=>o.dowels?inventoryText(o.hardware)+' · '+o.cutterChanges:'Esclusi'],
    ['Tempo stimato',o=>minute(o.minutes)],
    ['Fogli per tutti gli spessori',o=>franchi(o.prices.body+o.prices.back+o.prices.other)],
    ['Ferramenta, tasselli, connettori ed extra',o=>franchi(o.prices.hinges+o.prices.slides+o.prices.dowels+o.prices.connectors+o.prices.fixing+o.prices.extras)+(o.unpricedConnectors?' · '+o.unpricedConnectors:'')],
    ['Manodopera',o=>franchi(o.prices.labour)],
    ['Costo totale stimato',o=>franchi(o.cost)]
  ]
  const cols=r&&r!==c?[c,r]:[c]
  const notes=o=>o.reason||o.cautions?.join(' ')
  const info=cols.filter(notes).map(o=>'<p class="sp-alert"><b>'+(o===c?'Attuale':choice)+'</b> · '+esc(notes(o))+'</p>').join('')
  const best=report.rows.filter(o=>o.status==='ready')
  const alternatives=[]
  for(const [key,label,format] of [['sag','Rigidezza',v=>fmt(v)+' mm'],['cost','Costo',franchi],['waste','Sfrido',area],['effort','Facilità',minute]]){
    const a=best.filter(o=>Number.isFinite(o[key])).sort((x,y)=>x[key]-y[key])[0]
    if(a)alternatives.push([label,format(a[key]),fmt(a.q.t),bottomName(a.q),fitName[a.q.topFit],back(a.q),sawNames[a.q.stock.saw],a.bay||'—'])
  }
  const title='<div class="sp-title"><h2>Confronto costruttivo</h2><span>'+priorities[params.priority]+' · '+best.length+' di '+report.rows.length+' confrontabili</span></div>'
  const head='<div class="sp-summary"><p><b>'+[p.w,p.h,p.d].map(fmt).join(' × ')+' mm</b> · '+esc(c.materialLabel||mats[p.mat][0])+' · '+loadCaption(p)+(p.bays.some(b=>b.n)?(p.load.mode==='center'?' al centro':' distribuiti')+' più peso proprio':'')+' · obiettivo '+fmt(p.load.limit)+' mm.</p>'+
    '<p>E '+fmt(p.load.E)+' MPa · densità '+fmt(p.load.rho)+' kg/m³ · avanzi da '+fmt(params.offcut)+' mm sui due lati · '+franchi(params.rate)+'/h.</p></div>'
  const body=table(['Parametro',...cols.map(o=>o.current?'Attuale':choice+' · '+state[o.status])],
    data.map(([name,get])=>[name,...cols.map(o=>valid(o)?get(o):'—')]))
  const a=valid(r)?r:valid(c)?c:null
  const structural=a?'<h3>Appoggi · '+(a===c?'attuale':choice.toLowerCase())+'</h3><p>'+esc(supportNotes(a.q,a.support))+'</p>'+
    '<p>Reazioni dai soli ripiani, in N · '+a.support.seats.map(x=>x.id+' '+fmt(Math.round(x.force*10)/10)).join(' · ')+'</p>':''
  const highlights=alternatives.length?'<h3>Minimi tra le soluzioni confrontabili</h3>'+
    table(['Priorità','Valore','Sp.','Fondo','Cielo','Schiena','Sega','Vano diviso'],alternatives):
    '<p class="sp-alert">Nessuna proposta soddisfa i controlli. Verifica i parametri e gli avvisi.</p>'
  const overrides=p.bays.flatMap((b,i)=>[b.drawers,b.doors&&b.hinge].flatMap((v,j)=>
    v?.spec?.price?['Vano '+(i+1)+(j?' · cerniera ':' · coppia guide ')+franchi(v.spec.price)]:[]))
  const rates='<h3>Ipotesi del preventivo</h3><p>Fogli corpo e alternativa '+franchi(params.bodyPrice)+' e '+franchi(params.altPrice)+' · foglio schiena '+franchi(params.backPrice)+
    ' · tassello '+fmt(params.dowelPrice)+' CHF'+[...new Map(cols.filter(valid).flatMap(o=>o.hardware).filter(h=>h.unit!==params.dowelPrice).map(h=>[h.key,' · '+h.label+' a '+fmt(h.unit)+' CHF'])).values()].join('')+' · fissaggi schiena applicata '+franchi(params.backFix)+' · altre spese '+franchi(params.extras)+'.</p>'+
    (p.bays.some(b=>b.drawers||b.hinge&&b.doors)?'<p>Cerniera con basetta '+franchi(params.hingePrice)+' · coppia di guide '+franchi(params.slidePrice)+' · altri spessori '+franchi(params.otherPrice)+' per foglio · '+fmt(params.drill)+' min per foro · '+fmt(params.notch)+' min per scasso.</p>':'')+
    (overrides.length?'<p>Prezzi specifici applicati · '+overrides.join(' · ')+'</p>':'')+
    '<p>Minuti per operazione · preparazione '+fmt(params.setup)+' · TSC '+fmt(params.tsc)+' · DWE '+fmt(params.dewalt)+' · CSC '+fmt(params.csc)+' · cambio sega '+fmt(params.transfer)+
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
  const pending=model.parts.flatMap(o=>(o.cutouts||[]).filter(c=>!c.checked||c.issue).map(c=>c.id))
  for(let i=0;i<units.length;i+=14){
    const group=units.slice(i,i+14)
    const floor=group.filter(u=>floorSides(u.q)).map(u=>u.id)
    blocks.push('<div class="sp-title"><h2>Composizione · '+size(model.coverExcess?{...view,...model.coverExcess}:view)+'</h2><span>'+units.length+' moduli · '+model.parts.length+' pannelli · '+layout.sheets.length+' fogli</span></div>'+
      '<p>Ingombro comprensivo di frontali, schiene, zoccoli e piani presenti. X da sinistra, Y dal pavimento, Z dal retro. Le file posteriori sono ruotate di 180°. Esclusi staffe e accessori sporgenti.</p>'+
      (model.coverExcess?'<p>'+esc(model.coverExcess.text)+' Quote riferite all’origine dei moduli e dei piani.</p>':'')+
      (floor.length?'<p>Fianchi a terra, fondo interno · '+esc(floor.join(', '))+'</p>':'')+
      table(['Modulo','Ingombro L × H × P','X','Y','Z','Pezzi','DOMINO','Cave','Fori',...(result.model.notches.length?['Scassi']:[])],group.map(u=>[u.id+(u.side==='rear'?' retro':''),size(u.q),fmt(u.x),fmt(u.y),fmt(u.z||0),u.model.parts.length,u.model.issues.length?'Sospesi':(u.sharedTenons??u.model.tenons.length),u.model.parts.filter(p=>p.groove).length,u.model.hardwareIssues.length?'Sospesi':u.model.holes.length,...(result.model.notches.length?[u.model.hardwareIssues.length?'Sospesi':u.model.notches.length]:[])]))+
      (model.sharedFrames?'<p>File DOMINO numerate sull’insieme. I passanti RP e i montanti MP sono pezzi unici. Ogni tassello è contato una sola volta.</p>':
        '<p>Il prefisso del pezzo identifica il modulo. Il numero della fila DOMINO è locale al modulo. Controlla ancoraggi, interferenze e giochi prima di lavorare.</p>')+
      (fasteningText(model.connectors)?'<p>Serraggio · '+esc(fasteningText(model.connectors))+'</p>':'')+
      (model.connectors?.missing.length?'<p class="sp-alert">Kit senza posizione · '+model.connectors.missing.length+'. Verifica prima di forare.</p>':'')+
      '<p>Tasselli previsti · '+esc(inventoryText(model.inventory)||'Nessuno')+'</p>'+
      (pending.length?'<p class="sp-alert">Scassi provvisori · '+pending.length+' dime da verificare prima del taglio. Vedi le schede degli scassi.</p>':'')+
      (model.fitIssues?.length?'<p class="sp-alert">Controlli di posa · '+model.fitIssues.length+' criticità da risolvere prima del taglio.</p>':'')+
      (model.hardwareIssues.length?'<p class="sp-alert">Forature sospese. '+esc(model.hardwareIssues[0])+'</p>':'')+
      (issues.length?'<p class="sp-alert">Ci sono giunzioni sospese. Apri i moduli segnalati prima di lavorare.</p>':''))
  }
  if(result.shared?.length||result.covers?.length||result.levels?.length||result.seats){
    const boards=[...(result.shared||[]),...result.covers,...result.levels]
    blocks.push('<div class="sp-title"><h2>Pezzi comuni e quote di posa</h2><span>Vista in pianta · mm</span></div>'+
      '<p>'+esc(sharedSummary(result))+'</p>'+planView(result)+
      (result.covers.length?'<h3>Coprizoccolo e telai</h3>'+planView(result,true):'')+
      (boards.length?table(['Pezzo','Descrizione','A × B × s','X','Y','Z'],boards.map(o=>[o.id,o.name,[o.a,o.b,o.t].map(fmt).join(' × '),fmt(o.xyz[0]),fmt(o.xyz[1]),fmt(o.xyz[2]+model.D)])):'')+
      '<p>Controlla rientri, clip, ante, portata e appoggi. La pianta mostra gli ingombri a frontali chiusi. Verifica passaggi e spazio per le sedute sul posto.</p>')
  }
  blocks.push(...shopFloorPages(model,layout,result.worktops))
  const wall=units.filter(u=>u.model.mount)
  for(let i=0;i<wall.length;i+=12){
    const rows=wall.slice(i,i+12).map(u=>{
      const a=u.model.mount
      return [u.id,a.mode==='cleat'?'L2 · 45°':'Binario',fmt(u.x+a.margin),fmt(u.x+a.margin+a.span),
        fmt(u.top-a.top),fmt(a.span),fmt(a.lift)]
    })
    blocks.push('<div class="sp-title"><h2>Posa dei pensili</h2><span>Parete vista di fronte · mm</span></div>'+
      '<p>X dal bordo sinistro della composizione. Y dal pavimento al punto più alto del listello a muro L2 o del binario. Per i fori usa la tavola di posa del singolo modulo.</p>'+
      table(['Modulo','Sistema','X iniziale','X finale','Y superiore','Lunghezza','Sollevamento'],rows)+
      '<p>Verifica gli spazi liberi sopra ogni modulo, la parete, la ferramenta, gli ancoraggi e il dispositivo antisgancio. La portata non è calcolata.</p>')
  }
  const supported=units.filter(u=>u.model.parts.some(o=>o.support))
  for(let i=0;i<supported.length;i+=6){
    const rows=supported.slice(i,i+6).map(u=>{
      const braces=u.model.parts.filter(o=>o.support)
      return [u.id,braces.length,braces.map(o=>o.id+' · '+fmt(o.centerX)).join(' / ')]
    })
    blocks.push('<div class="sp-title"><h2>Traversi di rinforzo dello zoccolo</h2><span>Quote locali · mm</span></div>'+
      '<p>Parti dal bordo esterno sinistro di ogni mobile. I traversi di rinforzo collegano le traverse sotto il fondo B1.</p>'+
      table(['Modulo','Pezzi','Assi da sinistra'],rows))
  }
  const sheets=new Map()
  layout.sheets.forEach((s,i)=>s.items.forEach(o=>sheets.set(o.id,i+1)))
  for(let i=0;i<model.parts.length;i+=25){
    const rows=model.parts.slice(i,i+25).map(o=>[o.id,o.name,fmt(cutSize(o).a),fmt(cutSize(o).b),fmt(o.t),o.material+(o.finishNote?' · '+o.finishNote:''),o.grain?'Su A':'Libera',sheets.get(o.id)])
    blocks.push('<div class="sp-title"><h2>Distinta di taglio</h2><span>Taglio in mm · spessore dei bordi già sottratto</span></div>'+
      table(['Codice','Pannello','A','B','Sp.','Materiale','Vena','Foglio'],rows))
  }
  layout.sheets.forEach((s,i)=>blocks.push(...sheetPages(s,i+1,layout.sheets.length,stock)))
  return pages(view.name,blocks)
}

// Copia autonoma del piano, leggibile sul banco anche senza Incastro.
export function kitchenSheets(result){
  const title=esc(result.view.name)+' · Taglio congiunto'
  return `<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${title}</title><style>
    *{box-sizing:border-box}body{margin:0;color:#153043;background:#e7ecef;font:9pt/1.24 system-ui,sans-serif;font-variant-numeric:tabular-nums}
    article{background:#fff;max-width:210mm;padding:11mm;margin:5mm auto}
    .sp-head,.sp-title{display:flex;align-items:baseline;justify-content:space-between;gap:4mm;color:#476071;font-size:8.5pt}
    .sp-head{border-bottom:.45mm solid #153043;padding-bottom:2mm}
    .sp-head strong{font-size:14pt;color:#153043}
    .sp-head span:first-of-type{flex:1;overflow-wrap:anywhere}
    .sp-head span:last-of-type,.sp-items span{white-space:nowrap}
    .sp-title{margin:4mm 0 1.5mm}
    h2,h3{margin:0;color:#153043;line-height:1.2;break-after:avoid}h2{font-size:13pt}h3{font-size:10.5pt;margin:3mm 0 1mm}
    p{margin:1mm 0}.sp-alert{border-left:1mm solid #ad4c1a;background:#fff1df;padding:2mm}.sp-small{color:#476071;font-size:8pt}
    svg.im-plan{width:90%;height:auto;max-height:68mm;display:block;margin:2mm auto}
    table{width:100%;border-collapse:collapse;margin:1mm 0 2mm;font-size:8.4pt;line-height:1.14}
    tr{break-inside:avoid}th,td{padding:.8mm 1.2mm;text-align:left;border-bottom:.18mm solid #ccd7db}
    th{white-space:nowrap;background:#edf5f4;font-weight:600;border-color:#91a5ae}
    .sp-check span{border:.22mm solid #476071;width:2.8mm;height:2.8mm;display:block}
    .sp-drawing svg{display:block;width:100%;max-height:var(--drawing-height);height:auto;margin:1.5mm auto}
    @media screen and (max-width:740px){article{min-width:690px;padding:7mm}}
    @page{size:A4 portrait;margin:11mm}
    @media print{body{background:white;print-color-adjust:exact;-webkit-print-color-adjust:exact}article{padding:0;margin:0}article+article{break-before:page}}
    </style><body><main>${kitchenBook(result)}</main></body></html>`
}
