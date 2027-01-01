import {catalog,sequences,savePattern,validPattern,patternWords} from './catalogo-schemi.js'
import {patternLabel} from './catalogo-schemi-ui.js'
import {round,fmt} from './misure.js'
import {references} from './giunti-pannelli.js'
import {asRow,fixingTypes,maxFixings,chooseFastener,jointChoices,woodOf,swapLayout,countText} from './giunti-locali.js'
import {wayOf,woodBase,wayGroup,effect,loadOf,jointCount,sumCounts} from './sostituzione-giunti.js'
import {solid,woodQuotas,woodRange,conflictItems,proposals,tints} from './conflitti-giunti.js'
import {evidenceText} from './avvisi-giunti.js'
import {button,join,row} from './strumenti-ui.js'
import {esc} from './shop-dati.js'

// Le quote seguono l'asse del contatto nel riferimento del modulo.
// Il trascinamento usa la proiezione della stessa retta in camera ortografica.
export function positionEditor(form,api,ctx,q,view,fittings,finish){
  const panel=form.querySelector('[data-spacing]'),layer=form.querySelector('.joint-pins')
  const {run,length}=q.c,origin=references[run]
  const types=fixingTypes.filter(k=>k!=='msv'||q.opposite)
  const base=solid(ctx.model),before=conflictItems(ctx)
  const targets=jointChoices(ctx.file,base).filter(o=>o.ref!==q.ref)
  const stored=asRow(q.custom||q.inherited)
  // Il fissaggio che non ha trovato posto è già in elenco: si parte da lì.
  const failed=types.includes(q.problem?.key)?q.problem.key:null
  const general={d8:'kv',mixedD8:'kv',cam34:'cam34',m6:'m6',mixed:'m6'}[ctx.file.fastening]
  let list=stored.length?structuredClone(stored):q.positions.filter(o=>types.includes(o.key)).map(({key})=>({key,at:null}))
  if(!list.length&&failed)list=[{key:failed,at:null}]
  for(const o of list)delete o.wood
  // Quote dei tasselli in legno. null = le decide la regola del progetto.
  const reversed=q.direction!==(run===2?-1:1),flip=v=>reversed?round(length-v):v
  const pegs=q.domino&&base.joints[q.domino.joint],limits=pegs&&woodRange(base,q)
  let wood=woodOf(q.custom)?.map(flip).sort((a,b)=>a-b)||null,woodNow=[],offers=[],closed=false
  const presets=sequences
  let saved=[]
  try{saved=catalog()}catch{}
  const savedOptions=()=>join(saved,(s,i)=>'<option value="saved-'+i+'">'+esc(patternLabel(s))+'</option>')
  // way · il connettore prende il posto di un tassello («swap») o gli sta accanto («add»).
  // seq · la sequenza D/S, che ridisegna tutta la fila. near · accanto, ma vicino a un tassello.
  // kept · una sostituzione già salvata resta com'è finché non la si tocca.
  const first=stored[0]?.layout||''
  let seq=first&&!['near','replace'].includes(first)?first:'',near=first==='near',kept=first==='replace'
  // I tasselli che ogni giunto ha senza connettori: da lì si sostituisce.
  const bases=new Map()
  const baseOf=t=>(bases.has(t.ref)||bases.set(t.ref,woodBase(api.preview,ctx.file,t)),bases.get(t.ref))
  const canSwap=baseOf(q)>0||first==='replace'||!!seq
  let way=wayOf(q)||(list.length||!canSwap?'add':'swap')
  const auto=()=>list.every(o=>o.at===null)
  // Due connettori senza quota prendono il posto dei tasselli agli estremi,
  // come nella regola di serraggio: il numero dei tasselli dipende dal giunto.
  const layoutFor=t=>way==='add'?near?'near':'':seq||(kept&&t===q?'replace':swapLayout(list.length,list.length===2&&auto()?baseOf(t):0))
  const standard=()=>!seq||presets.includes(seq)
  const defaultKey=()=>list[selected]?.key||failed||(types.includes(general)?general:'')||types.find(k=>!panel.parentElement.querySelector('[data-kind="'+k+'"]')?.disabled)||'cam34'
  let selected=0,coords=[],projection,drag,ready
  const get=s=>panel.querySelector(s)
  const point=at=>{
    const v=q.start.slice()
    v[run]+=at*q.direction
    return v
  }
  const limit=x=>Math.max(0,Math.min(length,x))
  const hint=layer.closest('.ix-view').querySelector('.ix-row p')
  const previous=hint.textContent
  hint.textContent='Trascina numeri e tasselli (D) lungo la linea. Trascina lo sfondo per ruotare.'
  form.classList.add('spacing-mode')
  panel.hidden=false
  // Si apre dall'inizio e con il giunto in vista: la scelta a due voci è la prima cosa da leggere.
  panel.parentElement.scrollTop=0
  form.querySelector('.ix-stage')?.scrollIntoView({block:'nearest'})
  // Stesso nome della riga in Avvisi: il pezzo per esteso, poi la sigla.
  const named=id=>((ctx.model.parts.find(o=>o.id===id)?.name||'')+' '+id).trim()
  panel.innerHTML='<h3>'+esc(named(q.edge)+' ↔ '+named(q.face))+'</h3><p>Tratto di contatto · '+fmt(length)+' mm · quote '+origin+'</p>'+
    row(button('frame','Inquadra giunto'))+'<div data-proposals aria-live="polite"></div>'+
    wayGroup('fixWay',way,canSwap,'<label class="ix-check" data-near><input type="checkbox" name="fixNear"><span>Vicino a un tassello</span></label>')+
    '<label>Sequenza lungo il giunto<select name="layout"><option value="">Nessuna</option>'+
    join(presets,s=>'<option value="'+s+'">'+patternWords(s)+'</option>')+
    '<optgroup label="Le mie sequenze">'+savedOptions()+'</optgroup><option value="custom">Sequenza personalizzata…</option></select></label>'+
    '<label data-custom-row>Sequenza · D per un tassello, S per un serraggio<input name="sequence" maxlength="63" placeholder="D / S / D / S / D"></label>'+
    '<details data-store-pattern><summary>Salva la sequenza con nome</summary><label>Nome<input name="patternName" maxlength="48" placeholder="Es. Ripiani lunghi"></label>'+
    row(button('save-layout','Salva sequenza'))+'<p role="status">Salva la sequenza senza quote fisse. La ritrovi anche in Sequenza personalizzata.</p></details>'+
    '<div class="spacing-head"><b data-count></b>'+button('add-fix','+ Connettore','primary')+'</div>'+
    '<p data-effect role="status"></p><div data-effect-notes></div>'+
    '<div data-lines></div>'+row(button('spread-fix','Quote automatiche'))+
    '<p data-pair></p>'+
    '<div class="spacing-head"><b>Tasselli in legno</b>'+button('wood-auto','Usa regola del progetto')+'</div>'+
    '<div data-wood-lines></div><p data-wood role="status"></p>'+
    (targets.length?'<details data-batch><summary>Applica anche ad altri giunti <span></span></summary>'+
    '<p>Stessi tipi e quote manuali, comprese quelle dei tasselli. Le quote automatiche si adattano a ogni giunto, e con «Sostituisci» ognuno cede i suoi tasselli. Le scelte precedenti verranno sostituite.</p><p data-batch-effect role="status"></p><div>'+
    join(targets,(t,i)=>'<label><input type="checkbox" name="copyTo" value="'+i+'">'+esc(t.edge+' ↔ '+t.face+' · '+fmt(t.c.length)+' mm'+(t.custom?' · personalizzato':''))+'</label>')+'</div></details>':'')+
    '<p data-warning role="alert"></p>'+
    row(button('cancel-row','Annulla')+button('apply-row','Applica','primary'))+
    '<p>La quota indica il centro del foro o del tassello. Lascia vuota la quota di un connettore per il calcolo automatico. Le modifiche vengono salvate con Applica.</p>'
  const mode=get('[name=layout]'),sequence=get('[name=sequence]')
  mode.value=standard()?seq:'custom'
  sequence.value=mode.value==='custom'?seq:'DSD'
  function arrange(){
    seq=mode.value==='custom'?sequence.value.toUpperCase().replace(/[\s/]+/g,''):mode.value
    kept=false
    get('[data-custom-row]').hidden=mode.value!=='custom'
    if(mode.value==='custom'&&!/^(?=.*S)(?=.*D)[DS]{2,32}$/.test(seq)){
      ready=null
      status('Inserisci da 2 a 32 elementi con almeno un D e una S.')
      return
    }
    // Una sequenza ridisegna la fila: non è più «accanto ai tasselli».
    if(seq){way='swap';near=false}
    const key=defaultKey()
    const n=seq?seq.split('S').length-1:Math.max(1,list.length)
    list=Array.from({length:n},(_,i)=>({key:list[i]?.key||key,at:null}))
    render()
  }
  function render(){
    get('[data-custom-row]').hidden=mode.value!=='custom'
    if(mode.value!=='custom')mode.value=seq
    for(const el of panel.querySelectorAll('[name=fixWay]'))el.checked=el.value===way
    get('[data-near]').hidden=way!=='add'
    get('[name=fixNear]').checked=near
    get('[data-count]').textContent=list.length+(list.length===1?' connettore':' connettori')
    get('[data-ix=add-fix]').disabled=list.length>=maxFixings||seq.length>=32
    get('[data-ix=spread-fix]').disabled=!list.length
    get('[data-lines]').innerHTML=join(list,(o,i)=>'<div data-line="'+i+'">'+
      button('focus-fix',String(i+1),'outline','aria-label="Seleziona connettore '+(i+1)+'"')+
      '<select name="fixKind" aria-label="Tipo connettore '+(i+1)+'">'+join(types,k=>'<option value="'+k+'" '+(o.key===k?'selected':'')+'>'+fittings[k][1]+'</option>')+'</select>'+
      button('remove-fix','×','outline','aria-label="Rimuovi connettore '+(i+1)+'"')+
      '<label>Quota (mm)<input type="text" inputmode="decimal" autocomplete="off" name="fixMM" aria-label="Quota connettore '+(i+1)+' in mm" placeholder="Auto" value="'+(o.at===null?'':fmt(o.at))+'"></label><small></small></div>')
    layer.innerHTML='<svg aria-hidden="true"><path/><path/></svg><span data-zero>0</span><span data-end>'+fmt(length)+' mm</span>'+
      join(list,(o,i)=>'<button type="button" class="joint-pin" data-handle="'+i+'" title="Trascina il connettore '+(i+1)+'">'+(i+1)+'</button>')
    select(Math.min(selected,list.length-1))
    preview()
  }
  // I tasselli si spostano solo dove i connettori non ne prendono il posto.
  // Su un pannello in comune fra due moduli la quota manuale non vale
  // (woodMarks la scarta): campo e maniglia restano spenti, e lo si dice.
  const common=q.ref.includes('+')
  const commonNote='Sul pannello in comune fra due moduli i tasselli seguono la regola del progetto. Per far posto al connettore usa una proposta o sposta il connettore.'
  const movable=()=>!!pegs&&!common&&(way==='add'||!list.length)
  function woodLines(values){
    const box=get('[data-wood-lines]'),free=movable()
    if(box.childElementCount!==values.length||box.dataset.free!==String(free)){
      box.dataset.free=free
      box.innerHTML=join(values,(v,i)=>'<div data-wood-line="'+i+'"><span class="joint-code" data-type="D" aria-hidden="true">D</span>'+
        '<label>Quota (mm)<input type="text" inputmode="decimal" autocomplete="off" name="woodMM" aria-label="Quota tassello '+(i+1)+' in mm"'+(free?'':' disabled')+'></label><small></small></div>')
    }
    // Le maniglie stanno sul disegno, che si rifà a ogni cambio dei fissaggi.
    if(layer.querySelectorAll('[data-wood-handle]').length!==(free?values.length:0)){
      for(const el of layer.querySelectorAll('[data-wood-handle]'))el.remove()
      if(free)layer.insertAdjacentHTML('beforeend',join(values,(v,i)=>'<button type="button" class="joint-pin" data-wood-handle="'+i+'" data-type="D" title="Trascina il tassello '+(i+1)+'">D</button>'))
    }
    for(const [i,el] of [...box.querySelectorAll('input')].entries())if(el!==document.activeElement||drag)el.value=fmt(values[i])
    get('[data-ix=wood-auto]').disabled=!wood
    // Anche quando l'anteprima è ferma su un errore, che è il caso in cui serve saperlo.
    if(common&&values.length)get('[data-wood]').textContent=commonNote
  }
  // Sul tassello che tocca un'altra lavorazione si dice quale e di quanto.
  function woodNotes(model){
    const own=model.joints.findIndex(j=>j.edge===q.edge&&j.face===q.face),lines=[...panel.querySelectorAll('[data-wood-line]')]
    for(const el of lines){el.removeAttribute('data-clash');el.querySelector('small').textContent=''}
    for(const o of model.dominoConflicts||[]){
      const h=o.a.joint===own?o.a:o.b?.joint===own?o.b:null,el=h&&lines[reversed?lines.length-1-h.index:h.index]
      if(!el)continue
      el.dataset.clash=''
      el.querySelector('small').textContent=o.kind==='mortise'?'Incontra un’altra mortasa su '+o.part+' · '+fmt(o.overlap)+' mm di troppo':o.kind==='route'?'Incontra la cava su '+o.part:'Raggiunge la costa a 45° su '+o.part
    }
  }
  function woodFault(values){
    const [low,high]=limits
    for(const [i,v] of values.entries()){
      if(!Number.isFinite(v)||v<low||v>high)return 'Tassello '+(i+1)+' · il centro deve stare fra '+fmt(low)+' e '+fmt(high)+' mm, altrimenti l’asola esce dal legno.'
      if(i&&round(v-values[i-1])<pegs.pitchMin)return 'Tasselli '+i+' e '+(i+1)+' · fra i centri servono almeno '+fmt(pegs.pitchMin)+' mm.'
    }
  }
  function select(i){
    selected=i
    for(const el of panel.querySelectorAll('[data-line]'))el.classList.toggle('current',+el.dataset.line===i)
    for(const el of layer.querySelectorAll('[data-handle]'))el.setAttribute('aria-pressed',String(+el.dataset.handle===i))
  }
  function mark(){
    if(!projection)return
    const [x,y,dx,dy]=projection
    const size=Math.hypot(dx,dy)||1
    const place=(el,t,off)=>{
      el.style.left=(x+dx*t-dy/size*off)+'px'
      el.style.top=(y+dy*t+dx/size*off)+'px'
    }
    const svg=layer.querySelector('svg')
    svg.lastElementChild.setAttribute('d','M'+x+' '+y+'l'+dx+' '+dy)
    place(layer.querySelector('[data-zero]'),0,-31)
    place(layer.querySelector('[data-end]'),1,-31)
    let leaders=''
    const used=[]
    for(const el of layer.querySelectorAll('[data-wood-handle]')){
      const at=woodNow[+el.dataset.woodHandle]??length/2
      used.push([at/length,0])
      place(el,limit(at)/length,0)
      el.setAttribute('aria-label','Tassello '+(+el.dataset.woodHandle+1)+' · '+fmt(at)+' mm')
    }
    for(const [i,el] of [...layer.querySelectorAll('[data-handle]')].entries()){
      const at=coords[i]??length/2,t=limit(at)/length
      let off=0
      while(used.some(([u,v])=>Math.hypot((u-t)*size,v-off)<32))off=off<=0?32-off:-off
      used.push([t,off])
      place(el,t,off)
      leaders+='M'+(x+dx*t)+' '+(y+dy*t)+'l'+(-dy/size*off)+' '+dx/size*off
      el.dataset.type=fittings[list[i].key][0]
      el.setAttribute('aria-label','Connettore '+(i+1)+' · '+fmt(at)+' mm')
    }
    svg.firstElementChild.setAttribute('d',leaders)
  }
  function drawPins(project){
    const [x,y]=project(point(0)),[X,Y]=project(point(length))
    projection=[x,y,X-x,Y-y]
    mark()
  }
  function display(model){
    model=solid(model)
    const ids=new Set([q.edge,q.face])
    if(list.some(o=>o.key==='msv'))ids.add(q.opposite.edge)
    // Se una mortasa del giunto ne incontra un'altra, si vede anche quella.
    const own=model.joints.findIndex(j=>j.edge===q.edge&&j.face===q.face),tint=new Map()
    const clashes=(model.dominoConflicts||[]).filter(o=>o.a.joint===own||o.b?.joint===own)
    for(const {a,b} of clashes)for(const h of [a,b])if(h){
      tint.set(h.id,h.joint===own?tints.clash:tints.obstacle)
      ids.add(model.joints[h.joint].edge).add(model.joints[h.joint].face)
    }
    const groups=model.connectors?.groups.filter(g=>g.members.every(id=>ids.has(id)))||[]
    const local={...model,parts:model.parts.filter(o=>ids.has(o.id)),devices:[],connectors:{...model.connectors,groups}}
    const dominoOnly=new Set(model.joints.flatMap((j,i)=>ids.has(j.edge)&&ids.has(j.face)?[i]:[]))
    view?.update(ctx.view,local,{preview:true,open:true,positioning:true,drawPins,dominoOnly,...(tint.size?{tint}:{})},ctx.articles)
    view?.select(ids)
  }
  // Prima e dopo in parole, accanto al conteggio: si legge prima di applicare.
  const saved0=jointCount(q),load=loadOf(ctx.model,q)
  function outcome(after,lost){
    const e=after?effect(saved0,after,{load,lost}):{notes:[]}
    get('[data-effect]').textContent='Prima: '+countText(saved0)+' · Dopo: '+(after?countText(after):'da correggere')
    get('[data-effect-notes]').innerHTML=join(e.notes,n=>'<p class="ix-note ix-warn">'+esc(n)+'</p>')
  }
  function status(msg){
    get('[data-warning]').textContent=msg
    if(msg){get('[data-wood]').textContent='Anteprima dell’ultima disposizione valida.';outcome()}
    get('[data-ix=apply-row]').disabled=!!msg
  }
  function preview(){
    ready=null
    const fields=[...panel.querySelectorAll('[data-line]')]
    let invalid=false
    coords=list.map((o,i)=>{
      const field=fields[i].querySelector('input'),s=field.value.trim().replace(',','.')
      o.key=fields[i].querySelector('select').value
      const bad=s!==''&&(!/^\d+(?:\.\d{1,3})?$/.test(s)||Number(s)>length)
      field.setAttribute('aria-invalid',String(bad))
      invalid||=bad
      o.at=bad||!s?null:Number(s)
      fields[i].querySelector('small').textContent=''
      return o.at??length/2
    })
    get('[data-pair]').textContent=list.some(o=>o.key==='msv')?'MSV condiviso con '+q.opposite.edge+' ↔ '+q.face+'.':
      !list.length?(q.glued?'Restano i tasselli in legno incollati.':'Nessun connettore. Restano i soli tasselli in legno.') :''
    try{
      if(invalid)throw Error('Inserisci una quota fra 0 e '+fmt(length)+' mm, con al massimo tre decimali.')
      if(mode.value==='custom'&&!/^(?=.*S)(?=.*D)[DS]{2,32}$/.test(seq))throw Error('Schema non valido. Usa D e S.')
      const series=t=>{
        const layout=layoutFor(t)
        return list.map(({key,at},i)=>({key,at,...(!i&&layout?{layout}:{})}))
      }
      const entries=series(q)
      const placed=wood&&movable()?wood:null
      if(placed){
        const fault=woodFault(placed)
        if(fault)throw Error(fault)
        if(list.length)entries[0].wood=placed.map(flip).sort((a,b)=>a-b)
      }
      // Un solo connettore accanto ai tasselli, salvato con il nome del tipo, resta scritto così.
      const same=typeof q.custom==='string'&&entries.length===1&&entries[0].key===q.custom&&Object.keys(entries[0]).length===2&&entries[0].at===null
      const choice=same?q.custom:list.length?entries:placed?{mode:'wood',wood:placed.map(flip).sort((a,b)=>a-b),...(q.glued?{glued:true}:{})}:q.custom?.mode==='wood'?'auto':q.glued?'glued':'domino'
      const selected=[q,...[...panel.querySelectorAll('[name=copyTo]:checked')].map(el=>targets[+el.value])]
      if(targets.length)get('[data-batch] span').textContent=selected.length>1?'(+'+(selected.length-1)+')':''
      const shared=list.some(o=>o.key==='msv')
      let file=ctx.file
      for(const t of selected){
        if(t.opposite&&selected.some(s=>s.ref===t.opposite.ref)&&(shared||t.kits.some(k=>k.key==='msv')))
          throw Error('Seleziona un solo lato per ogni giunto MSV condiviso.')
        // Chi sostituisce cede i propri tasselli: la serie si ricalcola giunto per giunto.
        try{file=chooseFastener(file,t,t!==q&&list.length&&way==='swap'&&!seq?series(t):choice)}
        catch(e){throw Error(t.edge+' ↔ '+t.face+' · '+e.message)}
      }
      const trial=api.preview(file),next=trial.model
      const code=t=>t?t.edge+' ↔ '+t.face+' · ':''
      const refused=placed&&next.markIssues?.find(o=>selected.some(t=>t.ref===o.ref))
      if(refused)throw Error(code(selected.find(t=>t.ref===refused.ref))+refused.reason)
      // Con la tracciatura già sospesa altrove, uno spostamento riuscito si può salvare.
      const held=!!next.issues?.length&&!!ctx.model.issues?.length
      const bad=!held&&next.connectors.missing.find(t=>selected.some(s=>t.ref===s.ref||t.ref&&t.ref===s.opposite?.ref&&t.key==='msv')||
        !ctx.model.connectors.missing.some(old=>old.ref===t.ref&&old.key===t.key&&old.n>=t.n))
      if(bad){
        const proof=evidenceText(bad.diagnosis)
        throw Error(code(selected.find(s=>s.ref===bad.ref))+(bad.detail||bad.reason)+(proof?' '+proof+'.':''))
      }
      const shown=solid(next),actual=jointChoices(file,shown).find(o=>o.ref===q.ref)
      woodNow=woodQuotas(shown,actual)
      woodLines(woodNow)
      woodNotes(shown)
      const left=conflictItems(trial),solved=before.some(o=>o.ref===q.ref)&&!left.some(o=>o.ref===q.ref)
      get('[data-wood]').textContent=(!woodNow.length?'Nessun tassello su questo lato.':common?commonNote:!movable()?(seq?'La sequenza scelta decide le quote dei tasselli.':
        wood?'Con «Sostituisci» le quote a mano dei tasselli non valgono: restano quelli della regola del progetto.':'Restano i tasselli non sostituiti, alle quote della regola del progetto.'):
        placed?'Quote scelte a mano.':'Quote della regola del progetto. Scrivi una quota o trascina un tassello per spostarlo.')+
        (solved?' Conflitto risolto'+(left.length?' · nel progetto ne restano '+left.length:'')+'.':'')
      if(shared&&actual.opposite)get('[data-pair]').textContent+=' Tasselli in legno sul lato opposto · '+(actual.opposite.domino?.count||0)+'.'
      outcome(jointCount(actual),!!woodOf(q.custom)&&!placed)
      if(targets.length){
        const others=selected.slice(1),now=jointChoices(file,shown)
        get('[data-batch-effect]').textContent=others.length?(others.length===1?'Nell’altro giunto':'Negli altri '+others.length+' giunti')+' · '+countText(sumCounts(others.map(jointCount)),true)+
          ' → '+countText(sumCounts(others.map(t=>jointCount(now.find(o=>o.ref===t.ref)||t))),true):''
      }
      const free=actual.positions.slice()
      for(const [i,o] of list.entries()){
        const index=free.findIndex(v=>o.key===v.key&&(o.at===null?!list.some(u=>u.at===v.at):v.at===o.at))
        if(index<0){if(held)continue;throw Error('Quota non disponibile. Controlla la posizione dei connettori.')}
        const v=free.splice(index,1)[0]
        coords[i]=v.at
        fields[i].querySelector('small').textContent=v.id+' · '+(o.at===null?'Auto ':'')+fmt(v.at)+' mm'
      }
      display(next)
      ready=file
      get('[data-wood-lines]').removeAttribute('data-invalid')
      status('')
    }catch(e){status(e.message);if(wood)get('[data-wood-lines]').dataset.invalid=''}
    mark()
  }
  function frame(){view?.frameJoint(q.start,run,q.direction,length)}
  function move(e){
    if(!drag||drag.id!==e.pointerId)return
    const {i,x,y,at,dx,dy}=drag
    let n=limit(Math.round((at+length*((e.clientX-x)*dx+(e.clientY-y)*dy)/(dx*dx+dy*dy))*10)/10)
    if(!drag.moved&&Math.hypot(e.clientX-x,e.clientY-y)<2)return
    drag.moved=true
    if(drag.wood){
      // Il trascinamento si ferma ai margini del legno e al passo minimo.
      n=round(Math.max(limits[0],i?woodNow[i-1]+pegs.pitchMin:0,Math.min(limits[1],i<woodNow.length-1?woodNow[i+1]-pegs.pitchMin:length,n)))
      woodNow[i]=n
      wood=[...woodNow]
      woodLines(woodNow)
      get('[data-wood-line="'+i+'"] small').textContent=fmt(n)+' mm'
      return mark()
    }
    coords[i]=n
    const line=get('[data-line="'+i+'"]')
    line.querySelector('input').value=fmt(n)
    line.querySelector('small').textContent=fmt(n)+' mm'
    mark()
  }
  layer.onpointerdown=e=>{
    const el=e.target.closest('[data-handle],[data-wood-handle]')
    if(!el||drag||e.button!==0)return
    e.preventDefault()
    const peg=el.dataset.woodHandle!==undefined,i=+(peg?el.dataset.woodHandle:el.dataset.handle)
    if(!peg)select(i)
    const [,,dx,dy]=projection
    if(Math.hypot(dx,dy)<32){frame();return}
    drag={i,id:e.pointerId,x:e.clientX,y:e.clientY,at:peg?woodNow[i]:coords[i],dx,dy,wood:peg}
    el.setPointerCapture(e.pointerId)
  }
  layer.onpointermove=move
  layer.onpointerup=layer.onpointercancel=layer.onlostpointercapture=e=>{
    if(drag?.id!==e.pointerId)return
    const changed=drag.moved
    drag=null
    if(changed)preview()
  }
  panel.oninput=e=>{
    if(e.target.name==='sequence')return arrange()
    if(e.target.name==='fixMM'){select(+e.target.closest('[data-line]').dataset.line);preview()}
    if(e.target.name==='woodMM'){
      wood=[...panel.querySelectorAll('[name=woodMM]')].map(el=>{
        const s=el.value.trim().replace(',','.')
        return /^\d+(?:\.\d{1,3})?$/.test(s)?Number(s):NaN
      })
      preview()
    }
  }
  function close(file){
    closed=true
    const held=panel.contains(document.activeElement)
    layer.onpointerdown=layer.onpointermove=layer.onpointerup=layer.onpointercancel=layer.onlostpointercapture=null
    panel.oninput=null
    panel.hidden=true
    panel.replaceChildren()
    hint.textContent=previous
    form.classList.remove('spacing-mode')
    finish(file)
    // Il pannello si svuota con il fuoco dentro: la finestra resta aperta e il
    // fuoco passa a un suo comando stabile, la conferma o la scelta del giunto.
    if(held&&form.isConnected&&!form.contains(document.activeElement))
      (form.querySelector('[data-ix=done]:not(:disabled)')||form.querySelector('[name=position]'))?.focus({preventScroll:true})
  }
  function handle(cmd,el){
    const line=el?.closest('[data-line]')
    if(line)select(+line.dataset.line)
    if(cmd==='cancel-row')return close()
    if(cmd==='apply-row'&&ready)return close(ready)
    if(cmd==='frame')return frame()
    if(cmd==='wood-auto'){wood=null;return preview()}
    if(cmd==='proposal')return close(offers[+el.dataset.proposal].file)
    if(cmd==='save-layout'){
      if(!validPattern(seq))throw Error('Scegli una sequenza o creane una personalizzata.')
      const p=savePattern(get('[name=patternName]').value,seq)
      saved=catalog()
      mode.querySelector('optgroup').innerHTML=savedOptions()
      get('[data-store-pattern] p').textContent='Salvato · '+p.name+'. Disponibile anche per gli altri mobili.'
      return
    }
    if(cmd==='change'&&el.name==='patternName')return
    if(cmd==='change'&&el.name==='layout'){
      if(mode.value.startsWith('saved-')){
        sequence.value=saved[+mode.value.slice(6)].layout
        mode.value='custom'
      }
      return arrange()
    }
    if(cmd==='change'&&el.name==='sequence')return
    if(cmd==='change'&&el.name==='woodMM')return
    // La scelta a due voci cambia solo la prova: si scrive con Applica.
    if(cmd==='change'&&el.name==='fixWay'){
      way=el.value
      kept=false
      if(way==='add'){seq='';mode.value=''}
      else near=false
      return render()
    }
    if(cmd==='change'&&el.name==='fixNear'){near=el.checked;return preview()}
    if(cmd==='change'||cmd==='save')return preview()
    if(cmd==='add-fix'||cmd==='remove-fix'){
      kept=false
      if(cmd==='remove-fix'&&list.length===1)seq=''
      else if(seq){
        let i=0
        seq=cmd==='add-fix'?seq+'S':[...seq].filter(k=>k!=='S'||i++!==selected).join('')
        sequence.value=seq
      }
      mode.value=standard()?seq:'custom'
    }
    if(cmd==='focus-fix')return frame()
    if(cmd==='add-fix'&&list.length<maxFixings){
      const key=defaultKey()
      selected=list.length
      list.push({key,at:null})
      render()
      get('[data-line="'+selected+'"]').scrollIntoView({block:'nearest'})
    }
    if(cmd==='remove-fix'){list.splice(selected,1);render()}
    if(cmd==='spread-fix'){for(const o of list)o.at=null;render()}
  }
  render()
  if(!ready){display(ctx.model);woodNow=woodQuotas(base,q);woodLines(woodNow);woodNotes(base);mark()}
  frame()
  // Le proposte si provano sul progetto intero: arrivano dopo il primo disegno.
  const item=before.find(o=>o.kind==='kit'&&o.ref===q.ref)
  if(item)setTimeout(()=>{
    if(closed)return
    offers=proposals(ctx,api.preview,item)
    get('[data-proposals]').innerHTML=offers.length?'<h4>Proposte</h4>'+join(offers,(o,i)=>
      '<button type="button" class="outline joint-choice" data-ix="proposal" data-proposal="'+i+'"><span>'+esc(o.label)+
      '<small>'+esc(o.before+' → '+o.after+(o.after===1?' avviso':' avvisi')+(o.note?' · '+o.note:''))+'</small></span></button>'):''
  },30)
  return {handle}
}
