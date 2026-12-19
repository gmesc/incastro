import {loadAction,loadCaption} from './misure.js'
import {fmt,round,design} from './mobile.js'
import {grooveSection} from './stampa.js'
import {shelfCheck,variants,observations} from './verifiche.js'
import {loadPath,supportTable} from './appoggi.js'

const fitOptions=[['between','Tra i fianchi'],['cover','A tutta larghezza']]
const pageSettings=(act)=>act('settings','Impostazioni','settings','outline mobileOnly')
const nice=v=>v>0&&v<.001?'&lt; 0,001':fmt(v)
export const sectionFit=(top,bottom)=>{
  const bar=(x,y,w,h,c)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'" stroke="#715c42" stroke-width=".9"/>'
  const T=top==='cover',B=bottom==='cover'
  return '<svg aria-hidden="true" width="55" height="46" viewBox="0 0 62 54">'+
    bar(T?3:10,3,T?56:42,7,'#edc592')+bar(B?3:10,44,B?56:42,7,'#edc592')+
    [3,52].map(x=>bar(x,T?10:3,7,48-(T?7:0)-(B?7:0),'#cbe1d6')).join('')+'</svg>'
}
export function construction(p,{select,act}){
  return '<div class="fits">'+select('topFit','Cielo',p.topFit,fitOptions)+select('bottomFit','Fondo',p.bottomFit,fitOptions)+
    '<div class="corners">'+sectionFit(p.topFit,p.bottomFit)+'<small>'+(p.topFit==='cover'?'Il cielo copre i fianchi.':'I fianchi arrivano in alto.')+' '+(p.bottomFit==='cover'?'I fianchi poggiano sul fondo.':'Il fondo entra tra i fianchi.')+'</small></div></div>'+act('toAssist','Confronta le soluzioni','chart','link')
}
export function backType(p,select){
  return '<div class="fits">'+select('backMode','Schiena',p.back?p.backMode:'none',[['applied','Applicata'],['groove','In scanalatura'],['none','Assente']])+'</div>'
}
export function grooveFields(p,{act,section,field,select}){
  return section('Schiena',backType(p,select)+(p.back?field('back','Spessore reale',p.back):'')+
    (p.backMode==='groove'?'<p class="note">Intervallo della cava misurato dal bordo posteriore del corpo.</p>':'<p class="note">Scegli In scanalatura per ricavare la sede sui quattro lati.</p>'))+
    section(p.backMode==='groove'?'Festool OF 1400':'Parametri proposti',field('groove.bit','Ø taglio fresa',p.groove.bit)+
     field('groove.offset','Lembo sul retro',p.groove.offset)+field('groove.depth','Profondità cava',p.groove.depth)+
     field('groove.clearance','Gioco spessore',p.groove.clearance)+
     '<p class="note">Il gioco sullo spessore si somma allo spessore reale della schiena.</p>')+
     section('Inserimento',field('groove.play','Gioco formato',p.groove.play)+field('groove.relief','Distacco ripiani',p.groove.relief)+
     '<p class="note">Il gioco formato è totale per ogni dimensione. Il distacco si misura tra il bordo anteriore della cava e il retro di ripiani e divisori.</p>')+
     section('Montaggio',construction(p,{act,select}))
}
export function groovePage(p,m,{act,heading,dims,table,cell,multi,warn}){
  const g=m.groove
  let html=heading('Schiena del mobile','Festool OF 1400 EBQ-Plus · Quote in mm',pageSettings(act))
  if(!g){
    const back=m.parts.find(o=>o.id==='S1')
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
  if(p.bottomFit==='between')exposed.push('in basso sui fianchi')
  else exposed.push('sui lati del fondo')
  const width=fmt(g.width),a=fmt(g.offset),b=fmt(g.offset+g.width)
  html+='<div class="card order"><div class="line"><h2>Sezione del fondo B1</h2>'+act('seeGroove','Esploso 3D','explode','link')+'</div>'+
   '<p>Faccia superiore del fondo · Misure dal retro, in millimetri</p>'+grooveSection(p,m)+
   '<div class="specs">'+multi([['Cava · L × P',dims(g.width,g.depth)],['Bordi dal retro',a+' – '+b],['Asse dal retro',fmt(g.offset+g.width/2)],['Residuo',fmt(p.t-g.depth)]],([label,n])=>'<div><small>'+label+'</small><b>'+n+' mm</b></div>')+'</div></div>'
  if(g.depth>p.t/2||g.offset<g.depth)html+=warn('Controlla la quantità di materiale sotto e dietro la cava. Valuta una profondità minore o un lembo posteriore maggiore.')
  html+='<div class="card order"><div class="line"><h2>Schiena S1 · '+dims(g.backW,g.backH,p.back)+' mm</h2>'+act('sheetPart','Vedi taglio','cut','link','data-id="S1"')+'</div>'+
   '<p>Al vano interno di '+dims(p.w-2*p.t,m.H)+' mm si sommano due prese da '+fmt(g.depth)+' mm e si sottrae un gioco totale di '+fmt(g.play)+' mm su ciascuna dimensione. Presa centrata di '+fmt(g.depth-g.play/2)+' mm per lato.</p>'+
   '<p>Profondità del corpo <b>'+fmt(m.D)+' mm</b>. Ripiani e divisori <b>'+fmt(m.innerD)+' mm</b>.'+(applied?' Con la schiena applicata misurerebbero '+fmt(applied.D)+' mm.':'')+'</p></div>'+
   '<div class="card order"><h2>Quattro scanalature passanti</h2><p>Canale da '+width+' mm per fresa Ø '+fmt(g.bit)+' mm. '+(g.bit<g.width?'La differenza tra cava e tagliente è '+fmt(g.width-g.bit)+' mm. Occorre allargare la sede.':'Il diametro nominale coincide con la cava.')+' Le quote descrivono il pezzo finito. Controlla la fresa montata, la guida e il gioco su uno scarto.</p>'+
   table(['Pezzo','Faccia interna','Lunghezza','Dal retro','Profondità'],multi(needs,o=>'<tr>'+cell(act('showPart',o.id+' · '+o.name,null,'link','data-id="'+o.id+'"'))+cell(face[o.groove.face])+cell(fmt(o.groove.length))+cell(a+' – '+b)+cell(fmt(g.depth))+'</tr>'))+'</div>'+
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
export function checkFields(p,{act,section,field,select}){
  const v=p.load
  return section('Carico per ripiano',field('load.kg','Carico utile',v.kg,'','kg')+
    '<div class="fits">'+select('load.mode','Carico',v.mode,[['uniform','Distribuito'],['center','Al centro']])+'</div>'+
    field('load.limit','Freccia obiettivo',v.limit)+
    '<p class="note">Il peso del ripiano viene aggiunto al carico utile. Il limite è un obiettivo personale.</p>'+loadAction(p,act))+
    section('Dati del pannello',field('load.E','Modulo E',v.E,'','MPa')+field('load.rho','Densità',v.rho,'','kg/m³')+
    '<p class="note">I valori iniziali sono ipotetici. Usa il modulo a flessione nella direzione della luce e la densità della scheda del materiale. Cambiare finitura non modifica questi valori.</p>')+
    section('Montaggio',construction(p,{act,select}))
}
export function analysisPage(p,m,layout,{act,table,cell,multi,warn}){
  const rows=shelfCheck(p,m),tips=observations(p,m,layout,rows)
  const choices=variants(p)
  const worst=rows[0]
  const caption={between:'Tra i fianchi',cover:'A tutta larghezza'}
  const links={cut:'toCut',model:'toModel',groove:'toGroove',joint:'toJoint'}
  let html='<div class="head"><div><h1>Analisi del mobile</h1><p>Confronto geometrico e stima della flessione iniziale</p></div><div>'+pageSettings(act)+act('toModel','Torna al modello','box','outline')+'</div></div>'
  html+='<div class="card order"><h2>Flessione dei ripiani</h2>'
  if(!worst)html+='<p>Il progetto non contiene ripiani. Aggiungine uno per stimarne la flessione.</p>'
  else{
    html+='<p>'+loadCaption(p)+' '+(p.load.mode==='center'?'al centro':'distribuiti')+', più il peso proprio. Modello semplificato di trave su due appoggi, anche per i ripiani fissi.</p>'+
      '<div class="result '+(worst.high?'above':'')+'"><strong>'+nice(worst.sag)+' mm</strong><span>Freccia massima stimata · obiettivo '+fmt(p.load.limit)+' mm</span></div>'+
      '<p>Il confronto con 3 mm in più riguarda il solo ripiano, a parità di luce, profondità e carico utile.</p>'+
      table(['Ripiani','Luce di calcolo','Carico utile','Peso proprio','Freccia','Con +3 mm'],multi(rows,r=>'<tr>'+cell('<span class="ids">'+r.ids.join(' · ')+'</span>')+cell(fmt(r.part.a)+' mm')+cell(fmt(r.kg)+' kg')+cell(fmt(r.mass)+' kg')+cell('<b class="'+(r.high?'above':'')+'">'+nice(r.sag)+' mm</b>')+cell(nice(r.thicker)+' mm')+'</tr>'))
  }
  html+='</div><p class="note caveat">Simulazione indicativa con dati di esempio. Non determina la portata. Sono esclusi deformazione nel tempo, giunti, tenuta delle viti, stabilità e ancoraggi.</p>'
  html+='<div class="card order">'+supportTable(p,loadPath(p,m),{multi,cell,table})+'</div>'
  html+='<div class="card order"><h2>Confronto dei montaggi</h2><p>Ingombro, vani e materiale restano uguali. Ogni riga ricalcola il piano con i fogli e la lama attuali. La scelta cambia anche i riferimenti DOMINO.</p>'+
    table(['Schema','Fondo','Cielo','Altezza fianchi','Fogli · tagli',''],multi(choices,q=>'<tr class="'+(q.current?'current':'')+'">'+cell(sectionFit(q.topFit,q.bottomFit))+cell(caption[q.bottomFit])+cell(caption[q.topFit])+cell(fmt(q.side)+' mm')+cell(q.unplaced.length?'Fuori formato':q.sheets+' · '+q.cuts)+cell(q.current?'<b>Attuale</b>':act('variant','Applica',null,'link','data-top="'+q.topFit+'" data-bottom="'+q.bottomFit+'"'))+'</tr>'))+'</div>'
  html+='<div class="card order checks"><h2>Controlli di costruzione</h2>'+multi(tips,tip=>'<div class="review '+(tip.alert?'priority':'')+'"><div><b>'+tip.head+'</b><p>'+tip.body+'</p></div>'+(tip.tab?act(links[tip.tab],'Apri','right','link'):'')+'</div>')+'</div>'
  return html
}
