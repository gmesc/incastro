import {frontDefaults} from './posa.js'
import {finishFronts} from './frontali-composizione.js'
import {systems} from './sospensioni.js'
import {validate,mats} from './mobile.js'
import {fmt,round} from './misure.js'
import {esc} from './shop-dati.js'
import {icon} from './icons.js'
import {readNum} from './quoteprofilo.js'
import {grid,note,extra,number,select,choice,cmd,kv,names,alertText,formatCount,refreshDecision} from './scelte-ui.js'
import {renderDecision,edgeEditor,loadEditor,fixedEditor,jointTitle} from './passi-mobile.js'
import {decide,canChooseConcept,drawerBays,hasFaces,useSliding} from './decisioni.js'
import {previewContext} from './strumenti.js'
import {convertLayout} from './scelta-mobile.js'
import {chooseHardware} from './scelta-ferramenta-ui.js'
import {setFastening,fasteningChoices} from './serraggio.js'
import {camSetting,setCam} from './eccentrici.js'
import {checkBackDraft,prepareGroups,groupDraft,assignCells,byLevel} from './schiene-progetto.js'
import {smartGroups,backCells,setSmart} from './schiene-smart.js'
import {backMap,backResult} from './schiene-ui.js'
import {backCaption} from './ingombri.js'
import {backPass} from './domino.js'
import {correctionOptions} from './scheda.js'
import {isHanging,setHanging} from './sospensioni.js'
import {openCase,isCradle} from './incasso.js'
import {gripChoice,gripOptions} from './scelta-maniglie.js'
import {mitreOptions} from './coste.js'
import {coverNames} from './composizione.js'
import {bayTitle} from './struttura.js'
import {insideList} from './interni-ui.js'
import {jointLink} from './avvisi-giunti.js'
import {spotLink} from './avvisi-modello.js'
import {projectUnit,replaceUnit} from './decisioni.js'
import {cutoutEditor,cutPlan,cutStatus,editCut,newCutSelection} from './fori-piano.js'
import {editFile,settle,sharedTargets,keepShell,arrangeModules,placeUnit,moduleList,moduleType,unitSizes,unitPosition,sharing,sharingValue,placeValue,typeName,unitTitle,
  measureMode,frontDetails,hoodWall,cleatFields,hangUnit,hasFrontDetails,isWallUnit,raised,lockedHeight} from './percorso-composizione.js'
import {review} from './riepilogo.js'
import {conflictItems,groupConflicts} from './conflitti-giunti.js'

const copy=structuredClone
const mm=v=>fmt(v)+' mm'
const wheels=q=>q.details?.find(d=>d.id==='casters')
const box=q=>!q.family&&!openCase(q.builtin)
const inner=q=>!q.family&&!q.builtin
const act=(key,label,symbol='',attr='')=>'<button type="button" class="decisionCmd" data-act="'+key+'" '+attr+'>'+(symbol?icon(symbol,16):'')+esc(label)+'</button>'
const row=(...list)=>'<div class="puActions">'+list.filter(Boolean).join('')+'</div>'

export const supportOf=q=>wheels(q)?'wheels':isHanging(q)?'hanging':!q.base?'ground':q.floorSides?'sides':'plinth'
const supportNames={plinth:'Zoccolo',sides:'Fianchi a terra',wheels:'Ruote',hanging:'Sospeso a parete',ground:'Nessuno'}
// Una sola scelta al posto di quattro interruttori sparsi: con zoccolo,
// fianchi estesi, ruote e sospensione si escludono a vicenda.
export function changeSupport(q,value,locked=false){
  const set=wheels(q)
  if(set){
    q.details=q.details.filter(d=>d!==set)
    if(!q.details.length)delete q.details
    decide(q,'base',0,locked)
  }
  if(isHanging(q)&&value!=='hanging')setHanging(q,'mode','none')
  if(value==='hanging'||value==='ground'){
    q.floorSides=false
    if(q.base)decide(q,'baseOn',false,locked)
    if(value==='hanging')setHanging(q,'mode','cleat')
  }else{
    if(!q.base)decide(q,'baseOn',true,locked)
    q.floorSides=value==='sides'
  }
}

// I passi con `whole` valgono per tutta la composizione, gli altri per il modulo scelto.
const step=(id,title,{when=()=>true,value=()=>'',html=s=>renderDecision({...s,step:id}),whole=false}={})=>({id,title,when,value,html,whole})
const many=(q,m,s)=>s.combined
const underBase=a=>a.q.base>=0&&!a.rise&&!a.q.family&&!isHanging(a.q)&&a.q.h<1350
const oneCase=q=>!q.family&&!q.builtin
const swaps={modelComponents:'kComponents',wheelLibrary:'kWheels',selectHandles:'kSelectHandles',handles:'kHandles',opening:'kOpening',details:'kDetails',
  hardware:'kHardware',meeting:'kMeeting',insidePick:'kInsidePick',insideAdd:'kInsideAdd',insideRemove:'kInsideRemove'}
const local=(html,s)=>s.combined?html.replace(/data-act="(\w+)"/g,(all,key)=>swaps[key]?'data-act="'+swaps[key]+'"':all):html
// Dal pezzo toccato sul modello alla sezione che lo governa.
export function phaseOfPart(o,q){
  if(!o||q.family||q.builtin)return null
  return {side:['scocca','material'],top:['scocca','case'],bottom:['scocca','case'],back:['scocca','smart'],base:['scocca','plinth'],
    divider:['interni',q.rows?'columns':'bays'],shelf:['interni',q.rows?'bands':'shelves'],partition:['interni','separatori'],
    door:['frontali',q.sliding?'sliding':'hardware']}[o.drawer?'door':o.role]||null
}
const materialName=q=>mats[q.mat][0]
const fitName=(v,out)=>v==='cover'?out+' i fianchi':'tra i fianchi'
const frontCount=(q,m)=>{
  const doors=m.parts.filter(o=>o.role==='door').length,n=m.drawers?.length||0
  return [doors&&formatCount(doors,'anta','ante'),n&&formatCount(n,'cassetto','cassetti')].filter(Boolean).join(' · ')||'Tutto aperto'
}
const interior=(q,m)=>q.rows?formatCount(q.rows.bands.length-1,'ripiano','ripiani')+' da fianco a fianco':
  formatCount(m.parts.filter(o=>o.role==='shelf').length,'ripiano','ripiani')

export const phases=[
  {id:'tipo',name:'Tipologia',symbol:'layers',steps:[
    step('moduli','Moduli della composizione',{whole:true,when:many,value:(q,m,s)=>formatCount(s.file.modules.length,'modulo','moduli')+' · '+[s.ctx.view.w,s.ctx.view.h,s.ctx.view.d].map(fmt).join(' × ')+' mm',
      html:s=>moduleList(s)+row(act('file','Scegli un’altra composizione','folder'))}),
    step('tipoModulo','Tipo del modulo',{when:many,value:(q,m,s)=>typeName(s.file.modules[s.index]),html:moduleType}),
    step('modello','Tipo di mobile',{when:(q,m,s)=>!s.combined,value:q=>q.name,html:({q})=>'<p class="decisionNote">Progetto <b>'+esc(q.name)+'</b>. Cambiando tipo parti da un altro modello. Quello attuale resta nella cronologia.</p>'+
      row(act('file','Cambia tipo di mobile','layers'))}),
    step('concept','Schema',{when:canChooseConcept,value:q=>q.rows?'Ripiani passanti':'Divisori passanti'}),
  ]},
  {id:'ingombro',name:'Ingombro',symbol:'ruler',steps:[
    step('sizes','Misure esterne',{value:q=>[q.w,q.h,q.d].map(fmt).join(' × ')+' mm',html:s=>s.combined?unitSizes(s):renderDecision({...s,step:'sizes'})}),
    step('posizione','Posizione nella composizione',{when:many,value:(q,m,s)=>placeValue(s.ctx.units[s.index]),html:unitPosition}),
    step('appoggio','Appoggio a terra',{when:(q,m,s)=>!q.family&&q.builtin?.kind!=='dishwasher'&&!isWallUnit(s.file,s.index)&&!raised(s.file,s.index),value:q=>supportNames[supportOf(q)]+(q.base?' · '+mm(q.base):''),
      html:({q,file,index,ctx})=>'<div class="puChoices">'+Object.entries(supportNames).filter(([k])=>!q.builtin||!['hanging','wheels'].includes(k)).map(([k,n])=>choice('support',k,n,'',supportOf(q)===k)).join('')+'</div>'+
        (wheels(q)?row(act('wheelLibrary','Modello e posizione delle ruote','edit')):
          q.base?grid(number('base','Altezza dell’appoggio',q.base)+(lockedHeight(file,ctx.units[index])?'':select('keepHeight','Mantieni fissa',!!q.keepHeight,[['true','Altezza totale'],['false','Altezza cassa']]))):'')+
        kv([['Altezza totale',mm(q.h)],['Altezza cassa',mm(round(q.h-q.base))]])+
        (!isHanging(q)&&!q.builtin?note('Con Sospeso la schiena passa in scanalatura. Una schiena divisa per vani torna intera.'):'')}),
    step('wall','Fissaggio a parete',{when:(q,m,s)=>oneCase(q)&&(isHanging(q)||isWallUnit(s.file,s.index)),html:()=>'<div id="flowFittings"></div>',value:q=>!isHanging(q)?'Da scegliere':q.hanging.mode==='rail'?'Binario e attaccaglie':'Listello in legno'}),
    step('cappa','Fissaggio a parete',{when:(q,m,s)=>s.combined&&!!q.builtin&&(isHanging(q)||!q.base&&!raised(s.file,s.index))&&q.builtin.kind!=='dishwasher'&&!isCradle(q.builtin),value:q=>isHanging(q)?names(q.hanging.mode,systems):'Nessuno',html:hoodWall}),
    step('listelli','Listelli e centri a muro',{when:q=>q.hanging?.mode==='cleat',value:q=>'Altezza '+mm(q.hanging.height),html:cleatFields}),
  ]},
  {id:'scocca',name:'Scocca',symbol:'box',steps:[
    step('material','Materiale e spessore',{value:q=>materialName(q)+' · '+mm(q.t)}),
    step('volume','Facce e apertura',{when:q=>q.family==='volume'}),
    step('table','Gambe e telaio',{when:q=>q.family==='table'}),
    step('tabletop','Piano e fissaggi',{when:q=>q.family==='table'}),
    step('builtin','Incasso',{when:q=>!!q.builtin,html:s=>renderDecision({...s,step:'builtin'})+(s.q.builtin.kind==='dishwasher'?grid(number('base','Sotto frontale',s.q.base),1):'')+(s.combined?row(act('kFitEditor','Adatta la cassa e verifica la dima','edit')):'')}),
    step('case','Cielo e fondo',{when:box,value:q=>'Cielo '+fitName(q.topFit,'sopra')+' · fondo '+fitName(q.floorSides?'between':q.bottomFit,'sotto')}),
    step('fondo','Fondo',{when:q=>isCradle(q.builtin),value:q=>fitName(q.floorSides?'between':q.bottomFit,'sotto'),
      html:({q})=>grid(select('bottomFit','Fondo',q.floorSides?'between':q.bottomFit,[['between','Tra i fianchi'],['cover','Sotto i fianchi']],q.floorSides),1)}),
    step('smart','Schiena',{when:box,value:q=>backCaption(q),html:s=>renderDecision({...s,step:'smart'})+(s.q.smartBack?'<div class="puMap">'+backMap(s.q,s.groupIndex)+'</div>'+(s.pending?'':backResult(s.q,s.m)):'')}),
    step('plinth','Telaio dello zoccolo',{when:q=>!q.family&&q.base>0&&!wheels(q)&&q.builtin?.kind!=='dishwasher',value:q=>(q.plinth?.rails===1?'1 fascia':'2 fasce')+' · altezza '+mm(q.base)}),
    step('cover','Coprizoccolo',{whole:true,when:(q,m,s)=>s.combined&&s.ctx.units.some(u=>u.q.base&&!u.y&&!u.wall&&!u.q.family&&u.q.builtin?.kind!=='dishwasher'),
      value:(q,m,s)=>coverNames[s.file.cover?.mode||'none'],
      html:s=>renderDecision({...s,step:'cover'})+row(act('kCovers','Colore della fascia e zoccolo uguale per tutte le basi','edit'))}),
    step('tops','Piano di lavoro',{whole:true,when:(q,m,s)=>s.combined,
      value:(q,m,s)=>(s.file.tops||[]).map((t,i)=>'PT'+(i+1)+' '+fmt(t.w)+' × '+fmt(t.d)+' · quota '+mm(round(t.y+t.t))).join(' · ')||'Nessuno',
      html:s=>renderDecision({...s,step:'tops'})+row(s.file.modules.some(a=>underBase(a))?act('kIsland','Isola, posti a sedere e misure finite','edit'):'',act('kAddTop','Aggiungi un piano libero','plus'))}),
    step('cutouts','Fori e scassi del piano',{whole:true,when:(q,m,s)=>s.combined&&!!s.file.tops?.length,
      value:(q,m,s)=>formatCount(s.file.tops.reduce((n,t)=>n+t.cuts.length,0),'apertura','aperture'),
      html:s=>cutoutEditor(s)+'<div class="puPlan">'+cutPlan(s.ctx,s.cut)+'</div>'+cutStatus(s.ctx,s.cut)+row(act('kWorktop','Posiziona trascinando sul disegno','move','data-top="'+s.cut.top+'"'))}),
    step('unione','Pannelli in comune',{whole:true,when:(q,m,s)=>s.combined&&s.file.modules.length>1,value:(q,m,s)=>sharingValue(s.file,s.ctx),html:sharing}),
  ]},
  {id:'interni',name:'Interni',symbol:'list',steps:[
    step('bays','Vani e divisori',{when:q=>inner(q)&&!q.rows,value:q=>formatCount(q.bays.length,'vano','vani')}),
    step('shelves','Ripiani',{when:q=>inner(q)&&!q.rows,value:interior,html:s=>renderDecision({...s,step:'shelves'})+fixedEditor(s.q)}),
    step('bands','Ripiani passanti',{when:q=>inner(q)&&!!q.rows,value:interior}),
    step('columns','Vani per fila',{when:q=>inner(q)&&!!q.rows,value:q=>q.rows.bands.map(b=>b.count).join(' / ')+' dal basso'}),
    step('separatori','Separatori dentro il vano',{when:inner,value:(q,m)=>String(m.parts.filter(o=>o.role==='partition').length||'Nessuno'),
      html:({q,m,bay})=>(q.bays.length>1?grid(select('pickBay','Vano',bay,q.bays.map((_,i)=>[i,bayTitle(q,i)]))):'')+insideList(q,m,bay)}),
    step('carichi','Portata dei ripiani',{when:q=>!q.family,value:q=>fmt(q.load.kg)+' kg per ripiano',html:({q,combined})=>loadEditor(q,combined)}),
  ]},
  {id:'frontali',name:'Frontali',symbol:'doors',steps:[
    step('faces','Vale per tutto il mobile',{when:inner,value:q=>(q.sliding?'Scorrevoli':'Ante e cassetti')+' · '+mm(q.frontT||q.t)}),
    step('sliding','Ante scorrevoli',{when:q=>inner(q)&&!!q.sliding}),
    step('hardware','Frontale per spazio',{when:q=>inner(q)&&!q.sliding,value:frontCount}),
    step('fronte','Colore e fughe del frontale',{when:(q,m,s)=>s.combined&&hasFrontDetails(q)&&hasFaces(q),value:(q,m,s)=>bayTitle(q,s.bay),html:frontDetails}),
    step('fronteIncasso','Posa e fuga dei frontali',{when:q=>!!q.builtin&&hasFaces(q),value:q=>'Fuga '+mm(q.gap),
      html:({q,bay})=>grid(number('gap','Fuga tra i frontali',q.gap),1)+(q.builtin.kind==='oven'||q.builtin.kind==='dishwasher'||q.builtin.kind==='fridge'&&q.builtin.link==='fixed'?'':
        row(act('hardware','Posa, cerniere e spessore delle ante','edit','data-bay="'+bay+'"')))}),
    step('drawers','Costruzione dei cassetti',{when:q=>inner(q)&&drawerBays(q).length>0,value:(q,m)=>formatCount(m.drawers.length,'cassetto','cassetti'),
      html:s=>renderDecision({...s,step:'drawers',bay:drawerBays(s.q).includes(s.bay)?s.bay:drawerBays(s.q)[0]})}),
    step('handles','Maniglie e prese',{when:q=>hasFaces(q)&&!isCradle(q.builtin),value:q=>names(gripChoice(q),gripOptions(q)),
      html:s=>renderDecision({...s,step:'handles'})+row(act('selectHandles','Sposta le maniglie','move'),act('handles','Personalizza su alcune ante','edit'))}),
    step('apertura','Apertura a pressione',{when:q=>!q.sliding&&q.bays.some(b=>b.doors),value:(q,m)=>m.openers?.length?formatCount(m.openers.length,'inserto','inserti'):'Nessuna',
      html:()=>'<p class="decisionNote">Per ante senza maniglia: scegli l’inserto e l’anta. Foro e riscontro seguono il codice.</p>'+row(act('opening','Scegli inserto e anta','doors'))}),
  ]},
  {id:'giunti',name:'Giunti e accessori',short:'Giunti',symbol:'joint',steps:[
    step('joints','Tasselli DOMINO e serraggio',{value:(q,m,s)=>q.family?(q.method==='none'?'Senza DOMINO':names(q.fastening||'manual',fasteningChoices(q))):jointTitle(s.file,s.combined?s.ctx.model:m),
      html:s=>renderDecision({...s,step:'joints'})+(!s.q.family&&s.combined&&s.file.modules.some(a=>a.q.method!=='domino')?row(act('kAllDomino','DOMINO su tutti i moduli','joint')):'')}),
    step('coste','Spigoli a 45°',{when:q=>mitreOptions(q).length>0,value:q=>q.mitres?.length?formatCount(q.mitres.length,'giunzione','giunzioni'):'Nessuna',html:({q})=>edgeEditor(q,true)}),
    step('accessori','Giunti a vista e accessori',{value:q=>String(q.details?.filter(d=>d.id!=='casters').length||'Nessuno'),
      html:()=>'<p class="decisionNote">Lavorazioni decorative, aste, piani estraibili e altri componenti applicati a un pezzo.</p>'+row(act('details','Aggiungi o modifica','edit'))}),
  ]},
  {id:'verifica',name:'Riepilogo',symbol:'check',steps:[
    step('controlli','Da risolvere',{value:(q,m,s)=>s.problems.length?String(s.problems.length):'Nessun avviso',whole:true,html:s=>problemList(s)}),
    step('clearance','Interferenze',{when:(q,m)=>!!(m.issues?.length||m.clashes?.length||q.corrections)}),
    step('riepilogo','Sintesi',{whole:true,html:({ctx})=>'<div class="puReview">'+review(ctx)+'</div>'}),
    step('produzione','Vai alla produzione',{whole:true,html:s=>'<p class="decisionNote">Le tavole e i tagli derivano da questo progetto. Formato dei fogli e sega si scelgono nel piano di taglio.</p>'+
      '<div class="puOutputs">'+(s.combined?[['data-act="kStructure"','Distinta e tagli','list'],['data-act="kDraw"','Tavole in HTML','ruler'],['data-tab="optimize"','Ottimizza i tagli','cut'],['data-act="kStock"','Formato e sega','settings']]:
        [['parts','Distinta','list'],['board','Tavole d’insieme','ruler'],['draw','Tavole dei pezzi','box'],['cut','Piano di taglio','cut'],['lab','Laboratorio','lab']].map(([k,...a])=>['data-tab="'+k+'"',...a]))
        .map(([k,n,i])=>'<button type="button" class="decisionCmd" '+k+'>'+icon(i,18)+n+'</button>').join('')+'</div>'}),
  ]},
]
const words={fronte:'tinta colore fuga ante',moduli:'aggiungi duplica elimina riordina modulo base pensile colonna',tipoModulo:'base pensile colonna forno lavello',posizione:'spostare alzare sovrapporre quota posa terra fila retro',cover:'fascia zoccolo comune',tops:'PT1 top isola penisola sbalzo',cutouts:'lavello piano cottura rubinetto passacavi',unione:'fondi struttura fianchi condivisi',sizes:'dimensioni ingombro esterne',appoggio:'zoccolo base ruote piedini sospeso pensile fianchi',case:'cielo fondo coperchio montaggio',smart:'schiena retro cava scanalatura',plinth:'zoccolo traverse rientro',
  bays:'divisorio colonne larghezza',shelves:'mensola quota',bands:'mensola quota fila',separatori:'separatore verticale interni',carichi:'peso flessione carico',faces:'ante cassetti fuga posa scorrevoli',
  hardware:'anta cassetti cerniere guide ferramenta frontali',handles:'maniglia pomolo presa fresata gola',apertura:'push tip-on',joints:'domino tasselli serraggio',coste:'coste 45 gradi',accessori:'passacavi asta code di rondine denti',material:'legno essenza vena colore'}
const homes=Object.fromEntries(phases.flatMap(p=>p.steps.map(s=>[s.id,p.id])))
const places={sizes:['ingombro','sizes'],material:['scocca','material'],build:['scocca','case'],bays:['interni','bays'],shelves:['interni','shelves'],inside:['interni','separatori'],parts:['verifica','riepilogo'],structure:['ingombro','sizes'],front:['frontali','hardware'],kPosition:['ingombro','posizione'],kWorktop:['scocca','tops'],kIsland:['scocca','tops'],kCovers:['scocca','cover']}

// Una voce per conflitto di giunti. Un modello incompleto non ferma il pannello.
function conflictsOf(ctx){
  try{return conflictItems(ctx)}catch{return []}
}
const spotActions=i=>act('showConflict','Mostra nel modello','search','data-spot="'+i+'"')+act('solveConflict','Risolvi','edit','data-spot="'+i+'"')
function problems({units,model,layout,conflicts=[],issues=[],combined},items=[]){
  const list=[]
  for(const u of units){
    const {q,model:m}=u,add=(phase,step,text,link='')=>text&&list.push({phase,step,text:(combined?u.id+' · ':'')+text,link,index:u.index})
    for(const t of m.smart?.issues||[])add('scocca','smart',t)
    for(const t of m.hardwareIssues||[])add('frontali','hardware',t,spotLink(m,combined?u.index:null,{compact:true})||'')
    for(const t of m.recessIssues||[])add('frontali','handles',t)
    for(const t of m.fitIssues||[])add(q.builtin?'scocca':'giunti',q.builtin?'builtin':'accessori',t)
    add('giunti','accessori',m.detailIssue)
    // I conflitti fra mortase hanno la loro riga, scritta senza sigle interne.
    const shown=new Set((m.dominoConflicts||[]).map(o=>o.text.split('Rivedi')[0]))
    for(const t of m.issues||[])if(!m.smart?.issues?.includes(t)&&!shown.has(t.split(/Rivedi|Prova/)[0]))add(m.clashes?.length?'verifica':'giunti',m.clashes?.length?'clearance':'joints',t)
  }
  const add=(phase,step,text,link='')=>text&&list.push({phase,step,text,link})
  if(combined){
    const known=new Set(list.map(o=>o.text))
    for(const t of conflicts)add(...(/^(CZ|PT|RL)/.test(t)?['scocca',t.startsWith('CZ')?'cover':'tops']:['ingombro','posizione']),t)
    for(const t of model.fitIssues||[])if(!known.has(t))add('scocca','cutouts',t)
    for(const t of new Set([...issues,...model.issues]))if(!known.has(t)&&!units.some(u=>u.model.issues.some(v=>t===u.id+' · '+v)))add('giunti','joints',t)
  }
  for(const g of groupConflicts(items)){
    const n=g.members.length,[phase,step]=g.q?['giunti','joints']:['verifica','clearance']
    list.push({phase,step,text:g.text+(n>1?' · '+n+(g.q?' giunti uguali':' punti uguali'):''),link:'',spot:g.index,...(g.unit===undefined?{}:{index:g.unit})})
  }
  // Scelte rimaste senza giunto e quantità manuali non hanno un punto da mostrare.
  const loose=model.connectors?.missing.filter(o=>!o.ref||o.orphan).length
  if(loose)add('giunti','joints',formatCount(loose,'fissaggio senza posizione','fissaggi senza posizione'),jointLink(model)||act('editJoints','Serraggio per singolo giunto','joint'))
  if(layout.unplaced.length)add('verifica','produzione',formatCount(layout.unplaced.length,'pezzo non entra','pezzi non entrano')+' nel foglio: '+layout.unplaced.join(', '))
  return list
}
function problemList({problems:list}){
  if(!list.length)return '<div class="decisionApplied">'+icon('check')+'Nessun avviso con le quote attuali.</div>'
  return '<ul class="puProblems">'+list.map(p=>'<li><span>'+esc(p.text)+'</span><span class="puActions">'+(p.spot===undefined?
    '<button type="button" class="decisionCmd" data-go="'+p.phase+'" data-step="'+p.step+'"'+(p.index===undefined?'':' data-unit="'+p.index+'"')+'>'+esc(phases.find(a=>a.id===p.phase).name)+'</button>'+p.link:
    spotActions(p.spot))+'</span></li>').join('')+'</ul>'
}
function valueOf(el){
  if(el.type==='checkbox')return el.checked
  const s=el.value
  switch(el.dataset.as){
    case 'boolean':return s==='true'
    case 'inherit':if(!s.trim())return 0
    case 'number':{
      if(!s.trim()&&el.dataset.decision.startsWith('shelfLoad.'))return null
      const n=readNum(s)
      if(!Number.isFinite(n))throw Error('Inserisci una misura numerica in “'+el.closest('label').querySelector('span').textContent+'”.')
      return n
    }
    default:return s
  }
}

const buttons=row
// Un pannello in comune chiede casse uguali: i frontali nuovi partono a filo.
function insetContext(ctx,index){
  if(!ctx.file.sharedPanels)return ctx
  const file=copy(ctx.file),{q}=file.modules[index]
  for(const b of q.bays){
    b.fronts={...frontDefaults(),...b.fronts}
    if(!b.drawers)b.fronts.drawer='inset'
    if(!b.doors)b.fronts.door='inset'
  }
  return {...ctx,file,units:ctx.units.map(u=>u.index===index?{...u,q}:u)}
}
export function percorsoUnico(api){
  const root=api.root,deck=api.deck
  let base,lastSource,kind,phase='tipo',row=0,groupIndex=0,addType='base',unit=0,cut=newCutSelection(),pending=null,error='',errorStep='',fix='',shown='',hiddenFronts=false,fittingKey='',fittingSource,own=false
  const open=new Map(phases.map(p=>[p.id,new Set()]))
  const bad=new Map(),layouts=new Map(),sliders=new Map(),visited=new Set()
  root.innerHTML='<nav class="puRail" aria-label="Fasi del progetto"><ol>'+phases.map((p,i)=>'<li><button type="button" data-phase="'+p.id+'">'+
    '<i aria-hidden="true">'+(i+1)+'</i><span>'+(p.short||p.name)+'</span><em hidden></em></button></li>').join('')+'</ol></nav>'+
    '<div class="puPanel"><header><h2 tabindex="-1"></h2>'+act('modelComponents','Elenco pezzi','list')+'<div class="puUnit" hidden></div><p role="status" aria-live="polite"></p></header>'+
    '<div class="puBody"></div><footer><button type="button" data-turn="-1">'+icon('back',17)+'<span></span></button><button type="button" class="primary" data-turn="1"><span></span>'+icon('next',17)+'</button></footer></div>'
  const body=root.querySelector('.puBody'),heading=root.querySelector('h2'),status=root.querySelector('header p'),picker=root.querySelector('.puUnit'),pieces=root.querySelector('header [data-act]')
  const current=()=>phases.find(p=>p.id===phase)
  // Il mobile singolo è un progetto con una sola unità. Le fasi lavorano
  // sempre su un'unità; la composizione aggiunge solo i passi comuni.
  function state(){
    const src=api.state(),{file:source,index,combined,ctx}=src
    // Annulla e apertura di un file prevalgono su una bozza incompleta.
    if(lastSource!==source||unit!==index){
      if(unit!==index){unit=index;row=groupIndex=0;fittingKey='';pending=null}
      // Annulla e comandi esterni possono cambiare ordine e contenuto dei moduli.
      if(lastSource!==source&&!own){layouts.clear();sliders.clear()}
      lastSource=source;error='';bad.clear();if(base!==source)pending=null
    }
    const file=pending||source,q=projectUnit(file,index),tops=file.tops||[],items=conflictsOf(ctx)
    if(!tops[cut.top])cut=newCutSelection()
    cut.slot=Math.max(0,Math.min(cut.slot,(tops[cut.top]?.cuts.length||1)-1))
    return {file,q,m:src.m,layout:ctx.layout,bay:Math.min(src.bay,q.bays.length-1),space:api.space(),row:Math.min(row,(q.rows?.bands.length||1)-1),groupIndex:Math.max(0,Math.min(groupIndex,smartGroups(q).length-1)),
      index,ctx,combined,cut,addType,mode:q.family?'outer':src.mode||measureMode(q),articles:api.articles,percorso:true,pending:!!pending,options:[],applied:fix,problems:problems(ctx,items),
      spots:items.flatMap((o,i)=>!o.q&&o.unit===index?[{text:o.text,spot:i,move:!combined&&o.kind==='mortise'}]:[])}
  }
  const stepsOf=(p,s)=>p.steps.filter(o=>o.when(s.q,s.m,s))
  const usable=s=>phases.filter(p=>stepsOf(p,s).length)
  function render(patch=true){
    if(root.hidden)return
    const s=state(),list=usable(s)
    if(!list.some(p=>p.id===phase))phase=list[0].id
    const p=current(),steps=stepsOf(p,s),pos=list.indexOf(p),opened=open.get(phase)
    if(!steps.some(o=>opened.has(o.id))&&!visited.has(phase))opened.add((steps.find(o=>s.problems.some(x=>x.step===o.id))||steps[phase==='tipo'&&steps.length>1&&!s.combined?1:0]).id)
    visited.add(phase)
    deck.dataset.fase=phase
    root.querySelectorAll('[data-phase]').forEach(b=>{
      const n=s.problems.filter(o=>o.phase===b.dataset.phase).length,mark=b.querySelector('em')
      b.parentElement.hidden=!list.some(o=>o.id===b.dataset.phase)
      if(b.dataset.phase===phase)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')
      b.toggleAttribute('data-seen',visited.has(b.dataset.phase))
      b.title=n?'Con avvisi':visited.has(b.dataset.phase)?'Vista':'Da vedere'
      mark.hidden=!n;mark.textContent=n;mark.setAttribute('aria-label',formatCount(n,'avviso','avvisi'))
    })
    heading.textContent=p.name
    pieces.dataset.act=s.combined?'kComponents':'modelComponents'
    picker.hidden=!s.combined
    const choice=s.combined?select('pickModule','Modulo',s.index,s.file.modules.map((_,i)=>[i,unitTitle(s.file,i)])):''
    if(picker.dataset.markup!==choice){picker.dataset.markup=choice;picker.innerHTML=choice}
    else if(choice)picker.querySelector('select').value=String(s.index)
    status.textContent=error
    status.className=error?'puError':''
    const same=patch&&shown===phase
    if(!same){
      body.innerHTML=''
      fittingKey=''
    }
    // Ogni sezione si aggiorna sul posto. Il cursore e la posizione non saltano.
    const keep=new Set(steps.map(o=>o.id))
    for(const el of [...body.children])if(!keep.has(el.dataset.stepId))el.remove()
    steps.forEach((o,i)=>{
      let el=body.querySelector(':scope>[data-step-id="'+o.id+'"]')
      if(!el){
        el=document.createElement('section')
        el.dataset.stepId=o.id
        el.innerHTML='<h3><button type="button" data-fold="'+o.id+'" aria-controls="pu-'+o.id+'"><span></span><em hidden>tutti i moduli</em><small></small>'+icon('down',16)+'</button></h3><div id="pu-'+o.id+'" class="puFields"></div>'
      }
      if(body.children[i]!==el)body.insertBefore(el,body.children[i]||null)
      const on=opened.has(o.id),btn=el.querySelector('button')
      btn.setAttribute('aria-expanded',String(on))
      btn.querySelector('span').textContent=o.title
      btn.querySelector('em').hidden=!s.combined||!o.whole||phase==='verifica'
      btn.querySelector('small').textContent=o.value(s.q,s.m,s)
      const fields=el.lastElementChild
      fields.hidden=!on
      if(!on){fields.replaceChildren();if(['hardware','wall'].includes(o.id))fittingKey='';return}
      if(o.id==='hardware'||o.id==='wall')return fitting(o,fields,s)
      const markup=(pending&&error&&errorStep===o.id?alertText(error):'')+local(o.html(o.id==='clearance'&&!pending?{...s,options:correctionOptions(s.q,s.m)}:s),s)
      refreshDecision(fields,markup,fields.childElementCount?{}:null,new Map(error?bad:[]))
      // Un valore rifiutato resta nel campo da correggere. Dopo una modifica
      // valida, ogni campo mostra il valore effettivo del progetto.
      if(!error)for(const input of fields.querySelectorAll('[data-decision]')){
        input.removeAttribute('aria-invalid')
        if(input.type==='checkbox')input.checked=input.defaultChecked
        else if(input.tagName==='SELECT')input.value=(input.querySelector('option[selected]')||input.options[0])?.value
        else input.value=input.defaultValue
      }
    })
    const prev=list[pos-1],next=list[pos+1],turn=root.querySelectorAll('[data-turn]')
    turn[0].disabled=!prev;turn[0].querySelector('span').textContent=prev?.name||'Inizio'
    turn[1].hidden=!next;turn[1].querySelector('span').textContent=next?.name||''
    if(!same)body.scrollTop=0
    shown=phase
  }
  // La scelta di ante e cassetti è una prova sul prospetto. Applica la porta
  // nel progetto con un unico passaggio nella cronologia.
  function fitting(o,fields,s){
    const {file,ctx}=api.state(),q=projectUnit(file,s.index),openings=o.id==='hardware'&&api.space()>=0?[api.space()]:undefined
    const key=o.id+JSON.stringify([q,s.index,s.bay,openings])
    if(fittingKey===key&&fittingSource===file&&fields.querySelector('form'))return
    fittingKey=key;fittingSource=file
    fields.innerHTML=renderDecision({...s,step:o.id})
    const block=fields.querySelector('#flowFittings')
    block.removeAttribute('id')
    chooseHardware(s.combined?insetContext(ctx,s.index):previewContext(file),s.index,s.bay,{articles:api.articles,openings,host:block,
      modal:(name,html)=>{
        block.innerHTML=html
        const form=block.querySelector('form')
        form.setAttribute('aria-label',name)
        form.querySelector('[data-act=close]')?.remove()
        form.querySelector('[type=submit]').textContent=o.id==='wall'?'Applica fissaggio':'Applica a '+(s.combined?ctx.units[s.index].id+', ':'')+bayTitle(q,s.bay).toLowerCase()
        form.addEventListener('click',e=>{if(e.target.closest('button'))e.stopPropagation()})
      },
      apply:next=>{
        const draft=copy(next),before=projectUnit(file,s.index)
        if(s.combined){
          const unit=draft.modules[s.index]
          if(o.id==='hardware')unit.q=finishFronts(before,unit.q)
          keepShell(unit.q,before,s.mode)
        }
        return api.update(s.combined?settle(draft,before,s.index,ctx):draft,s.index)
      }
    },o.id==='wall')
    if(s.combined&&o.id==='wall'&&isHanging(q))fields.insertAdjacentHTML('beforeend',buttons(act('kHardware','Quote e centri a muro','edit','data-bay="0" data-pensile="1"')))
    if(s.combined&&o.id==='hardware')fields.insertAdjacentHTML('beforeend',buttons(act('kHardware','Fughe, posa e quote del vano','edit','data-bay="'+s.bay+'" data-space="'+Math.max(0,api.space())+'"'),
      file.modules.some(a=>!a.q.sliding&&a.q.bays.some(b=>b.doors))?act('kClearDoors','Togli tutte le ante della composizione','close'):''))
  }
  function commit(file,id='',index=unit,order){
    const q=projectUnit(file,index)
    const missing=checkBackDraft(q)||(backPass(q)?.excess&&!q.backEnd?'Scegli come finire le estremità dei DOMINO sul retro.':'')
    if(missing){pending=file;base=api.state().file;error=missing;errorStep='smart';open.get('scocca').add('smart');if(phase!=='scocca')phase='scocca';render();return false}
    let done
    try{
      if(!file.modules)validate(file)
      own=true
      done=api.update(file,index,order)
    }catch(e){error=e.message;errorStep=id;render();return false}
    finally{own=false}
    pending=null;error=''
    if(done===false)error='Modifica non applicata.'
    render()
    return done!==false
  }
  const options=()=>{const {ctx,bay}=api.state();return {ctx,cut,articles:api.articles,bay,space:Math.max(0,api.space()),mode:modeOf()}}
  const modeOf=()=>state().mode
  const draftOf=(key,value)=>{
    const {file,index}=api.state()
    return editFile(copy(pending||file),index,key,value,options())
  }
  function control(key,value,id){
    fix=''
    switch(key){
      case 'pickBay':fittingKey='';return api.setBay(value)
      case 'pickSpace':return api.setSpace(value)
      case 'pickModule':return pickUnit(value)
      case 'measure':return api.setMeasure(value)
      case 'addType':addType=value;return
      case 'chooseTop':case 'chooseCut':case 'kindCut':draftOf(key,value);return render()
      case 'backMode':groupIndex=0
    }
    commit(draftOf(key,value),id)
  }
  function pickUnit(i){
    pending=null;error=''
    api.pickUnit(i)
  }
  function groups(key,v){
    const file=copy(pending||api.state().file),q=projectUnit(file,unit)
    let list=prepareGroups(q)
    if(key==='group'){groupIndex=+v;return render()}
    if(key==='addGroup'){list.push(groupDraft(q));groupIndex=list.length-1}
    else if(key==='removeGroup'){list.splice(groupIndex,1);groupIndex=Math.max(0,groupIndex-1)}
    else if(key==='cell')list=assignCells(q,groupIndex,[v])
    else if(key==='row')list=assignCells(q,groupIndex,byLevel(q,+v))
    else list=assignCells(q,groupIndex,backCells(q).map(c=>c.key),key==='allCells')
    delete q.corrections
    setSmart(q,list)
    commit(file,'smart')
  }
  function command(key,v){
    if(['cell','group','addGroup','removeGroup','row','allCells','noCells'].includes(key))return groups(key,v)
    const {file:source,m,index,ctx}=api.state(),file=copy(pending||source),q=projectUnit(file,index),before=copy(q)
    const apply=(id,next=q)=>commit(source.modules?settle(replaceUnit(file,index,next),before,index,ctx):next,id)
    switch(key){
      case 'pickModule':return pickUnit(+v)
      case 'addModule':case 'duplicateModule':case 'removeModule':case 'moveModule':{
        const next=arrangeModules(file,index,key,key==='addModule'?addType:v)
        layouts.clear();sliders.clear()
        return commit(file,'moduli',next.index,next.order)
      }
      case 'floorModule':case 'stackModule':return commit(placeUnit(file,index,key==='floorModule'?'floor':'stack',ctx),'posizione')
      case 'width':return commit(draftOf(modeOf()==='shell'?'shell.w':'w',+v),'sizes')
      case 'addCut':case 'removeCut':case 'centerCut':case 'baseCut':
        editCut({file,ctx,index,cut,articles:api.articles},key)
        return commit(file,'cutouts')
      case 'support':
        if(v==='wheels')return supportOf(q)==='wheels'?null:api.wheels()
        if(supportOf(q)===v)return
        for(const i of source.modules?sharedTargets(file,index,'base'):[0]){
          const unit=projectUnit(file,i)
          // Il pensile esce dal piano: la quota finita non lo riguarda più.
          const change=q=>changeSupport(q,v,v!=='hanging'&&lockedHeight(file,ctx.units[i]))
          if(source.modules)hangUnit(file,i,part=>change(part.q))
          else change(unit)
          keepShell(unit,projectUnit(source,i),source.modules&&modeOf())
        }
        return apply('appoggio')
      case 'concept':{
        const horizontal=v==='rows',other=layouts.get(index)
        if(horizontal===!!q.rows)return
        // Lo schema di prima torna identico solo se dopo il cambio nulla è stato toccato.
        const same=other&&other.now===JSON.stringify(q)
        const past=copy(q)
        if(apply('concept',same?copy(other.past):convertLayout(q,horizontal)))
          layouts.set(index,{past,now:JSON.stringify(projectUnit(api.state().file,index))})
        return
      }
      case 'mode':
        if(!sliders.has(index))sliders.set(index,{})
        useSliding(q,v==='sliding',sliders.get(index))
        keepShell(q,before,source.modules&&modeOf())
        return apply('faces')
      case 'clamping':return source.clamping===v&&!source.jointPattern?null:commit(draftOf('common.clamping',v),'joints')
      case 'pickRow':row=+v;return render()
      case 'equalHeights':decide(q,'uniformHeight.'+v,true);return apply('shelves')
      case 'equalWidths':decide(q,'uniformWidth.'+v,true);return apply('bays')
      case 'mixed':groupIndex=0;decide(q,'backMode','mixed');return apply('smart')
      case 'pass':q.backEnd=v;return apply('smart')
      case 'clearCorrections':delete q.corrections;fix='';return apply('clearance')
      case 'fix':{
        const option=correctionOptions(q,m).find(o=>o.key===v)
        if(!option)return
        const label=option.label
        if(apply('clearance',copy(option.q))){fix=label;render()}
        return
      }
      case 'revertFix':fix='';return api.undo()
      case 'cancelDraft':pending=null;error='';return render()
    }
  }
  const jointsOpen=()=>phase==='giunti'&&open.get('giunti').has('joints')
  function go(id,stepId,focus=false){
    if(!phases.some(p=>p.id===id))return
    if(pending&&id!=='scocca'){pending=null;error=''}
    if(!pending)error=''
    const changed=phase!==id
    phase=id
    if(stepId){open.get(id).add(stepId);visited.add(id)}
    const inside=id==='interni'&&!root.hidden
    if(inside!==hiddenFronts&&(inside?api.canHide():true)){hiddenFronts=inside;api.hideFronts(inside,kind)}
    render(!changed)
    api.phase(id,jointsOpen())
    if(stepId)body.querySelector('[data-step-id="'+stepId+'"]')?.scrollIntoView({block:'nearest'})
    if(focus)heading.focus({preventScroll:true})
  }
  function apply(el){
    const id=el.closest('[data-step-id]')?.dataset.stepId||''
    // Il valore da correggere resta nel campo, con il suo messaggio.
    bad.clear()
    if(el.type==='text')bad.set(el.dataset.decision,{value:el.value})
    try{control(el.dataset.decision,valueOf(el),id)}
    catch(e){error=e.message;errorStep=id;render()}
    if(!error)bad.clear()
  }
  root.addEventListener('change',e=>{
    if(!e.target.dataset.decision)return
    e.stopPropagation()
    apply(e.target)
  })
  root.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&e.target.matches('input[data-decision]')){e.preventDefault();e.stopPropagation();e.target.value=e.target.defaultValue;e.target.blur();if(error&&!pending){error='';bad.clear();render()}}
  })
  const watched=el=>el.dataset.decision&&!['pickModule','pickBay','pickSpace','pickRow','measure','addType','chooseTop','chooseCut','kindCut'].includes(el.dataset.decision)
  // Il campo attivo accende sul modello il pezzo che sta per cambiare.
  root.addEventListener('focusin',e=>{if(watched(e.target)&&!pending)api.feedback(e.target)})
  root.addEventListener('input',e=>{if(e.target.matches('input[data-decision][inputmode=decimal]')&&!pending)api.feedback(e.target,n=>draftOf(e.target.dataset.decision,n))})
  root.addEventListener('focusout',e=>{if(watched(e.target))api.feedback(null)})
  root.addEventListener('click',e=>{
    const b=e.target.closest('button,[data-do]')
    if(!b||b.disabled)return
    const d=b.dataset
    try{
      if(d.phase)return go(d.phase)
      if(d.go){if(d.unit!==undefined&&+d.unit!==unit)pickUnit(+d.unit);return go(d.go,d.step)}
      if(d.turn){const list=usable(state());return go(list[list.findIndex(p=>p.id===phase)+ +d.turn].id,undefined,true)}
      if(d.fold){
        const set=open.get(phase)
        if(set.has(d.fold))set.delete(d.fold);else set.add(d.fold)
        render()
        return api.phase(phase,jointsOpen())
      }
      if(d.do){e.preventDefault();command(d.do,d.value)}
    }catch(err){error=err.message;render()}
  })
  return {render,go,
    current:()=>phase,
    show(on,next=kind){
      const changed=on&&next!==kind
      if(root.hidden===!on&&!changed)return
      const release=()=>{if(hiddenFronts){hiddenFronts=false;api.hideFronts(false,kind)}}
      if(changed){
        release()
        const first=kind===undefined
        kind=next
        if(!first)this.start(false)
      }
      root.hidden=!on
      deck.toggleAttribute('data-percorso',on)
      if(on)go(phase)
      else{release();layouts.clear();sliders.clear();api.phase('')}
    },
    start(paint=true){
      if(!paint&&hiddenFronts){hiddenFronts=false;api.hideFronts(false,kind)}
      phase='tipo';pending=null;cut=newCutSelection();sliders.clear();error='';fix='';row=groupIndex=0;shown=''
      visited.clear();layouts.clear()
      for(const set of open.values())set.clear()
      if(paint&&!root.hidden)go('tipo')
    },
    // La ricerca legge gli stessi campi mostrati nelle fasi.
    entries(){
      const s=state(),rows=[]
      for(const p of usable(s))for(const o of stepsOf(p,s)){
        const place='percorso',hint=p.name+' › '+o.title
        rows.push({place,phase:p.id,step:o.id,title:o.title,hint:(s.combined&&!o.whole?s.ctx.units[s.index].id+' · ':'')+p.name+' · '+o.value(s.q,s.m,s),extra:words[o.id]||'',quick:true,icon:p.symbol})
        if(['hardware','wall','controlli','riepilogo'].includes(o.id))continue
        const draft=document.createElement('template')
        draft.innerHTML=o.html(s)
        for(const el of draft.content.querySelectorAll('[data-decision]:not(:disabled)')){
          const field=el.dataset.decision
          if(['pickBay','pickSpace','pickRow','addType','chooseTop','chooseCut','kindCut'].includes(field))continue
          const label=el.closest('label').querySelector('span').textContent
          const value=el.type==='checkbox'?(el.checked?'Sì':'No'):el.tagName==='SELECT'?el.querySelector('[selected]')?.textContent||'':(el.getAttribute('value')||el.placeholder)+' '+(el.parentElement.querySelector('small')?.textContent||'')
          const owner=/^(?:board|boardDepth|thickness)\.(.+)$/.exec(field)?.[1]
          rows.push({place,phase:p.id,step:o.id,field,title:(owner?owner+' · ':'')+label,hint:hint+' · '+value,extra:words[o.id]||'',icon:p.symbol})
        }
      }
      return rows
    },
    // I rinvii da altre pagine e dalla ricerca arrivano al campo, non a una copia.
    reveal(field){
      const s=state()
      const key={hasBase:'appoggio',floorSides:'appoggio',keepHeight:'keepHeight',fastening:'common.fastening',n:'shelves.'+s.bay}[field]||field
      if(homes[key]&&phases.find(p=>p.id===homes[key]).steps.find(o=>o.id===key).when(s.q,s.m,s)){go(homes[key],key);return true}
      for(const p of usable(s))for(const o of stepsOf(p,s)){
        if(['hardware','wall','riepilogo'].includes(o.id)||!o.html(s).includes('data-decision="'+key+'"'))continue
        go(p.id,o.id)
        const input=[...body.querySelectorAll('[data-decision]')].find(el=>el.dataset.decision===key)
        for(let d=input?.closest('details');d;d=d.parentElement.closest('details'))d.open=true
        input?.focus();input?.select?.()
        return true
      }
      return false
    },
    route(name){
      if(root.hidden)return false
      if(kind&&['shelves','bays'].includes(name)&&!oneCase(state().q))return false
      const [id,stepId]=places[name]||[]
      if(!id)return false
      if(name==='shelves'&&phase==='frontali'){fittingKey='';go('frontali','hardware')}
      else go(id,name==='shelves'&&state().q.rows?'bands':name==='bays'&&state().q.rows?'columns':stepId)
      return true
    }
  }
}
