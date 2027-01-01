import {camFields} from './eccentrici.js'
import {fasteningChoices,fasteningHelp,clampSummary,dryFit} from './serraggio.js'
import {clampLevels,clampHelp,clampable} from './regola-serraggio.js'
import {patternWords} from './catalogo-schemi.js'
import {design,readProject} from './mobile.js'
import {readKitchen,assemble} from './cucina.js'
import {drawerElevation} from './prospetto-frontali.js'
import {mats,floorSides} from './mobile.js'
import {fmt,round} from './misure.js'
import {esc} from './shop-dati.js'
import {icon} from './icons.js'
import {grid,note,group,extra,select,number,inherit,toggle,input,cmd,choice,kv,field,list,names,alertText,formatCount,sheets} from './scelte-ui.js'
import {spessoriScocca} from './finiture.js'
import {familyFields} from './progetti-ui.js'
import {bayTitle,rowLevels,spreadHeight,spreadWidth,shelfT} from './struttura.js'
import {mitreOptions} from './coste.js'
import {plinthDefaults,plinthFields,supportModes,supportDefaults,shortModes,plinthScheme,railFixings} from './rinforzi.js'
import {floorMounts,boxJoints} from './cassa-cassetto.js'
import {slideSystems,trackDefaults} from './scorrevoli.js'
import {gripChoice,gripOptions} from './scelta-maniglie.js'
import {drawerBays,hasFaces,canLinkTop} from './decisioni.js'
import {machineFor,inventoryText,sizesFor,xlDiameters,diameters,availableProfiles} from './domino.js'
import {depthChoices,locatingChoices} from './impostazioni-domino.js'
import {dominoMode} from './schiena.js'
import {smartGroups} from './schiene-smart.js'
import {backEditor,endChoices} from './schiene-ui.js'
import {cutoutEditor} from './fori-piano.js'
import {isWall,moduleTypes,moduleCode} from './cucina.js'
import {coverAlign,coverSplit,seatPreview} from './zoccolo-comune.js'
import {coverNames,edgeNames,levelNames,underTop,defaultCover} from './composizione.js'
import {deviceNames,linkNames} from './incasso.js'

const matOptions=Object.entries(mats).map(([key,[label]])=>[key,label])
export const bayOptions=(q,selected,only=[])=>select('pickBay',q.rows?'Fila e vano':'Vano',selected,
  (only.length?only:q.bays.map((_,i)=>i)).map(i=>[i,bayTitle(q,i)]))
const fit=[['between','Tra i fianchi'],['cover','Copre i fianchi']]
const switchRow=(n,t,list,disabled=false)=>select(n,t,!!list,[['true','Sì'],['false','No']],disabled)
const fits=(q,key,name)=>select(key,name,q[key],[fit[0],['cover',key==='topFit'?'Sopra i fianchi':'Sotto i fianchi']])
const mm=x=>fmt(x)+' mm'
function structureArt(horizontal){
  const edges=horizontal?'M6 22H92M6 54H92M36 5V22M55 54V73':'M34 5V73M68 5V73M6 23H34M34 56H68M68 26H92'
  return '<svg class="conceptArt" viewBox="0 0 98 78" aria-hidden="true"><path d="M6 5H92V73H6Z" stroke="currentColor" stroke-width="3.5" fill="none"/><path d="'+edges+'" stroke="currentColor" stroke-width="2.7" fill="none"/></svg>'
}
function concept(q){
  return '<div class="conceptChoices">'+choice('concept','columns','Divisori passanti (verticali)',
    'I divisori vanno dal fondo al cielo. Prima i vani, poi i ripiani di ogni vano.',!q.rows,structureArt(false))+
    choice('concept','rows','Ripiani passanti (orizzontali)','I ripiani vanno da fianco a fianco. Prima i ripiani, poi i vani di ogni fila.',!!q.rows,structureArt(true))+'</div>'+
    note('Cambiando schema restano misure, schiena e numero di vani. Frontali, quote dei ripiani e larghezze ripartono da zero. Annulla ripristina tutto.')
}
export function loadEditor(q,combined=false){
  return grid(number('load.kg','Carico per ripiano',q.load.kg,'kg')+
    select('load.mode','Distribuzione',q.load.mode,[['uniform','Uniforme'],['center','Al centro']])+
    number('load.limit','Flessione massima ammessa',q.load.limit)+
    (combined?number('load.rho','Densità',q.load.rho,'kg/m³')+number('load.E','Modulo elastico',q.load.E,'MPa'):''))+(combined?'':note('Densità e modulo elastico stanno in Verifiche › Analisi dei ripiani.'))
}
export function fixedEditor(q){
  return grid(switchRow('fixed','Ripiani fissi',q.fixed,!!q.smartBack))+(q.smartBack?note('Le schiene per gruppi richiedono ripiani fissi.'):'')
}
function sizes(q,locked,one){
  return grid(number('w','Larghezza',q.w)+number('h','Altezza',q.h,'mm','',locked)+number('d','Profondità',q.d),3)+
    note(locked?'L’altezza di questo modulo segue il piano comune.':q.family?'Ingombro esterno finito.':'Ingombro totale, inclusi zoccolo, schiena e frontali. Aggiungi lo spazio per maniglie e tasselli sporgenti.')+
    (!q.family&&!one?extra('Carico dei ripiani e materiale',grid(number('load.kg','Carico per ripiano',q.load.kg,'kg')+
      select('load.mode','Distribuzione',q.load.mode,[['uniform','Uniforme'],['center','Al centro']])+
      number('load.rho','Densità',q.load.rho,'kg/m³')+number('load.E','Modulo elastico',q.load.E,'MPa')+
      number('load.limit','Flessione massima ammessa',q.load.limit))):'')
}
// «del multistrato di betulla», «dell’MDF grezzo»: il nome del materiale dentro la frase.
const ofMaterial=name=>/^[A-Z]{2}/.test(name)?'dell’'+name:'del '+name[0].toLowerCase()+name.slice(1)
// Nel percorso lo spessore si sceglie fra quelli di listino del materiale;
// il campo libero resta per lo spessore misurato. Senza elenco, solo il campo.
function materialEditor(q,one){
  const list=one?spessoriScocca(q.mat):[]
  const bare=t=>q.method==='domino'&&!availableProfiles({...q,t}).length?'senza DOMINO':''
  return (list.length?grid(select('mat','Materiale',q.mat,matOptions),1)+sheets('t',list,q.t,bare)+grid(number('t','Altro spessore',q.t),1)+
      (list.includes(q.t)?'':note(fmt(q.t)+' mm non è uno spessore di listino '+ofMaterial(mats[q.mat][0])+'.')):
    grid(select('mat','Materiale',q.mat,matOptions)+number('t','Spessore scocca',q.t)))+
    toggle('grain','Rispetta la vena',q.grain)+note('Ripiani e divisori seguono lo spessore della struttura finché non assegni una misura al singolo pezzo.')
}
export function stockEditor(q){
  const s=q.stock
  return grid(number('stock.w','Lunghezza',s.w)+number('stock.h','Larghezza',s.h)+number('stock.trim','Rifilo per lato',s.trim),3)+
    grid(select('stock.saw','Taglio',s.saw,[['tsc','Sega a immersione'],['dewalt','Sega da banco'],['mixed','Combinato'],['compact','Banco compatto']])+
      (s.saw==='dewalt'?'':number('stock.tsc','Solco a immersione',s.tsc))+
      (['dewalt','mixed'].includes(s.saw)?number('stock.dewalt','Solco al banco',s.dewalt):'')+
      (s.saw==='compact'?number('stock.csc','Solco al banco',s.csc)+number('stock.cscFence','Guida parallela',s.cscFence)+number('stock.cscCross','Taglio trasversale',s.cscCross):''))+
    note('Formato utile '+fmt(s.w-2*s.trim)+' × '+fmt(s.h-2*s.trim)+' mm. Le schiene divise per vani si dividono solo sugli appoggi. Un formato specifico assegnato al pezzo ha la precedenza.')
}
function caseEditor(q,one){
  return grid(fits(q,'topFit','Cielo')+(floorSides(q)?select('bottomFit','Fondo','between',fit,true):fits(q,'bottomFit','Fondo')))+
    note(floorSides(q)?'I fianchi a terra racchiudono il fondo.':'Il fondo è il pannello orizzontale in basso. La schiena è il pannello verticale sul retro.')+
    (q.rows||one?'':grid(switchRow('fixed','Ripiani fissi',q.fixed,!!q.smartBack)))+
    (q.smartBack&&!one?note('Le schiene per gruppi richiedono ripiani fissi.'):'')
}
export function edgeEditor(q,plain=false){
  const pairs=mitreOptions(q)
  return pairs.length?(plain?(_,html)=>html:extra)('Spigoli a 45° · '+(q.mitres?.length||0)+' selezionate',grid(pairs.map(x=>toggle('mitre.'+x.key,x.label,q.mitres?.includes(x.key))).join(''))+
    note('Gli spigoli a 45° sono esclusi dalle mortase a squadra.')):''
}
const reinforcement=(z,s)=>extra('Traversi di rinforzo',grid(select('supports.mode','Traversi di rinforzo',s.mode,supportModes)+
  (s.mode==='uniform'?number('supports.count','Quantità',s.count,'pz'):'')+
  (s.mode==='manual'?input('supports.centers','Centri da sinistra in mm',s.centers.map(fmt).join(' ')):'')+
  (z.rails>2?select('plinth.short','Posizione',z.short,shortModes):'')))
// Con i fianchi a terra il telaio non c'è più: restano le traverse tra i
// fianchi. Rientri laterali e giunto al fondo restano salvati per il ritorno
// allo zoccolo, ma qui non agiscono e non si mostrano.
function floorRails(q){
  const z=q.plinth||plinthDefaults(),s=q.supports||supportDefaults(),h=z.rails===1,flush=z.mode==='flush'
  const joints=q.method==='domino'&&q.baseDomino!==false
  return grid(select('plinth.rails','Numero di traverse',z.rails,[[1,'1 centrale'],...[2,3,4,5,6].map(n=>[n,n+' traverse'])])+
      (h?'':select('plinth.mode','Traversa frontale',z.mode,[['inset','Arretrata'],['flush','A filo dei fianchi']])),1)+
    (h?'':grid((flush?'':number('plinth.front','Frontale arretrata di',z.front))+
      number(flush?'plinth.flushRear':'plinth.rear','Posteriore arretrata di',flush?z.flushRear??0:z.rear)))+
    grid(toggle('baseDomino','DOMINO nelle traverse',q.baseDomino!==false)+
      (joints?select('plinth.floorJoint','Fissaggio delle traverse',z.floorJoint||'sides',railFixings):''))+
    (h?plinthScheme(q)+note('Una traversa centrale, a metà profondità: non ha rientri né traversi di rinforzo.'):reinforcement(z,s))+
    note('Il fondo sta tra i fianchi, a '+mm(q.base)+' da terra. I rientri laterali dello zoccolo non servono: le traverse vanno da fianco a fianco'+
      (joints&&z.floorJoint==='bottom'?' e si fissano sotto il fondo.':'.'))
}
function plinth(q,locked,one){
  const z=q.plinth||plinthDefaults(),s=q.supports||supportDefaults()
  if(one&&floorSides(q))return floorRails(q)
  return (one?'':grid(toggle('baseOn','Con zoccolo',q.base>0)+(q.base?number('base','Altezza zoccolo',q.base):''))+
    (locked||q.builtin?.kind==='dishwasher'?note('Altezza totale vincolata. La cassa si adatta allo zoccolo.'):
      toggle('keepHeight','Blocca altezza totale',!!q.keepHeight)+
      note((q.keepHeight?'Altezza totale fissa':'La cassa si sposta con lo zoccolo')+' · totale '+mm(q.h)+' · cassa '+mm(round(q.h-q.base)))))+
    (q.base?grid((one?'':toggle('floorSides','Fianchi a terra',q.floorSides))+toggle('baseDomino','DOMINO nello zoccolo',q.baseDomino!==false)+
      (!q.floorSides&&q.baseDomino!==false?toggle('baseToBottom',z.rails===1?'Fissa la traversa al fondo':'Fissa le traverse al fondo',q.baseToBottom):''))+
      grid(plinthFields(q,{select,field}))+
      (z.rails!==1?reinforcement(z,s):''):
      note('Il mobile appoggia direttamente a terra o può essere sospeso.'))
}
function boardDepth(m,id,owner,index,key){
  const piece=m.parts.find(o=>o.id===id)
  return inherit('boardDepth.'+id,'Profondità',owner[key]?.[index],piece?.maxDepth??piece?.size[2]??m.innerD)
}
function shelfEditor(q,i,m){
  const owner=q.rows||q.bays[i],n=q.rows?q.rows.bands.length-1:owner.n,levels=q.rows?rowLevels(q):spreadHeight(q,owner)
  const single=q.rows||q.bays.length===1
  const field=q.rows?'rows':'shelves.'+i
  return grid((single?'':bayOptions(q,i))+select(field,'Numero di ripiani',n,list(0,12)))+
    (n?'<div class="boardList">'+levels.map((h,j)=>{
      const code='R'+(q.rows?1:i+1)+'.'+(j+1)
      return '<div class="boardRow depthRow"><strong>'+code+'</strong>'+number('board.'+code,'Quota dal fondo',h)+
        boardDepth(m,code,owner,j,'shelfDepth')+inherit('thickness.'+code,'Spessore',owner.shelfT?.[j],q.t)+
        number('shelfLoad.'+(q.rows?0:i)+'.'+j,'Carico',owner.loads?.[j],'kg',fmt(q.load.kg))+'</div>'
    }).join('')+'</div>'+
      (owner.levels.length?cmd('equalHeights','Distribuisci in modo uniforme','data-value="'+i+'"','reset'):'')+
      note('Le quote vanno dalla faccia superiore del fondo al bordo inferiore del ripiano. La profondità parte dal retro del ripiano. Lascia il campo vuoto per seguire il vano. Anche spessore e carico seguono i valori generali se vuoti.'):
      note(q.rows?'Una fila alta quanto il mobile.':'Il vano è libero per tutta l’altezza.'))+
    (single?'':note('Seleziona un altro vano qui sopra per regolarne i ripiani.'))
}
function widths(q,row,m){
  const band=q.rows?q.rows.bands[row]:q,count=q.rows?band.count:q.bays.length
  const start=q.rows?q.rows.bands.slice(0,row).reduce((s,b)=>s+b.count,0):0
  const widths=spreadWidth(q,count,band)
  return '<div class="boardList">'+widths.map((w,j)=>{
    const id='D'+(start+j+1),last=j===count-1
    return '<div class="boardRow widths"><strong>Vano '+(j+1)+'</strong>'+
      number('board.'+id,last?'Luce residua':'Luce netta',w,'mm','',last)+
      (!last?inherit('thickness.'+id,id+' · spessore',band.dividerT?.[j],q.t)+boardDepth(m,id,band,j,'dividerDepth'):'')+'</div>'
  }).join('')+'</div>'+
  (band.widths.length?cmd('equalWidths','Larghezze uniformi','data-value="'+row+'"','reset'):'')+
  (count>1?note('Da sinistra a destra. La larghezza residua si aggiorna da sola. Lascia vuoti spessore e profondità dei divisori per seguire la cassa.'):'')
}
function columns(q,row,m){
  const levels=rowLevels(q),count=q.rows.bands.length
  const rows=q.rows.bands.map((b,i)=>{
    const h=round((i<count-1?levels[i]:q.h-q.base-2*q.t)-(i?levels[i-1]+shelfT(q,q.rows,i-1):0))
    return '<div class="columnBand">'+select('band.'+i,'Fila '+(i+1)+(i===0?' · in basso':i===count-1?' · in alto':''),b.count,list(1,6).map(([v])=>[v,formatCount(v,'vano','vani')]))+
      '<div><span>Altezza utile</span><b>'+mm(h)+'</b></div>'+cmd('pickRow','Larghezze','aria-pressed="'+(i===row)+'" data-value="'+i+'"','ruler')+'</div>'
  })
  return note('La fila 1 è in basso. Un solo vano lascia tutta la larghezza libera.')+
    '<div class="columnBands">'+rows.reverse().join('')+'</div>'+group('Fila '+(row+1)+' · larghezze e divisori',widths(q,row,m))
}
function faces(q){
  const poses=new Set(q.bays.flatMap(b=>[b.fronts?.door||'overlay',b.fronts?.drawer||'overlay']))
  const pose=poses.size===1?[...poses][0]:'varied'
  return choice('mode','individual','Ante, cassetti e vani aperti','Scegli separatamente cosa montare tra i ripiani.',!q.sliding)+
    choice('mode','sliding','Ante scorrevoli','Con listelli, binari incassati o piste nel legno.',!!q.sliding)+
    grid(inherit('frontT','Spessore ante',q.frontT,q.t)+number('gap','Fuga tra i frontali',q.gap))+
    (!q.sliding?select('pose','Posa predefinita',pose,[...(pose==='varied'?[['varied','Diversa per vano']]:[]),['overlay','Sovrapposti'],['inset','A filo']]):'')+
    note(!q.sliding&&hasFaces(q)?'Le scorrevoli sostituiscono le ante e le pile di cassetti nella bozza. Puoi tornare alla scelta iniziale.':'Se lo spessore è vuoto, le ante seguono quello della scocca.')
}
function slides(q,m){
  const r={...trackDefaults(),...q.sliding},routed=r.system!=='strips'
  return grid(select('sliding.system','Sistema di guida',r.system,slideSystems)+select('sliding.count','Numero di ante',r.count,list(1,3))+
    (r.count>1?select('sliding.active','Anta da aprire',r.active,list(0,r.count-1).map(([v])=>[v,'Anta '+(v+1)])):'')+
    (r.count===1||r.count===3&&r.active===1?select('sliding.way','Apertura',r.way,[[1,'A destra'],[-1,'A sinistra']]):''))+
    grid(number('sliding.depth','Dal fronte',r.depth)+number('sliding.strip',routed?'Spazio tra piste':'Spessore listello',r.strip)+
      (r.count>1?number('sliding.overlap','Sormonto',r.overlap):'')+
      (routed?number('sliding.lowCut','Cava sul fondo',r.lowCut)+number('sliding.highCut','Cava sul cielo',r.highCut)+
        (r.system==='rail'?number('sliding.railW','Larghezza sede',r.railW):''):number('sliding.lip','Altezza listello',r.lip)),3)+
    extra('Giochi e fermi',grid(number('sliding.play','Gioco in pista',r.play)+number('sliding.stop','Margine al fermo',r.stop)+
      number('sliding.low','Luce inferiore',r.low)+number('sliding.high','Luce superiore',r.high)))+
    (m.sliding?note(esc(m.sliding.text)):'')+note(r.system==='rail'?'Le cave definiscono la sede del binario. Verifica il profilo reale e i giochi prima di fresare.':'Verifica pattini, fermi, antisgancio e portata sul sistema scelto.')
}
function drawers(q,i,m){
  const r=q.bays[i].drawers,k='box.'+i+'.',ids=drawerBays(q)
  return (ids.length>1?bayOptions(q,i,ids):note(bayTitle(q,i)))+
    grid(number(k+'depth','Profondità cassa',r.depth)+number(k+'height','Altezza sponda',r.height))+
    note('Con 0 l’altezza e la profondità sono automatiche.'+(q.bays[i].sideHeights?.length?' Alcune sponde sono personalizzate. Cambiare l’altezza qui la imposta su tutti i cassetti del vano.':''))+
    drawerElevation(m,m.drawers.filter(d=>d.bay===i))+
    grid(inherit('drawerFrontT','Frontale esterno',q.drawerFrontT,q.frontT||q.t)+number(k+'sideT','Spessore sponde',r.sideT)+
      inherit(k+'innerT','Controfrontale',r.innerT,r.sideT)+inherit(k+'rearT','Retro',r.rearT,r.sideT)+
      number(k+'floorT','Fondo cassetto',r.floorT),3)+
    grid((r.concealed?'':select(k+'floorMount','Posa del fondo',r.floorMount||'applied',floorMounts))+
      select(k+'boxJoint','Assemblaggio cassa',r.boxJoint||'manual',boxJoints)+
      (!r.concealed&&r.floorMount==='inside'?number(k+'floorRise','Rialzo del fondo',r.floorRise||0):''))+
    extra('Giochi della cassa',grid(
      number(k+'under','Gioco inferiore',r.under)+number(k+'over','Gioco superiore',r.over)+number(k+'rear','Spazio sul retro',r.rear)))+
    (r.concealed?note('La guida a scomparsa richiede il fondo interno rialzato di '+mm(r.concealed.rise)+'.'):'')+
    note('Il frontale esterno vale per tutti i cassetti. Le altre quote valgono per il vano selezionato. Se vuoti, retro e controfrontale seguono le sponde. L’assemblaggio è annotato senza fori presunti.')
}

function gripEditor(q,m,one){
  const s=q.recess,n=m.parts.filter(o=>o.recess).length
  let html=grid(select('grip','Maniglie e prese',gripChoice(q),gripOptions(q))+(one?'':number('gap','Fuga tra i frontali',q.gap)))
  if(!s)return html+note('Verifica la corsa in apertura e lo spazio necessario alle maniglie.')
  const lip=s.type==='lip'
  html+=grid(select('recess.scope','Applica a',s.scope,[['all','Tutti i frontali'],['door','Solo ante'],['drawerFace','Solo cassetti']])+
    select('recess.orient','Orientamento',s.orient,[['auto','Automatico'],['horizontal','Orizzontale'],lip?['bottom','In basso']:['vertical','Verticale']]))+
    grid((lip||s.type==='round'?'':number('recess.length','Lunghezza',s.length))+
      number('recess.width',s.type==='round'?'Diametro':'Larghezza',s.width)+
      (lip?'':number('recess.edge','Dalla costa',s.edge)+number('recess.shift','Spostamento',s.shift)+
        (['pocket','tray'].includes(s.type)?number('recess.depth','Profondità',s.depth):'')),3)
  return html+(m.recessIssues?.length?alertText(m.recessIssues[0]):note(formatCount(n,'presa fresata','prese fresate')+(['pocket','tray'].includes(s.type)?' · il profilo si allarga di 6 mm per lato dietro il bordo.':' · controlla la corsa in apertura.')))
}
// I tre livelli si provano sul progetto intero. Il calcolo si ripete solo
// quando cambia il file: il livello attivo riusa il modello già pronto.
const levelCache=new WeakMap()
function levelPreviews(file,model){
  if(!levelCache.has(file))levelCache.set(file,clampLevels.map(([key])=>{
    if(key===file.clamping&&!file.jointPattern)return clampSummary(file,model)
    try{
      const draft={...file,clamping:key}
      delete draft.jointPattern
      return clampSummary(file,draft.modules?assemble(readKitchen(draft)).model:design(readProject(draft)))
    }catch{return null}
  }))
  return levelCache.get(file)
}
const woodText=list=>list.reduce((n,o)=>n+o.n,0)+(list.length===1?' da '+list[0].label+' mm':' · '+inventoryText(list)+' mm')
// Numeri e serraggio nel titolo della sezione, senza aprirla.
export function jointTitle(file,model){
  const list=model.inventory||[],n=list.reduce((sum,o)=>sum+o.n,0),kits=model.connectors?.groups.length
  const wood=n?formatCount(n,'tassello','tasselli')+(list.length===1?' '+list[0].label:''):'Senza DOMINO'
  return wood+' · '+(kits?clampSummary(file,model).used:names(file.fastening||'manual',fasteningChoices(file)))
}
function clampEditor(file,model){
  if(!clampable(file))return ''
  const rows=levelPreviews(file,model),on=file.jointPattern?'':file.clamping
  return '<div class="puLevels" role="group" aria-label="Quanto serrare">'+clampLevels.map(([key,name],i)=>
    '<button type="button" class="puLevel" data-do="clamping" data-value="'+key+'" aria-pressed="'+(on===key)+'"><b>'+name+'</b>'+
    '<small>'+esc(rows[i]?rows[i].text:'Non calcolabile con le quote attuali')+(rows[i]?.missing?' · <span class="puWarn">'+formatCount(rows[i].missing,'avviso','avvisi')+'</span>':'')+'</small></button>').join('')+'</div>'+
    note(on?clampHelp(on,file):file.jointPattern?'Sequenza personalizzata attiva · '+esc(patternWords(file.jointPattern.layout))+'. Scegli un livello per tornare alla regola.':
      'Oggi un connettore al centro di ogni giunto'+(model.tenons?.length?', accanto ai tasselli in legno: restano tutti':'')+'. Scegli un livello per serrare solo dove serve.')
}
function jointSummary(file,model){
  const s=clampSummary(file,model),list=model.inventory||[]
  return kv([['Connettori di serraggio',s.kits?s.clamps+(s.cost||s.note?' · '+[s.cost?fmt(s.cost)+' CHF':'',s.note].filter(Boolean).join(' + '):''):'Nessuno'],
    list.length?['Tasselli di allineamento'+(dryFit(file)?' a secco':''),woodText(list)]:null])
}
function jointEditor(q,m,file,one,whole=m){
  const d=q.domino,xl=d.machine==='xl',back=q.smartBack?smartGroups(q).some(g=>g.kind==='domino'):dominoMode(q.backMode)
  const auto=d.mode==='auto'||q.method==='none',on=q.method==='domino'||back
  const local=Object.keys(file.fastenerOverrides||{}).length
  return grid(select('method','Giunti della scocca',q.method,[['domino','DOMINO'],['none','Senza DOMINO']])+
    (on?select('domino.machine','Fresatrice',d.machine,[['domino','DF 500'],['xl','DF 700 XL']]):''))+
    (q.family?'':(cam=>grid(select('common.fastening',file.modules?'Serraggio della composizione':'Serraggio',file.fastening||'manual',fasteningChoices(file))+cam,cam?1:2))(camFields(file,(k,...args)=>select('common.'+k,...args)))+
      (one?clampEditor(file,whole):'')+note(fasteningHelp(file))+
      (one?'<div class="puActions"><button type="button" class="decisionCmd" data-act="editJoints">'+icon('joint',16)+'Serraggio per singolo giunto</button>'+
        (local?'<span class="puOutside">'+formatCount(local,'giunto fuori regola','giunti fuori regola')+'</span>':'')+'</div>':''))+
    (back?note('Le schiene a DOMINO mantengono la scelta automatica, anche con la scocca senza tasselli.'):'')+
    (on?grid((q.method==='none'?'':select('domino.mode','Tasselli scocca',d.mode,[['auto','Automatici'],['manual','Manuali']]))+
      select('domino.wood','Legno del tassello',d.wood,[['beech','Faggio'],['sipo','Sipo']])+
      (auto?number('domino.pitch','Interasse massimo',d.pitch)+number('domino.step','Fascia di carico',d.step,'kg'):
        select('domino.size','Tassello',d.size,sizesFor(d).map(o=>[o.key,o.label]))+select('count','Per giunto',q.count,list(2,12))))+
      extra('Tracciatura e frese disponibili',grid(number('margin','Primo centro dal bordo',q.margin)+
        select('domino.depthMode','Ripartizione affondi',d.depthMode||'balanced',depthChoices)+
        select('domino.locating','Riferimento lungo la fila',d.locating||'stops',locatingChoices)+
        select('domino.reference','Asse in costa',d.reference,[['center','Centrato'],['low','10 dal riferimento'],['high','10 dal lato opposto']])+
        select('domino.fit','Gioco',d.fit,[['tight','Preciso'],['play',xl?'3 mm':'6 mm'],...(!xl?[['wide','10 mm']]:[])]))+
        '<div class="decisionBits">'+(xl?xlDiameters:diameters).map(a=>toggle('domino.'+(xl?'xl':'bit')+a,'Ø '+a,d[(xl?'xl':'bit')+a])).join('')+'</div>'+
        note('Mantieni solo le frese disponibili per la '+machineFor(d)+'.')):'')+
    (q.family?'':one?jointSummary(file,whole):m.inventory?.length?note('Proposta · '+esc(inventoryText(m.inventory))+' mm'):'')+
    (one?'':endChoices(q,true)+edgeEditor(q))+(q.corrections&&!one?cmd('clearCorrections','Rimuovi correzioni locali','','reset'):'')
}
function conflicts(q,m,options,applied,spots=[]){
  const blocked=m.issues||[],local=q.corrections
  // Ogni interferenza si può guardare nel modello, con i soli pezzi coinvolti.
  const seen=spots.length?'<ul class="puProblems">'+spots.map(o=>'<li><span>'+esc(o.text)+'</span><span class="puActions">'+
    '<button type="button" class="decisionCmd" data-act="showConflict" data-spot="'+o.spot+'">'+icon('search',16)+'Mostra nel modello</button>'+
    (o.move?'<button type="button" class="decisionCmd" data-act="solveConflict" data-spot="'+o.spot+'">'+icon('edit',16)+'Sposta il tassello a mano</button>':'')+'</span></li>').join('')+'</ul>':''
  const labels=[...new Set((m.clashes||[]).map(c=>c.edge+' → '+c.face+' · '+(c.route.type==='track'?'pista ':'cava ')+c.route.source+' sulla faccia '+c.route.face))]
  const message=labels.length?labels:blocked
  const others=blocked.filter(t=>!(m.dominoConflicts||[]).some(o=>o.text.split('Rivedi')[0]===t.split(/Rivedi|Prova/)[0]))
  let html=seen?seen+(others.length?extra('Altri controlli · '+others.length,others.map(t=>note(esc(t))).join('')):''):(message.length?alertText(message[0])+(message.length>1?extra('Altri controlli · '+(message.length-1),message.slice(1).map(t=>note(esc(t))).join('')):''):
    note('Nessuna interferenza rilevata con le quote attuali.'))
  if(applied)html+='<div class="decisionApplied">'+icon('check')+esc(applied)+'</div>'+cmd('revertFix','Annulla modifica','','back')+note('La distanza fra gli scavi è una misura geometrica. Controlla tenuta, gioco e accesso dell’utensile con una prova su scarto.')
  if(local)html+=extra('Quote locali attive',kv([...Object.entries(local.depths||{}).map(([k,v])=>[k,'Profondità '+mm(v)]),
    ...Object.entries(local.joints||{}).map(([k,v])=>[k,v.size.replace('x',' × ')+' · asse '+mm(v.at)+' · costa '+mm(v.edge)+' · faccia '+mm(v.face)])])+cmd('clearCorrections','Rimuovi correzioni locali','','reset'))
  if(options.length)html+=group('Scegli una modifica',options.map(o=>choice('fix',o.key,o.label,o.details?.join(' · ')||inventoryText(o.inventory))).join(''))+
    note('Ogni proposta è verificata sul modello completo. Controlla resistenza, accesso della macchina e accoppiamento su scarto.')
  else if(blocked.length)html+=note(spots.some(o=>o.move)?'Nessuna modifica automatica libera tutte le sedi. Sposta a mano un tassello, oppure rivedi spessori, rientro o posa. La tracciatura resta sospesa.':
    'Nessuna modifica automatica libera tutte le sedi. Rivedi gli spessori, il rientro o il sistema di posa. La tracciatura resta sospesa.')
  return html
}
function coverEditor(file,guided){
  const c=file.cover||defaultCover('none'),on=c.mode!=='none'
  const bases=file.modules.flatMap((a,i)=>a.q.base&&!isWall(a.type)&&!a.rise&&!a.q.family&&a.q.builtin?.kind!=='dishwasher'?[[moduleCode(i),a.q]]:[])
  const down=bases.filter(([,q])=>q.floorSides),floor=down.length>0,mixed=floor&&down.length<bases.length
  const codes=list=>list.map(([id])=>id).join(', ')
  // Con basi miste ogni fascia sarebbe rifiutata: prima si sceglie lo stesso appoggio per tutte.
  const modes=Object.entries(coverNames).filter(([k])=>k===c.mode||!mixed&&(!floor||k==='none'||k==='front'))
  const seat=floor&&!mixed&&(c.split||'single')==='single'&&bases.length>1?seatPreview(c,down.map(([,q])=>q)):null
  const size=s=>fmt(s.depth)+' × '+fmt(s.height)+' mm'+(s.rise?', a '+fmt(s.rise)+' mm da terra':', fino a terra')
  return grid(select('cover.mode','Coprizoccolo',c.mode,modes)+
    (!on?'':select('cover.align','Posa',c.align||'frame',Object.entries(coverAlign))+
      (floor?select('cover.split','Tra i fianchi',c.split||'single',Object.entries(coverSplit)):'')+
      number('cover.t','Spessore',c.t)+number('cover.clear','Luce da terra',c.clear)+
      (file.modules.some(a=>a.q.builtin?.kind==='dishwasher')?number('cover.toe','Rientro',c.toe)+number('cover.toeH','Altezza rientro',c.toeH):'')),on?2:1)+
    (mixed?alertText(codes(down)+' con i fianchi a terra, '+codes(bases.filter(([,q])=>!q.floorSides))+' sullo zoccolo. Il coprizoccolo chiede lo stesso appoggio per tutte le basi.')+
      (guided?'<div class="puActions">'+cmd('allSupport','Porta a terra i fianchi di tutte le basi','data-value="sides"','down')+cmd('allSupport','Riporta tutte le basi sullo zoccolo','data-value="plinth"','reset')+'</div>':''):'')+
    (floor&&!mixed?note('Con i fianchi a terra il coprizoccolo è solo frontale, tra i due fianchi esterni.'+
      (c.wide?' Tornando allo zoccolo torna «'+coverNames[c.wide]+'».':'')):'')+
    (seat?kv([['Scasso su ogni fianco interno',size(seat)],
      ...(on&&c.align==='flush'?[]:[['Con posa «'+coverAlign.flush+'»',size(seatPreview({...c,align:'flush'},down.map(([,q])=>q)))]])])+
      note('Profondità × altezza. Sotto i 10 mm di luce da terra lo scasso scende fino a terra: un piede più basso si spezzerebbe. «'+coverSplit.split+'» non chiede scassi.'):'')+
    (on?note(c.align==='flush'?'Rientro del telaio '+fmt(c.t)+' mm.':'«'+coverAlign.flush+'» adatta il telaio allo spessore della fascia.'):'')
}
function moduleEditor(file,index){
  const a=file.modules[index],wall=isWall(a.type),q=a.q
  return grid(number('module.space','Distanza dal precedente',a.space)+
    (wall?number('common.level','Quota dei pensili',file.level):
      number('module.out','Distanza dal retro',a.out||0)+
      (!q.base?number('module.rise','Da terra',a.rise||0):'')+
      (!q.builtin?select('module.side','Fila',a.side||'front',[['front','Anteriore'],['rear','Posteriore']]):'')))+
    note('Il selettore in alto cambia il modulo da regolare. Gli altri conservano le loro impostazioni.')+
    extra('Moduli della composizione',file.modules.map((a,i)=>'<div class="moduleLine">'+
      '<b>'+moduleCode(i)+' · '+esc(moduleTypes[a.type].label)+'</b><span>'+[a.q.w,a.q.h,a.q.d].map(fmt).join(' × ')+'</span>'+
      cmd('duplicate','Duplica','data-value="'+i+'"'+(file.modules.length>=24?' disabled':''))+
      cmd('removeModule','Rimuovi','data-value="'+i+'"'+(file.modules.length===1?' disabled':''))+'</div>').join('')+
      grid(select('addType','Tipo di modulo','base',Object.entries(moduleTypes).map(([k,a])=>[k,a.label]))+cmd('addModule','Aggiungi modulo',file.modules.length>=24?'disabled':'','plus')))
}
function topEditor(file){
  const s=file.island
  const link=canLinkTop(file)?toggle('linkTop',file.tops?.length?'Collega PT1 alle basi a terra':'Aggiungi un piano collegato alle basi',!!s):''
  const fixed=s?grid(toggle('island.lock','Mantieni la quota finita di PT1',s.finishedHeight!==undefined)+
      (s.finishedHeight!==undefined?number('island.finishedHeight','Da terra al sopra piano',s.finishedHeight):''))+
    grid(number('island.left','Sbalzo sinistro',s.left)+number('island.right','Sbalzo destro',s.right)+
    number('island.front','Sbalzo davanti',s.front)+number('island.back','Sbalzo dietro',s.back),2)+
    extra('Livello e sedute',grid(select('island.level','Piano',s.level,Object.entries(levelNames))+
      select('island.edge','Lato',s.edge,Object.entries(edgeNames))+number('island.height','Altezza',s.height)+
      number('island.depth','Profondità',s.depth)+number('island.thick','Spessore',s.thick)+
      number('island.offset','Inizio',s.offset)+number('island.length','Lunghezza · 0 per intero',s.length)+
      number('island.wallT','Parete',s.wallT)+number('island.extension','Sporgenza',s.extension)+select('island.mat','Materiale del rialzo',s.mat,matOptions)+
      number('island.pitch','Passo sedute',s.pitch)+
      number('island.knee','Spazio gambe',s.knee)+number('island.seat','Altezza seduta',s.seat))):''
  return link+(!file.tops?.length?note('Il piano è facoltativo. Le sue dimensioni seguono le basi e gli sbalzi impostati.'):'')+(file.tops||[]).map((top,i)=>{
    const key='top.'+i+'.'
    return group('PT'+(i+1),grid(select(key+'mat','Materiale',top.mat,matOptions)+number(key+'t','Spessore',top.t)+
      (s&&i===0?'':number(key+'w','Larghezza',top.w)+number(key+'d','Profondità',top.d)+number(key+'x','Da sinistra',top.x)+
        number(key+'y','Da terra',top.y)+number(key+'wall','Dalla parete',top.wall)))+
      note('Potrai regolare le aperture al passo Fori e scassi del piano.'))
  }).join('')+fixed
}
function builtin(q,articles){
  const b=q.builtin,items=articles.filter(a=>a.raw?.categoria_incastro===b.kind)
  const fields={w:'Larghezza',h:'Altezza',d:'Profondità',opening:'Luce',lift:'Rialzo',brace:'Traversa',
    split:'Divisione frontali',travel:'Corsa',angle:'Angolo',cutW:'Larghezza foro',cutD:'Profondità foro',r:'Raggio',
    front:'Dal fronte',vent:'Uscita aria',ventX:'Spostamento X',ventY:'Spostamento Y'}
  return group(deviceNames[b.kind],(items.length?select('device','Prodotto',b.ref?.id||'',[['','Misure del progetto'],...items.map(a=>[a.id,a.name])]):'')+
    grid((b.link?select('builtin.link','Collegamento',b.link,Object.entries(linkNames)):'')+
      (b.hand?select('builtin.hand','Cerniere',b.hand,[['sx','A sinistra'],['dx','A destra']]):'')+
      (b.doors?select('builtin.doors','Ante',b.doors,list(1,2)):'')+
      Object.entries(fields).filter(([k])=>typeof b[k]==='number').map(([k,n])=>number('builtin.'+k,n,b[k],k==='angle'?'°':'','',!!b.ref&&['w','h','d'].includes(k))).join(''))+
      note('Verifica la dima e le distanze previste dal produttore. I dati dell’articolo si modificano nello Shop.'))
}
export function renderDecision(state){
  const {file,q,m,index,step,ctx,bay,row,groupIndex,options,applied}=state
  switch(step){
    case 'modules':return moduleEditor(file,index)
    case 'tops':return topEditor(file)
    case 'cutouts':return cutoutEditor(state)
    case 'concept':return concept(q)
    case 'sizes':return sizes(q,!!file.island?.finishedHeight&&underTop(ctx.units[index]),state.percorso)
    case 'material':return materialEditor(q,state.percorso)
    case 'stock':return stockEditor(q)
    case 'table':case 'tabletop':case 'volume':{
      let i=0
      return familyFields(q,{field,select,toggle,act:()=>'',section:(_,content)=>i++===Number(step==='tabletop')?grid(content):''})
    }
    case 'case':return caseEditor(q,state.percorso)
    case 'builtin':return builtin(q,state.articles())
    case 'cover':return coverEditor(file,state.percorso)
    case 'plinth':return plinth(q,!!file.island?.finishedHeight&&underTop(ctx.units[index]),state.percorso)
    case 'bands':return shelfEditor(q,0,m)
    case 'columns':return columns(q,row,m)
    case 'shelves':return shelfEditor(q,bay,m)
    case 'bays':return grid(select('bays','Numero di vani',q.bays.length,list(1,6)))+widths(q,0,m)
    case 'smart':return backEditor(q,m,groupIndex,state.percorso)
    case 'faces':return faces(q)
    case 'sliding':return slides(q,m)
    case 'hardware':return (q.bays.length>1?bayOptions(q,bay):'')+'<div id="flowFittings"></div>'
    case 'wall':return '<div id="flowFittings"></div>'
    case 'drawers':return drawers(q,bay,m)
    case 'handles':return gripEditor(q,m,state.percorso)
    case 'joints':return jointEditor(q,m,file,state.percorso,file.modules?ctx.model:m)
    case 'clearance':return conflicts(q,m,options,applied,state.spots)
  }
  return ''
}
export function contextPanel({m,q,step,ctx}){
  if(step==='tops'&&ctx.file.island){
    const t=ctx.file.tops[0]
    return kv([['PT1',[t.w,t.d,t.t].map(fmt).join(' × ')+' mm'],['Quota finita',mm(round(t.y+t.t))],
      ...ctx.units.filter(underTop).map(({id,q})=>[id,'Cassa '+mm(round(q.h-q.base))+' · zoccolo '+mm(q.base)])])
  }
  if(step==='plinth'&&q.base&&!(q.plinth?.rails===1&&floorSides(q)))return '<div class="flowPlinth">'+plinthScheme(q)+'</div>'
  if(step==='joints')return '<div class="flowJointStats">'+kv([['Giunti',m.joints.length],['Tasselli',m.tenons.length],['Mortase',m.mortises.length]])+'</div>'
  return ''
}
