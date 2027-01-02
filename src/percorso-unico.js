import {meetingButton} from './battuta-ui.js'
import {frontDefaults} from './posa.js'
import {finishFronts,editableFronts} from './frontali-composizione.js'
import {systems} from './sospensioni.js'
import {validate,mats} from './mobile.js'
import {fmt,round} from './misure.js'
import {esc} from './shop-dati.js'
import {icon} from './icons.js'
import {readNum} from './quoteprofilo.js'
import {grid,note,extra,number,select,choice,cmd,kv,names,formatCount,refreshDecision} from './scelte-ui.js'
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
import {backPass,thinStock} from './domino.js'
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
import {editFile,settle,sharedTargets,keepShell,arrangeModules,placeUnit,moduleList,moduleType,unitSizes,unitPosition,placeValue,typeName,unitTitle,
  measureMode,frontDetails,hoodWall,cleatFields,hangUnit,hasFrontDetails,isWallUnit,raised,lockedHeight} from './percorso-composizione.js'
import {review} from './riepilogo.js'
import {designReview} from './percorso-progetto.js'
import {sharing,sharingValue} from './unione-ui.js'
import {supportOf,supportNames,changeSupport,freeBackGroove,dropLostChoices,rearNote,coverBases,rowSupportIssue,groupNotes} from './appoggio-terra.js'
import {plinthDefaults,plinthDimensions,railCount} from './rinforzi.js'
import {moduleCode} from './cucina.js'
export {supportOf,changeSupport}
import {conflictItems,groupConflicts} from './conflitti-giunti.js'
import {colourStep,colourValue} from './secchiello.js'
import {assemblyControl} from './montaggio-ui.js'
import {rearRow,rearSection,rearLoss,centeredInset,rearTag,rearBays,rearShelves,rearBaysValue,rearShelvesValue,rearCommand,settleRearFile,rearWords} from './retro-ui.js'
import {frontiMultipli} from './frontali-multipli-ui.js'
import {spread} from './interni-multipli.js'
import {shelfSpread,boxSpread,boxBay,partSpread} from './interni-multipli-ui.js'

const copy=structuredClone
const mm=v=>fmt(v)+' mm'
const wheels=q=>q.details?.find(d=>d.id==='casters')
const box=q=>!q.family&&!openCase(q.builtin)
const inner=q=>!q.family&&!q.builtin
const act=(key,label,symbol='',attr='')=>'<button type="button" class="decisionCmd" data-act="'+key+'" '+attr+'>'+(symbol?icon(symbol,16):'')+esc(label)+'</button>'
const row=(...list)=>'<div class="puActions">'+list.filter(Boolean).join('')+'</div>'

const plinthStep=q=>!q.family&&q.base>0&&!wheels(q)&&q.builtin?.kind!=='dishwasher'
const coverStep=(q,m,s)=>s.combined&&s.ctx.units.some(u=>u.q.base&&!u.y&&!u.wall&&!u.q.family&&u.q.builtin?.kind!=='dishwasher')
const jump=(name,value,phase,step)=>'<li><span><b>'+esc(name)+'</b> '+esc(value)+'</span><button type="button" class="decisionCmd" data-go="'+phase+'" data-step="'+step+'" aria-label="'+esc(name)+': apri in Scocca">'+icon('next',16)+'Scocca</button></li>'
// Ciò che il cambio di appoggio ha adeguato da solo, con l'alternativa a portata di mano.
const adjusted=a=>a?'<div class="puAdjusted" role="status">'+icon('check')+'<ul>'+a.notes.map(t=>'<li>'+esc(t)+'.</li>').join('')+'</ul></div>'+
  (a.rear?.length?row('<button type="button" class="decisionCmd" data-do="railsUnderBottom">'+icon('joint',16)+'Fissa le traverse sotto il fondo</button>'):''):''
// Una sola scelta al posto di quattro interruttori sparsi: zoccolo, fianchi a
// terra, ruote e sospensione si escludono a vicenda. Sotto, ciò che ne dipende.
function supportStep({q,m,file,index,ctx,combined,adjust}){
  const kind=supportOf(q),z=q.plinth||plinthDefaults(),d=plinthDimensions(q),s={q,m,file,index,ctx,combined}
  const linked=combined&&file.cover&&file.cover.mode!=='none'&&['plinth','sides'].includes(kind)?coverBases(file):[]
  const rails=kind==='sides'?['Traverse',z.rails===1?'1 centrale':z.rails+' · frontale '+(d.front?'arretrata '+mm(d.front):'a filo dei fianchi')]:
    ['Zoccolo',railCount(q)+(z.rails===1?'':' · '+(z.mode==='flush'?'a filo della cassa':'rientro frontale '+mm(d.front)))]
  const length=m.parts.find(o=>o.id==='Z1')?.size[0]??round(q.w-2*q.t)
  return '<div class="puChoices">'+Object.entries(supportNames).filter(([k])=>!q.builtin||!['hanging','wheels'].includes(k)).map(([k,n])=>choice('support',k,n,'',kind===k)).join('')+'</div>'+
    adjusted(adjust?.step==='appoggio'&&adjust)+
    (wheels(q)?row(act('wheelLibrary','Modello e posizione delle ruote','edit')):
      q.base?grid(number('base',kind==='plinth'?'Altezza zoccolo':'Altezza dell’appoggio',q.base)+(lockedHeight(file,ctx.units[index])?'':select('keepHeight','Mantieni fissa',!!q.keepHeight,[['true','Altezza totale'],['false','Altezza cassa']]))):'')+
    kv([['Altezza totale',mm(q.h)],['Altezza cassa',mm(round(q.h-q.base))]])+
    (kind==='sides'?note('I fianchi sono più alti di '+mm(q.base)+' e arrivano a terra. Il fondo sta tra i fianchi, a '+mm(q.base)+' da terra. Traverse lunghe '+mm(length)+'.'):'')+
    (linked.length>1?note('Il coprizoccolo collega le basi: Zoccolo e Fianchi a terra valgono per '+linked.map(moduleCode).join(', ')+'.'):'')+
    (file.cover?.wide&&linked.length?note('Con i fianchi a terra il coprizoccolo è solo frontale. Tornando allo zoccolo torna «'+coverNames[file.cover.wide]+'».'):'')+
    (plinthStep(q)&&['plinth','sides'].includes(kind)?'<ul class="puLinks">'+jump(...rails,'scocca','plinth')+(coverStep(q,m,s)?jump('Coprizoccolo',coverNames[file.cover?.mode||'none'],'scocca','cover'):'')+'</ul>':'')+
    (kind==='hanging'&&!q.builtin?note('Con Sospeso la schiena è in scanalatura. Una schiena divisa per vani torna intera.'):'')
}

// I passi con `whole` valgono per tutta la composizione, gli altri per il modulo scelto.
// Il titolo può seguire il progetto: lo stesso passo cambia nome con i fianchi a terra.
// `aim` è il modo di puntamento sul modello quando la sezione è in uso; `keep` ciò che resta vivo in più.
const step=(id,title,{when=()=>true,value=()=>'',html=s=>renderDecision({...s,step:id}),whole=false,aim,keep=''}={})=>({id,title:typeof title==='function'?title:()=>title,when,value,html,whole,...(aim?{aim,keep}:{})})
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
    rearDivider:['interni','retroVani'],rearShelf:['interni','retroRipiani'],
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
  {id:'tipo',name:'Tipologia',symbol:'layers',aim:s=>s.combined?'vista':'misure',steps:[
    step('moduli','Moduli della composizione',{whole:true,when:many,value:(q,m,s)=>formatCount(s.file.modules.length,'modulo','moduli')+' · '+[s.ctx.view.w,s.ctx.view.h,s.ctx.view.d].map(fmt).join(' × ')+' mm',
      html:s=>moduleList(s)+row(act('file','Scegli un’altra composizione','folder'))}),
    step('unione','Unire i moduli',{whole:true,when:(q,m,s)=>s.combined&&s.file.modules.length>1,value:(q,m,s)=>sharingValue(s.file,s.ctx),html:sharing}),
    step('tipoModulo','Tipo del modulo',{when:many,value:(q,m,s)=>typeName(s.file.modules[s.index]),html:moduleType}),
    step('modello','Tipo di mobile',{when:(q,m,s)=>!s.combined,value:q=>q.name,html:({q})=>'<p class="decisionNote">Progetto <b>'+esc(q.name)+'</b>. Cambiando tipo parti da un altro modello. Quello attuale resta nella cronologia.</p>'+
      row(act('file','Cambia tipo di mobile','layers'))}),
    step('concept','Schema',{when:canChooseConcept,value:q=>q.rows?'Ripiani passanti':'Divisori passanti'}),
  ]},
  {id:'ingombro',name:'Ingombro',symbol:'ruler',aim:'misure',steps:[
    step('sizes','Misure esterne',{value:q=>[q.w,q.h,q.d].map(fmt).join(' × ')+' mm',html:s=>s.combined?unitSizes(s):renderDecision({...s,step:'sizes'})}),
    step('posizione','Posizione nella composizione',{when:many,value:(q,m,s)=>placeValue(s.ctx.units[s.index]),html:unitPosition}),
    step('appoggio','Appoggio a terra',{when:(q,m,s)=>!q.family&&q.builtin?.kind!=='dishwasher'&&!isWallUnit(s.file,s.index)&&!raised(s.file,s.index),value:q=>supportNames[supportOf(q)]+(q.base?' · '+mm(q.base):''),
      html:supportStep}),
    step('wall','Fissaggio a parete',{when:(q,m,s)=>oneCase(q)&&(isHanging(q)||isWallUnit(s.file,s.index)),html:()=>'<div id="flowFittings"></div>',value:q=>!isHanging(q)?'Da scegliere':q.hanging.mode==='rail'?'Binario e attaccaglie':'Listello in legno'}),
    step('cappa','Fissaggio a parete',{when:(q,m,s)=>s.combined&&!!q.builtin&&(isHanging(q)||!q.base&&!raised(s.file,s.index))&&q.builtin.kind!=='dishwasher'&&!isCradle(q.builtin),value:q=>isHanging(q)?names(q.hanging.mode,systems):'Nessuno',html:hoodWall}),
    step('listelli','Listelli e centri a muro',{when:q=>q.hanging?.mode==='cleat',value:q=>'Altezza '+mm(q.hanging.height),html:cleatFields}),
  ]},
  {id:'scocca',name:'Scocca',symbol:'box',aim:'misure',steps:[
    step('material','Materiale e spessore',{value:q=>materialName(q)+' · '+mm(q.t)}),
    step('colore','Colore e finitura',{aim:'colore',when:(q,m,s)=>!s.combined,value:colourValue,html:colourStep}),
    step('volume','Facce e apertura',{when:q=>q.family==='volume'}),
    step('table','Gambe e telaio',{when:q=>q.family==='table'}),
    step('tabletop','Piano e fissaggi',{when:q=>q.family==='table'}),
    step('builtin','Incasso',{when:q=>!!q.builtin,html:s=>renderDecision({...s,step:'builtin'})+(s.q.builtin.kind==='dishwasher'?grid(number('base','Sotto frontale',s.q.base),1):'')+(s.combined?row(act('kFitEditor','Adatta la cassa e verifica la dima','edit')):'')}),
    step('case','Cielo e fondo',{when:box,value:q=>'Cielo '+fitName(q.topFit,'sopra')+' · fondo '+fitName(q.floorSides?'between':q.bottomFit,'sotto')}),
    step('fondo','Fondo',{when:q=>isCradle(q.builtin),value:q=>fitName(q.floorSides?'between':q.bottomFit,'sotto'),
      html:({q})=>grid(select('bottomFit','Fondo',q.floorSides?'between':q.bottomFit,[['between','Tra i fianchi'],['cover','Sotto i fianchi']],q.floorSides),1)}),
    step('smart','Schiena',{when:box,value:q=>backCaption(q)+rearTag(q),html:s=>renderDecision({...s,step:'smart'})+(s.q.smartBack?'<div class="puMap">'+backMap(s.q,s.groupIndex)+'</div>'+(s.pending?'':backResult(s.q,s.m)):'')+rearRow(s.q,s.m,isWallUnit(s.file,s.index))+rearSection(s.q,s.combined)}),
    step('plinth',q=>q.floorSides?'Traverse tra i fianchi':'Telaio dello zoccolo',{when:plinthStep,value:q=>railCount(q)+' · '+(q.floorSides?'':'altezza ')+mm(q.base)}),
    step('cover','Coprizoccolo',{whole:true,when:coverStep,
      value:(q,m,s)=>coverNames[s.file.cover?.mode||'none'],
      html:s=>adjusted(s.adjust?.step==='cover'&&s.adjust)+renderDecision({...s,step:'cover'})+row(act('kCovers','Colore della fascia e zoccolo uguale per tutte le basi','edit'))}),
    step('tops','Piano di lavoro',{whole:true,when:(q,m,s)=>s.combined,
      value:(q,m,s)=>(s.file.tops||[]).map((t,i)=>'PT'+(i+1)+' '+fmt(t.w)+' × '+fmt(t.d)+' · quota '+mm(round(t.y+t.t))).join(' · ')||'Nessuno',
      html:s=>renderDecision({...s,step:'tops'})+row(s.file.modules.some(a=>underBase(a))?act('kIsland','Isola, posti a sedere e misure finite','edit'):'',act('kAddTop','Aggiungi un piano libero','plus'))}),
    step('cutouts','Fori e scassi del piano',{whole:true,when:(q,m,s)=>s.combined&&!!s.file.tops?.length,
      value:(q,m,s)=>formatCount(s.file.tops.reduce((n,t)=>n+t.cuts.length,0),'apertura','aperture'),
      html:s=>cutoutEditor(s)+'<div class="puPlan">'+cutPlan(s.ctx,s.cut)+'</div>'+cutStatus(s.ctx,s.cut)+row(act('kWorktop','Posiziona trascinando sul disegno','move','data-top="'+s.cut.top+'"'))}),
    step('colori','Colore e finitura',{aim:'colore',whole:true,when:many,value:colourValue,html:colourStep}),
  ]},
  {id:'interni',name:'Interni',symbol:'list',aim:'vani',keep:'interni',steps:[
    step('bays','Vani e divisori',{when:q=>inner(q)&&!q.rows,value:q=>formatCount(q.bays.length,'vano','vani')}),
    step('shelves','Ripiani',{when:q=>inner(q)&&!q.rows,value:interior,html:s=>fixedEditor(s.q)+renderDecision({...s,step:'shelves'})+shelfSpread(s)+adjusted(s.adjust?.step==='shelves'&&s.adjust)}),
    step('bands','Ripiani passanti',{when:q=>inner(q)&&!!q.rows,value:interior}),
    step('columns','Vani per fila',{when:q=>inner(q)&&!!q.rows,value:q=>q.rows.bands.map(b=>b.count).join(' / ')+' dal basso'}),
    step('separatori','Separatori dentro il vano',{when:inner,value:(q,m)=>(n=>n?formatCount(n,'separatore','separatori'):'Nessun separatore')(m.parts.filter(o=>o.role==='partition').length),
      html:({q,m,bay,adjust,combined})=>(q.bays.length>1?grid(select('pickBay','Vano',bay,q.bays.map((_,i)=>[i,bayTitle(q,i)]))):'')+insideList(q,m,bay)+partSpread({q,bay,combined})+adjusted(adjust?.step==='separatori'&&adjust)}),
    step('retroVani','Vani sul retro',{when:q=>inner(q)&&!!q.rearSide,value:rearBaysValue,html:({q,m,combined})=>rearBays(q,m,combined)}),
    step('retroRipiani','Ripiani sul retro',{when:q=>inner(q)&&!!q.rearSide,value:rearShelvesValue,html:({q,m,combined})=>rearShelves(q,m,combined)}),
    step('carichi','Portata dei ripiani',{when:q=>!q.family,value:q=>fmt(q.load.kg)+' kg per ripiano',html:({q,combined})=>loadEditor(q,combined)}),
  ]},
  {id:'frontali',name:'Frontali',symbol:'doors',aim:'vani',steps:[
    step('faces','Tipo, spessore e fuga dei frontali',{when:inner,value:q=>(q.sliding?'Scorrevoli':'Ante e cassetti')+' · '+mm(q.frontT||q.t)}),
    step('sliding','Ante scorrevoli',{when:q=>inner(q)&&!!q.sliding}),
    step('hardware','Frontale per spazio',{when:q=>inner(q)&&!q.sliding,value:frontCount}),
    step('fronte','Colore e fughe del frontale',{when:(q,m,s)=>s.combined&&hasFrontDetails(q)&&hasFaces(q),value:(q,m,s)=>bayTitle(q,s.bay),html:frontDetails}),
    step('fronteIncasso','Posa e fuga dei frontali',{when:q=>!!q.builtin&&hasFaces(q),value:q=>'Fuga '+mm(q.gap),
      html:({q,bay})=>grid(number('gap','Fuga tra i frontali',q.gap),1)+(q.builtin.kind==='oven'||q.builtin.kind==='dishwasher'||q.builtin.kind==='fridge'&&q.builtin.link==='fixed'?'':
        row(act('hardware','Posa, cerniere e spessore delle ante','edit','data-bay="'+bay+'"')))}),
    step('drawers','Costruzione dei cassetti',{when:q=>inner(q)&&drawerBays(q).length>0,value:(q,m)=>formatCount(m.drawers.length,'cassetto','cassetti'),
      html:s=>renderDecision({...s,step:'drawers',bay:drawerBays(s.q).includes(s.bay)?s.bay:drawerBays(s.q)[0]})+boxSpread(s)+adjusted(s.adjust?.step==='drawers'&&s.adjust)}),
    step('handles','Maniglie e prese',{aim:'vani',keep:'maniglie',when:q=>hasFaces(q)&&!isCradle(q.builtin),value:q=>names(gripChoice(q),gripOptions(q)),
      html:s=>renderDecision({...s,step:'handles'})+row(act('selectHandles','Sposta le maniglie','move'),act('handles','Personalizza su alcune ante','edit'))}),
    step('apertura','Apertura a pressione',{when:q=>!q.sliding&&q.bays.some(b=>b.doors),value:(q,m)=>m.openers?.length?formatCount(m.openers.length,'inserto','inserti'):'Nessuna',
      html:()=>'<p class="decisionNote">Per ante senza maniglia: scegli l’inserto e l’anta. Foro e riscontro seguono il codice.</p>'+row(act('opening','Scegli inserto e anta','doors'))}),
  ]},
  {id:'giunti',name:'Giunti e accessori',short:'Giunti',symbol:'joint',aim:'giunti',steps:[
    step('joints','Tasselli DOMINO e serraggio',{value:(q,m,s)=>q.family?(q.method==='none'?'Senza DOMINO':names(q.fastening||'manual',fasteningChoices(q))):jointTitle(s.file,s.combined?s.ctx.model:m),
      html:s=>renderDecision({...s,step:'joints'})+(!s.q.family&&s.combined&&s.file.modules.some(a=>a.q.method!=='domino')?row(act('kAllDomino','DOMINO su tutti i moduli','joint')):'')}),
    step('coste','Spigoli a 45°',{when:q=>mitreOptions(q).length>0,value:q=>q.mitres?.length?formatCount(q.mitres.length,'giunzione','giunzioni'):'Nessuna',html:({q})=>edgeEditor(q,true)}),
    step('accessori','Giunti a vista e accessori',{aim:'giunti',keep:'accessori',value:q=>String(q.details?.filter(d=>d.id!=='casters').length||'Nessuno'),
      html:()=>'<p class="decisionNote">Lavorazioni decorative, aste, piani estraibili e altri componenti applicati a un pezzo.</p>'+row(act('details','Aggiungi o modifica','edit'))}),
  ]},
  {id:'verifica',name:'Riepilogo',symbol:'check',aim:'vista',steps:[
    step('controlli','Avvisi',{value:(q,m,s)=>levelCount(s.problems)||'Nessun avviso',whole:true,html:s=>problemList(s)}),
    step('clearance','Interferenze',{when:(q,m)=>!!(m.issues?.length||m.clashes?.length||q.corrections)}),
    step('riepilogo','Sintesi',{whole:true,value:(q,m,s)=>formatCount(s.ctx.model.parts.length,'pezzo','pezzi')+' · '+formatCount(s.ctx.layout.sheets.length,'foglio','fogli'),
      html:({ctx})=>'<div class="puReview">'+review(ctx,{warnings:false})+'</div>'}),
    step('produzione','Vai alla produzione',{whole:true,html:s=>'<p class="decisionNote">Le tavole e i tagli derivano da questo progetto. Formato dei fogli e sega si scelgono nel piano di taglio.</p>'+
      '<div class="puOutputs">'+(s.combined?[['data-act="kStructure"','Distinta e tagli','list'],['data-act="kDraw"','Tavole in HTML','ruler'],['data-tab="optimize"','Ottimizza i tagli','cut'],['data-act="kStock"','Formato e sega','settings']]:
        [['parts','Distinta','list'],['board','Tavole d’insieme','ruler'],['draw','Tavole dei pezzi','box'],['cut','Piano di taglio','cut'],['lab','Laboratorio','lab']].map(([k,...a])=>['data-tab="'+k+'"',...a]))
        .map(([k,n,i])=>'<button type="button" class="decisionCmd" '+k+'>'+icon(i,18)+n+'</button>').join('')+'</div>'}),
  ]},
]
const words={controlli:'da risolvere da verificare avvisi problemi conflitti',fronte:'tinta colore fuga ante',moduli:'aggiungi duplica elimina riordina modulo base pensile colonna',tipoModulo:'base pensile colonna forno lavello',posizione:'spostare alzare sovrapporre quota posa terra fila retro',cover:'fascia zoccolo comune coprizoccolo scasso fianchi a terra',tops:'PT1 top isola penisola sbalzo',cutouts:'lavello piano cottura rubinetto passacavi',unione:'fianco in comune una cassa sola fondere fusione condividere pannelli integra sospensione separare',sizes:'dimensioni ingombro esterne',appoggio:'zoccolo base ruote piedini sospeso pensile fianchi a terra traverse coprizoccolo',case:'cielo fondo coperchio montaggio',smart:'schiena retro cava scanalatura',plinth:'zoccolo traverse traversi di rinforzo rientro fianchi a terra fissaggio',
  bays:'divisorio colonne larghezza',shelves:'mensola quota',bands:'mensola quota fila',separatori:'separatore verticale interni',carichi:'peso flessione carico',faces:'ante cassetti fuga posa scorrevoli',
  hardware:'anta cassetti cerniere guide ferramenta frontali',handles:'maniglia pomolo presa fresata gola',apertura:'push tip-on',joints:'domino tasselli serraggio',coste:'coste 45 gradi',accessori:'passacavi asta code di rondine denti',material:'legno essenza vena colore spessore scocca listino multistrato betulla'}
words.colore=words.colori='tinta vernice secchiello dipingere dipinto laccato foglio finito gomma interno del vano'
Object.assign(words,rearWords)
// Chi cerca «tutti i vani» trova le sezioni che li toccano insieme.
for(const [id,text] of [['hardware','tutti i vani tutto il mobile modulo composizione più spazi insieme uguali'],['shelves','stessi ripiani negli altri vani tutti i vani'],['drawers','stessa cassa sponde fondo tutti i vani con cassetti'],['separatori','tutti gli spazi liberi tutti i vani']])words[id]=(words[id]?words[id]+' ':'')+text
const homes=Object.fromEntries(phases.flatMap(p=>p.steps.map(s=>[s.id,p.id])))
// Modo di puntamento: che cosa risponde al puntatore sul modello.
//   misure  superfici con la loro quota          vani   vani e spazi, nessuna superficie
//   giunti  bollini, tasselli e connettori       colore pezzo e faccia da tingere
//   vista   solo orbita
// `keep` nomina ciò che resta vivo in più: interni (ripiani, divisori e separatori),
// maniglie (il loro trascinamento), accessori (i componenti applicati).
export const aimModes=['misure','vani','giunti','colore','vista']
// Vani da scegliere: un mobile a cassa sul banco, oppure almeno un modulo a cassa nella composizione.
// `fronts` chiede un frontale per spazio da scegliere: le ante scorrevoli chiudono tutta la cassa e non ne hanno.
export const hasBays=(s,fronts=false)=>s.combined?!!s.ctx?.units?.some(u=>(fronts?editableFronts(u.q):!u.q.family&&!u.q.builtin)&&u.side!=='rear'):
  !!s.q&&!s.q.family&&!s.q.builtin&&!(fronts&&s.q.sliding)&&!!s.m?.openings?.length
// Decide la sezione in uso (`last`, se è fra le aperte); senza, la fase.
export function aimOf(id,open=[],last='',s={}){
  const p=phases.find(a=>a.id===id)
  if(!p)return {mode:'misure',keep:''}
  const o=last&&[...open].includes(last)?p.steps.find(a=>a.id===last&&a.aim):null
  let mode=o?o.aim:typeof p.aim==='function'?p.aim(s):p.aim,keep=o?o.keep:p.keep||''
  // Senza vani il clic torna alle misure: famiglie e incassi. Fuori dagli Interni serve un frontale per spazio: con le sole ante scorrevoli no.
  if(mode==='vani'&&!hasBays(s,keep!=='interni')){mode='misure';keep=''}
  return {mode,keep}
}
const places={sizes:['ingombro','sizes'],material:['scocca','material'],build:['scocca','case'],bays:['interni','bays'],shelves:['interni','shelves'],inside:['interni','separatori'],parts:['verifica','riepilogo'],structure:['ingombro','sizes'],front:['frontali','hardware'],kPosition:['ingombro','posizione'],kWorktop:['scocca','tops'],kIsland:['scocca','tops'],kCovers:['scocca','cover']}

// Una voce per conflitto di giunti. Un modello incompleto non ferma il pannello.
function conflictsOf(ctx){
  try{return conflictItems(ctx)}catch{return []}
}
const spotActions=i=>act('showConflict','Mostra nel modello','search','data-spot="'+i+'"')+act('solveConflict','Risolvi','edit','data-spot="'+i+'"')
// Promemoria del progetto: non fermano il lavoro, ma vanno letti prima di tagliare.
const reminders={
  'Rilievo del locale':()=>['ingombro','sizes'],'Profili da controllare':()=>['frontali','hardware'],'Fissaggio schiena':()=>['scocca','smart'],'Dime da verificare':t=>/^PT\d+-S/.test(t)?['scocca','cutouts']:['scocca','builtin'],
  'Avvisi di progetto':t=>/\bCZ\d|coprizoccolo|fascia/i.test(t)?['scocca','cover']:/zoccolo|travers/i.test(t)?['scocca','plinth']:/cernier|guid[ae]|ant[ae]\b|cassett/i.test(t)?['frontali','hardware']:
    /ripian/i.test(t)?['interni','shelves']:/DOMINO|tassell|giunt|mortas/i.test(t)?['giunti','joints']:[]
}
const levelOf=p=>p.level||'fix'
const levelCount=list=>[['fix','da risolvere'],['check','da verificare']].map(([k,name])=>[list.filter(p=>levelOf(p)===k).length,name]).filter(([n])=>n).map(a=>a.join(' ')).join(' · ')
export function problems(ctx,items=[],index=0){
  const {units,model,layout,conflicts=[],issues=[],combined}=ctx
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
    for(const t of m.issues||[])if(!m.smart?.issues?.includes(t)&&!shown.has(t.split(/Rivedi|Prova/)[0])){
      if(/^Nessun profilo previsto con pannelli/.test(t)){
        add('scocca','material',t)
        const cause=list.at(-1)
        cause.action='Rivedi spessore'
        cause.blocked=[...new Set((model.connectors?.missing||[]).filter(o=>o.detail===cause.text&&o.ref)
          .map(o=>o.reason.split(' · ')[0]))]
      }else add(m.clashes?.length?'verifica':'giunti',m.clashes?.length?'clearance':'joints',t)
    }
    // Un giunto senza posto per il DOMINO resta senza fissaggio: sullo zoccolo si risolve alzandolo o cambiando fissaggio lì.
    for(const t of m.alerts||[])if(/insufficiente per il DOMINO/.test(t))add(...(/\bZL?\d/.test(t)&&plinthStep(q)?['scocca','plinth']:['giunti','joints']),t)
    // Un foglio «da 18» sotto misura cambia tassello da solo: si verifica col calibro, non si blocca.
    const thin=thinStock(q,m)
    if(thin)list.push({phase:'scocca',step:'material',text:(combined?u.id+' · ':'')+thin,link:'',index:u.index,level:'check'})
    // Le quote a mano restano valide, ma sotto la regola: si verifica, non si blocca.
    for(const t of m.alerts||[])if(/quote manuali lasciano/.test(t))list.push({phase:'giunti',step:'joints',text:(combined?u.id+' · ':'')+t,link:'',index:u.index,level:'check'})
  }
  const add=(phase,step,text,link='')=>text&&list.push({phase,step,text,link})
  if(combined){
    const known=new Set(list.map(o=>o.text))
    for(const t of conflicts){
      // Lo scontro fra moduli porta al primo modulo nominato.
      const u=/^(CZ|PT|RL)/.test(t)?null:units.find(u=>u.id&&t.startsWith(u.id))
      add(...(/^(CZ|PT|RL)/.test(t)?['scocca',t.startsWith('CZ')?'cover':'tops']:['ingombro','posizione']),t)
      if(u)list.at(-1).index=u.index
    }
    for(const t of model.fitIssues||[])if(!known.has(t))add('scocca','cutouts',t)
    for(const t of new Set([...issues,...model.issues]))if(!known.has(t)&&!units.some(u=>u.model.issues.some(v=>t===u.id+' · '+v)))add('giunti','joints',t)
  }
  for(const g of groupConflicts(items)){
    const n=g.members.length,[phase,step]=g.q?['giunti','joints']:['verifica','clearance']
    list.push({phase,step,text:g.text+(n>1?' · '+n+(g.q?' giunti uguali':' punti uguali'):''),link:'',points:n,spot:g.index,...(g.unit===undefined?{}:{index:g.unit})})
  }
  // Scelte rimaste senza giunto e quantità manuali non hanno un punto da mostrare.
  const loose=model.connectors?.missing.filter(o=>!o.ref||o.orphan).length
  if(loose)add('giunti','joints',formatCount(loose,'connettore senza posizione','connettori senza posizione'),jointLink(model)||act('editJoints','Serraggio per singolo giunto','joint'))
  if(ctx.file?.legacyD8){
    const missing=model.connectors?.missing.filter(o=>o.key==='kv'&&/(?:^|[|-])Z\d+/.test(o.ref))||[]
    if(missing.length)add('giunti','joints',formatCount(missing.length,'giunto dello zoccolo','giunti dello zoccolo')+' senza KV · Il file precedente richiede un serraggio per giunto. Controlla le posizioni o scegli una nuova regola.')
  }
  if(ctx.file?.cover?.seat==='ground'&&ctx.file.cover.mode==='front'&&ctx.file.cover.clear>=10&&model.parts.some(o=>o.operations?.some(op=>op.id==='plinthSeat'))){
    list.push({phase:'scocca',step:'cover',text:'Scasso del file precedente da terra. Controlla la luce di '+mm(ctx.file.cover.clear)+' prima di cambiare quota.',level:'check',link:''})
  }
  if(layout.unplaced.length)add('verifica','produzione',formatCount(layout.unplaced.length,'pezzo non entra','pezzi non entrano')+' nel foglio: '+layout.unplaced.join(', '))
  // Gli stessi promemoria della Sintesi, nello stesso elenco e con la loro gravità.
  let checks=[]
  try{checks=designReview(ctx)}catch{}
  const known=new Set(list.map(o=>o.text))
  for(const c of checks)if(reminders[c.label])for(const t of c.label==='Dime da verificare'?c.messages.flatMap(t=>t.split(', ')):c.messages)if(!known.has(t)){
    const u=combined?units.find(u=>u.id&&(t.startsWith(u.id+' · ')||t.startsWith(u.id+'-'))):null
    const [phase,step]=reminders[c.label](t)
    list.push({phase:phase||'verifica',step:step||'controlli',stay:!phase,text:t,link:'',level:'check',...(u?{index:u.index}:{})})
  }
  // La sezione deve esistere per il modulo che riceve il rinvio, anche
  // quando il riepilogo è aperto su un altro modulo della composizione.
  for(const p of list){
    if(p.stay)continue
    const u=units[p.index??index],s={ctx,file:ctx.file,index:u.index,q:u.q,m:u.model,combined}
    const available=(phase,id)=>phases.find(x=>x.id===phase)?.steps.find(x=>x.id===id)?.when(u.q,u.model,s)
    if(p.step==='cutouts'){
      const hit=/\bPT(\d+)-S(\d+)/.exec(p.text)
      if(hit&&ctx.file.tops?.[+hit[1]-1]?.cuts[+hit[2]-1]){p.top=+hit[1]-1;p.slot=+hit[2]-1}
    }
    if(available(p.phase,p.step))continue
    const alternatives={hardware:[['frontali','sliding'],['scocca','builtin']],shelves:[['interni','bands']],
      plinth:[['scocca','builtin'],['ingombro','appoggio']],smart:[['scocca','builtin']],handles:[['scocca','builtin']]}
    const alt=alternatives[p.step]?.find(([phase,id])=>available(phase,id))
    if(alt)[p.phase,p.step]=alt
    else p.stay=true
  }
  return list
}
// Il pulsante dice dove porta: fase e sezione.
function target(p,s){
  const home=phases.find(a=>a.id===p.phase),o=home.steps.find(a=>a.id===p.step)
  return (home.short||home.name)+(o?' › '+o.title(p.index===undefined?s.q:s.ctx.units[p.index]?.q||s.q):'')
}
function problemList(s){
  const list=s.problems
  if(!list.length)return '<div class="decisionApplied">'+icon('check')+'Nessun avviso con le quote attuali.</div>'
  return [['fix','Da risolvere'],['check','Da verificare']].map(([level,name])=>{
    const rows=list.filter(p=>levelOf(p)===level)
    const points=rows.reduce((n,p)=>n+(p.points||0),0)
    return rows.length?'<h4 class="puLevelName">'+name+' · '+rows.length+(points?' · '+formatCount(points,'punto sul modello','punti sul modello'):'')+'</h4><ul class="puProblems" data-level="'+level+'">'+rows.map(p=>'<li><span>'+esc(p.text)+'</span>'+(p.stay?'':'<span class="puActions">'+(p.spot===undefined?
      '<button type="button" class="decisionCmd" data-go="'+p.phase+'" data-step="'+p.step+'"'+(p.top===undefined?'':' data-cut-top="'+p.top+'" data-cut-slot="'+p.slot+'"')+(p.index===undefined?'':' data-unit="'+p.index+'"')+'>'+icon('next',16)+esc(p.action||'Vai a '+target(p,s))+'</button>'+p.link+
      (p.blocked?.length?'<details class="decisionExtra"><summary>'+formatCount(p.blocked.length,'giunto sospeso','giunti sospesi')+'</summary><p>'+p.blocked.map(esc).join('<br>')+'</p></details>':''):
      spotActions(p.spot))+'</span>')+'</li>').join('')+'</ul>':''
  }).join('')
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
  let base,lastSource,kind,phase='tipo',row=0,groupIndex=0,addType='base',unit=0,cut=newCutSelection(),pending=null,error='',errorStep='',arrived=null,fix='',adjust=null,shown='',hiddenFronts=false,fittingKey='',fittingSource,own=false
  const open=new Map(phases.map(p=>[p.id,new Set()]))
  const bad=new Map(),layouts=new Map(),sliders=new Map(),visited=new Set()
  // Sezioni in uso, la più recente in fondo: aperte, raggiunte con un rinvio o toccate.
  // `forced` è il modo scelto a mano dalla pillola: vale finché non cambia fase o sezione.
  const used=[],starts=new Map()
  let forced=''
  const touch=id=>{const i=used.indexOf(id);if(i>=0)used.splice(i,1);used.push(id)}
  // Una sezione che il progetto non mostra più (Annulla, un altro modulo) resta fra le aperte ma non è in uso.
  const lastUsed=()=>used.findLast(id=>open.get(phase).has(id)&&(shown!==phase||body.querySelector(':scope>[data-step-id="'+id+'"]')))||''
  function aimNow(s){
    if(!s){
      const src=api.state()
      s={q:projectUnit(pending||src.file,src.index),m:src.m,combined:src.combined,ctx:src.ctx}
    }
    const auto=aimOf(phase,open.get(phase),lastUsed(),s)
    // Con la sequenza manuale aperta i bollini scelgono i giunti invece di aprirli.
    if(auto.mode==='giunti'&&!auto.keep&&jointsOpen()&&joints.picking(s.combined))auto.keep='scelta'
    // Con più spazi in scelta il clic su un vano lo aggiunge o lo toglie: lo dice anche la riga di aiuto.
    if(auto.mode==='vani'&&!auto.keep&&spotting())auto.keep='spazi'
    const can=k=>k==='vani'?hasBays(s):k!=='colore'||!!api.canPaint?.()
    if(forced&&(forced===auto.mode||!can(forced)))forced=''
    return {...(forced?{mode:forced,keep:''}:auto),auto:auto.mode,forced:!!forced,choices:aimModes.filter(can)}
  }
  // L'ultimo modo comunicato: un progetto che cambia (Annulla, un altro modulo) può cambiarlo senza cambiare fase.
  let told=null
  // Frontali su più spazi: la scelta degli spazi vive qui accanto, il progetto cambia solo alla conferma.
  const many=frontiMultipli({
    state:()=>{const {file,ctx,index,combined,bay}=api.state();return {file,ctx,index,combined,bay,space:api.space()}},
    update:(file,index)=>api.update(file,index),undo:()=>api.undo(),pickSpot:(i,bay,space)=>api.pickSpot(i,bay,space),
    spots:list=>api.spots?.(list),mode:i=>api.modeOf?.(i),refit:()=>{fittingKey=''},render:()=>render()})
  const spotting=()=>phase==='frontali'&&many.multi()&&lastUsed()==='hardware'
  function tell(s){
    const aim=aimNow(s)
    told={phase,key:JSON.stringify(aim)}
    api.phase(phase,jointsOpen(),aim)
    joints.aim(aim.keep==='scelta')
  }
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
      if(unit!==index){unit=index;row=groupIndex=0;fittingKey='';pending=null;adjust=null}
      // Annulla e comandi esterni possono cambiare ordine e contenuto dei moduli.
      if(lastSource!==source&&!own){layouts.clear();sliders.clear();adjust=null}
      lastSource=source;error='';bad.clear();if(!own)arrived=null;if(base!==source)pending=null
    }
    const file=pending||source,q=projectUnit(file,index),tops=file.tops||[],items=conflictsOf(ctx)
    if(!tops[cut.top])cut=newCutSelection()
    cut.slot=Math.max(0,Math.min(cut.slot,(tops[cut.top]?.cuts.length||1)-1))
    return {file,q,m:src.m,layout:ctx.layout,bay:Math.min(src.bay,q.bays.length-1),space:api.space(),row:Math.min(row,(q.rows?.bands.length||1)-1),groupIndex:Math.max(0,Math.min(groupIndex,smartGroups(q).length-1)),
      index,ctx,combined,cut,addType,mode:q.family?'outer':src.mode||measureMode(q),articles:api.articles,percorso:true,pending:!!pending,options:[],applied:fix,adjust,problems:problems(ctx,items,index),assembly:joints.ui,
      spots:items.flatMap((o,i)=>!o.q&&o.unit===index?[{text:o.text,spot:i,move:!combined&&o.kind==='mortise'}]:[])}
  }
  const stepsOf=(p,s)=>p.steps.filter(o=>o.when(s.q,s.m,s))
  const usable=s=>phases.filter(p=>stepsOf(p,s).length)
  function render(patch=true){
    if(root.hidden)return
    const s=state(),list=usable(s)
    if(!starts.has(s.combined))starts.set(s.combined,{file:copy(s.ctx.file),index:s.index})
    if(!list.some(p=>p.id===phase))phase=list[0].id
    const p=current(),steps=stepsOf(p,s),pos=list.indexOf(p),opened=open.get(phase)
    if(!steps.some(o=>opened.has(o.id))&&!visited.has(phase)){
      const first=(steps.find(o=>s.problems.some(x=>x.step===o.id&&levelOf(x)==='fix'))||steps[phase==='tipo'&&steps.length>1&&!s.combined?1:0]).id
      opened.add(first);touch(first)
    }
    visited.add(phase)
    // Più spazi o più giunti in scelta valgono finché la loro sezione resta aperta: chiusa la sezione o cambiata fase si riparte da capo.
    if(many.multi()&&!(phase==='frontali'&&opened.has('hardware')))many.reset()
    if(!jointsOpen()&&(joints.ui.manual||joints.ui.picked.size))joints.reset()
    deck.dataset.fase=phase
    root.querySelectorAll('[data-phase]').forEach(b=>{
      const mine=s.problems.filter(o=>o.phase===b.dataset.phase),n=mine.length,mark=b.querySelector('em')
      b.parentElement.hidden=!list.some(o=>o.id===b.dataset.phase)
      if(b.dataset.phase===phase)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')
      b.toggleAttribute('data-seen',visited.has(b.dataset.phase))
      b.title=n?'Con avvisi':visited.has(b.dataset.phase)?'Vista':'Da vedere'
      mark.hidden=!n;mark.textContent=n;mark.setAttribute('aria-label',levelCount(mine))
      mark.dataset.level=mine.some(o=>levelOf(o)==='fix')?'fix':'check'
    })
    heading.textContent=p.name
    pieces.dataset.act=s.combined?'kComponents':'modelComponents'
    picker.hidden=!s.combined
    const choice=s.combined?select('pickModule','Modulo',s.index,s.file.modules.map((_,i)=>[i,unitTitle(s.file,i)])):''
    if(picker.dataset.markup!==choice){picker.dataset.markup=choice;picker.innerHTML=choice}
    else if(choice)picker.querySelector('select').value=String(s.index)
    // L'errore sta in testa alla sezione che l'ha causato. In testata restano solo quelli senza sezione.
    const blamed=error&&steps.some(o=>o.id===errorStep)?errorStep:''
    if(blamed)opened.add(blamed)
    status.textContent=blamed?'':error
    status.className=error&&!blamed?'puError':''
    const mixed=s.combined&&phase!=='verifica'&&steps.some(o=>o.whole)&&steps.some(o=>!o.whole)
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
        el.innerHTML='<p class="puGroup" hidden></p><h3><button type="button" data-fold="'+o.id+'" aria-controls="pu-'+o.id+'"><span></span><em hidden>tutti i moduli</em><small></small>'+icon('down',16)+'</button></h3>'+
          '<p class="puStepAlert" id="pu-alert-'+o.id+'" hidden></p><div id="pu-'+o.id+'" class="puFields"></div>'
      }
      if(body.children[i]!==el)body.insertBefore(el,body.children[i]||null)
      const on=opened.has(o.id),btn=el.querySelector('button')
      btn.setAttribute('aria-expanded',String(on))
      btn.querySelector('span').textContent=o.title(s.q)
      // Nelle fasi miste un'intestazione separa le sezioni del modulo da quelle di tutta la composizione.
      const group=el.firstElementChild,head=mixed&&(!i||steps[i-1].whole!==o.whole)?(o.whole?'Di tutta la composizione':'Di questo modulo · '+s.ctx.units[s.index].id):''
      group.hidden=!head;if(group.textContent!==head)group.textContent=head
      btn.querySelector('em').hidden=!s.combined||!o.whole||phase==='verifica'||mixed
      const alertBox=el.children[2],say=!on?'':blamed===o.id?error:arrived?.step===o.id?arrived.text:''
      alertBox.hidden=!say
      if(say&&blamed===o.id)alertBox.setAttribute('role','alert');else alertBox.removeAttribute('role')
      if(alertBox.textContent!==say)alertBox.textContent=say
      btn.querySelector('small').textContent=o.value(s.q,s.m,s)
      const fields=el.lastElementChild
      fields.hidden=!on
      if(!on){fields.replaceChildren();if(['hardware','wall'].includes(o.id))fittingKey='';return}
      if(o.id==='hardware'||o.id==='wall')return fitting(o,fields,s)
      const sharedKey={material:'mat',sizes:'d',case:'topFit',plinth:'base',appoggio:'base'}[o.id]
      const targets=s.combined&&sharedKey?sharedTargets(s.file,s.index,sharedKey,s.ctx):[]
      const impact=targets.length>1?note((o.id==='sizes'?'La profondità vale per ':o.id==='material'?'Materiale, spessore e vena valgono per ':'Pannelli in comune fra ')+targets.map(moduleCode).join(', ')+'.'):''
      if(targets.length>1)fields.dataset.pair=targets.join(',')
      else delete fields.dataset.pair
      const thickness=o.id==='material'&&thinStock(s.q,s.m)
      const markup=impact+(thickness?note(esc(thickness)):'')+local(o.html(o.id==='clearance'&&!pending?{...s,options:correctionOptions(s.q,s.m)}:s),s)
      refreshDecision(fields,markup,fields.childElementCount?{}:null,new Map(error?bad:[]))
      for(const input of fields.querySelectorAll('[aria-invalid=true]'))input.setAttribute('aria-describedby',alertBox.id)
      // Un valore rifiutato resta nel campo da correggere. Dopo una modifica
      // valida, ogni campo mostra il valore effettivo del progetto.
      if(!error)for(const input of fields.querySelectorAll('[data-decision]')){
        input.removeAttribute('aria-invalid');input.removeAttribute('aria-describedby')
        if(input.type==='checkbox')input.checked=input.defaultChecked
        else if(input.tagName==='SELECT')input.value=(input.querySelector('option[selected]')||input.options[0])?.value
        else input.value=input.defaultValue
      }
    })
    if(phase==='tipo'){
      const changed=JSON.stringify(starts.get(s.combined).file)!==JSON.stringify(s.ctx.file)
      body.insertAdjacentHTML('afterbegin','<div class="puTrial">Stai modificando il progetto aperto. Le modifiche confermate aggiornano la bozza locale.'+
        (changed?'<div>'+cmd('restoreTrial','Ripristina inizio prova','','reset')+'</div>':'')+'</div>')
    }
    const prev=list[pos-1],next=list[pos+1],turn=root.querySelectorAll('[data-turn]')
    // Nel piede il nome breve: due pulsanti stanno sempre nella larghezza del pannello.
    turn[0].disabled=!prev;turn[0].querySelector('span').textContent=prev?.short||prev?.name||'Inizio';turn[0].title=prev?'Indietro: '+prev.name:''
    turn[1].hidden=!next;turn[1].querySelector('span').textContent=next?.short||next?.name||'';turn[1].title=next?'Avanti: '+next.name:''
    if(!same)body.scrollTop=0
    shown=phase
    many.idle(!!body.querySelector('.puWhere'))
    // La fase può cambiare anche da sola (Annulla, un altro file, un modulo che non ha questa fase): il modo la segue e la scelta a mano decade.
    if(told&&told.phase!==phase){forced='';tell(s)}
    else if(told&&told.key!==JSON.stringify(aimNow(s)))tell(s)
  }
  // La scelta di ante e cassetti è una prova sul prospetto. Applica la porta
  // nel progetto con un unico passaggio nella cronologia.
  function fitting(o,fields,s){
    const {file,ctx}=api.state(),q=projectUnit(file,s.index),openings=o.id==='hardware'&&api.space()>=0?[api.space()]:undefined
    const key=o.id+JSON.stringify([q,s.index,s.bay,openings,o.id==='hardware'?many.key():''])
    if(fittingKey===key&&fittingSource===file&&fields.querySelector('form'))return o.id==='hardware'?many.paint(fields,s):undefined
    fittingKey=key;fittingSource=file
    fields.innerHTML=renderDecision({...s,step:o.id})
    const block=fields.querySelector('#flowFittings')
    block.removeAttribute('id')
    if(o.id==='hardware'){
      if(!s.combined){
        const {demo,range}=api.openingControls(s.bay)
        const pair=meetingButton((k,t,i,style,attr)=>act(k,t,i,attr),q,s.m,s.bay)
        block.insertAdjacentHTML('beforebegin',pair+demo+(demo?range:''))
      }
      many.mount(fields,block,s)
    }
    chooseHardware(s.combined?insetContext(ctx,s.index):previewContext(file),s.index,s.bay,{articles:api.articles,openings,host:block,scope:o.id==='hardware'?many.form():undefined,
      modal:(name,html)=>{
        block.innerHTML=html
        const form=block.querySelector('form')
        form.setAttribute('aria-label',name)
        form.querySelector('[data-act=close]')?.remove()
        form.querySelector('[type=submit]').textContent=o.id==='wall'?'Applica fissaggio':'Applica a '+(s.combined?ctx.units[s.index].id+', ':'')+bayTitle(q,s.bay).toLowerCase()
        form.addEventListener('click',e=>{if(e.target.closest('button'))e.stopPropagation()})
      },
      apply:(next,result)=>{
        if(result?.many)return many.apply(result,s.index)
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
    if(s.combined&&o.id==='hardware')fields.insertAdjacentHTML('beforeend',buttons(act('kHardware','Fughe, posa e quote del vano','edit','data-bay="'+s.bay+'" data-space="'+Math.max(0,api.space())+'"'))+
      (file.modules.some(a=>!a.q.sliding&&a.q.bays.some(b=>b.doors))?'<div class="puActions puAside"><button type="button" class="decisionCmd puQuiet" data-act="kClearDoors">'+icon('close',16)+'Togli tutte le ante della composizione</button></div>':''))
  }
  function commit(file,id='',index=unit,order,approved=''){
    const q=projectUnit(file,index)
    const missing=checkBackDraft(q)||(backPass(q)?.excess&&!q.backEnd?'Scegli come finire le estremità dei DOMINO sul retro.':'')
    if(missing){pending=file;base=api.state().file;error=missing;errorStep='smart';open.get('scocca').add('smart');if(phase!=='scocca')phase='scocca';render();return false}
    let done
    // Una schiena spostata o cambiata può togliere lo spazio ai vani sul retro: escono in questa stessa conferma.
    const source=api.state().file,lost=approved||settleRearFile(source,file)
    if(lost&&!approved){
      const what=rearLoss(source,file)
      if(what.length){
        render()
        api.reviewRemoval(what,()=>{if(api.state().file===source)commit(file,id,index,order,lost)})
        return false
      }
    }
    try{
      if(!file.modules)validate(file)
      own=true
      done=api.update(file,index,order)
    }catch(e){error=e.message;errorStep=id;render();return false}
    finally{own=false}
    pending=null;error='';arrived=null
    if(lost&&done!==false)arrived={step:id||'smart',text:lost}
    if(done===false){error='Modifica non applicata.';errorStep=id}
    render()
    // La frase dei vani tolti resta in vista in testa alla sezione ed è annunciata come stato.
    if(arrived){
      const box=body.querySelector('#pu-alert-'+arrived.step)
      if(box&&!box.hidden){box.setAttribute('role','status');box.scrollIntoView({block:'nearest'})}
    }
    return done!==false
  }
  const options=()=>{const {ctx,bay}=api.state();return {ctx,cut,articles:api.articles,bay,space:Math.max(0,api.space()),mode:modeOf()}}
  const modeOf=()=>state().mode
  const draftOf=(key,value)=>{
    const {file,index}=api.state()
    return editFile(copy(pending||file),index,key,value,options())
  }
  function control(key,value,id){
    fix='';adjust=null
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
    if(many.owns(key))return many.command(key,v)
    const {file:source,m,index,ctx}=api.state(),file=copy(pending||source),q=projectUnit(file,index),before=copy(q)
    const apply=(id,next=q)=>commit(source.modules?settle(replaceUnit(file,index,next),before,index,ctx):next,id)
    const told=adjust
    adjust=null
    if(joints.owns(key))return joints.run(key,v,file,source)
    // Un cambio di appoggio su una o più basi: un solo passaggio, con ciò che è stato adeguato.
    const support=(v,targets,step)=>{
      const stuck=source.modules&&rowSupportIssue(file,targets,v)
      if(stuck)throw Error(stuck)
      const rows=[],id=i=>source.modules&&targets.length>1?moduleCode(i):''
      const others=targets.filter(i=>i!==index&&!sharedTargets(file,index,'base',ctx).includes(i))
      if(step==='appoggio'&&others.length)rows.push(['','Appoggio cambiato anche per '+others.map(moduleCode).join(', ')+': il coprizoccolo collega le basi'])
      for(const i of targets){
        const unit=projectUnit(file,i)
        // Il pensile esce dal piano: la quota finita non lo riguarda più.
        const change=q=>rows.push(...changeSupport(q,v,v!=='hanging'&&lockedHeight(file,ctx.units[i])).map(t=>[id(i),t]))
        if(!source.modules)change(unit)
        else try{hangUnit(file,i,part=>change(part.q))}catch(e){
          if(v!=='hanging')throw e
          // Sospeso, il modulo salirebbe tra i pensili: si dice che resta a terra e chi occupa quel posto.
          const other=/^(M\d+) e (M\d+) si scontrano/.exec(e.message)?.slice(1).find(c=>c!==moduleCode(i))
          throw Error('Sospensione non applicata: '+moduleCode(i)+' resta a terra. '+(other?'Sospeso salirebbe tra i pensili, a '+mm(file.level)+' da terra, dove c’è già '+other+'. Sposta '+other+' o libera quello spazio in Ingombro › Posizione nella composizione.':e.message))
        }
        keepShell(unit,projectUnit(source,i),source.modules&&modeOf())
      }
      const next=source.modules?settle(file,before,index,ctx):q
      const rear=v==='sides'?freeBackGroove(next,targets,previewContext):[]
      rows.push(...rear.map(o=>[id(o.index),rearNote(o)]))
      const lost=dropLostChoices(next,ctx.model,previewContext,v)
      if(lost)rows.push(['',lost])
      if(!commit(next,step))return
      const was=source.cover,now=api.state().file.cover
      if(was&&now&&was.mode!==now.mode)rows.push(['',now.wide?'Coprizoccolo ridotto a «'+coverNames.front+'»':
        'Coprizoccolo tornato a «'+coverNames[now.mode]+'»'])
      if(rows.length){adjust={step,notes:groupNotes(rows),rear};render()}
    }
    switch(key){
      case 'pickModule':return pickUnit(+v)
      case 'addModule':case 'duplicateModule':case 'removeModule':case 'moveModule':{
        const next=arrangeModules(file,index,key,key==='addModule'?addType:v)
        layouts.clear();sliders.clear()
        return commit(file,'moduli',next.index,next.order)
      }
      case 'floorModule':case 'stackModule':return commit(placeUnit(file,index,key==='floorModule'?'floor':'stack',ctx),'posizione')
      case 'width':return commit(draftOf(modeOf()==='shell'?'shell.w':'w',+v),'sizes')
      // Uno spessore di listino: la stessa scrittura del campo libero, un solo passaggio.
      case 'sheet':{
        const at=v.lastIndexOf(':'),field=v.slice(0,at)
        return commit(draftOf(field,+v.slice(at+1)),field==='t'?'material':'smart')
      }
      case 'addCut':case 'removeCut':case 'centerCut':case 'baseCut':
        editCut({file,ctx,index,cut,articles:api.articles},key)
        return commit(file,'cutouts')
      case 'support':
        if(v==='wheels')return supportOf(q)==='wheels'?null:api.wheels()
        if(supportOf(q)===v)return
        if(!source.modules)return support(v,[0],'appoggio')
        // Il coprizoccolo collega le basi come i pannelli in comune: zoccolo e fianchi a terra valgono per tutta la fila.
        return support(v,[...new Set([...sharedTargets(file,index,'base',ctx),
          ...(file.cover&&file.cover.mode!=='none'&&['plinth','sides'].includes(v)?coverBases(file).filter(i=>supportOf(projectUnit(file,i))!==v):[])])],'appoggio')
      case 'allSupport':return support(v,coverBases(file).filter(i=>supportOf(projectUnit(file,i))!==v),'cover')
      // L'alternativa all'arretramento: nessuna mortasa nei fianchi, la quota di prima torna.
      case 'railsUnderBottom':{
        if(!told?.rear?.length)return
        const rows=[],code=i=>source.modules&&told.rear.length>1?moduleCode(i):''
        for(const o of told.rear){
          const z=projectUnit(file,o.index).plinth
          if(o.from===undefined)delete z[o.field];else z[o.field]=o.from
          delete z.rearBefore
          z.floorJoint='bottom'
          rows.push([code(o.index),'Traverse fissate sotto il fondo'])
        }
        const rear=freeBackGroove(file,told.rear.map(o=>o.index),previewContext)
        rows.push(...rear.map(o=>[code(o.index),rearNote(o)]))
        if(commit(file,told.step)){adjust={step:told.step,notes:groupNotes(rows)};render()}
        return
      }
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
      // Vani sul retro: ogni comando è una decisione; la scelta del vano da mostrare non tocca il progetto.
      case 'restoreTrial':{
        const start=starts.get(!!source.modules)
        pending=null
        api.restore(copy(start.file),start.index)
        return render()
      }
      case 'centerBack':return commit(draftOf('backInset',centeredInset(q)),'smart')
      case 'rear':{
        const o=rearCommand(v)
        return o?commit(draftOf(o.key,o.value),o.step):render()
      }
      // Ripiani, cassa dei cassetti o separatori portati a più vani: un solo passaggio, con l'esito vano per vano.
      case 'shelvesMany':case 'boxesMany':case 'partsMany':{
        const id={boxesMany:'drawers',partsMany:'separatori'}[key]||'shelves',bay=Math.min(api.state().bay,q.bays.length-1)
        const r=spread(key,q,id==='drawers'?boxBay(q,bay):bay,v,{code:source.modules?moduleCode(index):'',mode:source.modules&&modeOf()})
        // Se nessun vano li riceve non c'è nulla da confermare: resta il motivo, in testa alla sezione.
        if(!r.out.some(o=>o.state==='ok')&&r.out.some(o=>o.state==='skip'))throw Error(r.notes.join('. ')+'.')
        // Tutti i vani erano già così: lo si dice, senza scrivere nulla e senza un passaggio di cronologia.
        if(r.out.some(o=>o.state==='ok')&&!apply(id,r.q))return
        adjust={step:id,notes:r.notes}
        render()
        // Se il comando premuto è sparito con ciò che ha fatto, il fuoco resta sulla sua sezione.
        if(!root.contains(document.activeElement))body.querySelector('[data-fold="'+id+'"]')?.focus({preventScroll:true})
        return
      }
      case 'cancelDraft':pending=null;error='';return render()
    }
  }
  const jointsOpen=()=>phase==='giunti'&&open.get('giunti').has('joints')
  // Montaggio automatico: ciò che il passo dei giunti tiene a schermo e i suoi comandi.
  const joints=assemblyControl({root,state:()=>api.state(),commit:file=>commit(file,'joints'),render:()=>render()})
  function go(id,stepId,focus=false,said=''){
    if(!phases.some(p=>p.id===id))return
    if(pending&&id!=='scocca'){pending=null;error=''}
    if(!pending)error=''
    arrived=said&&stepId?{step:stepId,text:said}:null
    const changed=phase!==id
    phase=id
    if(changed)forced=''
    if(stepId){
      open.get(id).add(stepId);visited.add(id)
      if(lastUsed()!==stepId)forced=''
      touch(stepId)
    }
    const inside=id==='interni'&&!root.hidden
    if(inside!==hiddenFronts&&(inside?api.canHide():true)){hiddenFronts=inside;api.hideFronts(inside,kind)}
    render(!changed)
    tell()
    const landed=stepId&&body.querySelector('[data-step-id="'+stepId+'"]')
    if(landed){
      // Da un avviso o da un rinvio si arriva al primo campo della sezione.
      if(focus==='field')(landed.querySelector('.puFields :is(input,select,button):not(:disabled)')||landed.querySelector('button')).focus({preventScroll:true})
      landed.scrollIntoView({block:'nearest'})
    }
    if(focus===true)heading.focus({preventScroll:true})
  }
  function apply(el){
    const id=el.closest('[data-step-id]')?.dataset.stepId||''
    // Il valore da correggere resta nel campo, con il suo messaggio.
    bad.clear()
    if(el.type==='text')bad.set(el.dataset.decision,{value:el.value})
    try{control(el.dataset.decision,valueOf(el),id)}
    catch(e){error=e.message;errorStep=id;render()}
    if(!error)return bad.clear()
    // Il campo rifiutato riprende il fuoco, se nel frattempo non è passato a un altro comando.
    const again=[...body.querySelectorAll('[data-decision]')].find(o=>o.dataset.decision===el.dataset.decision)
    if(again&&!root.contains(document.activeElement))again.focus({preventScroll:true})
  }
  // Uno spessore di listino premuto mentre il suo campo libero ha un valore scritto e non confermato:
  // vale il pulsante. Il campo perde il fuoco prima del clic e non deve confermare per conto suo.
  // `sheetField` è quel campo, se al momento della pressione ha il fuoco; tasti e clic chiudono il gesto.
  let sheetField=null
  root.addEventListener('pointerdown',e=>{
    const v=e.target.closest?.('[data-do=sheet]')?.dataset.value,at=document.activeElement
    sheetField=v&&root.contains(at)&&at.dataset.decision===v.slice(0,v.lastIndexOf(':'))?at:null
  })
  for(const type of ['keydown','click'])root.addEventListener(type,()=>{sheetField=null})
  root.addEventListener('change',e=>{
    if(!e.target.dataset.decision)return
    e.stopPropagation()
    if(e.target===sheetField){sheetField=null;e.target.value=e.target.defaultValue;return}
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
  // La riga di una coppia accende i suoi due moduli sul modello.
  const pairOf=el=>el?.closest?.('[data-pair]')
  const mark=e=>{const li=pairOf(e.target);api.mark(li?li.dataset.pair.split(',').map(Number):null)}
  const unmark=e=>{if(pairOf(e.target)&&pairOf(e.relatedTarget)!==pairOf(e.target))api.mark(null)}
  root.addEventListener('pointerover',mark)
  root.addEventListener('focusin',e=>{if(pairOf(e.target))mark(e)})
  root.addEventListener('pointerout',unmark)
  root.addEventListener('focusout',unmark)
  // Lavorare dentro una sezione la mette in uso: il modo di puntamento la segue.
  const inUse=e=>{
    const id=e.target.closest?.('[data-step-id]')?.dataset.stepId
    if(!id||e.target.closest('[data-fold]')||!open.get(phase).has(id)||lastUsed()===id)return
    touch(id);forced=''
    tell()
  }
  root.addEventListener('focusin',inUse)
  root.addEventListener('pointerdown',inUse)
  root.addEventListener('click',e=>{
    const b=e.target.closest('button,[data-do]')
    if(!b||b.disabled)return
    const d=b.dataset
    try{
      if(d.phase)return go(d.phase)
      if(d.go){
        const said=b.closest('.puProblems li')?.firstElementChild.textContent||''
        if(d.unit!==undefined&&+d.unit!==unit)pickUnit(+d.unit)
        if(d.cutTop!==undefined)cut={...cut,top:+d.cutTop,slot:+d.cutSlot}
        return go(d.go,d.step,'field',said)
      }
      if(d.turn){const list=usable(state());return go(list[list.findIndex(p=>p.id===phase)+ +d.turn].id,undefined,true)}
      if(d.fold){
        const set=open.get(phase),before=lastUsed()
        if(set.has(d.fold))set.delete(d.fold);else{set.add(d.fold);touch(d.fold)}
        if(lastUsed()!==before)forced=''
        render()
        return tell()
      }
      if(d.do){e.preventDefault();command(d.do,d.value)}
    }catch(err){error=err.message;errorStep=b.closest('[data-step-id]')?.dataset.stepId||'';render()}
  })
  return {render,go,
    current:()=>phase,
    // Scelta a mano del modo di puntamento dalla pillola; vuota, torna al modo della fase.
    force(mode){
      forced=aimModes.includes(mode)?mode:''
      tell()
    },
    show(on,next=kind){
      const changed=on&&next!==kind
      if(root.hidden===!on&&!changed)return
      const release=()=>{if(hiddenFronts){hiddenFronts=false;api.hideFronts(false,kind)}}
      if(changed){
        release()
        const first=kind===undefined
        kind=next
        if(!first)this.start(false,null)
      }
      root.hidden=!on
      deck.toggleAttribute('data-percorso',on)
      if(on)go(phase)
      else{release();layouts.clear();sliders.clear();told=null;many.idle(false);api.phase('')}
    },
    start(paint=true,combined=false){
      if(combined!==null)starts.delete(combined)
      if(!paint&&hiddenFronts){hiddenFronts=false;api.hideFronts(false,kind)}
      phase='tipo';pending=null;cut=newCutSelection();sliders.clear();error='';fix='';row=groupIndex=0;shown='';forced='';used.length=0;joints.reset()
      many.reset()
      visited.clear();layouts.clear()
      for(const set of open.values())set.clear()
      if(paint&&!root.hidden)go('tipo')
    },
    // La ricerca legge gli stessi campi mostrati nelle fasi.
    entries(){
      const s=state(),rows=[]
      for(const p of usable(s))for(const o of stepsOf(p,s)){
        const place='percorso',title=o.title(s.q),hint=p.name+' › '+title
        rows.push({place,phase:p.id,step:o.id,title,hint:(s.combined&&!o.whole?s.ctx.units[s.index].id+' · ':'')+p.name+' · '+o.value(s.q,s.m,s),extra:words[o.id]||'',quick:true,icon:p.symbol})
        if(['hardware','wall','controlli','riepilogo','unione'].includes(o.id))continue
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
      const key={hasBase:'appoggio',floorSides:'appoggio',keepHeight:'keepHeight',fastening:'joints',n:'shelves.'+s.bay}[field]||field
      if(homes[key]&&phases.find(p=>p.id===homes[key]).steps.find(o=>o.id===key).when(s.q,s.m,s)){go(homes[key],key);return true}
      for(const p of usable(s))for(const o of stepsOf(p,s)){
        if(['hardware','wall','riepilogo','unione'].includes(o.id)||!o.html(s).includes('data-decision="'+key+'"'))continue
        go(p.id,o.id)
        const input=[...body.querySelectorAll('[data-decision]')].find(el=>el.dataset.decision===key)
        for(let d=input?.closest('details');d;d=d.parentElement.closest('details'))d.open=true
        input?.focus();input?.select?.()
        return true
      }
      return false
    },
    // Clic su un vano nel modello mentre «Frontale per spazio» sceglie più spazi: lo aggiunge o lo toglie, senza cronologia.
    spot:(i,bay,space)=>!root.hidden&&spotting()&&many.pick(i,bay,space),
    // `soft`: se una sezione aperta mostra già il vano, basta aggiornarla.
    route(name,soft=false){
      if(root.hidden)return false
      if(kind&&['shelves','bays'].includes(name)&&!oneCase(state().q))return false
      if(soft){
        const s=state(),{rows}=s.q
        // Nei ripiani passanti il vano toccato porta con sé la sua fila.
        if(rows){
          let n=s.bay
          const at=rows.bands.findIndex(b=>(n-=b.count)<0)
          if(at>=0)row=at
        }
        // Se una sezione aperta mostra già il vano basta aggiornarla. Fuori da Interni e Frontali il pannello resta dov'è.
        if(body.querySelector('[data-decision=pickBay]')||!['interni','frontali'].includes(phase)||rows&&phase==='interni'&&open.get(phase).has('columns')){render();return true}
      }
      const [id,stepId]=places[name]||[]
      if(!id)return false
      if(name==='shelves'&&phase==='frontali'){fittingKey='';go('frontali','hardware')}
      else go(id,name==='shelves'&&state().q.rows?'bands':name==='bays'&&state().q.rows?'columns':stepId)
      return true
    }
  }
}
