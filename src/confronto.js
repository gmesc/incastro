import {isHanging} from './sospensioni.js'
import {loadCaption,loadNotes,loadAction,shelfLoad} from './misure.js'
import {fleetDefaults} from './parco.js'
import {sizesFor,inventoryText} from './domino.js'
import {esc} from './shop-dati.js'
import {fmt,mats,round,stockOf,design,channel,floorSides,bottomMount} from './mobile.js'
import {priorities,fitName,bottomName} from './assistente.js'
import {kerfText,sawNames} from './seghe.js'
import {sectionFit} from './officina.js'
import {openCase,isCradle} from './incasso.js'
import {supportTable} from './appoggi.js'

import {franchi} from './misure.js'
import {projectComparison,projectComparisonFields,projectRows,projectDetails} from './verifiche-famiglie.js'
const number=(n,digits=1)=>fmt(Math.round(n*10**digits)/10**digits)
const minutes=n=>number(n)+' min'
const mm=v=>v==null?'—':v>0&&v<.001?'&lt;0,001 mm':fmt(v)+' mm'
const sq=v=>number(v,3)+' m²'
const signed=(n,fn)=>Math.abs(n)<.0005?'Invariato':(n>0?'+':'−')+fn(Math.abs(n))
import {backName,insetOf} from './schiena.js'
const state={ready:'Confrontabile',review:'Da verificare',excluded:'Esclusa'}
function headFit(q){
  if(q.builtin?.kind==='dishwasher')return 'Solo frontale'
  if(isCradle(q.builtin))return 'Traverse · fondo '+bottomName(q).toLowerCase()
  if(floorSides(q))return 'Fianchi a pavimento · '+(q.topFit==='cover'?'cielo intero':'cielo interno')
  return q.bottomFit===q.topFit?(q.topFit==='cover'?'Fondo e cielo interi':'Fondo e cielo interni'):
    q.bottomFit==='cover'?'Solo fondo intero':'Solo cielo intero'
}
const brief=o=>headFit(o.q)+' · '+mm(o.q.t)+' · '+(o.q.back?'schiena '+backName(o.q).toLowerCase():'senza schiena')+
  ' · '+sawNames[o.q.stock.saw]+(o.bay?' · divisorio nel vano '+o.bay:'')
const choicesText=o=>o.q.t+' mm · '+backName(o.q)+(o.split?' · +1 divisorio':'')
function front(o){
  const {q}=o,m=design(q),stroke=Math.max(q.w,q.h)/170
  const visible=m.parts.filter(a=>a.role!=='door'&&a.role!=='back'&&a.role!=='cleat'&&(a.role!=='base'||a.id==='Z1'))
  return '<svg viewBox="'+[-stroke,-stroke,q.w+2*stroke,q.h+2*stroke].join(' ')+'" role="img" aria-label="Struttura frontale della proposta senza ante">'+
    '<rect width="'+q.w+'" y="0" height="'+(q.h-q.base)+'" fill="'+(q.back?'#faf2e6':'#fff')+'"/>'+
    visible.map(a=>{
      const [x,y]=a.xyz,[w,h]=a.size
      const added=o.bay&&a.id==='D'+o.bay
      const fill=added?'#0ea5e9':a.role==='side'||a.role==='divider'?'#ddd':'#e9bf84'
      return '<rect x="'+x+'" y="'+(q.h-y-h)+'" width="'+w+'" height="'+h+'" fill="'+fill+'" stroke="'+(added?'#0ea5e9':'#715c42')+'" stroke-width="'+(added?stroke*2:stroke)+'"/>'
    }).join('')+'</svg>'
}
function changes(r,c){
  const a=r.q,b=c.q,out=[]
  if(r.bay)out.push('Dividi il vano '+r.bay)
  if(a.t!==b.t)out.push('corpo da '+mm(a.t))
  if(bottomMount(a)!==bottomMount(b))out.push('fondo '+bottomName(a).toLowerCase())
  if(a.topFit!==b.topFit)out.push('cielo '+fitName[a.topFit].toLowerCase())
  if(a.back!==b.back||a.backMode!==b.backMode||insetOf(a)!==insetOf(b)||a.backEnd!==b.backEnd)out.push('schiena '+backName(a).toLowerCase())
  if(a.stock.saw!==b.stock.saw)out.push('taglio con '+sawNames[a.stock.saw])
  const text=out.join(' · ')
  return text?text[0].toUpperCase()+text.slice(1):'Mantieni la soluzione attuale'
}
const show=(o,act,button='Esamina',cls='link')=>act('reviewChoice',button,button==='Esamina'?'right':null,cls,'data-index="'+o.id+'"')
const apply=(o,act)=>act('applyChoice',o.status==='review'?'Applica con avvisi':'Applica soluzione',o.status==='review'?'warning':'check',o.status==='review'?'outline above':'primary','data-index="'+o.id+'"')
const options=(header,html,open=false)=>'<details class="rates"'+(open?' open':'')+'><summary>'+header+'</summary><div>'+html+'</div></details>'

export function assistantFields(p,ui){
  if(p.family)return projectComparisonFields(p,ui)
  const {act,field,select,toggle,section}=ui
  const r=p.estimate,c=(key,title,unit='CHF')=>field('estimate.'+key,title,r[key],'',unit)
  const flag=(k,label)=>toggle('estimate.'+k,label,r[k])
  return section('Obiettivo','<div class="fits">'+select('estimate.priority','Priorità',r.priority,Object.entries(priorities))+'</div>'+
    '<p class="note">Ingombro esterno, materiale e carico restano invariati.</p>')+
    section('Varianti',(p.builtin?.kind==='dishwasher'||isCradle(p.builtin)&&floorSides(p)?'':flag('fits',isCradle(p.builtin)?'Montaggio fondo':floorSides(p)?'Montaggio cielo':'Fondo e cielo'))+
      (floorSides(p)?'<p class="note">Con i fianchi a pavimento il fondo resta tra i fianchi in tutte le varianti.</p>':'')+
      (openCase(p.builtin)?'<p class="note">Retro aperto per gli impianti.</p>':isHanging(p)?'<p class="note">Schiena in scanalatura per la sospensione.</p>':flag('backs',p.back?'Montaggio schiena':'Aggiungi una schiena'))+
      (!openCase(p.builtin)&&!p.back&&r.backs?c('backT','Schiena proposta','mm'):'')+
      flag('saws','Confronta le seghe')+flag('thickness','Secondo spessore')+
      (r.thickness?c('altT','Spessore B','mm'):'')+(p.builtin?'':flag('split','Divisorio aggiuntivo'))+
      (!p.builtin&&r.split?'<p class="note">Divide il vano più largo con ripiani, senza cassetti e con zero o due ante. Ogni nuovo ripiano riceve il carico scelto.</p>':''))+
    options('Prezzi di laboratorio',c('bodyPrice','Foglio '+mm(p.t))+(r.thickness?c('altPrice','Foglio B'):'')+
      c('backPrice','Foglio schiena')+c('dowelPrice','Un DOMINO')+c('backFix','Fissaggi schiena')+c('extras','Altre spese')+c('rate','Manodopera','CHF/h')+
      '<p class="note">Valori in CHF per foglio intero. Per i vecchi progetti verifica gli importi, che restano invariati. Il prezzo del corpo prevale a parità di spessore. I fissaggi sono per la schiena applicata.</p>',true)+
    options('Ante e cassetti',c('hingePrice','Cerniera con basetta')+c('slidePrice','Coppia di guide')+c('otherPrice','Altri spessori per foglio')+c('drill','Tempo per foro','min')+c('notch','Tempo per scasso','min')+
      '<p class="note">I prezzi dei profili attivi prevalgono su queste tariffe. Fogli raggruppati per spessore. Si applicano prima i prezzi di corpo e schiena, poi quello degli altri spessori.</p>')+
    options('Tasselli e frese DOMINO',sizesFor(p.domino).map(o=>c('price'+o.key,o.label+' mm')).join('')+c('cutter','Cambio fresa','min')+
      '<p class="note">Con 0 si usa il prezzo generale per tassello. I formati con lo stesso diametro condividono la fresa. La stima raggruppa le lavorazioni per diametro.</p>'+act('toJoint','Giunti e frese disponibili','joint','link'))+
    options('Tempi di lavoro',[['setup','Preparazione per utensile'],['tsc','TSC per taglio'],['dewalt','DWE per taglio'],['csc','CSC per taglio'],
      ['transfer','Cambio sega'],['mortise','DF 500 per mortasa'],['channel','OF per cava'],['fitBack','Posa schiena'],['sanding','ETS per pannello'],['assembly','Montaggio per pezzo']]
      .map(([k,t])=>c(k,t,'min')).join('')+field('fleet.xlTime','DF 700 per mortasa',p.fleet?.xlTime??fleetDefaults().xlTime,'','min')+'<p class="note">Inserisci tempi medi comprensivi di posizionamento. Per escludere la levigatura imposta 0.</p>')+
    options('Taglio e recupero',c('offcut','Lato minimo avanzo','mm')+c('rail','TSC utile','mm')+
      c('fence','Guida DWE','mm')+c('cross','Trasversale DWE','mm')+c('benchMax','Al banco fino a','mm')+field('stock.tsc','Solco TSC',p.stock.tsc)+field('stock.dewalt','Solco DWE',p.stock.dewalt)+
      '<p class="note">TSC a 0 se la corsa utile sul binario è da verificare. Al banco usa il limite effettivo della guida, fino a 825 mm.</p>'+
      '<p class="note">Al banco fino a indica il lato massimo della sezione da spostare sul banco. Inserisci a parte la corsa trasversale verificata. Con 0 la modalità mista assegna questi tagli alla TSC.</p>'+act('toCut','Formato e rifilo','cut','link'))+
    options('Carico e materiale',field('load.kg','Carico per ripiano',p.load.kg,'','kg')+
      '<div class="fits">'+select('load.mode','Carico',p.load.mode,[['uniform','Distribuito'],['center','Al centro']])+'</div>'+
      field('load.limit','Freccia obiettivo',p.load.limit)+field('load.E','Modulo E',p.load.E,'','MPa')+
      field('load.rho','Densità',p.load.rho,'','kg/m³')+loadAction(p,act)+act('toAnalysis','Analisi del mobile','chart','link'))+
    section('',act('costMethod','Come confronto i progetti','help','link'))
}

const metrics=[
  ['sag','Freccia max',mm],['cost','Costo stimato',franchi],['waste','Sfrido perso',sq],['effort','Lavoro',minutes]
]
function preview(r,c){
  const ready=c.status!=='excluded'
  return '<div class="metrics">'+metrics.map(([k,label,format])=>{
    const comparable=ready&&r[k]!=null&&c[k]!=null
    const delta=comparable?round(r[k]-c[k]):0
    const note=r.current?(k==='sag'?(r.sag==null?'Senza ripiani':'Obiettivo '+mm(r.q.load.limit)):
      k==='cost'?(r.sheets===1?'1 foglio intero':r.sheets+' fogli interi'):k==='waste'?sq(r.material.recoverable)+' recuperabili':r.passes+' tagli con rifili')
      :comparable?signed(delta,format):'—'
    return '<div><small>'+label+'</small><b>'+format(r[k])+'</b><small class="'+(delta<0?'gain':delta>0?'above':'')+'">'+note+'</small></div>'
  }).join('')+'</div>'
}

function rationale(result){
  const {current:c,recommended:r,active,rows}=result
  if(!r)return 'Rivedi le cause indicate nelle righe. Una variante fuori formato o con giunti impossibili non ha un costo confrontabile.'
  if(r.bay&&c.lights&&c.sag>c.q.load.limit&&r.sag<=r.q.load.limit)
    return 'Da '+mm(c.lights[r.bay-1])+' a due luci di '+mm(r.lights[r.bay-1])+' e '+mm(r.lights[r.bay])+'. Con '+loadCaption(r.q)+' la freccia rientra nell’obiettivo di '+mm(r.q.load.limit)+'.'
  const priority=c.q.estimate.priority
  if(r.support.missing===0&&c.support?.missing&&r.covered&&r.changes===1)
    return 'I fianchi poggerebbero sul fondo. Con il montaggio attuale non toccano lo zoccolo arretrato. Verifica lo sbalzo del fondo sui lati.'
  if(!active.length)return 'Le soluzioni confrontabili hanno gli stessi valori nei criteri calcolati. A parità di risultato, considero gli appoggi dei fianchi e il numero di modifiche.'
  let text={balance:'Miglior compromesso fra flessione, costo, materiale perso e minuti di lavoro.',
    stiff:r.sag==null?'Nessun ripiano da verificare. Uso gli altri criteri.':'Minore flessione iniziale del ripiano più sollecitato.',
    cost:'Costo totale più basso fra le soluzioni confrontabili.',waste:'Perdita di materiale più bassa, esclusi i ritagli riutilizzabili.',
    easy:'Tempo di lavoro più breve, comprese le preparazioni.'}[priority]
  if(r.current){
    const stronger=rows.filter(o=>o.status==='ready'&&o.sag!=null&&o.sag<c.sag-.001)
      .sort((a,b)=>a.sag-b.sag||a.cost-b.cost)[0]
    if(stronger)text+=' La variante più rigida arriva a '+mm(stronger.sag)+' ('+signed(stronger.cost-c.cost,franchi)+').'
  }else if(c.status!=='ready')text+=' La versione attuale richiede verifiche.'
  else text+=' Le differenze si riferiscono al progetto attuale.'
  return text
}

export function assistantPage(p,result,filter,ui){
  if(p.family)return projectComparison(p,result,ui)
  const {act,iconAct,printTools,cell,multi,table,warn}=ui
  const {current:c,recommended:r,rows}=result
  const ok=rows.filter(o=>o.status==='ready'),review=rows.filter(o=>o.status!=='ready')
  const efficient=ok.filter(o=>o.efficient)
  const sets={all:rows,ready:ok,efficient,review}
  if(!sets[filter]?.length)filter='all'
  const list=sets[filter].slice()
  // Mantieni il riferimento vicino alla proposta anche dopo aver cambiato ordine.
  if(list.includes(c)&&c!==r&&filter==='all')list.splice(r?1:0,0,...list.splice(list.indexOf(c),1))
  const tools=iconAct('settings','Parametri','settings','outline mobileOnly')+
    iconAct('costMethod','Metodo di confronto','help','outline')+
    printTools(act('comparisonCSV','CSV','download','outline','title="Scarica confronto CSV"'),'printComparison','Stampa confronto')
  let html='<div class="head"><div><h1>Assistente costruttivo</h1><p>'+ok.length+' di '+rows.length+' soluzioni confrontabili · '+
    loadCaption(p)+' · '+esc(c.materialLabel||mats[p.mat][0])+'</p></div><div>'+tools+'</div></div>'
  html+='<div class="card proposal"><div class="advice">'+(r?front(r):'')+
    '<div><div class="choiceLabel">'+(r?'Consiglio':'Da verificare')+' · '+priorities[p.estimate.priority]+'</div>'+
    '<h2>'+(r?changes(r,c):'Nessuna soluzione soddisfa tutti i controlli')+'</h2><p>'+rationale(result)+'</p></div>'+
    (r?show(r,act,r.current?'Dettagli':'Valuta proposta','primary'):act('toAnalysis','Apri analisi','chart','outline'))+'</div>'+
    (r?preview(r,c):warn(c.reason||c.cautions.join(' ')))+'</div>'
  html+='<div class="criteria"><p>Prezzi e tempi modificabili, inizialmente di esempio. La freccia riguarda i ripiani. Controlla anche appoggi, giunti e stabilità.</p>'+act('toAnalysis','Analisi del mobile','chart','link')+'</div>'
  const labels={all:'Tutte',ready:'Confrontabili',efficient:'Più efficienti',review:'Con avvisi'}
  html+='<div class="filterbar segments" role="group" aria-label="Filtra soluzioni">'+multi(Object.entries(sets),([k,arr])=>act('filterChoices',labels[k]+' <span>'+arr.length+'</span>',null,'',
    'data-filter="'+k+'" aria-pressed="'+(filter===k)+'" '+(!arr.length?'disabled':'')))+'</div>'
  html+='<div class="card alternatives">'+table(['Montaggio e schiena','Sega','Freccia','Costo','Sfrido','Lavoro',''],multi(list,o=>{
    const q=o.q,status=o===r?'Consigliata':o.current?'Attuale':o.status==='ready'?'':state[o.status]
    const thumb='<div class="choiceId">'+sectionFit(q.topFit,bottomMount(q),floorSides(q))+'<div><b>'+headFit(q)+'</b><small>'+choicesText(o).replace('.',',')+'</small>'+
      (status?'<small class="'+(o.status==='ready'?'gain':'above')+'">'+(o.current&&o===r?'Attuale · ':'')+status+'</small>':'')+'</div></div>'
    const details=o.status==='excluded'?'<td colspan="4" class="exclusion">'+o.reason+'</td>':
      cell('<span class="'+(o.sag>p.load.limit?'above':'')+'">'+mm(o.sag)+'</span>')+cell('<b>'+franchi(o.cost)+'</b>')+cell(sq(o.waste))+cell(minutes(o.minutes))
    return '<tr data-choice="'+o.id+'" class="'+(o===r?'chosen':'')+'">'+cell(thumb)+cell(sawNames[q.stock.saw]+(['mixed','compact'].includes(q.stock.saw)&&!o.runs?.csc&&o.runs?.dewalt===0?'<small class="onlySaw">Solo TSC usata</small>':''))+
      details+cell(show(o,act))+'</tr>'
  }))+'</div>'
  return html+'<p class="note">Un piano geometricamente possibile richiede sempre il controllo delle singole lavorazioni. '+(p.method==='none'?'Giunti della scocca esclusi. Aggiungi i costi dei fissaggi previsti. ':'')+'Gli avanzi contano come recuperabili con entrambi i lati da '+mm(p.estimate.offcut)+'.</p>'
}

function balanceBar(o){
  const a=o.material
  const portions=[['Pezzi',a.parts,'#111111'],['Recupero',a.recoverable,'#888'],['Ritagli piccoli',a.small,'#d19e66'],['Lama',a.kerf,'#9e6141'],['Rifili',a.trim,'#794835']]
  return '<div class="balancebar" aria-hidden="true">'+portions.map(([,n,color])=>'<i style="width:'+n*100/a.gross+'%;background:'+color+'"></i>').join('')+
    '</div><div class="balancekey">'+portions.map(([k,n,color])=>'<span><i style="background:'+color+'"></i>'+k+' <b>'+sq(n)+'</b></span>').join('')+'</div>'
}
export function assistantDetails(o,c,ui){
  if(o.q.family)return projectDetails(o,ui)
  const {act,iconAct,table,cell,multi,warn}=ui
  const p=o.q,r=p.estimate,usable=c.status!=='excluded'
  const detail=brief(o)
  if(o.status==='excluded')return '<p>'+detail+'</p>'+warn(o.reason)+'<p>Variante esclusa dal confronto economico e dalla raccomandazione.</p>'
  const body='<h3>Spazio utile e robustezza</h3>'+
    '<p>Luci dei vani '+o.lights.map(fmt).join(' / ')+' mm · altezza interna '+mm(o.insideH)+' · profondità '+mm(o.innerD)+
    (o.side==null?'. Vano libero senza cassa.':'. Fianchi '+mm(o.side)+'.')+(o.bay?' Il vano '+o.bay+' diventa due vani, ciascuno con il carico indicato per ripiano.':'')+'</p>'+
    (usable&&!o.current?'<p>Attualmente '+c.lights.map(fmt).join(' / ')+' mm di luce, '+mm(c.insideH)+' di altezza interna e '+mm(c.innerD)+' di profondità.</p>':'')+
    '<p>'+(o.worst.length?'Freccia massima su '+o.worst.join(', ')+', con '+fmt(shelfLoad(p,o.worst[0]).kg)+' kg '+(p.load.mode==='center'?'al centro':'distribuiti')+' più peso proprio. ':'Nessun ripiano. ')+
    (o.side==null?'Verifica gli appoggi adiacenti.':floorSides(p)?'I fianchi formano i lati dello zoccolo.':'L’appoggio dei fianchi '+(o.covered?'è sulla faccia superiore del fondo.':'è esterno al fondo. Controlla come il fondo trasferisce il carico ai fianchi.'))+'</p>'+
    (o.remaining!==null?'<p>Residuo sotto la cava '+mm(o.remaining)+' · lembo posteriore '+mm(channel(p).offset)+' · presa centrata '+mm(p.groove.depth-p.groove.play/2)+'.</p>':'')+
    '<p>'+o.notes.filter(n=>['Squadratura','Materiale attorno alla scanalatura','Accoppiamento della schiena'].includes(n.head)).map(n=>n.body).join(' ')+'</p>'+
    '<p>Questa stima non determina portata, resistenza delle giunzioni, stabilità o ancoraggi.</p>'+
    supportTable(p,o.support,{multi,cell,table})
  const tools='<h3>Sequenza e attrezzatura</h3><p>'+o.parts+' pannelli · '+o.cuts+' tagli di divisione + '+o.trimCuts+' rifili · '+kerfText(stockOf(p))+'. '+
    (o.runs.tsc?'TSC più lunga '+mm(o.longest)+(r.rail?' su '+mm(r.rail)+' utili. ':' con corsa del binario da verificare. '):'')+
    (o.maxStop?'Quota longitudinale massima al banco '+mm(o.maxStop)+' · riferimento guida '+mm(r.fence)+'. ':'')+
    (o.maxCross?'Trasversali al banco con riscontro dedicato · corsa massima '+mm(o.maxCross)+'. ':'')+
    (['mixed','compact'].includes(p.stock.saw)&&!o.runs.csc&&!o.runs.dewalt?'Nessuna passata assegnata al banco. ':'')+
    'Verifica verso, guida e appoggio di ogni pezzo.</p>'+
    (o.hardware.length?'<p><b>DOMINO</b> · '+o.hardware.map(h=>h.n+' da '+h.label+' mm a '+fmt(h.unit)+' CHF').join(' · ')+'.</p>':'')+
    (o.channels?'<p>OF 1400 · '+number(o.channelLength,3)+' m di cave. '+(p.groove.bit<p.back+p.groove.clearance?'Serve l’allargamento della sede. ':'')+'Nel tempo per cava considera tutte le passate necessarie.</p>':'')+
    table(['Operazione','Quantità','Tempo'],multi(o.tools,t=>'<tr>'+cell(t.name)+cell(t.count+' '+t.unit)+cell(minutes(t.minutes))+'</tr>')+
      '<tr>'+cell('Preparazione')+cell(o.tools.length+' utensili')+cell(minutes(o.time.setup))+'</tr>'+
      (o.cutterChanges?'<tr>'+cell('Cambio fresa DOMINO')+cell(o.cutterChanges)+cell(minutes(o.time.cutter))+'</tr>':'')+
      (o.transfers?'<tr>'+cell('Cambio sega')+cell(o.transfers)+cell(minutes(o.time.transfer))+'</tr>':'')+
      '<tr>'+cell('Montaggio e schiena')+cell(o.parts+' pezzi')+cell(minutes(o.time.assembly+o.time.fitBack))+'</tr>')+
    (!p.method||p.method==='none'?'<p>Giunti della scocca esclusi. Preventiva separatamente il sistema di fissaggio.</p>':'')
  const cost='<h3>Preventivo indicativo</h3>'+
    table(['Voce','Attuale','In esame'],multi([['body','Corpo · '+o.body+(o.body===1?' foglio':' fogli')],['back','Schiena · '+o.backSheets+(o.backSheets===1?' foglio dedicato':' fogli dedicati')],
      ['other','Altri spessori · '+o.otherSheets+' fogli'],['hinges','Cerniere con basetta · '+o.hinges],['slides','Coppie di guide · '+o.slidePairs],
      ['dowels','DOMINO · '+o.dowels+' tasselli'],['fixing','Fissaggi schiena'],['extras','Altre spese'],['labour','Manodopera · '+franchi(r.rate)+'/h']],
      ([k,label])=>'<tr>'+cell(label)+cell(usable?franchi(c.prices[k]):'—')+cell(franchi(o.prices[k]))+'</tr>')+
      '<tr>'+cell('<b>Totale</b>')+cell(franchi(c.cost))+cell('<b>'+franchi(o.cost)+'</b>')+'</tr>')+
    '<p>Prezzi e tempi iniziali di esempio. Aggiungi altra ferramenta, finitura, altri consumabili ed eventuali lavorazioni extra.</p>'
  const stock='<h3>Utilizzo di '+sq(o.material.gross)+' di pannelli</h3>'+balanceBar(o)+
    '<p>Resa '+number(o.yield*100)+'% · '+o.material.count+' avanzi con entrambi i lati da '+mm(r.offcut)+'. Il costo considera i fogli interi.</p>'
  return '<div class="decision"><p>'+detail+'</p>'+preview(o,c)+
    (o.cautions.length?warn(o.cautions.join(' ')):'')+body+cost+stock+tools+
    '<div class="decisionButtons">'+iconAct('printComparison','Stampa confronto','print','outline')+iconAct('close','Chiudi','close','outline')+
    (o.current?act('currentCuts','Piano di taglio','cut','primary'):apply(o,act))+'</div></div>'
}

export function comparisonMethod(){
  return '<p>Ogni riga ricalcola pannelli, sequenza di taglio, mortase, cave e fori della ferramenta. Restano fissi dimensioni esterne, materiale, carico per ripiano, fogli e verso della vena. Spessori e vani possono cambiare solo se attivi le relative opzioni.</p>'+
    '<h3>Prima i controlli</h3><p>Le soluzioni con pezzi fuori formato o giunti non calcolabili o forature sospese sono escluse. Freccia oltre l’obiettivo, schiena assente, cave critiche e limiti di taglio superati richiedono verifica. La guida DWE è confrontata con la quota longitudinale. Le corse parallele a Y o al lato corto della sezione sono trattate come trasversali con un limite separato. TSC a 0 lascia la lunghezza utile da controllare.</p>'+
    '<p>Con TSC + DWE assegno rifili e prima divisione alla TSC. Per le sezioni successive confronto lato massimo, guida e spazio per il solco della DWE. Uso la lama assegnata per calcolare ogni residuo, il tempo e il cambio sega.</p>'+
    '<h3>Come scelgo</h3><p>Una priorità specifica cerca il valore minimo di quel criterio. Equilibrio dà lo stesso peso alle differenze dal minimo, divise per il massimo osservato per costo, sfrido e tempo. Per la freccia uso l’obiettivo impostato. Ignoro i criteri assenti o invariati. A parità di risultato considero equilibrio, costo, tempo, fianchi privi di appoggio diretto e infine numero di modifiche.</p>'+
    '<p>Il filtro Più efficienti mostra le alternative per cui è impossibile migliorare un criterio senza peggiorarne un altro tra le soluzioni confrontabili.</p>'+
    '<h3>Che cosa misuro</h3><p>Rigidezza usa la freccia iniziale massima dei ripiani. In Analisi trovi il modello di calcolo. Verifica anche resistenza dei giunti, deformazione nel tempo, stabilità, parete e ancoraggi.</p>'+
    '<p>Costo somma fogli interi per spessore, tasselli, cerniere con basetta, coppie di guide, fissaggi della schiena applicata, extra e minuti di lavoro alla tariffa indicata. Sfrido perso somma rifilo, solco e ritagli sotto soglia. Non sconto gli avanzi dal costo.</p>'+
    '<p>Facilità usa i minuti stimati, inclusi preparazione degli utensili, quattro rifili per foglio se previsti, tagli, due mortase per tassello, cambi fresa DOMINO tra diametri diversi, cave, levigatura, posa schiena e montaggio. Usa i tuoi tempi e controlla la fattibilità delle singole passate. Per una cava inserisci il tempo completo.</p>'
}

export function comparisonRows(result){
  if(result.current.q.family)return projectRows(result)
  const header=['ID','Stato','Attuale','Consiglio','Priorità','Fondo','Cielo','Schiena','Spessore schiena mm','Spessore corpo mm','Vano diviso','Sega','Solco TSC mm','Solco banco mm','Formati DOMINO mm','Cambi fresa DOMINO','Passate TSC','Passate banco','Cambi sega',
    'Obiettivo mm','Carico generale kg','Carichi singoli','Freccia max mm','Fianchi senza appoggio diretto','Reazioni dei ripiani N','Fogli','Pannelli','Tagli divisori','Rifili','Tasselli','Mortase','Scanalature','Cava m',
    'Pezzi m²','Recupero m²','Ritagli m²','Rifili m²','Lama m²','Sfrido perso m²','Minuti','Corpo CHF','Schiena CHF','Altri fogli CHF','Cerniere','Coppie guide','Fori','Cerniere CHF','Guide CHF','Tasselli CHF','Fissaggi CHF','Extra CHF','Lavoro CHF','Totale CHF','Note']
  return [header,...result.rows.map(o=>{
    const p=o.q,valid=o.status!=='excluded',a=o.material
    const start=[o.id,state[o.status],o.current?'Sì':'',o===result.recommended?'Sì':'',priorities[p.estimate.priority],
      p.builtin?.kind==='dishwasher'?'Assente':bottomName(p),openCase(p.builtin)?isCradle(p.builtin)?'Traverse':'Assente':fitName[p.topFit],backName(p),fmt(p.back),fmt(p.t),o.bay||'',sawNames[p.stock.saw],fmt(p.stock.tsc),fmt(p.stock.saw==='compact'?p.stock.csc:p.stock.dewalt),
      valid?inventoryText(o.hardware):'',valid?o.cutterChanges:'',valid?o.runs.tsc:'',valid?o.runs.csc??o.runs.dewalt:'',valid?o.transfers:'',fmt(p.load.limit),fmt(p.load.kg),loadNotes(p).join(' · ')]
    const end=valid?[o.sag,p.base?o.support.missing:null,o.support.total,o.sheets,o.parts,o.cuts,o.trimCuts,o.dowels,o.mortises,o.channels,o.channelLength,a.parts,a.recoverable,a.small,a.trim,a.kerf,a.waste,
      o.minutes,o.prices.body,o.prices.back,o.prices.other,o.hinges,o.slidePairs,o.bores,o.prices.hinges,o.prices.slides,o.prices.dowels,o.prices.fixing,o.prices.extras,o.prices.labour,o.cost].map(x=>x==null?'':fmt(x)):Array(header.length-start.length-1).fill('')
    return [...start,...end,o.reason||o.cautions?.join(' ')||'']
  })]
}
