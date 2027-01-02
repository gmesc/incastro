import {supportedWall} from './struttura-comune.js'
import {spotLink} from './avvisi-modello.js'
import {jointLink} from './avvisi-giunti.js'
import {componentBoxes,componentHit} from './componenti.js'
import {directEditor} from './quote3d.js'
import {editContext,dimensionDraft,fileDraft,worldId} from './quote-modello.js'
import {phaseOfPart} from './percorso-unico.js'
import {changePartition,partitionId,partitionInUse} from './interni.js'
import {insideIds} from './battuta.js'
import {meetingDialog} from './battuta-ui.js'
import {partitionSpace} from './interni-ui.js'
import {frontInspector,previewSide} from './frontali-composizione-ui.js'
import {changeFront,doorCount,withoutDoors,frontTargets,bayTarget,finishFronts,editableFronts} from './frontali-composizione.js'
import {zoneAt} from './spazi.js'
import {bayTitle} from './struttura.js'
import {discardCorrections} from './cave.js'
import {positionDialog,patternDialog,islandDialog,coverDialog} from './composizione-ui.js'
import {shareDialog,fuseDialog,integrateDialog,shareName} from './unione-ui.js'
import {underTop,checkTopPositions} from './composizione.js'
import {drawerMotion} from './selezione-frontali.js'
import {measureList,depthBudget,backCaption,backDetail,passField} from './ingombri.js'
import {backOptions,insetOf,backHint,dominoMode} from './schiena.js'
import {sharedSummary,planView} from './viste-composizione.js'
import {slidingDialog,slideButton} from './scorrevoli-ui.js'
import {gripSketchFront} from './scelta-maniglie.js'
import {profileRows} from './tavola-dettagli.js'
import {handlesButton,handlesDialog} from './maniglie-ui.js'
import {groupDialog} from './gruppi-prese-ui.js'
import {detailButton,detailDialog} from './dettagli-ui.js'
import {boreCount} from './aperture.js'
import {openerButton,openerDialog} from './aperture-ui.js'
import {gripDialog} from './prese-ui.js'
import {changeFamily,familyFields,edgeFields,edgeDialog} from './progetti-ui.js'
import {mitreOptions} from './coste.js'
import {documentForSave} from './formato.js'
import {openProject,keepProject,historyDialog} from './runtime/projects.js'
import {storage} from './runtime/storage.js'
import {fitEditor,topEditor} from './editor-cucina.js'
import {cutoutRows} from './piani.js'
import {deviceNames,isCradle,isApplianceDoor} from './incasso.js'
import {chf,cash} from './shop-dati.js'
import {assemblyFrontLinks,moduleTypes as recipes,kitchenPurchases,equippedKitchen,workshopKitchen,kitchenExample,isWall,generateModule,newKitchen,readKitchen,configure,followStack,shellOf,assemble,previewAssembly,kitchenRows,batchDrawings} from './cucina.js'
// Gli esempi di questo menu nascono nel materiale predefinito, come quelli del catalogo.
import {asDefault} from './scelta-mobile.js'
import {fmt,mats,round,floorSides} from './mobile.js'
import {settingLink} from './rinvii.js'
import {setSupport,setPlinth,toggleHeight} from './rinforzi.js'
import {hangingFields,setHanging,isHanging} from './sospensioni.js'
import {floorBottomLabel} from './officina.js'
import {editHardware} from './frontali.js'
import {projection,frontDefaults} from './posa.js'
import {hasFront,frontPart,hardwareRows,ensureHinge} from './ferramenta.js'
import {scene3D} from './scena.js'
import {aimPill} from './modo-puntamento.js'
import {conflictView} from './vista-conflitto.js'
import {drawing} from './tavola.js'
import {standaloneDrawings} from './tavole.js'
import {camSetting,setCam,camFields} from './eccentrici.js'
import {fasteningChoices,fasteningHelp,fasteningText,setFastening} from './serraggio.js'
import {connectorNotice,connectorExport,connectorWarning,cutTitles} from './connettori.js'
import {exportOBJ,encodeCSV} from './scambio.js'
import {kitchenBook,kitchenSheets} from './rapporti.js'
import {passText} from './seghe.js'

const key='incastro.cucina.v1'
function keepStock(q,current){
  q.stock={...current.stock}
  for(const k of ['fence','benchMax','cross'])q.estimate[k]=current.estimate[k]
  return q
}
const fits=[['between','Tra i fianchi'],['cover','Continuo']]
const digits=['w','h','d','base','t','back','n','doors','bays','space','rise','out','level','gap','offset','depth','bit','clearance']
const total=q=>[q.w,q.h,q.d].map(fmt).join(' × ')
const access=(i,active)=>'data-index="'+i+'" aria-pressed="'+(i===active)+'"'
const recipeOptions=Object.entries(recipes).map(([k,r])=>[k,r.label])
const safe=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')

export function kitchenController(ui,app){
  const {field,select,act,section,table,cell,multi,warn}=ui
  const selectK=(k,label,v,choices)=>select('k.'+k,label,v,choices)
  const fieldK=(k,label,v,unit)=>field('k.'+k,label,v,null,unit)
  const toggleK=(k,label,v)=>ui.toggle('k.'+k,label,v)
  const choices=n=>Array.from({length:n+1},(_,i)=>[i,String(i)])
  // Il riferimento scelto (cassa o ingombro) resta anche passando a un altro modulo.
  let measure=''
  const defaultMode=q=>q.family||q.keepHeight?'outer':measure||'shell'
  let file,result,active=0,mode='shell',stored=false,open=false,highlight=true,sheet=0,marked=null
  let pins=false,focused=false,structure=false,selectedBay=0,selectedSpace=0,fitOnOpen=false
  let selection=null
  let viewer,host,direct,frontViewer,spotView,failed=false,cache=null,cacheOpen,editedIndex=-1
  let aperture=0,hideDevices=false,viewerFlags,movePart=''
  // Modo di puntamento del percorso (null fuori dal percorso) e strumento che tinge.
  let aim=null,staleAim=false,pill,paintTool=null,paintCoats=null
  // Spazi scelti per un frontale su più vani: il percorso li dà, la vista li contorna.
  let spotList=[]
  const admits=o=>!aim||aim.mode==='misure'||aim.mode==='vani'&&aim.keep==='interni'&&['shelf','divider','partition'].includes(o.role)
  // Al cambio di modo il pezzo scelto che non gli appartiene si lascia; nel modo
  // «vani» resta il suo vano. Una quota non confermata tiene aperta la scheda.
  function tidyAim(redraw=true){
    staleAim=false
    const part=aim&&selection?.part&&result?.model.parts.find(o=>o.id===selection.part)
    if(!part||admits(part))return false
    if(direct?.pending()){staleAim=true;return false}
    selection=aim.mode==='vani'?{bay:true}:null
    document.querySelector('.km-selected')?.remove()
    if(redraw)render()
    return true
  }
  function setAim(next){
    const keep=aim?.keep
    aim=next
    viewer?.aim(next?.mode,next?.keep)
    pill?.show(next)
    // Il contorno del vano scelto segue il modo: intero negli Interni, lo spazio altrove.
    // Il ridisegno rifà la scheda della quota: una bozza scritta e non confermata si riprova sul modello nuovo.
    if(result&&(tidyAim(false)||keep!==next?.keep))direct?direct.keeping(render):render()
  }
  const past=[],future=[]
  const snapshot=()=>({file,active,mode,editedIndex})
  function ensure(){
    if(!file){
      file=openProject(key,readKitchen)
      stored=!!file
      file??={...newKitchen(app.current()),fastening:app.current().method==='none'?'manual':'domino'}
    }
    result??=assemble(file)
    return result
  }
  function restore(state,prepared=null,repaint=true){
    if(active!==state.active)selection=null
    ;({file,active,mode,editedIndex}=state)
    result=prepared;sheet=0;ensure()
    if(movePart&&(!selection?.part||!result.model.parts.some(o=>o.id===movePart&&o.drawer))){movePart='';aperture=0}
    stored=keepProject(key,file)
    if(repaint)app.paint()
  }
  function commit(next,index=active,display=mode,editing=editedIndex,repaint=true,opening=false){
    const clean=readKitchen(next)
    if(!opening)checkTopPositions(clean,file,isWall)
    for(const {q} of clean.modules.slice(1))keepStock(q,clean.modules[0].q)
    if(file&&JSON.stringify(clean)===JSON.stringify(file)){
      // Cambiare modulo o riferimento delle misure non è una modifica del progetto.
      if(active!==index){active=index;selection=null}
      mode=display
      if(repaint)app.paint()
      return
    }
    const ready=assemble(clean)
    marked=null
    if(file){past.push(snapshot());if(past.length>60)past.shift()}
    future.length=0
    restore({file:clean,active:index,mode:display,editedIndex:editing},ready,repaint)
  }
  function withHandles(updated){
    const next=structuredClone(file)
    for(const row of updated)next.modules[row.index].q=row.q
    return next
  }
  function positionHandles(seed,placement){
    const api={...app,previewHandles:updated=>assemble(withHandles(updated))}
    groupDialog(api,result.units,placement?.index??active,placement?.bay??selectedBay,
      updated=>commit(withHandles(updated)),seed,placement)
  }
  function opening(opts={}){
    const src={...ensure(),file},part=selection?.part&&src.units[active].model.parts.find(o=>worldId(src.units[active],o.id)===selection.part)
    const api={...app,front:()=>hardware({dataset:{bay:selectedBay}})}
    openerDialog(api,src,(next,index,o)=>{
      selectedBay=o.bay;selectedSpace=o.space;aperture=0;movePart='';open=false
      if(focused)selection={part:worldId(src.units[index],o.id)}
      commit(next,index,index===active?mode:defaultMode(next.modules[index].q))
      if(focused&&!selection)selectVano(index,o.bay,o.space,{part:worldId(src.units[index],o.id)})
    },{index:active,bay:selectedBay,target:part?.id,...opts})
  }
  function showDetails(wheels=false,handles=false){
    detailDialog(app,file.modules[active].q,q=>{
      const next=structuredClone(file)
      next.modules[active].q=q
      commit(followStack(next,result,active))
    },result.units[active].model.parts.find(o=>worldId(result.units[active],o.id)===selection?.part)?.id||'',{group:positionHandles,wheels,handles,opening})
  }
  const given=(b,key,fallback=-1)=>b?.dataset?.[key]===undefined?fallback:+b.dataset[key]
  function apply(fn){
    try{fn()}catch(e){app.notify(e.message);app.fields()}
  }
  function undo(redo){
    const src=redo?future:past
    if(!src.length)return
    ;(redo?past:future).push(snapshot());restore(src.pop())
  }
  function selectVano(index,bay=0,space=0,{inspect=false,editStructure=structure,part,key}={}){
    if(!result.units[index])return
    const q=result.units[index].q
    if(index!==active)mode=defaultMode(q)
    active=index
    selectedBay=q.bays[bay]?bay:0
    selectedSpace=space<=q.bays[selectedBay]?.n?space:0
    structure=editStructure
    selection=part?{part,key}:structure?null:{bay:true}
    app.paint()
    if(inspect){
      document.getElementById('settings').scrollTop=0
      app.inspect()
    }
  }
  function showModel(on=true,editStructure=false){
    ensure()
    focused=on
    structure=editStructure
    selection=null
    if(on){
      const o=result.units[active].model.parts.find(p=>p.role==='door'||p.role==='drawerFace')
      selectedBay=o?.bay??0;selectedSpace=o?.space??0
      open=false;aperture=0;movePart='';mode=defaultMode(result.units[active].q);fitOnOpen=true
      cache=null
    }
    app.enter()
    document.getElementById('settings').scrollTop=0
    document.getElementById('work').scrollTop=0
  }
  function frontChange(key,value){
    const next=structuredClone(file),entry=next.modules[active]
    entry.q=changeFront(entry.q,selectedBay,selectedSpace,key,value,!!file.sharedPanels,mode)
    assemblyFrontLinks(next,file.modules[active].q,active)
    selection={bay:true}
    open=false;aperture=0;movePart=''
    commit(next)
  }
  function configured(entry,k,value){
    if(digits.includes(k))value=Number(value)
    if(k==='fixed')value=!!Number(value)
    if(k==='hasBase'){k='base';value=toggleHeight(entry.q,value)}
    const support=k.startsWith('supports.'),mount=k.startsWith('hanging.'),base=k.startsWith('plinth.')
    if(base){discardCorrections(entry.q,k);setPlinth(entry.q,k.slice(7),value)}
    if(support)setSupport(entry.q,k.slice(9),value)
    if(mount)setHanging(entry.q,k.slice(8),value)
    const params=base||support||mount?{}:['offset','depth','bit','clearance'].includes(k)?{groove:{[k]:value}}:{[k]:value}
    const locked=file.island?.finishedHeight&&underTop(result.units[active])
    const updated=configure(entry,params,locked&&k==='base'?'outer':mode)
    if(k==='doors'&&value)for(const b of updated.q.bays)ensureHinge(b)
    return updated
  }
  function change(k,value){
    apply(()=>{
      if(k==='module')return selectVano(+value)
      if(k==='bay')return selectVano(active,+value)
      if(k==='spaceIndex')return selectVano(active,selectedBay,+value)
      if(k.startsWith('front.'))return frontChange(k.slice(6),k==='front.count'?+value:value)
      if(k==='mode'){mode=value;app.fields();selectQuote();return}
      if(camSetting(k))return commit(setCam(structuredClone(file),k,value))
      if(k==='fastening')return commit(setFastening(structuredClone(file),value))
      if(k==='level'){commit({...file,[k]:value});return}
      const next=structuredClone(file),entry=next.modules[active]
      if(k.startsWith('table.')||k.startsWith('volume.')){
        const key=k.split('.')[1]
        if(typeof entry.q.table?.[key]==='number')value=Number(value)
        changeFamily(entry.q,k,value)
        if(entry.q.mitres?.length&&['table.legs','volume.faces','volume.opening','volume.lid'].includes(k)){
          const valid=new Set(mitreOptions(entry.q).map(o=>o.key))
          entry.q.mitres=entry.q.mitres.filter(key=>valid.has(key))
        }
        commit(next)
        return
      }
      if(k==='type'){
        next.modules[active]={...entry,...generateModule(value,entry.q),space:entry.space}
        if(isWall(value)||next.modules[active].q.builtin)delete next.modules[active].side
        if(isWall(value)){delete next.modules[active].out;delete next.modules[active].rise}
        commit(followStack(next,result,active),active,defaultMode(next.modules[active].q),-1)
        return
      }
      next.modules[active]=configured(entry,k,value)
      if(['n','bays','doors'].includes(k))assemblyFrontLinks(next,file.modules[active].q,active)
      const changed=file.modules[active].q.corrections&&!next.modules[active].q.corrections
      commit(followStack(next,result,active))
      if(changed)app.notify('Quote cambiate. Giunti e cave ricalcolati senza le precedenti correzioni locali.')
    })
  }
  function hardware(button,source){
    const index=+button.dataset.bay,q=source?.bays?source:file.modules[active].q,d=shellOf(q).d
    const edit=structuredClone(q)
    if(file.sharedPanels)for(const b of edit.bays){
      b.fronts={...frontDefaults(),...b.fronts}
      if(!b.drawers)b.fronts.drawer='inset'
      if(!b.doors)b.fronts.door='inset'
    }
    editHardware(edit,index,app.modal,(next,_,bay,space)=>{
      const draft=structuredClone(file)
      draft.modules[active].q=finishFronts(q,next)
      assemblyFrontLinks(draft,q,active)
      if(focused){
        selectedBay=bay??index;selectedSpace=Math.max(0,space??0)
        selection=structure?null:{bay:true}
        open=false;aperture=0;movePart=''
      }
      try{commit(draft);app.close()}catch(e){app.notify(e.message)}
    },next=>{if(mode==='shell')next.d=round(d+projection(next))},button.dataset.pensile?'wall':'edit',button.dataset.space===undefined?undefined:+button.dataset.space,false,app.articles,button.dataset.focusField,focused&&!structure&&editableFronts(q))
  }
  function positionFields(u){
    return section('Posizione',fieldK('space','Spazio a sinistra',u.space)+
      (u.wall?'':(!u.q.builtin?selectK('side','Fila',u.side||'front',[['front','Fronte'],['rear','Retro · ruota 180°']]):'')+
        fieldK('out','Distacco dal dorso',u.out||0)+(!u.q.base?fieldK('rise','Quota da terra',u.rise||0):''))+
      fieldK('level','Base dei pensili',file.level)+
      (file.sharedPanels?.joined?'<p class="note">Struttura integrata. Regola zoccolo e fascia per tutte le basi da Zoccolo e coprizoccolo.</p>':file.sharedPanels?'<p class="note">Fianco in comune. Con spazio zero le casse della stessa fila condividono un fianco. Per il ripiano comune imposta la quota della faccia inferiore del cielo sottostante. Ogni pannello comune si conta una volta nella composizione.</p>':
      '<p class="note">Spazio e quota si misurano da sinistra e dal pavimento. Ogni fila e quota ha una propria origine. I moduli senza zoccolo possono essere sovrapposti.</p>'))
  }
  function overview(){
    if(!focused||structure||selection)return ''
    const {units,view,shared}=result
    const supports=units.filter(u=>supportedWall(units,u))
    return section('Struttura e appoggi',
      '<p class="note"><b>'+total(view)+' mm</b> · '+units.length+(units.length===1?' modulo':' moduli')+
      (shared.length?' · '+shared.length+' pannelli comuni':'')+'</p>'+
      (units.length>1&&!file.sharedPanels?act('kUnify',shareName,'layers','outline'):'')+
      (units.some(u=>u.q.base&&!u.q.family)?act('kCovers','Zoccolo e coprizoccolo','box','outline'):'')+
      supports.map(u=>act('kIntegrate','Integra '+u.id+' senza sospensione','joint','link','data-unit="'+u.index+'"')).join(''))
  }
  const pinCount=m=>m.connectors?.missing.filter(o=>o.key==='cam34'&&o.ref&&!o.orphan).length||0
  // La pagina di produzione legge il progetto. Le scelte stanno nelle fasi.
  function fields(){
    ensure()
    const u=result.units[active],link=(phase,step,title)=>act('pathStep',title,'edit','outline','data-fase="'+phase+'" data-passo="'+step+'"')
    return section('Modulo',selectK('module','Modulo',active,result.units.map(u=>[u.index,safe(u.id+' · '+u.q.name)]))+
        '<p class="note">'+safe(recipes[u.type].label)+' · '+total(u.q)+' mm</p>'+link('ingombro','sizes','Misure')+link('ingombro','posizione','Posizione'))+
      section('Composizione','<p class="note">'+result.units.length+' moduli · '+total(result.view)+' mm</p>'+link('tipo','moduli','Aggiungi o riordina i moduli')+
        link('verifica','controlli','Avvisi da risolvere'))
  }
  function structureFields(){
    const {q,type,id}=result.units[active],r=recipes[type]
    const locked=file.island?.finishedHeight&&underTop(result.units[active])
    const {w,h,d}=mode==='shell'?shellOf(q):q
    const uniform=k=>q.bays.every(b=>b[k]===q.bays[0][k])
    const bayField=(k,label,opts)=>uniform(k)?selectK(k,label,q.bays[0][k],opts):
      '<p class="note">'+label+' diversi. Modifica i vani in Modello.</p>'
    const back=q.smartBack?'smart':q.back?q.backMode:'none',b=q.builtin,dishwasher=b?.kind==='dishwasher'
    const special=b?section('Incasso · '+deviceNames[b.kind],
      '<p class="note">'+safe(b.ref?.name||'Quote di progetto')+'</p>'+
      act('kFitEditor','Configura incasso','edit','outline hw-launch')+
      (isCradle(b)?act('kWorktop','Piano di lavoro','plus','link'):'')+
      (isApplianceDoor(b)?'<p class="note">'+(b.link==='sliding'?'Frontale scorrevole':'Frontale solidale')+' · '+fmt(b.angle)+'°</p>':'')):''

    if(q.family)return section(id+' · '+safe(q.name),fieldK('w','Larghezza',q.w)+fieldK('h','Altezza',q.h)+fieldK('d','Profondità',q.d)+detailButton(act,q,'kDetails'))+
      familyFields(q,{...ui,field:(k,...args)=>field('k.'+k,...args),select:selectK,toggle:toggleK})+
      section('Giunzioni',edgeFields(q,ui,'k.'))+positionFields(result.units[active])
    return section(id+' · Modello iniziale',selectK('type','Tipo',type,recipeOptions)+
      '<p class="note">Cambiare tipo ripristina le quote e la struttura del modulo attivo.</p>')+
      special+section('Dimensioni',selectK('mode','Misure di',mode,[['shell','Cassa'],['outer','Ingombro totale']])+
        fieldK('w','Larghezza',w)+
        (r.widths.length?'<div class="k-widths">'+multi(r.widths,v=>act('kWidth',v,null,'','data-width="'+v+'" aria-pressed="'+(v===w)+'"'))+'</div>':'')+
        (locked?'<div class="line"><span>Altezza</span><b>'+fmt(h)+' mm</b></div>'+act('kIsland','Quota PT1 · '+fmt(file.island.finishedHeight)+' mm','edit','link'):fieldK('h',mode==='shell'?'Altezza cassa':'Altezza totale',h))+
        fieldK('d',mode==='shell'?'Profondità cassa':'Profondità totale',d)+'<div class="sideMeasures">'+measureList(q,result.units[active].model)+depthBudget(q,result.units[active].model)+'</div>'+
        (q.details?.some(d=>d.id==='casters')?'<p class="note">Ruote · '+fmt(q.base)+' mm</p>':!isWall(type)?fieldK('base',dishwasher?'Sotto frontale':'Altezza zoccolo',q.base)+
          (dishwasher?'':'<p class="note">'+(locked?'Altezza vincolata al piano PT1.':mode==='shell'?'La cassa e i moduli appoggiati seguono lo zoccolo.':'Altezza totale fissa. Lo zoccolo cambia la luce interna.')+'</p>')+(dishwasher?'':settingLink(act,'plinth','k.hasBase','Zoccolo, rinforzi e giunzioni')):'')+
        '<p class="note">'+(mode==='shell'?'Cassa con schiena, esclusi zoccolo e sporgenza dei frontali. Ingombro ':'Ingombro con schiena, zoccolo e frontali. Cassa ')+
        '<b data-live-total>'+total(mode==='shell'?q:shellOf(q))+' mm</b>. Piano di lavoro escluso.</p>')+
      section('Struttura',fieldK('t','Spessore',q.t)+
        selectK('mat','Materiale',q.mat,Object.entries(mats).map(([k,v])=>[k,v[0]]))+
        (focused&&!editableFronts(q)&&(!b||isApplianceDoor(b))?handlesButton(act,q,true)+openerButton(q,act,'kOpening'):'')+
        (!isWall(type)&&!b?act('kWheels','Ruote per mobili…','edit','outline hw-launch'):'')+
        detailButton(act,q,'kDetails')+(focused?slideButton(q,act,'kSlides'):'')+
        (b?'':q.rows?'<p class="note">Ripiani passanti · '+q.rows.bands.length+' file. Regola le file e i vani in Progetto.</p>':selectK('bays','Vani',q.bays.length,choices(6).slice(1))+bayField('n','Ripiani per vano',choices(12))+
        (q.sliding?'':q.bays.some(b=>b.zones)?'<p class="note">Modifica i singoli spazi in Frontali e posa.</p>':bayField('doors','Ante in tutti i vani',[[0,'Nessuna'],[1,'Singola'],[2,'Doppia']]))+
        (q.smartBack?'<p class="note">Ripiani fissi per le schiene smart.</p>':selectK('fixed','Ripiani',+q.fixed,[[0,'Mobili'],[1,'Fissi']])))+
        (hasFront(q)&&(b||q.sliding)?fieldK('gap','Fuga frontali',q.gap):'')+
        (q.sliding||focused&&editableFronts(q)||b&&(b.kind==='oven'||dishwasher||b.kind==='fridge'&&b.link==='fixed')?'':multi(q.bays,(b,i)=>act('kHardware','Frontali e posa'+(q.bays.length>1?' · '+bayTitle(q,i):''),'edit','outline hw-launch','data-bay="'+i+'"')))+
        (dishwasher?'':(floorSides(q)?floorBottomLabel:selectK('bottomFit','Fondo',q.bottomFit,fits))+(isCradle(b)?'':selectK('topFit','Cielo',q.topFit,fits)))+
        (b?'':'<p class="note">Le quote manuali e i carichi dei ripiani rimasti si conservano. I ripiani in automatico si ridistribuiscono.</p>'))+
      (!q.base&&!dishwasher&&!isCradle(b)?section('Sospensione',hangingFields(q,ui,'k.')):'')+
      (dishwasher?'':section('Schiena e giunti',(isCradle(b)?'<p class="note">Retro libero per gli impianti.</p>':isHanging(q)?'<p class="note">Schiena in cava per la sospensione. Modulo nella fila dei pensili.</p>':selectK('backMode',q.smartBack?'Schiene':'Schiena S1',back,b?backOptions:[...(file.sharedPanels&&!file.sharedPanels.joined?backOptions.filter(([v])=>['none','dominoInner'].includes(v)):backOptions),['smart','Smart · scegli i vani']]))+
        (q.smartBack?'<p class="note">'+safe(backCaption(q))+'</p>'+act('smartBack','Modifica schiene smart','layers','link'):q.back?fieldK('back','Spessore schiena',q.back):'')+
        (back==='dominoInner'?fieldK('backInset','Rientro · 0 a filo',insetOf(q)):'')+
        (dominoMode(back)?'<p class="note">'+backHint(back)+'</p>'+passField(q,selectK)+backDetail(q,result.units[active].model):'')+
        (q.backMode==='groove'?fieldK('offset',isHanging(q)?'Lembo minimo':'Lembo retro',q.groove.offset)+fieldK('depth','Profondità cava',q.groove.depth)+fieldK('bit','Fresa OF 1400',q.groove.bit)+fieldK('clearance','Gioco spessore',q.groove.clearance):'')+
        selectK('method','Tasselli scocca',q.method,[['domino','DOMINO'],['none','Esclusi']])+
        (file.sharedPanels&&file.modules.some(v=>v.q.method!=='domino')?act('kAllDomino','DOMINO su tutti i moduli','joint','link'):'')+
        selectK('fastening','Serraggio',file.fastening||'manual',fasteningChoices(file))+camFields(file,selectK)+
        '<p class="note">Vale per tutti i moduli. '+fasteningHelp(file)+'</p>'+
        (fasteningText(result.model.connectors)?'<p class="note"><b>'+fasteningText(result.model.connectors)+'</b></p>':'')+
        edgeFields(q,ui,'k.')))+
      positionFields(result.units[active])
  }

  function pick(i){
    if(!result.units[i]||i===active)return
    if(focused)return selectVano(i)
    active=i;mode=defaultMode(file.modules[i].q)
    app.paint()
  }
  function motion(){
    return !failed&&app.webgl()&&!open?'<div class="k-tools k-motion">'+drawerMotion(result.model.drawers,movePart,true)+act('kPlay',aperture?'Chiudi':'Apri','doors','link')+
      '<input id="kTravel" type="range" min="0" max="100" value="'+aperture+'" aria-label="Apertura frontali"><output id="kProgress">'+aperture+'%</output></div>':''
  }
  function groupCommand(cls){
    if(failed||!app.webgl()||open||!result.model.parts.some(o=>['door','drawerFace'].includes(o.role)&&!o.bevel&&!o.drive))return ''
    return act('kSelectHandles','Seleziona ante',null,cls,'title="Sposta insieme le maniglie · Maiusc + clic" aria-pressed="'+!!viewer?.selectingHandles()+'"')
  }
  const componentCommand=cls=>act('kComponents','Componenti','list',cls,'title="Cerca e rimuovi i componenti di ogni modulo"')
  function locateProblem(compact=false){
    const u=result.units.find(u=>u.model.hardwareSpots?.length)
    return u?spotLink(u.model,u.index,{compact}):''
  }
  // Il pezzo scelto porta alla sezione che lo governa, senza cambiare fase da solo.
  function selected(){
    const u=result.units[active],o=selection?.part&&u.model.parts.find(o=>worldId(u,o.id)===selection.part)
    if(!o)return ''
    const to=phaseOfPart(o,u.q)
    return '<div class="km-selected"><b>'+safe(selection.part)+'</b><span>'+safe(o.name)+'</span>'+
      (to?act('pathStep','Modifica nel percorso','settings','link','data-fase="'+to[0]+'" data-passo="'+to[1]+'"'):'')+'</div>'
  }
  function modelPage(){
    const {units,model,conflicts,layout}=result
    const hasFronts=units.some(u=>hasFront(u.q))||model.parts.some(o=>o.travel)
    const issues=conflicts.length||layout.unplaced.length||model.connectors?.missing.length||result.issues.length||model.hardwareIssues.length
    return '<div class="km-view"><div class="km-tools"><div>'+
      (failed||!app.webgl()?'':act('kFit','Inquadra','fit','link')+act('kFront','Fronte','box','link'))+
      (pinCount(model)>8?act('kPins',(pins?'Nascondi':'Mostra')+' '+pinCount(model)+' avvisi','joint','link','aria-pressed="'+pins+'"'):'')+
      locateProblem(true)+componentCommand('link')+groupCommand('link')+(jointLink(model)||act('editJoints','Giunti 3D','joint','link'))+'</div>'+
      act('kStructure',issues?'Distinta e tagli · verifica':'Distinta e tagli','layers','outline')+'</div>'+
      '<div id="kStage"></div><div class="km-foot">'+
      (hasFronts?act('kOpen',open?'Mostra frontali':'Nascondi frontali','doors','link')+motion():'<span>Seleziona un vano, poi Frontali per aggiungere ante o cassetti.</span>')+selected()+'</div></div>'
  }
  function preview(){
    const u=result.units[active],a=u.model.mount
    const placement=a?'<p>'+(a.mode==='cleat'?'Listello L2':'Binario')+' · X '+fmt(u.x+a.margin)+'–'+fmt(u.x+a.margin+a.span)+' mm da sinistra · bordo alto a '+fmt(u.top-a.top)+' mm dal pavimento</p>':''
    return '<div class="card k-card"><div class="k-tools"><div><b>'+u.id+' · '+safe(u.q.name)+'</b><p>'+total(u.q)+' mm · '+u.model.parts.length+' pezzi · '+(u.sharedTenons??u.model.tenons.length)+' tasselli · '+boreCount(u.model)+' fori'+(u.model.notches.length?' · '+u.model.notches.length+' scassi':'')+'</p>'+placement+'</div><div>'+
      componentCommand('outline')+groupCommand('outline')+act('editJoints','Giunti 3D','joint','outline')+
      (failed||!app.webgl()?'':act('kFit','Inquadra','fit','link')+act('kFront','Fronte','box','link')+(result.units.some(o=>o.model.mount||o.side==='rear')||file.island?act('kRear','Retro','box','link'):''))+
      (u.q.builtin?act('kFitEditor','Incasso','edit','outline'):'')+
      (result.model.devices.length?act('kDevices',hideDevices?'Mostra apparecchi':'Nascondi apparecchi',null,'link'):'')+
      act('kOpen',open?'Mostra frontali':'Nascondi frontali','doors','link')+
      (result.units.length>1?act('kHighlight','Evidenzia',null,'outline','aria-pressed="'+highlight+'"'):'')+'</div></div>'+
      '<div id="kStage"></div>'+
      motion()+'</div>'
  }
  function page(){
    const {view,model,units,layout,conflicts,issues,stock}=ensure()
    if(focused)return modelPage()
    const blocked=conflicts.length||layout.unplaced.length
    const stop=blocked?'disabled title="Risolvi sovrapposizioni e pezzi fuori formato"':''
    const collisions=conflicts.length?warn(conflicts.slice(0,3).join(' ')+(conflicts.length>3?' Altre sovrapposizioni da correggere.':'')):''
    const excluded=layout.unplaced.length?warn('Fuori formato · '+layout.unplaced.join(', ')+'. Controlla il foglio di partenza.'):''
    const warnings=(model.connectors?.missing.length?warn(safe(connectorWarning(model.connectors.missing[0]))+(model.connectors.missing.length>1?' Altri punti da verificare · '+(model.connectors.missing.length-1):''))+jointLink(model):'')+
      (model.connectors?.assembly?.length&&!model.connectors.missing.length?jointLink(model):'')+
      (issues.length?warn('Giunti da verificare. '+issues.slice(0,2).join(' ')):'')+
      (model.hardwareIssues.length?warn('Forature sospese nei moduli con errori. '+model.hardwareIssues.slice(0,2).join(' '))+locateProblem():'')+
      (model.hardwareWarnings.length?warn(model.hardwareWarnings[0]):'')
    const activeUnit=units[active]
    const one=units.length===1
    const advice=units.some(u=>isWall(u.type)||u.model.mount)?'Verifica staffe, portata della parete e ancoraggi dei pensili. ':''
    const bound=model.coverExcess?{...view,w:model.coverExcess.w,d:model.coverExcess.d}:view
    const nav='<div class="head"><div><h1>Distinta e tagli</h1><p>'+units.length+(one?' modulo':' moduli')+' · '+total(bound)+' mm · '+model.parts.length+' pannelli</p></div><div>'+
      act('settings','Misure','settings','outline mobileOnly')+act('kEdit','Modifica '+activeUnit.id+' nel percorso','edit','primary')+'</div></div>'
    const list=table(['Modulo','Tipo','Ingombro L × H × P','X','Y','Z','Pezzi','Tasselli'],multi(units,u=>
      '<tr data-kmodule="'+u.index+'" class="'+(u.index===active?'current':'')+'">'+cell(act('kPick',u.id,null,'link',access(u.index,active)))+
      cell(safe(u.q.name)+(u.side==='rear'?' · Retro':''))+cell(total(u.q))+cell(fmt(u.x))+cell(fmt(u.y))+cell(fmt(u.z))+cell(u.model.parts.length)+cell(u.model.issues.length?'Sospesi':(u.sharedTenons??u.model.tenons.length))+'</tr>'))
    const tools='<div class="k-tools"><h2>Moduli</h2></div>'
    const status=layout.sheets.length+' fogli · '+fmt(Math.round(layout.yield*1000)/10)+'% di resa'
    const layoutTools='<div class="k-tools"><div><h2>Taglio congiunto</h2><p>'+status+' · standard '+fmt(stock.w)+' × '+fmt(stock.h)+' mm · rifilo '+fmt(stock.trim)+' mm</p></div><div>'+
      act('kStock','Formato e sega','settings','link')+act('kCSV','Distinta','download','link',stop)+
      (model.parts.some(o=>o.operations)?act('kShapes','CSV sagome','download','link',stop):'')+
      ((boreCount(model)||model.notches.length)&&!model.hardwareIssues.length&&!model.detailIssue?act('kBores',model.notches.length?'CSV ferramenta':'CSV fori','download','link',stop):'')+
      (model.connectors?.cuts.length||model.connectors?.missing.length||model.connectors?.assembly?.length?act('kLocksCSV','Giunti CSV','download','link',stop):'')+
      (model.connectors?.cuts.length?act('kitView','Kit K in 3D','box','link')+
        act('kCutOBJ','OBJ con sedi vuote','download','link',stop)+act('kExplodedOBJ','OBJ esploso','explode','link',stop):'')+
      act('kOBJ',model.connectors?.cuts.length?'OBJ assemblato':'OBJ','box','link',conflicts.length?'disabled':'')+act('kDraw','Tavole HTML','ruler','outline',conflicts.length?'disabled':'')+
      act('kSheetBook','Tagli HTML','download','outline',stop)+act('print','Stampa tagli','print','primary',stop)+'</div></div>'
    const bottom='<div class="card k-card">'+layoutTools+(connectorNotice(model.connectors)?'<p class="note">'+connectorNotice(model.connectors)+'</p>':'')+(!blocked?cutView(layout,stock):'')+'</div>'
    const options='<div class="im-toolbar">'+act('kModel','Modello e fasi','box','outline')+act('kPatterns','Composizioni modulari','layers','outline')+'</div>'
    const joint=result.common.length?'<details class="im-common"><summary>'+safe(sharedSummary(result))+'</summary>'+
      planView(result)+(result.covers.length?planView(result,true):'')+
      table(['Pezzo comune','Descrizione','Taglio A × B × s','Quota'],multi(result.common,o=>'<tr>'+cell(o.id)+cell(safe(o.name))+cell([o.a,o.b,o.t].map(fmt).join(' × '))+cell(fmt(o.xyz[1]))+'</tr>'))+'</details>':''
    return nav+options+collisions+excluded+warnings+joint+preview()+'<div class="card k-card">'+tools+list+'</div>'+equipmentPanel()+
      '<p class="k-foot">X da sinistra, Y dal pavimento e Z dal retro della composizione. Le file nelle due direzioni sono indipendenti. '+advice+
      'Gli apparecchi sono ingombri indicativi. Verifica dime, ventilazione e ancoraggi. Le forature si configurano nella fase Frontali.</p>'+bottom
  }
  function cutView(layout,stock){
    const s=layout.sheets[sheet]
    if(!s)return ''
    const selector='<select id="kSheet" aria-label="Foglio di taglio">'+multi(layout.sheets,(q,i)=>'<option value="'+i+'" '+(i===sheet?'selected':'')+'>Foglio '+(i+1)+' · '+safe(q.material)+' · '+[q.w,q.h,q.t].map(fmt).join(' × ')+' mm</option>')+'</select>'
    const cuts=table(['N.','Utensile','Origine X · Y','Rettangolo','Quota','Taglio'],multi(s.cuts,(cut,i)=>'<tr>'+[i+1,passText(stock,cut),fmt(cut.section.x)+' · '+fmt(cut.section.y),fmt(cut.section.w)+' × '+fmt(cut.section.h),fmt(cut.size)+(cut.axis==='x'?' da sinistra':' dall’alto'),cut.axis==='x'?'Verticale':'Orizzontale'].map(cell).join('')+'</tr>'))
    return '<div class="k-cut">'+selector+'<div class="k-sheet">'+drawing(s)+'</div><details><summary>Sequenza di taglio · '+s.cuts.length+' passate dopo il rifilo</summary><p>Origini dal foglio lordo. Quota sulla singola sezione fino all’inizio del solco.</p>'+cuts+'</details></div>'
  }

  function measureContext(){
    return editContext({...result,file},active,mode)
  }
  const frontVisibility={file:()=>file,opening,resume:()=>selectQuote(),settled:()=>{if(staleAim)tidyAim()},expand:()=>app.hideInspector(),
    profile:(u,o)=>{
      if(active!==u.index)selectVano(u.index,o.bay,o.space)
      hardware({dataset:{bay:o.bay,space:o.space,focusField:o.field}},u.q)
    },
    confirmSpot:(next,index,o)=>{
      selection=null;selectedBay=o.bay;selectedSpace=o.space;aperture=0;movePart='';open=false
      commit(next,index,index===active?mode:defaultMode(next.modules[index].q))
    },
    remove:(next,index)=>{
    selection=null;aperture=0;movePart='';selectedSpace=0
    selectedBay=Math.min(selectedBay,next.modules[index].q.bays.length-1)
    commit(next,index,index===active?mode:defaultMode(next.modules[index].q))
  },hidden:()=>open,fronts:()=>{
    open=!open;aperture=0;movePart='';app.paint()
  },press:(id,value)=>{
    viewerFlags.movePart=movePart=id
    moveFronts(value,true)
  },extended:id=>{
    const item=id=>result.model.parts.find(o=>o.id===id)
    const a=item(id),b=item(movePart)
    return aperture>0&&(!movePart||movePart===id||a?.drawer!=null&&a.module===b?.module&&a.drawer===b?.drawer)
  },drawer:(id,value)=>{
    viewerFlags.movePart=movePart=id
    moveFronts(value,false)
  }}
  function selectQuote(){
    if(!direct)return
    if(staleAim&&!direct.pending())tidyAim()
    if(viewer?.selectingHandles())return direct.hide()
    const u=result.units[active]
    const part=focused&&selection?.part&&u.model.parts.find(o=>worldId(u,o.id)===selection.part)
    if(!part)return direct.hide()
    direct.select(measureContext(),part.id,selection.key)
    delete selection.key
  }
  function findPanels(){
    const u=ensure().units[active],b=u.q.bays[selectedBay]?selectedBay:0
    const front=editableFronts(u.q)?frontInspector(ui,file,result,active,b,Math.min(selectedSpace,u.q.bays[b].n)):''
    return {structure:structureFields(),front}
  }
  function locate(hit,key){
    const u=ensure().units[hit.index??active],o=hit.part&&u.model.parts.find(v=>v.id===hit.part)
    if(!focused){focused=true;fitOnOpen=true}
    app.hideInspector()
    open=!!o&&['shelf','partition','divider'].includes(o.role)&&hasFront(u.q)
    aperture=o?.drawer?100:0
    movePart=aperture?worldId(u,o.id):''
    cache=null
    if(!o)return selectVano(active,selectedBay,selectedSpace,{inspect:true,editStructure:hit.place!=='front'})
    selectVano(u.index,hit.bay??0,o.space??0,{part:worldId(u,o.id),key,editStructure:!o.drawer&&!frontPart(o)&&hit.bay==null})
  }
  function selectInside(id){
    const u=result.units[active],o=u.model.parts.find(o=>o.id===id)
    if(!o)return
    open=!o.drawer&&hasFront(u.q)
    aperture=o.drawer?100:0
    movePart=o.drawer?worldId(u,id):''
    selection={part:worldId(u,id)}
    cache=null
    app.hideInspector()
    app.paint()
  }
  function partition(button,add){
    const next=structuredClone(file),j=partitionSpace(button)
    const q=next.modules[active].q
    if(!add&&partitionInUse(q,partitionId(selectedBay,j))&&direct){
      app.hideInspector()
      return direct.items.open(measureContext(),partitionId(selectedBay,j),true)
    }
    changePartition(q,selectedBay,j,add?{}:null)
    commit(next)
    if(add)selectInside(partitionId(selectedBay,j))
  }
  function previewField(key,number,context=measureContext()){
    if(!Number.isFinite(number))throw Error('Inserisci una misura numerica.')
    const u=context.unit
    if(key.startsWith('front.')){
      const q=changeFront(u.q,selectedBay,selectedSpace,key.slice(6),number,!!file.sharedPanels,mode)
      return dimensionDraft(context,q)
    }
    const next=structuredClone(file),entry=next.modules[active]
    if(key==='level')next.level=number
    else if(key.startsWith('table.')||key.startsWith('volume.'))changeFamily(entry.q,key,number)
    else next.modules[active]=configured(entry,key,number)
    const valid=readKitchen(followStack(next,result,active)),after=previewAssembly(valid)
    return {result:after,file:valid,unit:after.units[active]}
  }
  function fieldFeedback(key,title,value,number){
    if(!direct)return
    const context=measureContext()
    direct.focus(context,key,selectedBay,title,value,number===undefined?null:()=>previewField(key,number,context))
  }
  // Il vano scelto sul modello è quello del pannello: nel modo «vani» il percorso ne apre la sezione.
  function pickVano({module,bay,space}){
    // Con più spazi in scelta il clic somma o toglie lo spazio: modulo e vano in uso restano quelli.
    if(aim?.mode==='vani'&&app.spotVano?.(module,bay,space))return
    selectVano(module,bay,space,{inspect:true,editStructure:false})
    if(aim?.mode==='vani')app.showVano()
  }
  function pickModelPart(hit,key){
    if(direct?.items?.pick(hit))return
    direct?.cancelPreview()
    if(hit?.accessory)return direct?.items.accessory(measureContext(),hit)
    if(hit?.kit)return app.editJoint(hit)
    if(focused){
      if(Number.isInteger(hit?.module))return pickVano(hit)
      const {units,model}=result
      const part=model.parts.find(o=>o.id===hit)
      if(part){
        const ownsShared=u=>Object.values(u.shared||{}).includes(part.id)
        const module=part.module??(ownsShared(units[active])?active:units.find(ownsShared)?.index)
        if(!admits(part)){
          // Fuori dalle misure il pezzo non si sceglie: nel modo «vani» vale il suo vano, in «solo vista» il suo modulo.
          if(module===undefined)return
          if(aim.mode==='vani'&&part.bay!=null&&editableFronts(units[module].q))return pickVano({module,bay:part.bay,space:part.space??0})
          if(aim.mode==='vista')pick(module)
          return
        }
        if(module!==undefined)return selectVano(module,part.bay,part.space,{inspect:true,editStructure:!frontPart(part)&&!part.drawer,part:part.id,key})
      }
      if(!hit&&selection){selection=null;app.paint();return}
    }
    if(typeof hit!=='string'||aim&&aim.mode!=='misure')return
    if(/^M\d\d-/.test(hit))pick(+hit.slice(1,3)-1)
    else if(focused&&/^(CZ|RL|PT)\d+$/.test(hit))app.path('scocca',hit.startsWith('CZ')?'cover':'tops')
    else if(/^CZ\d+$/.test(hit))actions.kCovers()
    else if(/^RL[1-4]$/.test(hit))actions.kIsland()
    else if(/^PT\d+$/.test(hit))worktop(+hit.slice(2)-1)
  }
  const visible=part=>!open||part.role!=='door'&&!part.drawer
  function selectedParts(parts){
    if(selection?.part)return parts.filter(o=>o.id===selection.part&&visible(o)).map(o=>o.id)
    if(!selection?.bay||open)return []
    const bay=file.modules[active].q.bays[selectedBay],zone=bay&&zoneAt(bay,selectedSpace)
    return zone?parts.filter(o=>o.module===active&&o.bay===selectedBay&&o.space===zone.first&&frontPart(o)).map(o=>o.id):[]
  }
  function render(){
    const mount=document.getElementById('kStage')
    if(!mount)return
    const {units,model,view}=result
    const targets=focused?frontTargets(result,aim?.keep==='interni'):[]
    const selected=new Set(marked?model.parts.filter(o=>marked.includes(o.module)).map(o=>o.id):focused?selectedParts(model.parts):model.parts.filter(o=>highlight&&units.length>1&&o.module===active).map(o=>o.id))
    // Negli Interni il contorno è del vano intero; altrove dello spazio scelto.
    const target=!selection?.bay||selected.size?null:aim?.keep==='interni'?bayTarget(targets,active,selectedBay):
      targets.find(o=>o.module===active&&o.bay===selectedBay&&o.space===selectedSpace)
    if(!failed&&app.webgl()){
      try{
        if(!viewer){
          if(frontViewer){direct.dispose();frontViewer.dispose();direct=frontViewer=null}
          host=document.createElement('div')
          host.className='k-view'
          host.innerHTML='<svg data-dims aria-hidden="true"></svg><svg data-axes viewBox="0 0 72 72" aria-hidden="true"></svg>'
          mount.append(host)
          viewer=scene3D(host,pickModelPart,()=>{},undefined,{
            units:()=>result.units,drop:v=>apply(()=>positionHandles(null,v)),error:app.notify,
            command:()=>document.querySelector('[data-act=kSelectHandles]'),suspend:()=>direct?.hide(),hint:app.hint,
            edit:selection=>apply(()=>positionHandles({selection})),
            commit:updated=>commit(withHandles(updated))
          })
          viewer.aim(aim?.mode,aim?.keep)
          viewer.paint(paintTool)
          viewer.coats(paintCoats)
          viewer.spots(spotList)
          spotView=conflictView(host,{viewer:()=>viewer,context:()=>({...result,file}),resolve:app.solveConflict,back:'Torna alla composizione'})
          direct=directEditor(host,viewer,{
            ...frontVisibility,commit:next=>commit(next),notify:app.notify,dismiss:()=>{selection=null;viewer.select(new Set());document.querySelector('.km-selected')?.remove()}
          })
        }
        mount.append(host)
        // La pillola del modo sta accanto ai comandi delle viste, rifatti a ogni disegno della pagina.
        const views=focused&&document.querySelector('.km-view .km-tools>div')
        if(views){
          pill??=aimPill(app.forceAim)
          if(pill.el.previousElementSibling!==views)views.after(pill.el)
          pill.show(aim)
        }
        viewer.resize()
        if(cache!==model||cacheOpen!==open){
          const mounted=new Map(units.flatMap(u=>Array.from(app.mounts(u.q,u.model,u.id))))
          viewerFlags={dims:true,open,hideWarnings:focused&&!pins&&pinCount(model)>8,preview:true,aperture,movePart,noDevices:hideDevices}
          viewer.update(view,model,viewerFlags,mounted)
          cache=model;cacheOpen=open
        }
        const travel=document.getElementById('kTravel')
        if(travel)travel.oninput=e=>moveFronts(+e.target.value,false)
        const picker=document.getElementById('kDrawerMotion')
        if(picker)picker.onchange=()=>{
          viewerFlags.movePart=movePart=picker.value
          const index=units.findIndex(u=>movePart.startsWith(u.id+'-'))
          if(index!==-1&&index!==active)pick(index)
          moveFronts(100,true)
        }
        viewerFlags.targets=focused?targets:null
        viewerFlags.target=target
        viewer.select(selected)
        selectQuote()
        if(fitOnOpen){viewer.fit('iso');fitOnOpen=false}
        spotView?.refresh()
        return
      }catch(error){
        console.warn('Prospetto della composizione',error)
        failed=true;spotView?.close();spotView=null;viewer?.dispose();viewer=null;direct?.dispose();direct=null
      }
    }
    if(!frontViewer){
      host=document.createElement('div')
      host.className='k-view'
      frontViewer=frontProjection(host)
      direct=directEditor(host,frontViewer,{...frontVisibility,commit:next=>commit(next),notify:app.notify,dismiss:()=>{selection=null;app.paint()}})
    }
    mount.replaceChildren(host)
    frontViewer.update({view,model,targets,selected,target})
    selectQuote()
  }
  function frontProjection(host){
    let saved,current,onMeasure
    function refresh(){
      if(!onMeasure||!current)return
      const {view,model}=current,width=host.clientWidth,height=host.clientHeight
      if(!width||!height)return
      const margin=parseFloat(getComputedStyle(surface.firstElementChild).paddingLeft)||0
      const zoom=Math.min((width-2*margin)/view.w,(height-2*margin)/view.h)
      onMeasure({width,height,zoom,model,point:([x,y])=>[
        width/2+(x-view.w/2)*zoom,height/2+(view.h/2+(model.originY||0)-y)*zoom
      ]})
    }
    const observer=new ResizeObserver(refresh)
    observer.observe(host)
    const surface=document.createElement('div')
    host.append(surface)
    function paint(next){
      current=next
      drawFront(surface,next)
      refresh()
    }
    return {
      update(data){saved=data;paint(saved)},
      preview(data){paint(data?{...data,selected:data.selected instanceof Set?data.selected:new Set(),targets:[]}:saved)},
      measure(fn){onMeasure=fn;refresh()},refresh,dispose(){observer.disconnect();host.remove()}
    }
  }
  function drawFront(mount,{view,model,targets,selected,target,reveal=open}){
    const y=v=>view.h+(model.originY||0)-v
    const rect=(x,Y,w,h,attrs)=>'<rect x="'+x+'" y="'+y(Y+h)+'" width="'+w+'" height="'+h+'" '+attrs+'/>'
    const layers=targets.map(o=>({z:o.z,html:rect(o.x,o.y,o.w,o.h,'data-vano="'+[o.module,o.bay,o.space].join(',')+
      '" fill="transparent" stroke="'+(o===target?'#0084bc':'none')+'" stroke-width="2" vector-effect="non-scaling-stroke"')}))
    const parts=model.parts.filter(o=>!reveal||o.role!=='door'&&!o.drawer)
    for(const o of parts.concat(componentBoxes({parts}))){
      const hit=selected.has(o.id),fill=hit?'#8bc6ae':o.tint||mats[o.mat][1]
      const attrs='data-part="'+safe(o.id)+'" fill="'+safe(fill)+'" stroke="'+(hit?'#075985':'#59432f')+'" stroke-width="2"'
      const html=o.profile?'<polygon points="'+o.profile.map(([x,h])=>x+','+y(h)).join(' ')+'" '+attrs+'/>':
        rect(...o.xyz.slice(0,2),...o.size.slice(0,2),attrs)+
        (o.turned||o.parent?'':'<g pointer-events="none">'+gripSketchFront(o,v=>v,y,1)+'</g>')
      layers.push({z:o.xyz[2]+o.size[2],html})
    }
    mount.innerHTML='<svg viewBox="0 0 '+view.w+' '+view.h+'" aria-label="Prospetto frontale della composizione" class="k-fallback">'+
      multi(layers.sort((a,b)=>a.z-b.z),a=>a.html)+'</svg>'
    mount.onclick=e=>{
      const {vano,part}=e.target.dataset
      if(vano){
        const [module,bay,space]=vano.split(',').map(Number)
        pickModelPart({module,bay,space})
      }else pickModelPart(componentHit(part))
    }
  }
  function worktop(index=-1,article){
    ensure()
    topEditor(app,file,result,active,index,next=>commit(next),article)
  }
  function incasso(item,index=active,type=''){
    const entry=type?generateModule(type,file.modules[0].q):file.modules[index]
    fitEditor(app,entry,updated=>{
      const next=structuredClone(file)
      if(type)next.modules.push(updated)
      else next.modules[index]=updated
      commit(next,type?next.modules.length-1:index)
    },item)
  }
  function use(item){
    ensure()
    const kind=item.raw.categoria_incastro
    if(!Object.hasOwn(deviceNames,kind))throw Error('Categoria d’incasso non riconosciuta.')
    app.enter()
    const fresh=kind!=='tap'?[kind,...(kind==='oven'?['tower']:[])]:[]
    const existing=result.units.filter(u=>u.q.builtin?.kind===kind)
    const onTop=['sink','tap','hob'].includes(kind)
    app.modal('Usa in cucina','<p>'+safe(item.name)+'</p>'+
      (onTop?'<h3>Piano di lavoro</h3><div class="k-choose">'+
        multi([...(file.tops||[]),null],(o,i)=>'<button class="outline" data-pt="'+(o?i:-1)+'">'+(o?'Modifica PT'+(i+1):'Nuovo piano')+'</button>')+'</div>':'')+
      (existing.length?'<h3>Moduli esistenti</h3><div class="k-choose">'+multi(existing,u=>'<button class="outline" data-current="'+u.index+'">'+u.id+' · '+safe(u.q.name)+'</button>')+'</div>':'')+
      (fresh.length?'<h3>Aggiungi modulo</h3><div class="k-choose">'+multi(fresh,t=>'<button class="primary" data-fresh="'+t+'">'+recipes[t].label+'</button>')+'</div>':''))
    document.querySelectorAll('#dialog [data-pt],#dialog [data-current],#dialog [data-fresh]').forEach(el=>{
      el.onclick=()=>apply(()=>{
        const v=el.dataset
        if(v.pt!=null)worktop(+v.pt,item)
        else incasso(item,+v.current,v.fresh)
      })
    })
  }
  function moveFronts(percent,animate){
    if(!viewerFlags||!viewer||failed)return
    viewerFlags.aperture=percent;aperture=percent
    const show=n=>{
      const slider=document.getElementById('kTravel')
      if(!slider)return
      slider.value=n
      document.getElementById('kProgress').textContent=n+'%'
      const b=document.querySelector('#work [data-act="kPlay"]')
      if(b)b.textContent=aperture?'Chiudi':'Apri'
    }
    viewer.opening(animate,show);show(percent);direct?.syncMotion()
  }
  function equipmentPanel(){
    const {model:m,worktops}=result
    const details=[...m.fitIssues,...m.fitNotes]
    const total=cash(m.devices.reduce((n,o)=>n+(o.ref?.price||0),0))
    const missing=m.devices.filter(o=>o.ref?.price==null).length
    const n=m.parts.reduce((s,o)=>s+(o.cutouts?.length||0),0)
    const status=missing?' · '+missing+' da quotare':''
    if(!worktops.length&&!details.length&&!m.devices.length)return ''
    return '<div class="card k-card">'+
      '<div class="k-tools"><h2>Piani e apparecchi</h2><div>'+
      (n?act('kCuts','Scassi CSV','download','link'):'')+
      (m.devices.length?act('kBuy','Apparecchi CSV','download','link'):'')+'</div></div>'+
      (worktops.length?table(['Piano','Misure nette','Quota','Scassi','Modifica'],multi(worktops,(o,i)=>'<tr>'+
        cell(o.id)+cell([o.a,o.b,o.t].map(fmt).join(' × '))+cell(fmt(o.xyz[1]))+cell(o.cutouts.length)+cell(act('kWorktop','Modifica '+o.id,'edit','link','data-top="'+i+'"'))+'</tr>')):'')+
      (m.devices.length?'<details class="k-infos"><summary>'+m.devices.length+' apparecchi · '+chf(total)+status+'</summary>'+
        table(['Posizione','Descrizione','Codice','CHF'],multi(kitchenPurchases(result).slice(1),r=>'<tr>'+multi(r.slice(0,4),v=>cell(safe(String(v))))+'</tr>'))+'</details>':'')+
      (details.length?'<details class="k-infos" '+(m.fitIssues.length?'open':'')+'><summary>'+m.fitIssues.length+' criticità · '+m.fitNotes.length+' note di posa</summary>'+
        multi(m.fitIssues,s=>warn(safe(s)))+multi(m.fitNotes,s=>'<p>'+safe(s)+'</p>')+'</details>':'')+'</div>'
  }
  function offer(){
    app.modal('Aggiungi un mobile',act('kPatterns','Preleva da una composizione','layers','outline')+'<p>Misure della cassa in mm, nell’ordine larghezza, altezza e profondità. Puoi modificare ogni quota.</p>'+
      '<div class="k-choose">'+multi(recipeOptions,([type,label])=>{
        const r=recipes[type]
        return act('kNewUnit','<span><b>'+label+'</b><small>'+total(r)+' mm</small></span>',null,'template','data-type="'+type+'"')
      })+'</div>'+act('kInclude','Aggiungi il progetto aperto in Modello','plus','outline'))
  }
  function include(type){
    apply(()=>{
      const next=structuredClone(file)
      const entry=type?generateModule(type,next.modules[0].q):{type:'custom',q:structuredClone(app.current()),space:0}
      next.modules.push(entry)
      commit(next,next.modules.length-1,defaultMode(entry.q))
      app.close()
    })
  }
  function move(delta){
    const i=active+delta
    if(i<0||i>=file.modules.length)return
    const next=structuredClone(file)
    ;[next.modules[active],next.modules[i]]=[next.modules[i],next.modules[active]]
    commit(next,i,mode,editedIndex===i?active:editedIndex===active?i:editedIndex)
  }
  function replace(){
    const next=structuredClone(file),entry=next.modules[active]
    const original=entry.q
    entry.q=structuredClone(app.current())
    const label=recipes[entry.type].label+' · '
    if(entry.q.name===label+fmt(original.w))entry.q.name=label+fmt(entry.q.w)
    keepStock(next.modules[0].q,file.modules[0].q)
    if(editedIndex!==active)entry.type='custom'
    commit(followStack(next,result,active),active,'outer',active)
    app.notify('Modulo aggiornato. Per annullare usa ⌘ Z.')
  }
  function isolate(){
    editedIndex=active
    const q=structuredClone(file.modules[active].q)
    q.stock={...file.modules[0].q.stock}
    app.edit(q)
    app.notify('Premi Modello per ritrovare il mobile intero. Usa Aggiorna da Modello per riportare le modifiche del modulo isolato.')
  }
  function save(){
    saveAs('.cucina.incastro.json',JSON.stringify(documentForSave(file),null,2),'application/json')
  }
  function saveAs(suffix,data,type){
    app.saveFile(suffix,data,type,file.name)
  }
  function menu(categories=''){
    app.modal('Composizione cucina',categories+'<form id="kRename"><label>Nome della composizione<input aria-label="Nome composizione" name="name" maxlength="72" required value="'+safe(file.name)+'"></label><button class="primary">Rinomina</button></form>'+
      '<div class="filebuttons">'+act('open','Apri file','folder','outline')+act('save','Salva cucina','save','outline')+'</div>'+
      act('projectPath','Progetto','list','outline')+act('kHistory','Cronologia della cucina','undo','link')+
      '<p>Il file cucina contiene tutti i moduli. La composizione e il singolo mobile hanno salvataggi e cronologie distinti.</p>'+
      '<div class="filebuttons">'+act('kNew','Nuova composizione','plus','outline')+act('kExample','Esempio di 5 moduli','box','outline')+'</div>'+
      act('kPatterns','Composizioni modulari','layers','primary')+
      act('kEquipped','Esempio cucina con incassi','kitchen','outline')+
      act('kTrial','Variante con interferenze','kitchen','link')+
      act('backComparison','Quattro schiene DOMINO','joint','link')+
      '<p>Le misure proposte sono riferimenti dimensionali modificabili. Verifica i componenti reali e l’ingombro delle aperture.</p>')
  }
  function stockForm(){
    const q=file.modules[0].q,s=q.stock
    app.modal('Foglio comune e seghe','<form id="kStockForm">'+
      select('saw','Sega',s.saw,[['tsc','TSC 55'],['dewalt','DWE7492'],['mixed','TSC + DWE'],['compact','TSC + CSC SYS 50']])+
      field('w','Lunghezza',s.w)+field('h','Larghezza',s.h)+field('trim','Rifilo per lato',s.trim)+
      field('tsc','Solco TSC 55',s.tsc)+field('dewalt','Solco DWE7492',s.dewalt)+
      field('fence','Guida utile DWE',q.estimate.fence)+field('benchMax','Sezione max DWE',q.estimate.benchMax)+field('cross','Corsa trasversale',q.estimate.cross)+
      '<p>Le parti si raggruppano per materiale e spessore. In modalità mista controlla i limiti del banco. Corsa 0 esclude i tagli trasversali al banco.</p>'+
      '<p role="alert" class="k-error"></p><button class="primary">Applica a tutti i moduli</button></form>')
    const form=document.getElementById('kStockForm')
    for(const el of form.querySelectorAll('[data-field]')){
      el.dataset.kstock=el.dataset.field
      delete el.dataset.field
    }
  }
  function submit(form,number){
    const next=structuredClone(file)
    if(form.id==='kRename')next.name=form.elements.name.value.trim()
    else if(form.id==='kStockForm'){
      for(const el of form.querySelectorAll('[data-kstock]')){
        const k=el.dataset.kstock,v=k==='saw'?el.value:number(el.value)
        for(const {q} of next.modules)(Object.hasOwn(q.stock,k)?q.stock:q.estimate)[k]=v
      }
    }else return
    try{commit(next);app.close()}catch(e){
      const out=form.querySelector('.k-error')
      if(out)out.textContent=e.message
      else app.notify(e.message)
    }
  }
  function load(data,index=0){
    const next=readKitchen(data)
    ensure()
    // Prepara l’intera composizione prima di aggiornare la vista corrente.
    const target=Number.isInteger(index)&&next.modules[index]?index:0
    commit(next,target,'shell',-1,false,true)
    pins=false
    app.fresh()
    showModel()
  }
  function status(){
    const {conflicts,layout,view,model}=ensure()
    return {name:file.name,locate:conflicts.length||layout.unplaced.length?'':locateProblem(true)||jointLink(model),fastening:file.fastening,fastenerOverrides:file.fastenerOverrides,undo:!!past.length,redo:!!future.length,
      message:conflicts.length?'Moduli sovrapposti':layout.unplaced.length?'Pezzi fuori formato':stored?'Composizione salvata sul dispositivo':'Usa Salva per conservare la cucina',
      dims:total(model.coverExcess?{...view,...model.coverExcess}:view)+' mm',blocked:!!(conflicts.length||layout.unplaced.length)}
  }
  const actions={
    kModel:()=>showModel(),kStructure:()=>showModel(false),
    kComponents:b=>direct?.items.open(measureContext(),b?.dataset?.componentKey),
    kSpot:b=>{
      if(!focused||!document.getElementById('kStage'))showModel()
      direct?.problem(editContext({...ensure(),file},+b.dataset.unit,mode),+b.dataset.spot)
    },
    kInsideAdd:b=>apply(()=>partition(b,true)),kInsideRemove:b=>apply(()=>partition(b,false)),
    kInsidePick:b=>selectInside(b.dataset.id),
    kMeeting:b=>apply(()=>meetingDialog(app,file.modules[active].q,+b.dataset.bay,q=>{
      const next=structuredClone(file),old=file.modules[active].q
      next.modules[active].q=q
      if(q.bays.length!==old.bays.length)assemblyFrontLinks(next,old,active,insideIds())
      commit(next)
    })),
    kModuleStructure:()=>selectVano(active,selectedBay,selectedSpace,{inspect:true,editStructure:true}),
    kFronts:()=>selectVano(active,selectedBay,selectedSpace,{inspect:true,editStructure:false}),
    kFrontType:b=>apply(()=>frontChange('type',b.dataset.kind)),
    kClearDoors:()=>{
      const count=doorCount(file)
      if(!count)return
      app.modal('Rimuovere tutte le ante?', '<p>Verranno rimossi '+count+' battenti con cerniere, prese, inserti e relative lavorazioni. Cassetti, ripiani, schiene ed eventuali ante scorrevoli o di incassi resteranno al loro posto.</p>'+
        '<div class="filebuttons">'+act('close','Annulla',null,'outline')+act('kConfirmDoors','Rimuovi ante',null,'primary')+'</div>')
    },
    kConfirmDoors:()=>apply(()=>{
      if(!document.querySelector('#dialog[open] [data-act="kConfirmDoors"]'))return
      commit(withoutDoors(file));app.close()
      app.notify('Ante rimosse. Usa Annulla per ripristinarle.')
    }),
    kPatterns:()=>apply(()=>{
      ensure()
      patternDialog(app,app.current(),file,(next,i)=>{commit(next,i,'outer',-1);app.close();app.enter()})
    }),
    kPins:()=>{pins=!pins;cache=null;app.paint()},
    // Una conferma, un passaggio: l'avviso ricorda che Annulla separa.
    kUnify:b=>apply(()=>shareDialog(app,file,result,(next,text)=>{commit(next,active,'shell',-1);app.notify(text)},{ref:given(b,'ref')})),
    kIntegrate:b=>apply(()=>integrateDialog(app,file,result,+b.dataset.unit,(next,i,text)=>{commit(next,i,'shell',-1);app.notify(text)})),
    kJoin:b=>apply(()=>fuseDialog(app,file,result,given(b,'unit',active),(next,i,text)=>{commit(next,i,'outer',-1);app.notify(text)},{other:given(b,'other'),ref:given(b,'ref')})),
    kCovers:()=>apply(()=>coverDialog(app,file,result,active,next=>commit(next))),
    kIsland:()=>apply(()=>islandDialog(app,file,next=>commit(next))),
    kPosition:()=>apply(()=>positionDialog(app,file,active,(next,i)=>commit(next,i))),
    kSlides:()=>apply(()=>slidingDialog(app,file.modules[active].q,q=>{
      const next=structuredClone(file)
      next.modules[active].q=q;commit(next)
    })),
    kHandles:()=>apply(()=>handlesDialog(app,file.modules[active].q,q=>{
      const next=structuredClone(file)
      next.modules[active].q=q
      commit(next)
    },{profile:actions.kGrips,groups:()=>positionHandles(),local:()=>showDetails(false,true)},result.units[active].id)),
    kSelectHandles:()=>viewer?.toggleHandles(),
    kWheels:()=>apply(()=>showDetails(true)),
    kDetails:()=>apply(()=>showDetails()),
    kOpening:()=>apply(()=>opening()),
    kGrips:()=>apply(()=>gripDialog(app,file.modules[active].q,updated=>{
      const next=structuredClone(file)
      for(const a of updated)next.modules[a.index??active].q=a.q
      commit(next)
    },result.units)),
    kHistory:()=>historyDialog({key,read:readKitchen,restore:load,modal:app.modal,saveFile:app.saveFile}),
    kFitEditor:()=>incasso(),kAddTop:()=>apply(()=>worktop()),kWorktop:b=>apply(()=>worktop(b.dataset.top===undefined?(file.island?0:-1):+b.dataset.top)),
    kDevices:()=>{hideDevices=!hideDevices;cache=null;app.paint()},kPlay:()=>moveFronts(aperture?0:100,true),
    kCuts:()=>saveAs(' - Scassi.csv',encodeCSV(cutoutRows(result.model)),'text/csv;charset=utf-8'),
    kBuy:()=>saveAs(' - Apparecchi.csv',encodeCSV(kitchenPurchases(result)),'text/csv;charset=utf-8'),
    kEquipped:()=>{commit(asDefault(workshopKitchen(app.articles())),0,'shell',-1);app.close()},
    kTrial:()=>{commit(asDefault({...equippedKitchen(app.articles()),name:'Cucina da verificare'}),0,'shell',-1);app.close()},
    kEditEdges:()=>edgeDialog(file.modules[active].q,app.modal,q=>{
      try{
        const next=structuredClone(file)
        next.modules[active].q=q;commit(next);return true
      }catch(e){app.notify(e.message);return false}
    }),
    kHardware:hardware,kAdd:offer,kNewUnit:b=>include(b.dataset.type),kInclude:()=>include(),
    kPick:b=>pick(+b.dataset.index),kWidth:b=>change('w',+b.dataset.width),
    kEdit:()=>{showModel(true,true);app.path('ingombro','sizes')},kIsolate:isolate,kReplace:()=>apply(replace),kLeft:()=>move(-1),kRight:()=>move(1),
    kExample:()=>{commit(asDefault(kitchenExample()),0,'shell',-1);app.close()},
    kAllDomino:()=>apply(()=>{
      const next=structuredClone(file)
      for(const {q} of next.modules)q.method='domino'
      commit(next)
    }),
    kNew:()=>{commit({...newKitchen(app.current()),fastening:app.current().method==='none'?'manual':'domino'},0,'shell',-1);app.close()},
    kStock:stockForm,
    kCopy:()=>apply(()=>{
      const next=structuredClone(file)
      next.modules.splice(active+1,0,{...structuredClone(next.modules[active]),space:0})
      delete next.modules[active+1].joinId
      commit(next,active+1,mode,editedIndex>active?editedIndex+1:editedIndex)
    }),
    kRemove:()=>apply(()=>{
      if(file.modules.length<2)return
      const next=structuredClone(file)
      next.modules.splice(active,1)
      commit(next,Math.min(active,next.modules.length-1),mode,editedIndex===active?-1:editedIndex>active?editedIndex-1:editedIndex)
    }),
    kFit:()=>viewer?.fit('iso'),kFront:()=>viewer?.fit('front'),kRear:()=>viewer?.fit('rear'),
    kOpen:()=>{open=!open;app.paint()},
    kHighlight:()=>{highlight=!highlight;app.paint()},
    kSheetBook:()=>saveAs(' - Tagli.html',kitchenSheets(result),'text/html;charset=utf-8'),
    kLocksCSV:()=>saveAs(' - Giunti.csv',encodeCSV([cutTitles,...connectorExport(result.model.connectors)]),'text/csv;charset=utf-8'),
    kShapes:()=>saveAs(' - Sagome.csv',encodeCSV(profileRows(result.model)),'text/csv;charset=utf-8'),
    kCSV:()=>saveAs(' - Taglio.csv',encodeCSV(kitchenRows(result)),'text/csv;charset=utf-8'),
    kBores:()=>saveAs(result.model.notches.length?' - Ferramenta.csv':' - Forature.csv',encodeCSV(hardwareRows(result.model)),'text/csv;charset=utf-8'),
    kCutOBJ:()=>saveAs(' - Sedi.obj',exportOBJ(result.model,'mortises'),'text/plain;charset=utf-8'),
    kExplodedOBJ:()=>saveAs(' - Esploso.obj',exportOBJ(result.model,'exploded',result.view),'text/plain;charset=utf-8'),
    kOBJ:()=>saveAs(' - Mobili.obj',exportOBJ(result.model,result.model.tenons.length||result.model.connectors?.cuts.length?'assembly':result.model.holes.length||result.model.notches.length?'mortises':'panels'),'text/plain;charset=utf-8'),
    kDraw:()=>saveAs(' - Tavole.html',standaloneDrawings(file,batchDrawings(result)),'text/html;charset=utf-8')
  }
  function browse(index=active,key){
    if(!focused)showModel()
    direct?.items.open(editContext({...ensure(),file},index,mode),key)
  }
  return {conflicts:()=>viewer&&document.getElementById('kStage')?spotView:null,resume:()=>{ensure();showModel(stored||focused)},fields,findPanels,locate,browse,opening,page,render,menu,load,status,actions,submit,change,undo,save,pick,use,showModel,focused:()=>focused,
    hasProject:()=>stored||focused||past.length>0||future.length>0,
    selectingHandles:()=>!!viewer?.selectingHandles(),fieldFeedback,previewField,clearMeasure:()=>{viewer?.endHandles();direct?.hide()},
    endFeedback:()=>{if(direct?.fieldActive())selectQuote()},
    previewSide:height=>previewSide(file.modules[active].q,selectedBay,selectedSpace,height),
    inspectorTitle:()=>focused&&!structure&&!selection?'Modello completo':focused&&!structure&&editableFronts(file.modules[active].q)?'Vani e frontali':'Struttura modulo',
    baseUnit:()=>{const {units}=ensure();return {...units[active],units,mode,selectedBay,locked:!!file.island?.finishedHeight&&underTop(units[active])}},
    saveUnit:(index,q)=>{
      ensure()
      const next=structuredClone(file)
      next.modules[index].q=q
      app.enter();commit(followStack(next,result,index),index)
    },
    activeKitchen:()=>{
      if(!file){try{if(!storage.getItem(key))return null}catch{return null}}
      return ensure()
    },
    context:()=>({...ensure(),file,combined:true,articles:new Map(result.units.flatMap(u=>Array.from(app.mounts(u.q,u.model,u.id))))}),
    commit:next=>commit(next),
    // Modo di puntamento del percorso e gestore del clic nel modo «colore».
    aim:setAim,paint:fn=>{paintTool=fn;viewer?.paint(fn)},
    // Bozza del secchiello mostrata nel modello, per codice del pezzo.
    coats:map=>{paintCoats=map;viewer?.coats(map)},
    keepDraft:run=>direct?direct.keeping(run):run(),
    // Agganci del percorso: stesso modulo, stesso vano e stessa cronologia del 3D.
    setMeasure:value=>{measure=mode=value;app.fields();selectQuote()},
    spot:()=>({index:active,mode,bay:selectedBay,space:selection?selectedSpace:-1}),
    spots:list=>{spotList=list;viewer?.spots(list)},modeOf:i=>i===active?mode:defaultMode(file.modules[i].q),
    select:(index,bay=0,space=0)=>{ensure();selectVano(index,bay,space,{editStructure:false})},
    // `order` è presente dopo un riordino: per ogni posizione, quella di partenza.
    apply:(next,index,order,restoring=false)=>{
      const {q}=next.modules[index]
      if(!q.bays[selectedBay])selectedBay=0
      if(selectedSpace>(q.bays[selectedBay].n||0))selectedSpace=0
      aperture=0;movePart=''
      commit(next,index,index===active?mode:defaultMode(q),restoring?-1:order&&editedIndex>=0?order.indexOf(editedIndex):editedIndex,true,restoring)
    },
    // I moduli di una coppia si accendono mentre la sua riga è sotto il puntatore.
    mark:list=>{if(String(list)===String(marked))return;marked=list;render()},
    fronts:()=>open,setFronts:on=>{open=on;aperture=0;movePart=''},
    pathFeedback:(key,title,value,draft)=>{
      if(!direct)return
      const context=measureContext()
      direct.focus(context,key,selectedBay,title,value,draft&&(()=>fileDraft(context.source,active,draft())))
    },
    chooseSheet:i=>{sheet=i;app.paint()},book:()=>kitchenBook(result)}
}
