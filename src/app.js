import {fleetDefaults} from './parco.js'
import {cutSize,bandNote} from './bordi.js'
import {connectorRows,connectorWarning,cutTitles,connectorNotice,modelNote} from './connettori.js'
import {materials,supplyHeaders} from './consumi.js'
import {families,gallery,createFamily,changeFamily,familyFields,edgeFields,edgeDialog} from './progetti-ui.js'
import {mitreOptions,mitreLabel,cutDescription} from './coste.js'
import {familyCaption,movementText} from './famiglie.js'
import {fieldEnter} from './runtime/input.js'
import {mountBending} from './engine/bending.js'
import {savedCaption,watchProjects,openProject,keepProject,historyDialog} from './runtime/projects.js'
import {unwrap} from './runtime/archive.js'
import {switchDomino,machineFor} from './domino.js'
import {simpleView} from './vista-compatibile.js'
import {chf} from './shop-dati.js'
import {catalogue} from './shop.js'
import {installedMap} from './shop-montaggi.js'
import {mountPanel,readOpening} from './ispezione.js'
import {finishButton} from './materiali.js'
import {spazio} from './spazio.js'
import {fitEditor} from './editor-cucina.js'
import {cutoutRows} from './piani.js'
import {deviceNames,openCase} from './incasso.js'
import {cucina} from './modulorapido.js'
import {laboratorio} from './laboratorio.js'
import {tavole} from './insieme.js'
import {editHardware} from './frontali.js'
import {hasFront,faceLabel,hardwareRows,hardwareWork,panelFeatures,hingeDefaults,copyHardware} from './ferramenta.js'
import {newProject,hardwareExample,concealedExample,insetExample,dominoExample,fromTemplate,readProject,validate,templates,design,fmt,levelsOf,stockOf,mats,widthsOf,round} from './mobile.js'
import {reference} from './riferimento.js'
import {dominoFields,dominoPage,ruleText,mortiseRows,correctionOptions} from './scheda.js'
import {createInspector} from './giunto3d.js'
import {exportOBJ,encodeCSV} from './scambio.js'
import {compare} from './assistente.js'
import {assistantPage,assistantFields,assistantDetails,comparisonRows,comparisonMethod} from './confronto.js'
import {supportFields,setSupport} from './rinforzi.js'
import {hangingFields,setHanging} from './sospensioni.js'
import {construction,plinthControl,backType,grooveFields,checkFields,analysisPage,groovePage} from './officina.js'
import {plan} from './tagli.js'
import {kerfText,passText,sawWork} from './seghe.js'
import {drawing} from './tavola.js'
import {workTools} from './strumenti.js'
import {kitchenController} from './moduli.js'
import {drawingController} from './schedetecniche.js'
import {book} from './stampa.js'
import {comparisonBook} from './rapporti.js'
import {opposite,sectionFrame,sectionMarks} from './viste.js'
import {scene3D} from './scena.js'
import {icon,renderIcons} from './icons.js'

const $=id=>document.getElementById(id), $$=s=>Array.from(document.querySelectorAll(s))
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const dims=(...values)=>values.map(fmt).join(' × '),pct=f=>fmt(Math.round(f*1000)/10)+'%'
const numSheets=n=>n===1?'1 foglio':n+' fogli'
const multi=(a,f)=>a.map(f).join('')
const title=text=>'<h3>'+text+'</h3>'
const act=(action,text,symbol,cls='',attr='')=>'<button data-act="'+action+'" class="'+cls+'" '+attr+'>'+(symbol?icon(symbol):'')+text+'</button>'
const iconAct=(action,label,symbol,cls='',attr='',hint=label)=>act(action,'',symbol,('iconButton '+cls).trim(),
  'aria-label="'+esc(label)+'" title="'+esc(hint)+'" '+attr)
const warn=text=>'<div class="warn">'+icon('warning')+'<div>'+text+'</div></div>'
const key='incastro.progetto.v1'
const closed=new Set(['model-Costruzione'])
let kitchenSelected=false
let panelMode='settings',labStart='',optimizeKitchen=false
const inKitchen=()=>tab==='kitchen'||(tab==='optimize'&&optimizeKitchen)
let simpleScene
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
fieldEnter(document)
// Misura il solo spazio riservato alle barre, anche con zoom o barre
// sovrapposte. Il campione non dipende dal layout delle viste 3D.
function measureGutter(){
  const probe=document.createElement('div')
  probe.style.cssText='position:fixed;inset:0 auto auto 0;width:100px;height:40px;contain:strict;visibility:hidden;overflow:auto;scrollbar-gutter:stable both-edges'
  document.body.append(probe)
  const value=(probe.offsetWidth-probe.clientWidth)/2+'px'
  probe.remove()
  const style=document.documentElement.style
  if(style.getPropertyValue('--scroll-edge')!==value)style.setProperty('--scroll-edge',value)
}
measureGutter()
window.addEventListener('resize',measureGutter)
$('dialog').addEventListener('close',()=>{
  const dialog=$('dialog')
  if(!dialog.open)dialog.classList.remove('view-tool','view-full')
})
watchProjects(notify)
const ui={act,iconAct,printTools,count,field,select,toggle,section,heading,table,cell,multi,dims,warn}
const drawings=drawingController(ui,saveFile)
const kitchen=kitchenController(ui,{current:()=>p,articles:()=>store.articles(),mounts:(p,m,id)=>installedMap(store.mounts(p,m),id+'-'),webgl:()=>!!scene,notify,modal,fields,paint,saveFile,
  enter:()=>navigate('kitchen'),close:()=>$('dialog').close(),edit:q=>{update(q,true);closeSide();cam('iso')}})
let mounted=[]
const store=catalogue({kitchen:a=>kitchen.use(a),activeKitchen:()=>kitchenSelected?kitchen.activeKitchen():null,saveUnit:(index,q)=>kitchen.saveUnit(index,q),inspect:inspectMount,state:()=>({p,m,sel,bay,layout,kitchenSelected}),modal,saveFile,notify,update,navigate,hardware,
  showFinish:()=>{if(tab==='model'&&sel)highlight('');else if(tab==='shop')sel=''}})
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
p=openProject(key,readProject)??p
function autosave(){
  storeOK=keepProject(key,p)
}
function update(next,reset=false){
  try{validate(next)}catch(e){notify(e.message);fields();return false}
  $('toast').hidden=true
  if(reset)kitchenSelected=!!next.builtin
  if(JSON.stringify(next)===JSON.stringify(p)){
    fields()
    if(reset)navigate('model')
    return true
  }
  past.push(p);if(past.length>80)past.shift();future=[]
  p=next
  if(reset){
    closeSide();bay=0;sel='';jointId='';mark=0;expanded.clear();flags={dims:true,explode:false,open:false,xray:false}
    tab='model';panelMode='settings';expand(false);$('settings').scrollTop=0
  }
  recalc()
  if(reset)cam('iso')
  return true
}
function undo(redo){
  if(inKitchen())return kitchen.undo(redo)
  const src=redo?future:past
  if(!src.length)return
  ;(redo?past:future).push(p);p=src.pop();recalc()
}
function recalc(){
  comparison=null
  leaveMount()
  m=design(p);layout=plan(m.parts,stock());area=fmt(Math.round(m.parts.reduce((v,o)=>v+cutSize(o).a*cutSize(o).b,0)/10000)/100)
  const index=m.joints.findIndex(o=>o.edge+'_'+o.end===jointId)
  joint=index<0?Math.max(0,m.joints.findIndex(o=>o.force!==null)):index
  if(index<0||mark>=m.joints[joint]?.marks.length)mark=0
  if(m.joints.length)jointId=m.joints[joint].edge+'_'+m.joints[joint].end
  else flags.xray=false
  sheet=0;cut=-1;bay=Math.min(bay,p.bays.length-1)
  if(!chose(sel))sel=''
  if(!hasFront(p)){flags.open=false;flags.aperture=0}
  if(!chose(flags.movePart))flags.movePart=''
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
    iconAct('dec','Riduci '+label,'minus','','data-key="'+key+'" '+(v<=min?'disabled':''))+'<b>'+v+'</b>'+
    iconAct('inc','Aumenta '+label,'plus','','data-key="'+key+'" '+(v>=max?'disabled':''))+'</div></div>'
}
function toggle(key,label,on,disabled=false){
  return '<label class="line toggle"><span>'+label+'</span><input type="checkbox" role="switch" data-field="'+key+'" '+(on?'checked':'')+(disabled?' disabled':'')+'></label>'
}
function section(head,html,tag=''){
  if(!head)return '<div class="block">'+html+'</div>'
  const id=tab+'-'+head
  return '<section class="block"><h3 class="blocktitle"><button data-section="'+esc(id)+'" aria-expanded="'+!closed.has(id)+'">'+
    head+tag+icon(closed.has(id)?'plus':'minus')+'</button></h3><div class="params">'+html+'</div></section>'
}
function swatch(k){return '<i class="swatch '+k+'" style="background-color:'+mats[k][1]+'"></i>'}
function hardwareLinks(b){
  const items=hardwareWork(m).filter(h=>h.bay===bay&&!h.mount&&!['hanger','threaded'].includes(h.kind))
  const cuts=items.filter(h=>h.kind==='notch').length
  const info=m.hardwareIssues.length?'<p class="note hw-error">Forature sospese · '+m.hardwareIssues[0]+'</p>':
    items.length?'<div class="hw-row">'+act('drawing',(items.length-cuts)+' fori'+(cuts?' · '+cuts+' scassi':'')+' · Tavole','ruler','link','data-id="'+items[0].part+'" data-hole="'+items[0].id+'"')+
    act('hardwareCSV',m.notches.length?'CSV ferramenta':'CSV fori','download','link')+'</div>':''
  return info+
    (hasFront(p)&&scene?'<div class="hw-row"><label class="hw-slide">Apertura<input id="hwSlide" type="range" min="0" max="100" value="'+(flags.aperture||0)+'"><span>'+(flags.aperture||0)+'%</span></label></div>':'')
}
function hardware(b,source=p,notes=[]){
  const i=Number(b.dataset.bay??bay)
  editHardware(source,i,modal,(next,hole)=>{
    bay=i
    if(!update(next))return
    $('dialog').close()
    if(hole?.mount&&!hole.part){drawings.setScope('mount');navigate('draw')}
    else if(hole){sel=hole.part;drawings.select(p,m,sel,undefined,hole.id);navigate('draw')}
    else{navigate('model');if(m.hardwareIssues.length)notify('Forature sospese. '+m.hardwareIssues[0])}
  },null,b.dataset.pensile?'wall':'edit')
  if(notes.length)$('hardware').querySelector('.hw-nav').insertAdjacentHTML('afterend','<p class="sh-attention"><b>Bozza dallo Shop.</b> Restano i dati del profilo per le quote mancanti. '+esc(notes.join(' '))+'</p>')
}
function progress(value){
  const slider=$('hwSlide')
  if(slider){slider.value=value;slider.nextElementSibling.textContent=value+'%'}
  const range=$('mtRange')
  if(range){
    range.value=value
    const reading=readOpening(m,flags,value)
    range.setAttribute('aria-valuetext',value+'% · '+reading)
    $('mtRead').textContent=reading
  }
}
function setOpening(value,animate=false){
  const reset=flags.explode||flags.section||flags.open||flags.xray||flags.single
  const part=chose(sel)
  const only=part?.drawer||part?.role==='door'?sel:''
  Object.assign(flags,{aperture:value,movePart:only,open:false,explode:false,section:false,xray:false,single:'',focus:''})
  if(reset){flags.aperture=0;modelView();flags.aperture=value}
  sceneButtons()
  if($('mtRange'))document.querySelector('[data-act=mountPlay]').textContent=value?'Chiudi':'Apri'
  scene?.opening(animate,progress)
  hint()
}
function leaveMount(){
  if(flags.install)Object.assign(flags,{install:null,mountKey:'',aperture:0,movePart:''})
}
function inspectMount(row,key=''){
  if(!scene)return notify('Per vedere la ferramenta sul modello attiva WebGL 2.')
  const keep=flags.install===row||!!key&&!flags.install
  $('toast').hidden=true
  sel=''
  Object.assign(flags,{install:row,mountKey:key,open:false,explode:false,section:false,single:'',xray:false,
    focus:'',movePart:'',aperture:keep?flags.aperture:0})
  if(tab!=='model')navigate('model')
  else{closeSide();modelView()}
  if(key){scene.focusFitting();setActiveView()}
  else cam('iso')
  hint()
}
function pickModel(hit){
  if(hit?.kit)return actions.kitView({dataset:{kit:hit.kit,component:hit.id}})
  if(hit?.article)return inspectMount(hit.article,hit.group)
  if(flags.install)return
  if(typeof hit==='string')highlight(hit)
  else showJoint(hit.joint,hit.index)
}
function props(){
  const b=p.builtin,opening=b?section(deviceNames[b.kind],act('soloFit','Configura incasso','edit','outline hw-launch')+
    (m.parts.some(o=>o.cutouts?.length)?act('soloCuts','Scassi CSV','download','link'):'')+
    (b.ref?'<p class="note">'+esc(b.ref.name)+'</p>':'')+m.fitIssues.map(s=>warn(esc(s))).join('')):''
  if($('workspace').dataset.tool!=='build')return opening+toolFields()
  if(p.family)return familyFields(p,ui)+section('',edgeFields(p,ui))
  if(b?.kind==='dishwasher')return opening+section('Montaggio',construction(p,ui)+field('base','Altezza zoccolo',p.base)+field('gap','Fuga frontale',p.gap))
  return opening+section('Costruzione',(b?'':select('fixed','Ripiani',+p.fixed,[[1,'Fissi'],[0,'Mobili']]))+
    (hasFront(p)?field('gap','Fuga frontali',p.gap):'')+
    backType(p,select)+(p.back?field('back','Spessore schiena',p.back):'')+field('base','Zoccolo',p.base)+
    plinthControl(p,toggle)+supportFields(p,ui)+(openCase(b)?'':hangingFields(p,ui)+
    act('toGroove','Scanalature OF 1400','groove','link')))+
    section('Montaggio',construction(p,ui)+edgeFields(p,ui))
}
function shop(){
  const s=stock()
  const mixed=s.saw==='mixed',usage=sawWork(layout,s)
  return section('Foglio standard',field('stock.w','Lunghezza',s.w)+field('stock.h','Larghezza',s.h)+field('stock.trim','Rifilo per lato',s.trim)+
    '<p class="note">Utile '+dims(s.w-2*s.trim,s.h-2*s.trim)+' mm. Per lo Shop vale il formato della scheda. Il rifilo vale per tutti i fogli.</p>'+toggle('grain','Rispetta la vena',p.grain))+
    section('Sega','<div class="fits">'+select('stock.saw','Macchina',p.stock.saw,[['tsc','TSC 55 KEB'],['dewalt','DWE7492'],['mixed','TSC + DWE'],['compact','TSC + CSC SYS 50']])+'</div>'+
      (mixed?field('stock.tsc','Solco TSC',s.tsc)+(s.bench==='csc'?field('stock.csc','Solco CSC',s.csc):field('stock.dewalt','Solco DWE',s.dewalt))+field('estimate.benchMax','Al banco fino a',s.benchMax)+
        '<p class="note">Rifili e prima divisione con la TSC. Per i tagli successivi assegno il banco solo se il lato maggiore della sezione rientra nel limite scelto e la quota e il solco lo permettono.</p>'+
        '<div class="machine">TSC · '+usage.runs.tsc+' passate<br>'+(s.bench==='csc'?'CSC · '+usage.runs.csc:'DWE · '+usage.runs.dewalt)+' passate<br>Cambi sega · '+usage.changes+'</div>':
        field('stock.'+s.saw,'Solco lama',s.kerf))+
      '<p class="note">Valori iniziali di esempio. Misura il solco di ogni lama su uno scarto.</p>'+
      (s.bench==='csc'?field('stock.cscFence','Guida CSC',s.fence)+field('stock.cscCross','Trasversale CSC',s.cross)+'<p class="note">CSC SYS 50 · Solo dopo la prima divisione, entro i limiti impostati. Con corsa 0 i trasversali restano sulla TSC.</p>':s.saw!=='tsc'?field('estimate.fence','Guida DWE',p.estimate.fence)+field('estimate.cross','Trasversale DWE',p.estimate.cross)+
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
    section('Montaggio',(p.family?'':construction(p,ui))+edgeFields(p,ui))+
    section('Altri utensili',act('toGroove',p.family?'Fresatura':'Schiena e OF 1400','groove','link')+'<br>'+act('tools','Vedi utensili','settings','link'))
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
function settingsHead(name){
  return '<div class="asidehead"><h2>'+name+'</h2>'+iconAct('closeSide','Chiudi pannello','close','sideClose')+'</div>'
}
function fields(){
  if(tab==='optimize')return
  const panel=$('settings'),top=panel.scrollTop
  const name={kitchen:'Modulo',cut:'Impostazioni',joint:'Giunzioni',groove:'Fresatura',analysis:'Simulazione',assist:'Confronto'}[tab]
  const fresh=document.createElement('div')
  fresh.innerHTML=tab==='model'?props():name?settingsHead(name)+
    (tab==='kitchen'?kitchen.fields():tab==='cut'?shop():tab==='groove'?grooveFields(p,ui):tab==='analysis'?checkFields(p,ui):tab==='assist'?assistantFields(p,ui):jointProps()):''
  reconcile(panel,fresh)
  panel.scrollTop=top
}
function change(field,value){
  const next=structuredClone(p)
  const b=next.bays[bay]
  switch(field){
    case 'fleet.xlTime':next.fleet??=fleetDefaults();next.fleet.xlTime=value;break
    case 'domino.machine':switchDomino(next.domino,value);break
    case 'mitresEnabled':next.mitres=value?mitreOptions(next).map(o=>o.key):[];break
    case 'bays':
      next.widths=[]
      if(value>next.bays.length)next.bays.push({n:b.n,doors:b.doors,levels:[...b.levels],...copyHardware(b)})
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
    case 'doors':b.doors=value;if(value&&!b.hinge)b.hinge=hingeDefaults();break
    default:if(field.startsWith('volume.')||field.startsWith('table.'))changeFamily(next,field,value)
      else if(field.startsWith('supports.'))setSupport(next,field.slice(9),value)
      else if(field.startsWith('hanging.'))setHanging(next,field.slice(8),value)
      else if(field.includes('.')){const [group,key]=field.split('.');next[group][key]=value}
      else next[field]=value
  }
  if(next.mitres?.length&&['base','floorSides','volume.faces','volume.opening','volume.lid','table.legs'].includes(field)){
    const available=new Set(mitreOptions(next).map(o=>o.key))
    next.mitres=next.mitres.filter(k=>available.has(k))
  }
  if(!update(next)&&field==='backMode'&&value==='groove'&&tab==='model')navigate('groove')
}
const groups={side:'Fianchi',cap:'Cielo e fondo',divider:'Divisori',shelf:'Ripiani',door:'Ante',drawer:'Cassetti',back:'Schiena',base:'Zoccolo',cleat:'Sospensione',wall:'Fronte e retro',lid:'Coperchio',leg:'Gambe',foot:'Pattini',apron:'Fasce',tabletop:'Piano del tavolo'}
const roleOf=o=>o.drawer?'drawer':['top','bottom'].includes(o.role)?'cap':o.role
function thumb(k){
  const box=(x,y,w,h,q)=>'<g transform="translate('+x+' '+y+')" stroke="#333" stroke-width=".8" stroke-linejoin="round"><path d="M0 0l'+q+' '+(-q*.55)+'h'+w+'l-'+q+' '+(q*.55)+'z" fill="#fff"/><path d="M0 0v'+h+'h'+w+'v-'+h+'Z" fill="#eee"/><path d="M'+w+' 0l'+q+' '+(-q*.55)+'v'+h+'l-'+q+' '+(q*.55)+'Z" fill="#ccc"/></g>'
  const obj={drawer:box(4,25,22,6,9)+box(4,17,22,6,9)+box(4,9,22,6,9),side:box(6,10,3,22,10)+box(19,10,3,22,10),divider:box(11,10,3,22,13),cap:box(3,24,21,3,11)+box(3,14,21,3,11),shelf:box(3,26,21,2,11)+box(3,20,21,2,11)+box(3,14,21,2,11),back:box(6,8,23,22,3),door:box(6,8,11,22,3)+box(19,8,11,22,3),cleat:box(3,20,27,6,4)+box(3,10,27,6,4),base:box(3,20,22,6,10)}
  return '<svg aria-hidden="true" viewBox="0 0 38 38" width="35" height="35">'+(obj[k]||obj[['tabletop','lid','foot'].includes(k)?'cap':k==='leg'?'side':'back'])+'</svg>'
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
  el.innerHTML='<div class="tree">'+rows+'</div><div class="summary"><h3>Piano di taglio</h3><div class="minis">'+mini+'</div>'+
    '<div class="totals"><b>'+status()+'</b><span>'+area+' m²</span></div>'+
    act('toCut','Piano di taglio','next','primary wide')+'</div>'
  el.querySelector('.tree').scrollTop=top
}
function highlight(id,keep=false){
  if(tab==='model'&&flags.single&&id!==flags.single){
    if(id&&chose(id))return isolate(id)
    return exitDetail()
  }
  if(flags.install&&id&&!keep){leaveMount();modelView();cam('iso')}
  sel=keep||id!==sel?id:''
  const o=chose(sel)
  if(o)expanded.add(roleOf(o))
  scene?.select(sel)
  simpleScene?.select(sel)
  $('selected').innerHTML=o&&!flags.single&&!flags.section?'<b>'+o.id+' · '+o.name+'</b><span>'+dims(o.a,o.b,o.t)+' mm</span>'+
    (o.bay!=null?iconAct('hardware','Ante e cassetti','edit','','data-bay="'+o.bay+'"'):'')+
    iconAct('finish','Materiale del pannello','layers')+
    (scene?iconAct('isolate','Isola il pannello','box'):'')+iconAct('drawing','Tavola del pannello','ruler')+
    iconAct('locate','Mostra nel foglio di taglio','cut')+iconAct('unpick','Deseleziona','close'):''
  if(tab==='model'){if($('workspace').dataset.tool==='material')fields();components();syncBench()}
}
// Le tre viste ortogonali condividono il pulsante con la vista opposta.
function reverseView(e){
  const b=e.target.closest('#cam [data-direction]')
  if(!b)return
  e.preventDefault()
  cam(b.dataset.direction===b.dataset.view?opposite[b.dataset.view]:b.dataset.view)
}
$('cam').addEventListener('contextmenu',reverseView)
$('cam').addEventListener('keydown',e=>{if(e.shiftKey&&e.key===' '&&!e.repeat)reverseView(e)})
function cam(view){
  if(flags.single&&view==='iso')view='piece'
  if($('pocketPicker'))$('pocketPicker').value=''
  if(flags.mountKey)scene?.focusFitting(view)
  else (scene||simpleScene)?.fit(view)
  setActiveView(view)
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
function isolate(id,side,hole){
  leaveMount()
  if(!scene||!chose(id))return
  sel=id
  if(chose(id).bay!=null){bay=chose(id).bay;fields()}
  const lock=hole&&m.connectors?.byPart[id]?.find(h=>h.id===hole)
  if(lock)side=[['sx','dx'],['sotto','sopra'],['rear','front']][lock.axis][Number(lock.sign<0)]
  Object.assign(flags,{single:id,soloSide:side||m.holesByPart[id]?.[0]?.side||m.parts.find(o=>o.id===id)?.notches?.[0].side,section:false,xray:false,explode:false,focus:''})
  if(chose(sel).role==='door')flags.open=false
  closeSide()
  if(tab==='model')modelView();else navigate('model')
  cam('piece')
  if(lock){
    const picker=$('pocketPicker')
    picker.value=String(panelFeatures(m,id).indexOf(lock))
    picker.dispatchEvent(new Event('change',{bubbles:true}))
  }
}
function exitDetail(){
  leaveMount()
  flags.single='';flags.section=false
  modelView();cam('iso')
}
function showSection(){
  leaveMount()
  if(flags.section)return exitDetail()
  const dir=$('cam').querySelector('[aria-pressed=true]')?.dataset.direction
  const frame=sectionFrame(p,m,dir),stops=sectionMarks(m,frame)
  const initial=frame.view==='front'?stops[0]?.at:null
  Object.assign(flags,{section:true,single:'',xray:false,explode:false,focus:'',frame,slice:initial??round(frame.limit/2)})
  modelView();hint()
}
function setSlice(z){
  if(!Number.isFinite(z)||!flags.section)return
  scene.slice(z)
  $('sliceOutput').value=fmt(z)
  $('sliceControl').value=z
  const stops=$('sliceStop')
  stops.value=String(z)
  if(stops.selectedIndex<0)stops.value=''
}
function detailTools(){
  const o=chose(flags.single),extra=$('modelExtra')
  $('cam').hidden=!!o
  $('pieceCam').hidden=!o
  extra.hidden=!o&&!flags.section&&!flags.install
  extra.classList.toggle('mt-view',!!flags.install)
  $('stage').classList.toggle('detailing',!extra.hidden)
  if(flags.install){
    extra.innerHTML=mountPanel(mounted,flags,ui)
    progress(flags.aperture)
  }else if(o){
    const vertical=o.kind==='V'||o.kind==='F'
    const ends=vertical?['Basso','Alto']:o.kind==='T'?['Fronte','Retro']:['Sinistra','Destra']
    for(const [i,v] of ['endFirst','endLast'].entries())document.querySelector('[data-view="'+v+'"]').textContent=ends[i]
    const slots=panelFeatures(m,o.id),bored=m.holesByPart[o.id]?.length||o.notches||m.connectors?.byPart[o.id]
    extra.innerHTML='<b>'+o.id+' · '+o.name+'</b><span>'+dims(o.a,o.b,o.t)+' mm</span>'+
      (slots.length?'<select id="pocketPicker" aria-label="Inquadra una lavorazione"><option value="">'+slots.length+(bored?' lavorazioni':' mortase')+'</option>'+
        multi(slots,(slot,i)=>slot.kit?'<option value="'+i+'">'+slot.id+' · '+slot.job+' · '+slot.side+(slot.estimated?' · fondo indicativo':'')+'</option>':slot.kind==='notch'?'<option value="'+i+'">Scasso '+slot.hand+' · '+fmt(slot.w)+' × '+fmt(slot.h)+'</option>':slot.round?'<option value="'+i+'">'+slot.label+' · '+faceLabel[slot.side]+' · '+fmt(slot.u)+' / '+fmt(slot.v)+'</option>':'<option value="'+i+'">G'+(slot.joint+1)+' · '+(slot.face?'faccia ':'costa ')+slot.side+' · '+fmt(-slot.point[2])+' mm</option>')+'</select>':'')+
      act('drawing','Tavola','ruler','link')+act('exitDetail','Mobile intero','reset','link')
  }else if(flags.section){
    const stops=sectionMarks(m,flags.frame)
    extra.innerHTML='<label for="sliceControl">'+flags.frame.label+'</label><input type="range" id="sliceControl" min="0" max="'+flags.frame.limit+'" step="0.001" value="'+flags.slice+'">'+
      '<label><input type="text" inputmode="decimal" id="sliceOutput" aria-label="Profondità sezione" value="'+fmt(flags.slice)+'"> mm</label><select id="sliceStop" aria-label="Porta la sezione su una lavorazione"><option value="">Posizione libera</option>'+
      multi(stops,s=>'<option value="'+s.at+'" '+(s.at===flags.slice?'selected':'')+'>'+s.name+' · '+fmt(s.at)+' mm</option>')+'</select>'+
      act('exitDetail','Chiudi','close','link')
  }else extra.innerHTML=''
}
function sceneButtons(){
  const kit=flags.single?m.connectors?.byPart[flags.single]?.[0]:m.connectors?.pockets[0]
  $('kitView').hidden=$('emptyLocks').hidden=!!flags.install||!kit
  $('kitView').dataset.kit=kit?.kit||''
  $('emptyLocks').setAttribute('aria-pressed',!!flags.emptyLocks)
  const gear=document.querySelector('[data-act=fittings]')
  gear.hidden=!!flags.section||!!flags.single||!mounted.length
  gear.setAttribute('aria-pressed',!!flags.install)
  const markers=flags.install?.places.find(o=>o.key===flags.mountKey)?.holes.length
  for(const [k,v] of Object.entries({technical:!!flags.technical,section:!!flags.section,dims:flags.install?flags.mountLabels!==false:flags.dims,explode:flags.explode,openDoors:flags.open,aperture:!!flags.aperture,xray:flags.xray})){
    const b=document.querySelector('[data-act="'+k+'"]')
    b.setAttribute('aria-pressed',v)
    if(k==='dims'){
      b.disabled=!flags.install&&(flags.explode||!!flags.aperture&&!flags.single&&!flags.section)
      b.title=markers?'Riferimenti dei fori':'Quote esterne'
      b.setAttribute('aria-label',b.title)
    }
    if(k==='aperture')b.textContent=flags.aperture?'Chiudi':'Apri'
    if(flags.install){b.hidden=k!=='technical'&&!(k==='dims'&&markers);continue}
    b.hidden=!!flags.single&&['section','openDoors','xray','explode'].includes(k)||flags.section&&['openDoors','xray','explode'].includes(k)||k==='openDoors'&&!hasFront(p)||k==='aperture'&&(!hasFront(p)||!!flags.single||flags.section)||k==='xray'&&!m.tenons.length&&!m.connectors?.groups.length
  }
}
function modelView(){
  mounted=store.mounts(p,m).filter(r=>r.places.length)
  if(flags.install){
    flags.install=mounted.find(r=>r.id===flags.install.id&&r.target===flags.install.target)
    if(!flags.install)flags.mountKey=''
  }
  if(scene)detailTools()
  sceneButtons()
  if(scene){
    const articles=installedMap(flags.install?[flags.install]:mounted)
    scene.resize();scene.update(p,m,flags,articles)
  }
  else{
    simpleScene??=simpleView($('host'),$('scale'),id=>highlight(id),()=>setActiveView())
    simpleScene.update(p,m,flags.open)
    $('options').hidden=true
    $('retry3D').hidden=false
    $('pins').hidden=true
    $('measurements').hidden=true
  }
  highlight(sel,true)
}
function printTools(csv='',action='print',label='Stampa progetto'){
  const blocked=action==='print'&&layout.unplaced.length>0
  const button=iconAct(action,label,'print','primary',blocked?'disabled':'',
    blocked?'Risolvi i pezzi fuori formato prima della stampa':label)
  return csv?'<div class="exportGroup" role="group" aria-label="Esportazione e stampa">'+csv+button+'</div>':button
}
function settingsButton(){
  return iconAct('settings','Impostazioni','settings','outline mobileOnly','type="button" aria-controls="side"')
}
function heading(label,subtitle,csv=''){
  const shop=tab==='cut'||tab==='joint'||tab==='groove'
  const actions=(shop?settingsButton()+act('toLab','Laboratorio','lab','outline'):'')+printTools(csv)
  return '<div class="head"><div><h1>'+label+'</h1><p>'+subtitle+'</p></div><div>'+actions+'</div></div>'
}
const incomplete=()=>layout.unplaced.length?warn('<b>Piano incompleto.</b> '+layout.unplaced.join(', ')+' · '+(m.parts.some(o=>o.stockIssue)?esc(m.parts.map(o=>o.stockIssue).filter(Boolean).join(' '))+' Controlla le assegnazioni in Distinta. ':'')+'Verifica formato, spessore, rifilo e vena. La stampa è sospesa.'):''
const projectSupplies=()=>p.fleet||p.order?materials(p,m):[]
function partsPage(){
  const supplies=projectSupplies(),band=m.parts.some(o=>o.blank)
  return heading('Distinta pannelli',m.parts.length+' pezzi · '+area+' m² · '+status(),act('csv','CSV','download','outline','title="Scarica distinta CSV"'))+
    incomplete()+'<div class="card partsTable">'+table(['Codice','Pannello',band?'Taglio A':'Lato A',band?'Taglio B':'Lato B','Spessore','Materiale','Foglio',''],multi(m.parts,o=>{
      const i=sheetIdx(o.id)
      return '<tr class="'+(sel===o.id?'current':'')+'">'+cell('<b>'+o.id+'</b>')+cell(act('showPart',o.name,'','link','data-id="'+o.id+'"')+(o.mitres?.length?'<small class="edgeLabel">'+esc(mitreLabel(o))+'</small>':'')+(o.blank?'<small class="edgeLabel">Finito '+dims(o.a,o.b)+' · '+o.blank.name+' '+fmt(o.blank.thickness)+' mm</small>':o.bandIssue?'<small class="edgeLabel">'+esc(o.bandIssue)+'</small>':''))+cell(fmt(cutSize(o).a))+cell(fmt(cutSize(o).b))+cell(fmt(o.t))+cell(finishButton(o,p))+
        cell(i<0?'Fuori formato':act('sheetPart','<span>N.</span><span>Foglio</span>'+(i+1),'','link','data-id="'+o.id+'" title="Mostra '+o.id+' sul foglio '+(i+1)+'" aria-label="Foglio '+(i+1)+' · '+o.id+'"'))+cell('<span class="tp-pair">'+iconAct('drawing','Tavola '+o.id,'ruler','','data-id="'+o.id+'"')+iconAct('showPart','Vedi '+o.id+' nel modello','eye','','data-id="'+o.id+'"')+'</span>')+'</tr>'
    }))+'</div>'+(p.mitres?.length?'<p class="note spaced"><b>Coste a 45°</b> · A e B sono le misure sulle punte lunghe. Le tavole dei pannelli riportano le sezioni e le misure interne.</p>':'')+
    (supplies.length?'<div class="card tableBOM"><h2>Materiali di consumo</h2>'+table(supplyHeaders,multi(supplies,r=>'<tr>'+multi(r,v=>cell(esc(v)))+'</tr>'))+'</div>':'')+
    (m.tableHardware?'<div class="card tableBOM"><h2>Ferramenta del tavolo</h2>'+table(['Componente','Pezzi previsti','Controllo'],multi(m.tableHardware,r=>'<tr>'+cell(esc(r.name))+cell(r.qty)+cell(esc(r.note))+'</tr>'))+
      '<p class="note">'+esc(movementText(p))+'</p>'+act('tableShop','Apri la ferramenta nello Shop','fittings','link')+'</div>':'')+
    '<div class="note spaced">Quote nette in mm. '+(m.parts.every(o=>o.grain)?'Il lato A segue la vena, lungo il lato maggiore della schiena.':m.parts.some(o=>o.grain)?'Il lato A segue la vena sui pezzi vincolati. Gli altri pezzi possono ruotare.':'Vena libera. Rotazione di 90° consentita sul foglio.')+' '+(p.family?familyCaption(p)+'.':p.fixed?'Ripiani fissi tra i montanti.':'Ripiani mobili con 1 mm di gioco su ciascun lato.')+' '+(band?'Taglio al netto dei bordi indicati. Misura i centri sul pannello bordato e rifilato.':'Nessuna bordatura applicata.')+'</div>'
}
function cutPage(){
  const s=active()
  let html=heading('Piano di taglio',status()+' · '+m.parts.length+' pannelli · '+area+' m²',act('csv','CSV','download','outline','title="Scarica distinta CSV"'))+incomplete()
  if(!s)return html
  html+='<div class="sheetbar segments" role="group" aria-label="Fogli di taglio">'+multi(layout.sheets,(f,i)=>act('sheet','Foglio '+(i+1)+'<small>'+fmt(f.t)+' mm</small>','','','data-index="'+i+'" aria-pressed="'+(sheet===i)+'"'))+'</div>'
  const milled=s.items.filter(o=>chose(o.id)?.groove).map(o=>o.id)
  if(milled.length)html+='<div class="routing"><span>Da scanalare dopo il taglio · <b>'+milled.join(', ')+'</b></span>'+act('toGroove','Quote OF 1400','groove','link')+'</div>'
  const detail=s.items.find(o=>o.id===sel)
  const ofs=s.offcuts.filter(r=>Math.min(r.w,r.h)>=p.estimate.offcut).sort((a,b)=>b.w*b.h-a.w*a.h)
  const c=s.cuts[cut]
  const label=detail?'<b>'+detail.id+' · '+chose(detail.id).name+'</b> &nbsp; '+dims(detail.w,detail.h)+' mm '+(detail.rotated?' · Ruotato 90°':''):''
  const step=c?'<b>Taglio '+(cut+1)+'</b> · '+passText(stock(),c)+' · '+fmt(c.size)+' mm '+(c.axis==='x'?'da sinistra':'dall’alto')+' sulla sezione '+dims(c.section.w,c.section.h):''
  const stat=step||label||'Seleziona un pezzo o segui i tagli in ordine.'
  const steps=s.cuts.length?'<div class="passnav">'+(c?
    iconAct('prevCut','Taglio precedente','right','outline')+
    '<span>'+(cut+1)+' / '+s.cuts.length+'</span>'+
    iconAct('nextCut','Taglio successivo','right','outline',cut+1===s.cuts.length?'disabled':'')+
    iconAct('endCut','Chiudi sequenza','close'):
    act('nextCut','Segui i tagli','next','outline'))+'</div>':''
  html+='<div class="card sheet"><div class="line"><h3>'+esc(s.material)+' · '+dims(s.w,s.h,s.t)+' mm'+(s.offer?' · '+chf(s.offer.price):'')+'</h3><span>'+s.items.length+' pezzi · Resa '+pct(s.yield)+'</span></div>'+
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
function renderWork(refresh=false){
  inspector?.release()
  const el=$('work'),top=el.scrollTop
  if(tab==='shop'){store.mount(el);return}
  store.release()
  if(tab==='optimize'){
    const panel=$('settings'),sideTop=panel.scrollTop
    actions.openOptimizer({work:el,panel,section,header:settingsHead('Impostazioni'),button:settingsButton()})
    panel.scrollTop=sideTop
    el.scrollTop=refresh?0:top
    return
  }
  if(tab==='lab'){
    if(layout.unplaced.length||m.issues.length||m.hardwareIssues.length){
      el.innerHTML='<div class="page"><h1>Laboratorio</h1><p>Completa il progetto prima di generare il fascicolo.</p>'+
        (layout.unplaced.length?warn('Pezzi fuori formato · '+layout.unplaced.join(', '))+act('toCut','Rivedi il piano di taglio','cut','outline'):'')+
        (m.hardwareIssues.length?warn(esc(m.hardwareIssues.join(' ')))+act('hardware','Controlla la ferramenta','edit','outline'):'')+
        (m.issues.length?warn(esc(m.issues.join(' ')))+act('toJoint','Rivedi i giunti DOMINO','joint','outline'):'')+'</div>'
      return
    }
    const frame=document.createElement('iframe')
    frame.id='lab'
    frame.name=labStart
    frame.title='Laboratorio · '+p.name
    frame.srcdoc=laboratorio(p,m,layout,LAB_ASSETS,$('fonts').textContent)
    el.replaceChildren(frame)
    return
  }
  const previous=document.activeElement
  const refocus=el.contains(previous)&&previous.closest('.segments,.dfTabs,.passnav')
  el.innerHTML=tab==='model'?'':'<div class="page">'+({board:()=>tavole(p,m,ui),kitchen:kitchen.page,parts:partsPage,draw:()=>drawings.page(p,m,sel,!!scene,layout.unplaced.length),cut:cutPage,joint:jointPage,groove:()=>groovePage(p,m,ui),analysis:()=>analysisPage(p,m,layout,ui),assist:()=>assistantPage(p,report(),filter,ui)}[tab])()+'</div>'
  if(tab==='analysis'&&!p.family)mountBending(el,p,m)
  if(tab==='joint')inspectJoint()
  if(tab==='kitchen')kitchen.render()
  el.scrollTop=refresh?0:top
  // I gruppi vengono ricreati a ogni scelta. Mantieni visibili la selezione e il focus.
  for(const bar of el.querySelectorAll('.segments')){
    const chosen=bar.querySelector('[aria-pressed=true]')
    if(chosen&&bar.scrollWidth>bar.clientWidth)
      bar.scrollLeft=Math.max(0,chosen.getBoundingClientRect().right-bar.getBoundingClientRect().right)
  }
  if(refocus){
    const selector='button[data-act="'+previous.dataset.act+'"]'
    const target=refocus.matches('.passnav')
      ?el.querySelector('.passnav '+selector+':enabled')||el.querySelector('.passnav button:enabled')
      :el.querySelector(selector+'[aria-pressed=true]')
    target?.focus({preventScroll:true})
  }
}
function paint(){
  $('app').dataset.tab=tab
  $('app').dataset.family=p.family||'cabinet'
  $('testMenu').querySelector('[data-tab=analysis]').lastChild.textContent=p.table?'Analisi del tavolo':p.volume?'Analisi del volume':'Analisi dei ripiani'
  if(tab==='kitchen')$('file').setAttribute('aria-current','page')
  else $('file').removeAttribute('aria-current')
  for(const b of $$('#tools [data-tool=bays],#tools [data-tool=shelves]'))b.hidden=!!p.family
  if(p.family&&['bays','shelves'].includes($('workspace').dataset.tool))closeSide()
  const ks=inKitchen()?kitchen.status():null
  $('projectName').textContent=$('projectName').title=ks?.name||p.name
  document.title=(ks?.name||p.name)+' · Incastro Spazio'
  $('undo').disabled=ks?!ks.undo:!past.length;$('redo').disabled=ks?!ks.redo:!future.length
  $$('[data-tab]').filter(b=>b.tagName==='BUTTON').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab===tab))
  syncNavigation()
  $('partCount').textContent=m.parts.length
  showPanel()
  fields()
  if(tab==='model')modelView()
  work()
  if(ks){
    $('status').textContent=ks.message
    $('totals').textContent=ks.dims
    $('hint').textContent='Salva esporta la composizione completa.'
    return
  }
  const issue=layout.unplaced.length||m.issues.length||m.hardwareIssues.length
  $('status').innerHTML=issue?icon('warning',16)+(layout.unplaced.length?act('toCut',status(),'','link'):m.hardwareIssues.length?act('hardware','Forature sospese','','link'):act('toJoint','Giunti da verificare','','link')):
    storeOK?icon('check',16)+savedCaption(key):iconAct('save','Salva una copia del progetto','save','compact')
  $('totals').innerHTML=act('toParts',m.parts.length+' pannelli','layers','','title="Distinta pannelli"')+'<i class="sep"></i><span>'+area+' m²</span><i class="sep"></i>'+act('toCut',status()+' '+icon('diagonal',14),'cut','','title="Piano di taglio" aria-label="Piano di taglio · '+status()+'"')
  hint()
}
function hint(){
  if(tab==='shop'){$('hint').textContent='Prezzi in CHF · Catalogo sul dispositivo';return}
  if(tab==='model'&&flags.install){$('hint').textContent=flags.mountKey?'Trascina per ruotare · Esc per tornare al mobile':'Ferramenta · Scegli una posizione o fai clic sul componente per avvicinarti';return}
  if(tab==='model'&&flags.single){$('hint').textContent='Ruota il pezzo o scegli una lavorazione da vedere da vicino';return}
  if(tab==='model'&&flags.aperture&&!flags.section){$('hint').textContent='Apertura indicativa · Regola la corsa in Ripiani e ante';return}
  if(tab==='model'&&flags.section){$('hint').textContent='Verde · tasselli   /   Azzurro · schiena   /   Legno · sezione del pannello';return}
  if(tab==='model'&&m.connectors?.groups.length&&(flags.xray||flags.explode)){
    $('hint').textContent=flags.emptyLocks?'Sedi K vuote · Disattiva Sedi vuote per vedere i componenti':'Seleziona un connettore o apri Kit K per vedere il montaggio'
    return
  }
  const front=!!$('cam').querySelector('[data-direction=front][aria-pressed=true]')&&!flags.explode
  if(tab==='model'&&!scene){$('hint').textContent='3D semplificato · Ingombri dei pannelli · Trascina per ruotare';return}
  $('hint').innerHTML=tab==='model'?icon('mouse',16)+(flags.xray?(flags.focus?'G'+(joint+1)+' a '+fmt(m.joints[joint].marks[mark]+(m.joints[joint].edgeOffset||0))+' mm '+(['da sinistra','dal basso','dal fronte'][m.joints[joint].run??2]):'Seleziona un tassello per aprire il giunto'):front?'Trascina ripiani e divisori per spostarli':'Clicca una quota per modificarla &nbsp;·&nbsp; Trascina per ruotare'):tab==='joint'&&scene&&!noInspector&&lens!=='section'&&m.joints.length?'Trascina per ruotare · Scorri per lo zoom':'Quote in millimetri'
}
const smallScreen=matchMedia('(max-width: 820px)')
function showPanel(mode){
  if(mode)panelMode=mode
  const pieces=tab==='model'&&panelMode==='components'
  $('settings').hidden=pieces
  $('pieces').hidden=!pieces
  $$('#sideTabs [aria-controls]').forEach(b=>b.setAttribute('aria-pressed',!$(b.getAttribute('aria-controls')).hidden))
  if(mode&&tab!=='model'&&smallScreen.matches&&!$('workspace').classList.contains('showSettings')){
    $('stage').inert=$('work').inert=true
    $('workspace').classList.add('showSettings')
    $('side').querySelector(tab==='model'?'#sideTabs .sideClose':'#settings .sideClose')?.focus()
  }
}
function closeSide(source){
  hideInspector(source==='escape')
  $('stage').inert=$('work').inert=false
  if($('workspace').classList.contains('showSettings')){
    $('workspace').classList.remove('showSettings')
    document.querySelector(tab==='model'?'#mobileSettings':'#work .mobileOnly')?.focus()
  }
}
smallScreen.addEventListener('change',()=>{if(tab!=='model')closeSide()})
function expand(on){
  $('workspace').classList.toggle('expanded',on)
  const b=document.querySelector('[data-act=expand]')
  b.innerHTML=icon(on?'collapse':'fit')
  b.setAttribute('aria-pressed',on)
  b.title=on?'Mostra strumenti':'Nascondi strumenti'
  if(on){closeSide();highlight('')}
  b.setAttribute('aria-label',b.title)
}
function navigate(to,locate=false){
  if(to==='kitchen')kitchenSelected=true
  if(to==='optimize'&&tab!=='optimize')optimizeKitchen=tab==='kitchen'
  closeSide()
  if(to!=='model')leaveMount()
  if(to!=='model'&&(flags.single||flags.section)){
    flags.single='';flags.section=false
    cam('iso')
  }
  if(to!==tab){
    $('settings').scrollTop=0;$('work').scrollTop=0
    expand(false)
  }
  if(to==='lab')labStart=({cut:'sheet-'+sheet,joint:m.joints.length?'G'+(joint+1):m.connectors?.groups[0]?.id||(m.connectors?.missing.length?'K-missing':'no-domino'),
    groove:m.groove?'groove-F1':'no-groove'})[tab]||''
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
  const rows=[['Codice','Nome','A mm','B mm','Spessore mm','Materiale','Vena su A','Foglio','Posa X mm','Posa Y mm','Rotazione 90°','Origine X mm','Origine Y mm','Cava su faccia','Lunghezza cava mm','Lembo retro mm','Larghezza cava mm','Profondità cava mm',...(m.notches.length?['Fori ferramenta','Scassi passanti']:[])]]
  for(const o of m.parts){
    const i=sheetIdx(o.id),q=layout.sheets[i]?.items.find(x=>x.id===o.id)
    const groove=o.groove?[o.groove.face,...[o.groove.length,m.groove.offset,m.groove.width,m.groove.depth].map(fmt)]:['','','','','']
    rows.push([o.id,o.name,fmt(cutSize(o).a),fmt(cutSize(o).b),fmt(o.t),o.material,o.grain?'Sì':'Libera',...(q?[i+1,fmt(q.w),fmt(q.h),q.rotated?'Sì':'No',fmt(q.x),fmt(q.y)]:['Fuori formato','','','','','']),...groove,...(m.notches.length?[m.holesByPart[o.id]?.length||0,o.notches?.length||0]:[])])
  }
  if(m.parts.some(o=>o.cutouts?.length))rows.forEach((row,i)=>row.push(...(i?[m.parts[i-1].cutouts?.length||0,m.parts[i-1].cutouts?.some(c=>!c.checked)?'Da verificare':m.parts[i-1].cutouts?.length?'Sì':'']:['Scassi in pianta','Conferma dime'])))
  if(m.parts.some(o=>o.sequence))rows.forEach((row,i)=>row.push(i?m.parts[i-1].sequence||'':'Gruppo vena'))
  if(p.mitres?.length)rows.forEach((row,i)=>row.push(i?cutDescription(m.parts[i-1]):'Coste a 45° · punte lunghe e corte'))
  if(m.parts.some(o=>o.blank||o.bandIssue)){
    rows[0][2]='Taglio A mm';rows[0][3]='Taglio B mm'
    rows.forEach((row,i)=>{const o=m.parts[i-1];row.push(...(i?[fmt(o.a),fmt(o.b),bandNote(o)]:['A finito mm','B finito mm','Bordatura']))})
  }
  if(m.tableHardware)rows.push([],['Ferramenta del tavolo','Quantità','Controllo'],...m.tableHardware.map(r=>[r.name,r.qty,r.note]),[movementText(p)])
  const supplies=projectSupplies()
  if(supplies.length)rows.push([],supplyHeaders,...supplies)
  if(m.connectors?.cuts.length)rows.push([],cutTitles,...connectorRows(m.connectors))
  for(const item of m.connectors?.missing||[])rows.push(['INCOMPLETO',connectorWarning(item)])
  saveRows('distinta',rows)
}
function saveRows(label,rows){
  saveFile(' - '+label+'.csv',encodeCSV(rows),'text/csv;charset=utf-8')
}
function sizeButton(dialog){
  const large=dialog.classList.contains('view-full')
  return iconAct('sizeWindow',large?'Riduci finestra':'A tutto schermo',large?'collapse':'fit','','aria-pressed="'+large+'"')
}
function modal(name,content){
  const dialog=$('dialog')
  dialog.innerHTML='<div class="modalhead"><h2>'+name+'</h2>'+iconAct('close','Chiudi','close')+'</div><div class="modalbody">'+content+'</div>'
  const tool=dialog.querySelector('.ix,#studio,.sh-form')
  dialog.classList.toggle('view-tool',!!tool)
  dialog.classList.toggle('view-full',!!dialog.querySelector('#ixAssembly,#ixMotion,#studio,#ixPlan,#ixGrain,#ixTolerance,#ixSwap,#ixRoom,#ixGlue,#ixMates,#ixCompare,#ixOrder,#shPurchases'))
  if(tool)dialog.querySelector('.modalhead button').insertAdjacentHTML('beforebegin',sizeButton(dialog))
  dialog.scrollTop=0
  dialog.setAttribute('aria-label',name)
  if(!dialog.open)dialog.showModal()
}
function preview(k){
  const [,w,h,,base,counts,doors]=templates[k]
  const r=Math.min(85/w,67/h),W=w*r,H=h*r,L=W/counts.length,F=H-base*r
  const frame='<rect width="'+W+'" height="'+F+'" fill="#fff"/>'
  const plinth=base?'<rect x="2" y="'+F+'" width="'+(W-4)+'" height="'+base*r+'" fill="#ddd"/>':''
  const bays=multi(counts,(n,i)=>{
    const x=i*L
    const lines=i?'<path d="M'+x+' 0v'+F+'"/>':''
    if(!doors[i])return lines+multi(Array.from({length:n}),(_,j)=>'<path d="M'+x+' '+F*(j+1)/(n+1)+'h'+L+'"/>')
    const double=doors[i]===2
    const handle=x+(double?L/2:L)-3
    return lines+'<rect x="'+x+'" width="'+L+'" height="'+F+'" fill="#efefef"/>'+
      (double?'<path d="M'+(x+L/2)+' 0v'+F+'"/>':'')+
      '<path d="M'+handle+' '+(F*.42)+'v4'+(double?'m6 -4v4':'')+'"/>'
  })
  return '<svg aria-hidden="true" viewBox="0 0 96 76"><g stroke="currentColor" stroke-width="1.2" transform="translate('+(96-W)/2+' '+(76-H)/2+')">'+plinth+frame+bays+'</g></svg>'
}
function menu(category){
  const current=inKitchen()
  const selected=typeof category==='string'?category:current?'kitchen':p.family||'cabinet'
  const buttons=families(selected,ui)
  if(current&&selected==='kitchen')return kitchen.menu(buttons+(tab==='optimize'?act('toKitchen','Torna alla composizione','kitchen','outline'):''))
  const cabinet=selected==='cabinet'
  const options=cabinet?multi(templates,([name,w,h,d],i)=>act('new',preview(i)+'<b>'+name+'</b><small>'+dims(w,h,d)+' mm</small>','','template','data-index="'+i+'"')):gallery(p,selected,ui)
  const title=current?kitchen.status().name:p.name
  modal('Progetto','<div class="projectTools"><form id="'+(current?'kRename':'rename')+'"><label>Nome del progetto<input aria-label="Nome progetto" name="name" maxlength="72" required value="'+esc(title)+'"></label>'+
    '<button class="primary iconButton" aria-label="Rinomina progetto" title="Rinomina progetto">'+icon('check')+'</button></form>'+
    '<div class="fileTools" role="group" aria-label="File">'+iconAct('open','Apri progetto o importa un modello 3D','folder','outline')+iconAct('save','Salva una copia del progetto','save','outline')+'</div></div>'+
    '<div class="examples projectAccess">'+(!p.family&&!current?act('hardware','Editor ferramenta','edit','outline'):'')+
    act(current?'kHistory':'history',current?'Cronologia della cucina':'Cronologia del progetto','undo','link')+'</div>'+
    '<h3 class="assembly">Nuovo da modello</h3>'+buttons+'<div class="models" data-gallery="'+selected+'">'+options+'</div>'+
    '<p class="modelsHint">Il nuovo modello mantiene le impostazioni del laboratorio. Salva una copia per conservare il progetto attuale.</p>'+
    (cabinet?'<div class="examples"><span>Esempi</span>'+act('dominoExample','Libreria DOMINO','joint','link')+act('ofExample','Libreria OF 1400','groove','link')+'</div>'+
    '<div class="examples">'+act('hardwareExample','Ante e cassetti','doors','link')+act('concealedExample','Guide a scomparsa','layers','link')+act('insetExample','Madia a filo','box','link')+'</div>':'')+
    (current?'':    '<details class="exchange"><summary>Scambio 3D</summary><p>Apri un GLB, OBJ o STL per riconoscere i pannelli. Puoi anche provare il riconoscimento sul mobile attuale.</p>'+
    '<div class="filebuttons">'+act('exportOBJ',m.connectors?.cuts.length?'OBJ senza mortase né fori':'OBJ senza mortase','box','link')+act('tryRecognition','Prova riconoscimento','eye','link')+'</div>'+
    (m.connectors?.cuts.length?'<p>'+m.connectors.groups.length+' kit DOMINO · '+m.connectors.cuts.length+' sedi. L’assemblato e l’esploso includono i connettori come oggetti separati. '+connectorNotice(m.connectors)+'</p>':'')+
    (m.connectors?.missing.map(item=>warn(esc(connectorWarning(item)))).join('')||'')+
    (m.joints.length||m.holes.length||m.notches.length||m.connectors?.cuts.length?'<div class="filebuttons">'+act('cutOBJ',m.connectors?.cuts.length?'OBJ con sedi vuote':m.notches.length?'OBJ con scassi e fori':m.holes.length?'OBJ con forature':'OBJ con mortase','download','link')+(m.connectors?.groups.length?act('fullOBJ','OBJ assemblato','joint','link')+act('explodedOBJ','OBJ esploso','explode','link'):m.joints.length?act('fullOBJ','OBJ con tasselli','joint','link'):'')+'</div>':'')+
    (m.hardwareIssues.length?warn('Forature ferramenta sospese ed escluse dagli OBJ. '+m.hardwareIssues[0]):'')+'</details>'))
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
  modal('Guida rapida','<p><b>1. Modello.</b> Premi il logo per aprire Progetto. Premi una quota per modificarla. Apri <b>Vani</b> per mostrare i numeri sul modello. Premi un numero per modificare i ripiani di quel vano. Trascina il pannello dal titolo o dalla presa a sei punti. Usa le frecce per spostarlo e Esc per chiuderlo. In Officina trovi le tavole dei pannelli e il fascicolo Laboratorio.</p>'+'<p><b>1. Parti da un mobile.</b> Premi il logo in alto a sinistra per scegliere un esempio o rinominare il progetto. Salva scarica un file JSON riapribile con il pulsante della cartella. Il browser conserva, se disponibile, una copia del mobile e una della composizione cucina.</p>'+
  '<p><b>2. Modifica i vani.</b> Le dimensioni esterne includono ante, schiena e zoccolo. Ogni vano ha ripiani e ante propri. Scegli la posa sovrapposta o a filo per ante e cassetti nell’Editor ferramenta. Le quote manuali dei ripiani restano fisse finché non ne cambi il numero. Usa Quote ripiani per ridistribuirli.</p>'+
  '<p><b>3. Disegna sul fronte.</b> Seleziona Fronte e trascina i ripiani o i divisori. Nascondi le ante per vedere dentro. Nelle altre viste trascina per ruotare. Il righello mostra le quote, i tre strati separano i pezzi. Seleziona un pannello per trovarlo sul foglio.</p>'+
  '<p><b>Ante e cassetti.</b> Scegli il vano in Ripiani e ante e premi il pulsante con i cursori per aprire l’Editor ferramenta. Puoi anche aprirlo da Progetto. Scegli cerniere a tazza e guide laterali o a scomparsa. In Fori delle guide imposta il numero da 0 a 16 per binario, poi seleziona i centri o scrivi le quote. In Catalogo trovi anche i profili a filo. Regola le fughe e verifica la posa prevista per la ferramenta. In Importa PDF l’OCR locale legge anche le scansioni. Isola una vista e controlla le quote prima di trasferirle. Trascina i punti per spostare i fori. In Compatibilità confronta il pezzo e il carico con i limiti del profilo. I prezzi sono in CHF. Puoi avere cassetti sotto il primo ripiano e ante sopra. Apri mostra il movimento indicativo. Seleziona un pezzo per muovere la sola anta o il cassetto corrispondente.</p>'+
  '<p><b>Ferramenta 3D.</b> Scegli <b>Shop → In uso → Vedi sul mobile</b>. Seleziona una posizione per avvicinarti, poi usa Apri o trascina il cursore. I riferimenti H aprono le tavole. Il righello li nasconde. Le forme sono indicative e le posizioni seguono le lavorazioni del progetto.</p>'+
  '<p><b>Pensili.</b> Con Zoccolo a 0 apri Attaccaglie e binari in Struttura o scegli Pensili nell’Editor ferramenta. Seleziona Binario metallico. Importa la scheda PDF per i prefori sui fianchi, gli scassi della schiena S1 e i riferimenti sul binario. Controlla le quote, poi trasferiscile e premi Applica. Puoi salvare separatamente i due profili. Verifica le tavole F1, F2, S1 e Posa a parete. Portata e fissaggi a muro richiedono una verifica separata.</p>'+
  '<p><b>Materiali e Shop.</b> In Distinta premi il materiale di un pezzo. Scegli una finitura, una tinta MDF o un articolo dello Shop. Per il multistrato puoi indicare il numero di strati. Nello Shop filtra con In uso o Adatti. Fori e montaggio porta alle quote dichiarate. Verifica la proposta nell’editor prima di applicarla. Il menu con tre punti apre la lista acquisti e l’esportazione del catalogo locale.</p>'+
  '<p><b>4. Verifica prima del taglio.</b> Indica formato, spessore reale, rifilo e solco misurato. Il piano confronta più disposizioni rettilinee, senza garantire lo sfrido minimo. Stampa progetto include tutti i fogli. Le figure sono fuori scala.</p>'+
  '<p><b>5. Scegli la schiena.</b> In Fresatura abilita la scanalatura. Imposta la fresa, i giochi e la profondità della cava. In Montaggio scegli se cielo e fondo coprono le spalle. In Struttura attiva Fianchi fino a terra per integrare i lati dello zoccolo. Il fondo resta tra i fianchi.</p>'+
  '<p><b>6. Confronta le alternative.</b> In Assistente modifica i prezzi, i tempi e la priorità. Esamina le differenze prima di applicarle. Analisi stima la flessione dei ripiani con i dati del materiale. Verifica utensile, tenuta, ferramenta, supporti e fissaggi.</p>'+
  '<p><b>Giunti DOMINO.</b> Imposta i diametri che possiedi, lo spessore e il carico utile. Carichi singoli differenzia i ripiani. Seleziona un giunto e un centro per leggere i due affondi. L’icona del giunto nel modello rende visibili i tasselli nel mobile. Nei file precedenti la scelta resta manuale finché non attivi Automatica.</p>'+
  '<p><b>7. Importa un mobile.</b> La cartella apre anche GLB, OBJ e STL. Controlla scala e fronte, seleziona i pannelli e isola gli accostamenti. Il piano dei grezzi usa formato e materiale attuali. Il fissaggio effettivo va verificato.</p>'+
  '<p><b>8. Scegli cosa trasferire.</b> Ricostruisci mobile appare per scocche interamente riconosciute. Per importare solo l’ingombro scegli Applica le tre misure. Dal menu del progetto puoi esportare un OBJ con pannelli separati.</p>'+
  '<p><b>9. Prepara le tavole.</b> In Tavole apri Tavole dei pannelli, poi scegli il pezzo e il fascicolo. Stampa in A4 orizzontale oppure conserva il file HTML. Ogni centro è quotato da un bordo del singolo pannello. Sui divisori usa il verso indicato.</p>'+
  '<p><b>Fori della ferramenta.</b> U parte dalla costa cerniere sulle ante e dal fronte su fianco, divisorio o sponda. Per i ganci e gli scassi sul retro CR, misura U dal lato sinistro del cassetto visto di fronte. V parte dal basso. Sul fondo CB, forato da sotto, U parte dallo stesso lato e V dal fronte del fondo. Per i riscontri Fori 1:1 stampa al 100% e misura le due barre. Verifica sulla scheda della ferramenta e su scarto prima di lavorare.</p>'+
  '<p><b>Laboratorio.</b> In Officina apri Laboratorio per seguire le cinque fasi di lavoro. Scarica HTML conserva le schede, gli appunti e le spunte. Nel file autonomo usa Salva copia per trasferire i progressi.</p>'+
  '<p><b>10. Guarda dentro il modello.</b> Con WebGL 2 seleziona un pezzo, premi Isola e scegli la mortasa o il foro. Il clic destro o Maiusc + Spazio su Fronte, Lato sx e Alto mostrano Retro, Lato dx e Basso. Sezione e profondità parte dalla vista scelta o dal fronte della cassa in vista libera. Ruota il modello per osservare il taglio da altre angolazioni. Il tasto Esc torna al mobile.</p>'+
  '<p><b>11. Genera un mobile.</b> Premi il logo, scegli Moduli cucina, poi Composizione cucina e scegli base, pensile, colonna o su misura. Cassa esclude la sporgenza dei frontali e lo zoccolo. Ingombro li include. Aggiungi più moduli per tagliare insieme i pannelli. Il dischetto nella composizione salva tutti i moduli e i piani di lavoro.</p>'+
  '<p><b>12. Progetta gli incassi.</b> Nella composizione premi il logo e apri Esempio cucina con incassi. Scegli il modulo e usa Incasso. Con Piano di lavoro aggiungi scassi e fori. Conferma le dime sul pezzo reale prima di tagliare. In Shop puoi scegliere il prodotto e premere Usa in cucina.</p>'+
  '<p><b>13. Scegli i fissaggi.</b> In Shop scegli Giunzioni e connettori, poi famiglia e filetto. Confronta le schede per spessore e costo. Apri un inserto e usa Posiziona sul pannello per riportare i centri su modello, tavole e riscontri.</p>'+
  '<p><b>14. Controlla la posa.</b> Apri Verifiche per rilevare il locale, simulare le aperture, controllare le tolleranze, cambiare ferramenta e registrare la prova a secco. In Officina disponi i frontali a venatura continua, confronta le sequenze di lavorazione e segui il montaggio guidato 3D. In Composizione cucina questi strumenti operano sui moduli insieme.</p>'+
  '<p><b>Volumi e tavoli.</b> Scegli la categoria dal logo. Apri Struttura per scegliere pareti, coperchio, gambe o piano. Per il massello indica movimento previsto e corsa utile dei fissaggi e verifica i due valori in Tolleranze.</p>'+
  '<p><b>Coste e zoccoli.</b> In Struttura apri Scegli i lati per le giunzioni a 45°. Nelle tavole confronta punte lunghe e corte. In Giunti DOMINO configura lo zoccolo e segui le coppie G nel montaggio guidato.</p>'+
  '<p><b>Utensili.</b> Importa JSON o CSV, controlla le schede e premi Usa e poi Salva impostazioni. Per la troncatrice servono anche corsa, spessore e solco effettivo compatibili con le passate già sezionate.</p>'+
  '<p><b>Tastiera.</b> Invio convalida il campo. Per confermare un pulsante usa Spazio. Esc chiude la finestra.</p>'+
  act('tools','Utensili in laboratorio','settings','link'))
}
function machines(){
  $('dialog').close()
  navigate('optimize')
}
function print(){
  if(tab==='kitchen'){
    if(kitchen.status().blocked)notify('Correggi la composizione o il formato dei fogli prima di stampare.')
    else window.print()
    return
  }
  if(tab==='board'||tab==='draw'||tab==='assist'){window.print();return}
  if(layout.unplaced.length){notify('Correggi i pezzi fuori formato prima di stampare.');return}
  window.print()
}
window.addEventListener('beforeprint',()=>{
  const dialog=$('dialog')
  if(dialog.open&&dialog.importBook){$('print').innerHTML=dialog.importBook();return}
  if(tab==='board'){$('print').innerHTML=tavole(p,m,ui);return}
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
  const parts=drawings.choices(m),i=parts.indexOf(drawings.pick(m,sel))+step
  if(parts[i]){sel=parts[i].id;drawings.setPage(0);work()}
}
function toggleScene(name){
  if(name!=='technical')leaveMount()
  if(['open','explode','xray'].includes(name)&&flags.aperture){
    flags.aperture=0;flags.movePart='';fields()
  }
  flags[name]=!flags[name];modelView();hint()
}
const actions={
  sizeWindow:b=>{
    $('dialog').classList.toggle('view-full')
    b.outerHTML=sizeButton($('dialog'))
    $('dialog').querySelector('[data-act=sizeWindow]').focus({preventScroll:true})
  },
  ...workTools({modal,notify,saveFile,close:()=>$('dialog').close(),articles:()=>store.articles(),
    context:()=>inKitchen()?kitchen.context():{file:p,view:p,model:m,layout,stock:stock(),units:[{q:p,model:m,id:'',index:0,x:0,y:0,top:p.h,end:p.w}],conflicts:[],combined:false,articles:installedMap(store.mounts(p,m))},
    commit:next=>{if(next.format==='incastro-cucina')kitchen.commit(next);else if(!update(readProject(next)))throw Error('Modifica non applicata. Controlla le quote.')}}),
  ...kitchen.actions,toKitchen:()=>{$('dialog').close();navigate('kitchen')},
  file:menu,help,levels,widths,loads,hardware,
  chooseFamily:b=>{
    const key=b.dataset.family
    kitchenSelected=key==='kitchen'
    menu(key)
    $('dialog').querySelector('[data-family="'+key+'"]').focus({preventScroll:true})
  },
  familyNew:b=>{
    const next=createFamily(p,b.dataset.groupId,b.dataset.template)
    if(update(next,true)){$('dialog').close();closeSide();cam('iso');showInspector('build')}
  },
  editEdges:()=>edgeDialog(p,modal,update),
  tableShop:()=>{navigate('shop');store.tableTools?.()},
  soloCuts:()=>saveRows('scassi',cutoutRows(m)),
  soloFit:()=>fitEditor({modal,close:()=>$('dialog').close(),articles:()=>store.articles()},
    {type:p.builtin.kind==='oven'&&p.h-p.base>1000?'tower':p.builtin.kind,q:p,space:0},entry=>update(entry.q)),
  kitchen:()=>cucina(p,modal,q=>{
    if(!update(q,true))return false
    $('dialog').close();closeSide();expand(false);cam('iso')
    return true
  }),
  printBoard:print,
  expand:()=>expand(!$('workspace').classList.contains('expanded')),
  toLab:()=>navigate('lab'),
  hardwareCSV:()=>{if(m.holes.length||m.notches.length)saveRows(m.notches.length?'ferramenta':'forature',hardwareRows(m))},
  concealedExample:()=>{
    update(concealedExample(p),true);$('dialog').close();closeSide()
    if(scene)setOpening(72)
  },
  insetExample:()=>{
    update(insetExample(p),true);$('dialog').close();closeSide()
    if(scene)setOpening(0)
  },
  hardwareExample:()=>{
    update(hardwareExample(p),true);$('dialog').close();closeSide()
    if(scene)setOpening(72)
  },
  clearLoads:()=>{$$('#loads input').forEach(el=>el.value='');$('levelError').textContent=''},
  finish:b=>store.editFinish(b.dataset.id),mdfColor:()=>store.mdfColor(),
  tools:machines,close:()=>$('dialog').close(),
  open:()=>{$('dialog').close();$('input').click()},
  history:()=>historyDialog({key,read:readProject,restore:next=>update(next,true),modal,saveFile}),
  save:()=>inKitchen()?kitchen.save():saveFile('.incastro.json',JSON.stringify(p,null,2),'application/json'),
  undo:()=>undo(false),redo:()=>undo(true),print,csv,
  lockSheets:()=>{if(m.connectors?.cuts.length){drawings.setScope('locks');sel=drawings.pick(m,sel).id;navigate('draw')}},
  toDraw:()=>navigate('draw'),
  drawing:b=>{
    sel=b.dataset.id||sel
    const idx=$('pocketPicker')?.value
    const focus=flags.single&&idx?panelFeatures(m,sel)[+idx]:null
    drawings.select(p,m,sel,b.dataset.joint??focus?.joint,b.dataset.hole||(focus?.kit||focus?.round||focus?.kind==='notch'?focus.id:''));navigate('draw')
  },
  drawingPage:b=>{drawings.setPage(+b.dataset.index);work()},
  prevDrawing:()=>drawingAt(-1),nextDrawing:()=>drawingAt(1),
  strips:b=>{sel=b.dataset.id;drawings.toggleStrips();work()},
  drillStrips:b=>{sel=b.dataset.id;drawings.toggleStrips('drill',p,m,sel);work()},
  insertArticle:b=>{
    const h=m.holes.find(o=>o.id===b.dataset.hole&&o.kind==='threaded')
    if(h)store.showArticle({id:h.articleId,target:'mobile'})
  },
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
  seeRear:()=>{Object.assign(flags,{explode:false,single:'',section:false,xray:false,focus:''});navigate('model');cam('rear')},
  mountPage:()=>{drawings.setScope('mount');navigate('draw')},
  seeGroove:()=>{sel='B1';flags.explode=true;flags.open=true;flags.aperture=0;flags.movePart='';navigate('model');cam('iso')},
  enable:()=>change('method','domino'),
  autoDomino:()=>change('domino.mode','auto'),
  fixJoint:b=>{
    const q=correctionOptions(p,m).find(o=>o.key===b.dataset.fix)?.q
    if(q&&update(q))notify('Tracciatura aggiornata. Annulla con ⌘ Z.')
  },
  dominoRules:()=>modal('Criteri DOMINO · '+machineFor(p.domino),ruleText(p)),
  mark:b=>{mark=+b.dataset.index;work()},
  lens:b=>{lens=b.dataset.mode;work();hint()},
  resetJoint:()=>inspector?.fit(),
  seeTenons:()=>{
    sel='';flags.xray=true;flags.explode=false;flags.aperture=0;flags.movePart=''
    flags.focus=m.tenons.find(o=>o.joint===joint&&o.index===mark)?.id||''
    navigate('model');cam('iso')
  },
  xray:()=>{flags.focus='';toggleScene('xray')},
  cutOBJ:()=>saveFile(m.holes.length||m.notches.length||m.connectors?.cuts.length?' - Lavorazioni.obj':' - Mortase.obj',exportOBJ(m,'mortises'),'text/plain;charset=utf-8'),
  explodedOBJ:()=>saveFile(' - DOMINO esploso.obj',exportOBJ(m,'exploded',p),'text/plain;charset=utf-8'),
  fullOBJ:()=>saveFile(' - DOMINO.obj',exportOBJ(m,'assembly'),'text/plain;charset=utf-8'),
  tryMilled:()=>openDesign(new File([exportOBJ(m,'mortises')],'Pannelli con mortase.obj')),
  locksCSV:()=>saveRows('Connettori DOMINO',[cutTitles,...connectorRows(m.connectors),...m.connectors.missing.map(q=>['INCOMPLETO',connectorWarning(q)])]),
  mortiseCSV:()=>saveRows('mortase',mortiseRows(p,m)),
  isolate:b=>isolate(b.dataset.id||sel,b.dataset.side,b.dataset.hole),section:showSection,exitDetail,technical:()=>toggleScene('technical'),
  emptyLocks:()=>{
    const index=$('pocketPicker')?.value
    toggleScene('emptyLocks')
    if(index&&$('pocketPicker')){
      $('pocketPicker').value=index
      $('pocketPicker').dispatchEvent(new Event('change',{bubbles:true}))
    }
  },
  fittings:()=>flags.install?exitDetail():inspectMount(mounted[0]),
  mountPlay:()=>setOpening(flags.aperture?0:100,true),
  mountShop:()=>store.showArticle(flags.install),
  aperture:()=>setOpening(flags.aperture?0:100,true),
  dims:()=>{
    if(!flags.install)return toggleScene('dims')
    flags.mountLabels=flags.mountLabels===false
    sceneButtons();scene.select(sel)
  },explode:()=>toggleScene('explode'),openDoors:()=>toggleScene('open'),
  more:()=>(scene||simpleScene)?.zoom(1.22),
  less:()=>(scene||simpleScene)?.zoom(1/1.22),
  fit:()=>flags.mountKey?scene?.focusFitting():(scene||simpleScene)?.fit(),
  resetView:()=>cam('iso'),
  retry3D(){
    if(scene)return
    initScene()
    if(!scene)return notify('WebGL 2 non disponibile. Controlla l’accelerazione grafica nelle impostazioni di sistema del browser e riavvialo.')
    simpleScene.dispose()
    simpleScene=null
    $('options').hidden=false
    $('retry3D').hidden=true
    $('measurements').hidden=false
    modelView()
    cam('iso')
    notify('Vista 3D completa attiva.')
  },
  locate:()=>navigate('cut',true),unpick:()=>highlight(''),
  sheetPart:b=>{sel=b.dataset.id;navigate('cut',true)},
  showPart:b=>{sel=b.dataset.id;if(chose(sel)?.role==='door')flags.open=false;navigate('model')},
  sheet:b=>{sheet=+b.dataset.index;cut=-1;sel='';work()},
  cutrow:b=>showPass(+b.dataset.index),jointrow:b=>showJoint(+b.dataset.index),
  prevCut:()=>showPass(cut-1),nextCut:()=>showPass(cut+1),endCut:()=>showPass(-1),
  settings:()=>tab==='model'?showInspector('sizes'):showPanel('settings'),
  components:()=>showInspector('parts'),closeSide,
  bay:b=>pickBay(b),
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
document.addEventListener('input',e=>{
  if(e.target.id==='sliceControl')setSlice(round(+e.target.value))
  if(['hwSlide','mtRange'].includes(e.target.id))setOpening(+e.target.value)
})
document.addEventListener('change',e=>{
  const el=e.target,field=el.dataset.field
  if(el.id==='hwSlide'||el.id==='mtRange'){setOpening(+el.value);return}
  if(el.id==='mtArticle'){inspectMount(mounted[+el.value]);$('mtArticle').focus();return}
  if(el.id==='mtPlace'){inspectMount(flags.install,el.value);$('mtPlace').focus();return}
  if(el.id==='mtDrawing'){
    const h=m.holes.find(o=>o.id===el.value)
    if(h){sel=h.part;drawings.select(p,m,sel,undefined,h.id);navigate('draw')}
    return
  }
  if(el.id==='kSheet'){kitchen.chooseSheet(+el.value);$('kSheet').focus();return}
  if(el.id==='sliceOutput'){
    const z=number(el.value)
    if(!Number.isFinite(z)||z<0||z>flags.frame.limit){
      el.value=fmt(flags.slice)
      notify(flags.frame.label+' · Indica una profondità tra 0 e '+fmt(flags.frame.limit)+' mm.')
    }else setSlice(round(z))
    return
  }
  if(el.id==='sliceStop'&&el.value){setSlice(Number(el.value));return}
  if(el.id==='pocketPicker'){
    if(!el.value)cam('piece')
    else{
      scene?.focusPocket(+el.value);setActiveView()
      const slot=panelFeatures(m,flags.single)[+el.value]
      if(slot.kit)$('kitView').dataset.kit=slot.kit
      $('hint').textContent=slot.kit?slot.id+' · '+slot.job+' · Ø '+fmt(slot.d)+(slot.round?'':' × '+fmt(slot.width))+' · '+(modelNote(slot)||(slot.through?'passante':'prof. '+fmt(slot.depth)+' mm')):slot.kind==='notch'?'Scasso passante · '+slot.group+' · '+dims(slot.w,slot.h,slot.depth)+' mm':slot.round?slot.label+' · '+slot.group+' · Ø '+fmt(slot.d)+' · Prof. '+fmt(slot.depth)+' mm':'G'+(slot.joint+1)+' · Ø '+fmt(slot.d)+' · Apertura '+fmt(slot.width)+' · Prof. '+fmt(slot.depth)+' · Battuta '+fmt(slot.stop)+' mm'
    }
    return
  }
  if(el.id==='tp-panel'){sel=el.value;drawings.setPage(0);work();$('tp-panel').focus();return}
  if(el.id==='tp-scope'){drawings.setScope(el.value);sel=drawings.pick(m,sel).id;work();$('tp-scope').focus();return}
  if(el.id==='dfChoose'){showJoint(+el.value);return}
  if(!field||el.closest('dialog'))return
  const raw=field.endsWith('supports.centers')||field.endsWith('hanging.railPoints')||field.endsWith('hanging.cleatPoints')
  const val=raw?el.value:el.type==='checkbox'?el.checked:el.tagName==='SELECT'&&!['doors','fixed','volume.faces'].includes(field)?el.value:number(el.value)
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
      },{project:p,saveFile,saveRows,isCurrent,onSelection:referenceHighlight.moveTo,rebuild:next=>{
        if(!update(next,true))return false
        notify('Mobile ricostruito. Controlla materiale, vena e giunti. Annulla con ⌘ Z.')
        return true
      }})
    }catch(e){if(isCurrent())notify(e.message)}
    return
  }
  try{
    if(f.size>1000000)throw Error()
    const data=unwrap(JSON.parse(await f.text()))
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
function closeMenus(restore=false){
  if($('moreViews').getAttribute('aria-expanded')==='true'){
    $('moreViews').setAttribute('aria-expanded','false')
    if(restore)$('moreViews').focus()
  }
  const expanded=$$('.drop[aria-expanded=true]')
  for(const btn of expanded){
    btn.setAttribute('aria-expanded',false)
    $(btn.getAttribute('aria-controls')).hidden=true
    if(restore)btn.focus()
  }
  // La selezione della voce può cambiare pagina nello stesso clic.
  if(expanded.length)queueMicrotask(syncNavigation)
}
document.addEventListener('focusin',e=>{
  if(!e.target.closest('.dropdown:has(.drop[aria-expanded=true]),#options'))closeMenus()
})
document.addEventListener('click',e=>{
  const b=e.target.closest('button')
  const opening=b?.matches('.drop[aria-expanded=false]')
  const more=b?.matches('#moreViews[aria-expanded=false]')
  closeMenus(!!b?.closest('.menu,#extraViews'))
  if(more){b.setAttribute('aria-expanded','true');return}
  if(opening){
    b.setAttribute('aria-expanded',true)
    $(b.getAttribute('aria-controls')).hidden=false
    alignMenu(b)
    syncNavigation()
    return
  }
  if(b?.dataset.section){
    const id=b.dataset.section
    if(closed.has(id))closed.delete(id)
    else closed.add(id)
    b.setAttribute('aria-expanded',!closed.has(id))
    b.querySelector('svg:last-child').outerHTML=icon(closed.has(id)?'plus':'minus')
    if(!closed.has(id))b.closest('section').scrollIntoView({block:'nearest'})
    return
  }
  if(b){
    const d=b.dataset
    if(d.tab)navigate(d.tab)
    if(d.view)cam(d.view)
    if(d.act)actions[d.act]?.(b)
    if(d.group){
      if(expanded.has(d.group))expanded.delete(d.group);else expanded.add(d.group)
      components()
    }
    if(d.pick){highlight(d.pick);if(!scene)modelView()}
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
  if(e.key==='Escape'&&document.querySelector('.drop[aria-expanded=true],#moreViews[aria-expanded=true]')){closeMenus(true);return}
  if(e.key==='Escape'&&$('workspace').dataset.tool){
    if(e.target.matches('input,select'))fields()
    closeSide('escape');return
  }
  if(e.key==='Escape'&&tab==='model'&&(flags.install||(flags.single||flags.section)&&e.target.closest('#modelExtra'))){
    e.preventDefault();exitDetail();return
  }
  if(e.target.matches('input,select')){
    if(e.key==='Escape')fields()
    return
  }
  if(e.key==='Escape'){
    if($('workspace').classList.contains('showSettings'))closeSide()
    else if(tab==='model'&&(flags.single||flags.section))exitDetail()
    else if(tab==='model'&&sel)highlight('')
    else expand(false)
  }
  if(e.metaKey||e.ctrlKey){
    const k=e.key.toLowerCase()
    if(['s','z','y','p','o'].includes(k)){
      e.preventDefault()
      if(k==='z'||k==='y')undo(k==='y'||e.shiftKey)
      else actions[{p:'print',s:'save',o:'open'}[k]]()
    }
  }
})
const {work,syncBench,alignMenu,syncNavigation,setActiveView,hideInspector,showInspector,toolFields,pickBay,referenceHighlight}=
  spazio({$, $$,ui,state:()=>({p,m,bay,sel,scene}),setBay:i=>{bay=i},fields,components,closed,hardwareLinks,smallScreen,
    closeSide,showPanel,highlight,modelView,renderWork,change,update,notify,number,expand})
renderIcons()
function initScene(){
  try{
    scene=scene3D($('host'),pickModel,()=>{setActiveView();hint()},movePart)
  }catch(error){
    console.warn('Vista 3D semplificata',error)
  }
}
initScene()
recalc()
