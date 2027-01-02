import {isWall} from './cucina.js'
import {documentForSave,documentForOpen} from './formato.js'
import {percorsoUnico} from './percorso-unico.js'
import {aimPill,dockPill,aimHint} from './modo-puntamento.js'
import {hasJointPins} from './segnali-giunti.js'
import {secchiello} from './secchiello.js'
import {conflictView} from './vista-conflitto.js'
import {conflictItems} from './conflitti-giunti.js'
import {decide} from './decisioni.js'
import {pathFields} from './percorso-officina.js'
import {spotLink} from './avvisi-modello.js'
import {jointLink} from './avvisi-giunti.js'
import {componentEntries} from './componenti.js'
import {localSearch,technicalSearch} from './ricerca-tecnica.js'
import {finder,partEntries,panelEntries,focusControl} from './trova.js'
import {editBoards} from './quote-pannelli.js'
import {sheetEditor,openingFor} from './tavole-interattive.js'
import {parameterPanel} from './riscontro-parametri.js'
import {directEditor} from './quote3d.js'
import {singleUnit,editContext,dimensionDraft} from './quote-modello.js'
import {fieldTitle} from './guida-quote.js'
import {changePartition,partitionId,partitionInUse} from './interni.js'
import {meetingDialog} from './battuta-ui.js'
import {partitionSpace,insideControls} from './interni-ui.js'
import {routeLabel,discardCorrections} from './cave.js'
import {fleetDefaults} from './parco.js'
import {cutSize,bandNote} from './bordi.js'
import {setCam} from './eccentrici.js'
import {dryFit,setFastening} from './serraggio.js'
import {connectorExport,connectorWarning,cutTitles,connectorNotice,modelNote} from './connettori.js'
import {materials,supplyHeaders} from './consumi.js'
import {chooseMobile} from './avvio.js'
import {changeFamily,familyFields,edgeFields,edgeDialog} from './progetti-ui.js'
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
import {groupedHardware} from './scelta-ferramenta-ui.js'
import {drawerMotion} from './selezione-frontali.js'
import {hasFront,faceLabel,hardwareRows,hardwareWork,panelFeatures,ensureHinge} from './ferramenta.js'
import {moveBoard,rowLevels,localThickness,resizeRows,resizeBand,bayFrame,aboveShelf} from './struttura.js'
import {loadBays} from './misure.js'
import {newProject,hardwareExample,concealedExample,insetExample,dominoExample,fromTemplate,readProject,validate,design,fmt,stockOf,mats,round,resizeWidths,resizeBays,resizeShelves} from './mobile.js'
import {reference} from './riferimento.js'
import {dominoFields,dominoPage,ruleText,mortiseRows,correctionOptions} from './scheda.js'
import {createInspector} from './giunto3d.js'
import {exportOBJ,encodeCSV} from './scambio.js'
import {compare} from './assistente.js'
import {assistantPage,assistantFields,assistantDetails,comparisonRows,comparisonMethod} from './confronto.js'
import {basePage,baseFields,baseName} from './base-ui.js'
import {settingLink,constructionLink} from './rinvii.js'
import {setSupport,setPlinth,toggleHeight,setBaseHeight,baseReference} from './rinforzi.js'
import {hangingFields,isHanging,setHanging} from './sospensioni.js'
import {sideboardExample,backComparison,frontExample} from './esempi-schiena.js'
import {asDefault} from './scelta-mobile.js'
import {chooseBack} from './configuratore.js'
import {landscapeTools} from './finestre-percorso.js'
import {measureList,depthBudget} from './ingombri.js'
import {setBackMode,dominoMode} from './schiena.js'
import {settleRear,rearGroups,isRear} from './retro.js'
import {rearLoss,chooseRearBay} from './retro-ui.js'
import {frontLinks} from './riferimenti-pezzi.js'
import {mixedExample,changeHand} from './scelta-spazi.js'
import {handText,hinged,zoneAt} from './spazi.js'
import {handleList,handleNote} from './maniglie.js'
import {construction,backType,grooveFields,checkFields,analysisPage,groovePage} from './officina.js'
import {plan} from './tagli.js'
import {kerfText,passText,sawWork} from './seghe.js'
import {drawing} from './tavola.js'
import {workTools} from './strumenti.js'
import {gripCells,gripHead,gripNote} from './prese.js'
import {slidingDialog,slideButton} from './scorrevoli-ui.js'
import {handlesButton,handlesDialog} from './maniglie-ui.js'
import {doorPair} from './battuta.js'
import {groupDialog} from './gruppi-prese-ui.js'
import {detailButton,detailDialog} from './dettagli-ui.js'
import {detailNote,profileRows} from './tavola-dettagli.js'
import {boreCount,edgeBores,openers,boreSize} from './aperture.js'
import {openerDialog,openerButton} from './aperture-ui.js'
import {gripDialog} from './prese-ui.js'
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
const closed=new Set(['model-Costruzione','model-Spessori singoli'])
let kitchenSelected=false
let panelMode='settings',labStart='',optimizeKitchen=false,plinthKitchen=false
const inKitchen=()=>tab==='kitchen'||(tab==='optimize'&&optimizeKitchen)||(tab==='plinth'&&plinthKitchen)
function baseView(render){
  const k=inKitchen()?kitchen.baseUnit():null
  return render(k?.q||p,k?.model||m,ui,k)
}
let simpleScene,direct,percorso
// Modo di puntamento del percorso: che cosa risponde al puntatore sul modello.
// `aimOn` è falso fuori dal percorso, dove tutto resta com'era.
let aim={mode:'misure',keep:''},aimOn=false,staleAim=false,pill
let p={...newProject(),fastening:'domino'},m,layout,area,storeOK=false,tab='model',bay=0,sheet=0,cut=-1,joint=0,sel='',scene,toastTimer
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
document.addEventListener('pointerdown',()=>{
  if(!$('toast').hidden&&['Progetto aperto','Composizione aperta'].includes($('toast').textContent))$('toast').hidden=true
},true)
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
  if(!dialog.open){
    dialog.classList.remove('view-tool','view-full','pathOverlay')
    // Il selettore di posa può essere riaperto subito dentro Progetto.
    if(dialog.querySelector('#fittingChoice'))dialog.replaceChildren()
  }
})
watchProjects(notify)
const ui={act,iconAct,printTools,count,field,select,toggle,section,heading,table,cell,multi,dims,warn}
const drawings=drawingController(ui,saveFile)
const kitchen=kitchenController(ui,{current:()=>p,articles:()=>store.articles(),mounts:(p,m,id)=>installedMap(store.mounts(p,m),id+'-'),webgl:()=>!!scene,notify,modal,fields,paint,saveFile,hint,
  editJoint:hit=>actions.editJoints({dataset:hit}),solveConflict:i=>actions.solveConflict({dataset:{spot:i}}),
  inspect:()=>{if(smallScreen.matches&&!inPath())showPanel('settings')},
  path:(phase,step)=>{toPath();percorso.go(phase,step,true)},fresh:()=>percorso?.start(false,true),
  forceAim:mode=>percorso.force(mode),showVano:()=>{if(aim.keep!=='maniglie')percorso?.route('shelves',true)},
  spotVano:(i,bay,space)=>!!percorso?.spot(i,bay,space),
  hideInspector:()=>{if(smallScreen.matches)closeSide()},
  enter:()=>navigate('kitchen'),close:()=>$('dialog').close(),edit:q=>{if(update(q,true))kitchenSelected=true}})
let mounted=[]
const store=catalogue({opening:product=>showOpening({product,shop:true}),kitchen:a=>kitchen.use(a),activeKitchen:()=>kitchenSelected?kitchen.activeKitchen():null,saveUnit:(index,q)=>kitchen.saveUnit(index,q),inspect:inspectMount,state:()=>({p,m,sel,bay,layout,kitchenSelected}),modal,saveFile,notify,update,navigate,hardware,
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
const lastProject=openProject(key,readProject)
p=lastProject??p
function autosave(){
  storeOK=keepProject(key,p)
}
function reviewRemoval(rows,accept){
  modal('Verifica i vani sul retro',rows.map(t=>'<p>'+esc(t)+'</p>').join('')+
    '<p>La modifica si può annullare in un passaggio.</p><div class="puActions">'+
    '<button type="button" data-preserve>Mantieni il rientro</button><button type="button" data-accept-loss>Applica e rimuovi i vani</button></div>')
  const dlg=$('dialog'),keep=dlg.querySelector('[data-preserve]')
  keep.onclick=()=>dlg.close()
  dlg.querySelector('[data-accept-loss]').onclick=()=>{dlg.close();accept()}
  keep.focus()
}
function update(next,reset=false){
  // Anche una regolazione diretta sul modello deve far vedere i pezzi che perderà.
  if(!reset&&next?.rearSide&&settleRear(p,next)){
    const source=p
    reviewRemoval(rearLoss(source,next),()=>{if(p===source)update(next)})
    return false
  }
  try{next=validate(next)}catch(e){notify(e.message);fields();return false}
  $('toast').hidden=true
  if(reset){kitchenSelected=!!next.builtin;setSpace(0,-1)}
  if(JSON.stringify(next)===JSON.stringify(p)){
    fields()
    if(reset)navigate('model')
    return true
  }
  const changed=!reset&&p.corrections&&!next.corrections
  past.push(p);if(past.length>80)past.shift();future=[]
  p=next
  if(reset){
    closeSide();bay=0;sel='';jointId='';mark=0;expanded.clear();flags={dims:true,explode:false,open:false,xray:false}
    tab='model';panelMode='settings';expand(false);$('settings').scrollTop=0
  }
  recalc()
  if(reset){percorso?.start();cam('iso')}
  if(changed)notify('Giunti e cave ricalcolati senza le precedenti correzioni locali.')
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
  if(!hasFront(p)&&!m.parts.some(o=>o.travel)){flags.open=false;flags.aperture=0}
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
const handleUnits=()=>[{q:p,model:m,id:'',index:0,y:0,wall:isHanging(p)}]
function positionHandles(seed,placement){
  if(!hasFront(p))return notify('Aggiungi prima ante o cassetti in Ripiani e frontali.')
  groupDialog({modal,close:()=>$('dialog').close()},handleUnits(),0,placement?.bay??bay,updated=>{
    if(!update(updated[0].q))throw Error('Modifica non applicata. Controlla il progetto.')
  },seed,placement)
}
function showOpening(opts={}){
  if(inKitchen()||opts.shop&&kitchenSelected&&kitchen.hasProject())return kitchen.opening(opts)
  const api={modal,notify,close:()=>$('dialog').close(),articles:()=>store.articles(),
    front:()=>hardware({dataset:{bay}})}
  return openerDialog(api,measureContext().source,(q,index,o)=>{
    setSpace(o.bay,o.space)
    if(!update(q))return false
    if(tab==='model')highlight(o.id)
  },{target:sel,bay,...opts})
}
function showDetails(wheels=false,handles=false){
  detailDialog({modal,close:()=>$('dialog').close()},p,q=>update(q),sel,{group:positionHandles,wheels,handles,opening:showOpening})
}
function openingControls(index){
  const drawers=m.drawers.filter(d=>d.bay===index)
  const itemsMenu=scene&&drawerMotion(drawers,chose(flags.movePart)?.drawer||flags.movePart)
  const demo=itemsMenu?'<label class="hw-demo">Prova l’apertura'+itemsMenu+'</label>':''
  const range=(hasFront(p)||m.parts.some(o=>o.travel))&&scene?'<div class="hw-row"><label class="hw-slide">'+(demo?'Corsa':'Apertura')+
    '<input id="hwSlide" type="range" min="0" max="100" value="'+(flags.aperture||0)+'"><span>'+(flags.aperture||0)+'%</span></label></div>':''
  return {demo,range}
}
function hardwareLinks(b){
  const items=hardwareWork(m).filter(h=>h.bay===bay&&!h.mount&&!['hanger','threaded'].includes(h.kind))
  const cuts=items.filter(h=>h.kind==='notch').length
  const info=m.hardwareIssues.length?'<p class="note hw-error">Forature sospese · '+esc(m.hardwareIssues[0])+'</p>'+spotLink(m):
    items.length?'<div class="hw-row">'+act('drawing',(items.length-cuts)+' fori'+(cuts?' · '+cuts+' scassi':'')+' · Tavole','ruler','link','data-id="'+items[0].part+'" data-hole="'+items[0].id+'"')+
    act('hardwareCSV',m.notches.length?'CSV ferramenta':'CSV fori','download','link')+'</div>':''
  const bore=m.openers?.find(v=>v.kind==='bore'&&chose(v.target)?.bay===bay)
  const openerInfo=bore&&!m.detailIssue&&!m.hardwareIssues.length?'<div class="hw-row">'+
    act('drawing',bore.support+' · foro in costa','ruler','link','data-id="'+bore.support+'" data-detail="'+
      chose(bore.support).operations.findIndex(v=>v.variant==='opener'&&v.target===bore.target)+'"')+
    (items.length?'':act('hardwareCSV','CSV fori','download','link'))+'</div>':''
  const {demo,range}=openingControls(bay)
  const handles=handlesButton(act,p)+(b?.doors?openerButton(p,act):'')
  return (demo?demo+range+handles+info:handles+info+range)+openerInfo
}
function hardware(b,source=p,notes=[]){
  const i=Number(b.dataset.bay??bay)
  const start=b.dataset.createDrawer==='1'
  delete b.dataset.createDrawer
  const space=b.dataset.space===undefined?undefined:Number(b.dataset.space)
  editHardware(source,i,modal,(next,hole,index,chosen)=>{
    bay=index
    setSpace(index,chosen)
    if(!update(next))return
    $('dialog').close()
    if(hole?.mount&&!hole.part){drawings.setScope('mount');navigate('draw')}
    else if(hole){sel=hole.part;drawings.select(p,m,sel,undefined,hole.id);navigate('draw')}
    else{
      if(tab==='model'&&$('workspace').dataset.tool==='shelves')syncBench()
      else navigate('model')
      if(m.hardwareIssues.length)notify('Forature sospese. '+m.hardwareIssues[0])
    }
  },null,b.dataset.pensile?'wall':'edit',space,start,()=>store.articles(),b.dataset.focusField)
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
  // Se esploso, trasparenza, sezione o pezzo isolato prevalevano sul modo della fase, aprendo i frontali cadono.
  const over=aimMode()!==aim.mode
  const part=chose(sel)
  const only=part?.travel||part?.drawer||part?.role==='door'?sel:$('hwDrawerMotion')?.value||''
  Object.assign(flags,{aperture:value,movePart:only,open:false,explode:false,section:false,xray:false,single:'',focus:''})
  if(reset){flags.aperture=0;modelView();if(over)tidyAim();flags.aperture=value}
  sceneButtons()
  if($('mtRange'))document.querySelector('[data-act=mountPlay]').textContent=value?'Chiudi':'Apri'
  scene?.opening(animate,progress)
  direct?.syncMotion()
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
function pickModel(hit,key){
  if(direct?.items?.pick(hit))return
  if(hit?.accessory)return direct?.items.accessory(measureContext(),hit)
  if(hit?.space!=null)return aimMode()==='vani'?pickVano(hit.bay,hit.space):pickBay(hit.bay,hit.space)
  // Un vano del retro, toccato a modello ruotato: si apre nella sua sezione.
  if(hit?.rear!=null){chooseRearBay(hit.rear);return percorso?.go('interni','retroRipiani')}
  if(hit?.kit)return p.family?actions.kitView({dataset:{kit:hit.kit,component:hit.id}}):actions.editJoints({dataset:hit})
  if(hit?.article)return inspectMount(hit.article,hit.group)
  if(flags.install)return
  if(typeof hit==='string'){
    const o=hit&&chose(hit)
    if(o&&!admits(o)){
      // Vista semplificata e maniglie consegnano il pezzo: nel modo «vani» vale il vano in cui sta.
      const i=aim.mode==='vani'&&o.role!=='divider'?openingFor(p,o):null
      if(i!=null&&p.bays[i])pickVano(i,o.space??-1)
      return
    }
    highlight(hit,!!key&&sel===hit&&direct?.mode()!==key,key)
  }else showJoint(hit.joint,hit.index)
}
// Sezione, esploso, trasparenza, ferramenta e pezzo isolato prevalgono sul modo di puntamento.
const aimMode=()=>flags.single||flags.install||flags.section||flags.explode||flags.xray?'misure':aim.mode
// Il pezzo resta selezionabile: sempre nelle misure; negli Interni solo ripiani, divisori e separatori.
const admits=o=>aimMode()==='misure'||aim.mode==='vani'&&aim.keep==='interni'&&['shelf','divider','partition'].includes(o.role)
// Il vano scelto sul modello è quello del pannello. Se nessuna sezione aperta
// lo mostra si apre quella della fase, tranne mentre si spostano le maniglie.
function pickVano(i,j){
  // Con più spazi in scelta nei Frontali il clic somma o toglie lo spazio: il vano in uso resta quello.
  if(percorso?.spot(0,i,j))return
  pickBay(i,j,true)
  if(aim.keep!=='maniglie')percorso?.route('shelves',true)
}
// Strumento che tinge (secchiello), uno per banco e composizione: riceve pezzo
// e faccia a ogni clic nel modo «colore». Finché manca, quel modo non si offre.
let paintTool=null
function setPaintTool(fn){
  paintTool=fn
  scene?.paint(fn);kitchen.paint(fn)
  percorso?.render()
}
// Il cambio di fase ridisegna il modello: una quota scritta e non confermata resta in prova.
const keepDraft=run=>direct?direct.keeping(run):run()
// Secchiello: uno per banco e composizione, creato con il percorso. L'interno di
// un vano si colora a frontali nascosti, come negli Interni; poi tornano com'erano.
let bucket=null,paintHid=false
function paintFronts(on){
  if(on===paintHid)return
  const composed=inKitchen()
  if(on&&(composed?kitchen.fronts()||!kitchen.context().units.some(u=>hasFront(u.q)):
    !hasFront(p)||flags.open||flags.install||flags.single||flags.section||flags.explode||flags.xray))return
  paintHid=on
  if(!on&&percorso?.current()==='interni')return
  if(composed)kitchen.keepDraft(()=>{
    kitchen.setFronts(on)
    if(!painting&&inPath())paint()
  })
  else{
    flags.open=on;flags.aperture=0;flags.movePart=''
    if(tab==='model')keepDraft(modelView)
  }
}
function showAim(){
  const on=aimOn&&tab==='model'&&aimMode()===aim.mode
  pill?.show(on?aim:null)
}
// Al cambio di modo la selezione che non gli appartiene si chiude. Una quota
// scritta e non confermata resta aperta: decide chi la conferma o la annulla.
function tidyAim(){
  staleAim=false
  const o=sel&&aimMode()===aim.mode&&chose(sel)
  if(!o||admits(o))return
  if(direct?.pending()){staleAim=true;return}
  highlight('')
}
function setAim(next){
  aimOn=!!next
  aim=next?{...next}:{mode:'misure',keep:''}
  // Il percorso parla del modello che si vede: l'altro resta alle misure.
  const composed=inKitchen()
  scene?.aim(...(composed?[]:[aim.mode,aim.keep]))
  kitchen.aim(aimOn&&composed?aim:null)
  showAim()
  if(tab==='model'&&m)tidyAim()
  hint()
  bucket?.aim(aimOn&&aim.mode==='colore')
}
function props(name=$('workspace').dataset.tool){
  const b=p.builtin,opening=b?section(deviceNames[b.kind],act('soloFit','Configura incasso','edit','outline hw-launch')+
    (m.parts.some(o=>o.cutouts?.length)?act('soloCuts','Scassi CSV','download','link'):'')+
    (b.ref?'<p class="note">'+esc(b.ref.name)+'</p>':'')+m.fitIssues.map(s=>warn(esc(s))).join('')):''
  if(name!=='build')return opening+toolFields(name)
  if(p.family)return section('Dettagli',detailButton(act,p)+(m.detailIssue?warn(esc(m.detailIssue)):''))+familyFields(p,ui)+section('',edgeFields(p,ui))
  if(b?.kind==='dishwasher')return opening+section('Montaggio',construction(p,ui)+field('base','Altezza zoccolo',p.base)+field('gap','Fuga frontale',p.gap))
  return opening+section('Dettagli',act('wheelLibrary','Ruote per mobili…','edit','outline hw-launch')+detailButton(act,p)+(m.detailIssue?warn(esc(m.detailIssue)):'')+'<p class="note">Giunti a vista e accessori</p>')+section('Costruzione',
    '<div class="sideMeasures">'+measureList(p,m)+depthBudget(p,m)+'</div>'+
    (p.details?.some(d=>d.id==='casters')?'<p class="note">Ruote · '+fmt(p.base)+' mm. Regola il gruppo in Dettagli.</p>':
      field('base','Altezza zoccolo',p.base)+baseReference(p,toggle)+settingLink(act,'plinth','hasBase','Zoccolo, rinforzi e giunzioni'))+
    construction(p,ui)+backType(p,ui,m)+
    (openCase(b)?'':hangingFields(p,ui)+act('toGroove','Scanalature OF 1400','groove','link'))+
    edgeFields(p,ui))+
    section('Montaggio',(b?'':p.rows||p.smartBack?'<p class="note">I ripiani di questa struttura sono fissi.</p>':select('fixed','Ripiani',+p.fixed,[[1,'Fissi'],[0,'Mobili']]))+
      (b?handlesButton(act,p)+openerButton(p,act):'')+slideButton(p,act)+
      (m.sliding?'<p class="note">'+esc(m.sliding.text)+'</p>':'')+
      (m.recessIssues?.length?warn(esc(m.recessIssues[0])):'')+(hasFront(p)&&(b||p.sliding)?field('gap','Fuga frontali',p.gap):''))
}
function shop(){
  const s=stock()
  const mixed=s.saw==='mixed',usage=sawWork(layout,s)
  return section('Foglio standard',field('stock.w','Lunghezza',s.w)+field('stock.h','Larghezza',s.h)+field('stock.trim','Rifilo per lato',s.trim)+
    '<p class="note">Utile '+dims(s.w-2*s.trim,s.h-2*s.trim)+' mm. Per lo Shop vale il formato della scheda. Il rifilo vale per tutti i fogli.</p>'+settingLink(act,'material','grain',p.grain?'Rispetta la vena · Sì':'Rispetta la vena · No'))+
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
    section('Montaggio',constructionLink(p,act))+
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
    old.querySelectorAll('select').forEach(el=>{const picked=el.querySelector('option[selected]')||el.options[0];if(picked)el.value=picked.value})
    return
  }
  if(old!==$('settings')&&(old.tagName!==node.tagName||['LABEL','BUTTON','SVG','SELECT'].includes(old.tagName)||old.namespaceURI!==node.namespaceURI||old.className!==node.className||old.matches('.depthBudget,.backDetail'))){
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
function panelBody(page){
  const own=!inKitchen()&&pathFields(page,p,m,ui)
  if(own)return own
  if(page==='kitchen')return kitchen.fields()
  if(page==='plinth')return baseView((q,model,ui,k)=>{
    const links=k&&!isWall(k.type)&&pathFields(page,q,model,ui)
    return links?section('Modulo',select('baseModule','Modulo',k.index,k.units.map(u=>[u.index,esc(u.id+' · '+u.q.name)]))+act('toKitchen','Torna alla composizione','kitchen','link'))+links:baseFields(q,ui,k)
  })
  if(page==='cut')return shop()
  if(page==='groove')return grooveFields(p,ui,m)
  if(page==='analysis')return checkFields(p,ui)
  if(page==='assist')return assistantFields(p,ui)
  if(page==='joint')return jointProps()
  return ''
}
// Il percorso accompagna il 3D del mobile singolo e quello della composizione.
const inPath=()=>tab==='model'||tab==='kitchen'&&kitchen.focused()
function toPath(){
  if(inKitchen()){if(tab!=='kitchen'||!kitchen.focused())kitchen.showModel()}
  else if(tab!=='model')navigate('model')
  expand(false)
}
function fields(){
  if(tab==='optimize')return
  const panel=$('settings'),top=panel.scrollTop
  if(inPath()){panel.replaceChildren();percorso?.render();return}
  const name=tab==='kitchen'?kitchen.inspectorTitle():{plinth:'Impostazioni',cut:'Impostazioni',joint:'Giunzioni',groove:'Fresatura',analysis:'Simulazione',assist:'Confronto'}[tab]
  const fresh=document.createElement('div')
  fresh.innerHTML=tab==='model'?props():name?settingsHead(name)+panelBody(tab):''
  reconcile(panel,fresh)
  panel.scrollTop=top
}
function findEntries(){
  const k=inKitchen()?kitchen.baseUnit():null
  const rows=[],keys=new Set()
  const add=(place,title,hint,extra='',quick=false,icon='settings')=>rows.push({place,title,hint,extra,quick,icon})
  const panel=(place,title,html)=>{
    for(const entry of panelEntries(place,title,html)){
      const address=entry.field+'|'+entry.title
      if(keys.has(address))continue
      keys.add(address)
      rows.push(entry)
    }
  }
  rows.push(...percorso.entries())
  const modules=k?k.units:[singleUnit(p,m)]
  const current=k?.q||p
  for(const [i] of current.bays.entries()){
    const pair=doorPair(current,i)
    if(pair?.index===i)rows.push({place:'meeting',bay:i,title:pair.across?'Ante e divisore '+pair.id:'Larghezza e fuga delle ante',
      hint:'Vano '+(i+1)+(pair.across?' e '+(i+2):''),extra:'larghezza ante gap fuga centrale battuta unifica profondità separatore',icon:'ruler'})
  }
  if(k&&!current.family&&!current.builtin&&!current.sliding&&hasFront(current)){
    for(const [focusField,title] of [['gap','Fuga generale'],['frontT','Spessore ante'],['drawerFrontT','Spessore frontali cassetti']])
      rows.push({place:'pose',title,focusField,hint:'Posa e ferramenta · '+(k?.id||'Mobile'),extra:'frontali modulo comune',icon:'ruler'})
  }
  if(modules.some(u=>u.q.bays.some(b=>b.doors)&&!u.q.sliding)){
    add('opening','Apertura a pressione · TIP-ON e altri','Inserto e riscontro per anta','tipon blum hettich salice push magnete cricchetto ikea apertura chiusura',false,'doors')
    for(const [product,a] of Object.entries(openers))
      rows.push({place:'opening',product,title:a.maker+' '+a.name,hint:'Prova sull’anta · '+boreSize(a),
        extra:'inserto apertura a pressione push '+a.code.replaceAll('.','')+' '+a.fit,code:a.code,icon:'doors'})
  }
  add('contents','Componenti','Modello · Seleziona, confronta e rimuovi','elimina cancella rimuovere svuota interni',false,'layers')
  rows.push(...partEntries(modules),...componentEntries(modules))
  for(const node of $$('header nav button[data-tab],header nav .menu button[data-act]')){
    const place=node.dataset.tab||node.dataset.act
    if(place==='model'||k&&!['plinth','optimize','shop','survey','studio','collisions','preGlue','production'].includes(place))continue
    const title=node.textContent.trim(),menu=node.closest('.dropdown')?.querySelector('.drop')?.textContent
    const extra={parts:'pannelli lista materiali',board:'disegno tecnico quote sezione pianta',cut:'fogli sega resa solco',
      joint:'mortase tasselli giunzioni',draw:'fori lavorazioni disegni',shop:'catalogo ferramenta schede',assist:'prezzo costo preventivo tempo',
      analysis:'peso flessione carico',groove:'scanalatura cava schiena'}[place]
    rows.push({node,title,hint:menu||'Area di lavoro',extra,icon:node.querySelector('[data-i]')?.dataset.i||'layers',quick:['board','cut','analysis','plinth'].includes(place)})
    if(['plinth','cut','joint','groove','analysis','assist'].includes(place))panel(place,title,panelBody(place))
  }
  return rows
}
function findSelect(hit,key){
  const {place,field,part,index,node}=hit
  if(node)return node.click()
  if(place==='percorso'){
    leaveMount()
    Object.assign(flags,{single:'',explode:false,xray:false,section:false})
    toPath()
    if(!field||!percorso.reveal(field))percorso.go(hit.phase,hit.step,true)
    return
  }
  if(inKitchen()&&['structure','front','kPosition','kWorktop'].includes(place)){
    toPath()
    if(!field||!percorso.reveal(field.replace(/^k\./,'')))percorso.route(place)
    return
  }
  if(place==='opening')return showOpening({product:hit.product})
  if(place==='pose'){
    const active=inKitchen()?kitchen.baseUnit():null
    return (active?kitchen.actions.kHardware:hardware)({dataset:{bay:active?.selectedBay??bay,focusField:hit.focusField}})
  }
  if(place==='handles')return inKitchen()?kitchen.actions.kHandles():actions.handles()
  if(place==='meeting')return (inKitchen()?kitchen.actions.kMeeting:actions.meeting)({dataset:{bay:hit.bay}})
  if(place==='contents'){
    if(inKitchen()){
      if(tab!=='kitchen')navigate('kitchen')
      return kitchen.browse(index,hit.componentKey)
    }
    if(tab!=='model')navigate('model')
    return actions.modelComponents({dataset:hit})
  }
  if(place==='kPosition'||place==='kWorktop')return kitchen.actions[place]({dataset:{}})
  if(inKitchen()&&(part||place==='structure'||place==='front')){
    if(tab!=='kitchen')navigate('kitchen')
    const u=part&&kitchen.baseUnit().units[index]
    kitchen.locate({...hit,bay:u?openingFor(u.q,u.model.parts.find(o=>o.id===part)):undefined},key)
  }else if(part){
    leaveMount()
    return showPart({dataset:{id:part,quote:key}})
  }else if(['sizes','build','material','bays','shelves','inside'].includes(place)){
    leaveMount()
    Object.assign(flags,{single:'',explode:false,xray:false,section:false})
    expand(false)
    navigate('model')
    if(place==='inside'){
      pickBay(bay)
      return insideMenu()
    }
    showInspector(place)
  }else{
    navigate(place)
    if(smallScreen.matches)showPanel('settings')
  }
  if(!field)return
  if(inPath()&&percorso.reveal(field))return
  const control=Array.from($('settings').querySelectorAll('[data-field]')).find(el=>el.dataset.field===field)
  if(control)focusControl(control)
  else notify('Il parametro dipende dalle scelte attive in questo pannello.')
}
function change(field,value,preview=false){
  const next=structuredClone(p)
  discardCorrections(next,field)
  const b=next.bays[bay]
  switch(field){
    case 'handle':next.handle=value;if(value!=='none')delete next.recess;break
    case 'keepHeight':if(value)next.keepHeight=true;else delete next.keepHeight;break
    case 'base':setBaseHeight(next,value);break
    case 'hasBase':setBaseHeight(next,toggleHeight(next,value));break
    case 'fleet.xlTime':next.fleet??=fleetDefaults();next.fleet.xlTime=value;break
    case 'fastening':setFastening(next,value);break
    case 'camHousing':case 'camBolt':setCam(next,field,value);break
    case 'domino.machine':switchDomino(next.domino,value);break
    case 'mitresEnabled':next.mitres=value?mitreOptions(next).map(o=>o.key):[];break
    case 'bays':
      if(next.rows){
        const {row,start,column}=bayFrame(p,bay)
        resizeBand(next,row,value)
        if(update(next))pickRow(start+Math.min(column,value-1))
        return
      }
      resizeBays(next,value,b)
      frontLinks(p,next)
      break
    case 'mat':if(value!==next.mat)delete next.sheetTint;next.mat=value;next.grain=mats[value][2];break
    case 'backMode':setBackMode(next,value);break
    case 'back':next.back=value;if(!value)setBackMode(next,'none');break
    case 'fixed':next.fixed=!!Number(value);break
    case 'n':if(next.rows)resizeRows(next,value);else resizeShelves(next,b,value);break
    case 'doors':
      b.doors=value
      if(value)ensureHinge(b)
      else delete b.hinge
      frontLinks(p,next,bay)
      break
    default:if(field.startsWith('volume.')||field.startsWith('table.'))changeFamily(next,field,value)
      else if(field.startsWith('thickness.'))localThickness(next,field.slice(10),value)
      else if(field.startsWith('plinth.'))setPlinth(next,field.slice(7),value)
      else if(field.startsWith('supports.'))setSupport(next,field.slice(9),value)
      else if(field.startsWith('hanging.'))setHanging(next,field.slice(8),value)
      else if(field.includes('.')){const [group,key]=field.split('.');next[group][key]=value}
      else next[field]=value
  }
  if(next.mitres?.length&&['base','hasBase','floorSides','volume.faces','volume.opening','volume.lid','table.legs'].includes(field)){
    const available=new Set(mitreOptions(next).map(o=>o.key))
    next.mitres=next.mitres.filter(k=>available.has(k))
  }
  if(preview)return next
  if(!update(next)&&field==='backMode'&&value==='groove'&&tab==='model')navigate('groove')
}
const groups={track:'Piste scorrevoli',side:'Fianchi',cap:'Cielo e fondo',divider:'Divisori',partition:'Separatori interni',shelf:'Ripiani',door:'Ante',drawer:'Cassetti',back:'Schiena',base:'Zoccolo',cleat:'Sospensione',wall:'Fronte e retro',lid:'Coperchio',leg:'Gambe',foot:'Pattini',apron:'Fasce',tabletop:'Piano del tavolo'}
// I pezzi dei vani sul retro hanno i loro due gruppi, in coda all'elenco.
Object.assign(groups,rearGroups)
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
    return '<div class="group"><button data-group="'+k+'" aria-expanded="'+open+'" class="piece '+(selected?'current':'')+'">'+thumb(k==='partition'?'divider':k)+'<span><b>'+label+'</b><small>'+desc+'</small></span><span class="mult">× '+list.length+'</span>'+icon(open?'down':'right',14)+'</button>'+
      (open?multi(list,o=>'<button data-pick="'+o.id+'" class="member '+(o.id===sel?'current':'')+'"><b>'+o.id+'</b><span data-live-part="'+o.id+'">'+dims(o.a,o.b,o.t)+'</span></button>'):'')+'</div>'
  })
  const mini=multi(layout.sheets.slice(0,3),s=>drawing(s,{mini:true}))
  el.innerHTML='<div class="tree">'+act('modelComponents','Gestisci componenti','list','outline wide cm-launch')+rows+'</div><div class="summary"><h3>Piano di taglio</h3><div class="minis">'+mini+'</div>'+
    '<div class="totals"><b>'+status()+'</b><span>'+area+' m²</span></div>'+
    act('toCut','Piano di taglio','next','primary wide')+'</div>'
  el.querySelector('.tree').scrollTop=top
}
function phaseOf(o){
  // Un pezzo dei vani sul retro porta alla sua sezione di Interni.
  if(tab==='model'&&isRear(o))return 'data-fase="interni" data-passo="'+(o.role==='rearShelf'?'retroRipiani':'retroVani')+'"'
  const [phase,step]=tab!=='model'?[]:({side:['scocca','material'],top:['scocca','case'],bottom:['scocca','case'],back:['scocca','smart'],base:['scocca','plinth'],
    divider:['interni',p.rows?'columns':'bays'],shelf:['interni',p.rows?'bands':'shelves'],partition:['interni','separatori'],door:['frontali',p.sliding?'sliding':'hardware']})[o.drawer?'door':o.role]||[]
  return phase&&!p.family&&!p.builtin?'data-fase="'+phase+'" data-passo="'+step+'"':''
}
const canFlip=o=>o?.slide?p.sliding.count===1||p.sliding.count===3&&o.slide.track===1:
  hinged(o)&&(p.builtin?.kind==='fridge'||p.bays[o.bay]&&zoneAt(p.bays[o.bay],o.space??0)?.doors===1)
function syncPartBay(o){
  const i=openingFor(p,o)
  if(i==null||!p.bays[i])return
  const switched=bay!==i
  bay=i
  if(switched||o.space!=null)setSpace(i,o.space??-1)
  if(tab==='model'&&['shelves','bays'].includes($('workspace').dataset.tool)){
    syncBench()
    fields()
  }
}
function highlight(id,keep=false,key){
  direct?.cancelPreview()
  if(tab==='model'&&flags.single&&id!==flags.single){
    if(id&&chose(id))return isolate(id)
    return exitDetail()
  }
  if(flags.install&&id&&!keep){leaveMount();modelView();cam('iso')}
  sel=keep||id!==sel?id:''
  const o=chose(sel)
  if(o&&tab==='model'&&(!keep||key))syncPartBay(o)
  const above=o?.role==='shelf'?aboveShelf(p,o.id):null
  const demo=$('hwDrawerMotion')
  if(demo&&o)demo.value=m.drawers.find(d=>d.code===o.drawer&&d.bay===bay)?.face||''
  if(o)expanded.add(roleOf(o))
  scene?.select(sel)
  simpleScene?.select(sel)
  $('selected').innerHTML=o&&!flags.single&&!flags.section?'<b>'+o.id+' · '+o.name+'</b><span data-live-part="'+o.id+'">'+dims(o.a,o.b,o.t)+' mm</span>'+
    (canFlip(o)?iconAct('flipDoor',o.slide?'Inverti scorrimento':'Inverti apertura · cerniere ora a '+handText(o),'flipDoor'):'')+
    (o.slide?iconAct('sliding','Apertura delle ante scorrevoli','edit'):above?iconAct('hardware','Attrezza sopra il ripiano','edit','','data-bay="'+above.bay+'" data-space="'+above.space+'"'):
      o.bay!=null?iconAct('hardware','Ante e cassetti','edit','','data-bay="'+o.bay+'" data-space="'+(o.space??-1)+'"'):'')+
    (o.role==='door'&&!o.slide&&!o.drive?iconAct('opening','Apertura a pressione','doors'):'')+
    iconAct('finish','Materiale del pannello','material')+
    (phaseOf(o)?iconAct('pathStep','Modifica nel percorso','settings','',phaseOf(o)):'')+(scene?iconAct('isolate','Isola il pannello','box'):'')+iconAct('drawing','Tavola del pannello','ruler')+
    iconAct('locate','Mostra nel foglio di taglio','cut')+iconAct('unpick','Deseleziona','close'):''
  if(tab==='model'){
    if(o&&key&&smallScreen.matches)closeSide()
    if($('workspace').dataset.tool==='material')fields()
    components();syncBench();selectQuote(key)
    hint()
  }
}
// Le tre viste ortogonali condividono il pulsante con la vista opposta.
function measureContext(){
  return editContext({file:p,units:[singleUnit(p,m)],model:m,layout})
}
function selectQuote(key){
  if(!direct)return
  if(staleAim&&!direct.pending())tidyAim()
  if(tab!=='model'||scene?.selectingHandles()||flags.single||flags.install||flags.section||flags.explode||flags.xray||!sel)return direct.hide()
  direct.select(measureContext(),sel,key)
}
function selectInside(id,key){
  const piece=chose(id)
  if(!piece)return
  if(flags.install)leaveMount()
  const show=!!piece.drawer
  const hidden=!show&&hasFront(p)
  Object.assign(flags,{single:'',section:false,explode:false,xray:false,open:hidden,aperture:show?100:0,movePart:show?id:''})
  sel=id
  progress(flags.aperture)
  if(smallScreen.matches)closeSide()
  if(tab==='model')modelView()
  else navigate('model')
  if(key)selectQuote(key)
}
function showPart(button){
  const {id,quote}=button.dataset,o=chose(id)
  if(!o)return
  syncPartBay(o)
  if(o.drawer||['partition','divider','shelf'].includes(o.role))return selectInside(id,quote)
  sel=id
  Object.assign(flags,{single:'',open:false,section:false,explode:false,xray:false,aperture:0,movePart:''})
  navigate('model')
  if(quote)selectQuote(quote)
}
function insideMenu(){
  const j=Number($('shelfSpace').value)
  modal('Interni del vano '+(bay+1),insideControls(ui,p,m,bay,j))
}
function partition(button,add){
  try{
    const i=+button.dataset.bay,j=partitionSpace(button),q=structuredClone(p)
    if(!add&&partitionInUse(q,partitionId(i,j))&&direct){
      if(button.closest('dialog'))$('dialog').close()
      if(smallScreen.matches)closeSide()
      return direct.items.open(measureContext(),partitionId(i,j),true)
    }
    changePartition(q,i,j,add?{}:null)
    if(update(q)){
      if(button.closest('dialog'))$('dialog').close()
      if(add)selectInside(partitionId(i,j))
    }
  }catch(e){notify(e.message)}
}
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
function movePart({o,i,value}){
  const q=structuredClone(p)
  discardCorrections(q,'board')
  moveBoard(q,o.id,value)
  if(!p.rows||o.role==='divider')bay=i
  sel=o.id;update(q)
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
  modelView();tidyAim();cam('iso')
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
  $('selectHandles').hidden=!!(flags.install||flags.single||flags.section||flags.explode||flags.xray||flags.open||flags.aperture)||
    !m.parts.some(o=>['door','drawerFace'].includes(o.role)&&!o.drive&&!o.bevel)
  $('manageComponents').hidden=!!(flags.install||flags.section||flags.single||flags.explode||flags.xray)
  $('editJoints').hidden=!!flags.install||!!p.family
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
    if(k==='openDoors')b.title=b.ariaLabel=flags.open?'Mostra ante e cassetti':'Nascondi ante e cassetti'
    if(k==='aperture')b.textContent=flags.aperture?'Chiudi ante':'Apri ante'
    if(flags.install){b.hidden=k!=='technical'&&!(k==='dims'&&markers);continue}
    b.hidden=!!flags.single&&['section','openDoors','xray','explode'].includes(k)||flags.section&&['openDoors','xray','explode'].includes(k)||k==='openDoors'&&!hasFront(p)||k==='aperture'&&(!hasFront(p)&&!m.parts.some(o=>o.travel)||!!flags.single||flags.section)||k==='xray'&&!m.tenons.length&&!m.connectors?.groups.length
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
    simpleScene??=simpleView($('host'),$('scale'),pickModel,()=>setActiveView())
    simpleScene.update(p,m,flags.open)
    direct??=directEditor($('host'),simpleScene,directApi)
    $('options').hidden=true
    $('retry3D').hidden=false
    $('pins').hidden=true
    $('measurements').hidden=true
  }
  highlight(sel,true)
  spot?.refresh()
  showAim()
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
  const shop=tab==='cut'||tab==='joint'||tab==='groove'||tab==='plinth'
  const actions=(shop?settingsButton()+(inKitchen()?'':act('toLab','Laboratorio','lab','outline')):'')+(inKitchen()?'':printTools(csv))
  return '<div class="head"><div><h1>'+label+'</h1><p>'+subtitle+'</p></div><div>'+actions+'</div></div>'
}
const incomplete=()=>layout.unplaced.length?warn('<b>Piano incompleto.</b> '+layout.unplaced.join(', ')+' · '+(m.parts.some(o=>o.stockIssue)?esc(m.parts.map(o=>o.stockIssue).filter(Boolean).join(' '))+' Controlla le assegnazioni in Distinta. ':'')+'Verifica formato, spessore, rifilo e vena. La stampa è sospesa.'):''
const projectSupplies=()=>p.fleet||p.order||p.fastening||p.fastenerOverrides?materials(p,m):[]
function partsPage(){
  const supplies=projectSupplies(),band=m.parts.some(o=>o.blank),handles=handleList(m)
  return heading('Distinta pannelli',m.parts.length+' pezzi · '+area+' m² · '+status(),act('csv','CSV','download','outline','title="Scarica distinta CSV"'))+
    incomplete()+'<div class="card partsTable">'+table(['Codice','Pannello',band?'Taglio A':'Lato A',band?'Taglio B':'Lato B','Spessore','Materiale','Foglio',''],multi(m.parts,o=>{
      const i=sheetIdx(o.id)
      return '<tr class="'+(sel===o.id?'current':'')+'">'+cell('<b>'+o.id+'</b>')+cell(act('showPart',o.name,'','link','data-id="'+o.id+'"')+
        (hinged(o)?'<small class="edgeLabel">Cerniere a '+handText(o)+'</small>':'')+
        (o.finishNote?'<small class="edgeLabel pcNote">'+icon('bucket',14)+esc(o.finishNote)+'</small>':'')+
        (o.mitres?.length?'<small class="edgeLabel">'+esc(mitreLabel(o))+'</small>':'')+(o.blank?'<small class="edgeLabel">Finito '+dims(o.a,o.b)+' · '+o.blank.name+' '+fmt(o.blank.thickness)+' mm</small>':o.bandIssue?'<small class="edgeLabel">'+esc(o.bandIssue)+'</small>':''))+cell(fmt(cutSize(o).a))+cell(fmt(cutSize(o).b))+cell(fmt(o.t))+cell(finishButton(o,p))+
        cell(i<0?'Fuori formato':act('sheetPart','<span>N.</span><span>Foglio</span>'+(i+1),'','link','data-id="'+o.id+'" title="Mostra '+o.id+' sul foglio '+(i+1)+'" aria-label="Foglio '+(i+1)+' · '+o.id+'"'))+cell('<span class="tp-pair">'+iconAct('drawing','Tavola '+o.id,'ruler','','data-id="'+o.id+'"')+iconAct('showPart','Vedi '+o.id+' nel modello','eye','','data-id="'+o.id+'"')+'</span>')+'</tr>'
    }))+'</div>'+(p.mitres?.length?'<p class="note spaced"><b>Coste a 45°</b> · A e B sono le misure sulle punte lunghe. Le tavole dei pannelli riportano le sezioni e le misure interne.</p>':'')+
    (supplies.length?'<div class="card tableBOM"><h2>Materiali di consumo</h2>'+table(supplyHeaders,multi(supplies,r=>'<tr>'+multi(r,v=>cell(esc(v)))+'</tr>'))+'</div>':'')+
    (m.parts.some(o=>o.operations)?'<div class="card tableBOM"><h2>Dettagli costruttivi</h2>'+table(['Pezzo','Lavorazioni e componenti'],multi(m.parts.filter(o=>o.operations),o=>'<tr>'+cell(o.id)+cell(o.operations.map(a=>esc(a.title+' · '+a.note)).join('<br>'))+'</tr>'))+'</div>':'')+
    (m.parts.some(o=>o.recess||o.recessIssue)?'<div class="card tableBOM"><h2>Prese fresate</h2>'+table(['Pezzo','Lavorazione e centro dal basso a sinistra'],multi(m.parts.filter(o=>o.recess||o.recessIssue),o=>'<tr>'+cell(o.id)+cell(esc(o.recess?gripNote(o.recess)+(o.recessNote?' · '+o.recessNote:''):o.recessIssue))+'</tr>'))+'</div>':'')+
    (handles.length?'<div class="card tableBOM"><h2>Maniglie</h2>'+table(['Tipo','Quantità','Sporgenza','Frontali'],multi(handles,r=>'<tr>'+cell(r.name)+cell(r.ids.length)+cell(fmt(r.projection)+' mm')+cell(r.ids.join(' · '))+'</tr>'))+'<p class="note">'+handleNote+'</p></div>':'')+
    (m.tableHardware?'<div class="card tableBOM"><h2>Ferramenta del tavolo</h2>'+table(['Componente','Pezzi previsti','Controllo'],multi(m.tableHardware,r=>'<tr>'+cell(esc(r.name))+cell(r.qty)+cell(esc(r.note))+'</tr>'))+
      '<p class="note">'+esc(movementText(p))+'</p>'+act('tableShop','Apri la ferramenta nello Shop','fittings','link')+'</div>':'')+
    '<div class="note spaced">Quote nette in mm. '+(m.parts.every(o=>o.grain)?'Il lato A segue la vena, lungo il lato maggiore della schiena.':m.parts.some(o=>o.grain)?'Il lato A segue la vena sui pezzi vincolati. Gli altri pezzi possono ruotare.':'Vena libera. Rotazione di 90° consentita sul foglio.')+' '+(p.family?familyCaption(p)+'.':p.rows?'Ripiani passanti con divisori per fila.':p.fixed?'Ripiani fissi tra i montanti.':'Ripiani mobili con 1 mm di gioco su ciascun lato.')+' '+(band?'Taglio al netto dei bordi indicati. Misura i centri sul pannello bordato e rifilato.':'Nessuna bordatura applicata.')+'</div>'
}
function cutPage(){
  const s=active()
  let html=heading('Piano di taglio',status()+' · '+m.parts.length+' pannelli · '+area+' m²',act('csv','CSV','download','outline','title="Scarica distinta CSV"'))+incomplete()
  if(!s)return html
  html+='<div class="sheetbar segments" role="group" aria-label="Fogli di taglio">'+multi(layout.sheets,(f,i)=>act('sheet','Foglio '+(i+1)+'<small>'+fmt(f.t)+' mm</small>','','','data-index="'+i+'" aria-pressed="'+(sheet===i)+'"'))+'</div>'
  const grips=s.items.filter(o=>chose(o.id)?.recess).map(o=>o.id)
  if(grips.length)html+='<div class="routing"><span>Prese da fresare · <b>'+grips.join(', ')+'</b></span>'+act('toGroove','Profili e utensili','groove','link')+'</div>'
  const milled=s.items.filter(o=>chose(o.id)?.groove||chose(o.id)?.routes?.length).map(o=>o.id)
  if(milled.length)html+='<div class="routing"><span>Da scanalare dopo il taglio · <b>'+milled.join(', ')+'</b></span>'+act('toGroove','Quote OF 1400','groove','link')+'</div>'
  const detail=s.items.find(o=>o.id===sel)
  const ofs=s.offcuts.filter(r=>Math.min(r.w,r.h)>=p.estimate.offcut).sort((a,b)=>b.w*b.h-a.w*a.h)
  const c=s.cuts[cut]
  const label=detail?'<b>'+detail.id+' · '+chose(detail.id).name+'</b> &nbsp; '+dims(detail.w,detail.h)+' mm '+(detail.rotated?' · Ruotato 90°':''):''
  const step=c?'<b>Taglio '+(cut+1)+'</b> · '+passText(stock(),c)+' · '+fmt(c.size)+' mm '+(c.axis==='x'?'da sinistra':'dall’alto')+' sulla sezione '+dims(c.section.w,c.section.h):''
  const stat=step||(detail?label+' '+act('showPart','Nel modello','box','link','data-id="'+detail.id+'"'):'Seleziona un pezzo o segui i tagli in ordine.')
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
let sheetDirect
function renderWork(refresh=false){
  const prior=sheetDirect?.selection()
  sheetDirect?.dispose();sheetDirect=null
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
    if(layout.unplaced.length||m.issues.length||m.hardwareIssues.length||m.recessIssues?.length){
      el.innerHTML='<div class="page"><h1>Laboratorio</h1><p>Completa il progetto prima di generare il fascicolo.</p>'+
        (layout.unplaced.length?warn('Pezzi fuori formato · '+layout.unplaced.join(', '))+act('toCut','Rivedi il piano di taglio','cut','outline'):'')+
        (m.recessIssues?.length?warn(esc(m.recessIssues.join(' ')))+act('grip','Controlla le prese','edit','outline'):'')+
        (m.hardwareIssues.length?warn(esc(m.hardwareIssues.join(' ')))+spotLink(m)+act('hardware','Controlla la ferramenta','edit','outline'):'')+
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
  el.innerHTML=tab==='model'?'':'<div class="page">'+({board:()=>tavole(p,m,ui),plinth:()=>baseView(basePage),kitchen:kitchen.page,parts:partsPage,draw:()=>drawings.page(p,m,sel,!!scene,layout.unplaced.length),cut:cutPage,joint:jointPage,groove:()=>groovePage(p,m,ui),analysis:()=>analysisPage(p,m,layout,ui),assist:()=>assistantPage(p,report(),filter,ui)}[tab])()+'</div>'
  if(tab==='board')sheetDirect=sheetEditor(el,p,m,ui,{
    id:sel,key:prior?.id===sel?prior.mode?.key:undefined,bay,
    select:(id,i)=>{sel=id;if(p.bays[i])bay=i},update,notify
  })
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
let painting=false
function paint(){
  bucket?.sync()
  $('app').dataset.tab=tab
  const composition3D=tab==='kitchen'&&kitchen.focused()
  $('app').classList.toggle('composition3D',composition3D)
  $('app').dataset.family=p.family||'cabinet'
  $('shopMenu').querySelector('[data-tab=plinth]').lastChild.textContent=baseName(inKitchen()?kitchen.baseUnit().q:p)
  $('testMenu').querySelector('[data-tab=analysis]').lastChild.textContent=p.table?'Analisi del tavolo':p.volume?'Analisi del volume':'Analisi dei ripiani'
  if(tab==='kitchen')$('file').setAttribute('aria-current','page')
  else $('file').removeAttribute('aria-current')
  for(const b of $$('#tools [data-tool=bays],#tools [data-tool=shelves]'))b.hidden=!!(p.family||p.builtin)
  if((p.family||p.builtin)&&['bays','shelves'].includes($('workspace').dataset.tool))closeSide()
  const ks=inKitchen()?kitchen.status():null
  // Una visita al generatore vuoto non sostituisce il mobile sul banco.
  if(tab==='kitchen'&&kitchen.hasProject())kitchenSelected=true
  document.querySelector('[data-act=preGlue]').lastChild.textContent=dryFit(ks||p)?'Prima del serraggio':'Prima dell’incollaggio'
  $('projectName').textContent=ks?.name||p.name
  $('projectName').title=(ks?.name||p.name)+' · Progetto'
  $('projectName').setAttribute('aria-label',$('projectName').title)
  document.title=(ks?.name||p.name)+' · Incastro Spazio'
  $('undo').disabled=ks?!ks.undo:!past.length;$('redo').disabled=ks?!ks.redo:!future.length
  $$('[data-tab]').filter(b=>b.tagName==='BUTTON').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab===(composition3D?'model':tab)))
  syncNavigation()
  $('partCount').textContent=m.parts.length
  showPanel()
  painting=true
  try{percorso?.show(inPath(),tab==='kitchen'?'kitchen':'model')}finally{painting=false}
  fields()
  if(tab==='model')modelView()
  work()
  if(ks){
    if(ks.locate)$('status').innerHTML=ks.locate
    else $('status').textContent=ks.message
    $('totals').textContent=ks.dims
    if(composition3D)hint()
    else $('hint').textContent='Salva esporta la composizione completa.'
    return
  }
  const connector=!p.family&&jointLink(m)
  const issue=layout.unplaced.length||m.issues.length||m.hardwareIssues.length||connector
  $('status').innerHTML=issue?icon('warning',16)+(layout.unplaced.length?act('toCut',status(),'','link'):m.hardwareIssues.length?spotLink(m,null,{compact:true})||act('hardware','Forature sospese','','link'):connector||act('toJoint','Giunti da verificare','','link')):
    storeOK?icon('check',16)+savedCaption(key):iconAct('save','Salva una copia del progetto','save','compact')
  $('totals').innerHTML=act('toParts',m.parts.length+' pannelli','layers','','title="Distinta pannelli"')+'<i class="sep"></i><span>'+area+' m²</span><i class="sep"></i>'+act('toCut',status()+' '+icon('diagonal',14),'cut','','title="Piano di taglio" aria-label="Piano di taglio · '+status()+'"')
  hint()
}
function hint(){
  if((tab==='model'&&scene?.selectingHandles())||(tab==='kitchen'&&kitchen.selectingHandles())){
    $('hint').textContent='Trascina una maniglia · Esc annulla il gesto · Fine chiude la selezione'
    return
  }
  if(tab==='kitchen'&&kitchen.focused()){$('hint').textContent=aimOn?aimHint(aim,true):'Seleziona una costa · Maiusc + clic per raggruppare le ante';return}
  if(tab==='model'&&direct?.editing()){$('hint').textContent='Trascina la freccia o scrivi la quota · Invio applica · Esc annulla';return}
  if(tab==='shop'){$('hint').textContent='Prezzi in CHF · Catalogo sul dispositivo';return}
  if(tab==='model'&&flags.install){$('hint').textContent=flags.mountKey?'Trascina per ruotare · Esc per tornare al mobile':'Ferramenta · Scegli una posizione o fai clic sul componente per avvicinarti';return}
  if(tab==='model'&&flags.single){$('hint').textContent='Ruota il pezzo o scegli una lavorazione da vedere da vicino';return}
  if(tab==='model'&&flags.aperture&&!flags.section){$('hint').textContent='Apertura indicativa · Regola la corsa in Ripiani e frontali';return}
  if(tab==='model'&&flags.section){$('hint').textContent='Verde · tasselli   /   Azzurro · schiena   /   Legno · sezione del pannello';return}
  if(tab==='model'&&m.connectors?.groups.length&&(flags.xray||flags.explode)){
    $('hint').textContent=flags.emptyLocks?'Sedi K vuote · Disattiva Sedi vuote per vedere i componenti':'Seleziona un connettore per cambiarlo · Kit K per il montaggio'
    return
  }
  const front=!!$('cam').querySelector('[data-direction=front][aria-pressed=true]')&&!flags.explode
  if(tab==='model'&&!scene){$('hint').textContent='3D semplificato · Ingombri dei pannelli · Trascina per ruotare';return}
  const grips=tab==='model'&&!flags.explode&&!flags.xray&&!flags.open&&m.parts.some(o=>o.handle&&o.handle!=='none'||o.recess||o.operations?.some(v=>v.group===0))
  // Nel percorso la riga dice che cosa fa il clic in questa fase; nelle misure le maniglie restano trascinabili.
  if(tab==='model'&&aimOn&&!flags.explode&&!flags.xray&&!(front&&aim.mode==='misure')){
    // Nei giunti la riga nomina i bollini solo se il passo aperto li ha messi a schermo.
    const seen=aim.mode==='giunti'?{pins:!!flags.jointPins&&hasJointPins(m),kits:!!m.connectors?.groups.length}:undefined
    $('hint').innerHTML=icon('mouse',16)+esc(aimHint(aim.mode==='misure'&&grips?{mode:'misure',keep:'maniglie'}:aim,false,seen))
    return
  }
  if(grips){
    $('hint').textContent=front?'Trascina maniglie, prese, ripiani o divisori':'Trascina una maniglia per posizionarla · Trascina altrove per ruotare'
    return
  }
  $('hint').innerHTML=tab==='model'?icon('mouse',16)+(flags.xray?(flags.focus?'G'+(joint+1)+' a '+fmt(m.joints[joint].marks[mark]+(m.joints[joint].edgeOffset||0))+' mm '+(['da sinistra','dal basso','dal fronte'][m.joints[joint].run??2]):'Seleziona un tassello per aprire il giunto'):front?'Trascina ripiani e divisori per spostarli':'Seleziona una costa o una quota &nbsp;·&nbsp; Trascina per ruotare'):tab==='joint'&&scene&&!noInspector&&lens!=='section'&&m.joints.length?'Trascina per ruotare · Scorri per lo zoom':'Quote in millimetri'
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
  if(to!=='model'){scene?.endHandles();direct?.hide()}
  if(to!=='kitchen')kitchen.clearMeasure()
  if(to==='optimize'&&tab!=='optimize')optimizeKitchen=inKitchen()
  if(to==='plinth'&&tab!=='plinth')plinthKitchen=inKitchen()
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
    groove:m.parts.some(o=>o.recess)?'grip-'+(chose(sel)?.recess?sel:m.parts.find(o=>o.recess).id):m.groove?'groove-F1':m.parts.some(o=>o.routes?.length)?'groove-'+m.parts.find(o=>o.routes?.length).id:'no-groove'})[tab]||''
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
  if(m.detailIssue)throw Error('Dettagli sospesi · '+m.detailIssue)
  const rows=[['Codice','Nome','A mm','B mm','Spessore mm','Materiale','Vena su A','Foglio','Posa X mm','Posa Y mm','Rotazione 90°','Origine X mm','Origine Y mm','Cava su faccia','Lunghezza cava mm','Lembo retro mm','Larghezza cava mm','Profondità cava mm',...(m.notches.length?['Fori ferramenta','Scassi passanti']:[])]]
  for(const o of m.parts){
    const i=sheetIdx(o.id),q=layout.sheets[i]?.items.find(x=>x.id===o.id)
    const groove=o.groove?[o.groove.face,...[o.groove.length,m.groove.offset,m.groove.width,(o.channel||m.groove).depth].map(fmt)]:['','','','','']
    rows.push([o.id,o.name,fmt(cutSize(o).a),fmt(cutSize(o).b),fmt(o.t),o.material,o.grain?'Sì':'Libera',...(q?[i+1,fmt(q.w),fmt(q.h),q.rotated?'Sì':'No',fmt(q.x),fmt(q.y)]:['Fuori formato','','','','','']),...groove,...(m.notches.length?[(m.holesByPart[o.id]?.length||0)+edgeBores(o).length,o.notches?.length||0]:[])])
  }
  if(m.parts.some(o=>o.routes?.length))rows.forEach((row,i)=>row.push(i?(m.parts[i-1].routes||[]).map(routeLabel).join(' | '):'Fresature locali · da sinistra o dal basso'))
  if(m.parts.some(o=>o.operations))rows.forEach((row,i)=>row.push(i?m.parts[i-1].operations?.map(detailNote).join(' | ')||'':'Dettagli locali XYZ · mm'))
  if(m.parts.some(o=>o.recess||o.recessIssue))rows.forEach((row,i)=>row.push(...(i?[...gripCells(m.parts[i-1].recess),m.parts[i-1].recessIssue||m.parts[i-1].recessNote||'']:[...gripHead,'Verifica presa'])))
  if(m.parts.some(o=>o.cutouts?.length))rows.forEach((row,i)=>row.push(...(i?[m.parts[i-1].cutouts?.length||0,m.parts[i-1].cutouts?.some(c=>!c.checked)?'Da verificare':m.parts[i-1].cutouts?.length?'Sì':'']:['Scassi in pianta','Conferma dime'])))
  if(m.parts.some(o=>o.sequence))rows.forEach((row,i)=>row.push(i?m.parts[i-1].sequence||'':'Gruppo vena'))
  if(p.mitres?.length)rows.forEach((row,i)=>row.push(i?cutDescription(m.parts[i-1]):'Coste a 45° · punte lunghe e corte'))
  if(m.parts.some(o=>o.blank||o.bandIssue)){
    rows[0][2]='Taglio A mm';rows[0][3]='Taglio B mm'
    rows.forEach((row,i)=>{const o=m.parts[i-1];row.push(...(i?[fmt(o.a),fmt(o.b),bandNote(o)]:['A finito mm','B finito mm','Bordatura']))})
  }
  const handles=handleList(m)
  if(m.parts.some(hinged))rows.forEach((row,i)=>{
    const o=m.parts[i-1]
    row.push(i?hinged(o)?handText(o):'':'Lato cerniere dal fronte')
  })
  if(m.parts.some(o=>o.finishNote))rows.forEach((row,i)=>row.push(i?m.parts[i-1].finishNote||'':'Finitura a mano'))
  if(handles.length)rows.push([],['Maniglie','Quantità','Sporgenza mm','Frontali'],...handles.map(r=>[r.name,r.ids.length,fmt(r.projection),r.ids.join(' · ')]),[handleNote])
  if(m.tableHardware)rows.push([],['Ferramenta del tavolo','Quantità','Controllo'],...m.tableHardware.map(r=>[r.name,r.qty,r.note]),[movementText(p)])
  const supplies=projectSupplies()
  if(supplies.length)rows.push([],supplyHeaders,...supplies)
  if(m.connectors?.cuts.length||m.connectors?.assembly?.length||m.connectors?.missing.length)rows.push([],cutTitles,...connectorExport(m.connectors))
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
  const keepSeats=dialog.open&&!!dialog.querySelector('#ixIsland .pathSeats[open]')
  const pane=dialog.open&&dialog.querySelector('form[data-pane]')
  dialog.innerHTML='<div class="modalhead"><h2>'+name+'</h2>'+iconAct('close','Chiudi','close')+'</div><div class="modalbody">'+content+'</div>'
  const tool=dialog.querySelector('.ix,#studio,.sh-form'),overPath=false
  const landscape=overPath||!!dialog.querySelector('#chooseBack,#fittingEditor,#fittingChoice')
  dialog.classList.toggle('pathOverlay',landscape)
  if(landscape)landscapeTools(dialog,keepSeats,pane?[pane.id,pane.dataset.pane]:null)
  dialog.classList.toggle('view-tool',!!tool)
  dialog.classList.toggle('view-full',!overPath&&!!dialog.querySelector('#ixAssembly,#ixFasteners,#ixMotion,#studio,#ixPlan,#ixGrain,#ixTolerance,#ixSwap,#ixRoom,#ixGlue,#ixMates,#ixCompare,#ixOrder,#shPurchases'))
  if(tool&&!overPath)dialog.querySelector('.modalhead button').insertAdjacentHTML('beforebegin',sizeButton(dialog))
  dialog.scrollTop=0
  dialog.setAttribute('aria-label',name)
  technicalSearch(dialog,{thickness:p.t})
  if(!dialog.open)dialog.showModal()
}
function launchModel(file,save=false,index=0){
  if(file.format==='incastro-cucina'){
    kitchen.load(file,index)
    closeSide()
    if(save)kitchen.save()
  }else{
    if(!update(readProject(file),true))throw Error('Verifica le misure del progetto.')
    navigate('model')
    closeSide()
    if(save)saveFile('.incastro.json',JSON.stringify(documentForSave(p),null,2),'application/json')
  }
}
function menu(){
  if($('dialog').open)$('dialog').close()
  chooseMobile({
    current:p,currentName:inKitchen()?kitchen.status().name:p.name,
    family:inKitchen()||p.builtin?'kitchen':p.family||'cabinet',
    load:()=>actions.open(),manage:fileTools,
    design:file=>launchModel(file)
  })
}
function fileTools(){
  const current=inKitchen()
  if(current)return kitchen.menu(act('file','Scegli mobile','layers','link')+(tab==='kitchen'?'':act('toKitchen','Riprendi composizione','kitchen','outline')))
  const title=current?kitchen.status().name:p.name,handles=handleList(m).length
  const withCuts=m.parts.some(o=>o.operations||o.recess||o.routes?.length)||m.joints.length||m.holes.length||m.notches.length||m.connectors?.cuts.length
  modal('File e cronologia','<div class="projectCurrent"><div class="projectTools"><form id="'+(current?'kRename':'rename')+'"><label>Progetto aperto<input aria-label="Nome progetto" name="name" maxlength="72" required value="'+esc(title)+'"></label>'+
    '<button class="primary iconButton" aria-label="Rinomina progetto" title="Rinomina progetto">'+icon('check')+'</button></form>'+
    '<div class="fileTools" role="group" aria-label="File">'+iconAct('open','Apri progetto o importa un modello 3D','folder','outline')+iconAct('save','Salva una copia del progetto','save','outline')+'</div></div>'+
    '<div class="examples projectAccess">'+act('projectPath','Progetto','list','outline')+
    (!p.family&&!current?act('hardware','Frontali e posa','edit','outline')+detailButton(act,p):'')+
    act(current?'kHistory':'history',current?'Cronologia della cucina':'Cronologia del progetto','undo','link')+'</div></div>'+
    '<div class="filebuttons">'+act('file','Scegli mobile','layers','outline')+act('toKitchen','Riprendi composizione','kitchen','outline')+act('kPatterns','Composizioni modulari','layers','outline im-open')+'</div>'+
    (current?'':    '<details class="exchange"><summary>Scambio 3D</summary><p>Apri un GLB, OBJ o STL per riconoscere i pannelli. Puoi anche provare il riconoscimento sul mobile attuale.</p>'+
    '<div class="filebuttons">'+act('exportOBJ',m.connectors?.cuts.length?'OBJ senza mortase né fori':'OBJ senza mortase','box','link')+act('tryRecognition','Prova riconoscimento','eye','link')+'</div>'+
    (m.connectors?.cuts.length?'<p>'+m.connectors.groups.length+' kit smontabili · '+m.connectors.cuts.length+' sedi. L’assemblato e l’esploso includono i connettori come oggetti separati. '+connectorNotice(m.connectors)+'</p>':'')+
    (m.connectors?.missing.map(item=>warn(esc(connectorWarning(item)))+jointLink(m,item)).join('')||'')+
    (handles?'<p>Le maniglie compaiono nell’assemblato e nell’esploso. '+handleNote+'</p>':'')+
    (withCuts||handles?'<div class="filebuttons">'+(withCuts?act('cutOBJ',m.connectors?.cuts.length?'OBJ con sedi vuote':m.notches.length?'OBJ con scassi e fori':m.holes.length?'OBJ con forature':'OBJ con mortase','download','link'):'')+
      (handles||m.parts.some(o=>o.operations)||m.connectors?.groups.length?act('fullOBJ','OBJ assemblato','joint','link')+act('explodedOBJ','OBJ esploso','explode','link'):m.joints.length?act('fullOBJ','OBJ con tasselli','joint','link'):'')+'</div>':'')+
    (m.hardwareIssues.length?warn('Forature ferramenta sospese ed escluse dagli OBJ. '+m.hardwareIssues[0]):'')+'</details>'))
}
function levels(){editBoards(p,m,bay,false,{modal,update,act})}
function loads(){
  modal('Carichi dei ripiani','<p>Inserisci il peso utile in kg. I campi vuoti seguono il valore generale di <b>'+fmt(p.load.kg)+' kg</b>. Con 0 resta il solo peso del pannello. I ripiani sono numerati dal basso.</p>'+
    '<form id="loads">'+multi(loadBays(p),(b,i)=>!b.n?'':'<fieldset><legend>'+(p.rows?'Ripiani passanti':'Vano '+(i+1))+' · luce '+fmt(p.rows?p.w-2*p.t:m.openings[i].width)+' mm</legend>'+
      multi(p.rows?rowLevels(p):m.openings[i].ys,(y,k)=>{
        const id='R'+(i+1)+'.'+(k+1),kg=b.loads?.[k]
        return '<label class="line"><span>'+id+' · quota '+fmt(y)+' mm</span><span class="input"><input type="text" inputmode="decimal" autocomplete="off" aria-label="Carico '+id+'" data-load="'+id+'" placeholder="'+fmt(p.load.kg)+'" value="'+(kg==null?'':fmt(kg))+'"><small>kg</small></span></label>'
      })+'</fieldset>')+
    '<div class="dfLoadActions"><p id="levelError" role="alert"></p><div class="filebuttons">'+act('clearLoads','Tutti al valore generale',null,'outline','type="button"')+'<button class="primary">Applica</button></div></div></form>')
}
function activeBand(q){
  return q.rows?q.rows.bands[bayFrame(q,bay).row]:q
}
function pickRow(i){
  bay=i
  fields()
  syncBench()
}
function widths(){editBoards(p,m,bay,true,{modal,update,act})}
function help(){
  modal('Guida rapida','<p><b>1. Scegli mobile.</b> Premi il logo. A sinistra assegna il nome e scegli una famiglia. Al centro cerca un modello o un design modulare. A destra ruota l’anteprima, prova Fianchi a terra, Casuale e Apri. Progetta apre il modello con il percorso accanto. Per riprendere o salvare il mobile corrente usa File e cronologia.</p>'+
  '<p><b>Percorso.</b> Le sette fasi a sinistra sono sempre raggiungibili, in ogni ordine. Tipologia, Ingombro, Scocca, Interni, Frontali, Giunti e accessori, Riepilogo. Ogni conferma cambia il modello ed è un solo passaggio di Annulla. Un numero sulla fase indica avvisi da risolvere. Nelle composizioni scegli il modulo in alto. In Riepilogo controlla gli avvisi. Le modifiche aggiornano la bozza locale. Per conservare una copia usa Salva. In Tipologia puoi ripristinare il progetto di inizio prova.</p>'+
  '<p><b>2. Scegli la struttura.</b> In Tipologia decidi tra divisori passanti e ripiani passanti. Nel secondo caso indica i ripiani, poi i vani di ogni fila dal basso. Puoi riservare l’intera fila centrale agli abiti. Cambia le quote e gli spessori quando vuoi. Lo schema si può cambiare anche dopo. Frontali e quote interne ripartono da zero.</p>'+
  '<p><b>Schiena.</b> B1 è il fondo orizzontale. S1 è la schiena verticale. La schiena esterna copre i quattro bordi della cassa. Quella interna è a filo con rientro 0 oppure arretrata. Per ogni nuova schiena a DOMINO specifica lo spessore. Se i tasselli sporgono scegli il rifilo a filo o la sporgenza. Prevedi chiodini o viti per mantenere l’aderenza.</p>'+
  '<p><b>Schiene per gruppi.</b> In Scocca › Schiena scegli Divisa per vani e spunta i vani sul prospetto dal fronte. Con DOMINO in basso, leggera in alto parti da una fila bassa a DOMINO e una schiena in scanalatura sopra. Per ogni gruppo scegli un pannello continuo sugli appoggi o uno per vano. Verifica il formato dei fogli e gli appoggi delle giunte. I vani senza gruppo restano aperti sul retro.</p>'+
  '<p><b>3. Distribuisci i frontali.</b> In Frontali › Frontale per spazio spunta le aperture anche sul prospetto. I ripiani si contano dal basso. Scegli ante separate o un’anta unica per ogni gruppo contiguo. Usa Mantieni e scegli altri spazi per completare il vano. Per più vani insieme scegli in Dove gli spazi uguali a questo, tutto il mobile, il modulo o la composizione, oppure spuntali sul prospetto o sul modello: un solo Applica e un solo Annulla, e gli spazi che non possono ricevere il frontale restano come sono, con il motivo. In Costruzione dei cassetti regola spessori, fondo e assemblaggio della cassa, e porta le stesse quote in tutti i vani con cassetti. In Interni › Ripiani porta gli stessi ripiani negli altri vani; in Separatori metti un separatore in ogni spazio libero.</p>'+
  '<p><b>Frontale alto.</b> Apri l’esempio Madia con frontale alto. Nel vano 2 il primo cassetto nasconde il secondo e il terzo, mentre il quarto resta indipendente. In Cassetti imposta il numero di casse e scegli il gruppo da coprire. In Prova l’apertura estrai il portante, poi scegli un interno. Controlla il gioco davanti ai cassetti interni e la corsa delle guide.</p>'+
  '<p><b>Inverti apertura.</b> Seleziona l’anta singola e premi le due frecce nella bolla. Puoi anche scegliere il lato delle cerniere in Frontali › Frontale per spazio. Guarda il mobile di fronte. Il tratto blu nell’anteprima indica il lato delle cerniere. Invertire un’anta continua la mantiene intera.</p>'+
  '<p><b>Cerca nel progetto.</b> Premi la lente in alto o usa ⌘ K su Mac e Ctrl K su Windows. Scrivi un codice come R1.1, una parte come sponda o una misura come altezza zoccolo. Usa le frecce e Invio per aprire il risultato.</p>'+
  '<p><b>4. Regola le quote.</b> Premi la costa di un pannello. La freccia azzurra mostra la direzione e il numero indica la misura finita. Trascina e rilascia oppure scrivi la quota e premi Invio. Esc annulla la prova. Per controllare una profondità vista di fronte usa la sezione o ruota il mobile. Le dimensioni esterne comprendono ante, schiena e zoccolo. Aggiungi l’ingombro di maniglie e DOMINO sporgenti.</p>'+
  '<p><b>Componenti.</b> Anche nelle bozze da foto, seleziona un accessorio in 3D o scrivi “asta vano 1” nella ricerca. Con Interni vedi dietro le ante. Per togliere più pezzi dello stesso vano usa Seleziona altri interni. Prova rimozione mostra in rosso cosa togli. Confronta Prima e Dopo, poi scegli Rimuovi. Annulla ripristina anche staffe e lavorazioni.</p>'+
  '<p><b>Cosa cambia.</b> Per tutti i ripiani o per lo spessore di cassa, rilascia la freccia e apri il riepilogo. Con Alt+I confronti pezzi, fori, fogli e costi prima di confermare. Nelle composizioni la cifra riguarda i pannelli.</p>'+
  '<p><b>Interni.</b> In Ripiani e frontali scegli il vano. Premi il codice di un ripiano o di un cassetto per intervenire anche dietro le ante. Sul telefono apri Interni. Il segno di spunta applica la quota. La freccia curva ripristina il valore automatico. Seleziona un tratto tra due piani e premi + Separatore per dividerlo conservando le ante. Con A sinistra regoli lo spazio libero prima del separatore.</p>'+
  '<p><b>Appoggi.</b> Aumentando lo zoccolo alzi la cassa. Attiva Blocca altezza totale per cambiare la luce interna a ingombro costante. Nelle composizioni scegli Cassa oppure Ingombro totale. I moduli che poggiano su quello modificato ne seguono lo spostamento. Il tratteggio indica quali si muovono.</p>'+
  '<p><b>Zoccolo.</b> Regola il rientro della traversa posteriore Z2 dal retro della cassa, anche con il fronte a filo. Per lo zoccolo a H scegli una sola traversa centrale parallela al fronte. Fianchi a terra porta i fianchi fino al pavimento. Controlla la pianta e premi il codice del pezzo per aprire la tavola.</p>'+
  '<p><b>Frontali e posa.</b> Dal modello premi il pulsante con i cursori in Ripiani o la matita sul ripiano o sul frontale. Seleziona il vano e lo spazio anche dal disegno. Profili e posa sono comuni al vano. In Struttura scegli Posiziona maniglie e prese per personalizzare gruppi di frontali. La presa generale resta sugli altri frontali. Applica registra le modifiche insieme.</p>'+
  '<p><b>Ante e divisori.</b> Con due ante a filo e cerniere esterne, scegli Ante e divisore per arretrarlo e regolare la fuga. In un vano con due ante aggiungi il separatore da Interni del vano.</p>'+
  '<p><b>Maniglie e prese.</b> Apri Ripiani e frontali oppure Vani e frontali nel modello composto. In Presa fresata trascina il centro sul prospetto. In sezione sposta il bordo per la luce o il fondo per la profondità. Scegli un profilo a 45°, una gola o una presa passante. In Singolo o coppia il colore serve anche a scegliere un fondello a filo. Prova l’appiglio e lo spessore residuo su uno scarto.</p>'+
  '<p><b>Apertura a pressione.</b> Seleziona un’anta o cerca la marca o il codice. Scegli una o due ante. Regola il punto di pressione nel prospetto e controlla la luce in sezione. Premi il punto sul modello per aprire o richiudere. Verifica cerniere e dima prima della foratura.</p>'+
  '<p><b>Forature sospese.</b> Premi la segnalazione per vedere dove manca spazio. Prova la quota sulla sezione, confronta con Prima e applica. Nello Shop o nella scheda della ferramenta usa Cerca e scrivi “distanza dal bordo”. Il confronto nello Shop lascia invariato il progetto.</p>'+
  '<p><b>Shop → Editor ferramenta.</b> Inserisci prodotto, produttore, codice e prezzo. In Dima e ricalco scrivi le misure o apri un PDF o una scansione. Indica due punti di una quota nota, imposta l’origine e verifica la scala con una seconda quota. Ricalca i fori, la tazza o gli angoli dello scasso. Controlla le profondità dalla scheda. Con Salva nello Shop conservi le quote. In Progetto scegli il prodotto e regoli la posa. Le modifiche all’inventario lasciano intatti i progetti precedenti.</p>'+
  '<p><b>Forature.</b> Il riconoscimento ottico delle scansioni avviene in locale. Controlla le quote prima di trasferirle e prova la dima su scarto. In Compatibilità confronta il pezzo e il carico con i limiti del profilo. Per le maniglie usa la dima del prodotto scelto.</p>'+
  '<p><b>Ferramenta 3D.</b> Scegli <b>Shop → In uso → Vedi sul mobile</b>. Seleziona una posizione per avvicinarti, poi usa Apri o trascina il cursore. I riferimenti H aprono le tavole. Il righello li nasconde. Le forme sono indicative e le posizioni seguono le lavorazioni del progetto.</p>'+
  '<p><b>Pensili.</b> Con Zoccolo a 0 apri Attaccaglie e binari in Struttura o scegli Pensili in Frontali e posa. Seleziona Binario metallico. Importa la scheda PDF per i prefori sui fianchi, gli scassi della schiena S1 e i riferimenti sul binario. Controlla le quote, poi trasferiscile e premi Applica. Puoi salvare separatamente i due profili. Verifica le tavole F1, F2, S1 e Posa a parete. Portata e fissaggi a muro richiedono una verifica separata.</p>'+
  '<p><b>Materiali e Shop.</b> In Distinta premi il materiale di un pezzo. Scegli una finitura, una tinta MDF o un articolo dello Shop. Per il multistrato puoi indicare il numero di strati. Nello Shop filtra con In uso o Adatti. Fori e montaggio porta alle quote dichiarate. Verifica la proposta nell’editor prima di applicarla. Il menu con tre punti apre la lista acquisti e l’esportazione del catalogo locale.</p>'+
  '<p><b>5. Verifica prima del taglio.</b> Indica formato, spessore reale, rifilo e solco misurato. Il piano confronta più disposizioni rettilinee, senza garantire lo sfrido minimo. Stampa progetto include tutti i fogli. Le figure sono fuori scala.</p>'+
  '<p><b>Interferenze.</b> Controlla la sezione della mortasa e della cava. Confronta rientro, asse in costa, tassello, affondi e profondità locale nelle proposte disponibili. Per le scorrevoli verifica le quote della guida scelta. Il controllo verifica gli ingombri geometrici. Prima della produzione verifica la tenuta e prova il nodo su uno scarto.</p>'+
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
  if(tab==='board'){
    const selected=sheetDirect?.selection()
    $('print').innerHTML=tavole(p,m,ui,selected)
    return
  }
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
  flags[name]=!flags[name];modelView()
  // Tolti esploso o trasparenza torna il modo della fase: il pezzo scelto nel frattempo, se non gli appartiene, si lascia.
  if(!flags[name]&&(name==='explode'||name==='xray'))tidyAim()
  hint()
}
function projectContext(){
  return inKitchen()?kitchen.context():{file:p,view:p,model:m,layout,stock:stock(),
    units:[{q:p,model:m,id:'',index:0,x:0,y:0,top:p.h,end:p.w}],conflicts:[],combined:false,articles:installedMap(store.mounts(p,m))}
}

function openProjectPath(options={}){
  if($('dialog').open)$('dialog').close()
  toPath()
  percorso.go(options.step==='smart'?'scocca':'tipo',options.step,true)
}

// Il conflitto si guarda nel modello accanto al percorso, non in una finestra.
let spot
const spotView=()=>inKitchen()?kitchen.conflicts():scene&&(spot??=conflictView($('host'),{viewer:()=>scene,context:projectContext,resolve:i=>actions.solveConflict({dataset:{spot:i}})}))
// La vista già aperta, senza crearne una: per chiuderla da Esc o al cambio di fase.
const openSpot=()=>{const view=inKitchen()?kitchen.conflicts():spot;return view?.active?view:null}
let spotPhase=''
const actions={
  showConflict:b=>{
    if($('dialog').open)$('dialog').close()
    if(!spotView()?.open(b.dataset))notify('Apri il modello 3D per vedere il conflitto.')
  },
  // I conflitti di un giunto si correggono sulle sue quote. Cava e mortase di
  // un modulo hanno le modifiche verificate del passo Interferenze.
  solveConflict:b=>{
    const ctx=projectContext(),item=conflictItems(ctx)[+b.dataset.spot]
    if(!item)return
    if(item.q||!ctx.combined&&item.kind==='mortise')return actions.editJoints({dataset:{problem:item.ref,resolve:'1'}})
    spotView()?.close()
    if(ctx.combined)kitchen.select(item.unit)
    toPath();percorso.go('verifica','clearance',true)
  },
  pathStep:b=>{if($('dialog').open)$('dialog').close();toPath();percorso.go(b.dataset.fase,b.dataset.passo,true)},
  goSetting:b=>findSelect({place:b.dataset.place,field:b.dataset.setting}),
  find:()=>finder({modal,entries:findEntries,select:findSelect}),
  meeting:b=>meetingDialog({modal,close:()=>$('dialog').close()},p,+b.dataset.bay,next=>update(next)),
  insideMenu,insideAdd:b=>partition(b,true),insideRemove:b=>partition(b,false),insidePick:b=>{
    if(b.closest('dialog'))$('dialog').close()
    selectInside(b.dataset.id)
  },
  sizeWindow:b=>{
    $('dialog').classList.toggle('view-full')
    b.outerHTML=sizeButton($('dialog'))
    $('dialog').querySelector('[data-act=sizeWindow]').focus({preventScroll:true})
  },
  ...workTools({modal,notify,saveFile,close:()=>$('dialog').close(),articles:()=>store.articles(),
    context:projectContext,undo:()=>undo(false),
    commit:next=>{if(next.format==='incastro-cucina')kitchen.commit(next);else if(!update(readProject(next)))throw Error('Modifica non applicata. Controlla le quote.')}}),
  sliding:()=>slidingDialog({modal,close:()=>$('dialog').close()},p,q=>update(q)),
  detailsCSV:()=>saveRows('Sagome',profileRows(m)),
  handles:()=>handlesDialog({modal,close:()=>$('dialog').close()},p,q=>update(q),{
    profile:actions.grip,groups:()=>positionHandles(),local:()=>showDetails(false,true)
  }),
  selectHandles:()=>scene?.toggleHandles(),
  wheelLibrary:()=>showDetails(true),
  details:()=>showDetails(),
  opening:()=>showOpening(),
  grip:()=>gripDialog({modal,close:()=>$('dialog').close()},p,updated=>update(updated[0].q)),
  ...kitchen.actions,toKitchen:()=>{$('dialog').close();kitchen.resume()},
  file:menu,projectPath:openProjectPath,help,levels,widths,loads,hardware,
  groupFronts:()=>groupedHardware(p,bay,+$('shelfSpace').value,{modal,articles:()=>store.articles(),apply:next=>update(next)}),
  smartBack:()=>openProjectPath({step:'smart'}),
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
  hardwareCSV:()=>{if(boreCount(m)||m.notches.length)saveRows(m.notches.length?'ferramenta':'forature',hardwareRows(m))},
  mixedExample:()=>{
    if(update(mixedExample(p),true)){$('dialog').close();setSpace(0,1);showInspector('shelves')}
  },
  concealedExample:()=>{
    update(concealedExample(p),true);$('dialog').close();closeSide()
    if(scene)setOpening(72)
  },
  insetExample:()=>{
    update(insetExample(p),true);$('dialog').close();closeSide()
    if(scene)setOpening(0)
  },
  rearClearance:()=>{
    if(m.rearSuggestion)change('plinth.'+(p.plinth?.mode==='flush'?'flushRear':'rear'),m.rearSuggestion)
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
  save:()=>inKitchen()?kitchen.save():saveFile('.incastro.json',JSON.stringify(documentForSave(p),null,2),'application/json'),
  undo:()=>undo(false),redo:()=>undo(true),print,csv,
  lockSheets:()=>{if(m.connectors?.cuts.length){drawings.setScope('locks');sel=drawings.pick(m,sel).id;navigate('draw')}},
  toDraw:()=>navigate('draw'),
  drawing:b=>{
    sel=b.dataset.id||sel
    const idx=$('pocketPicker')?.value
    const focus=flags.single&&idx?panelFeatures(m,sel)[+idx]:null
    drawings.select(p,m,sel,b.dataset.joint??focus?.joint,b.dataset.hole||(focus?.kit||focus?.round||focus?.kind==='notch'?focus.id:''),!!b.dataset.grip,!!b.dataset.routes,b.dataset.detail);navigate('draw')
  },
  drawingPage:b=>{drawings.setPage(+b.dataset.index);work()},
  prevDrawing:()=>drawingAt(-1),nextDrawing:()=>drawingAt(1),
  strips:b=>{sel=b.dataset.id;drawings.toggleStrips();work()},
  gripStrips:b=>{sel=b.dataset.id;drawings.toggleStrips('grip',p,m,sel);work()},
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
  frontExample:()=>{
    if(update(frontExample(),true)){bay=1;setSpace(1,0);openProjectPath()}
  },
  sideboardExample:()=>{if(update(sideboardExample(),true))openProjectPath()},
  backComparison:()=>{kitchen.load(asDefault(backComparison()));closeSide();openProjectPath()},
  backJoints:()=>{
    const i=m.joints.findIndex(j=>j.edge==='S1'||j.face==='S1')
    if(i<0)navigate('joint')
    else showJoint(i)
  },
  dominoExample:()=>{update(dominoExample(p),true);$('dialog').close();navigate('joint')},
  ofExample:()=>{update({...fromTemplate(0,p),name:'Libreria OF 1400',backMode:'groove',bottomFit:'cover'},true);$('dialog').close();navigate('groove')},
  seeRear:()=>{Object.assign(flags,{explode:false,single:'',section:false,xray:false,focus:''});navigate('model');cam('rear')},
  mountPage:()=>{drawings.setScope('mount');navigate('draw')},
  seeGroove:()=>{sel='B1';flags.explode=true;flags.open=true;flags.aperture=0;flags.movePart='';navigate('model');cam('iso')},
  enable:()=>change('method','domino'),
  autoDomino:()=>change('domino.mode','auto'),
  resetCorrections:()=>{const q=structuredClone(p);delete q.corrections;update(q)},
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
  locksCSV:()=>saveRows('Connettori smontabili',[cutTitles,...connectorExport(m.connectors)]),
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
  flipDoor:()=>{
    const o=chose(sel)
    if(!canFlip(o))return
    try{
      if(o.slide){
        const next=structuredClone(p)
        next.sliding.way=-o.slide.direction
        next.sliding.active=next.sliding.count===1?0:1
        if(update(next))notify(m.recessIssues?.[0]||'Scorrimento verso '+(next.sliding.way===1?'destra':'sinistra'))
        return
      }
      const next=changeHand(p,o.bay,o.space??0,o.hand==='dx'?'sx':'dx')
      if(update(next))notify(m.hardwareIssues[0]||m.recessIssues?.[0]||'Cerniere a '+handText(chose(sel))+' · vista dal fronte')
    }catch(e){notify(e.message)}
  },
  sheetPart:b=>{sel=b.dataset.id;navigate('cut',true)},
  showPart,
  sheet:b=>{sheet=+b.dataset.index;cut=-1;sel='';work()},
  cutrow:b=>showPass(+b.dataset.index),jointrow:b=>showJoint(+b.dataset.index),
  prevCut:()=>showPass(cut-1),nextCut:()=>showPass(cut+1),endCut:()=>showPass(-1),
  settings:()=>tab==='kitchen'&&kitchen.focused()?percorso.route('sizes'):tab==='model'?showInspector('sizes'):showPanel('settings'),
  components:()=>showInspector('parts'),closeSide,
  modelSpot:b=>{
    if(!m.hardwareSpots?.length)return hardware({dataset:{}})
    leaveMount()
    sel=''
    Object.assign(flags,{single:'',explode:false,xray:false,section:false,aperture:0,open:false,movePart:''})
    navigate('model')
    direct?.problem(measureContext(),Number(b.dataset.spot)||0)
  },
  modelComponents:b=>{
    if(flags.install||flags.section||flags.single||flags.explode||flags.xray){
      leaveMount()
      Object.assign(flags,{single:'',explode:false,xray:false,section:false})
      modelView()
    }
    direct?.items.open(measureContext(),b?.dataset?.componentKey)
  },
  bay:b=>pickBay(+b.dataset.index),
  row:b=>pickRow(+b.dataset.index),
  dec:b=>increment(b,-1),inc:b=>increment(b,1)
}
function increment(b,step){
  const k=b.dataset.key
  const bays=p.rows?activeBand(p).count:p.bays.length,shelves=p.rows?p.rows.bands.length-1:p.bays[bay]?.n
  change(k,(k==='bays'?bays:k==='n'?shelves:p.count)+step)
}
function number(str){return str.trim().match(/^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/)?Number(str.trim().replace(',','.')):NaN}
// Il cambio di focus richiama lo stesso riferimento 3D del trascinamento.
const parameterPreview=parameterPanel($('side'),$('settings'))
let pendingFeedback,previewedBase=false
function baseFeedback(key,title,value,n){
  const page=$('work').querySelector('.page')
  if(!page)return
  const k=plinthKitchen?kitchen.baseUnit():null,source=k?.q||p
  if(source.family||source.details?.some(d=>d.id==='casters'))return
  const label=title+' · '+value
  let q=source,model=k?.model||m,feedback={key,text:label}
  if(n!==undefined){
    try{
      if(!Number.isFinite(n))throw Error('Scrivi una misura numerica.')
      const draft=k?kitchen.previewField(key,n):dimensionDraft(measureContext(),change(key,n,true))
      ;({q,model}=draft.unit)
      const others=draft.result?.units.filter(u=>u.y!==k.units[u.index].y&&u.index!==k.index)
      feedback.text='Anteprima · '+label+' · Totale '+fmt(q.h)+' mm'+(others?.length?' · Seguono '+others.map(u=>u.id).join(', '):'')
    }catch(e){feedback={key,error:true,text:e.message+' Disegno invariato.'}}
  }
  page.innerHTML=basePage(q,model,ui,k,feedback)
  previewedBase=true
}
function editBaseField(e){
  const panel=e.target.closest('[data-base-edit]')
  if(tab!=='plinth'||!panel)return
  if(e.type==='keydown'&&!['Enter',' '].includes(e.key))return
  e.preventDefault()
  const key=(plinthKitchen?'k.':'')+panel.dataset.baseEdit
  const input=$('settings').querySelector('[data-field="'+key+'"]')
  if(!input){
    findSelect({place:plinthKitchen?'structure':'build',field:key})
    return
  }
  if(smallScreen.matches)showPanel('settings')
  input.focus();input.select?.()
}
document.addEventListener('click',editBaseField)
document.addEventListener('keydown',editBaseField)
function showFeedback(el,live=false){
  if(el.closest('dialog')||!el.closest('#settings,#editMeasure'))return
  const field=el.dataset.measureKey||el.dataset.field
  if(!field||!['model','kitchen','plinth','cut','joint','groove','analysis','assist'].includes(tab))return
  const title=el.id==='valueMM'?$('editMeasure').querySelector('label').textContent:fieldTitle(el)
  const numeric=el.matches('input[inputmode=decimal]')
  const unit=el.closest('label')?.querySelector('small')?.textContent||'mm'
  const value=el.matches('select')?el.selectedOptions[0]?.textContent:el.type==='checkbox'?(el.checked?'Sì':'No'):el.value+(numeric?' '+unit:'')
  const n=live&&numeric?number(el.value):undefined
  if(['cut','joint','groove','analysis','assist'].includes(tab)){
    if(numeric)parameterPreview.show(el,{tab,p,m,layout,sheet,joint},field,title,value,n===undefined?null:()=>{
      if(!Number.isFinite(n))throw Error('Inserisci un valore numerico.')
      return change(field,n,true)
    })
    return
  }
  if(tab==='plinth')return baseFeedback(field.replace(/^k\./,''),title,value,n)
  if(tab==='kitchen'&&field.startsWith('k.'))return kitchen.fieldFeedback(field.slice(2),title,value,n)
  if(tab!=='model'||!direct||flags.install||flags.section||flags.single||flags.explode||flags.xray)return
  const context=measureContext()
  direct.focus(context,field,bay,title,value,n===undefined?null:()=>{
    if(!Number.isFinite(n))throw Error('Inserisci una misura in millimetri.')
    return dimensionDraft(context,change(field,n,true))
  })
}
document.addEventListener('focusin',e=>showFeedback(e.target))
document.addEventListener('focusout',e=>{
  if(!e.target.closest('#settings,#editMeasure'))return
  cancelAnimationFrame(pendingFeedback)
  if(!e.relatedTarget?.matches?.('#settings input[inputmode=decimal]'))parameterPreview.clear()
  if(previewedBase){
    previewedBase=false
    if(tab==='plinth'&&$('work').querySelector('.page'))$('work').querySelector('.page').innerHTML=baseView(basePage)
  }
  if(direct?.fieldActive())selectQuote()
  kitchen.endFeedback()
})
document.addEventListener('input',e=>{
  if(e.target.closest('#settings,#editMeasure')&&e.target.matches('input[inputmode=decimal]')){
    cancelAnimationFrame(pendingFeedback)
    pendingFeedback=requestAnimationFrame(()=>{if(e.target.isConnected&&document.activeElement===e.target)showFeedback(e.target,true)})
  }
  if(e.target.dataset.field==='k.front.sideH')kitchen.previewSide(number(e.target.value))
  if(e.target.id==='sliceControl')setSlice(round(+e.target.value))
  if(['hwSlide','mtRange'].includes(e.target.id))setOpening(+e.target.value)
})
document.addEventListener('change',e=>{
  const el=e.target,field=el.dataset.field
  if(el.id==='hwSlide'||el.id==='mtRange'){setOpening(+el.value);return}
  if(el.id==='hwDrawerMotion'){
    if(sel)highlight('')
    setOpening(100,true)
    return
  }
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
      $('hint').textContent=slot.kit?slot.id+' · '+slot.job+' · Ø '+fmt(slot.d)+(slot.round?'':' × '+fmt(slot.width))+' · '+(modelNote(slot)||(slot.through?'passante':'prof. '+fmt(slot.depth)+' mm')):slot.kind==='notch'?'Scasso passante · '+slot.group+' · '+dims(slot.w,slot.h,slot.depth)+' mm':slot.round?slot.label+' · '+slot.group+' · Ø '+fmt(slot.d)+' · Prof. '+fmt(slot.depth)+' mm':'G'+(slot.joint+1)+' · Ø '+fmt(slot.d)+' · Apertura '+fmt(slot.width)+' · Prof. '+fmt(slot.depth)+(slot.through?' · S1 passante':' · Battuta '+fmt(slot.stop)+' mm')
    }
    return
  }
  if(el.id==='tp-panel'){sel=el.value;drawings.setPage(0);work();$('tp-panel').focus();return}
  if(el.id==='tp-scope'){drawings.setScope(el.value);sel=drawings.pick(m,sel).id;work();$('tp-scope').focus();return}
  if(el.id==='dfChoose'){showJoint(+el.value);return}
  if(!field||el.closest('dialog'))return
  const raw=field.endsWith('supports.centers')||field.endsWith('hanging.railPoints')||field.endsWith('hanging.cleatPoints')
  const val=raw||el.type==='color'?el.value:el.type==='checkbox'?el.checked:el.tagName==='SELECT'&&!['doors','fixed','volume.faces'].includes(field)?el.value:number(el.value)
  if(Number.isNaN(val)){notify('Inserisci un numero valido.');fields();return}
  if(field==='baseModule'){kitchen.pick(Number(val));return}
  if((field==='backMode'||field==='k.backMode')&&val==='smart'){
    fields()
    openProjectPath({step:'smart'})
    return
  }
  if((field==='backMode'||field==='k.backMode')&&dominoMode(val)){
    const unit=field==='k.backMode'?kitchen.baseUnit():null
    fields()
    chooseBack(unit?unit.q:p,val,modal,next=>{
      if(!unit)return update(next)
      const file=structuredClone(kitchen.context().file)
      file.modules[unit.index].q=next
      kitchen.commit(file)
    })
    return
  }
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
    if(f.size>1000000){notify('Il progetto JSON supera il limite di 1 MB.');return}
    const data=documentForOpen(unwrap(JSON.parse(await f.text())))
    if(!isCurrent())return
    if(data?.format==='incastro-cucina'){
      if(Number.isInteger(data.version)&&data.version>3){
        notify('Questa composizione richiede una versione più recente di Incastro.');return
      }
      kitchen.load(data);closeSide();notify('Composizione aperta');return
    }
    if(Number.isInteger(data?.v)&&data.v>2){notify('Questo mobile richiede una versione più recente di Incastro.');return}
    const clean=readProject(data)
    // Se la convalida lo rifiuta resta in vista il suo motivo: il progetto non è stato aperto.
    if(!update(clean,true))return
    closeSide();notify('Progetto aperto')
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
    for(const b of q.rows?[q.rows]:q.bays)delete b.loads
    for(const el of $$('#loads input')){
      if(!el.value.trim())continue
      const id=el.dataset.load,kg=number(el.value)
      if(!Number.isFinite(kg)||kg<0||kg>1000||Math.abs(kg*10-Math.round(kg*10))>1e-6){
        $('levelError').textContent=id+' richiede da 0 a 1000 kg, passo 0,1.'
        el.focus();return
      }
      const [i,k]=id.slice(1).split('.').map(v=>Number(v)-1)
      const b=q.rows||q.bays[i]
      b.loads??=Array(q.rows?q.rows.bands.length-1:b.n).fill(null)
      b.loads[k]=kg
    }
    if(update(q))$('dialog').close()
    return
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
    if(d.tab==='model'&&kitchenSelected){
      if(tab==='kitchen'&&kitchen.focused())closeSide()
      else kitchen.showModel()
      return
    }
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
  if(localSearch(e))return
  if($('dialog').open||$('chooseMobile').open)return
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'&&!e.altKey&&!document.querySelector('dialog[open]')){
    e.preventDefault()
    if(!e.repeat)actions.find()
    return
  }
  if(e.key==='Escape'&&document.querySelector('.drop[aria-expanded=true],#moreViews[aria-expanded=true]')){closeMenus(true);return}
  if(e.key==='Escape'&&tab!=='model'&&e.target.matches('#settings input[inputmode=decimal]')){
    e.preventDefault()
    e.target.value=e.target.defaultValue
    e.target.blur()
    return
  }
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
  // Esc chiude la vista del conflitto anche con il fuoco fuori dalla sua barra.
  if(e.key==='Escape'&&openSpot()){openSpot().close();return}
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
renderIcons()
const {work,syncBench,alignMenu,syncNavigation,setActiveView,hideInspector,showInspector,toolFields,pickBay,setSpace,referenceHighlight,activeSpace}=
  spazio({$, $$,ui,state:()=>({p,m,bay,sel,scene}),setBay:i=>{bay=i},fields,components,closed,hardwareLinks,smallScreen,
    closeSide,showPanel,highlight,modelView,renderWork,change,update,notify,number,expand,route:name=>percorso?.route(name)})
// Anteprima nel 3D mentre si scrive. La cronologia cambia solo alla conferma.
function pathFeedback(el,draft){
  const combined=tab==='kitchen'&&kitchen.focused()
  if(combined&&!el)return kitchen.endFeedback()
  if(!combined&&(!direct||tab!=='model'||flags.install||flags.section||flags.single||flags.explode||flags.xray))return
  if(!el){if(direct.fieldActive())selectQuote();return}
  const key=el.dataset.decision.replace(/^(shell|module|common)\./,''),numeric=el.matches('input[inputmode=decimal]')
  const text=el.type==='checkbox'?(el.checked?'Sì':'No'):el.matches('select')?el.selectedOptions[0]?.textContent:
    (el.value||el.placeholder)+(numeric?' '+(el.parentElement.querySelector('small')?.textContent||''):'')
  const title=el.closest('label').querySelector('span').textContent
  const next=draft&&(()=>{
    const n=number(el.value)
    if(!Number.isFinite(n))throw Error('Inserisci una misura in millimetri.')
    return draft(n)
  })
  if(combined)return kitchen.pathFeedback(key,title,text,next)
  const context=measureContext()
  direct.focus(context,key,bay,title,text,next&&(()=>dimensionDraft(context,next())))
}
// Lo stesso percorso legge il mobile sul banco oppure la composizione aperta.
// Entrambi scrivono nella propria cronologia, con un solo passaggio per conferma.
percorso=percorsoUnico({openingControls,root:$('percorso'),deck:$('workspace'),articles:()=>store.articles(),
  state:()=>{
    const ctx=projectContext()
    if(!inKitchen())return {file:p,index:0,combined:false,ctx,m,bay}
    const spot=kitchen.spot()
    return {file:ctx.file,index:spot.index,combined:true,ctx,m:ctx.units[spot.index].model,bay:spot.bay,mode:spot.mode}
  },
  update:(file,index,order)=>inKitchen()?kitchen.apply(file,index,order):update(file),undo:()=>undo(false),
  restore:(file,index)=>inKitchen()?kitchen.apply(file,index,undefined,true):update(file),reviewRemoval,
  pickUnit:i=>kitchen.select(i),setMeasure:value=>kitchen.setMeasure(value),
  mark:list=>{if(inKitchen())kitchen.mark(list)},
  setBay:i=>inKitchen()?kitchen.select(kitchen.spot().index,i):pickBay(i),
  setSpace:j=>{const {index,bay}=kitchen.spot();kitchen.select(index,bay,j)},
  // Frontali su più spazi: lo spazio da riaprire da solo, i contorni degli spazi scelti, il riferimento delle misure di un modulo.
  pickSpot:(i,b,j)=>inKitchen()?kitchen.select(i,b,Math.max(0,j)):pickBay(b,j,true),
  spots:list=>{const k=inKitchen();kitchen.spots(k?list:[]);scene?.spots?.(k?[]:list)},modeOf:i=>inKitchen()?kitchen.modeOf(i):undefined,
  space:()=>inKitchen()?kitchen.spot().space:activeSpace(),
  wheels:()=>inKitchen()?kitchen.actions.kWheels():showDetails(true),feedback:pathFeedback,
  // Se a nasconderli è stato il secchiello («Interno del vano»), entrando in Interni li prende
  // in carico il percorso: così all'uscita dalla fase tornano visibili.
  canHide:()=>paintHid||(inKitchen()?!kitchen.fronts()&&kitchen.context().units.some(u=>hasFront(u.q)):
    hasFront(p)&&!flags.open&&!flags.install&&!flags.single&&!flags.section&&!flags.explode&&!flags.xray),
  hideFronts:(on,kind)=>{
    if(kind==='kitchen'){
      if(kitchen.fronts()===on)return
      kitchen.keepDraft(()=>{
        kitchen.setFronts(on)
        if(!painting&&inPath())paint()
      })
      return
    }
    if(flags.open===on)return
    flags.open=on;flags.aperture=0;flags.movePart=''
    if(tab==='model')keepDraft(modelView)
  },
  canPaint:()=>!!paintTool,
  phase:(id,joints=false,next)=>{
    // Il nodo isolato appartiene alla fase in cui lo si è aperto.
    if(id!==spotPhase){spotPhase=id;openSpot()?.close()}
    // Bollini dei giunti solo sul mobile singolo e solo a passo aperto.
    const pins=joints&&!inKitchen()&&!p.family
    if(!!flags.jointPins!==pins){flags.jointPins=pins;if(tab==='model'&&scene)keepDraft(modelView)}
    const tool=tab==='model'&&!p.family&&!p.builtin&&{interni:'bays',frontali:'shelves'}[id]
    if(tool)$('workspace').dataset.tool=tool
    else delete $('workspace').dataset.tool
    setAim(id?next:null)
    if(tab!=='model')return
    if(m)syncBench()
    scene?.refreshOutline()
  }})
pill=aimPill(mode=>percorso.force(mode),$('aim'))
bucket=secchiello({root:$('percorso'),context:projectContext,index:()=>inKitchen()?kitchen.spot().index:0,notify,fronts:paintFronts,
  // Sul telefono l'avviso a comparsa coprirebbe il modello appena colorato: la pennellata si legge nella bozza.
  tell:text=>{if(!smallScreen.matches)notify(text)},
  commit:next=>{
    if(!inKitchen())return update(next)
    try{kitchen.commit(next);return true}catch(e){notify(e.message);return false}
  },
  coats:map=>{scene?.coats(inKitchen()?null:map);kitchen.coats(inKitchen()?map:null)},
  refresh:()=>percorso.render(),
  // Dipingendo con il modo forzato dalla pillola, il pannello mostra lo strumento in uso.
  reveal:()=>{
    const id=inKitchen()?'colori':'colore'
    if(!$('percorso').querySelector('[data-step-id='+id+'] .puFields:not([hidden])'))percorso.go('scocca',id)
  }})
setPaintTool(bucket.paint)
dockPill($('aim'),$('cam'),$('options'),$('stage'))
const directApi={file:()=>p,resume:()=>selectQuote(),settled:()=>{if(staleAim)tidyAim()},
  profile:(unit,o)=>hardware({dataset:{bay:o.bay,space:o.space,focusField:o.field}},unit.q),
  confirmSpot:(q,index,o)=>{sel='';bay=o.bay;setSpace(o.bay,o.space);return update(q)},
  opening:opts=>showOpening(opts),
  remove:q=>{
  sel=''
  Object.assign(flags,{aperture:0,movePart:''})
  return update(q)
},commit:q=>update(q),dismiss:()=>highlight(''),notify,expand:()=>closeSide(),hidden:()=>!!flags.open,fronts:()=>toggleScene('open'),
  press:(_,value)=>setOpening(value,true),
  extended:id=>flags.aperture>0&&(!flags.movePart||flags.movePart===id||chose(id)?.drawer!=null&&chose(flags.movePart)?.drawer===chose(id)?.drawer),drawer:(_,value)=>setOpening(value)}
function initScene(){
  try{
    scene=scene3D($('host'),pickModel,()=>{setActiveView();hint()},movePart,{
      units:handleUnits,drop:v=>positionHandles(null,v),error:notify,
      command:()=>$('selectHandles'),suspend:()=>direct?.hide(),hint,
      edit:selection=>positionHandles({selection}),
      commit:updated=>update(updated[0].q)
    })
    direct?.dispose()
    direct=directEditor($('host'),scene,directApi)
    scene.aim(aim.mode,aim.keep)
    scene.paint(paintTool)
  }catch(error){
    console.warn('Vista 3D semplificata',error)
  }
}
initScene()
recalc()
if(typeof INCASTRO_SESSION!=='undefined'&&INCASTRO_SESSION&&document.documentElement.dataset.draft){
  kitchen.showModel()
  notify('Bozza da foto · Le modifiche restano in questo browser. Usa Salva per esportare il progetto.')
}else if(!lastProject)menu()
// Il Finder può consegnare un progetto prima che la vista sia pronta.
// Il percorso resta in AppKit. La validazione è identica ad Apri file.
window.incastroDesktop?.onProject?.(async text=>{
  if(document.querySelector('dialog[open]:not(#chooseMobile)')||$('app').hasAttribute('aria-busy'))
    return 'Completa l’operazione in corso e riprova ad aprire il progetto.'
  if($('chooseMobile').open)$('chooseMobile').close()
  await openDesign(new File([text],'Progetto.incastro.json',{type:'application/json'}))
  return ''
})
