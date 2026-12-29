import {matchEntries,focusControl} from './trova.js'
import {icon} from './icons.js'
import {esc} from './shop-dati.js'
import {boreTitle} from './controllo-ferramenta.js'
import {formCup,cupRow,compareCup} from './confronto-tazza.js'

const tidy=s=>s?.trim().replace(/\s+/g,' ')||''
const title=el=>tidy(el?.textContent)
const rowLabel=el=>{
  const label=el.labels?.[0]?.cloneNode(true)
  label?.querySelectorAll('input,button,select,textarea,small,svg,style').forEach(n=>n.remove())
  return tidy(el.getAttribute('aria-label'))||title(label)||tidy(el.title)
}
const detailName=target=>title(target.closest('details')?.querySelector('summary'))
const selectable='input:not([type=hidden],[type=file],[type=password],[type=submit],[type=button]),select,textarea'
const allowed='[data-fit-pane=specs],[data-fit-pane=product],[data-spec-group],#hw-edit,#hw-wall'
function available(el){
  if(el.matches(':disabled,[readonly]')||el.closest('[inert]'))return false
  // I gruppi e le pagine raggiungibili hanno un comando di attivazione.
  // Non si fanno apparire per forza campi esclusi dalla configurazione.
  for(let n=el;n&&!n.matches('dialog,article');n=n.parentElement)if(n.hidden&&!n.matches(allowed))return false
  return true
}
function discover(root,shop,thickness,sheet){
  const list=[],main=root.querySelector('#hardware,#fittingEditor')
  const hinge=main?.elements.namedItem('h.rim')
  const cup=shop?sheet:hinge&&available(hinge)?formCup(main,+(main.dataset.thickness||thickness)):null
  if(cup&&shop)for(const key of ['h.rim','h.cupDepth','h.cup','frontT'])list.push(cupRow(key,cup))
  for(const field of root.querySelectorAll(selectable)){
    if(!available(field))continue
    const name=field.name
    const cut=cup&&!shop&&field.form===main&&cupRow(name,cup)
    const label=rowLabel(field)
    if(cut){
      list.push({...cut,target:field,extra:cut.extra+' '+label})
      continue
    }
    const labelText=Object.hasOwn(boreTitle,name)?boreTitle[name]:label
    if(!labelText)continue
    const section=detailName(field)||title(field.closest('fieldset')?.querySelector('legend'))||
      title(field.closest('[data-spec-group]')?.querySelector('h3'))||'Campo della scheda'
    const unit=title(field.closest('label')?.querySelector('small'))
    const text=field.matches('select')?title(field.selectedOptions[0]):field.matches('[type=checkbox],[type=radio]')?(field.checked?'Sì':'No'):
      field.matches('textarea')?'':field.value+(unit?' '+unit:'')
    list.push({target:field,title:labelText,hint:section,value:text.slice(0,100),extra:label+' '+name,quick:true})
  }
  for(const dt of root.querySelectorAll('dt')){
    if(dt.closest('[hidden]')||!dt.nextElementSibling||dt.nextElementSibling.querySelector('dl'))continue
    const value=title(dt.nextElementSibling)
    list.push({target:dt,title:title(dt),hint:detailName(dt)||'Scheda tecnica',value:value.slice(0,120),extra:value,quick:true})
  }
  for(const section of root.querySelectorAll('summary')){
    if(!available(section))continue
    const label=title(section).slice(0,130)
    if(label)list.push({target:section,title:label,hint:'Apri sezione',quick:true})
  }
  return {cup,list}
}
function switchPage(field){
  const form=field.closest('form')
  if(!form)return field
  const pane=field.closest('[data-fit-pane]'),group=field.closest('[data-spec-group]')?.dataset.specGroup
  const name=field.name
  if(pane){
    if(pane.hidden)form.querySelector('[data-fit-tab="'+pane.dataset.fitPane+'"]')?.click()
    if(pane.hidden)return null
    if(group)form.querySelector('[data-fit-group="'+group+'"]')?.click()
  }
  const hw=field.closest('#hw-edit,#hw-wall')
  if(hw?.hidden)form.querySelector('[data-hw="'+hw.id.slice(3)+'"]')?.click()
  return field.isConnected?field:name?form.elements.namedItem(name):null
}
function reveal(row,value){
  const el=switchPage(row.target)
  if(!el||!el.isConnected||el.closest('[hidden]')||el.disabled)return
  if(el.matches('dt'))el.tabIndex=-1
  if(el.matches('summary'))el.parentElement.open=true
  if(value!==undefined&&el.value!==value){
    el.value=value
    el.dispatchEvent(new Event('input',{bubbles:true}))
  }
  focusControl(el)
  el.scrollIntoView({block:'center',inline:'nearest'})
  const hit=el.matches('dt')?el.parentElement:el
  hit.classList.add('tech-hit')
  setTimeout(()=>hit.classList.remove('tech-hit'),2300)
}

function search(root,start,options){
  if(document.getElementById('techFinder'))return
  const {shop=false,thickness,sheet}=options
  const {cup,list}=discover(root,shop,thickness,sheet)
  const origin=document.activeElement,dlg=document.createElement('dialog')
  const context=title(root.querySelector(shop?'.sh-info h2':'.modalhead h2'))
  dlg.id='techFinder'
  dlg.setAttribute('data-direct-edit','')
  dlg.setAttribute('aria-label','Cerca in '+context)
  dlg.innerHTML='<div class="tc-title"><strong>'+esc(context)+'</strong><button type="button" aria-label="Chiudi ricerca" title="Chiudi ricerca · Esc">'+icon('close',18)+'</button></div>'+
    '<div class="tc-search"><label>'+icon('search',21)+'<input type="search" role="combobox" id="techText" aria-expanded="true" aria-controls="techList" aria-autocomplete="list" aria-label="Cerca nella scheda" placeholder="'+
    (cup?'Distanza dal bordo, diametro…':'Cerca una misura o un parametro…')+'" spellcheck="false" autocomplete="off"></label>'+
    '<small role="status"></small><div id="techList" role="listbox" aria-label="Parametri e sezioni"></div></div>'+
    '<div class="tc-panel" hidden></div>'
  document.body.append(dlg)
  const input=dlg.querySelector('input'),panel=dlg.querySelector('.tc-panel'),find=dlg.querySelector('.tc-search')
  const status=dlg.querySelector('small'),results=dlg.querySelector('#techList')
  let rows=[],focus=0
  function finish(row,value){
    if(!dlg.open)return
    dlg.close()
    dlg.remove()
    if(row)return reveal(row,value)
    const el=origin?.isConnected&&origin!==document.body?origin:start
    el.focus({preventScroll:true})
  }
  function mark(index){
    const old=results.children[focus]
    if(old)old.setAttribute('aria-selected','false')
    focus=index
    const active=results.children[index]
    if(!active)return input.removeAttribute('aria-activedescendant')
    active.setAttribute('aria-selected','true')
    input.setAttribute('aria-activedescendant',active.id)
    active.scrollIntoView({block:'nearest',inline:'nearest'})
  }
  function show(){
    panel.hidden=true
    find.hidden=false
    input.focus({preventScroll:true})
    input.select()
    mark(focus)
  }
  function choose(i){
    const row=rows[i]
    if(!row)return
    if(!row.key)return finish(row)
    mark(i)
    find.hidden=true
    panel.hidden=false
    compareCup(panel,row,cup,{back:show,finish:()=>finish(),write:value=>finish(row,value)})
  }
  function refresh(){
    rows=matchEntries(list,input.value)
    status.textContent=rows.length?(rows.length===1?'1 risultato':rows.length+' risultati')+' · '+(shop?'Articolo selezionato':'Scheda aperta'):
      'Nessun risultato. Prova il nome del pezzo o della misura.'
    results.innerHTML=rows.map(({title,hint,value,key},i)=>
      '<div role="option" aria-selected="false" id="tech-'+i+'" data-result="'+i+'">'+icon(key?'technical':'search',18)+
      '<span><b>'+esc(title)+'</b><small>'+esc(hint)+'</small></span><span class="tc-result">'+esc(value||'')+'</span></div>').join('')
    results.scrollTop=0
    mark(0)
  }
  dlg.querySelector('.tc-title button').onclick=()=>finish()
  dlg.oncancel=e=>{e.preventDefault();finish()}
  dlg.onkeydown=e=>{
    e.stopPropagation()
    if(e.isComposing)return
    if(e.key==='Escape'){e.preventDefault();finish();return}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();show();return}
    if(e.target!==input||!rows.length)return
    if(e.key==='Enter'){e.preventDefault();if(!e.repeat)choose(focus)}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault()
      mark((focus+(e.key==='ArrowDown'?1:-1)+rows.length)%rows.length)
    }
  }
  results.onclick=e=>{
    const row=e.target.closest('[data-result]')
    if(row)choose(+row.dataset.result)
  }
  input.oninput=refresh
  dlg.showModal()
  refresh()
  show()
}

// Il dialogo di base e la sua bozza restano montati: filtri, dettagli,
// camera, posizione di scorrimento e selezione appartengono alla scheda.
export function technicalSearch(root,options={}){
  const {shop}=options,head=root.querySelector(shop?'.sh-code':'.modalhead h2')
  if(!head||root.querySelector('#finder,.tech-start'))return
  if(!shop&&!root.querySelector('form label,form [aria-label],.sh-specs,#ixFasteners,#ixOpener'))return
  const start=document.createElement('button')
  start.type='button'
  start.className='tech-start'
  start.setAttribute('data-direct-edit','')
  start.setAttribute('aria-label','Cerca nella scheda')
  start.setAttribute('aria-keyshortcuts','Meta+k Control+k')
  start.title='Cerca nella scheda · ⌘ K / Ctrl K'
  start.innerHTML=icon('search',17)+'<span>'+(shop?'Cerca nella scheda':'Cerca')+'</span>'
  start.onclick=()=>search(root,start,options)
  if(shop)head.prepend(start)
  else head.after(start)
}
export function localSearch(e){
  if(!(e.ctrlKey||e.metaKey)||e.altKey||e.key.toLowerCase()!=='k')return false
  const dialog=document.querySelector('#dialog[open]')||document.querySelector('dialog[open]')
  const start=dialog?dialog.querySelector('.tech-start'):document.querySelector('#shDetail .tech-start')
  if(!start?.getClientRects().length)return false
  e.preventDefault()
  if(!e.repeat)start.click()
  return true
}
