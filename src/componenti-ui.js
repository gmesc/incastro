import {modelCard} from './scheda-modello.js'
import {components,componentBoxes,interiors,selection} from './componenti.js'
import {removalDraft} from './rimozione.js'
import {editContext} from './quote-modello.js'
import {impactFeedback} from './impatto.js'
import {outline} from './guida-quote.js'
import {icon} from './icons.js'
import {esc} from './shop-dati.js'

const button=(key,title,symbol,cls='')=>'<button type="button" class="'+cls+'" data-cm="'+key+'">'+(symbol?icon(symbol,16):'')+esc(title)+'</button>'
const heading=(label,more='')=>'<header>'+more+'<strong>'+esc(label)+'</strong><button type="button" data-cm="close" aria-label="Chiudi componenti" title="Chiudi · Esc">'+icon('close',17)+'</button></header>'
const itemLabel=o=>o.title+(o.kind==='shelf'||o.code===o.title?'':o.code?' · '+o.code:'')
const front=o=>['box','stack','doors','casters'].includes(o.kind)||o.work&&/^(A|CF)/.test(o.code)
const scene=c=>c.source.view?c.source:{view:c.unit.q,model:c.unit.model}
const writable=e=>e.closest?.('input,textarea,select,[contenteditable=true]')
const fold=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'')
const cancelKeys=e=>e.key==='Escape'||(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'

// La lista apre solo un’anteprima. La conferma è l’unico punto in cui
// si modifica il progetto, anche per una serie con staffe e lavorazioni.
export function componentEditor(host,viewer,api){
  const pane=modelCard(host,viewer,'Componenti del modello')
  const {layer,card,guide,isOpen}=pane
  let context,list,current,draft,boxes=[],origin,search='',feedback,scroll=0,scope='',catalog,inside=false
  const get=sel=>card.querySelector(sel)
  const focus=sel=>get(sel)?.focus({preventScroll:true})
  function hide(){
    if(!isOpen())return
    feedback?.clear();feedback=null
    pane.hide()
    context=catalog=list=current=draft=null;boxes=[]
  }
  function close(){
    hide()
    api.resume?.()
    if(origin?.isConnected&&origin.offsetWidth)origin.focus({preventScroll:true})
    else if(host.isConnected){host.tabIndex=-1;host.focus({preventScroll:true})}
  }
  function draw(frame){
    if(!current)return
    const ghost=layer.dataset.phase==='after'
    guide.innerHTML=boxes.map(o=>outline(frame,o,2,1,!ghost)).join('')
  }
  function show(before){
    if(!current)return
    const select=before?new Set(draft?.affected||current.world):new Set()
    const old=scene(context),now=before?old:draft.result||{view:draft.unit.q,model:draft.unit.model}
    layer.dataset.phase=before?draft?'before':'pick':'after'
    boxes=componentBoxes(old.model,new Set(draft?.affected||current.world))
    viewer.preview({view:now.view,model:now.model,selected:select,reveal:!front(current)})
    for(const el of card.querySelectorAll('[data-cm=before],[data-cm=after]'))
      el.setAttribute('aria-pressed',String((el.dataset.cm==='before')===before))
    const text=get('[data-cm-state]')
    if(text)text.textContent=before?'Prima · evidenziato in rosso':'Dopo · tratteggio sulla posizione iniziale'
    viewer.measure(draw)
  }
  function filter(){
    const words=fold(search).split(/\s+/).filter(Boolean)
    const source=scope===''?catalog:catalog.filter(a=>a.u.index===+scope)
    const rows=source.flatMap(({u,items})=>items.filter(o=>{
      const s=fold([o.location,u.q.name,o.title,o.code,o.note,o.kind==='ceilingRail'||o.kind==='rail'?'asta tubo appendiabiti':o.kind==='clear'?'svuota vano':''].join(' '))
      return words.every(w=>s.includes(w))
    }).map(o=>({u,o})))
    let last=''
    get('.cm-list').innerHTML=rows.map(({u,o})=>{
      const title=last!==o.location?'<h4>'+esc(o.location)+'</h4>':''
      last=o.location
      return title+'<button type="button" data-unit="'+u.index+'" data-component="'+esc(o.key)+'" aria-label="'+esc(o.location+' · '+itemLabel(o))+'"><span><b>'+esc(itemLabel(o))+'</b><small>'+esc(o.note)+'</small></span>'+icon('right',16)+'</button>'
    }).join('')||'<p>'+(source.some(a=>a.items.length)?'Nessun componente trovato.':'Qui restano gli elementi portanti. Usa Struttura per modificare il modulo.')+'</p>'
  }
  function revealList(){
    const toggle=get('[data-cm=inside]')
    if(!toggle)return
    toggle.setAttribute('aria-pressed',String(inside))
    toggle.title=toggle.ariaLabel=inside?'Mostra ante e cassetti':'Mostra gli interni sul modello'
    const {view,model}=scene(context)
    viewer.preview({view,model,selected:new Set(),reveal:inside})
  }
  function browse(back){
    const was=current?.key
    current=draft=null;boxes=[]
    viewer.measure(null)
    guide.replaceChildren()
    layer.dataset.phase='list'
    const options='<option value="">Tutto il mobile</option>'+context.source.units.map(u=>'<option value="'+u.index+'" '+(String(u.index)===scope?'selected':'')+'>'+esc(u.id+' · '+u.q.name)+'</option>').join('')
    const cover=catalog.some(a=>a.items.some(o=>o.kind==='doors'||o.kind==='box'))
    card.innerHTML=heading('Componenti',cover?button('inside','Interni','eye'):'')+(context.source.units.length>1?'<select aria-label="Modulo da esplorare">'+options+'</select>':'')+
      '<input type="search" placeholder="Vano, asta, ripiano…" aria-label="Filtra componenti" autocomplete="off">'+
      '<div class="cm-list"></div><small data-cm-info role="status">Tocca un elemento sul modello o nell’elenco. I pannelli portanti restano protetti.</small>'
    if(cover)revealList()
    else viewer.preview(null)
    const input=get('input')
    input.value=search
    input.oninput=()=>{search=input.value;filter()}
    input.onkeydown=e=>{
      if(e.isComposing)return
      if(e.key==='Enter'){e.preventDefault();if(!e.repeat)get('[data-component]')?.click()}
      if(e.key==='ArrowDown'){e.preventDefault();focus('[data-component]')}
    }
    const select=get('select')
    if(select)select.onchange=()=>{scope=select.value;filter();get('.cm-list').scrollTop=0}
    filter()
    get('.cm-list').scrollTop=back?scroll:0
    if(back&&was)focus('[data-unit="'+context.unit.index+'"][data-component="'+CSS.escape(was)+'"]')
    else if(matchMedia('(pointer:fine)').matches)focus('input')
    else card.focus({preventScroll:true})
  }
  function several(row){
    const choices=interiors(list,row.bay)
    if(!choices.length)return
    const keys=new Set(row.kind==='selection'?row.children:[row.key])
    draft=null
    feedback?.clear();feedback=null
    card.innerHTML=heading(row.location,button('list','Elenco','list'))+
      '<small data-cm-info role="status">Seleziona gli interni sul modello o nell’elenco.</small>'+
      '<div class="cm-list cm-select" role="group" aria-label="Interni da rimuovere">'+choices.map(o=>
        '<button type="button" aria-pressed="'+keys.has(o.key)+'" data-choose="'+esc(o.key)+'">'+
        '<span><b>'+esc(itemLabel(o))+'</b><small>'+esc(o.note)+'</small></span>'+icon('check',18)+'</button>').join('')+'</div>'+
      '<footer>'+button('close','Annulla')+button('try','Prova rimozione','trash','cm-accent')+'</footer>'
    const update=()=>{
      const rows=choices.filter(o=>keys.has(o.key)),go=get('[data-cm=try]')
      go.disabled=!rows.length
      go.textContent='Prova rimozione · '+rows.length
      current=rows.length?selection(rows):null
      if(current)show(true)
      else{
        boxes=[];guide.replaceChildren();viewer.measure(null)
        const {view,model}=scene(context)
        viewer.preview({view,model,selected:new Set(),reveal:true})
      }
      get('[data-cm-info]').textContent=rows.length?'Seleziona gli interni sul modello o nell’elenco.':'Scegli almeno un interno nel vano.'
    }
    get('.cm-select').onclick=e=>{
      const hit=e.target.closest('[data-choose]')
      if(!hit)return
      const k=hit.dataset.choose
      if(keys.has(k))keys.delete(k)
      else keys.add(k)
      hit.setAttribute('aria-pressed',String(keys.has(k)))
      update()
    }
    update()
    focus('[data-choose][aria-pressed=true]')
  }
  function choose(row,preview=false){
    if(!row)return
    if(get('.cm-list:not(.cm-select)'))scroll=get('.cm-list').scrollTop
    current=row;draft=null
    let error=''
    const batch=row.kind==='selection'
    if(preview)try{draft=removalDraft(context,batch?row.children:row.key)}catch(e){error=e.message}
    const merge=row.kind==='divider'
    const action=merge?'Unisci vani':'Rimuovi'
    const parents=list.filter(o=>o!==row&&o.group&&
      (o.children?.includes(row.key)||!o.children&&(o.index!=null&&o.index===row.index||row.kind==='box'&&o.kind==='stack'&&o.bay===row.bay&&o.first===row.first)))
    const item='<div class="cm-title"><small>'+esc(row.location)+'</small><b>'+esc(itemLabel(row))+'</b><p>'+esc(row.note)+'</p></div>'
    const before=batch?button('multi','Selezione','list'):button('list','Elenco','list')
    const choices=interiors(list,row.bay)
    const more=choices.length>1&&choices.includes(row)?button('multi','Seleziona altri interni','layers','cm-multi'):''
    card.scrollTop=0
    if(!draft){
      card.innerHTML=heading(batch?'Interni':'Selezione',before)+item+more+
        (api.opening&&['opener','doors'].includes(row.kind)?button('opening',row.kind==='opener'?'Modifica posa':'Apertura a pressione','doors','cm-multi'):'')+
        (error?'<p class="cm-error" role="alert">'+esc(error)+'</p>':'')+
        (parents.length?'<div class="cm-parent">'+parents.map(o=>'<button type="button" data-component="'+esc(o.key)+'">'+esc(o.title)+' '+icon('right',15)+'</button>').join('')+'</div>':'')+
        '<footer>'+button('close','Chiudi')+(error?'':button('try',merge?'Prova unione':'Prova rimozione',merge?'layers':'trash','cm-accent'))+'</footer>'
      show(true)
      focus(error?batch?'[data-cm=multi]':'[data-cm=list]':'[data-cm=try]')
      return
    }
    const notes=draft.notes.map(n=>'<li>'+esc(n)+'</li>').join('')
    card.innerHTML=heading('Anteprima',before)+item+
      '<div class="cm-toggle" role="group" aria-label="Confronta sul modello">'+button('before','Prima')+button('after','Dopo')+'</div>'+
      '<small data-cm-state role="status"></small>'+
      (notes?'<div class="cm-deps"><b>'+(merge?'Cosa cambia':'Elementi coinvolti')+'</b><ul>'+notes+'</ul></div>':'')+
      '<div class="dq-results" aria-live="polite"></div>'+
      '<footer>'+button('close','Annulla')+button('apply',action,merge?'layers':'trash','cm-danger')+'</footer>'
    feedback=impactFeedback(get('.dq-results'),()=>viewer.refresh())
    feedback.show(context,draft)
    show(false)
    focus('[data-cm=after]')
  }
  function open(source,key,preview=false){
    if(!source)return
    origin=document.activeElement
    api.suspend()
    context=source
    scope='';inside=!!api.hidden?.()
    catalog=context.source.units.map(u=>({u,items:components(u)}))
    list=catalog.find(a=>a.u.index===context.unit.index).items
    search='';scroll=0
    pane.reveal()
    const row=list.find(o=>o.key===key)
    if(row)choose(row,preview)
    else browse()
  }
  // Finché è aperta la selezione, i clic appartengono a Componenti.
  // Durante la prova gli identificativi della geometria sono già cambiati.
  function pick(hit){
    if(!isOpen())return false
    const id=typeof hit==='string'?hit:hit?.accessory?hit.id:''
    if(!id)return true
    if(draft){api.notify('Conferma o annulla la prova prima di scegliere un altro componente.');return true}
    const info=get('[data-cm-info]')
    const warn=text=>{if(info)info.textContent=text;else api.notify(text)}
    const multi=get('.cm-select')
    for(const {u,items} of catalog){
      const row=items.find(o=>!o.group&&!o.work&&o.world.includes(id))
      if(!row)continue
      if(multi){
        const choice=u===context.unit&&get('[data-choose="'+CSS.escape(row.key)+'"]')
        if(!choice)warn('Scegli solo interni dello stesso vano. Per cambiare vano torna a Elenco.')
        else{
          choice.click()
          choice.scrollIntoView({block:'nearest',inline:'nearest'})
        }
      }else{
        context=editContext(context.source,u.index)
        list=items
        choose(row)
      }
      return true
    }
    warn('Questo pezzo fa parte della struttura. Usa Struttura per modificarlo.')
    return true
  }
  function accessory(source,hit){
    for(const u of source.source.units){
      const row=components(u).find(o=>!o.group&&o.world.includes(hit.id))
      if(row)return open(editContext(source.source,u.index),row.key)
    }
    api.notify('Seleziona un componente del modulo.')
  }
  function apply(){
    const file=draft.file,unit=draft.unit,action=current
    if(api.file()!==context.source.file){close();api.notify('Il progetto è cambiato. Seleziona di nuovo il componente.');return}
    hide()
    try{
      if(api.remove(file,unit.index)===false)return
      api.notify((action.kind==='divider'?'Vani uniti':action.title+' · rimozione applicata')+' · Annulla per ripristinare')
      host.tabIndex=-1;host.focus({preventScroll:true})
    }catch(e){api.notify(e.message)}
  }
  card.onclick=e=>{
    const button=e.target.closest('button')
    if(!button)return
    const {cm,component}=button.dataset
    if(component){
      if(button.hasAttribute('data-unit')){
        const at=+button.dataset.unit
        context=editContext(context.source,at)
        list=catalog.find(a=>a.u.index===at).items
      }
      return choose(list.find(o=>o.key===component))
    }
    if(cm==='opening'){
      const opts={index:context.unit.index,target:current.code?.split(' ')[0]}
      close()
      return api.opening(opts)
    }
    if(cm==='inside'){inside=!inside;revealList()}
    if(cm==='multi'&&current)several(current)
    if(cm==='list')browse(true)
    if(cm==='try')choose(current,true)
    if(cm==='close')close()
    if(cm==='apply'&&draft)apply()
    if(cm==='before'||cm==='after')show(cm==='before')
  }
  const listeners=new AbortController(),options={capture:true,signal:listeners.signal}
  window.addEventListener('keydown',e=>{
    if(!host.isConnected||!host.offsetWidth||document.querySelector('dialog[open]'))return
    const erase=e.key==='Delete'||e.key==='Backspace'
    if(isOpen()&&cancelKeys(e)&&!e.isComposing){
      if(writable(e.target)&&e.key!=='Escape')return
      e.preventDefault();e.stopImmediatePropagation()
      if(get('input')?.value){get('input').value=search='';filter();return}
      close()
    }else if(erase&&!e.repeat&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!writable(e.target)&&!viewer.selectingHandles?.()){
      if(isOpen()&&current&&!draft){e.preventDefault();e.stopImmediatePropagation();choose(current,true)}
      else if(!isOpen()&&api.erase()){e.preventDefault();e.stopImmediatePropagation()}
    }
  },options)
  document.addEventListener('pointerdown',e=>{
    if(!isOpen()||host.contains(e.target)||e.target.closest('#cam,#zoom,[data-act=kFront],[data-act=kRear],[data-act=kFit]'))return
    hide()
  },options)
  function dispose(){hide();listeners.abort();layer.remove()}
  return {open,accessory,pick,hide,isOpen,dispose}
}
