export const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
export const switchTiming={duration:250,easing:'cubic-bezier(.22,.8,.27,1)'}

// I filtri dell'Assistente possono disporsi su due righe.
export function slideHighlight(el,from){
  if(!from?.width||reducedMotion.matches)return
  const to=el.getBoundingClientRect()
  if(!to.width)return
  return el.animate([
    {transform:`translate(${from.left-to.left}px,${from.top-to.top}px)`,width:from.width+'px',height:from.height+'px'},
    {transform:'none',width:to.width+'px',height:to.height+'px'}
  ],switchTiming)
}

// La selezione resta sul comando attivo. Il puntatore usa un solo sfondo
// per barra, ripartendo dal fotogramma corrente anche se cambia direzione.
export function hoverBars(){
  const bars=[
    'nav','.menu','.actions','.float','#tools','#selected','#sideTabs','#fronts>div',
    '.segments','.tp-switch','.tp-tools','.hw-nav','.items','.exportGroup','.fileTools',
    '.k-tools>div','.k-motion','.studio-tools>div','.passnav','.pdf-tools','.ocr-tools','.projectKinds'
  ].join(',')
  const marker=document.createElement('span')
  marker.className='hover-slide'
  marker.setAttribute('aria-hidden','true')
  let current,motion,timer

  function clear(){
    clearTimeout(timer)
    motion?.cancel()
    current?.removeAttribute('data-hovered')
    marker.parentElement?.removeAttribute('data-glide')
    marker.remove()
    current=null
  }

  function show(button){
    clearTimeout(timer)
    if(!button||button.disabled||button.matches('.primary,[hidden]'))return clear()
    let bar=button.parentElement?.closest(bars)
    if(button.closest('#extraViews')?.offsetWidth)bar=button.closest('#extraViews')
    if(!bar||!bar.isConnected)return clear()
    if(current===button&&marker.parentElement===bar)return
    const from=marker.parentElement===bar?marker.getBoundingClientRect():null
    clear()
    current=button
    button.setAttribute('data-hovered','')
    bar.setAttribute('data-glide','')
    marker.style.cssText='left:0;top:0;width:0;height:0'
    bar.append(marker)
    // Il menu usa l'intestazione come riferimento, le bolle hanno il
    // proprio. Misura l'origine effettiva anche in presenza di scorrimento.
    const origin=marker.getBoundingClientRect()
    const box=button.getBoundingClientRect()
    const pad=bar.matches('header nav')?10:0
    marker.style.left=(box.left-origin.left-pad)+'px'
    marker.style.top=(box.top-origin.top)+'px'
    marker.style.width=(box.width+2*pad)+'px'
    marker.style.height=box.height+'px'
    marker.style.borderRadius=pad?'8px':getComputedStyle(button).borderRadius
    if(from)motion=slideHighlight(marker,from)
    else if(!reducedMotion.matches)motion=marker.animate([{opacity:0},{opacity:1}],{duration:110})
  }

  function enter(event){
    if(event.pointerType==='touch'||event.buttons)return clear()
    const button=event.target.closest('button')
    if(button)show(button)
  }
  function leave(event){
    if(!current||current.contains(event.relatedTarget))return
    if(!marker.parentElement?.contains(event.relatedTarget))return clear()
    // Un breve spazio tra pulsanti appartiene alla stessa traiettoria.
    clearTimeout(timer)
    timer=setTimeout(clear,140)
  }
  document.addEventListener('pointerover',enter)
  document.addEventListener('pointerout',leave)
  document.addEventListener('focusin',event=>{
    if(event.target.matches('button:focus-visible'))show(event.target)
  })
  document.addEventListener('focusout',event=>{
    if(event.target===current&&!current.matches(':hover'))leave(event)
  })
  document.addEventListener('pointercancel',clear)
  document.addEventListener('pointerdown',event=>{if(event.pointerType==='touch')clear()})
  document.addEventListener('keydown',event=>{if(event.key==='Escape')clear()})
  window.addEventListener('blur',clear)
  window.addEventListener('resize',clear)
}

export function selectionMarker(id){
  const el=document.createElement('span')
  el.id=id
  el.setAttribute('aria-hidden','true')
  let motion
  function moveTo(button,from=el.getBoundingClientRect()){
    if(button===el.parentElement)return
    motion?.cancel()
    if(!button){el.remove();return}
    button.append(el)
    motion=slideHighlight(el,from)
  }
  return {moveTo,cancel:()=>motion?.cancel()}
}
