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
