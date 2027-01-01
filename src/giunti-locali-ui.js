import {repairPanel} from './correzioni-giunti-ui.js'
import {projectPins,pinLines} from './segnali-giunti.js'
import {cause,camCut,camOptions,compareCams,evidenceText,jointCamFields,tryJointCam} from './avvisi-giunti.js'
import {patternLibrary} from './catalogo-schemi-ui.js'
import {positionEditor} from './posizioni-giunti.js'
import {scene3D} from './scena.js'
import {whenClosed} from './runtime/dialog.js'
import {esc} from './shop-dati.js'
import {button,join,notice,pick,row,toolDialog} from './strumenti-ui.js'
import {camFields,camSetting,camProfile,camDescription,camName,setCam} from './eccentrici.js'
import {fasteningChoices,fasteningText,setFastening,dominoBase,connectorShort} from './serraggio.js'
import {clampLevels,clampPlaces} from './regola-serraggio.js'
import {patternWords} from './catalogo-schemi.js'
import {jointChoices,chooseFastener,localTypes,woodOnly,fixingTypes} from './giunti-locali.js'
import {solid} from './conflitti-giunti.js'

const fittings={
  m6:['M','Vite a barilotto M6','Vite M6 × 50 e barilotto Ø10'],
  cam34:['E','Tirante a eccentrico','Eccentrico del progetto'],
  kv:['K','KV D8','DOMINO DF 500 · un solo lato'],
  msv:['S','MSV D8','DOMINO DF 500 · due lati passanti'],
  domino:['D','Solo DOMINO · a secco','Allineamento senza blocco'],
  glued:['C','DOMINO incollati · permanente','Tasselli in legno con adesivo']
}
const code=q=>q.edge+' ↔ '+q.face
// Che cosa ha deciso la regola su questo giunto, e perché.
export function ruleText(file,q){
  if(q.custom)return 'Scelta personalizzata'
  if(q.inherited&&file.jointPattern)return 'Sequenza personalizzata · '+patternWords(file.jointPattern.layout)
  if(!q.rule)return 'Regola del progetto'
  const level=clampLevels.find(([key])=>key===file.clamping)[1],n=q.kits.length
  const what=q.rule.choice==='wood'||!n?'soli tasselli':n+' '+connectorShort[q.kits[0].key]+(n>1?' agli estremi':' al centro')
  return [level,clampPlaces[q.rule.place],what].join(' · ')
}
// Il giunto ha già questo tipo, con una serie che entra: non è un errore da mostrare.
const placed=(q,kind)=>fixingTypes.includes(kind)&&Array.isArray(q.custom)&&!q.problem&&q.kits.length>0&&q.kits.every(g=>g.key===kind)
const fitting=q=>fittings[q.glued?'glued':q.dominoOnly?'domino':q.kit?.key||q.custom]
const diameter=q=>q.kits.find(k=>k.cam)?.cam.diameter
const name=q=>q.problem?'Da verificare':q.custom?.mode==='assembly'?'Da fare in montaggio':q.kits.length>1?q.kits.length+' fissaggi':diameter(q)?'Eccentrico Ø'+diameter(q):fitting(q)?.[1]||q.kit?.key.toUpperCase()||(q.back&&q.domino?'Schiena · solo DOMINO':'Senza connettore')
const symbol=q=>q.problem||q.skipped?'!':q.custom?.mode==='assembly'?'A':fitting(q)?.[0]||(q.kit?'•':'+')
const caption=q=>code(q)+' · '+name(q)+(q.custom?' · personalizzato':'')+
  (q.problem?' · '+(evidenceText(q.problem.diagnosis)||q.problem.detail||q.problem.reason):'')

export function jointDialog(api,initial,{kit,part,edge,face,id,problem,resolve}={}){
  if(kit&&!jointChoices(initial.file,initial.model,kit).some(q=>q.kits.some(k=>k.id===kit)))
    return api.inspectKit(kit,id)
  let ctx=initial,items=[],active,view,changes=0,orphans=[],trials,editor,camTrial,localTrial
  const html='<div class="ix-view"><div><div class="ix-stage"><div data-model><svg data-dims aria-hidden="true"></svg><svg data-axes viewBox="0 0 72 72" aria-hidden="true"></svg></div>'+
    '<div class="joint-pins" role="group" aria-label="Punti di giunzione"></div></div>'+
    row(button('iso','3D')+button('front','Fronte')+button('rear','Retro')+
      button('less','−','outline','aria-label="Riduci"')+button('more','+','outline','aria-label="Ingrandisci"')+
      '<button type="button" class="outline" data-ix="filter-pins" hidden></button><p>Numeri · Ø in mm. Tocca un punto per scegliere il giunto.</p>')+
    '<div data-jump hidden data-direct-edit></div><p data-totals role="status"></p><p data-cam-preview hidden role="status"></p></div><div class="ix-view-side">'+
    '<div data-spacing hidden></div><section data-repair hidden aria-live="polite"></section><div data-fastening></div>'+
    '<div data-patterns></div><div data-locations></div><div data-options></div><div data-stale hidden></div>'+
    '<p data-summary role="status"></p>'+row(button('undo','Annulla modifica')+button('done','Fine','primary'))+'</div></div>'
  const form=toolDialog(api,'Serraggio per singolo giunto','ixFasteners',html,(cmd,el)=>{
    if(editor&&!['more','less','iso','front','rear'].includes(cmd))return editor.handle(cmd,el)
    if(!editor){
      if(cmd==='cancel-repair'){repair.handle(cmd);select(active);return}
      if(repair.handle(cmd,el))return
      if(cmd==='undo-repair')cmd='undo'
      if(library.handle(cmd,el))return
    }
    if(cmd==='standard'||cmd==='local'){
      const input=find(cmd==='standard'?'[name=fastening]':'[name=position]')
      input?.focus({preventScroll:true})
      input?.scrollIntoView({block:'center',inline:'nearest'})
      return
    }
    if(cmd==='change'&&['jointHousing','jointBolt'].includes(el.name))return simulateLocal(el)
    if(cmd==='cancel-joint-cam')return cancelLocal()
    if(cmd==='apply-joint-cam'&&localTrial&&!localTrial.blocked){
      commit(localTrial.file)
      find('[name=jointHousing]')?.focus({preventScroll:true})
      return
    }
    if(cmd==='change'&&el.name==='camTrial'){
      if(localTrial)cancelLocal(false)
      return simulate()
    }
    if(cmd==='cancel-cam'){
      const options=find('[name=camTrial]')
      options.value=''
      simulate()
      options.focus()
      return
    }
    if(cmd==='apply-cam'&&camTrial){
      const choice=camTrial.file
      camTrial=null
      commit(choice)
      find('[name=camHousing]')?.focus({preventScroll:true})
      return
    }
    if(cmd==='positions')return openEditor()
    if(cmd==='done'||cmd==='save')return api.close()
    if(['iso','front','rear'].includes(cmd))return view?.fit(cmd)
    if(cmd==='inspect')return api.inspectKit(active.kit.id)
    if(cmd==='more'||cmd==='less')return view?.zoom(cmd==='more'?1.25:.8)
    if(cmd==='filter-pins'){
      filtered=!filtered
      drawScene(localTrial||camTrial)
      return
    }
    if(cmd==='pin'){
      select(items[+el.dataset.pin])
      revealProblem()
      return
    }
    if(cmd==='next-problem'||cmd==='prev-problem'){
      const rows=items.filter(o=>o.problem),i=rows.indexOf(active)
      if(!rows.length)return
      const next=i<0?0:(i+(cmd==='next-problem'?1:-1)+rows.length)%rows.length
      select(rows[next])
      revealProblem()
      view?.frameJoint(rows[next].start,rows[next].c.run,rows[next].direction,rows[next].c.length)
      find('[data-jump] [data-ix="'+cmd+'"]')?.focus({preventScroll:true})
      return
    }
    if(cmd==='change'&&el.name==='position')return select(items[+el.value])
    if(cmd==='change'&&camSetting(el.name))return commit(setCam(structuredClone(ctx.file),el.name,el.value))
    if(cmd==='change'&&el.name==='fastening'){
      try{commit(setFastening(structuredClone(ctx.file),el.value))}
      finally{el.value=ctx.file.fastening||'manual'}
      return
    }
    if(cmd==='undo'&&changes){api.undo();changes--;return reload()}
    if(cmd==='discard'){
      const file=structuredClone(ctx.file)
      for(const q of orphans)delete file.fastenerOverrides[q.ref]
      if(!Object.keys(file.fastenerOverrides).length)delete file.fastenerOverrides
      return commit(file)
    }
    if(cmd==='choose'){
      const {file,error}=trials.get(el.dataset.kind)
      if(error)throw Error(error)
      commit(file)
      const target=el.dataset.kind==='auto'?'[name=position]':'[data-kind="'+el.dataset.kind+'"]'
      find(target)?.focus({preventScroll:true})
    }
  },{cls:'ix-wide'})
  const find=s=>form.querySelector(s),layer=find('.joint-pins')
  function openEditor(){
    if(camTrial||localTrial)clearPreview()
    const mate=active.opposite?.custom||active.opposite?.inherited
    if(mate?.[0]?.layout&&mate.some(o=>o.key==='msv'))select(active.opposite)
    editor=positionEditor(form,api,ctx,active,view,fittings,file=>{
      editor=null
      if(file)commit(file)
      else refresh(active.ref)
      view?.fit('iso')
    })
  }
  let filtered=!!problem
  const repair=repairPanel(form,api.preview,showTrial,commit)
  const library=patternLibrary(find('[data-patterns]'),()=>ctx,commit)
  const locate=(list,kit,part)=>list.find(q=>q.edge===part&&q.kits.some(k=>k.id===kit))||list.find(q=>q.kits.some(k=>k.id===kit))
  try{
    view=scene3D(find('[data-model]'),hit=>{
      if(editor||repair.open)return
      if(hit?.kit||hit?.joint!=null){
        const trial=localTrial||camTrial
        const sceneItems=trial?jointChoices(trial.file,trial.model):items
        const hitItem=hit.kit?locate(sceneItems,hit.kit,hit.part):sceneItems.find(q=>q.domino?.joint===hit.joint)
        if(hitItem){select(items.find(q=>q.ref===hitItem.ref));revealProblem()}
      }
    },()=>{})
    whenClosed(form,()=>view.dispose())
  }catch{
    find('.ix-stage').textContent='Vista 3D non disponibile. Scegli il giunto dall’elenco.'
  }
  function simulate(){
    const pair=find('[name=camTrial]'),result=find('[data-cam-result]')
    camTrial=null
    if(!pair||!pair.value||!active){result?.replaceChildren();drawScene();return}
    try{
      camTrial=compareCams(ctx,pair.value,active,api.preview)
      result.innerHTML=camTrial.html
    }catch(e){result.innerHTML=notice(e.message,true)}
    drawScene(camTrial)
  }
  function simulateLocal(el){
    if(!el.value)return cancelLocal()
    if(camTrial)clearPreview()
    const current=localTrial?.cam||camProfile(ctx.file,active.ref)
    const field=el.name==='jointHousing'?'camHousing':'camBolt'
    const c=camProfile(setCam({eccentric:current},field,el.value))
    localTrial=tryJointCam(ctx,active,c,api.preview)
    find('[data-local-cam]').innerHTML=jointCamFields(ctx.file,active,localTrial)
    find('[name="'+el.name+'"]')?.focus({preventScroll:true})
    drawScene(localTrial)
  }
  function cancelLocal(focus=true){
    localTrial=null
    find('[data-local-cam]').innerHTML=jointCamFields(ctx.file,active)
    if(focus)find('[name=jointHousing]')?.focus({preventScroll:true})
    drawScene()
  }
  function clearPreview(){
    if(camTrial){
      find('[name=camTrial]').value=''
      find('[data-cam-result]').replaceChildren()
    }
    camTrial=localTrial=null
    drawScene()
  }
  function showTrial(proposal,manual){
    if(camTrial||localTrial)clearPreview()
    const rows=proposal?.rails||manual
    if(!rows)return drawScene()
    const model=proposal?.model||ctx.model,label=find('[data-cam-preview]')
    label.hidden=false
    const marker=proposal?proposal.kind==='glued'?'C':fittings[proposal.kind][0]:'A'
    label.textContent=proposal?'Anteprima · '+ctx.model.connectors.missing.length+' → '+model.connectors.missing.length+' avvisi · '+marker+' = '+(proposal.kind==='glued'?'DOMINO incollati':fittings[proposal.kind][1]):
      'Da affidare al montaggio · '+rows.length+(rows.length===1?' giunto':' giunti')
    layer.classList.remove('filtered')
    layer.innerHTML=pinLines+join(rows,q=>'<span class="joint-pin" data-type="'+marker+'" title="'+esc(code(q))+'">'+marker+'</span>')
    view?.update(ctx.view,model,{preview:true,open:true,dominoOnly:new Set(model.connectors.dominoOnly),drawPins:(...args)=>projectPins(layer,rows,...args)},ctx.articles)
    view?.select(new Set(rows.flatMap(q=>[q.edge,q.face])))
  }
  function drawScene(trial){
    const model=trial?.model||ctx.model,plan=model.connectors
    const draft=trial&&new Map(jointChoices(trial.file,model).map(q=>[q.ref,q]))
    const displayed=trial?items.map(q=>draft.get(q.ref)||q):items
    const options=form.elements.position?.options
    if(options)for(const [i,q] of displayed.entries())options[i].textContent=(i+1)+' · '+caption(q)
    const label=find('[data-cam-preview]')
    label.hidden=!trial
    form.classList.toggle('cam-preview',!!trial)
    form.classList.toggle('local-preview',!!localTrial)
    if(trial){
      const q=draft.get(active.ref),n=displayed.filter(q=>q.problem).length
      const reason=q?.problem&&(evidenceText(q.problem.diagnosis)||q.problem.detail)
      label.textContent='Anteprima · '+(localTrial?code(active):'Intero progetto')+
        ' · '+(n?n+(n===1?' giunto':' giunti')+' da verificare':'Nessun giunto segnalato')+(reason?' · '+reason:'')
    }
    const filter=find('[data-ix=filter-pins]')
    filter.hidden=!displayed.some(q=>q.problem||q.custom?.mode==='assembly')
    layer.classList.toggle('filtered',!filter.hidden&&filtered&&!trial)
    filter.textContent=layer.classList.contains('filtered')?'Tutti i punti':'Solo avvisi'
    layer.innerHTML=pinLines+join(displayed,(q,i)=>
      '<button type="button" class="joint-pin" data-custom="'+!!q.custom+'" data-ix="pin" data-pin="'+i+'" data-type="'+symbol(q)+'" title="'+esc(caption(q))+'" aria-label="'+esc(caption(q))+'" tabindex="-1">'+
      (symbol(q)==='E'&&diameter(q)?diameter(q):symbol(q))+'</button>')
    view?.update(ctx.view,model,{preview:true,open:true,dominoOnly:new Set(plan.dominoOnly),drawPins:(...args)=>projectPins(layer,displayed,...args)},ctx.articles)
    if(active)markSelection(displayed,displayed.find(q=>q.ref===active.ref))
  }
  function markSelection(displayed,q){
    if(!q)return
    const mate=q.kits.some(k=>k.key.startsWith('msv'))||q.custom==='msv'?q.opposite:null
    for(const [i,t] of displayed.entries()){
      const btn=layer.children[i+1]
      btn.setAttribute('aria-pressed',String(t===q))
      btn.classList.toggle('paired',t===mate)
    }
    view?.select(new Set([q.edge,q.face,mate?.edge]))
  }
  function revealProblem(){
    const area=find('.ix-view-side'),start=find('[data-locations]')
    if(!find('[data-repair]').hidden){area.scrollTop=0;return}
    area.scrollTop+=start.getBoundingClientRect().top-area.getBoundingClientRect().top-6
  }
  function commit(file,ref){
    api.commit(file)
    changes=Math.min(60,changes+1)
    reload(ref)
  }
  function reload(ref){
    ctx=api.context()
    refresh(ref||active?.ref)
  }
  function refresh(ref){
    camTrial=localTrial=null
    // I vecchi progetti privi di ferramenta non hanno ancora le interfacce.
    // La sola apertura del selettore non cambia il file.
    if(!ctx.model.connectors?.opposites)ctx={...ctx,model:api.preview({...ctx.file,fastening:ctx.file.fastening||'manual'}).model}
    const {model,file}=ctx,plan=model.connectors
    // Con la tracciatura sospesa i tasselli in bozza restano visibili e spostabili.
    items=jointChoices(file,solid(model),ref?undefined:kit)
    orphans=plan?.missing.filter(o=>o.orphan)||[]
    const stale=find('[data-stale]')
    stale.hidden=!orphans.length
    stale.innerHTML=orphans.length?notice('Scelte senza giunto dopo una modifica dei pannelli · '+orphans.length,true)+button('discard','Rimuovi scelte senza giunto'):''
    find('[data-ix="undo"]').disabled=!changes
    const pending=plan.missing.reduce((count,row)=>count+row.n,0)
    find('[data-totals]').textContent=(fasteningText(plan)||'Nessun connettore montato')+
      (pending?' · '+pending+(pending===1?' fissaggio da verificare':' fissaggi da verificare'):'')
    const total=items.filter(o=>o.custom).length
    library.refresh()
    const cams=file.fastening==='cam34'||file.fastening==='mixed'||plan.groups.some(g=>g.key==='cam34')||plan.missing.some(g=>g.key==='cam34')
    const expanded=find('[data-fastening] details')?.open
    const fields='<div data-cam-options>'+camFields(file,pick,true)+'<p>Vale per i giunti senza coppia locale. '+esc(camDescription(camProfile(file)))+'</p><div data-cam-section></div>'+
      (cams?camOptions(file):'')+'</div>'
    find('[data-fastening]').innerHTML='<div class="joint-scope">Intero progetto'+(items.length?button('local','Vai al giunto','link'):'')+'</div>'+pick('fastening','Serraggio generale',file.fastening||'manual',fasteningChoices(file))+
      (cams?fields:'<details'+(expanded?' open':'')+'><summary>Catalogo eccentrici e tiranti</summary>'+fields+'</details>')
    find('[data-summary]').textContent=total+' su '+items.length+' punti personalizzati. '+
      (dominoBase(file)?'Ferramenta solo nei punti scelti in 3D. ':'')+'Conferma le prove per salvarle.'
    find('[data-locations]').innerHTML=items.length?'<div class="joint-scope">Giunto selezionato'+button('standard','Regola generale','link')+'</div>'+pick('position','Coppia di pannelli',0,items.map((q,i)=>[i,(i+1)+' · '+caption(q)])):notice('Non ci sono contatti strutturali modificabili.')
    drawScene()
    const current=ref?items.find(q=>q.ref===ref):edge?items.find(q=>q.edge===edge&&q.face===face):kit&&locate(items,kit,part)
    select(current||items.find(o=>o.problem)||items[0])
    if(problem||!find('[data-repair]').hidden)revealProblem()
  }
  function trial(kind){
    if(woodOnly(kind)&&active.dominoOnly&&active.glued===(kind==='glued')&&!active.problem||kind===active.custom&&!active.problem||kind==='auto'&&!active.custom||placed(active,kind))return {}
    try{
      const file=chooseFastener(ctx.file,active,kind)
      const next=api.preview(file).model.connectors
      const previous=ctx.model.connectors.missing
      const failed=next?.missing.find(q=>q.ref===active.ref||kind==='msv'&&q.ref===active.opposite.ref)
      if(kind!=='auto'&&failed)return {error:failed.detail||failed.reason}
      const blocked=next?.missing.find(q=>!previous.some(old=>old.ref===q.ref&&old.key===q.key&&old.n>=q.n))
      if(kind!=='auto'&&!woodOnly(kind)&&blocked)return {error:'Conflitto con un altro giunto. '+blocked.reason}
      return {file}
    }catch(e){return {error:e.message}}
  }
  function select(q){
    if(camTrial||localTrial)clearPreview()
    if(q&&!q.problem&&q.custom?.mode!=='assembly'&&layer.classList.contains('filtered')){
      filtered=false
      drawScene()
    }
    active=q
    repair.select(ctx,items,q,changes)
    form.classList.toggle('has-repair',!find('[data-repair]').hidden)
    if(!q){find('[data-options]').innerHTML='';find('[data-jump]').hidden=true;return}
    const jump=find('[data-jump]'),problems=items.filter(o=>o.problem),at=problems.indexOf(q)
    jump.hidden=!problems.length
    const count=at<0?problems.length+' da verificare':(at+1)+' / '+problems.length+' · '+code(q)
    const hint=q.problem?evidenceText(q.problem.diagnosis)||q.problem.detail:'Passa a un giunto segnalato'
    if(problems.length)jump.innerHTML=button('prev-problem','‹','outline','aria-label="Problema precedente"')+
      '<span role="status"><b>'+esc(count)+'</b><small>'+esc(hint)+'</small></span>'+
      button('next-problem','›','outline','aria-label="Problema successivo"')
    const diagram=find('[data-cam-options]')
    if(diagram){
      const size=id=>ctx.model.parts.find(v=>v.id===id)?.t
      const thick=size(q.edge),wall=size(q.face)
      const sketch=diagram.querySelector('[data-cam-section]')
      sketch.innerHTML=thick&&wall?camCut(camProfile(ctx.file),thick,wall):''
    }
    const paired=q.kits.some(k=>k.key.startsWith('msv'))||q.custom==='msv'
    const mate=paired?q.opposite:null
    form.elements.position.value=items.indexOf(q)
    markSelection(items,q)
    trials=new Map([...localTypes,'auto'].map(k=>[k,trial(k)]))
    const labels=new Map(ctx.model.parts.map(o=>[o.id,o.name]))
    const other=q.opposite
    const pairNote=other?'Collega anche '+code(other)+(other.custom&&other.custom!=='msv'?' e sostituisce la sua scelta':'')+'.':''
    const pegs=q.domino
    const woodNote=pegs?pegs.count+(pegs.count===1?' tassello':' tasselli')+' da '+pegs.label+' mm · senza ferramenta':''
    const unplaced=ctx.model.connectors.missing.filter(t=>!t.ref).reduce((n,t)=>n+t.n,0)
    const add=ctx.file.fastening==='cam34'||ctx.file.fastening==='m6'?ctx.file.fastening:'kv'
    const quick=(kind,label,done)=>{
      const error=trials.get(kind).error
      return '<button type="button" class="outline" data-ix="choose" data-kind="'+kind+'" data-quick '+(done||error?'disabled':'')+(error?' title="'+esc(error)+'"':'')+'>'+label+'</button>'
    }
    const rows=join(localTypes,k=>{
      const [letter,title,info]=fittings[k],{error}=trials.get(k)
      const line=error||(k==='cam34'?camName(camProfile(ctx.file,q.ref))+' mm':woodOnly(k)?woodNote||info:k==='msv'&&other?pairNote:info)
      const selected=k===q.custom||placed(q,k)||woodOnly(k)&&q.dominoOnly&&q.glued===(k==='glued')&&!q.problem||k==='cam34'&&!!q.custom?.[0]?.eccentric
      return '<button type="button" class="outline joint-choice" data-ix="choose" data-kind="'+k+'" aria-pressed="'+selected+'" '+
        (error||selected?'disabled':'')+'><span class="joint-code" data-type="'+letter+'">'+letter+'</span><span>'+title+'<small>'+esc(line)+'</small></span></button>'
    })
    find('[data-options]').innerHTML='<p>'+esc([labels.get(q.edge),labels.get(q.face)].join(' ↔ '))+'</p>'+
      '<div class="joint-current"><h3>'+esc((q.kit?q.kit.id+' · ':'')+name(q))+'</h3>'+(q.kit?button('inspect','Vedi kit','link'):'')+'</div>'+
      '<p class="joint-rule">'+esc(ruleText(ctx.file,q))+(q.back?' · Schiena da '+q.back.t+' mm':'')+'</p>'+
      (q.problem?cause(q):q.skipped?notice('Qui due serraggi non entrano: ne resta uno al centro. '+q.skipped,true):'')+
      row(quick(add,'Aggiungi un serraggio qui',!!q.kits.length)+quick('domino','Soli tasselli qui',q.dominoOnly&&!q.glued&&!q.problem))+
      '<div data-local-cam data-direct-edit>'+jointCamFields(ctx.file,q)+'</div>'+
      button('positions','Numero e posizione','primary')+
      '<p>'+esc(q.custom?.[0]?.layout==='near'?'Accanto ai DOMINO':q.custom?.[0]?.layout==='replace'?'Sostituzione dei DOMINO':q.custom?.[0]?.layout?'Sequenza · '+patternWords(q.custom[0].layout):'Sequenze di tasselli e serraggi disponibili nel dettaglio.')+'</p>'+
      (Array.isArray(q.custom)?'<p>La scelta rapida sostituisce la serie di fissaggi.</p>':'')+
      '<div class="joint-list">'+rows+'</div>'+
      (paired&&mate?notice('MSV condiviso con '+code(mate)+'. Cambiando questo lato, l’altro segue la regola del progetto.'):'')+
      (q.custom?.[0]?.eccentric||q.custom?.mode==='assembly'&&!q.problem?'':button('choose','Usa regola del progetto','outline','data-kind="auto" '+(q.custom?'':'disabled')))+
      (unplaced?notice('Kit manuali senza posizione · '+unplaced+'. Controlla le quantità in Ottimizza per macchina.',true):'')
  }
  refresh(problem)
  // «Risolvi» porta subito alle quote del giunto, già inquadrato.
  if(resolve&&active&&view)openEditor()
}
