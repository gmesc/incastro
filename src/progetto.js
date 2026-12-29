import {decisionGuide} from './guida-quote.js'
import {camSetting,setCam} from './eccentrici.js'
import {setFastening} from './serraggio.js'
import {brand,dimensions} from './avvio.js'
import {preview3D,movable} from './anteprima-mobile.js'
import {previewContext} from './strumenti.js'
import {moduleCode,moduleTypes,generateModule,followStack} from './cucina.js'
import {defaultCover,underTop} from './composizione.js'
import {chooseBuiltin} from './incasso.js'
import {convertLayout} from './scelta-mobile.js'
import {chooseHardware} from './scelta-ferramenta-ui.js'
import {decide,flowSteps,projectUnit,replaceUnit,titleOf,drawerBays,useSliding,connectTop,changeIsland} from './decisioni.js'
import {renderDecision,contextPanel} from './passi-mobile.js'
import {smartGroups,backCells,setSmart} from './schiene-smart.js'
import {editBack,checkBackDraft,prepareGroups,groupDraft,assignCells,byLevel} from './schiene-progetto.js'
import {backMap,backResult} from './schiene-ui.js'
import {cutPlan,cutStatus,editCut,newCutSelection} from './fori-piano.js'
import {sectionNodes,nodeDiagram} from './sezione-nodo.js'
import {backPass} from './domino.js'
import {correctionOptions} from './scheda.js'
import {readNum} from './quoteprofilo.js'
import {review} from './riepilogo.js'
import {icon} from './icons.js'
import {esc} from './shop-dati.js'
import {select,cmd,formatCount,refreshDecision} from './scelte-ui.js'

const copy=structuredClone
const fitStep=key=>key==='hardware'||key==='wall'
const buttons=(key,label,symbol='')=>'<button type="button" data-do="'+key+'">'+(symbol?icon(symbol):'')+esc(label)+'</button>'
const baseView=key=>key==='smart'?'rear':['concept','columns','bands','bays','shelves'].includes(key)?'front':'iso'
const hasPass=q=>!!(backPass(q)?.excess&&!q.backEnd)
function valueOf(el){
  if(el.type==='checkbox')return el.checked
  const s=el.value
  switch(el.dataset.as){
    case 'boolean':return s==='true'
    case 'inherit':if(!s.trim())return 0
    case 'number':{
      if(!s.trim()&&el.dataset.decision.startsWith('shelfLoad.'))return null
      const n=readNum(s)
      if(!Number.isFinite(n))throw Error('Inserisci una misura numerica in '+el.closest('label').querySelector('span').textContent+'.')
      return n
    }
    default:return s
  }
}

export function projectPath(api){
  const root=document.getElementById('projectPath')
  if(root.open)return
  let file=copy(api.file),ctx=previewContext(file)
  let index=Math.min(api.index||0,ctx.units.length-1),bay=api.bay||0,row=0,groupIndex=0
  let q=projectUnit(file,index),m=ctx.units[index].model,step=api.step||flowSteps(file,index,api.fresh,m)[0]
  let start,steps=[],error='',warning='',open=false,view=baseView(step),editor='',options=[],fixState
  let nodes=[],node=0,prior=false
  let previous='',timer,closed=false,dirty=false,inlineError='',invalidInput=''
  let writing=null
  let cut=newCutSelection()
  const layouts=new Map(),sliders=new Map(),invalid=new Map()
  root.className='projectFlow'
  root.innerHTML='<div class="launchHead"><div class="launchIdentity">'+brand()+'<h1 id="pathTitle">Progetto</h1><span id="flowName">'+esc(file.name)+'</span></div>'+
    '<div class="launchTools"><div id="flowModule"></div>'+cmd('cancel','Esci','','close')+'</div></div>'+
    '<div class="flowScreen"><div class="flowProgress" role="progressbar" aria-label="Avanzamento"><i></i></div>'+
    '<div class="flowMain"><div class="flowHeading"><div id="flowStep"></div><h2 id="flowTitle" tabindex="-1"></h2></div>'+
    '<div id="flowFields"></div></div>'+
    '<div class="flowStage"><div class="flowTools"><div class="flowViews">'+buttons('editor','Vani')+
    buttons('iso','3D','cube')+buttons('front','Fronte')+buttons('rear','Retro')+'</div>'+buttons('open','Apri','doors')+'</div>'+
    '<div class="flowStudio"><div id="flowCanvas" class="furniturePreview"></div><div id="flowMap"></div><div id="flowPlan"></div></div>'+
    '<div id="flowContext"></div><div id="flowCaption"></div></div>'+
    '<div class="flowNav"><button type="button" data-do="prev">'+icon('back')+'<span>Indietro</span></button>'+
    '<div class="flowFeedback"><span id="flowFeedback" role="status" aria-live="polite"></span>'+cmd('resetStep','Ripristina passo','','reset')+'</div>'+
    '<button class="launchPrimary" type="button" data-do="next"><span>Avanti</span>'+icon('next')+'</button></div></div>'
  const find=s=>root.querySelector(s),el=id=>find('#'+id),btn=k=>find('[data-do="'+k+'"]')
  const fields=el('flowFields'),main=find('.flowMain')
  const preview=preview3D(el('flowCanvas'))
  const guide=decisionGuide(el('flowCanvas'),fields,preview,()=>({
    unit:ctx.units[index],bay,editor,error:invalidInput||error,baseline:start?.file
  }))
  const model=()=>ctx.units[index]?.model
  const state=()=>({file,q,m,index,ctx,step,bay,row,groupIndex,cut,options,applied:fixState?.label,articles:api.articles})
  function feedback(){
    const message=invalidInput||error||inlineError||warning
    const out=el('flowFeedback')
    out.textContent=message
    out.className=invalidInput||error||inlineError?'flowError':warning?'flowNotice':''
    btn('next').disabled=!!(invalidInput||error||inlineError)
    btn('resetStep').hidden=step==='summary'||!dirty
    btn('prev').querySelector('span').textContent=steps.indexOf(step)>0?'Indietro':api.fresh?'Scegli mobile':'Annulla'
  }
  function progress(){
    steps=flowSteps(file,index,api.fresh,m)
    if(step==='clearance'&&!steps.includes(step))steps.splice(-1,0,step)
    if(!steps.includes(step))step=steps[0]
    const n=steps.indexOf(step)+1
    const bar=find('.flowProgress')
    bar.setAttribute('aria-valuemax',String(steps.length))
    bar.setAttribute('aria-valuenow',String(n))
    bar.firstChild.style.width=(100*n/steps.length)+'%'
    el('flowStep').textContent='Passaggio '+n+' di '+steps.length
    el('flowTitle').textContent=titleOf(step)
    const summary=step==='summary'
    btn('next').innerHTML=summary?'<span>Salva e apri modello</span>'+icon('save'):'<span>Avanti</span>'+icon('next')
    btn('next').title=summary?'Conferma e salva '+file.name:'Continua con '+titleOf(steps[n])
    const header=el('flowModule')
    const list=file.modules&&!summary?file.modules.map((a,i)=>[i,moduleCode(i)+' · '+moduleTypes[a.type].label]):null
    header.innerHTML=list?select('pickModule','Modulo',index,list):''
    header.hidden=!list
    root.dataset.step=step
    feedback()
  }
  function defaultEditor(){
    if(step==='cutouts')return 'plan'
    if(step==='clearance'&&nodes.length)return 'node'
    return step==='smart'&&q.smartBack?'map':fitStep(step)?'fit':''
  }
  function presentation(){
    const kind=defaultEditor()
    if(!kind)editor=''
    btn('editor').hidden=!kind
    btn('editor').textContent=kind==='fit'?'Prospetto':kind==='node'?'Sezione':kind==='plan'?'Pianta':'Vani'
    root.dataset.editor=editor
    el('flowMap').innerHTML=editor==='map'?backMap(q,groupIndex):
      editor==='plan'?cutPlan(ctx,cut):
      editor==='node'?nodeDiagram(nodes,m,node,prior,!!fixState):''
    const current=editor?'editor':view
    for(const key of ['editor','iso','front','rear'])btn(key).setAttribute('aria-pressed',String(key===current))
    const moving=movable(ctx.model)
    btn('open').hidden=!moving
    btn('open').setAttribute('aria-pressed',String(open))
    btn('open').innerHTML=icon('doors')+(open?'Chiudi':'Apri')
    el('flowCaption').innerHTML='<b>'+dimensions(ctx.view)+'</b><span>'+
      (error||invalidInput?'Ultima anteprima valida':formatCount(ctx.model.parts.length,'pezzo','pezzi')+' · '+formatCount(ctx.layout.sheets.length,'foglio','fogli'))+'</span>'
    let panel=''
    if(!error&&!invalidInput){
      panel=step==='smart'?backResult(q,m):step==='cutouts'?cutStatus(ctx,cut):contextPanel(state())
    }
    el('flowContext').innerHTML=panel
    el('flowContext').hidden=!panel
    guide.refresh()
  }
  function validate(resetCamera=false){
    error=''
    q=projectUnit(file,index)
    const missing=checkBackDraft(q)
    if(missing){error=missing;return false}
    try{
      // La bozza può contenere una quota intermedia non valida. Sposta
      // gli appoggi solo insieme a una nuova anteprima valida.
      const stack=file.modules&&file.modules.length===ctx.units.length&&
        (step==='sizes'||step==='plinth'||step==='modules'&&writing?.dataset.decision==='module.rise')
      const draft=stack?followStack(file,ctx,index):file
      const next=previewContext(draft)
      file=draft
      if(!movable(next.model))open=false
      preview.update(next,open,resetCamera?view:undefined)
      ctx=next
      m=model()
      if(step==='tops'){file=copy(next.file);q=projectUnit(file,index)}
      if((step==='smart'||step==='joints')&&hasPass(q))error='Scegli come finire le estremità dei DOMINO sul retro.'
      if(step==='smart'&&m.smart?.issues?.length)warning='La schiena supera il foglio utile. Controlla gli appoggi.'
      else if(step!=='summary'&&step!=='clearance'&&m.clashes?.length)warning='Cave e mortase si incontrano. Potrai valutare le modifiche prima del riepilogo.'
      else if(step==='joints'&&m.issues?.length)warning=m.issues[0]
      return true
    }catch(e){error=e.message;return false}
  }
  function fitting(){
    const current=ctx
    chooseHardware(current,index,bay,{
      articles:api.articles,
      modal:(name,html)=>{
        const block=el('flowFittings')
        block.innerHTML=html
        const form=block.querySelector('form')
        form.setAttribute('aria-label',name)
        form.querySelector('[type=submit]').hidden=true
      },
      placeStudy:(study,form)=>{
        el('flowPlan').replaceChildren(study)
        study.onclick=e=>form.onclick(e)
      },
      onPreview:(next,blocked,message)=>{
        inlineError=blocked?message||'Verifica la posa della ferramenta.':''
        if(next!==file){
          if(next!==current.file)dirty=true
          file=copy(next)
          q=projectUnit(file,index)
          warning=''
          validate()
          progress()
        }
        feedback();presentation()
      },
      apply:()=>false
    },step==='wall')
  }
  function clamp(){
    q=projectUnit(file,index)
    if(step==='cutouts'&&!file.tops[cut.top])cut=newCutSelection()
    bay=Math.max(0,Math.min(bay,q.bays.length-1))
    if(step==='drawers'&&!q.bays[bay]?.drawers)bay=drawerBays(q)[0]??0
    row=Math.max(0,Math.min(row,(q.rows?.bands.length||1)-1))
    groupIndex=Math.max(0,Math.min(groupIndex,smartGroups(q).length-1))
  }
  function draw(reset=false){
    clamp()
    const prior=main.scrollTop,details=reset?[]:[...fields.querySelectorAll('details[open]')].map(o=>o.querySelector('summary')?.textContent)
    progress()
    options=step==='clearance'&&!error?correctionOptions(q,m):[]
    el('flowPlan').replaceChildren()
    const markup=step==='summary'?review(ctx):renderDecision(state())
    invalidInput=refreshDecision(fields,markup,reset?null:writing,invalid)
    feedback()
    if(fitStep(step))fitting()
    for(const d of fields.querySelectorAll('details'))if(details.includes(d.querySelector('summary')?.textContent))d.open=true
    main.scrollTop=reset?0:prior
    if(reset)find('.flowScreen').scrollTop=0
    presentation()
  }
  function go(key){
    clearTimeout(timer)
    invalid.clear()
    step=key;inlineError='';warning='';invalidInput='';fixState=null
    start={file:copy(file),index,bay,row,groupIndex,cut:copy(cut)}
    dirty=false
    clamp()
    view=baseView(step)
    editor=defaultEditor()
    if(step==='smart'&&api.step==='smart'&&!q.smartBack&&!previous){
      editBack(q,'smart')
      editor='map'
      dirty=true
    }
    validate(true)
    nodes=step==='clearance'?sectionNodes(m):[]
    if(nodes.length){node=0;prior=false;editor='node'}
    draw(true)
    el('flowTitle').focus({preventScroll:true})
  }
  function resetStep(){
    ;({file,index,bay,row,groupIndex,cut}=copy(start))
    layouts.clear();sliders.clear()
    previous=step
    go(step)
  }
  function dispose(){
    if(closed)return
    clearTimeout(timer)
    closed=true
    root.removeEventListener('close',dispose)
    root.onclick=null;root.oninput=null;root.onchange=null;root.onkeydown=null;root.oncancel=null
    guide.dispose();preview.dispose()
    root.replaceChildren()
    root.classList.remove('projectFlow')
    root.removeAttribute('data-step')
    root.removeAttribute('data-editor')
  }
  function exit(back=false){
    if(root.open)root.close()
    dispose()
    if(back)api.back?.()
  }
  function restoreFocus(key){
    const el=[...fields.querySelectorAll('[data-decision]')].find(d=>d.dataset.decision===key)
    el?.focus({preventScroll:true})
  }
  function modified(resetView=false){
    dirty=true
    warning='';invalidInput='';inlineError=''
    validate(resetView)
    if(step==='clearance'&&!fixState){
      nodes=sectionNodes(m);node=0;prior=false
      if(nodes.length)editor='node'
    }
    draw()
  }
  function control(key,value){
    const [name,a,b]=key.split('.')
    if(name==='pickModule'){
      if(invalidInput||error||inlineError){progress();return}
      index=value;bay=0;row=0;groupIndex=0
      q=projectUnit(file,index)
      m=model()
      previous=step
      const list=flowSteps(file,index,api.fresh,m)
      go(list.includes(step)?step:list[0])
      return
    }
    if(name==='pickBay'){
      if(invalidInput||error||inlineError){restoreFocus(key);return}
      bay=value
      draw()
      return
    }
    if(name==='addType')return
    if(step==='cutouts'){
      if(['chooseCut','chooseTop','kindCut'].includes(key)){
        if(invalidInput||error){draw();return}
        editCut(state(),key,value)
        draw()
      }else{
        editCut(state(),key,value)
        modified()
      }
      return
    }
    if(name==='device')q.builtin=chooseBuiltin(q.builtin,api.articles().find(o=>o.id===value))
    else if(name==='common'&&a==='fastening')setFastening(file,value)
    else if(name==='common'&&camSetting(a))setCam(file,a,value)
    else if(name==='common')file[a]=value
    else if(name==='module')file.modules[index][a]=value
    else if(name==='linkTop'){
      file=connectTop(file,value)
      if(!value&&!start.file.tops?.length)delete file.tops
    }
    else if(name==='island')changeIsland(file,a,value)
    else if(name==='cover'){
      file.cover??=defaultCover('none')
      file.cover[a]=value
    }
    else if(name==='top'){
      const top=file.tops[+a]
      top[b]=value
      for(const c of top.cuts)c.checked=false
    }else if(name==='stock'&&file.modules){
      for(const {q} of file.modules)decide(q,key,value)
    }else{
      if(name==='backMode'){groupIndex=0;editor=value==='smart'?'map':''}
      const cells=q.smartBack?smartGroups(q).reduce((n,g)=>n+(g.cells?.length||0),0):0
      const corrected=q.corrections
      decide(q,key,value,!!file.island?.finishedHeight&&underTop(ctx.units[index]))
      modified()
      if(cells>smartGroups(q).reduce((n,g)=>n+(g.cells?.length||0),0)&&['rows','bays','shelves','band'].includes(name)){
        warning='Le assegnazioni delle schiene nei vani rimossi sono state tolte.'
      }else if(corrected&&!q.corrections)warning='Quote cambiate. Ho ricalcolato i giunti senza le precedenti correzioni locali.'
      feedback()
      return
    }
    modified()
  }
  function read(el,live=false){
    if(!el.isConnected||closed||!el.dataset.decision)return
    clearTimeout(timer);timer=undefined
    const key=el.dataset.decision,active=document.activeElement===el,caret=el.type==='text'?el.selectionStart:null
    try{
      const val=valueOf(el)
      invalid.delete(key)
      el.removeAttribute('aria-invalid')
      if(el.type==='text')writing=el
      control(key,val)
      if(writing&&!live&&el.isConnected&&el.type==='text')el.value=el.defaultValue
      if(active&&key!=='addType'&&!el.isConnected){
        restoreFocus(key)
        if(caret!=null&&document.activeElement?.setSelectionRange)document.activeElement.setSelectionRange(caret,caret)
      }
    }catch(e){
      invalidInput=e.message
      if(el.type==='text')invalid.set(key,{value:el.value,message:e.message})
      el.setAttribute('aria-invalid','true')
      dirty=true
      feedback()
      presentation()
    }finally{writing=null}
  }
  function groupAction(key,v){
    let groups=prepareGroups(q)
    switch(key){
      case 'group':groupIndex=+v;editor='map';draw();return
      case 'addGroup':
        groups.push(groupDraft(q))
        groupIndex=groups.length-1;break
      case 'removeGroup':
        groups.splice(groupIndex,1)
        groupIndex=Math.max(0,groupIndex-1);break
      case 'cell':groups=assignCells(q,groupIndex,[v]);break
      case 'row':groups=assignCells(q,groupIndex,byLevel(q,+v));break
      case 'allCells':case 'noCells':groups=assignCells(q,groupIndex,backCells(q).map(c=>c.key),key==='allCells');break
    }
    delete q.corrections
    setSmart(q,groups)
    editor=groups.length?'map':''
    modified()
    if(key==='cell')find('[data-do=cell][data-value="'+v+'"]')?.focus({preventScroll:true})
  }
  function action(key,v){
    if(key==='cancel')return exit(api.fresh)
    if(key==='resetStep')return resetStep()
    if(key==='prev'){
      const pos=steps.indexOf(step)
      if(pos===0)return exit(api.fresh)
      const dest=steps[pos-1]
      if(error||inlineError||invalidInput)({file,index,bay,row,groupIndex,cut}=copy(start))
      previous=step
      go(dest)
      return
    }
    if(key==='next'){
      if(error||invalidInput||inlineError)return
      if(step==='summary'){
        const next=previewContext(file)
        api.commit(next.file,index)
        exit()
        return
      }
      file=copy(ctx.file)
      previous=step
      go(steps[steps.indexOf(step)+1])
      return
    }
    if(key==='node'||key==='viewFix'){
      if(key==='node')node=+v
      else prior=v==='0'
      presentation()
      return
    }
    if(key==='editor'){editor=defaultEditor();presentation();return}
    if(['iso','front','rear'].includes(key)){
      editor='';view=key;presentation();preview.fit(view);return
    }
    if(key==='open'){
      editor='';open=!open;presentation();preview.show(open);return
    }
    if(['cell','group','addGroup','removeGroup','row','allCells','noCells'].includes(key))return groupAction(key,v)
    switch(key){
      case 'addCut':case 'removeCut':case 'centerCut':case 'baseCut':
        if(key==='addCut'&&(invalidInput||error))return
        if(key==='removeCut')invalid.clear()
        editCut(state(),key)
        editor='plan'
        break
      case 'pickRow':row=+v;draw();return
      case 'concept':{
        const horizontal=v==='rows'
        if(horizontal===!!q.rows)return
        layouts.set(index+':'+!!q.rows,copy(q))
        const candidate=layouts.get(index+':'+horizontal)||convertLayout(q,horizontal)
        file=replaceUnit(file,index,copy(candidate))
        bay=row=0
        break
      }
      case 'mode':
        if(!sliders.has(index))sliders.set(index,{})
        useSliding(q,v==='sliding',sliders.get(index))
        break
      case 'equalHeights':decide(q,'uniformHeight.'+v,true);break
      case 'equalWidths':decide(q,'uniformWidth.'+v,true);break
      case 'mixed':groupIndex=0;editBack(q,'mixed');editor='map';break
      case 'pass':q.backEnd=v;editor='';view='rear';break
      case 'fix':{
        const fix=options.find(o=>o.key===v)
        if(!fix)return
        fixState={label:fix.label,file:copy(file)}
        if(nodes.length){prior=false;editor='node'}
        file=replaceUnit(file,index,copy(fix.q))
        break
      }
      case 'revertFix':file=fixState.file;fixState=null;break
      case 'clearCorrections':delete q.corrections;fixState=null;break
      case 'duplicate':case 'removeModule':case 'addModule':{
        if(key==='addModule'){
          file.modules.push(generateModule(find('[data-decision=addType]').value,q))
          index=file.modules.length-1
        }else if(key==='duplicate'){
          index=+v+1
          file.modules.splice(index,0,copy(file.modules[+v]))
          delete file.modules[index].joinId
        }else{
          file.modules.splice(+v,1)
          index=Math.max(0,Math.min(index-(+v<index?1:0),file.modules.length-1))
        }
        layouts.clear();sliders.clear()
        bay=row=groupIndex=0
        break
      }
      default:return
    }
    modified(key==='pass')
  }
  root.oninput=e=>{
    const el=e.target
    if(el.dataset.decision&&el.type==='text'){
      clearTimeout(timer)
      timer=setTimeout(()=>read(el,true),130)
    }
  }
  root.onchange=e=>read(e.target)
  root.onkeydown=e=>{
    if(e.key==='Enter'&&e.target.dataset.decision&&e.target.type==='text'){e.preventDefault();read(e.target)}
  }
  root.onclick=e=>{
    const slot=e.target.closest('#flowMap .cutPlan [data-move]')
    if(slot&&step==='cutouts'&&!invalidInput&&!error){
      control('chooseCut',Number(slot.dataset.move))
      return
    }
    const b=e.target.closest('[data-do]')
    if(!b||b.disabled)return
    e.preventDefault()
    try{action(b.dataset.do,b.dataset.value)}
    catch(err){warning=err.message;feedback()}
  }
  root.oncancel=e=>{e.preventDefault();exit(api.fresh)}
  root.addEventListener('close',dispose)
  root.showModal()
  go(step)
}
