import {fmt,round} from './misure.js'
import {readNum} from './quoteprofilo.js'
import {boreTitle} from './controllo-ferramenta.js'
import {boreSection} from './sezione-foro.js'
import {esc} from './shop-dati.js'
import {icon} from './icons.js'

const keys={'h.rim':'rim','h.cup':'d','h.cupDepth':'depth',frontT:'t'}
const phrases={'h.rim':'K bordo libero margine battuta distanza centro foro asse','h.cup':'Ø grandezza tazza',
  'h.cupDepth':'fondo residuo foro cieco',frontT:'materiale spessore pannello anta'}
const mm=v=>fmt(v)+' mm'

export function formCup(form,thickness){
  const read=k=>readNum(form.elements.namedItem(k)?.value??'')
  const t=form.elements.namedItem('frontT')?read('frontT'):0
  return {d:read('h.cup'),rim:read('h.rim'),depth:read('h.cupDepth'),t:t===0?thickness:t}
}

export function cupRow(name,cup){
  if(!Object.hasOwn(keys,name))return
  const key=keys[name]
  const n=cup[key]
  return {title:boreTitle[name]||'Spessore dell’anta',extra:'cerniera cerniere sezione foro '+phrases[name],
    hint:'Tazza in sezione',code:key==='rim'?'K':'',quick:true,key,value:Number.isFinite(n)?mm(n):'Da indicare'}
}

const mention=cup=>{
  const {limits=[],missing=[],edge}=cup
  const info=[]
  if(limits.length)info.push('Bordo indicato nella scheda · '+(limits[0]===limits[1]?'':fmt(limits[0])+' – ')+mm(limits[1]))
  if(missing.length)info.push('Misure di esempio · '+missing.join(', '))
  if(edge&&!['esempio','intervallo di origine'].includes(edge))info.push('Bordo iniziale · '+edge)
  if(cup.unchecked)info.push('Dima da verificare')
  return info
}
function note(cup){
  const {limits=[],d,depth,t,rim}=cup
  if(![d,depth,t,rim].every(Number.isFinite)||d<=0||depth<=0||t<=0||[d,depth,t,Math.abs(rim)].some(v=>v>20000))
    return 'Controlla le quattro misure. Diametro, spessore e profondità devono essere positivi.'
  if(rim<=0)return rim===0?'La tazza tocca la costa.':'La tazza esce dalla costa di '+mm(round(-rim))+'.'
  if(t<=depth)return t===depth?'Foro passante. Riduci la profondità.':'La tazza supera lo spessore di '+mm(round(depth-t))+'.'
  if(limits.length&&(rim<limits[0]||rim>limits[1]))return 'Bordo fuori dall’intervallo indicato nella scheda.'
  return ''
}

// Prova privata della finestra. Solo «Riporta nel campo» invia input alla
// bozza dell’editor. Lo Shop non espone mai un’azione di scrittura.
export function compareCup(host,entry,initial,{back,finish,write}){
  const {key,title,target}=entry,shop=!target,base=initial[key]
  const value=Number.isFinite(base)?fmt(base):''
  const explanation=key==='rim'?'K è lo spazio libero tra la costa e il foro. L’asse comprende anche il raggio.':
    key==='d'?'Il bordo resta fisso. L’asse si sposta della metà della variazione di diametro.':
    'Il residuo è il legno tra il fondo del foro e la faccia opposta.'
  const info=mention(initial)
  host.innerHTML='<div class="tc-back"><button type="button" class="link" data-tc="back">‹ Risultati</button>'+
    '<span>'+(shop?'Prova nello Shop':'Prova nella scheda')+'</span></div>'+
    '<h3>'+esc(title)+'</h3><div class="tc-view"></div>'+
    '<div class="tc-values"><button type="button" data-tc="less" aria-label="Riduci di mezzo millimetro">−</button>'+
    '<label><input id="techValue" inputmode="decimal" type="text" aria-label="'+esc(title)+' in millimetri" value="'+esc(value)+'" autocomplete="off">'+
    '<span>mm</span></label><button type="button" data-tc="more" aria-label="Aumenta di mezzo millimetro">+</button>'+
    '<button type="button" data-tc="before" aria-pressed="false">Prima</button></div>'+
    '<div role="status" class="tc-status"></div><div class="tc-notes"><p>'+explanation+'</p>'+
    (info.length?'<p>'+esc(info.join(' · '))+'</p>':'')+
    (shop?'<p>La prova non cambia la scheda né il progetto.</p>':'<p>La modifica passa alla bozza. Confermala nella scheda.</p>')+
    '</div><div class="tc-actions"><button type="button" data-tc="reset">'+icon('reset',16)+'Ripristina</button>'+
    '<button type="button" data-tc="ok" class="primary">'+(shop?'Torna all’articolo':'Riporta nel campo')+'</button></div>'
  const field=host.querySelector('input'),view=host.querySelector('.tc-view'),state=host.querySelector('.tc-status')
  const button=n=>host.querySelector('[data-tc="'+n+'"]')
  const vertical=key==='depth'||key==='t'
  view.dataset.axis=vertical?'y':'x'
  view.title='Trascina '+(vertical?'in verticale':'in orizzontale')+' per regolare la quota'
  let before=false
  const measure=()=>readNum(field.value)
  function show(prior=false){
    const n=measure(),next={...initial,[key]:n},current=prior?initial:next
    const text=note(current),diff=round(n-base),valid=Number.isFinite(n)&&Math.abs(n)<=20000&&(key==='rim'?n>=0:n>0)
    before=prior
    button('before').setAttribute('aria-pressed',String(before))
    button('ok').disabled=!shop&&(before||!valid)
    view.classList.toggle('tc-prior',before)
    field.setAttribute('aria-invalid',String(!valid))
    const v=n=>Number.isFinite(n)?mm(n):'—'
    view.innerHTML='<div><span>'+(before?'Prima':'Sezione dell’anta')+'</span><span>Spessore '+v(current.t)+'</span></div>'+
      (boreSection(current,!before&&diff?initial:null,before?null:key)||'<div class="tc-empty">Completa la quota per vedere la sezione.</div>')
    state.textContent=text||(before?'Prima · '+v(base):diff&&Number.isFinite(diff)?v(base)+' → '+v(n)+'  ('+(diff>0?'+':'')+v(diff)+')':
      'Asse a '+mm(round(current.rim+current.d/2))+' dalla costa')
    state.classList.toggle('bad',!!text)
  }
  function nudge(sign){
    const v=measure()
    field.value=fmt(round((Number.isFinite(v)?v:Number.isFinite(base)?base:0)+sign*.5))
    show()
  }
  button('back').onclick=back
  button('before').onclick=()=>show(!before)
  button('more').onclick=()=>nudge(1)
  button('less').onclick=()=>nudge(-1)
  button('reset').onclick=()=>{field.value=value;show();field.focus();field.select()}
  button('ok').onclick=()=>shop?finish():write(fmt(measure()))
  enablePull(view,measure,v=>{field.value=v;show()})
  field.oninput=()=>show()
  field.onkeydown=e=>{
    if(e.isComposing)return
    if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();nudge(e.key==='ArrowUp'?1:-1)}
    if(e.key==='Enter'){e.preventDefault();if(!e.repeat)button('ok').click()}
  }
  show()
  host.scrollTop=0
  field.focus({preventScroll:true})
  field.select()
}

// Proiezione in mm congelata durante il gesto. Il calcolo parte sempre
// dal valore iniziale, anche se la sezione si adatta alla nuova misura.
export function enablePull(view,measure,update){
  let gesture
  const screen=e=>view.dataset.axis==='y'?e.clientY:e.clientX
  function stop(cancel){
    if(!gesture)return
    const {id,initial}=gesture
    gesture=null
    delete view.dataset.pulling
    if(cancel)update(fmt(initial))
    if(view.hasPointerCapture(id))view.releasePointerCapture(id)
    window.removeEventListener('keydown',key,true)
  }
  function key(e){
    if(!view.isConnected){stop(false);return}
    if(e.key==='Escape'){
      e.preventDefault()
      e.stopImmediatePropagation()
      stop(true)
    }
  }
  view.onpointerdown=e=>{
    if(gesture||!e.isPrimary||e.button!==0)return
    const handle=view.querySelector('.bore-handle')
    const scale=+handle?.dataset.scale*handle?.ownerSVGElement.getScreenCTM()?.a
    const initial=measure()
    if(!(scale>0&&Number.isFinite(initial)))return
    e.preventDefault()
    view.setPointerCapture(e.pointerId)
    gesture={id:e.pointerId,x:screen(e),initial,scale}
    view.dataset.pulling=''
    window.addEventListener('keydown',key,true)
  }
  view.onpointermove=e=>{
    if(!gesture||gesture.id!==e.pointerId)return
    const step=e.shiftKey?.01:.1
    const value=gesture.initial+(screen(e)-gesture.x)/gesture.scale
    update(fmt(round(Math.max(0,Math.min(20000,Math.round(value/step)*step)))))
  }
  view.onpointerup=e=>{if(gesture?.id===e.pointerId)stop(false)}
  view.onpointercancel=view.onlostpointercapture=e=>{if(gesture?.id===e.pointerId)stop(true)}
}
