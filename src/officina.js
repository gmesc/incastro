import {constructionLink,settingLink} from './rinvii.js'
import {spotLink} from './avvisi-modello.js'
import {routeLabel,backSeats} from './cave.js'
import {gripLabel,gripNote,toolsOf} from './prese.js'
import {esc} from './shop-dati.js'
import {isCradle,openCase} from './incasso.js'
import {isHanging} from './sospensioni.js'
import {loadAction,loadCaption} from './misure.js'
import {fmt,round,design,bottomMount,floorSides} from './mobile.js'
import {grooveSection} from './stampa.js'
import {shelfCheck,variants,observations} from './verifiche.js'
import {projectAnalysis,projectRouting,projectRoutingFields,projectCheckFields} from './verifiche-famiglie.js'
import {loadPath,supportTable} from './appoggi.js'
import {backOptions,insetOf,backHint,dominoMode} from './schiena.js'
import {backDetail,backCaption,passField} from './ingombri.js'

const fitOptions=[['between','Tra i fianchi'],['cover','A tutta larghezza']]
const nice=v=>v>0&&v<.001?'&lt; 0,001':fmt(v)
export function plinthControl(p,toggle,prefix=''){
  const on=floorSides(p)
  const note=!p.base?'Imposta l’altezza dello zoccolo per portare i fianchi a terra.':
    p.plinth?.rails===1?(on?'La traversa entra tra i due fianchi a terra.':'Zoccolo indipendente a H con due lati e una traversa centrale.'):
    on?'Fondo tra i fianchi a '+fmt(p.base)+' mm da terra. Traverse Z1 e Z2 lunghe '+fmt(p.w-2*p.t)+' mm.':
    'Zoccolo con quattro pezzi perimetrali. Inserisci 0 per escluderlo.'
  return toggle(prefix+'floorSides','Fianchi a terra',on,!p.base)+'<p class="note">'+note+'</p>'
}
export const floorBottomLabel='<div class="line"><span>Fondo B1</span><span>Tra i fianchi</span></div>'
export const sectionFit=(top,bottom,floor=false)=>{
  const bar=(x,y,w,h,c)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'" stroke="#715c42" stroke-width=".9"/>'
  const T=top==='cover',B=!floor&&bottom==='cover'
  return '<svg aria-hidden="true" width="55" height="46" viewBox="0 0 62 54">'+
    bar(T?3:10,3,T?56:42,7,'#edc592')+bar(B?3:10,floor?34:44,B?56:42,7,'#edc592')+
    (floor?bar(10,41,42,10,'#b99973'):'')+
    [3,52].map(x=>bar(x,T?10:3,7,48-(T?7:0)-(B?7:0),'#cbe1d6')).join('')+'</svg>'
}
export function construction(p,{select,act}){
  if(p.builtin?.kind==='dishwasher')return '<p class="note">Vano libero, senza cassa. Si taglia il solo frontale.</p>'
  if(isCradle(p.builtin))return '<p class="note">Traverse superiori fra i fianchi.</p>'+(floorSides(p)?floorBottomLabel:select('bottomFit','Fondo',bottomMount(p),fitOptions))+act('toAssist','Assistente costruttivo','chart','link')
  const floor=floorSides(p),bottom=bottomMount(p)
  const fits=select('topFit','Cielo C1',p.topFit,fitOptions)+(floor?floorBottomLabel:select('bottomFit','Fondo B1',bottom,fitOptions))
  if(p.mitres?.some(k=>/^[BC]1:F/.test(k)))return '<div class="fits">'+fits+
    '<p class="note">Queste impostazioni valgono sui lati a squadra. Sugli spigoli scelti a 45° entrambe le coste raggiungono la punta esterna.</p></div>'+
    act('toAssist','Assistente costruttivo','chart','link')
  return '<div class="fits">'+fits+
    '<div class="corners">'+sectionFit(p.topFit,bottom,floor)+'<small>'+(p.topFit==='cover'?'Il cielo copre i fianchi.':'I fianchi arrivano in alto.')+' '+(floor?'I fianchi formano i lati dello zoccolo.':bottom==='cover'?'I fianchi poggiano sul fondo.':'Il fondo entra tra i fianchi.')+'</small></div></div>'+act('toAssist','Assistente costruttivo','chart','link')
}
export function backType(p,{select,field,act},m){
  if(openCase(p.builtin))return '<p class="note">Retro aperto per gli impianti.</p>'
  const options=!p.builtin&&!isHanging(p)?[...backOptions,['smart','Smart · scegli i vani']]:backOptions
  const selector=isHanging(p)?'<p class="note">Schiena in scanalatura per la sospensione.</p>':
    '<div class="fits">'+select('backMode',p.smartBack?'Schiene':'Schiena S1',p.smartBack?'smart':p.back?p.backMode:'none',options)+'</div>'
  return selector+(p.smartBack?'<p class="note">'+esc(backCaption(p))+'</p>':p.back?field('back','Spessore schiena',p.back):'')+
    (p.backMode==='dominoInner'&&!p.smartBack?field('backInset','Rientro · 0 a filo',insetOf(p)):'')+
    (!p.builtin&&!isHanging(p)?act('smartBack',p.smartBack?'Modifica schiene smart':'Schiena smart per vani','layers','link'):'')+
    (p.back&&!p.smartBack?'<p class="note">'+backHint(p.backMode)+'</p>':'')+
    (dominoMode(p.backMode)?passField(p,select)+backDetail(p,m)+(m.issues.length?'<p class="note">'+esc(m.issues[0])+'</p>':'')+
      (p.smartBack?.manual||p.smartBack?.groups&&!p.smartBack.groups.some(g=>g.kind==='domino')?'':act('backJoints',p.smartBack?'Giunti delle schiene':'Giunti di S1','joint','link')):'')
}
export function grooveFields(p,ui,m){
  if(p.family)return projectRoutingFields(p,ui)
  const {act,section,field}=ui
  if(openCase(p.builtin))return section('Montaggio',constructionLink(p,act)+backType(p,ui,m))
  const back=settingLink(act,'build',isHanging(p)?'back':'backMode',p.smartBack?'Schiene smart':p.back?'Schiena · '+fmt(p.back)+' mm':'Aggiungi schiena')
  if(dominoMode(p.backMode))return section('Schiena',back)
  return section('Schiena',back+
    (p.backMode==='groove'?'<p class="note">Intervallo della cava misurato dal bordo posteriore del corpo.</p>':'<p class="note">Scegli In scanalatura per ricavare la sede sui quattro lati.</p>'))+
    section(p.backMode==='groove'?'Festool OF 1400':'Parametri proposti',field('groove.bit','Ø taglio fresa',p.groove.bit)+
     field('groove.offset',isHanging(p)?'Lembo minimo':'Margine dietro la cava',p.groove.offset)+field('groove.depth','Profondità cava',p.groove.depth)+
     field('groove.clearance','Gioco tra S1 e cava',p.groove.clearance)+
     '<p class="note">Il gioco sullo spessore si somma allo spessore reale della schiena.</p>')+
     section('Inserimento',field('groove.play','Gioco totale di S1',p.groove.play)+field('groove.relief','Dalla cava ai ripiani',p.groove.relief)+
     '<p class="note">Il gioco formato è totale per ogni dimensione. Il distacco si misura tra il bordo anteriore della cava e il retro di ripiani e divisori.</p>')+
     section('Montaggio',constructionLink(p,act))
}
export function groovePage(p,m,ui){
  const {act,heading,dims,table,cell,multi,warn}=ui
  const g=m.parts.find(o=>o.id==='B1')?.channel||m.groove
  const grips=m.parts.filter(o=>o.recess)
  let html=p.family?projectRouting(p,m,ui):heading(p.recess||m.sliding?.routed?'Fresatura del mobile':'Schiena del mobile',m.smart||m.sliding?.routed?'Sedi e schiene · Quote in mm':p.recess?'Prese e schiena · Quote in mm':dominoMode(p.backMode)?'Giunzioni DOMINO · Quote in mm':'Festool OF 1400 EBQ-Plus · Quote in mm')
  html+='<div class="card order"><div class="line"><h2>Dettagli costruttivi</h2>'+act('details','Maniglie, giunti e accessori','edit','outline')+
    (m.parts.some(o=>o.operations)?act('detailsCSV','CSV sagome','download','outline'):'')+'</div>'+
    (m.detailIssue?warn(esc(m.detailIssue)):'')+
    (m.parts.some(o=>o.operations)?table(['Pezzo','Dettaglio','Lavorazione · mm'],multi(m.parts.filter(o=>o.operations),o=>multi(o.operations,(op,i)=>'<tr>'+cell(act('drawing',o.id,null,'link','data-id="'+o.id+'" data-detail="'+i+'"'))+cell(esc(op.title))+cell(esc(op.note))+'</tr>'))):'')+'</div>'
  if(p.family)return html
  const routed=m.parts.filter(o=>o.routes?.length)
  if(routed.length)html+='<div class="card order"><h2>Fresature per pezzo e faccia</h2><p>Misura da sinistra sui ripiani e dal basso sui montanti, guardando il mobile dal fronte. Le quote si riferiscono alla sede finita.</p>'+
    table(['Pezzo','Sede e riferimenti in mm'],multi(routed,o=>'<tr>'+cell(act('drawing',o.id,null,'link','data-id="'+o.id+'" data-routes="1"'))+cell(o.routes.map(r=>esc(routeLabel(r))).join('<br>'))+'</tr>'))+'</div>'
  if(grips.length||m.recessIssues?.length){
    html+='<div class="card order"><div class="line"><h2>Prese fresate</h2>'+act('grip','Regola','edit','link')+'</div>'+
      multi(m.recessIssues||[],s=>warn(esc(s)))+
      (grips.length?table(['Tavola','Presa','Profilo e quote','Utensili di riferimento'],multi(grips,o=>{
        const r=o.recess
        return '<tr>'+cell(act('drawing',o.id,null,'link','data-id="'+o.id+'" data-grip="1"'))+cell(esc(gripLabel(r)))+
          cell(esc(gripNote(r).slice(gripLabel(r).length+3)+(r.through?'':' · residuo '+fmt(o.t-r.depth)+' mm')))+
          cell(esc(toolsOf(r).map(t=>t.title).join(' + ')))+'</tr>'
      }))+multi(grips.filter(o=>o.recessNote),o=>warn(esc(o.recessNote)))+
      '<p>Apri la tavola del pezzo per leggere la sezione. Verifica profilo, guida e ingombri su un campione dello stesso pannello.</p>':'')+'</div>'
  }
  if(openCase(p.builtin))return html+'<div class="card order"><h2>Vano aperto</h2><p>Questo modulo lascia libero il retro per i collegamenti. Non sono previste scanalature per la schiena.</p>'+act('toModel','Torna al modello','cube','link')+'</div>'
  if(!g){
    const back=m.parts.find(o=>o.id==='S1')
    if(m.smart)return html+'<div class="card order"><h2>'+backCaption(p)+'</h2>'+backDetail(p,m)+
      '<p>I riferimenti partono da sinistra e dal pavimento guardando il mobile dal fronte. Prova la chiusura e verifica la rigidità prima del montaggio definitivo.</p>'+
      (m.issues.length?warn(esc(m.issues[0])):'')+multi(m.smart.panels,s=>'<p>'+act('drawing','Tavola '+s.id,'ruler','link','data-id="'+s.id+'"')+
      ' · '+({groove:'In cava',domino:'DOMINO',manual:'Posa manuale'}[s.kind])+' · '+dims(s.w,s.h,s.t)+' mm · X '+fmt(s.x)+' · Y '+fmt(s.y)+' · '+s.edges.join(' / ')+'</p>')+
      (!m.smart.panels.some(a=>a.kind==='domino')?'':act('backJoints','Giunti delle schiene','joint','primary'))+'</div>'
    if(dominoMode(p.backMode))return html+'<div class="card order introGroove"><div><h2>'+backCaption(p)+'</h2>'+
      '<p>'+backHint(p.backMode)+'</p><p>Prova a secco · '+(p.backMode==='dominoInner'?'Prepara S1 durante la chiusura della cassa.':'Accosta S1 dal retro alla cassa in squadra.')+'</p>'+
      (m.issues.length?warn(esc(m.issues[0])):'')+act('backJoints','Giunti di S1','joint','primary')+
      act('drawing','Tavola S1','ruler','link','data-id="S1"')+'</div>'+backDetail(p,m)+'</div>'
    return html+'<div class="card order introGroove"><div><h2>'+(back?'Schiena applicata':'Schiena assente')+'</h2>'+
    '<p>'+(back?'S1 misura '+dims(...back.size)+' mm. ':'')+'Puoi inserire la schiena in quattro scanalature passanti su fianchi, cielo e fondo. Le misure esterne resteranno invariate.</p>'+
    act('enableGroove','Usa schiena in scanalatura','groove','primary')+
    '<p>I valori iniziali sono un esempio. Verifica lo spessore del pannello e il diametro della fresa.</p></div>'+
    (p.t>p.groove.depth?previewSection(p):'')+'</div>'
  }
  const needs=m.parts.filter(o=>o.groove)
  const face={sx:'Sinistra',dx:'Destra',sopra:'Superiore',sotto:'Inferiore'}
  const other={...p,backMode:'applied'}
  let applied
  try{applied=design(other)}catch{}
  const exposed=[]
  if(p.topFit==='between')exposed.push('in alto sui fianchi')
  else exposed.push('sui lati del cielo')
  if(bottomMount(p)==='between')exposed.push(floorSides(p)?'al piede dei fianchi, fino a terra':'in basso sui fianchi')
  else exposed.push('sui lati del fondo')
  const width=fmt(g.width),a=fmt(g.offset),b=fmt(g.offset+g.width)
  html+='<div class="card order"><div class="line"><h2>Sezione del fondo B1</h2>'+act('seeGroove','Esploso 3D','explode','link')+'</div>'+
   '<p>Faccia superiore del fondo · Misure dal retro, in millimetri</p>'+grooveSection(p,m)+
   '<div class="specs">'+multi([['Cava · L × P',dims(g.width,g.depth)],['Bordi dal retro',a+' – '+b],['Asse dal retro',fmt(g.offset+g.width/2)],['Residuo',fmt(p.t-g.depth)]],([label,n])=>'<div><small>'+label+'</small><b>'+n+' mm</b></div>')+'</div></div>'
  if(g.depth>p.t/2||g.offset<g.depth)html+=warn('Controlla la quantità di materiale sotto e dietro la cava. Valuta una profondità minore o un lembo posteriore maggiore.')
  html+='<div class="card order"><div class="line"><h2>Schiena S1 · '+dims(g.backW,g.backH,p.back)+' mm</h2>'+act('sheetPart','Vedi taglio','cut','link','data-id="S1"')+'</div>'+
   (needs.some(o=>o.channel?.depth!==undefined&&o.channel.depth!==m.groove.depth)?'<p>'+backSeats(g)+' Gioco totale di '+fmt(g.play)+' mm per direzione.</p>':'<p>Al vano interno di '+dims(p.w-2*p.t,m.H)+' mm si sommano due prese da '+fmt(g.depth)+' mm e si sottrae un gioco totale di '+fmt(g.play)+' mm su ciascuna dimensione. Presa centrata di '+fmt(g.depth-g.play/2)+' mm per lato.</p>')+
   '<p>Profondità del corpo <b>'+fmt(m.D)+' mm</b>. Profondità utile <b>'+fmt(m.innerD)+' mm</b>.'+(applied?' Con la schiena applicata sarebbe '+fmt(applied.D)+' mm.':'')+(m.parts.some(o=>o.role==='shelf'&&o.size[2]<m.innerD)?' Per i ripiani arretrati segui le profondità in distinta.':'')+'</p></div>'+
   '<div class="card order"><h2>Quattro scanalature passanti</h2><p>Canale da '+width+' mm per fresa Ø '+fmt(g.bit)+' mm. '+(g.bit<g.width?'La differenza tra cava e tagliente è '+fmt(g.width-g.bit)+' mm. Occorre allargare la sede.':'Il diametro nominale coincide con la cava.')+' Le quote descrivono il pezzo finito. Controlla la fresa montata, la guida e il gioco su uno scarto.</p>'+
   table(['Pezzo','Faccia interna','Lunghezza','Dal retro','Profondità'],multi(needs,o=>'<tr>'+cell(act('showPart',o.id+' · '+o.name,null,'link','data-id="'+o.id+'"'))+cell(face[o.groove.face])+cell(fmt(o.groove.length))+cell(a+' – '+b)+cell(fmt((o.channel||g).depth))+'</tr>'))+'</div>'+
   '<div class="card order"><h2>Prima di chiudere il corpo</h2><p>Prevedi l’inserimento della schiena prima dell’ultimo pannello. Verifica a secco il gioco e le diagonali. Le cave passanti restano visibili '+exposed.join(' e ')+'.</p>'+act('toJoint','Controlla i giunti DOMINO','joint','link')+'</div>'
  return html
}
function previewSection(p){
  const sample={...p,back:p.back||6,backMode:'groove'}
  try{
    const m=design(sample)
    return '<div>'+grooveSection(sample,m)+'<p class="note">Anteprima della sezione con la cava attiva</p></div>'
  }catch{return ''}
}
export function checkFields(p,ui){
  if(p.family)return projectCheckFields(p,ui)
  const {act,section,field,select}=ui
  const v=p.load
  return section('Carico per ripiano',field('load.kg','Carico utile',v.kg,'','kg')+
    '<div class="fits">'+select('load.mode','Carico',v.mode,[['uniform','Distribuito'],['center','Al centro']])+'</div>'+
    field('load.limit','Flessione obiettivo',v.limit)+
    '<p class="note">Il peso del ripiano viene aggiunto al carico utile. Il limite è un obiettivo personale.</p>'+loadAction(p,act))+
    section('Dati del pannello',field('load.E','Modulo E',v.E,'','MPa')+field('load.rho','Densità',v.rho,'','kg/m³')+
    '<p class="note">Il modulo E è comune a tutti i ripiani. La densità qui impostata vale quando manca quella della scheda Shop. Verifica i valori per il materiale e il verso di carico.</p>')+
    section('Montaggio',constructionLink(p,act))
}
export function analysisPage(p,m,layout,ui){
  if(p.family)return projectAnalysis(p,m,layout,ui)
  const {act,iconAct,table,cell,multi,warn}=ui
  const rows=shelfCheck(p,m),tips=observations(p,m,layout,rows)
  const choices=variants(p)
  const worst=rows[0]
  const caption={between:'Tra i fianchi',cover:'A tutta larghezza'}
  const links={cut:'toCut',model:'toModel',groove:'toGroove',joint:'toJoint'}
  let html='<div class="head"><div><h1>Analisi del mobile</h1><p>Confronto geometrico e stima della flessione iniziale</p></div><div>'+iconAct('settings','Impostazioni','settings','outline mobileOnly')+iconAct('toModel','Torna al modello','cube','outline')+'</div></div>'
  html+='<div class="card order"><h2>Flessione dei ripiani</h2>'
  if(!worst&&p.builtin)html+='<p>Il vano dell’apparecchio resta libero. Il calcolo di flessione dei ripiani non si applica agli appoggi degli incassi.</p>'
  else if(!worst)html+='<p>Il progetto non contiene ripiani. Aggiungine uno per stimarne la flessione.</p>'
  else{
    html+='<p>'+loadCaption(p)+' '+(p.load.mode==='center'?'al centro':'distribuiti')+', più il peso proprio. Modello semplificato di trave su due appoggi, anche per i ripiani fissi.</p>'+
      '<div class="result '+(worst.high?'above':'')+'"><strong>'+nice(worst.sag)+' mm</strong><span>Freccia massima stimata · obiettivo '+fmt(p.load.limit)+' mm</span></div>'+
      '<div data-deflection></div>'+
      '<p>Il confronto con 3 mm in più riguarda il solo ripiano, a parità di luce, profondità e carico utile.</p>'+
      table(['Ripiani','Luce di calcolo','Carico utile','Peso proprio','Freccia','Con +3 mm'],multi(rows,r=>'<tr>'+cell('<span class="ids">'+r.ids.join(' · ')+'</span>')+cell(fmt(r.part.a)+' mm')+cell(fmt(r.kg)+' kg')+cell(fmt(r.mass)+' kg'+(r.part.rho?'<br><small>'+fmt(r.part.rho)+' kg/m³ · Shop</small>':''))+cell('<b class="'+(r.high?'above':'')+'">'+nice(r.sag)+' mm</b>')+cell(nice(r.thicker)+' mm')+'</tr>'))
  }
  html+='</div><p class="note caveat">Simulazione indicativa con dati di esempio. Non determina la portata. Sono esclusi deformazione nel tempo, giunti, tenuta delle viti, stabilità e ancoraggi.</p>'
  html+='<div class="card order">'+supportTable(p,loadPath(p,m),{multi,cell,table})+'</div>'
  if(choices.length)html+='<div class="card order mountTable"><h2>Confronto dei montaggi</h2><p>Ingombro, vani e materiale restano uguali. Ogni riga ricalcola il piano con i fogli e la lama attuali. La scelta cambia anche i riferimenti DOMINO.</p>'+
    table(['Schema','Fondo','Cielo','Altezza fianchi','Fogli · tagli',''],multi(choices,q=>'<tr class="'+(q.current?'current':'')+'">'+cell(sectionFit(q.topFit,q.bottomFit,q.floorSides))+cell(caption[q.floorSides?'between':q.bottomFit])+cell(isCradle(p.builtin)?'Traverse':caption[q.topFit])+cell(fmt(q.side)+' mm')+cell(q.unplaced.length?'Fuori formato':q.sheets+' · '+q.cuts)+cell(q.current?'<b>Attuale</b>':act('variant','Applica',null,'link','data-top="'+q.topFit+'" data-bottom="'+q.bottomFit+'"'))+'</tr>'))+'</div>'
  html+='<div class="card order checks"><h2>Controlli di costruzione</h2>'+multi(tips,tip=>'<div class="review '+(tip.alert?'priority':'')+'"><div><b>'+tip.head+'</b><p>'+tip.body+'</p></div>'+(tip.locate?spotLink(m):tip.tab?act(links[tip.tab],'Apri','right','link'):'')+'</div>')+'</div>'
  return html
}
