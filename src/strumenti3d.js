
import {dryFit} from './serraggio.js'
import {whenClosed} from './runtime/dialog.js'
import {checkMotion} from './engine/motion.js'
import {scene3D} from './scena.js'
import {esc} from './shop-dati.js'
import {fmt,round} from './misure.js'
import {toleranceDefaults} from './opzioni.js'
import {motionOptions,compileMotion,roomCheck} from './collisioni.js'
import {kitParts} from './kit3d.js'
import {kitInstructions,kitLabel,kitCaution} from './kit-domino.js'
import {connectorWarning} from './connettori.js'
import {assemblyGuide,stepState} from './percorso.js'
import {join,button,press,pick,check,row,bar,notice,toolDialog} from './strumenti-ui.js'

let viewer,host,animation=0
function stage(form,ctx,flags){
  const container=form.querySelector('.ix-stage')
  try{
    if(!viewer){
      host=document.createElement('div')
      host.innerHTML='<svg data-dims aria-hidden="true"></svg><svg data-axes viewBox="0 0 72 72" aria-hidden="true"></svg>'
      container.append(host)
      viewer=scene3D(host,hit=>{
        if(hit?.kit)host.dispatchEvent(new CustomEvent('kitpick',{bubbles:true,detail:hit}))
      },()=>{})
    }
    container.append(host)
    viewer.resize()
    viewer.update(ctx.view,ctx.model,flags,ctx.articles)
    viewer.fit('iso')
    return viewer
  }catch(e){
    container.textContent='Vista 3D non disponibile. '+e.message
    return null
  }
}
const stageMarkup='<div class="ix-stage"></div>'
const canAnimate=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches
const stop=()=>{cancelAnimationFrame(animation);animation=0}
function play(form,duration,move,done){
  stop()
  let start
  const draw=ms=>{
    if(!form.isConnected||!form.closest('dialog')?.open)return
    start??=ms
    const t=Math.min(1,(ms-start)/duration)
    move(t)
    if(t<1)animation=requestAnimationFrame(draw)
    else{stop();done?.()}
  }
  // In una finestra in secondo piano WebKit può sospendere i fotogrammi.
  if(document.hidden||!canAnimate()){move(1);done?.()}
  else animation=requestAnimationFrame(draw)
}
const range=(key,label,v,max=100)=>`<input type="range" aria-label="${label}" name="${key}" min="0" max="${max}" step="0.01" value="${v}">`
const pct=v=>fmt(Math.round(v*10000)/100)+'%'
const nav=room=>row(button('iso','Inquadra','link')+button('front','Fronte','link')+button('top','Alto','link')+(room?button('room','Locale','link'):''))
function orbit(action,view){
  if(action==='room')view?.roomFit()
  else if(action==='iso')view?.objectFit()
  else if(['front','top'].includes(action))view?.fit(action)
  else return false
  return true
}

export function motionDialog(api,ctx,initial=''){
  const {model:m,file}=ctx,options=motionOptions(m),rooms=roomCheck(m,file.room)
  const t=file.tolerances||toleranceDefaults()
  let pending,selected=initial,result,checker,cursor=0,playing=false,individual=false
  const flags={preview:true,room:file.room,movePart:selected,aperture:0}
  const html='<div class="ix-view"><div>'+stageMarkup+
    row(button('play','Simula','primary')+range('move','Percentuale di apertura',0)+'<output data-progress></output>')+
    nav(file.room)+'</div><div class="ix-view-side">'+
    pick('choice','Frontale da simulare',selected,[['',options.some(o=>o.coveredBy)?'Tutti i frontali esterni':'Tutti insieme'],['individual',options.some(o=>o.coveredBy)?'Prova ciascuno, interni inclusi':'Prova ciascuno con gli altri chiusi'],...options.map(o=>[o.id,o.id+' · '+o.name])])+
    check('stop','Ferma al primo urto',true)+
    pick('steps','Campionamento',120,[[60,'Rapido · 60 posizioni'],[120,'Normale · 120 posizioni'],[360,'Fine · 360 posizioni'],[720,'Dettagliato · 720 posizioni']])+
    '<div data-current role="status"></div><div data-report></div></div></div>'+
    notice('Controllo a campioni di pannelli, ingombri degli apparecchi e ostacoli del rilievo. Il rosso indica interferenze o gioco inferiore a '+fmt(t.travel)+' mm. Le maniglie selezionate sono rappresentate da ingombri indicativi. Sono escluse elasticità e geometrie interne delle cerniere. Per provare ogni frontale con gli altri chiusi scegli la seconda modalità.')+
    bar(button('survey','Rilievo del locale')+button('export','Esporta CSV')+button('close','Chiudi','primary'))
  const form=toolDialog(api,'Collisioni dinamiche','ixMotion',html,(cmd,el)=>{
    if(orbit(cmd,view))return
    if(cmd==='close'){pending?.abort();stop();api.close();return}
    if(cmd==='survey'){pending?.abort();stop();api.survey(ctx);return}
    if(cmd==='cancel'){pending?.abort();pending=null;report.innerHTML=notice('Controllo interrotto.')+button('retry','Ricalcola');return}
    if(cmd==='retry'){recheck();return}
    if(cmd==='export'){
      api.csv('Collisioni',[['Apertura','Parte','Con','Nome','Prima criticità %','Primo urto %','Picco %','Separazione al picco mm'],
        ...result.hits.map(h=>[h.front||selected||'Tutti insieme',h.a,h.b,h.name,pct(h.first),h.impact?pct(h.impact):'—',pct(h.peak),fmt(h.worst)]),
        ...rooms.map(r=>['A riposo',r.a,r.b,r.name,'0','0','0',fmt(r.space)])],file.name)
      return
    }
    if(cmd.startsWith('focus-')){
      pause()
      const item=result.hits[Number(cmd.slice(6))]
      form.elements.choice.value=selected=item.front
      recheck(item.impact||item.first)
      return
    }
    if(cmd==='play'){
      if(playing){pause();return}
      if(cursor>=.999)cursor=0
      const hit=result.hits.filter(o=>!individual||o.front===selected).map(o=>o.impact).filter(Boolean).sort((a,b)=>a-b).find(v=>v>cursor+.000005)
      const from=cursor,limit=form.elements.stop.checked&&hit&&hit>from?hit:1
      btn.textContent='Pausa';playing=true
      play(form,Math.max(350,2800*(limit-from)),u=>show(from+u*(limit-from)),pause)
    }
    if(cmd==='change'&&['choice','steps'].includes(el.name)){pause();selected=form.elements.choice.value;recheck()}
    if(cmd.startsWith('jump-')){pause();show(+cmd.slice(5))}
  },{cls:'ix-wide'})
  const btn=form.querySelector('[data-ix=play]'),slider=form.elements.move,view=stage(form,ctx,flags)
  function pause(){stop();playing=false;btn.textContent=cursor>=.999?'Ripeti':'Simula'}
  function show(value){
    cursor=value
    flags.aperture=value*100
    slider.value=flags.aperture
    const item=options.find(o=>o.id===selected)
    const inside=item?.coveredBy,portion=inside?Math.max(0,value*2-1):value
    form.querySelector('[data-progress]').textContent=(individual&&selected?selected+' · ':'')+pct(value)+
      (inside?' · '+(value<.5?'Apre '+inside:'Interno '+selected+' · '+fmt(round(item.measure*portion))+' mm'):
        item?' · '+fmt(round(item.measure*portion))+item.unit:'')
    const list=checker.at(value)
    view?.opening(false)
    view?.alarm([...list,...rooms].flatMap(h=>[h.a,h.b]))
    const err=list.filter(o=>o.collision)
    form.querySelector('[data-current]').innerHTML=list.length?notice(err.length?err.length+' interferenze · '+err[0].a+' / '+err[0].b:list.length+' giochi ridotti',true):notice('Nessuna nuova interferenza in questa posizione.')
  }
  const report=form.querySelector('[data-report]'),csv=form.querySelector('[data-ix=export]')
  whenClosed(form,()=>{pending?.abort();stop()})
  function recheck(pose=0){
    pending?.abort()
    pending=new AbortController()
    const {signal}=pending
    const steps=Number(form.elements.steps.value)
    individual=form.elements.choice.value==='individual'
    const task=checkMotion(m,{room:file.room,selected:individual?'':selected,individual,margin:t.travel,steps},signal,value=>{
      const meter=report.querySelector('progress')
      if(meter)meter.value=value
    })
    if(!task.then){finish(task,steps,pose);return}
    btn.disabled=slider.disabled=csv.disabled=true
    form.querySelector('[data-current]').textContent=''
    report.innerHTML=notice('Controllo di '+steps+' posizioni…')+
      '<progress value="0" max="1" aria-label="Avanzamento verifica"></progress>'+button('cancel','Interrompi','link')
    task.then(data=>{
      if(!signal.aborted&&form.isConnected)finish(data,steps,pose)
    }).catch(error=>{
      if(!signal.aborted)report.innerHTML=notice(error.message,true)+button('retry','Ricalcola')
    })
  }
  function finish(data,steps,pose){
    result=data
    form.dataset.engine=result.backend||'main'
    pending=null
    csv.disabled=false
    if(individual)selected=result.hits[0]?.front||options[0]?.id||''
    checker=compileMotion(m,file.room,selected,t.travel)
    flags.movePart=selected
    const start=rooms.length?notice('A riposo · '+rooms.length+' conflitti con il locale. '+rooms.slice(0,2).map(o=>o.a+' / '+o.name).join(', '),true):''
    const rows=result.hits
    btn.disabled=slider.disabled=!result.steps
    form.querySelector('[data-report]').innerHTML=start+(!result.steps?notice('Il progetto non contiene sportelli o cassetti da aprire.'):
      (individual?notice(options.length+' aperture controllate separatamente. La simulazione 3D mostra '+selected+'.'):'')+
      '<h3>'+rows.length+' coppie da verificare</h3>'+
      (!rows.length?notice('Nessun conflitto rilevato nelle '+steps+' posizioni.'):'')+
      '<div class="ix-hits">'+join(rows.slice(0,100),(h,i)=>`<div><b>${esc(h.a+' / '+h.b)}</b> · ${esc(h.name||'')}
        ${row(individual?button('focus-'+i,'Mostra '+h.front+' · '+pct(h.impact||h.first),'link'):button('jump-'+(h.impact||h.first),(h.impact?'Urto ':'Gioco ')+pct(h.impact||h.first),'link')+
          button('jump-'+h.peak,'Picco '+fmt(h.worst)+' mm','link'))}</div>`)+'</div>'+
          (rows.length>100?notice('Elenco completo nel CSV.'):''))
    show(pose);pause()
  }
  slider.oninput=()=>{pause();show(+slider.value/100)}
  recheck()
}

export function guideDialog(api,ctx,initialKit='',component=''){
  const steps=assemblyGuide(ctx),log=api.progress(ctx,'montaggio',steps.map(s=>[s.title,s.ids,s.note]))
  const done=new Set(Array.isArray(log.value)?log.value.filter(i=>Number.isInteger(i)&&i>=0&&i<steps.length):[])
  let index=steps.findIndex((s,i)=>!done.has(i)),fraction=1
  if(index<0)index=steps.length-1
  const kits=steps.flatMap(s=>s.kits).sort((a,b)=>Number(a.id.slice(1))-Number(b.id.slice(1)))
  let active=null,amount=1,selected=-1,inspected=[]
  const kitTools=kits.length?pick('kit','Connettori smontabili','',[['','Mostra il passaggio'],...kits.map(k=>[k.id,kitLabel(k)])]):''
  const html='<div class="ix-view"><div>'+stageMarkup+
    '<div data-entry>'+row(button('play','Ripeti ingresso')+range('progress','Inserimento del pezzo',100))+'</div>'+
    (kits.length?'<div data-spread hidden>'+row(button('join-kit','Monta')+range('spread','Separazione dei componenti',100)+button('split-kit','Separa'))+'</div>':'')+
    nav()+'</div><div class="ix-view-side">'+
    pick('step','Passaggio',index,steps.map((o,i)=>[i,(i+1)+' · '+(o.unit?o.unit+' · ':'')+o.title]))+
    row(button('prev','Indietro')+button('next','Avanti','primary'))+
    kitTools+'<div data-inspector hidden></div><div data-guide><div data-step></div>'+check('ghost','Mostra in trasparenza i pezzi successivi',false)+'</div>'+
    '<div data-counter></div>'+check('done','Passaggio verificato',false)+'</div></div>'+
    (ctx.model.connectors?.glued?.length?notice('Arancio · DOMINO in legno. Incolla solo i giunti indicati nella guida. Azzurro · connettori del passaggio. '+kitCaution):
    dryFit(ctx.file)?notice('Arancio · DOMINO in legno a secco. Azzurro · connettori del passaggio. '+kitCaution):
    kits.length?notice('Azzurro · connettori del passaggio. Arancio · tasselli incollati. Il movimento illustra gli accoppiamenti. '+kitCaution):notice('I DOMINO del passaggio sono evidenziati in arancio anche attraverso il legno. Il movimento mostra la relazione fra i pezzi. Verifica su banco accessi, sequenza di innesto e fissaggi prima di incollare.'))+
    join(ctx.model.connectors?.missing||[],item=>notice(connectorWarning(item),true))+
    bar(button('list','Esporta sequenza')+(kits.length&&!ctx.model.tenons.length&&!dryFit(ctx.file)?'':button('glue',dryFit(ctx.file)?'Prima del serraggio':'Prima della colla')))
  const form=toolDialog(api,'Montaggio guidato 3D','ixAssembly',html,(cmd,el)=>{
    if(cmd==='iso'){if(active)spread(amount,true);else pose(fraction,'iso');return}
    if(cmd==='view-kit'){inspect(el.dataset.kit);return}
    if(cmd==='change-fastener')return api.editJoints({kit:active.id,part:inspected[selected]?.part})
    if(cmd==='back-step'){show(index);return}
    if(cmd==='join-kit'||cmd==='split-kit'){
      const start=amount,target=cmd==='split-kit'?1:0
      play(form,950,t=>spread(start+(target-start)*t*t*(3-2*t)))
      return
    }
    if(orbit(cmd,view))return
    if(cmd==='change'){
      if(el.name==='kit'){if(el.value)inspect(el.value);else show(index)}
      if(el.name==='component')highlight(Number(el.value))
      if(el.name==='step')show(Number(el.value))
      if(el.name==='ghost')pose(fraction,true)
      if(el.name==='done'){
        if(el.checked)done.add(index);else done.delete(index)
        log.save([...done]);summary()
      }
    }
    if(cmd==='play')show(index)
    if(cmd==='prev'&&index>0)show(index-1)
    if(cmd==='next'){if(index<steps.length-1)show(index+1);else api.close()}
    if(cmd==='glue'){stop();api.glue(ctx)}
    if(cmd==='list')api.csv('Montaggio',[['N.','Modulo','Fase','Pannelli','Giunti','Controllo','Note','Verificato'],
      ...steps.map((s,i)=>[i+1,s.unit,s.title,s.ids.join(', '),s.fits.join(', '),[s.text,...s.instructions].join(' '),s.note,done.has(i)?'Sì':'No'])],ctx.file.name)
  },{cls:'ix-wide'})
  const view=stage(form,ctx,{preview:true,assembly:true})
  const slider=form.elements.progress
  const badge=document.createElement('output')
  badge.className='ix-component'
  badge.hidden=true
  form.querySelector('.ix-stage').append(badge)
  let state
  function spread(v,frame=false){
    amount=v
    form.elements.spread.value=100*v
    view?.inspectKit(active,v,selected,frame)
  }
  function highlight(i){
    selected=i
    const part=inspected[i]
    badge.hidden=!part
    badge.textContent=part?part.hole+' · '+part.label:''
    form.elements.component.value=i
    spread(amount)
  }
  function mode(k){
    active=k
    badge.hidden=true
    form.querySelector('[data-entry]').hidden=!!k
    form.querySelector('[data-inspector]').hidden=!k
    form.querySelector('[data-guide]').hidden=!!k
    if(kits.length){
      form.elements.kit.value=k?.id||''
      form.querySelector('[data-spread]').hidden=!k
    }
  }
  function inspect(id,focus=''){
    const kit=kits.find(k=>k.id===id)
    if(!kit)return
    stop()
    const target=steps.findIndex(s=>s.kits.includes(kit))
    if(index!==target||!state)show(target,false)
    mode(kit)
    inspected=kitParts(kit)
    selected=inspected.findIndex(p=>p.id===focus)
    form.querySelector('[data-inspector]').innerHTML=
      '<h3>'+esc(kit.id+' · '+kit.name)+'</h3>'+
      pick('component','Evidenzia un componente',selected,[[-1,'Tutti · '+inspected.length+' componenti'],...inspected.map((p,i)=>[i,p.hole+' · '+p.label])])+
      '<ol>'+join(kitInstructions(kit),t=>'<li>'+esc(t)+'</li>')+'</ol>'+
      (kit.estimated?notice('Fondo cieco indicativo. Controlla la battuta D8 sul provino.'):'')+
      row((api.editJoints&&!kit.flat&&!ctx.file.family&&!form.closest('dialog').classList.contains('pathOverlay')?button('change-fastener','Cambia giunto','primary'):'')+
        button('back-step','Torna al passaggio '+(index+1),'outline'))
    amount=1
    highlight(selected)
  }
  function pose(v,frame=false){
    fraction=v;slider.value=v*100
    view?.instruction(state,v,form.elements.ghost.checked,frame)
  }
  function summary(){
    form.querySelector('[data-counter]').textContent=done.size+' di '+steps.length+' verificati'
    form.elements.done.checked=done.has(index)
  }
  function show(i,animate=true){
    stop();mode(null);index=i;state=stepState(steps,i)
    const s=steps[i]
    form.elements.step.value=i
    form.querySelector('[data-step]').innerHTML='<h3>'+esc(s.title)+'</h3><p>'+esc(s.text)+'</p>'+
      (s.ids.length?'<b>'+esc(s.ids.join(' · '))+'</b>':'')+(s.note?notice(s.note):'')+
      (s.kits.length?join(s.kits,k=>'<div class="ix-kit">'+button('view-kit',kitLabel(k)+' · 3D','outline','data-kit="'+k.id+'"')+
        '<ol>'+join(kitInstructions(k),t=>'<li>'+esc(t)+'</li>')+'</ol></div>'):'')+
      (s.joints.length?'<p>'+esc(s.fits.slice(0,s.joints.length).join(' · '))+'</p>':'')
    form.querySelector('[data-ix=prev]').disabled=i===0
    form.querySelector('[data-ix=next]').textContent=i+1===steps.length?'Chiudi':'Avanti'
    slider.disabled=!s.ids.length
    summary()
    if(!s.ids.length||!animate){pose(1,true);return}
    pose(0,true)
    play(form,820,t=>pose(t*t*(3-2*t)))
  }
  slider.oninput=()=>{stop();pose(+slider.value/100)}
  if(kits.length)form.elements.spread.oninput=()=>{stop();spread(+form.elements.spread.value/100)}
  form.addEventListener('kitpick',({detail})=>{
    if(!active){inspect(detail.kit,detail.id);return}
    highlight(inspected.findIndex(p=>p.id===detail.id))
  })
  if(initialKit&&kits.length)inspect(kits.find(k=>k.id===initialKit)?.id||kits[0].id,component)
  else show(index)
}
