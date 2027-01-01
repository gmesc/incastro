import {conflictItems,spotOf} from './conflitti-giunti.js'
import {esc} from './shop-dati.js'

// Un conflitto alla volta nel modello principale: barra per scorrerli,
// linea quotata sul nodo e ritorno al mobile intero.
export function conflictView(host,{viewer,context,resolve,back='Torna al mobile intero'}){
  const bar=document.createElement('div'),layer=document.createElement('div')
  bar.className='conflict-bar'
  bar.setAttribute('role','group')
  bar.setAttribute('aria-label','Conflitti dei giunti')
  layer.className='conflict-mark'
  layer.innerHTML='<svg aria-hidden="true"><path/><circle r="7"/></svg><span></span>'
  let index=-1,shown,spot
  const same=(a,b)=>a.kind===b.kind&&a.ref===b.ref&&a.unit===b.unit&&a.conflict?.a.id===b.conflict?.a.id
  function draw(project,width,height){
    const [x,y]=project(spot.from),path=layer.querySelector('path'),note=layer.querySelector('span')
    layer.querySelector('circle').setAttribute('transform','translate('+x+' '+y+')')
    const [u,v]=spot.to?project(spot.to):[x,y]
    path.setAttribute('d',spot.to?'M'+x+' '+y+'L'+u+' '+v:'')
    note.textContent=spot.label
    note.hidden=!spot.label
    note.style.left=Math.max(70,Math.min(width-70,(x+u)/2))+'px'
    note.style.top=Math.max(16,Math.min(height-16,(y+v)/2-26))+'px'
  }
  function show(i){
    const ctx=context(),list=conflictItems(ctx)
    if(!list.length||!viewer())return close()
    index=(i+list.length)%list.length
    shown=list[index]
    spot=spotOf(ctx,shown)
    bar.innerHTML='<button type="button" data-spot="-1" aria-label="Conflitto precedente"'+(list.length<2?' disabled':'')+'>‹</button>'+
      '<p role="status" aria-live="polite"><b>'+(index+1)+' / '+list.length+'</b> <span>'+esc(shown.text)+'</span></p>'+
      '<button type="button" data-spot="1" aria-label="Conflitto successivo"'+(list.length<2?' disabled':'')+'>›</button>'+
      '<button type="button" class="primary" data-spot="fix">Risolvi</button><button type="button" data-spot="close">'+back+'</button>'
    host.append(layer,bar)
    host.toggleAttribute('data-conflict',true)
    viewer().spotlight({...spot,draw})
  }
  function close(){
    if(index<0)return
    index=-1
    bar.remove();layer.remove()
    host.removeAttribute('data-conflict')
    viewer()?.spotlight()
  }
  bar.addEventListener('click',e=>{
    const key=e.target.closest('button')?.dataset.spot
    if(!key)return
    e.stopPropagation()
    if(key==='close')return close()
    if(key==='fix')return resolve(index)
    show(index+ +key)
    bar.querySelector('[data-spot="'+key+'"]')?.focus({preventScroll:true})
  })
  bar.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();close()}})
  return {
    // Dalla riga dell'elenco, dal segnale «!» nel modello o dal passo Interferenze.
    open(d){
      const list=conflictItems(context())
      let nth=+d.nth
      const i=d.spot!=null?+d.spot:d.nth!=null?list.findIndex(o=>!o.q&&nth--===0):list.findIndex(o=>o.q&&o.ref===d.ref)
      if(i<0||i>=list.length)return false
      show(i)
      bar.querySelector('[data-spot=close]').focus({preventScroll:true})
      return true
    },
    // Dopo ogni ridisegno del modello: il conflitto risolto lascia la vista.
    refresh(){
      if(index<0)return
      const i=conflictItems(context()).findIndex(o=>same(o,shown))
      if(i<0)close();else show(i)
    },
    close,get active(){return index>=0}
  }
}
