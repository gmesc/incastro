import {meetingButton} from './battuta-ui.js'
import {insideControls} from './interni-ui.js'
import {bayFrame,bayTitle} from './struttura.js'
import {fmt} from './misure.js'
import {measureList,depthBudget} from './ingombri.js'
import {assignSpace,drawerLimit,spaceChoices,changeHand} from './scelta-spazi.js'
import {zoneAt,spaceBounds,doorHand} from './spazi.js'
import {names,opposite} from './viste.js'
import {hoverBars,reducedMotion,selectionMarker,slideHighlight,switchTiming} from './selezione.js'

export function spazio({$, $$,ui,state,setBay,fields,components,closed,hardwareLinks,smallScreen,
  closeSide,showPanel,highlight,modelView,renderWork,change,update,notify,number,expand,route=()=>false}){
  hoverBars()
  const {act,section,count,field,toggle,multi,dims}=ui
  // Un solo pannello di progetto. La sua apertura non chiama mai il renderer.
  const deck=$('workspace'), dock=$('bayDock'), editor=$('editMeasure'), list=$('bayList')
  const titleFor={sizes:'Misure esterne',bays:'Vani',shelves:'Ripiani e frontali',build:'Struttura',material:'Materiali',parts:'Pannelli'}
  const toolButtons=$$('#tools button[data-tool]')
  function toolFields(name=deck.dataset.tool){
    const {p,m,bay,sel}=state()
    const local=group=>m.parts.filter(o=>o.role===group)
    function boardFields(panels){
      if(!panels.length)return ''
      return section('Spessori singoli',multi(panels,o=>field('thickness.'+o.id,o.name,o.t))+
        '<p class="note">Usa 0 per seguire lo spessore della scocca.</p>')
    }
    switch(name){
      case 'sizes':
        return section('',field('w','Larghezza',p.w)+field('h','Altezza',p.h)+field('d','Profondità',p.d)+
          '<div class="sideMeasures">'+measureList(p,m)+depthBudget(p,m)+'</div>'+
          act('projectPath','Progetto','list','link'))
      case 'shelves':{
        const links=hardwareLinks(p.bays[bay])
        const inside=insideControls(ui,p,m,bay,space)
        return section('',meetingButton(act,p,m,bay)+(p.bays[bay].drawers?links+inside:inside+links))
      }
      case 'bays':{
        const {row}=bayFrame(p,bay)
        const size=p.rows?p.rows.bands[row].count:p.bays.length
        const rows=p.rows?'<div class="widthList">'+multi(m.openings,(o,i)=>o.column?'':act('row','Fila '+(o.row+1)+' · '+p.rows.bands[o.row].count+' '+(p.rows.bands[o.row].count===1?'vano':'vani'),null,'','data-index="'+i+'" aria-pressed="'+(row===o.row)+'"'))+'</div>':''
        return section('',rows+count('bays',p.rows?'Vani fila '+(row+1):'Vani verticali',size,1,6)+
          '<div class="widthList">'+multi(m.openings,(o,i)=>o.row===row?selectBay(i):'')+'</div>'+
          (size>1?act('widths','Larghezze','width','link'):''))+
          boardFields(local('divider').filter(o=>!p.rows||bayFrame(p,+o.id.slice(1)-1).row===row))
      }
      case 'material':
        return section('',field('t','Spessore',p.t)+toggle('grain','Rispetta la vena',p.grain))+
          '<div class="sh-part-tools">'+act('finish',sel?'Materiale di '+sel:'Per pannello','material','link')+
          (p.mat==='mdf'?act('mdfColor','Colore MDF','','link','style="--mdf:'+ (p.mdfTint||'#bf9567') +'"'):'')+'</div>'
      default:return ''
    }
  }
  // Coordinate locali al piano di lavoro, indipendenti dalla scena 3D.
  const toolbox=$('toolbox'), grip=$('moveTools'), surface=$('toolSurface')
  let dragTools, toolPosition
  function placeTools(pos){
    toolPosition=pos
    // La distanza dal bordo resta costante. Il CSS limita la posizione
    // in base alle dimensioni della bolla nello stesso fotogramma.
    const room=(size,origin)=>size-6-Math.max(6,origin)+'px'
    toolbox.style.setProperty('--room-x',room(deck.clientWidth,pos.x))
    toolbox.style.setProperty('--room-y',room(deck.clientHeight,pos.y))
    toolbox.setAttribute('data-floating','')
  }
  function toolOrigin(){
    const box=toolbox.getBoundingClientRect(),area=deck.getBoundingClientRect()
    return {x:box.left-area.left,y:box.top-area.top}
  }
  const toolBounds=new ResizeObserver(()=>{if(toolPosition)placeTools(toolPosition)})
  toolBounds.observe(deck)
  toolbox.addEventListener('pointerdown',e=>{
    if(!deck.dataset.tool||!e.isPrimary||e.button!==0||!e.target.closest('#toolHead,#tools'))return
    const capture=e.target.closest('button,#toolHead,#tools')
    dragTools={id:e.pointerId,x:e.clientX,y:e.clientY,origin:toolOrigin()}
    capture.setPointerCapture(e.pointerId)
  })
  toolbox.addEventListener('pointermove',e=>{
    if(dragTools?.id!==e.pointerId)return
    const dx=e.clientX-dragTools.x,dy=e.clientY-dragTools.y
    if(!toolbox.hasAttribute('data-dragging')){
      if(Math.hypot(dx,dy)<5)return
      toolbox.setAttribute('data-dragging','')
      // A fine trascinamento il clic va al contenitore, mai al pulsante di partenza.
      toolbox.setPointerCapture(e.pointerId)
    }
    placeTools({x:dragTools.origin.x+dx,y:dragTools.origin.y+dy})
  })
  function stopMovingTools(){
    dragTools=null
    toolbox.removeAttribute('data-dragging')
  }
  toolbox.addEventListener('lostpointercapture',e=>{
    if(dragTools?.id===e.pointerId&&!toolbox.hasPointerCapture(e.pointerId))stopMovingTools()
  })
  grip.addEventListener('keydown',e=>{
    const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
    if(!dir)return
    e.preventDefault()
    const {x,y}=toolOrigin(),step=e.shiftKey?40:10
    placeTools({x:x+dir[0]*step,y:y+dir[1]*step})
  })

  // Misura il fotogramma visibile prima di cambiare il contenuto. Anche un
  // secondo clic durante il movimento riparte dalle posizioni correnti.
  const toolIcons=toolButtons.map(b=>b.querySelector('svg'))
  const toolLabels=toolButtons.map(b=>b.querySelector('span'))
  const toolHighlight=$('toolHighlight')

  const toolTiming={...switchTiming,duration:310}
  const navHighlight=selectionMarker('navHighlight')
  function syncNavigation(){
    const selected=document.querySelector('header nav button[aria-pressed=true]')
    const group=selected?.closest('.dropdown')
    for(const menu of $$('header nav .dropdown')){
      menu.classList.toggle('currentNav',menu===group)
      const trigger=menu.querySelector('.drop')
      if(menu===group)trigger.setAttribute('aria-current','true')
      else trigger.removeAttribute('aria-current')
    }
    const open=document.querySelector('header nav .drop[aria-expanded=true]')
    navHighlight.moveTo(open||group?.querySelector('.drop')||selected)
  }
  const viewButtons=$$('#cam [data-view]')
  const viewHighlight=selectionMarker('viewHighlight')
  function setActiveView(view){
    const active=viewButtons.find(b=>b.dataset.view===view||view&&opposite[b.dataset.view]===view)
    for(const b of viewButtons){
      const key=b.dataset.view,other=opposite[key]
      b.setAttribute('aria-pressed',b===active)
      if(!other)continue
      const shown=b===active?view:key
      b.firstChild.nodeValue=names[shown]
      b.dataset.direction=shown
      b.title='Clic per '+names[key]+' · Clic destro o Maiusc + Spazio per '+names[shown===key?other:key]
      b.setAttribute('aria-keyshortcuts','Shift+Space')
    }
    for(const b of $$('#pieceCam [data-view]'))b.setAttribute('aria-pressed',b.dataset.view===view)
    viewHighlight.moveTo(active)
  }
  setActiveView(document.querySelector('#cam [aria-pressed=true]').dataset.view)

  const doorsHighlight=selectionMarker('doorsHighlight')
  const referenceHighlight=selectionMarker('referenceHighlight')
  const workHighlights=[
    {group:'.sheetbar',key:'index',id:'sheetHighlight'},
    {group:'.dfTabs',key:'mode',id:'jointViewHighlight'},
    {group:'.dfMarks',key:'index',id:'jointMarkHighlight'},
    {group:'.filterbar',key:'filter',id:'filterHighlight'}
  ].map(entry=>({...entry,marker:selectionMarker(entry.id)}))

  function work(refresh=false){
    // Le schede di officina ricreano i pulsanti. Conserva il fotogramma
    // dell'indicatore e riallinealo dopo il ripristino di scroll e focus.
    const previous=workHighlights.map(({id,key})=>{
      const el=$(id)
      return {value:el?.parentElement.dataset[key],rect:el?.getBoundingClientRect()}
    })
    renderWork(refresh)
    for(const [i,{group,key,marker}] of workHighlights.entries()){
      const active=$('work').querySelector(group+' > button[aria-pressed=true]')
      const {value,rect}=previous[i]
      marker.moveTo(active,!refresh&&value!==active?.dataset[key]?rect??null:null)
    }
  }

  let toolAnimations=[],heightMotion,highlightMotion,contentMotion
  function cancelToolSwitch(){
    heightMotion?.cancel()
    highlightMotion?.cancel()
    contentMotion?.cancel()
  }
  function cancelToolMotion(){
    for(const a of toolAnimations)a.cancel()
    toolAnimations=[]
    cancelToolSwitch()
  }
  function prepareToolSwitch(){
    // Il cambio di scheda non interrompe le icone ancora in movimento.
    const start=toolbox.getBoundingClientRect().height
    const previous=toolHighlight.getBoundingClientRect()
    cancelToolSwitch()
    return ()=>{
      // Misure effettive, già limitate all'area di lavoro. Al termine torna
      // l'altezza naturale, senza trasformazioni sui campi o sul testo.
      const end=toolbox.getBoundingClientRect().height
      if(Math.abs(start-end)>.5){
        heightMotion=toolbox.animate([{height:start+'px'},{height:end+'px'}],switchTiming)
      }
      // Lo sfondo segue il pulsante anche se l'altezza è già al limite.
      highlightMotion=slideHighlight(toolHighlight,previous)
      if(!surface.getAnimations().length){
        contentMotion=$('side').animate([{opacity:.25},{opacity:1}],{duration:160,easing:'ease-out'})
      }
    }
  }
  function prepareToolMotion(open){
    if(!toolbox.offsetWidth||reducedMotion.matches){cancelToolMotion();return}
    if(open&&deck.dataset.tool)return prepareToolSwitch()
    const start=open||surface.getAnimations().length?surface:$('tools')
    const from=start.getBoundingClientRect()
    const icons=toolIcons.map(el=>el.getBoundingClientRect())
    cancelToolMotion()
    return ()=>{
      const to=surface.getBoundingClientRect()
      const targets=toolIcons.map(el=>el.getBoundingClientRect())
      const dx=from.x-to.x,dy=from.y-to.y
      toolAnimations.push(surface.animate([
        {transform:`translate(${dx}px,${dy}px)`,width:from.width+'px',height:from.height+'px'},
        {transform:'none',width:'100%',height:'100%'}
      ],toolTiming))
      toolIcons.forEach((el,i)=>{
        const a=icons[i],b=targets[i]
        const x=a.x-b.x+(a.width-b.width)/2,y=a.y-b.y+(a.height-b.height)/2
        const transform=`translate(${x}px,${y}px) scale(${a.width/b.width})`
        toolAnimations.push(el.animate([{transform},{}],toolTiming))
      })
      // La presa è attiva subito. Contenuto ed etichette compaiono quando
      // le icone sono quasi in posizione, con lo stesso ritmo nei due versi.
      const reveal={delay:150,duration:160,fill:'backwards',easing:'ease-out'}
      const details=open?[$('side'),$('collapseTools'),toolHighlight]:toolLabels
      for(const el of details)toolAnimations.push(el.animate([{opacity:0},{opacity:1}],reveal))
    }
  }
  function cancelSelectionMotion(){
    cancelToolMotion()
    viewHighlight.cancel()
    navHighlight.cancel()
    doorsHighlight.cancel()
    referenceHighlight.cancel()
    for(const {marker} of workHighlights)marker.cancel()
  }
  window.addEventListener('resize',cancelSelectionMotion)
  reducedMotion.addEventListener('change',cancelSelectionMotion)
  function hideInspector(fromEscape){
    if(deck.hasAttribute('data-percorso')){openBays(false);return}
    const name=deck.dataset.tool
    if(!name)return
    const returnHome=prepareToolMotion(false)
    const restore=fromEscape||toolbox.contains(document.activeElement)
    stopMovingTools()
    toolPosition=null
    toolbox.removeAttribute('data-floating')
    toolbox.style.removeProperty('--room-x')
    toolbox.style.removeProperty('--room-y')
    openBays(false)
    delete deck.dataset.tool
    $('side').removeAttribute('aria-labelledby')
    toolButtons.forEach(el=>el.setAttribute('aria-expanded','false'))
    if(restore){
      const button=toolButtons.find(b=>b.dataset.tool===name)
      button.setAttribute('data-returned','')
      button.focus({preventScroll:true})
    }
    returnHome?.()
  }
  function showInspector(name){
    if(route(name))return
    if(deck.dataset.tool===name){closeSide();return}
    const reveal=prepareToolMotion(true)
    openBays(false)
    deck.dataset.tool=name
    for(const button of toolButtons){
      const active=button.dataset.tool===name
      button.setAttribute('aria-expanded',active)
      if(active)button.append(toolHighlight)
    }
    $('toolTitle').textContent=titleFor[name]
    $('side').setAttribute('aria-labelledby','toolTitle')
    showPanel(name==='parts'?'components':'settings')
    if(name==='parts')components()
    else{
      if(name==='build')closed.delete('model-Costruzione')
      if(name==='shelves'&&state().sel)highlight('')
      if(name==='shelves')syncBench()
      if(name==='bays')state().scene?.refreshOutline()
      fields()
      $('settings').scrollTop=0
    }
    $('side').scrollTop=0
    grip.focus({preventScroll:true})
    reveal?.()
  }
  for(const b of toolButtons){
    b.setAttribute('aria-expanded','false')
    b.onblur=()=>b.removeAttribute('data-returned')
    b.onclick=()=>showInspector(b.dataset.tool)
  }
  // `quiet` sceglie il vano senza cambiare sezione: la decide chi chiama.
  function pickBay(index,j=-1,quiet=false){
    setSpace(index,j)
    setBay(index)
    const {sel,scene}=state()
    if(deck.dataset.tool!=='shelves'&&!quiet)showInspector('shelves')
    else fields()
    if(sel)highlight('')
    else {syncBench();scene?.select('')}
    if(!scene)modelView()
  }
  for(const item of $$('#finishes button[data-wood]')){
    item.onclick=()=>{if(item.dataset.wood!==state().p.mat)change('mat',item.dataset.wood)}
  }
  // Misura il menu entro la testata prima di allinearlo alla voce.
  function alignMenu(button){
    const menu=$(button.getAttribute('aria-controls'))
    const margin=8
    menu.style.removeProperty('left')
    const bar=button.closest('header').getBoundingClientRect()
    const anchor=button.getBoundingClientRect().left-bar.left
    const limit=bar.width-margin-menu.getBoundingClientRect().width
    menu.style.left=Math.max(margin,Math.min(anchor,limit))+'px'
  }
  window.addEventListener('resize',()=>$$('.drop[aria-expanded=true]').forEach(alignMenu))
  function openBays(on){
    list.hidden=!on
    $('bayPick').setAttribute('aria-expanded',on)
    if(on){
      const item=list.querySelector('[aria-pressed=true]')
      item?.focus({preventScroll:true})
      item?.scrollIntoView({block:'nearest',inline:'nearest'})
    }
  }
  $('bayPick').onclick=()=>openBays(list.hidden)
  list.onclick=()=>{openBays(false);$('bayPick').focus()}
  let space=-1,lastBay=-1
  const spaceSelect=$('shelfSpace'),quantity=$('spaceCount'),addDrawer=$('fronts').querySelector('[data-drawers]')
  spaceSelect.onchange=()=>pickBay(state().bay,Number(spaceSelect.value))
  const assign=(type,n)=>{
    const {p,bay}=state()
    try{update(assignSpace(p,bay,space,type,n))}
    catch(e){notify(e.message);syncBench()}
  }
  for(const b of $$('button[data-doors]'))b.onclick=()=>{
    const doors=Number(b.dataset.doors)
    if(space<0)change('doors',doors)
    else assign(['open','single','double'][doors])
  }
  addDrawer.onclick=()=>{
    if(space<0){$('hardwareTools').dataset.createDrawer='1';$('hardwareTools').click();return}
    if(!zoneAt(state().p.bays[state().bay],space)?.count)assign('drawers',1)
    else quantity.focus()
  }
  quantity.onchange=()=>assign('drawers',Number(quantity.value))
  const hand=$('spaceHand')
  hand.onclick=()=>{
    const {p,bay}=state(),b=p.bays[bay]
    try{update(changeHand(p,bay,space,doorHand(b,zoneAt(b,space))==='sx'?'dx':'sx'))}
    catch(e){notify(e.message);syncBench()}
  }
  function syncSpace(p,bay,b){
    if(lastBay!==bay){space=-1;lastBay=bay}
    const whole=!b.zones&&!b.drawers
    if(space>b.n)space=b.n
    if(!b.n)space=0
    else if(space<0&&!whole)space=b.zones?.[0]?.first??0
    const active=space<0?b:zoneAt(b,space),n=active?.count||0
    hand.hidden=active?.doors!==1||!!p.builtin
    if(!hand.hidden){
      const right=doorHand(b,space<0?null:active)==='dx'
      hand.lastElementChild.textContent='Cerniere a '+(right?'destra':'sinistra')
      hand.title='Inverti apertura · sposta le cerniere a '+(right?'sinistra':'destra')
      hand.setAttribute('aria-label',hand.lastElementChild.textContent+'. '+hand.title)
      $('fronts').querySelector('[data-doors="1"] svg').style.transform=right?'scaleX(-1)':''
    }else $('fronts').querySelector('[data-doors="1"] svg').style.transform=''
    const options=spaceChoices(p,bay,whole)
    spaceSelect.replaceChildren(...options.map(([i,title])=>new Option(title,i,false,space===i)))
    spaceSelect.hidden=!b.n&&!p.sliding&&!p.family
    $('insideTools').hidden=!!p.family||!!p.builtin
    const tool=$('hardwareTools')
    tool.dataset.space=String(space)
    tool.dataset.act=p.sliding?'sliding':'hardware'
    tool.title=p.sliding?'Regola le ante scorrevoli e la direzione':'Frontali e posa · Ante e cassetti'
    tool.setAttribute('aria-label',tool.title)
    $('fronts').hidden=!!p.sliding
    $('groupFronts').hidden=!!p.sliding||!!p.builtin||!!p.family
    $('targetBay').dataset.space=String(space)
    state().scene?.refreshOutline()
    const max=space<0||p.sliding?null:drawerLimit(p,bay,space)
    const partition=p.bays[bay].partitions?.some(s=>s.space===space)
    addDrawer.disabled=max===0
    addDrawer.title=partition?'Spazio occupato dal separatore':space<0?'Configura i cassetti nell’editor':max?'Cassetti · massimo '+max:'Spazio insufficiente per le guide'
    $('spaceQuantity').hidden=!n
    if(n){
      const choices=Array.from({length:max},(_,i)=>new Option(i+1,i+1,false,n===i+1))
      if(n>max){
        const current=new Option(n+' · da verificare',n,true,true)
        current.disabled=true
        choices.push(current)
      }
      quantity.replaceChildren(...choices)
      quantity.disabled=!max
      quantity.nextElementSibling.textContent='Max '+max
    }
    const hint=$('spaceHint')
    hint.textContent=p.sliding?'Ante scorrevoli. Usa il pulsante dei cursori per regolare il verso o rimuovere le piste.':
      partition?'Rimuovi il separatore se vuoi inserire cassetti in questo spazio.':
      max===0?'La guida non entra. Aumenta la luce o cambia le guide nell’editor.':
      active?.last>active?.first?'Anta continua. Una modifica qui la divide in corrispondenza dei ripiani.':''
    hint.hidden=!hint.textContent
    const buttons=$$('#fronts button')
    const chosen=n?addDrawer:buttons[active?.doors||0]
    for(const button of buttons)button.setAttribute('aria-pressed',button===chosen)
    doorsHighlight.moveTo(chosen)
  }
  function selectBay(i,cls=''){
    const {p,m,bay}=state(),label=bayTitle(p,i)
    return '<button class="'+cls+'" data-index="'+i+'" data-act="bay" title="'+label+' · '+fmt(m.openings[i].width)+' mm" aria-label="'+label+'" aria-pressed="'+(i===bay)+'">'+
      (cls?i+1:label+'<small>'+fmt(m.openings[i].width)+' mm</small>')+'</button>'
  }
  function syncBench(){
    const {p,m,bay,scene}=state()
    const current=p.bays[bay],selected=m.openings[bay]
    if(!selected){
      $('bayKeys').replaceChildren()
      for(const el of $$('[data-wood]'))el.setAttribute('aria-pressed',el.dataset.wood===p.mat)
      return
    }
    const n=p.rows?p.rows.bands.length-1:current.n
    $('shelfCount').textContent=n
    $('shelving').querySelector('span').textContent=p.rows?'Passanti':'Ripiani'
    const remove=dock.querySelector('[data-act=dec]')
    const occupied=p.rows?p.bays.some((b,i)=>m.openings[i].row===n&&(b.doors||b.drawers||b.zones?.length)):current.zones?current.zones.some(z=>z.last===current.n):current.drawers&&current.doors&&current.n===1
    remove.disabled=!n||!!occupied
    remove.title=occupied?'Libera lo spazio sopra l’ultimo ripiano prima di rimuoverlo.':'Togli un ripiano'
    dock.querySelector('[data-act=inc]').disabled=n>=12
    $('setLevels').disabled=!n
    if(deck.dataset.tool==='shelves'&&!p.builtin)syncSpace(p,bay,current)
    $('bayPick').querySelector('b').textContent=bayTitle(p,bay)
    $('bayPick').querySelector('small').textContent=dims(selected.width,selected.height??m.H)+' mm'
    list.innerHTML=multi(m.openings,(_,i)=>selectBay(i))
    if($('bayKeys').children.length!==m.openings.length)$('bayKeys').innerHTML=multi(m.openings,(_,i)=>selectBay(i,'pin'))
    for(const [i,b] of $$('#bayKeys button').entries()){
      b.setAttribute('aria-pressed',i===bay)
      b.title=bayTitle(p,i)+' · '+fmt(m.openings[i].width)+' mm'
    }
    const unit=42/p.w
    $('miniPlan').innerHTML=multi(m.openings,({x,width,ys},i)=>{
      const f=bayFrame(p,i)
      const left=f.first?0:x-f.leftT/2,right=f.last?p.w:x+width+f.rightT/2
      const X=3+left*unit,W=(right-left)*unit,Y=40-36*(f.high+(f.ceiling?0:f.topT/2)-p.base-p.t)/m.H
      const H=40-36*(f.low-(f.floor?0:f.bottomT/2)-p.base-p.t)/m.H-Y
      const lines=ys.map(y=>'M'+X+' '+(40-36*y/m.H)+'h'+W).join('')
      const slot=bay===i&&space>=0&&space<=ys.length?spaceBounds(p,ys,space,space,i):null
      const fill=slot?'<rect x="'+X+'" y="'+(40-36*(slot.high-p.base-p.t)/m.H)+'" width="'+W+'" height="'+(36*(slot.high-slot.low)/m.H)+'" fill="#a5e2ff"/>':''
      return '<g stroke="'+(bay===i?'#047bb3':'#6e8c9c')+'" stroke-width="1.6" fill="'+(bay===i&&!slot?'#a5e2ff':'white')+'"><rect x="'+X+'" y="'+Y+'" width="'+W+'" height="'+H+'"/>'+fill+'<path d="'+lines+'"/></g>'
    })
    for(const el of $$('[data-wood]'))el.setAttribute('aria-pressed',el.dataset.wood===p.mat)
    if(!scene)$('pins')?.setAttribute('hidden','')
  }
  const quoteNames={w:'Larghezza',h:'Altezza',d:'Profondità'}
  $('measurements').innerHTML=multi(Object.entries(quoteNames),([k,title])=>
    '<button hidden data-size="'+k+'" title="Modifica '+title.toLowerCase()+'"></button>')
  let editKey
  function finishMeasure(refocus){
    editor.hidden=true
    delete $('valueMM').dataset.measureKey
    if(refocus&&editKey)document.querySelector('[data-size="'+editKey+'"]')?.focus({preventScroll:true})
    editKey=''
  }
  function editDimension(b){
    editKey=b.dataset.size
    editor.hidden=false
    editor.querySelector('label').textContent=quoteNames[editKey]
    const rect=$('stage').getBoundingClientRect(),r=b.getBoundingClientRect()
    editor.style.left=Math.min(Math.max(10,r.x-rect.x+r.width/2-editor.offsetWidth/2),rect.width-editor.offsetWidth-10)+'px'
    editor.style.top=Math.min(Math.max(10,r.y-rect.y+r.height/2-editor.offsetHeight/2),rect.height-editor.offsetHeight-10)+'px'
    $('valueMM').dataset.measureKey=editKey
    $('valueMM').value=fmt(state().p[editKey])
    $('valueMM').select()
  }
  for(const el of $$('[data-size]'))el.onclick=()=>editDimension(el)
  editor.onsubmit=e=>{
    e.preventDefault()
    const v=number($('valueMM').value)
    if(!Number.isFinite(v)){notify('Inserisci una misura in millimetri.');$('valueMM').select();return}
    if(update({...state().p,[editKey]:v}))finishMeasure(true)
    else $('valueMM').select()
  }
  editor.onkeydown=e=>{
    if(e.key==='Escape'){e.preventDefault();$('toast').hidden=true;finishMeasure(true)}
    e.stopPropagation()
  }
  window.addEventListener('resize',()=>finishMeasure(false))
  function outside(e){
    const t=e.target
    if(!list.hidden&&!t.closest('#bayList,#bayPick'))openBays(false)
    if(editKey&&!t.closest('#editMeasure,[data-size]'))finishMeasure(false)
  }
  document.addEventListener('pointerdown',outside,true)
  document.addEventListener('focusin',outside,true)
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!list.hidden){
      openBays(false);$('bayPick').focus()
      e.stopImmediatePropagation()
    }
  },true)
  // Ripristina gli strumenti quando il comando di espansione non entra più nella barra.
  smallScreen.addEventListener('change',e=>{
    if(e.matches&&deck.classList.contains('expanded'))expand(false)
  })

  function setSpace(i,j){lastBay=i;space=j}
  return {work,syncBench,alignMenu,syncNavigation,setActiveView,hideInspector,showInspector,toolFields,pickBay,setSpace,referenceHighlight,activeSpace:()=>space}
}
