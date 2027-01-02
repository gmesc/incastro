import {pressureControl} from './punto-apertura.js'
import {spotEditor} from './avvisi-modello.js'
import {componentEditor} from './componenti-ui.js'
import {components,componentFor} from './componenti.js'
import {impactFeedback} from './impatto.js'
import {fmt,round} from './misure.js'
import {readNum} from './quoteprofilo.js'
import {esc} from './shop-dati.js'
import {icon} from './icons.js'
import {hasFront} from './posa.js'
import {shellOf} from './cucina.js'
import {measureList,depthBudget} from './ingombri.js'
import {dimensions,directionTitle,dimensionSpan,trialDimension,liftNote,worldId} from './quote-modello.js'
import {bound,outline,lineGeometry,fieldGuide,stackGuide,feedbackCaption,guideName} from './guida-quote.js'

const button=(key,title,symbol)=>'<button type="button" data-direct="'+key+'" title="'+title+'" aria-label="'+title+'">'+icon(symbol,17)+'</button>'
const svg='<svg class="dq-guide" aria-hidden="true"></svg>'
const center=(el,x,y)=>{el.style.left=x+'px';el.style.top=y+'px'}
const mm=v=>fmt(v)+' mm'
const titleOf=d=>d.shell?d.note:directionTitle[d.key]||d.label
const shown=e=>e&&e.offsetWidth&&getComputedStyle(e).visibility!=='hidden'

// Un solo strumento per banco e composizione. Il progetto corrente è
// immutabile per tutta la durata del gesto, compresi i cambi di ambito.
export function directEditor(host,viewer,api){
  const layer=document.createElement('div')
  layer.className='direct-quote'
  layer.hidden=true
  layer.innerHTML=svg+
    '<button type="button" class="dq-arrow" aria-label="Trascina per modificare la quota" title="Trascina · Maiusc per 10 mm · Alt per 0,1 mm">'+
      '<svg viewBox="0 0 42 32" aria-hidden="true"><path d="M3 11H21V3L39 16L21 29V21H3Z"/></svg></button>'+
    '<button type="button" class="dq-chip"></button><button type="button" data-direct="push" hidden></button>'+
    '<div class="dq-info" role="status" hidden></div>'+
    '<section class="dq-card" data-direct-edit role="group" aria-label="Modifica sul modello">'+
      '<div class="dq-head"><strong></strong><button type="button" class="dq-compare" aria-pressed="false" title="Tieni premuto per vedere prima della modifica" aria-label="Tieni premuto per confrontare con la misura iniziale">'+icon('eye',15)+'Prima</button>'+button('front','Mostra frontali','doors')+button('remove','Rimuovi componente · Canc','trash')+button('close','Chiudi e annulla la modifica','close')+'</div>'+
      '<div class="dq-modes" role="group" aria-label="Quota da modificare"></div>'+
      '<div class="dq-row"><label><input type="text" inputmode="decimal" autocomplete="off" data-direct-value><small>mm</small></label>'+
        button('reset','Ripristina valore automatico','reset')+button('apply','Applica quota','check')+'</div>'+
      '<label class="dq-all"><input type="checkbox"><span></span></label>'+
      '<div class="dq-opening" hidden><button type="button" data-direct="configure" hidden></button></div><p class="dq-note" role="status" aria-live="polite"></p><div class="dq-results" aria-live="polite" hidden></div></section>'+
      '<div data-direct-edit class="dq-field-impact dq-results" aria-live="polite" hidden></div>'
  host.append(layer)
  const get=sel=>layer.querySelector(sel)
  const guides=get('.dq-guide'),arrow=get('.dq-arrow'),chip=get('.dq-chip'),info=get('.dq-info')
  const fronts=get('[data-direct=front]'),compare=get('.dq-compare')
  let previous=null
  let drawer=false
  const panel=get('.dq-card'),tabs=get('.dq-modes'),input=get('[data-direct-value]'),note=get('.dq-note')
  const scope=get('.dq-all'),all=scope.querySelector('input'),apply=get('[data-direct=apply]'),reset=get('[data-direct=reset]')
  let context,id,choices,active,draft,current,alert='',warning='',drag,axis,scheduled=0,field,dirty=false,automatic=false
  const sceneFor=trial=>trial.result||{view:trial.unit.q,model:trial.unit.model}
  const moveFocus=()=>{
    if(panel.hidden){
      api.expand?.();panel.hidden=false;viewer.refresh()
    }
    input.focus({preventScroll:true});input.select()
  }
  const hasSelection=()=>!!active&&!field
  const costs=impactFeedback(get('.dq-card .dq-results'),()=>viewer.refresh())
  const fieldBox=get('.dq-field-impact')
  const fieldCosts=impactFeedback(fieldBox)
  // Un clic sul riepilogo non deve far perdere il fuoco al campo numerico
  // (il cambio di fuoco confermerebbe il valore prima del confronto).
  fieldBox.onmousedown=e=>e.preventDefault()
  const groupEdit=()=>!!all.checked||!!active?.partner||['t','boxDepth','frontT','drawerFrontT'].includes(active?.key)
  const pressure=pressureControl(layer,api,viewer,guides,panel,arrow,chip)
  const remove=get('[data-direct=remove]')
  let removable,resumeQuote=false
  function erase(){
    if(!removable||dirty||drag||scheduled||!hasSelection())return false
    items.open(context,removable.key,true)
    return true
  }
  const cardApi={...api,erase,resume:()=>resumeQuote?api.resume?.():api.dismiss?.(),suspend:()=>{
    resumeQuote=hasSelection()
    viewer.endHandles?.()
    hide()
    api.expand?.()
  }}
  const items=api.remove?componentEditor(host,viewer,cardApi):null
  let notices
  function problem(context,index){
    notices??=spotEditor(host,viewer,cardApi)
    notices.open(context,index)
  }
  remove.onclick=erase
  remove.hidden=true
  // Anche le quote nel pannello e nella barra di selezione seguono la
  // bozza. Il ripristino non tocca campi già ricreati da una conferma.
  const captions=new Map()
  function captionsFor(unit){
    for(const [el,{from,to,key}] of captions){
      if(el.isConnected&&el[key]===to)el[key]=from
      el.removeAttribute('data-preview')
    }
    captions.clear()
    if(!unit)return
    const showValue=(el,to,key='textContent')=>{
      if(!el||el===document.activeElement||el[key]===to)return
      const from=el[key]
      el[key]=to
      captions.set(el,{from,to:el[key],key})
      el.dataset.preview=''
    }
    const parts=new Map(unit.model.parts.map(o=>[o.id,o]))
    const scope=host.id==='host'?'#settings [data-act=insidePick] [data-live-mm],#selected [data-live-part],#pieces [data-live-part]':
      '#settings [data-act=kInsidePick] [data-live-mm]'
    for(const el of document.querySelectorAll(scope)){
      const piece=el.dataset.livePart,o=parts.get(piece||el.closest('button')?.dataset.id)
      if(!o)continue
      const from=el.textContent,to=piece?[o.a,o.b,o.t].map(fmt).join(' × ')+(from.endsWith(' mm')?' mm':''):mm(o.size[o.drawer?1:2])
      showValue(el,to)
    }
    for(const el of document.querySelectorAll('#settings [data-meeting]')){
      const [a,b]=el.dataset.meeting.split(' ').map(k=>parts.get(k))
      if(a&&b)showValue(el,fmt(a.size[0])+' + '+mm(b.size[0])+' · fuga '+mm(round(b.xyz[0]-a.xyz[0]-a.size[0])))
    }
    const {q,model}=unit,composed=!!unit.id,prefix=composed?'k.':''
    const shell=composed&&context.options.mode==='shell',outer=shell?shellOf(q):q
    const values={w:outer.w,h:outer.h,d:outer.d,base:q.base,back:q.back,t:q.t}
    if(composed)values.rise=unit.y
    for(const el of document.querySelectorAll('#settings input[data-field][inputmode=decimal]')){
      const k=el.dataset.field.slice(prefix.length)
      if(!el.dataset.field.startsWith(prefix)||!Object.hasOwn(values,k)||values[k]==null)continue
      if(!field||field.key!==k)showValue(el,fmt(values[k]),'value')
    }
    const measures=document.querySelector('#settings .sideMeasures')
    if(measures)showValue(measures,measureList(q,model)+depthBudget(q,model),'innerHTML')
    const status=document.getElementById('status')
    if(status&&!status.querySelector('button'))showValue(status,'Anteprima · da applicare','innerHTML')
    if(composed&&draft?.result){
      const {view,model}=draft.result,bounds={...view,...model.coverExcess}
      showValue(document.getElementById('totals'),[bounds.w,bounds.h,bounds.d].map(fmt).join(' × ')+' mm')
    }
    const summary=composed&&document.querySelector('#settings [data-live-total]')
    if(summary){
      const other=shell?q:shellOf(q)
      showValue(summary,[other.w,other.h,other.d].map(fmt).join(' × ')+' mm')
    }
  }
  function endCompare(){
    if(previous===null)return
    input.value=previous
    previous=null
    compare.setAttribute('aria-pressed','false')
  }
  function restore(){
    costs.clear();fieldCosts.clear()
    endCompare()
    cancelAnimationFrame(scheduled);scheduled=0
    if(draft)viewer.preview(null)
    captionsFor(null)
    draft=null;alert='';warning='';dirty=false;automatic=false;current=active
    input.removeAttribute('aria-invalid')
  }
  function stop(){
    if(drag&&arrow.hasPointerCapture(drag.pointer))arrow.releasePointerCapture(drag.pointer)
    drag=null
    delete layer.dataset.dragging
  }
  function hide(){
    pressure.select()
    items?.hide();notices?.hide();removable=null
    stop();restore()
    active=null;field=null;context=null;id=null
    delete layer.dataset.compact
    layer.hidden=true;host.removeAttribute('data-measuring');host.removeAttribute('data-direct')
    viewer.measure(null)
  }
  function show(){
    layer.hidden=false
    host.setAttribute('data-measuring','')
    host.toggleAttribute('data-direct',!field)
    info.hidden=!field
    panel.hidden=chip.hidden=arrow.hidden=!!field
    viewer.measure(draw)
  }
  function refreshNote(){
    const lift=draft&&liftNote(context,draft)
    const change=current.value!==active.value?fmt(active.value)+' → '+mm(current.value)+' · ':''
    const text=alert||warning||change+(lift||current.note)
    panel.toggleAttribute('data-preview',!!draft&&!alert)
    note.textContent=text
    note.dataset.kind=alert?'error':warning?'warning':''
    remove.hidden=!removable||dirty
    pressure.toggle(!dirty)
    apply.disabled=!!alert||!dirty
    apply.title=apply.ariaLabel=warning?'Applica con avviso':'Applica quota'
    if(alert)input.setAttribute('aria-invalid','true')
    else input.removeAttribute('aria-invalid')
    reset.hidden=!active.reset
    reset.title=reset.ariaLabel=all.checked&&active.key==='side'?'Altezza automatica per tutti':active.reset||'Ripristina'
    reset.disabled=!active.auto&&!dirty&&!all.checked
    panel.dataset.invalid=String(!!alert)
  }
  function setMode(key,keepScope=false){
    stop();restore()
    active=choices.find(o=>o.key===key)||choices[0];current=active
    if(!keepScope||!active.group)all.checked=false
    panel.style.left=''
    scope.hidden=!active.group
    scope.querySelector('span').textContent=active.scope||''
    input.value=fmt(active.value)
    input.ariaLabel=titleOf(active)+' in millimetri'
    input.title=titleOf(active)+' · Invio per applicare · Esc per annullare'
    for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.mode===active.key))
    refreshNote()
    show()
  }
  function syncMotion(){
    if(!context||fronts.hidden||!active)return
    const on=drawer?api.extended(worldId(context.unit,id)):api.hidden()
    const label=drawer?(on?'Chiudi il cassetto':'Estrai il cassetto'):(on?'Mostra ante e cassetti':'Nascondi ante e cassetti')
    fronts.title=fronts.ariaLabel=label
    fronts.setAttribute('aria-pressed',String(!!on))
  }
  function select(source,part,key){
    const same=id===part&&source?.unit?.id===context?.unit?.id
    const last=same?active?.key:null
    hide()
    if(!source||!part)return
    choices=dimensions(source.unit,part,source.options)
    if(items){
      const list=components(source.unit)
      removable=componentFor(list,part)
      if(!choices.length&&removable)return items.open(source,removable.key)
    }
    if(!choices.length)return
    context=source;id=part
    const u=source.unit,o=u.model.parts.find(o=>o.id===id)
    const name=worldId(u,id)+' · '+(o.drawer?'Cassetto '+o.drawer:o.name.replace(/ [0-9.]+$/,''))
    const interior=['partition','shelf','divider'].includes(o.role)
    pressure.select(u,o)
    drawer=!!o.drawer&&!!viewer.opening&&!!api.drawer
    fronts.hidden=!drawer&&(!interior||!hasFront(u.q)||!api.fronts)
    if(!fronts.hidden)fronts.innerHTML=icon(drawer?'drawer':'doors',17)
    get('.dq-head strong').textContent=name
    tabs.innerHTML=choices.map(d=>'<button type="button" data-mode="'+d.key+'" title="'+esc(titleOf(d))+'">'+esc(d.label)+'</button>').join('')
    tabs.hidden=choices.length===1
    if(tabs.hidden)get('.dq-head strong').textContent=worldId(u,id)+' · '+titleOf(choices[0])
    get('.dq-head strong').title=get('.dq-head strong').textContent
    setMode(key||last,same&&(!key||last===key))
    syncMotion()
  }
  function showDraft(next,change){
    const ids=all.checked&&change.group||change.ids||[change.id]
    const selected=new Set(ids.map(k=>worldId(next.unit,k)))
    if(change.partner)selected.add(worldId(next.unit,change.partner))
    viewer.preview({...sceneFor(next),selected})
    captionsFor(next.unit)
  }
  function trial(raw,resetValue=false){
    if(!hasSelection())return
    endCompare()
    const v=readNum(raw)
    automatic=resetValue
    dirty=resetValue||v!==active.value||all.checked
    if(!dirty){restore();refreshNote();viewer.refresh();return}
    try{
      const next=trialDimension(context,active,v,all.checked,resetValue),unit=next.unit
      const model=unit.model,prior=context.unit.model
      const change=dimensions(unit,id,context.options).find(d=>d.key===active.key)
      if(!change)throw Error('La quota non è più disponibile.')
      if(model.detailIssue&&!prior.detailIssue)throw Error(model.detailIssue)
      const issues=(model.hardwareIssues||[]).filter(s=>!prior.hardwareIssues?.includes(s))
      if(issues.length)throw Error(issues[0])
      warning=model.issues.find(s=>!prior.issues.includes(s))||''
      if(!warning&&context.unit.q.corrections&&!unit.q.corrections)warning='Le correzioni dei giunti verranno ricalcolate.'
      draft=next;current=change;alert=''
      showDraft(next,change)
      if(groupEdit()&&!drag)costs.show(context,next,130)
      else costs.clear()
      if(resetValue)input.value=fmt(change.value)
    }catch(e){
      alert=e.message
      if(draft)viewer.preview(null)
      captionsFor(null)
      costs.clear();draft=null;current=active
    }
    refreshNote()
    viewer.refresh()
  }
  function schedule(){
    cancelAnimationFrame(scheduled)
    scheduled=requestAnimationFrame(()=>{scheduled=0;trial(input.value)})
  }
  function commit(release=false){
    if(scheduled){cancelAnimationFrame(scheduled);scheduled=0;trial(input.value)}
    if(groupEdit()&&draft)costs.show(context,draft)
    if(release===true&&(warning||groupEdit())){moveFocus();return}
    if(!draft||alert){if(alert)moveFocus();return}
    const next=draft,caption=liftNote(context,draft),notice=warning
    try{
      restore()
      api.commit(next.file)
      if(notice||caption)api.notify(notice||caption)
    }catch(e){alert=e.message;refreshNote()}
  }
  function rollback(){
    stop();restore();input.value=fmt(active.value);refreshNote();viewer.refresh()
    api.settled?.()
  }
  // Un ridisegno del modello non fa perdere la quota scritta e non ancora
  // confermata: la bozza si toglie prima e si riprova sul modello nuovo.
  // Mentre il modello si ridisegna la bozza è tolta ma non decisa: per chi chiede `pending` resta in sospeso.
  let held=false
  function keeping(run){
    const pending=hasSelection()&&!!(dirty||scheduled),raw=input.value,resetValue=automatic&&!scheduled
    if(pending)restore()
    const outer=held
    held=outer||pending
    try{run()}finally{held=outer}
    if(pending&&active&&!field){input.value=raw;trial(raw,resetValue)}
  }
  function dismiss(){
    hide();api.dismiss()
  }
  function position(frame,line,pin,span){
    const {width:w,height:h}=frame,{anchor,label,along}=line
    const pocket=layer.dataset.compact==='portrait',wide=layer.dataset.compact==='landscape'
    // Leggi le dimensioni insieme. Durante un gesto la scheda rimane
    // dov'è se entra ancora nella vista, anche quando compare un avviso.
    const pw=panel.offsetWidth,ph=panel.offsetHeight,min=chip.offsetWidth/2+6
    // In orizzontale la barra del pezzo occupa il bordo inferiore.
    const edgeX=w-(wide?pw+15:0),edgeY=h-(pocket?ph+12:wide?55:0)
    const x0=bound(anchor[0],wide?96:24,edgeX-24),ay=bound(anchor[1],pocket?130:wide?72:24,edgeY-24)
    // Tieni separati il trascinamento dello spessore e lo scatto dell'anta.
    let ax=x0
    if(pin&&Math.abs(ay-pin[1])<43&&Math.abs(x0-pin[0])<48){
      const offset=frame.point(span.end,span.id)[0]<pin[0]?-48:48
      ax=[pin[0]+offset,pin[0]-offset].find(x=>x>=(wide?96:24)&&x<=edgeX-24)??x0
    }
    let cx=bound(label[0]+ax-x0,wide?74+min:min,edgeX-min)
    let cy=bound(label[1],pocket?126:wide?66:20,edgeY-20)
    if(pin&&Math.abs(cx-pin[0])<min+19&&Math.abs(cy-pin[1])<38){
      const above=pin[1]-45
      cy=above>(pocket?126:wide?66:20)?above:Math.min(edgeY-20,pin[1]+45)
    }
    if(ax!==x0||(pocket||wide)&&Math.hypot(ax-anchor[0],ay-anchor[1])>25){
      guides.insertAdjacentHTML('beforeend','<path class="dq-extension" d="M'+anchor.join(' ')+'L'+ax+' '+ay+'"/>')
    }
    if(pocket||wide){
      if(Math.abs(cx-ax)<min+19&&Math.abs(cy-ay)<36){
        // Sui telefoni bassi può mancare una seconda riga fra viste e
        // selezione. Affianca la quota alla freccia senza coprire la scheda.
        const above=ay-46,below=ay+46,space=min+20
        if(above>(pocket?125:65))cy=above
        else if(below<=edgeY-16)cy=below
        else cx=ax+space<=edgeX-min?ax+space:Math.max(min,ax-space)
      }
      center(panel,pocket?8:w-pw-8,pocket?h-ph-7:51)
    }else{
      const px=parseFloat(panel.style.left),py=parseFloat(panel.style.top)
      const fits=px>=0&&py>=0&&px+pw<w&&py+ph<h
      if(!fits||!drag&&!dirty)placeCard(frame,{pw,ph,ax,ay,cx,cy,min,section:line.avoid,pin})
      chip.hidden=!panel.hidden&&Math.abs(cx-ax)<min+18&&Math.abs(cy-ay)<32
    }
    center(arrow,ax,ay)
    center(chip,cx,cy)
    arrow.style.setProperty('--angle',Math.atan2(along[1],along[0])+'rad')
    arrow.title=line.short?'Asse visto di punta · trascina in sezione o scrivi la quota':'Trascina · Maiusc per 10 mm · Alt per 0,1 mm'
  }
  function placeCard({width:w,height:h},{pw,ph,ax,ay,cx,cy,min,section,pin}){
    // Tieni la scheda nella zona libera sul lato opposto al pezzo e
    // lontano dal pannello degli strumenti, anche se è stato spostato.
    const hostRect=host.getBoundingClientRect()
    const single=host.id==='host',pad=w<600?8:18
    const compact=single&&w<520&&h<620
    const top=single?(w<600?60:h>450?76:55):pad,bottom=single?(h>420?83:55):pad
    const x2=w-pw-pad,y2=Math.max(top,h-ph-bottom)
    const avoid=[{x:ax-34,y:ay-32,w:68,h:64},{x:cx-min,y:cy-20,w:min*2,h:40}]
    if(section)avoid.push(section)
    if(pin)avoid.push({x:pin[0]-34,y:pin[1]-31,w:68,h:62})
    const widgets=single?['toolbox','selected','retry3D','aim'].map(id=>document.getElementById(id)):
      [...(host.closest('.k-stage,#kStage')?.parentElement?.querySelectorAll('.k-tools')||[])]
    for(const widget of widgets){
      if(!shown(widget))continue
      const rect=widget.getBoundingClientRect()
      avoid.push({x:rect.left-hostRect.left-4,y:rect.top-hostRect.top-4,w:rect.width+8,h:rect.height+8})
    }
    const overlap=(x,y)=>avoid.reduce((a,b)=>a+Math.max(0,Math.min(x+pw,b.x+b.w)-Math.max(x,b.x))*
      Math.max(0,Math.min(y+ph,b.y+b.h)-Math.max(y,b.y)),0)
    const mid=pin&&w<610?top:bound(cy-ph/2,top,y2)
    const places=compact?[[x2,top],[x2,y2]]:[[x2,mid],[x2,top],[x2,y2],[pad,mid],[pad,top],[pad,y2]]
    if(compact||w<760)for(const area of avoid){
      for(const y of [area.y-ph-4,area.y+area.h+4])if(y>=top&&y+ph<h-7)places.push([x2,y])
    }
    const score=([x,y])=>overlap(x,y)+(x===pad&&single?10:0)+Math.abs(y-mid)*.01
    const [x,y]=places.sort((a,b)=>score(a)-score(b))[0]
    center(panel,x,Math.max(6,Math.min(y,h-ph-6)))
  }
  function draw(frame){
    if(layer.hidden||!context)return
    if(field){
      const u=field.draft?.unit||context.unit
      const feedback=fieldGuide(u,field.key,field.bay,context.options.mode,frame)
      const {dim,svg,targets}=feedback
      guides.innerHTML=stackGuide(context,field.draft,frame)+svg
      const shown=field.error?'Ultima quota valida':dim?mm(dim.value):field.value
      const name=guideName(field.key,dim,field.title,context.options.mode)
      const detail=field.error||(field.draft&&liftNote(context,field.draft))||dim?.note||
        (targets.length>0&&targets.length<=4?targets.map(o=>o.id).join(' · '):targets.length?targets.length+' pezzi':'')
      info.innerHTML=feedbackCaption(name,shown,detail===name?'':detail)
      info.dataset.kind=field.error?'error':''
      return
    }
    if(current)drawChoice(frame,previous===null?current:active,previous===null?draft:null)
  }
  function drawChoice(frame,current,draft){
    if(api.diagram){
      arrow.hidden=chip.hidden=true
      api.diagram(draft?.unit||context.unit,current,all.checked&&current.group||current.ids||[current.target||id])
      return
    }
    // Se l'elenco dei pannelli è ancora aperto su un telefono lasciamo
    // libere le azioni del pezzo. Toccare la quota apre la scheda completa.
    panel.hidden=host.id==='host'&&frame.width<=820&&!dirty&&!drag&&
      !!host.closest('#workspace[data-tool=parts]')
    // Interni e Frontali mantengono data-tool per la scelta del vano anche
    // con il percorso aperto. La scheda si adatta allo spazio del modello.
    const small=host.id==='host'&&host.closest('#workspace[data-percorso],#workspace:not([data-tool])')
    const compact=small&&frame.width>=430&&frame.height<365?'landscape':
      small&&frame.width<520&&frame.height<620?'portrait':''
    if(layer.dataset.compact!==compact)layer.dataset.compact=compact
    const unit=draft?.unit||context.unit,span=dimensionSpan(unit,frame.model,current)
    if(!span){guides.innerHTML='';arrow.hidden=chip.hidden=true;return}
    const ids=current.key==='rise'?frame.model.parts.filter(o=>o.module===unit.index&&o.role==='bottom').map(o=>o.id):
      (all.checked&&current.group||current.ids||[current.target||id]).map(v=>worldId(unit,v))
    const outlineSide=['left','level','rise','boxDepth'].includes(current.key)||current.key==='doorWidth'&&current.right?-1:1
    const marks=frame.model.parts.filter(o=>ids.includes(o.id)).map(o=>outline(frame,o,current.axis,
      o.turned&&current.axis!==1?-outlineSide:outlineSide,true)).join('')
    const line=lineGeometry(frame,span,current)
    axis=line
    guides.innerHTML=stackGuide(context,draft,frame)+marks+line.svg
    chip.hidden=arrow.hidden=false
    const caption=mm(current.value)
    if(chip.textContent!==caption)chip.textContent=caption
    chip.ariaLabel='Modifica '+titleOf(current).toLowerCase()+' · '+caption
    const pin=pressure.prepare(frame)
    position(frame,line,pin,span)
    pressure.draw(frame,pin)
  }
  function focus(source,key,bay,title,value,makeDraft){
    if(!field)hide()
    else if(field.draft){viewer.preview(null);captionsFor(null);draft=null}
    fieldCosts.clear()
    context=source;field={key,bay,title,value}
    if(makeDraft){
      try{
        const next=makeDraft()
        if(next){
          viewer.preview({...sceneFor(next),selected:''})
          field.draft=next;draft=next;captionsFor(next.unit)
          if(['t','frontT','drawerFrontT','gap','w','d','h','base','front.sideH'].includes(key))fieldCosts.show(context,next,145)
        }
      }catch(e){field.error=e.message}
    }
    show()
  }

  // Il confronto non modifica né la bozza né la cronologia. La scheda
  // resta nello stesso punto mentre la vista ritorna alla misura iniziale.
  function compareStart(){
    if(!draft||drag||previous!==null||scheduled)return
    previous=input.value
    compare.setAttribute('aria-pressed','true')
    input.value=fmt(active.value)
    note.textContent='Prima · '+mm(active.value)+' · Rilascia per tornare alla bozza'
    viewer.preview(null)
    captionsFor(null)
    viewer.refresh()
  }
  function compareEnd(){
    if(previous===null)return
    endCompare()
    if(!draft)return
    showDraft(draft,current)
    refreshNote()
    viewer.refresh()
  }
  compare.onpointerdown=e=>{
    if(e.button||!e.isPrimary)return
    e.preventDefault()
    compare.setPointerCapture(e.pointerId)
    compareStart()
  }
  compare.onpointerup=compare.onpointercancel=compare.onlostpointercapture=compare.onblur=compareEnd
  compare.onkeydown=compare.onkeyup=e=>{
    if(!['Enter',' '].includes(e.key))return
    e.preventDefault();e.stopPropagation()
    if(e.type==='keyup')compareEnd()
    else if(!e.repeat)compareStart()
  }
  compare.oncontextmenu=e=>e.preventDefault()
  tabs.onclick=e=>{const key=e.target.closest('button')?.dataset.mode;if(key)setMode(key)}
  get('[data-direct=close]').onclick=dismiss
  get('[data-direct=apply]').onclick=()=>commit()
  fronts.onclick=()=>{
    const pending=dirty||scheduled,raw=input.value,resetValue=automatic&&!scheduled
    if(drawer){
      const target=worldId(context.unit,id)
      const value=api.extended(target)?0:100
      if(pending)restore()
      api.drawer(target,value)
      syncMotion()
    }else api.fronts()
    if(pending&&active){input.value=raw;trial(raw,resetValue)}
  }
  reset.onclick=()=>{cancelAnimationFrame(scheduled);scheduled=0;trial(input.value,true)}
  chip.onclick=moveFocus
  all.onchange=()=>{const keepAuto=automatic&&!scheduled;cancelAnimationFrame(scheduled);scheduled=0;trial(input.value,keepAuto)}
  input.onfocus=()=>input.select()
  input.oninput=schedule
  panel.onkeydown=e=>{
    if(e.key==='Enter'&&!e.isComposing&&!e.target.closest('summary')){
      e.preventDefault()
      if(e.target.matches('button'))e.target.click()
      else commit()
    }
    if(e.target===input&&['ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault()
      input.value=fmt((readNum(input.value)||0)+(e.key==='ArrowUp'?1:-1)*(e.altKey?.1:e.shiftKey?10:1))
      schedule()
    }
  }
  arrow.onpointerdown=e=>{
    if(!active||!axis||drag||e.button!==0||!e.isPrimary)return
    e.preventDefault()
    arrow.setPointerCapture(e.pointerId)
    costs.clear()
    drag={pointer:e.pointerId,x:e.clientX,y:e.clientY,origin:current.value,line:axis,moved:false}
    layer.dataset.dragging=''
  }
  arrow.onpointermove=e=>{
    if(!drag||drag.pointer!==e.pointerId)return
    const {along,scale}=drag.line
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(!drag.moved&&Math.hypot(dx,dy)<3)return
    drag.moved=true
    const step=e.altKey?.1:e.shiftKey?10:1
    let value=round(Math.round((drag.origin+(dx*along[0]+dy*along[1])/scale)/step)*step)
    if(!e.altKey&&!e.shiftKey){
      const snap=(active.snaps||[]).filter(v=>v!==active.value&&Math.abs(v-value)<Math.min(8,3/scale))
        .sort((a,b)=>Math.abs(a-value)-Math.abs(b-value))[0]
      if(snap!=null)value=snap
    }
    const next=fmt(bound(value,active.min,all.checked&&active.groupMax||active.max))
    if(input.value!==next){input.value=next;schedule()}
  }
  arrow.onpointerup=e=>{
    if(drag?.pointer!==e.pointerId)return
    const {moved}=drag
    stop()
    if(moved)commit(true)
    else{
      if(groupEdit()&&draft)costs.show(context,draft)
      moveFocus()
    }
  }
  arrow.onpointercancel=arrow.onlostpointercapture=e=>{if(drag?.pointer===e.pointerId)rollback()}
  arrow.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();moveFocus()}}
  const listeners=new AbortController(),capture={capture:true,signal:listeners.signal}
  window.addEventListener('blur',compareEnd,{signal:listeners.signal})
  window.addEventListener('keydown',e=>{
    if(e.altKey&&!e.ctrlKey&&!e.metaKey&&(e.code==='KeyI'||e.key.toLowerCase()==='i')&&
       host.isConnected&&shown(host)&&!document.querySelector('dialog[open]')){
      const summary=Array.from(host.querySelectorAll('.dq-impact summary')).find(shown)
      if(summary){e.preventDefault();e.stopImmediatePropagation();summary.click();return}
    }
    if(e.key!=='Escape'||!hasSelection()||!host.isConnected||!shown(host)||document.querySelector('dialog[open]'))return
    if(!drag&&!layer.contains(e.target)&&!dirty&&e.target.matches('input,select,textarea'))return
    e.preventDefault();e.stopImmediatePropagation()
    if(drag||dirty||scheduled){rollback();return}
    dismiss()
  },capture)
  function cancelPreview(){
    if(hasSelection()&&(dirty||scheduled||drag))rollback()
  }
  document.addEventListener('pointerdown',e=>{
    if(!hasSelection()||!host.isConnected||layer.contains(e.target)||e.target.closest('#findControl,#dialog:has(#finder)'))return
    if(api.diagram&&e.target.closest('[data-tq-part],[data-tq-mode]'))return
    // Controlla la stessa misura da più inquadrature. Sarà l'effettiva
    // selezione di un altro pezzo a chiudere la bozza, al rilascio.
    // Fasi del percorso e modo di puntamento cambiano contesto, non annullano: la bozza aspetta conferma o Esc.
    if(!drag&&(host.contains(e.target)&&e.target.closest('canvas,.simple-view')||
      e.target.closest('#cam,#zoom,[data-act=kFront],[data-act=kRear],[data-act=kFit],.aimPill,.puRail,[data-turn]')))return
    cancelPreview()
  },capture)
  function dispose(){hide();items?.dispose();notices?.dispose();listeners.abort();layer.remove()}
  return {select,focus,hide,items,problem,dispose,cancelPreview,syncMotion,mode:()=>active?.key,fieldActive:()=>!!field,editing:()=>hasSelection(),
    // Una quota scritta o trascinata e non ancora confermata.
    pending:()=>held||hasSelection()&&!!(dirty||scheduled||drag),keeping}
}
