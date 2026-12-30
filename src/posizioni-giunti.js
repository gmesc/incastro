import {catalog,sequences,savePattern,validPattern} from './catalogo-schemi.js'
import {patternLabel} from './catalogo-schemi-ui.js'
import {round,fmt} from './misure.js'
import {references} from './giunti-pannelli.js'
import {asRow,fixingTypes,maxFixings,chooseFastener,jointChoices} from './giunti-locali.js'
import {button,join,row} from './strumenti-ui.js'
import {esc} from './shop-dati.js'

// Le quote seguono l'asse del contatto nel riferimento del modulo.
// Il trascinamento usa la proiezione della stessa retta in camera ortografica.
export function positionEditor(form,api,ctx,q,view,fittings,finish){
  const panel=form.querySelector('[data-spacing]'),layer=form.querySelector('.joint-pins')
  const {run,length}=q.c,origin=references[run]
  const types=fixingTypes.filter(k=>k!=='msv'||q.opposite)
  const targets=jointChoices(ctx.file,ctx.model).filter(o=>o.ref!==q.ref)
  const stored=asRow(q.custom||q.inherited)
  let list=stored.length?structuredClone(stored):q.positions.filter(o=>types.includes(o.key)).map(({key})=>({key,at:null}))
  const presets=sequences
  let saved=[]
  try{saved=catalog()}catch{}
  const savedOptions=()=>join(saved,(s,i)=>'<option value="saved-'+i+'">'+esc(patternLabel(s))+'</option>')
  let layout=stored[0]?.layout||''
  const standard=()=>!layout||['near','replace'].includes(layout)||presets.includes(layout)
  const defaultKey=()=>list[selected]?.key||types.find(k=>!panel.parentElement.querySelector('[data-kind="'+k+'"]')?.disabled)||'cam34'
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
  hint.textContent='Trascina i numeri lungo la linea. Trascina lo sfondo per ruotare.'
  form.classList.add('spacing-mode')
  panel.hidden=false
  panel.innerHTML='<h3>'+esc(q.edge+' ↔ '+q.face)+'</h3><p>Tratto di contatto · '+fmt(length)+' mm · quote '+origin+'</p>'+
    row(button('frame','Inquadra giunto'))+
    '<label>Disposizione<select name="layout"><option value="">Automatico · mantieni i DOMINO</option><option value="near">Aggiungi accanto ai DOMINO</option>'+
    '<option value="replace">Sostituisci i DOMINO più vicini</option>'+
    join(presets,s=>'<option value="'+s+'">'+[...s].map(k=>k==='S'?'Serraggio':'DOMINO').join(' / ')+'</option>')+
    '<optgroup label="I miei schemi">'+savedOptions()+'</optgroup><option value="custom">Schema personalizzato…</option></select></label>'+
    '<label data-custom-row>Sequenza · D = DOMINO, S = serraggio<input name="sequence" maxlength="63" placeholder="D / S / D / S / D"></label>'+
    '<details data-store-pattern><summary>Salva schema con nome</summary><label>Nome<input name="patternName" maxlength="48" placeholder="Es. Ripiani lunghi"></label>'+
    row(button('save-layout','Salva schema'))+'<p role="status">Salva la sequenza D/S senza quote fisse. La ritrovi anche in Schema generale del mobile.</p></details>'+
    '<p data-wood></p>'+
    '<div class="spacing-head"><b data-count></b>'+button('add-fix','+ Aggiungi','primary')+'</div>'+
    '<div data-lines></div>'+row(button('spread-fix','Quote automatiche'))+
    '<p data-pair></p>'+
    (targets.length?'<details data-batch><summary>Applica anche ad altri giunti <span></span></summary>'+
    '<p>Stessi tipi e quote manuali. Le quote automatiche si adattano a ogni giunto. Le scelte precedenti verranno sostituite.</p><div>'+
    join(targets,(t,i)=>'<label><input type="checkbox" name="copyTo" value="'+i+'">'+esc(t.edge+' ↔ '+t.face+' · '+fmt(t.c.length)+' mm'+(t.custom?' · personalizzato':''))+'</label>')+'</div></details>':'')+
    '<p data-warning role="alert"></p>'+
    row(button('cancel-row','Annulla')+button('apply-row','Applica','primary'))+
    '<p>La quota indica il centro del foro. Lascia il campo vuoto per il calcolo automatico. Le modifiche vengono salvate con Applica.</p>'
  const mode=get('[name=layout]'),sequence=get('[name=sequence]')
  mode.value=standard()?layout:'custom'
  sequence.value=mode.value==='custom'?layout:'DSD'
  function arrange(){
    layout=mode.value==='custom'?sequence.value.toUpperCase().replace(/[\s/]+/g,''):mode.value
    get('[data-custom-row]').hidden=mode.value!=='custom'
    if(mode.value==='custom'&&!/^(?=.*S)(?=.*D)[DS]{2,32}$/.test(layout)){
      ready=null
      status('Inserisci da 2 a 32 elementi con almeno un D e una S.')
      return
    }
    const key=defaultKey()
    const n=layout&&!['near','replace'].includes(layout)?layout.split('S').length-1:Math.max(1,list.length)
    list=Array.from({length:n},(_,i)=>({key:list[i]?.key||key,at:null}))
    render()
  }
  function render(){
    get('[data-custom-row]').hidden=mode.value!=='custom'
    if(mode.value!=='custom')mode.value=layout
    get('[data-count]').textContent=list.length+(list.length===1?' fissaggio':' fissaggi')
    get('[data-ix=add-fix]').disabled=list.length>=maxFixings||layout.length>=32
    get('[data-ix=spread-fix]').disabled=!list.length
    get('[data-lines]').innerHTML=join(list,(o,i)=>'<div data-line="'+i+'">'+
      button('focus-fix',String(i+1),'outline','aria-label="Seleziona fissaggio '+(i+1)+'"')+
      '<select name="fixKind" aria-label="Tipo fissaggio '+(i+1)+'">'+join(types,k=>'<option value="'+k+'" '+(o.key===k?'selected':'')+'>'+fittings[k][1]+'</option>')+'</select>'+
      button('remove-fix','×','outline','aria-label="Rimuovi fissaggio '+(i+1)+'"')+
      '<label>Quota (mm)<input type="text" inputmode="decimal" autocomplete="off" name="fixMM" aria-label="Quota fissaggio '+(i+1)+' in mm" placeholder="Auto" value="'+(o.at===null?'':fmt(o.at))+'"></label><small></small></div>')
    layer.innerHTML='<svg aria-hidden="true"><path/><path/></svg><span data-zero>0</span><span data-end>'+fmt(length)+' mm</span>'+
      join(list,(o,i)=>'<button type="button" class="joint-pin" data-handle="'+i+'" title="Trascina il fissaggio '+(i+1)+'">'+(i+1)+'</button>')
    select(Math.min(selected,list.length-1))
    preview()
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
    for(const [i,el] of [...layer.querySelectorAll('[data-handle]')].entries()){
      const at=coords[i]??length/2,t=limit(at)/length
      let off=0
      while(used.some(([u,v])=>Math.hypot((u-t)*size,v-off)<32))off=off<=0?32-off:-off
      used.push([t,off])
      place(el,t,off)
      leaders+='M'+(x+dx*t)+' '+(y+dy*t)+'l'+(-dy/size*off)+' '+dx/size*off
      el.dataset.type=fittings[list[i].key][0]
      el.setAttribute('aria-label','Fissaggio '+(i+1)+' · '+fmt(at)+' mm')
    }
    svg.firstElementChild.setAttribute('d',leaders)
  }
  function drawPins(project){
    const [x,y]=project(point(0)),[X,Y]=project(point(length))
    projection=[x,y,X-x,Y-y]
    mark()
  }
  function display(model){
    const ids=new Set([q.edge,q.face])
    if(list.some(o=>o.key==='msv'))ids.add(q.opposite.edge)
    const groups=model.connectors?.groups.filter(g=>g.members.every(id=>ids.has(id)))||[]
    const local={...model,parts:model.parts.filter(o=>ids.has(o.id)),devices:[],connectors:{...model.connectors,groups}}
    const dominoOnly=new Set(model.joints.flatMap((j,i)=>ids.has(j.edge)&&ids.has(j.face)?[i]:[]))
    view?.update(ctx.view,local,{preview:true,open:true,positioning:true,drawPins,dominoOnly},ctx.articles)
    view?.select(ids)
  }
  function status(msg){
    get('[data-warning]').textContent=msg
    if(msg)get('[data-wood]').textContent='Anteprima dell’ultima disposizione valida.'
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
      !list.length?(q.glued?'Restano i DOMINO incollati.':'Nessun fissaggio. Rimangono solo i DOMINO in legno.') :''
    try{
      if(invalid)throw Error('Inserisci una quota fra 0 e '+fmt(length)+' mm, con al massimo tre decimali.')
      if(mode.value==='custom'&&!/^(?=.*S)(?=.*D)[DS]{2,32}$/.test(layout))throw Error('Schema non valido. Usa D e S.')
      const entries=list.map(({key,at},i)=>({key,at,...(!i&&layout?{layout}:{})}))
      const selected=[q,...[...panel.querySelectorAll('[name=copyTo]:checked')].map(el=>targets[+el.value])]
      if(targets.length)get('[data-batch] span').textContent=selected.length>1?'(+'+(selected.length-1)+')':''
      const shared=list.some(o=>o.key==='msv')
      let file=ctx.file
      for(const t of selected){
        if(t.opposite&&selected.some(s=>s.ref===t.opposite.ref)&&(shared||t.kits.some(k=>k.key==='msv')))
          throw Error('Seleziona un solo lato per ogni giunto MSV condiviso.')
        try{file=chooseFastener(file,t,list.length?entries:q.glued?'glued':'domino')}
        catch(e){throw Error(t.edge+' ↔ '+t.face+' · '+e.message)}
      }
      const next=api.preview(file).model
      const bad=next.connectors.missing.find(t=>selected.some(s=>t.ref===s.ref||t.ref&&t.ref===s.opposite?.ref&&t.key==='msv')||
        !ctx.model.connectors.missing.some(old=>old.ref===t.ref&&old.key===t.key&&old.n>=t.n))
      if(bad){
        const t=selected.find(s=>s.ref===bad.ref)
        throw Error((t?t.edge+' ↔ '+t.face+' · ':'')+(bad.detail||bad.reason))
      }
      const actual=jointChoices(file,next).find(o=>o.ref===q.ref)
      const wood=next.tenons.filter(t=>t.joint===actual.domino?.joint).map(t=>fmt(round((t.point[run]-actual.start[run])*actual.direction)))
      get('[data-wood]').textContent=wood.length?'DOMINO a '+wood.join(' · ')+' mm':'Nessun DOMINO su questo lato.'
      if(shared&&actual.opposite)get('[data-pair]').textContent+=' DOMINO sul lato opposto · '+(actual.opposite.domino?.count||0)+'.'
      const free=actual.positions.slice()
      for(const [i,o] of list.entries()){
        const index=free.findIndex(v=>o.key===v.key&&(o.at===null?!list.some(u=>u.at===v.at):v.at===o.at))
        if(index<0)throw Error('Quota non disponibile. Controlla la posizione dei fissaggi.')
        const v=free.splice(index,1)[0]
        coords[i]=v.at
        fields[i].querySelector('small').textContent=v.id+' · '+(o.at===null?'Auto ':'')+fmt(v.at)+' mm'
      }
      display(next)
      ready=file
      status('')
    }catch(e){status(e.message)}
    mark()
  }
  function frame(){view?.frameJoint(q.start,run,q.direction,length)}
  function move(e){
    if(!drag||drag.id!==e.pointerId)return
    const {i,x,y,at,dx,dy}=drag
    const n=limit(Math.round((at+length*((e.clientX-x)*dx+(e.clientY-y)*dy)/(dx*dx+dy*dy))*10)/10)
    if(!drag.moved&&Math.hypot(e.clientX-x,e.clientY-y)<2)return
    drag.moved=true
    coords[i]=n
    const line=get('[data-line="'+i+'"]')
    line.querySelector('input').value=fmt(n)
    line.querySelector('small').textContent=fmt(n)+' mm'
    mark()
  }
  layer.onpointerdown=e=>{
    const el=e.target.closest('[data-handle]')
    if(!el||drag||e.button!==0)return
    e.preventDefault()
    const i=+el.dataset.handle
    select(i)
    const [,,dx,dy]=projection
    if(Math.hypot(dx,dy)<32){frame();return}
    drag={i,id:e.pointerId,x:e.clientX,y:e.clientY,at:coords[i],dx,dy}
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
  }
  function close(file){
    layer.onpointerdown=layer.onpointermove=layer.onpointerup=layer.onpointercancel=layer.onlostpointercapture=null
    panel.oninput=null
    panel.hidden=true
    panel.replaceChildren()
    hint.textContent=previous
    form.classList.remove('spacing-mode')
    finish(file)
  }
  function handle(cmd,el){
    const line=el?.closest('[data-line]')
    if(line)select(+line.dataset.line)
    if(cmd==='cancel-row')return close()
    if(cmd==='apply-row'&&ready)return close(ready)
    if(cmd==='frame')return frame()
    if(cmd==='save-layout'){
      if(!validPattern(layout))throw Error('Scegli una sequenza D/S o crea uno schema personalizzato.')
      const p=savePattern(get('[name=patternName]').value,layout)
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
    if(cmd==='change'||cmd==='save')return preview()
    if(cmd==='add-fix'||cmd==='remove-fix'){
      if(cmd==='remove-fix'&&list.length===1)layout=''
      else if(layout&&!['near','replace'].includes(layout)){
        let i=0
        layout=cmd==='add-fix'?layout+'S':[...layout].filter(k=>k!=='S'||i++!==selected).join('')
        sequence.value=layout
      }
      mode.value=standard()?layout:'custom'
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
  if(!ready)display(ctx.model)
  frame()
  return {handle}
}
