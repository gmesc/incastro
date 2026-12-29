// Elementi comuni alle schede contestuali di selezione e di verifica.
export function modelCard(host,viewer,title){
  const layer=document.createElement('div')
  layer.className='cm-layer'
  layer.hidden=true
  layer.innerHTML='<svg class="dq-guide" aria-hidden="true"></svg><section class="cm-card" data-direct-edit aria-label="'+title+'" tabindex="-1"></section>'
  host.append(layer)
  const card=layer.querySelector('.cm-card'),guide=layer.querySelector('.dq-guide')
  const isOpen=()=>!layer.hidden
  // Il cartellino non deve coprire il pezzo in basso. Si riduce l’area
  // della camera, senza scalare i pixel del canvas né spostare il mobile.
  function dock(){
    if(!isOpen()||!host.isConnected)return
    const parent=host.parentElement,w=parent.clientWidth,h=parent.clientHeight
    const below=w<610&&h>w*.85
    const gap=below?Math.min(352,Math.round(h*.58)):Math.min(w>=900?342:325,Math.round(w*.55))
    host.dataset.cmDock=below?'below':'side'
    host.style.setProperty('--cm-space',gap+'px')
  }
  function undock(){
    delete host.dataset.cmDock
    host.style.removeProperty('--cm-space')
  }
  const resize=new ResizeObserver(dock)
  function reveal(){
    const toast=document.getElementById('toast')
    if(toast)toast.hidden=true
    layer.hidden=false;host.setAttribute('data-components','')
    resize.observe(host.parentElement)
    dock();viewer.resize?.()
  }
  function hide(){
    if(!isOpen())return
    viewer.measure(null);viewer.preview(null)
    resize.disconnect();undock()
    layer.hidden=true;host.removeAttribute('data-components')
    card.replaceChildren();guide.replaceChildren()
  }
  return {layer,card,guide,isOpen,reveal,hide}
}
