import {newProject,dominoExample,fromTemplate,readProject,validate,templates,design,fmt,levelsOf,stockOf,mats,widthsOf,round} from './mobile.js'
import {reference} from './riferimento.js'
import {dominoFields,dominoPage,ruleText,mortiseRows,correctionOptions} from './scheda.js'
import {createInspector} from './giunto3d.js'
import {exportOBJ,encodeCSV} from './scambio.js'
import {compare} from './assistente.js'
import {assistantPage,assistantFields,assistantDetails,comparisonRows,comparisonMethod} from './confronto.js'
import {construction,backType,grooveFields,checkFields,analysisPage,groovePage} from './officina.js'
import {plan} from './tagli.js'
import {kerfText,passText,sawWork} from './seghe.js'
import {drawing} from './tavola.js'
import {kitchenController} from './moduli.js'
import {drawingController} from './schedetecniche.js'
import {book} from './stampa.js'
import {comparisonBook} from './rapporti.js'
import {sectionStops} from './sezione.js'
import {scene3D} from './scena.js'
import {icon,renderIcons} from './icons.js'

const $=id=>document.getElementById(id), $$=s=>Array.from(document.querySelectorAll(s))
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const dims=(...values)=>values.map(fmt).join(' × '),pct=f=>fmt(Math.round(f*1000)/10)+'%'
const numSheets=n=>n===1?'1 foglio':n+' fogli'
const multi=(a,f)=>a.map(f).join('')
const title=text=>'<h3>'+text+'</h3>'
const act=(action,text,symbol,cls='',attr='')=>'<button data-act="'+action+'" class="'+cls+'" '+attr+'>'+(symbol?icon(symbol):'')+text+'</button>'
const warn=text=>'<div class="warn">'+icon('warning')+'<div>'+text+'</div></div>'
const key='incastro.progetto.v1'
let p=newProject(),m,layout,area,storeOK=false,tab='model',bay=0,sheet=0,cut=-1,joint=0,sel='',scene,toastTimer
let expanded=new Set(),past=[],future=[],flags={dims:true,explode:false,open:false,xray:false}
const chose=id=>m.parts.find(a=>a.id===id),stock=()=>stockOf(p)
const sheetIdx=id=>layout.sheets.findIndex(s=>s.items.some(a=>a.id===id))
let jointId='',mark=0,lens='open',inspector,noInspector=false
const active=()=>layout.sheets[sheet]
const cell=v=>'<td>'+v+'</td>'
const table=(headers,body)=>'<div class="tablewrap"><table><thead><tr>'+multi(headers,x=>'<th>'+x+'</th>')+'</tr></thead><tbody>'+body+'</tbody></table></div>'
const status=()=>layout.unplaced.length?layout.unplaced.length+' fuori formato':numSheets(layout.sheets.length)
function notify(msg){
  clearTimeout(toastTimer);$('toast').textContent=msg;$('toast').hidden=false
  toastTimer=setTimeout(()=>$('toast').hidden=true,4300)
}
const ui={act,count,field,select,toggle,section,heading,table,cell,multi,dims,warn}
const drawings=drawingController(ui,saveFile)
const kitchen=kitchenController(ui,{current:()=>p,webgl:()=>!!scene,notify,modal,fields,paint,saveFile,
  enter:()=>navigate('kitchen'),close:()=>$('dialog').close(),edit:q=>{update(q,true);closeSide();cam('iso')}})
const planCache=new Map()
let comparison,filter='all'
function report(){return comparison??=compare(p,planCache)}
function rowById(id){return report().rows.find(o=>o.id===Number(id))}
function review(id){
  modal('Dettagli della soluzione',assistantDetails(rowById(id),report().current,ui))
  const detail=$('dialog').querySelector('.decision')
  if(detail)detail.dataset.id=id
}
function adopt(id){
  const row=rowById(id)
  if(!row||row.status==='excluded'||row.current)return
  if(update(structuredClone(row.q))){
    $('dialog').close();navigate('model');cam('iso')
    notify(row.status==='review'?'Soluzione applicata con avvisi. '+row.cautions.join(' '):'Soluzione applicata. Distinta, tagli e lavorazioni aggiornati. Annulla con ⌘ Z.')
  }
}
try{const old=localStorage.getItem(key); if(old)p=readProject(JSON.parse(old))}catch{notify('Aperto un esempio. Usa Apri per caricare un file di progetto.')}
function autosave(){
  try{localStorage.setItem(key,JSON.stringify(p));storeOK=true}catch{storeOK=false}
}
function update(next,reset=false){
  try{validate(next)}catch(e){notify(e.message);fields();return false}
  $('toast').hidden=true
  if(JSON.stringify(next)===JSON.stringify(p)){
    fields()
    if(reset)navigate('model')
    return true
  }
  past.push(p);if(past.length>80)past.shift();future=[]
  p=next
  if(reset){
    bay=0;sel='';jointId='';mark=0;expanded.clear();flags={dims:true,explode:false,open:false,xray:false}
    tab='model';$('settings').scrollTop=0
  }
  recalc()
  if(reset)cam('iso')
  return true
}
function undo(redo){
  if(tab==='kitchen')return kitchen.undo(redo)
  const src=redo?future:past
  if(!src.length)return
  ;(redo?past:future).push(p);p=src.pop();recalc()
}
function recalc(){
  comparison=null
  m=design(p);layout=plan(m.parts,stock());area=fmt(Math.round(m.parts.reduce((v,o)=>v+o.a*o.b,0)/10000)/100)
  const index=m.joints.findIndex(o=>o.edge+'_'+o.end===jointId)
  joint=index<0?Math.max(0,m.joints.findIndex(o=>o.force!==null)):index
  if(index<0||mark>=m.joints[joint]?.marks.length)mark=0
  if(m.joints.length)jointId=m.joints[joint].edge+'_'+m.joints[joint].end
  else flags.xray=false
  sheet=0;cut=-1;bay=Math.min(bay,p.bays.length-1)
  if(!chose(sel))sel=''
  if(!p.bays.some(b=>b.doors))flags.open=false
  flags.focus='';flags.single='';flags.section=false
  autosave();paint()
}
function field(key,label,v,symbol='',unit='mm'){
  return '<label class="line"><span>'+(symbol?icon(symbol,16):'')+label+'</span><span class="input"><input type="text" autocomplete="off" inputmode="decimal" aria-label="'+label+'" data-field="'+key+'" value="'+fmt(v)+'"><small>'+unit+'</small></span></label>'
}
function select(key,label,v,opts){
  return '<label class="line"><span>'+label+'</span><select data-field="'+key+'" aria-label="'+label+'">'+multi(opts,([value,caption])=>'<option value="'+value+'" '+(value==v?'selected':'')+'>'+caption+'</option>')+'</select></label>'
}
function count(key,label,v,min,max){
  return '<div class="line"><span>'+label+'</span><div class="counter">'+
    act('dec','', 'minus','','data-key="'+key+'" aria-label="Riduci '+label+'" '+(v<=min?'disabled':''))+'<b>'+v+'</b>'+
    act('inc','','plus','','data-key="'+key+'" aria-label="Aumenta '+label+'" '+(v>=max?'disabled':''))+'</div></div>'
}
function toggle(key,label,on){
  return '<label class="line toggle"><span>'+label+'</span><input type="checkbox" role="switch" data-field="'+key+'" '+(on?'checked':'')+'></label>'
}
function section(head,html,tag=''){
  return '<div class="block">'+(head?'<div class="blocktitle">'+title(head)+tag+'</div>':'')+html+'</div>'
}
function swatch(k){return '<i class="swatch '+k+'" style="background-color:'+mats[k][1]+'"></i>'}
function props(){
  const b=p.bays[bay]
  const types=Object.entries(mats).map(([k,[label]])=>[k,label])
  const material='<div class="material">'+swatch(p.mat)+select('mat','Materiale',p.mat,types)+'</div>'
  return section('Dimensioni esterne',field('w','Larghezza',p.w,'width')+field('h','Altezza',p.h,'height')+field('d','Profondità',p.d,'depth'))+
    section('Materiale',material+field('t','Spessore',p.t)+toggle('grain','Rispetta la vena',p.grain))+
    section('Struttura',count('bays','Vani verticali',p.bays.length,1,6)+
    '<div class="baybuttons">'+multi(p.bays,(b,i)=>act('bay',(p.bays.length<4?'Vano ':'')+(i+1),null,'','data-index="'+i+'" aria-pressed="'+(bay===i)+'"'))+'</div>'+
    count('n','Ripiani',b.n,0,12)+select('doors','Ante',b.doors,[[0,'Nessuna'],[1,'Singola'],[2,'Doppia']])+
    '<div class="adjust">'+(b.n?act('levels','Quote ripiani','edit','link'):'')+(p.bays.length>1?act('widths','Larghezze','width','link'):'')+'</div>'+
    '<div class="note">Vano '+(bay+1)+' · Luce '+dims(m.openings[bay].width,m.H)+' mm</div>')+
    section('Costruzione',select('fixed','Ripiani',+p.fixed,[[1,'Fissi'],[0,'Mobili']])+
    (p.bays.some(b=>b.doors)?field('gap','Fuga ante',p.gap):'')+
    backType(p,select)+(p.back?field('back','Spessore schiena',p.back):'')+field('base','Zoccolo',p.base)+
    '<p class="note">Schiena e zoccolo inclusi nell’ingombro. Inserisci 0 per escludere lo zoccolo.</p>'+
    act('toGroove','Scanalature OF 1400','groove','link'))+
    section('Montaggio',construction(p,ui))
}
function shop(){
  const s=stock()
  const mixed=s.saw==='mixed',usage=sawWork(layout,s)
  return section('Foglio di partenza',field('stock.w','Lunghezza',s.w)+field('stock.h','Larghezza',s.h)+field('stock.trim','Rifilo per lato',s.trim)+
    '<p class="note">Utile '+dims(s.w-2*s.trim,s.h-2*s.trim)+' mm. Stesso formato per ogni spessore.</p>'+toggle('grain','Rispetta la vena',p.grain))+
    section('Sega','<div class="fits">'+select('stock.saw','Macchina',s.saw,[['tsc','TSC 55 KEB'],['dewalt','DWE7492'],['mixed','TSC + DWE']])+'</div>'+
      (mixed?field('stock.tsc','Solco TSC',s.tsc)+field('stock.dewalt','Solco DWE',s.dewalt)+field('estimate.benchMax','Al banco fino a',s.benchMax)+
        '<p class="note">Rifili e prima divisione con la TSC. Per i tagli successivi assegno il banco solo se il lato maggiore della sezione rientra nel limite scelto e la quota e il solco lo permettono.</p>'+
        '<div class="machine">TSC · '+usage.runs.tsc+' passate<br>DWE · '+usage.runs.dewalt+' passate<br>Cambi sega · '+usage.changes+'</div>':
        field('stock.'+s.saw,'Solco lama',s.kerf))+
      '<p class="note">Valori iniziali di esempio. Misura il solco di ogni lama su uno scarto.</p>'+
      (s.saw!=='tsc'?field('estimate.fence','Guida DWE',p.estimate.fence)+field('estimate.cross','Trasversale DWE',p.estimate.cross)+
        (usage.maxStop>p.estimate.fence?warn('Quota massima dal bordo '+fmt(usage.maxStop)+' mm. Supera il riferimento impostato per il banco.'):'')+
        (usage.maxCross>p.estimate.cross?warn('Corsa trasversale fino a '+fmt(usage.maxCross)+' mm, rifili inclusi. Verifica il riscontro dedicato. La guida parallela non è un riferimento per questi tagli.'):'')+
        '<p class="note">DWE7492 · 825 mm di capacità longitudinale dichiarata. Indica a parte la corsa trasversale verificata. Con 0, la modalità mista lascia questi tagli alla TSC.</p>':'')+
      (s.saw!=='dewalt'?field('estimate.rail','TSC utile',p.estimate.rail)+
        (p.estimate.rail&&usage.longest>p.estimate.rail?warn('Passata TSC di '+fmt(usage.longest)+' mm oltre la corsa indicata.'):'')+
        '<p class="note">TSC 55 KEB · Corsa utile sul binario. Lascia 0 se da verificare. Controlla il sostegno del foglio.</p>':''))+
    section('Resa complessiva','<strong class="big">'+pct(layout.yield)+'</strong><p class="note">Superficie dei pezzi disposti sui fogli lordi. Solchi e rifili sono esclusi dalla superficie utile.</p>')
}
function jointProps(){
  return dominoFields(p,m,ui)+
    section('Montaggio',construction(p,ui))+
    section('Altri utensili',act('toGroove','Schiena e OF 1400','groove','link')+'<br>'+act('tools','Vedi utensili','settings','link'))
}
// Mantieni i campi nel DOM quando cambia una sola misura, così il passaggio
// al campo successivo con il mouse o il tasto Tab non perde il focus.
function reconcile(old,node){
  if(old.nodeType===3){if(old.data!==node.data)old.data=node.data;return}
  if(old.tagName==='LABEL'&&node.tagName==='LABEL'){
    const a=old.querySelector('input[type=text]'),b=node.querySelector('input[type=text]')
    if(a&&b&&a.dataset.field===b.dataset.field){
      a.defaultValue=b.value
      a.value=b.value
      return
    }
  }
  if(old!==$('settings')&&old.isEqualNode(node)){
    old.querySelectorAll('input[type=text]').forEach(el=>el.value=el.defaultValue)
    old.querySelectorAll('input[type=checkbox]').forEach(el=>el.checked=el.defaultChecked)
    old.querySelectorAll('select').forEach(el=>{el.value=el.querySelector('option[selected]').value})
    return
  }
  if(old!==$('settings')&&(old.tagName!==node.tagName||['LABEL','BUTTON','SVG','SELECT'].includes(old.tagName)||old.namespaceURI!==node.namespaceURI||old.className!==node.className)){
    old.replaceWith(node);return
  }
  if(old.childNodes.length!==node.childNodes.length){old.replaceChildren(...node.childNodes);return}
  const children=[...node.childNodes]
  children.forEach((n,i)=>{
    const child=old.childNodes[i]
    if(child.nodeType!==n.nodeType)child.replaceWith(n)
    else reconcile(child,n)
  })
}
function fields(){
  const panel=$('settings'),top=panel.scrollTop
  const name={kitchen:'Modulo',model:'Proprietà',cut:'Impostazioni',joint:'Giunzioni',groove:'Fresatura',analysis:'Simulazione',assist:'Confronto'}[tab]
  const fresh=document.createElement('div')
  fresh.innerHTML=name?'<div class="asidehead"><h2>'+name+'</h2>'+act('closeSide','','close','sideClose','aria-label="Chiudi"')+'<small>mm</small></div>'+
    (tab==='kitchen'?kitchen.fields():tab==='model'?props():tab==='cut'?shop():tab==='groove'?grooveFields(p,ui):tab==='analysis'?checkFields(p,ui):tab==='assist'?assistantFields(p,ui):jointProps()):''
  reconcile(panel,fresh)
  panel.scrollTop=top
}
function change(field,value){
  const next=structuredClone(p)
  const b=next.bays[bay]
  switch(field){
    case 'bays':
      next.widths=[]
      if(value>next.bays.length)next.bays.push({n:b.n,doors:b.doors,levels:[...b.levels]})
      else next.bays.pop()
      break
    case 'mat':next.mat=value;next.grain=mats[value][2];break
    case 'backMode':
      next.backMode=value==='groove'?'groove':'applied'
      next.back=value==='none'?0:p.back||6
      break
    case 'back':next.back=value;if(!value)next.backMode='applied';break
    case 'fixed':next.fixed=!!Number(value);break
    case 'n':
      b.n=value;b.levels=[]
      if(b.loads){
        b.loads=b.loads.slice(0,value)
        if(!b.loads.some(v=>v!=null))delete b.loads
      }
      break
    case 'doors':b.doors=value;break
    default:if(field.includes('.')){const [group,key]=field.split('.');next[group][key]=value}
      else next[field]=value
  }
  if(!update(next)&&field==='backMode'&&value==='groove'&&tab==='model')navigate('groove')
}
const groups={side:'Fianchi',cap:'Cielo e fondo',divider:'Divisori',shelf:'Ripiani',door:'Ante',back:'Schiena',base:'Zoccolo'}
const roleOf=o=>['top','bottom'].includes(o.role)?'cap':o.role
function thumb(k){
  const box=(x,y,w,h,q)=>'<g transform="translate('+x+' '+y+')" stroke="#876544" stroke-width=".8" stroke-linejoin="round"><path d="M0 0l'+q+' '+(-q*.55)+'h'+w+'l-'+q+' '+(q*.55)+'z" fill="#f5dfbb"/><path d="M0 0v'+h+'h'+w+'v-'+h+'Z" fill="#e5bd8b"/><path d="M'+w+' 0l'+q+' '+(-q*.55)+'v'+h+'l-'+q+' '+(q*.55)+'Z" fill="#bf925f"/></g>'
  const obj={side:box(6,10,3,22,10)+box(19,10,3,22,10),divider:box(11,10,3,22,13),cap:box(3,24,21,3,11)+box(3,14,21,3,11),shelf:box(3,26,21,2,11)+box(3,20,21,2,11)+box(3,14,21,2,11),back:box(6,8,23,22,3),door:box(6,8,11,22,3)+box(19,8,11,22,3),base:box(3,20,22,6,10)}
  return '<svg aria-hidden="true" viewBox="0 0 38 38" width="35" height="35">'+obj[k]+'</svg>'
}
function components(){
  const el=$('pieces'),top=el.querySelector('.tree')?.scrollTop||0
  const rows=multi(Object.entries(groups),([k,label])=>{
    const list=m.parts.filter(o=>roleOf(o)===k)
    if(!list.length)return ''
    const open=expanded.has(k),selected=list.some(o=>o.id===sel)
    const sizes=new Set(list.map(o=>dims(o.a,o.b)))
    const desc=sizes.size===1?[...sizes][0]+' mm':sizes.size+' misure'
    return '<div class="group"><button data-group="'+k+'" aria-expanded="'+open+'" class="piece '+(selected?'current':'')+'">'+thumb(k)+'<span><b>'+label+'</b><small>'+desc+'</small></span><span class="mult">× '+list.length+'</span>'+icon(open?'down':'right',14)+'</button>'+
      (open?multi(list,o=>'<button data-pick="'+o.id+'" class="member '+(o.id===sel?'current':'')+'"><b>'+o.id+'</b><span>'+dims(o.a,o.b,o.t)+'</span></button>'):'')+'</div>'
  })
  const mini=multi(layout.sheets.slice(0,3),s=>drawing(s,{mini:true}))
  el.innerHTML='<div class="asidehead"><h2>Pannelli <em>'+m.parts.length+'</em></h2>'+act('closeSide','','close','sideClose','aria-label="Chiudi"')+act('toParts','Distinta','list','link')+'</div>'+
    '<div class="tree">'+rows+'</div><div class="summary"><h3>Piano di taglio</h3><div class="minis">'+mini+'</div>'+
    '<div class="totals"><b>'+status()+'</b><span>'+area+' m²</span></div>'+
    act('toCut','Vedi piano di taglio','next','primary wide')+'</div>'
  el.querySelector('.tree').scrollTop=top
}
function highlight(id,keep=false){
  if(tab==='model'&&flags.single&&id!==flags.single){
    if(id&&chose(id))return isolate(id)
    return exitDetail()
  }
  sel=keep||id!==sel?id:''
  const o=chose(sel)
  if(o)expanded.add(roleOf(o))
  scene?.select(sel)
  $('selected').innerHTML=o&&!flags.single&&!flags.section?'<b>'+o.id+' · '+o.name+'</b><span>'+dims(o.a,o.b,o.t)+' mm</span>'+(scene?act('isolate','Isola','box','link'):'')+act('drawing','Tavola','ruler','link')+act('locate','Nel foglio','cut','link')+act('unpick','','close','','aria-label="Deseleziona"'):''
  if(tab==='model')components()
}
function cam(view){
  if(flags.single&&view==='iso')view='piece'
  if($('pocketPicker'))$('pocketPicker').value=''
  scene?.fit(view)
  $$('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view))
  hint()
}
function movePart({o,shelf,i,j,value,from}){
  const q=structuredClone(p)
  if(shelf){
    q.bays[i].levels=levelsOf(p,p.bays[i])
    q.bays[i].levels[j]=value
  }else{
    const widths=widthsOf(p)
    widths[i]=value
    widths[i+1]=round(widths[i+1]+from-value)
    q.widths=widths.slice(0,-1)
  }
  bay=i;sel=o.id;update(q)
}
function isolate(id,side){
  if(!scene||!chose(id))return
  sel=id
  Object.assign(flags,{single:id,soloSide:side,section:false,xray:false,explode:false,focus:''})
  if(chose(sel).role==='door')flags.open=false
  closeSide()
  if(tab==='model')modelView();else navigate('model')
  cam('piece')
}
function exitDetail(){
  flags.single='';flags.section=false
  modelView();cam('iso')
}
function showSection(){
  if(flags.section)return exitDetail()
  const stops=sectionStops(m)
  Object.assign(flags,{section:true,single:'',xray:false,explode:false,focus:'',slice:stops[0]?.at??round(m.D/2)})
  modelView();cam('iso')
}
function setSlice(z){
  if(!Number.isFinite(z)||!flags.section)return
  scene.slice(z)
  $('sliceOutput').value=fmt(z)
  $('sliceControl').value=z
  $('sliceStop').value=String(z)
}
function detailTools(){
  const o=chose(flags.single),extra=$('modelExtra')
  $('cam').hidden=!!o
  $('pieceCam').hidden=!o
  extra.hidden=!o&&!flags.section
  $('stage').classList.toggle('detailing',!extra.hidden)
  if(o){
    const vertical=o.kind==='V'||o.kind==='F'
    const ends=vertical?['Basso','Alto']:o.kind==='T'?['Fronte','Retro']:['Sinistra','Destra']
    for(const [i,v] of ['endFirst','endLast'].entries())document.querySelector('[data-view="'+v+'"]').textContent=ends[i]
    const slots=m.byPart[o.id]||[]
    extra.innerHTML='<b>'+o.id+' · '+o.name+'</b><span>'+dims(o.a,o.b,o.t)+' mm</span>'+
      (slots.length?'<select id="pocketPicker" aria-label="Inquadra una mortasa"><option value="">'+slots.length+' mortase</option>'+
        multi(slots,(slot,i)=>'<option value="'+i+'">G'+(slot.joint+1)+' · '+(slot.face?'faccia ':'costa ')+slot.side+' · '+fmt(-slot.point[2])+' mm</option>')+'</select>':'')+
      act('drawing','Tavola','ruler','link')+act('exitDetail','Mobile intero','reset','link')
  }else if(flags.section){
    const stops=sectionStops(m)
    extra.innerHTML='<label for="sliceControl">Dal fronte</label><input type="range" id="sliceControl" min="0" max="'+round(m.D+m.rear)+'" step="any" value="'+flags.slice+'">'+
      '<label><input type="text" inputmode="decimal" id="sliceOutput" aria-label="Profondità sezione" value="'+fmt(flags.slice)+'"> mm</label><select id="sliceStop" aria-label="Porta la sezione su una lavorazione"><option value="">Posizione libera</option>'+
      multi(stops,s=>'<option value="'+s.at+'" '+(s.at===flags.slice?'selected':'')+'>'+s.name+' · '+fmt(s.at)+' mm</option>')+'</select>'+
      act('exitDetail','Chiudi','close','link')
  }else extra.innerHTML=''
}
function modelView(){
  if(scene)detailTools()
  for(const [k,v] of Object.entries({technical:!!flags.technical,section:!!flags.section,dims:flags.dims,explode:flags.explode,openDoors:flags.open,xray:flags.xray})){
    const b=document.querySelector('[data-act="'+k+'"]')
    b.setAttribute('aria-pressed',v);b.disabled=k==='dims'&&flags.explode
    b.hidden=!!flags.single&&['section','openDoors','xray','explode'].includes(k)||flags.section&&['openDoors','xray','explode'].includes(k)||k==='openDoors'&&!p.bays.some(b=>b.doors)||k==='xray'&&!m.tenons.length
  }
  if(scene){scene.resize();scene.update(p,m,flags)}
  else{
    const W=p.w,H=p.h,outer=(x,y,w,h,color)=>'<rect x="'+x+'" y="'+(H-y-h)+'" width="'+w+'" height="'+h+'" fill="'+color+'" stroke="#63503c"/>'
    $('host').innerHTML='<svg viewBox="0 0 '+W+' '+H+'" style="width:80%;height:75%">'+
      multi([...m.parts].sort((a,b)=>a.xyz[2]-b.xyz[2]),o=>o.role==='door'&&flags.open?'':'<g data-pick="'+o.id+'">'+outer(o.xyz[0],o.xyz[1],...o.size.slice(0,2),o.id===sel?'#48a188':o.role==='back'?'#bc976a':mats[p.mat][1])+'</g>')+'</svg><p>Vista frontale · Per il 3D attiva WebGL 2</p>'
    for(const id of ['cam','zoom','options'])$(id).hidden=true
  }
  highlight(sel,true)
}
function heading(label,subtitle,actions=''){
  return '<div class="head"><div><h1>'+label+'</h1><p>'+subtitle+'</p></div><div>'+actions+
    act('print','Stampa progetto','print','primary',layout.unplaced.length?'disabled title="Risolvi i pezzi fuori formato prima della stampa"':'')+'</div></div>'
}
const incomplete=()=>layout.unplaced.length?warn('<b>Piano incompleto.</b> '+layout.unplaced.join(', ')+' · Manca spazio per i pezzi o per il solco. Controlla formato, rifilo e verso della vena. La stampa è sospesa.'):''
function partsPage(){
  return heading('Distinta pannelli',m.parts.length+' pezzi · '+area+' m² · '+status(),act('toDraw','Tavole','ruler','outline')+act('csv','Scarica CSV','download','outline'))+
    incomplete()+'<div class="card">'+table(['Codice','Pannello','Lato A','Lato B','Spessore','Materiale','Foglio',''],multi(m.parts,o=>{
      const i=sheetIdx(o.id)
      return '<tr class="'+(sel===o.id?'current':'')+'">'+cell('<b>'+o.id+'</b>')+cell(act('showPart',o.name,'','link','data-id="'+o.id+'"'))+cell(fmt(o.a))+cell(fmt(o.b))+cell(fmt(o.t))+cell(o.material)+
        cell(i<0?'Fuori formato':act('sheetPart','N. '+(i+1),'','link','data-id="'+o.id+'"'))+cell('<span class="tp-pair">'+act('drawing','Tavola','ruler','link','data-id="'+o.id+'"')+act('showPart','','eye','','title="Vedi nel modello" data-id="'+o.id+'"')+'</span>')+'</tr>'
    }))+'</div><div class="note spaced">Quote nette in mm. '+(p.grain?'Il lato A segue la vena, lungo il lato maggiore della schiena.':'Vena libera. Rotazione di 90° consentita sul foglio.')+' '+(p.fixed?'Ripiani fissi tra i montanti.':'Ripiani mobili con 1 mm di gioco su ciascun lato.')+' Nessuna compensazione per bordi, ferramenta o finitura.</div>'
}
function cutPage(){
  const s=active()
  let html=heading('Piano di taglio',status()+' · '+m.parts.length+' pannelli · '+area+' m²',act('settings','Impostazioni','settings','outline mobileOnly')+act('csv','CSV','download','outline'))+incomplete()
  if(!s)return html
  html+='<div class="sheetbar">'+multi(layout.sheets,(f,i)=>act('sheet','Foglio '+(i+1)+'<small>'+fmt(f.t)+' mm</small>','','','data-index="'+i+'" aria-pressed="'+(sheet===i)+'"'))+'</div>'
  const milled=s.items.filter(o=>chose(o.id)?.groove).map(o=>o.id)
  if(milled.length)html+='<div class="routing"><span>Da scanalare dopo il taglio · <b>'+milled.join(', ')+'</b></span>'+act('toGroove','Quote OF 1400','groove','link')+'</div>'
  const detail=s.items.find(o=>o.id===sel)
  const ofs=s.offcuts.filter(r=>Math.min(r.w,r.h)>=p.estimate.offcut).sort((a,b)=>b.w*b.h-a.w*a.h)
  const c=s.cuts[cut]
  const label=detail?'<b>'+detail.id+' · '+chose(detail.id).name+'</b> &nbsp; '+dims(detail.w,detail.h)+' mm '+(detail.rotated?' · Ruotato 90°':''):''
  const step=c?'<b>Taglio '+(cut+1)+'</b> · '+passText(stock(),c)+' · '+fmt(c.size)+' mm '+(c.axis==='x'?'da sinistra':'dall’alto')+' sulla sezione '+dims(c.section.w,c.section.h):''
  const stat=step||label||'Seleziona un pezzo o segui i tagli in ordine.'
  const steps=s.cuts.length?'<div class="passnav">'+(c?
    act('prevCut','','right','outline','title="Taglio precedente"')+
    '<span>'+(cut+1)+' / '+s.cuts.length+'</span>'+
    act('nextCut','','right','outline','title="Taglio successivo" '+(cut+1===s.cuts.length?'disabled':''))+
    act('endCut','','close','','title="Chiudi sequenza"'):
    act('nextCut','Segui i tagli','next','outline'))+'</div>':''
  html+='<div class="card sheet"><div class="line"><h3>'+s.material+' · '+fmt(s.t)+' mm</h3><span>'+s.items.length+' pezzi · Resa '+pct(s.yield)+'</span></div>'+
    '<div id="drawing">'+drawing(s,{cut,selected:sel})+'</div><div class="caption"><span>'+stat+'</span>'+steps+'</div></div>'
  html+='<div class="card order"><h2>Sequenza dei tagli</h2><p>Rifilo '+fmt(stock().trim)+' mm per lato, già sottratto alla prima sezione. L’origine è l’angolo superiore sinistro del foglio. Misura dal bordo della sezione indicata. '+kerfText(stock())+'. La lama cade oltre la quota, a destra o in basso.'+(stock().saw!=='tsc'?' La T dopo DWE7492 indica le corse da verificare come trasversali con il riscontro dedicato.':'')+'</p>'+
    (s.cuts.length?table(['N.','Sega · solco','Sezione (mm)','Origine X, Y','Misura netta','Dal bordo','Lunghezza'],multi(s.cuts,(c,i)=>'<tr data-cutrow="'+i+'" class="'+(cut===i?'current':'')+'">'+
      cell(act('cutrow',String(i+1),'','step','data-index="'+i+'"'))+cell(passText(stock(),c))+cell(dims(c.section.w,c.section.h))+cell(fmt(c.section.x)+' / '+fmt(c.section.y))+cell('<b>'+fmt(c.size)+' mm</b>')+cell(c.axis==='x'?'Sinistro':'Superiore')+cell(fmt(c.length))+'</tr>')):'<p>Il pezzo coincide con l’intera area utile.</p>')+'</div>'+
    (ofs.length?'<div class="card order"><h2>Avanzi recuperabili</h2><p>Entrambi i lati di almeno '+fmt(p.estimate.offcut)+' mm.</p>'+multi(ofs,x=>'<span class="offcut">'+dims(x.w,x.h)+' mm</span>')+'</div>':'')
  return html
}
function jointPage(){
  return dominoPage(p,m,joint,mark,lens,!!scene&&!noInspector,ui)
}
function inspectJoint(){
  const el=$('dfViewport')
  if(!el||!scene||noInspector||lens==='section')return
  try{
    inspector??=createInspector()
    inspector.sample(el,m,joint,mark,lens)
  }catch(e){
    console.error(e)
    noInspector=true
    work()
  }
}
function work(refresh=false){
  inspector?.release()
  const el=$('work'),top=el.scrollTop
  el.innerHTML=tab==='model'?'':'<div class="page">'+({kitchen:kitchen.page,parts:partsPage,draw:()=>drawings.page(p,m,sel,!!scene,layout.unplaced.length),cut:cutPage,joint:jointPage,groove:()=>groovePage(p,m,ui),analysis:()=>analysisPage(p,m,layout,ui),assist:()=>assistantPage(p,report(),filter,ui)}[tab])()+'</div>'
  if(tab==='joint')inspectJoint()
  if(tab==='kitchen')kitchen.render()
  el.scrollTop=refresh?0:top
}
function paint(){
  $('app').dataset.tab=tab
  const ks=tab==='kitchen'?kitchen.status():null
  $('file').querySelector('b').textContent=ks?.name||p.name
  document.title=(ks?.name||p.name)+' · Incastro'
  $('undo').disabled=ks?!ks.undo:!past.length;$('redo').disabled=ks?!ks.redo:!future.length
  $$('[data-tab]').filter(b=>b.tagName==='BUTTON').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab===tab))
  const activeTab=document.querySelector('nav [aria-pressed=true]')
  if(activeTab&&activeTab.parentElement.scrollWidth>activeTab.parentElement.clientWidth)activeTab.scrollIntoView({inline:'nearest',block:'nearest'})
  fields()
  if(tab==='model')modelView()
  work()
  if(ks){
    $('status').innerHTML='<span class="dot '+(ks.blocked?'bad':'')+'"></span>'+ks.message+'<i class="sep"></i>'+ks.dims
    $('hint').textContent='Salva esporta la composizione completa. Il singolo mobile resta in Modello.'
    return
  }
  const issue=layout.unplaced.length||m.issues.length
  $('status').innerHTML='<span class="dot '+(issue?'bad':'')+'"></span>'+(layout.unplaced.length?act('toCut',status(),'','link'):m.issues.length?act('toJoint','Giunti da verificare','','link'):storeOK?'Salvato sul dispositivo':'Usa Salva per conservare il progetto')+'<i class="sep"></i>'+dims(p.w,p.h,p.d)+' mm'
  hint()
}
function hint(){
  if(tab==='model'&&flags.single){$('hint').textContent='Ruota il pezzo o scegli una mortasa da vedere da vicino';return}
  if(tab==='model'&&flags.section){$('hint').textContent='Verde · tasselli   /   Azzurro · schiena   /   Legno · sezione del pannello';return}
  const front=document.querySelector('[data-view=front]').getAttribute('aria-pressed')==='true'&&!flags.explode
  $('hint').innerHTML=tab==='model'?icon('mouse',15)+(flags.xray?(flags.focus?' Arancio · G'+(joint+1)+' a '+fmt(m.joints[joint].marks[mark])+' mm dal fronte. Seleziona un tassello per aprire il giunto':' Seleziona un tassello verde per aprire il giunto'):front?' Trascina ripiani e divisori per spostarli':' Trascina per ruotare &nbsp; · &nbsp; Scorri per zoomare &nbsp; · &nbsp; In Fronte sposti i pezzi'):tab==='joint'&&scene&&!noInspector&&lens!=='section'&&m.joints.length?'Dettaglio locale della coppia selezionata · Trascina per ruotare · Scorri per ingrandire':'Quote in millimetri · '+esc(p.name)
}
function closeSide(){$('workspace').className=''}
function navigate(to,locate=false){
  closeSide()
  if(to!=='model'&&(flags.single||flags.section)){
    flags.single='';flags.section=false
    cam('iso')
  }
  if(to!==tab){$('settings').scrollTop=0;$('work').scrollTop=0}
  tab=to
  if(locate){
    const idx=sheetIdx(sel);cut=-1
    if(idx>=0)sheet=idx
  }
  paint()
}
function saveFile(name,text,type,baseName=p.name){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([text],{type}))
  a.download=baseName.replace(/[^a-zA-ZÀ-ÿ0-9 _.-]/g,'_')+name
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function csv(){
  const rows=[['Codice','Nome','A mm','B mm','Spessore mm','Materiale','Vena su A','Foglio','Posa X mm','Posa Y mm','Rotazione 90°','Origine X mm','Origine Y mm','Cava su faccia','Lunghezza cava mm','Lembo retro mm','Larghezza cava mm','Profondità cava mm']]
  for(const o of m.parts){
    const i=sheetIdx(o.id),q=layout.sheets[i]?.items.find(x=>x.id===o.id)
    const groove=o.groove?[o.groove.face,...[o.groove.length,m.groove.offset,m.groove.width,m.groove.depth].map(fmt)]:['','','','','']
    rows.push([o.id,o.name,fmt(o.a),fmt(o.b),fmt(o.t),o.material,o.grain?'Sì':'Libera',...(q?[i+1,fmt(q.w),fmt(q.h),q.rotated?'Sì':'No',fmt(q.x),fmt(q.y)]:['Fuori formato','','','','','']),...groove])
  }
  saveRows('distinta',rows)
}
function saveRows(label,rows){
  saveFile(' - '+label+'.csv',encodeCSV(rows),'text/csv;charset=utf-8')
}
function modal(name,content){
  const dialog=$('dialog')
  dialog.innerHTML='<div class="modalhead"><h2>'+name+'</h2>'+act('close','','close','','title="Chiudi"')+'</div><div class="modalbody">'+content+'</div>'
  dialog.scrollTop=0
  dialog.showModal()
}
function preview(k){
  const [,w,h,,base,counts,doors]=templates[k]
  const r=Math.min(46/w,44/h),W=w*r,H=h*r,L=(W-2)/counts.length
  return '<svg width="55" height="50" viewBox="0 0 54 50"><g stroke="#74604b" stroke-width="1.3" transform="translate('+(54-W)/2+' '+(49-H)/2+')"><rect width="'+W+'" height="'+H+'" fill="#f3dbb9"/>'+
    multi(counts,(n,i)=>'<rect x="'+(1+i*L)+'" y="1" width="'+L+'" height="'+(H-base*r-2)+'" fill="'+(doors[i]?'#d3ac79':'#f9ebd7')+'"/>'+
    (doors[i]?'<path d="M'+(1+(i+.75)*L)+' '+(H/2)+'v3"/>':multi(Array.from({length:n}),(_,j)=>'<path d="M'+(1+i*L)+' '+((H-base*r)*(j+1)/(n+1))+'h'+L+'"/>')))+'</g></svg>'
}
function menu(){
  if(tab==='kitchen')return kitchen.menu()
  modal('Progetto','<form id="rename"><label>Nome del progetto<input aria-label="Nome progetto" name="name" maxlength="72" required value="'+esc(p.name)+'"></label><button class="primary">Rinomina</button></form>'+
    '<div class="filebuttons">'+act('open','Apri file','folder','outline')+act('save','Salva copia','save','outline')+'</div>'+
    '<p>Riapri un progetto JSON o importa un GLB, OBJ o STL per riconoscere pannelli e giunzioni.</p>'+
    '<div class="filebuttons">'+act('exportOBJ','OBJ senza mortase','box','link')+act('tryRecognition','Prova riconoscimento','eye','link')+'</div>'+
    (m.joints.length?'<div class="filebuttons">'+act('cutOBJ','OBJ con mortase','download','link')+act('fullOBJ','OBJ con tasselli','joint','link')+'</div>':'')+
    act('toKitchen','Genera un mobile · Cucina o su misura','box','outline')+
    title('Inizia da un modello')+'<p>Conservo taglio, frese, tariffe e tempi. Verifica i prezzi per il nuovo materiale. Salva una copia per conservare il progetto attuale.</p>'+
    act('dominoExample',preview(0)+'<span><b>Libreria · DOMINO</b><small>Sei ripiani con carichi diversi e schiena in cava</small></span>'+icon('right'),'','template')+
    act('ofExample',preview(0)+'<span><b>Libreria · OF 1400</b><small>Schiena in scanalatura e fondo continuo</small></span>'+icon('right'),'','template')+
    multi(templates,([name,w,h,d],i)=>act('new',preview(i)+'<span><b>'+name+'</b><small>'+dims(w,h,d)+' mm</small></span>'+icon('right'),'','template','data-index="'+i+'"')))
}
function levels(){
  const b=p.bays[bay]
  modal('Ripiani del vano '+(bay+1),'<p>Quota del bordo inferiore di ciascun ripiano dalla faccia superiore del fondo. Luce verticale '+fmt(m.H)+' mm.</p><form id="levels">'+
    multi(levelsOf(p,b),(y,i)=>field('level'+i,'Ripiano '+(i+1),y))+
    '<p id="levelError" role="alert"></p><div class="filebuttons">'+act('uniform','Distribuisci uniformemente',null,'outline','type="button"')+'<button class="primary">Applica</button></div></form>')
}
function loads(){
  modal('Carichi dei ripiani','<p>Inserisci il peso utile in kg. I campi vuoti seguono il valore generale di <b>'+fmt(p.load.kg)+' kg</b>. Con 0 resta il solo peso del pannello. I ripiani sono numerati dal basso.</p>'+
    '<form id="loads">'+multi(p.bays,(b,i)=>!b.n?'':'<fieldset><legend>Vano '+(i+1)+' · luce '+fmt(m.openings[i].width)+' mm</legend>'+
      multi(m.openings[i].ys,(y,k)=>{
        const id='R'+(i+1)+'.'+(k+1),kg=b.loads?.[k]
        return '<label class="line"><span>'+id+' · quota '+fmt(y)+' mm</span><span class="input"><input type="text" inputmode="decimal" autocomplete="off" aria-label="Carico '+id+'" data-load="'+id+'" placeholder="'+fmt(p.load.kg)+'" value="'+(kg==null?'':fmt(kg))+'"><small>kg</small></span></label>'
      })+'</fieldset>')+
    '<div class="dfLoadActions"><p id="levelError" role="alert"></p><div class="filebuttons">'+act('clearLoads','Tutti al valore generale',null,'outline','type="button"')+'<button class="primary">Applica</button></div></div></form>')
}
function widths(){
  modal('Larghezza dei vani','<p>Inserisci le luci nette da sinistra. L’ultimo vano occupa lo spazio residuo. Nella vista Fronte puoi anche trascinare i divisori.</p><form id="widths">'+
    multi(widthsOf(p).slice(0,-1),(v,i)=>field('width'+i,'Vano '+(i+1),v))+
    '<p id="remain"></p><p id="levelError" role="alert"></p><div class="filebuttons">'+act('equal','Distribuisci uniformemente',null,'outline','type="button"')+'<button class="primary">Applica</button></div></form>')
  const show=()=>{
    const last=p.w-(p.bays.length+1)*p.t-$$('#widths input').reduce((s,el)=>s+number(el.value),0)
    $('remain').textContent='Vano '+p.bays.length+' · '+(Number.isFinite(last)?fmt(last)+' mm':'—')
  }
  $('widths').oninput=show;show()
}
function help(){
  modal('Guida rapida','<p><b>1. Parti da un mobile.</b> Apri il nome in alto per scegliere un esempio o rinominare il progetto. Salva scarica un file JSON riapribile con il pulsante della cartella. Il browser conserva, se disponibile, una copia del mobile e una della composizione cucina.</p>'+
  '<p><b>2. Modifica i vani.</b> Le dimensioni esterne includono ante, schiena e zoccolo. Ogni vano ha ripiani e ante propri. Le ante sono sovrapposte. Le quote manuali dei ripiani restano fisse finché non ne cambi il numero. Usa Quote ripiani per ridistribuirli.</p>'+
  '<p><b>3. Disegna sul fronte.</b> Seleziona Fronte e trascina i ripiani o i divisori. Nascondi le ante per vedere dentro. Nelle altre viste trascina per ruotare. Il righello mostra le quote, i tre strati separano i pezzi. Seleziona un pannello per trovarlo sul foglio.</p>'+
  '<p><b>4. Verifica prima del taglio.</b> Indica formato, spessore reale, rifilo e solco misurato. Il piano confronta più disposizioni rettilinee, senza garantire lo sfrido minimo. Stampa progetto include tutti i fogli. Le figure sono fuori scala.</p>'+
  '<p><b>5. Scegli la schiena.</b> In Fresatura abilita la scanalatura. Imposta la fresa, i giochi e la profondità della cava. Nella sezione Montaggio puoi decidere separatamente se cielo e fondo coprono le spalle.</p>'+
  '<p><b>6. Confronta le alternative.</b> In Assistente modifica i prezzi, i tempi e la priorità. Esamina le differenze prima di applicarle. Analisi stima la flessione dei ripiani con i dati del materiale. Verifica utensile, tenuta, ferramenta, supporti e fissaggi.</p>'+
  '<p><b>Giunti DOMINO.</b> Imposta i diametri che possiedi, lo spessore e il carico utile. Carichi singoli differenzia i ripiani. Seleziona un giunto e un centro per leggere i due affondi. L’icona del giunto nel modello rende visibili i tasselli nel mobile. Nei file precedenti la scelta resta manuale finché non attivi Automatica.</p>'+
  '<p><b>7. Importa un mobile.</b> La cartella apre anche GLB, OBJ e STL. Controlla scala e fronte, seleziona i pannelli e isola gli accostamenti. Il piano dei grezzi usa formato e materiale attuali. Il fissaggio effettivo va verificato.</p>'+
  '<p><b>8. Scegli cosa trasferire.</b> Ricostruisci mobile appare per scocche interamente riconosciute. Per importare solo l’ingombro scegli Applica le tre misure. Dal menu del progetto puoi esportare un OBJ con pannelli separati.</p>'+
  '<p><b>9. Prepara le tavole.</b> In Tavole scegli il pezzo e il fascicolo. Stampa in A4 orizzontale oppure conserva il file HTML. Ogni centro è quotato da un bordo del singolo pannello. Sui divisori usa il verso indicato.</p>'+
  '<p><b>10. Guarda dentro il modello.</b> Con WebGL 2 seleziona un pezzo, premi Isola e scegli la mortasa. In Sezione scrivi la profondità dal fronte o scegli una fila. Il tasto Esc torna al mobile.</p>'+
  '<p><b>11. Genera un mobile.</b> In Cucina scegli base, pensile, colonna o su misura. Cassa esclude ante e zoccolo. Ingombro li include. Aggiungi più moduli per tagliare insieme i pannelli. Salva nella scheda Cucina esporta tutta la composizione. Il resto dell’app lavora sul mobile singolo.</p>'+
  act('tools','Utensili in laboratorio','settings','link'))
}
function machines(){
  modal('Utensili in laboratorio','<p><b>Festool TSC 55 KEB e DeWalt DWE7492</b><br>In Taglio puoi scegliere la sega e memorizzare un solco distinto per ciascuna. Prima di cambiare sega verifica le misure residue.</p>'+
    '<p><b>Festool DOMINO DF 500 Q-Plus</b><br>Giunti modella le due mortase e il tassello. Scegli un centro per ispezionarlo ed esporta il tracciato CSV o i solidi OBJ.</p>'+
    '<p><b>Festool OF 1400 EBQ-Plus</b><br>Fresatura calcola le quattro scanalature passanti per la schiena e aggiorna dimensioni dei pannelli e piani di taglio.</p>'+
    '<p><b>Altri utensili disponibili</b><br>Il tempo per la levigatrice ETS 125 REQ è modificabile in Assistente. Troncatrice KS 120 REB, seghetto PSC 420 EB e pialletto EHL 65 EQ restano fuori dai calcoli.</p>')
}
function print(){
  if(tab==='kitchen'){
    if(kitchen.status().blocked)notify('Correggi la composizione o il formato dei fogli prima di stampare.')
    else window.print()
    return
  }
  if(tab==='draw'||tab==='assist'){window.print();return}
  if(layout.unplaced.length){notify('Correggi i pezzi fuori formato prima di stampare.');return}
  window.print()
}
window.addEventListener('beforeprint',()=>{
  const dialog=$('dialog')
  if(dialog.open&&dialog.importBook){$('print').innerHTML=dialog.importBook();return}
  if(tab==='kitchen'){$('print').innerHTML=kitchen.book();return}
  if(tab==='draw'){drawings.print(p,m,sel,$('print'));return}
  if(tab==='assist'){
    const selected=dialog.open?dialog.querySelector('.decision')?.dataset.id:undefined
    $('print').innerHTML=comparisonBook(p,report(),selected==null?null:rowById(selected));return
  }
  $('print').innerHTML=layout.unplaced.length?'<h2>Piano incompleto</h2>'+incomplete():book(p,m,layout)
})
window.addEventListener('afterprint',()=>{$('print').replaceChildren()})
function showPass(i){
  cut=cut===i?-1:i;sel='';work()
  const d=$('drawing')
  if(d.getBoundingClientRect().top<50)d.scrollIntoView({block:'center'})
}
function showJoint(i,k=0){
  const j=m.joints[i]
  if(!j)return
  joint=i;mark=k;jointId=j.edge+'_'+j.end
  if(tab!=='joint')navigate('joint')
  else work(true)
}
function drawingAt(step){
  const i=m.parts.indexOf(drawings.pick(m,sel))+step
  if(m.parts[i]){sel=m.parts[i].id;drawings.setPage(0);work()}
}
function toggleScene(name){flags[name]=!flags[name];modelView();hint()}
const actions={
  ...kitchen.actions,toKitchen:()=>{$('dialog').close();navigate('kitchen')},
  file:menu,help,levels,widths,loads,
  clearLoads:()=>{$$('#loads input').forEach(el=>el.value='');$('levelError').textContent=''},
  tools:machines,close:()=>$('dialog').close(),
  open:()=>{$('dialog').close();$('input').click()},
  save:()=>tab==='kitchen'?kitchen.save():saveFile('.incastro.json',JSON.stringify(p,null,2),'application/json'),
  undo:()=>undo(false),redo:()=>undo(true),print,csv,
  toDraw:()=>navigate('draw'),
  drawing:b=>{
    sel=b.dataset.id||sel
    const idx=$('pocketPicker')?.value
    const focus=flags.single&&idx?m.byPart[sel]?.[+idx]?.joint:undefined
    drawings.select(p,m,sel,b.dataset.joint??focus);navigate('draw')
  },
  drawingPage:b=>{drawings.setPage(+b.dataset.index);work()},
  prevDrawing:()=>drawingAt(-1),nextDrawing:()=>drawingAt(1),
  strips:()=>{drawings.toggleStrips();work()},
  drawingZoom:()=>{drawings.toggleZoom();work()},
  drawingHTML:()=>drawings.download(p,m,sel,false),drawingSVG:()=>drawings.download(p,m,sel,true),
  toAssist:()=>navigate('assist'),filterChoices:b=>{filter=b.dataset.filter;work()},
  comparisonCSV:()=>saveRows('confronto',comparisonRows(report())),
  printComparison:()=>window.print(),
  costMethod:()=>modal('Criteri di confronto',comparisonMethod()),
  reviewChoice:b=>review(b.dataset.index),applyChoice:b=>adopt(b.dataset.index),
  currentCuts:()=>{$('dialog').close();navigate('cut')},
  exportOBJ:()=>saveFile('.obj',exportOBJ(m),'text/plain;charset=utf-8'),
  tryRecognition:()=>{$('dialog').close();openDesign(new File([exportOBJ(m)],'Prova del modello attuale.obj'))},
  toCut:()=>navigate('cut'),toParts:()=>navigate('parts'),toJoint:()=>navigate('joint'),
  toModel:()=>navigate('model'),toGroove:()=>navigate('groove'),toAnalysis:()=>navigate('analysis'),
  enableGroove:()=>change('backMode','groove'),
  variant:b=>update({...p,topFit:b.dataset.top,bottomFit:b.dataset.bottom}),
  dominoExample:()=>{update(dominoExample(p),true);$('dialog').close();navigate('joint')},
  ofExample:()=>{update({...fromTemplate(0,p),name:'Libreria OF 1400',backMode:'groove',bottomFit:'cover'},true);$('dialog').close();navigate('groove')},
  seeGroove:()=>{sel='B1';flags.explode=true;flags.open=true;navigate('model');cam('iso')},
  enable:()=>change('method','domino'),
  autoDomino:()=>change('domino.mode','auto'),
  fixJoint:b=>{
    const q=correctionOptions(p,m).find(o=>o.key===b.dataset.fix)?.q
    if(q&&update(q))notify('Tracciatura aggiornata. Annulla con ⌘ Z.')
  },
  dominoRules:()=>modal('Criteri DOMINO · DF 500',ruleText(p)),
  mark:b=>{mark=+b.dataset.index;work()},
  lens:b=>{lens=b.dataset.mode;work();hint()},
  resetJoint:()=>inspector?.fit(),
  seeTenons:()=>{
    sel='';flags.xray=true;flags.explode=false
    flags.focus=m.tenons.find(o=>o.joint===joint&&o.index===mark)?.id||''
    navigate('model');cam('iso')
  },
  xray:()=>{flags.focus='';toggleScene('xray')},
  cutOBJ:()=>saveFile(' - Mortase.obj',exportOBJ(m,'mortises'),'text/plain;charset=utf-8'),
  fullOBJ:()=>saveFile(' - DOMINO.obj',exportOBJ(m,'assembly'),'text/plain;charset=utf-8'),
  tryMilled:()=>openDesign(new File([exportOBJ(m,'mortises')],'Pannelli con mortase.obj')),
  mortiseCSV:()=>saveRows('mortase',mortiseRows(p,m)),
  isolate:b=>isolate(b.dataset.id||sel,b.dataset.side),section:showSection,exitDetail,technical:()=>toggleScene('technical'),
  dims:()=>toggleScene('dims'),explode:()=>toggleScene('explode'),openDoors:()=>toggleScene('open'),
  more:()=>scene?.zoom(1.22),less:()=>scene?.zoom(1/1.22),fit:()=>scene?.fit(),resetView:()=>cam('iso'),
  locate:()=>navigate('cut',true),unpick:()=>highlight(''),
  sheetPart:b=>{sel=b.dataset.id;navigate('cut',true)},
  showPart:b=>{sel=b.dataset.id;if(chose(sel)?.role==='door')flags.open=false;navigate('model')},
  sheet:b=>{sheet=+b.dataset.index;cut=-1;sel='';work()},
  cutrow:b=>showPass(+b.dataset.index),jointrow:b=>showJoint(+b.dataset.index),
  prevCut:()=>showPass(cut-1),nextCut:()=>showPass(cut+1),endCut:()=>showPass(-1),
  settings:()=>{$('workspace').className='showSettings'},
  components:()=>{$('workspace').className='showComponents'},closeSide,
  bay:b=>{bay=+b.dataset.index;fields()},
  uniform:()=>{const next=structuredClone(p);next.bays[bay].levels=[];update(next);$('dialog').close()},
  equal:()=>{update({...p,widths:[]});$('dialog').close()},
  new:b=>{update(fromTemplate(+b.dataset.index,p),true);$('dialog').close();closeSide()},
  dec:b=>increment(b,-1),inc:b=>increment(b,1)
}
function increment(b,step){
  const k=b.dataset.key
  change(k,(k==='bays'?p.bays.length:k==='n'?p.bays[bay].n:p.count)+step)
}
function number(str){return str.trim().match(/^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/)?Number(str.trim().replace(',','.')):NaN}
document.addEventListener('input',e=>{if(e.target.id==='sliceControl')setSlice(round(+e.target.value))})
document.addEventListener('change',e=>{
  const el=e.target,field=el.dataset.field
  if(el.id==='kSheet'){kitchen.chooseSheet(+el.value);$('kSheet').focus();return}
  if(el.id==='sliceOutput'){
    const z=number(el.value)
    if(!Number.isFinite(z)||z<0||z>round(m.D+m.rear)){
      el.value=fmt(flags.slice)
      notify('Indica una profondità tra 0 e '+fmt(m.D+m.rear)+' mm dal fronte del corpo.')
    }else setSlice(round(z))
    return
  }
  if(el.id==='sliceStop'&&el.value){setSlice(Number(el.value));return}
  if(el.id==='pocketPicker'){
    if(!el.value)cam('piece')
    else{
      scene?.focusPocket(+el.value);$$('[data-view]').forEach(b=>b.setAttribute('aria-pressed','false'))
      const slot=m.byPart[flags.single][+el.value]
      $('hint').textContent='G'+(slot.joint+1)+' · Ø '+fmt(slot.d)+' · Apertura '+fmt(slot.width)+' · Prof. '+fmt(slot.depth)+' · Battuta '+fmt(slot.stop)+' mm'
    }
    return
  }
  if(el.id==='tp-panel'){sel=el.value;drawings.setPage(0);work();$('tp-panel').focus();return}
  if(el.id==='tp-scope'){drawings.setScope(el.value);work();$('tp-scope').focus();return}
  if(el.id==='dfChoose'){showJoint(+el.value);return}
  if(!field||el.closest('dialog'))return
  const val=el.type==='checkbox'?el.checked:el.tagName==='SELECT'&&!['doors','fixed'].includes(field)?el.value:number(el.value)
  if(Number.isNaN(val)){notify('Inserisci un numero valido.');fields();return}
  if(field.startsWith('k.'))kitchen.change(field.slice(2),val)
  else change(field,val)
})
$('input').addEventListener('change',async e=>{
  const f=e.target.files[0];e.target.value=''
  if(!f)return
  await openDesign(f)
})
let lastRead=0
async function openDesign(f){
  const token=++lastRead
  const isCurrent=()=>lastRead===token
  $('app').setAttribute('aria-busy','true')
  const timer=setTimeout(()=>{if(isCurrent())notify('Lettura del file in corso…')},400)
  try{await loadDesign(f,isCurrent)}
  finally{
    clearTimeout(timer)
    if(isCurrent()){
      $('app').removeAttribute('aria-busy')
      if($('toast').textContent==='Lettura del file in corso…')$('toast').hidden=true
    }
  }
}
async function loadDesign(f,isCurrent){
  if(/\.(glb|obj|stl)$/i.test(f.name)){
    try{
      const dialog=$('dialog')
      await reference(f,dialog,size=>{
        const next=validate({...p,...size})
        if(!update(next))return false
        navigate('model');cam('iso');notify('Ingombro aggiornato. Controlla la disposizione interna.')
        return true
      },{project:p,saveFile,saveRows,isCurrent,rebuild:next=>{
        if(!update(next,true))return false
        notify('Mobile ricostruito. Controlla materiale, vena e giunti. Annulla con ⌘ Z.')
        return true
      }})
    }catch(e){if(isCurrent())notify(e.message)}
    return
  }
  try{
    if(f.size>1000000)throw Error()
    const data=JSON.parse(await f.text())
    if(!isCurrent())return
    if(data?.format==='incastro-cucina'){
      kitchen.load(data);closeSide();notify('Composizione aperta');return
    }
    const clean=readProject(data)
    update(clean,true);closeSide();notify('Progetto aperto')
  }catch{if(isCurrent())notify('File non valido. Apri un progetto JSON salvato da Incastro.')}
}
document.addEventListener('submit',e=>{
  e.preventDefault()
  if(['kRename','kStockForm'].includes(e.target.id)){kitchen.submit(e.target,number);return}
  if(e.target.id==='rename'){
    const name=new FormData(e.target).get('name').trim()
    if(!name)return
    update({...p,name});$('dialog').close()
  }
  if(e.target.id==='loads'){
    const q=structuredClone(p)
    for(const b of q.bays)delete b.loads
    for(const el of $$('#loads input')){
      if(!el.value.trim())continue
      const id=el.dataset.load,kg=number(el.value)
      if(!Number.isFinite(kg)||kg<0||kg>1000||Math.abs(kg*10-Math.round(kg*10))>1e-6){
        $('levelError').textContent=id+' richiede da 0 a 1000 kg, passo 0,1.'
        el.focus();return
      }
      const [i,k]=id.slice(1).split('.').map(v=>Number(v)-1)
      const b=q.bays[i]
      b.loads??=Array(b.n).fill(null)
      b.loads[k]=kg
    }
    if(update(q))$('dialog').close()
    return
  }
  if(e.target.id==='levels'||e.target.id==='widths'){
    const q=structuredClone(p)
    if(e.target.id==='levels')q.bays[bay].levels=$$('#levels input').map(el=>number(el.value))
    else q.widths=$$('#widths input').map(el=>number(el.value))
    try{validate(q);update(q);$('dialog').close()}catch(e){$('levelError').textContent=e.message}
  }
})
document.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(b){
    const d=b.dataset
    if(d.tab)navigate(d.tab)
    if(d.view)cam(d.view)
    if(d.act)actions[d.act]?.(b)
    if(d.group){
      if(expanded.has(d.group))expanded.delete(d.group);else expanded.add(d.group)
      components()
    }
    if(d.pick){highlight(d.pick);closeSide();if(!scene)modelView()}
    return
  }
  const kitchenRow=e.target.closest('[data-kmodule]')
  if(kitchenRow){kitchen.pick(+kitchenRow.dataset.kmodule);return}
  const el=e.target.closest('[data-cutrow],[data-jointrow],[data-piece],[data-pick],[data-choice]')
  if(el){
    const d=el.dataset
    if(d.cutrow)showPass(+d.cutrow)
    if(d.choice)review(d.choice)
    if(d.jointrow)showJoint(+d.jointrow)
    if(d.piece&&tab==='kitchen')kitchen.pick(+d.piece.slice(1,3)-1)
    if(d.piece&&tab==='cut'){sel=d.piece===sel?'':d.piece;cut=-1;work()}
    if(d.pick&&!scene){highlight(d.pick);modelView()}
  }
})
document.addEventListener('keydown',e=>{
  if($('dialog').open)return
  if(e.key==='Escape'&&tab==='model'&&(flags.single||flags.section)&&e.target.closest('#modelExtra')){
    e.preventDefault();exitDetail();return
  }
  if(e.target.matches('input,select')){
    if(e.key==='Enter')e.target.blur()
    if(e.key==='Escape')fields()
    return
  }
  if(e.key==='Escape'){closeSide();if(tab==='model'){if(flags.single||flags.section)exitDetail();else highlight('')}}
  if(e.metaKey||e.ctrlKey){
    const k=e.key.toLowerCase()
    if(['s','z','y','p','o'].includes(k)){
      e.preventDefault()
      if(k==='z'||k==='y')undo(k==='y'||e.shiftKey)
      else actions[{p:'print',s:'save',o:'open'}[k]]()
    }
  }
})
renderIcons()
try{scene=scene3D($('host'),id=>typeof id==='string'?highlight(id):showJoint(id.joint,id.index),()=>{$$('[data-view]').forEach(el=>el.setAttribute('aria-pressed','false'));hint()},movePart)}
catch(e){console.error(e)}
recalc()
