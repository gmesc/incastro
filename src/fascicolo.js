import {fieldEnter} from './runtime/input.js'
import {hoverBars,selectionMarker,reducedMotion} from './selezione.js'

// Interfaccia del fascicolo. Banco conserva il documento originale prima di
// aggiungere i controlli, così "Salva copia" non duplica icone, menu o disegni.
export function strumentiLaboratorio({$,all,phases,menus,embedded,icons}){
  fieldEnter(document)
  hoverBars()
  const compact=matchMedia('(max-width:890px)')
  const body=document.body
  const el=(name,cls,html='')=>{
    const node=document.createElement(name)
    node.className=cls
    if(html)node.innerHTML=html // Solo simboli o frammenti statici del progetto.
    return node
  }
  const control=(glyph,label,fn)=>{
    const b=el('button','iconButton',glyph)
    b.type='button'
    b.setAttribute('aria-label',label)
    b.title=label
    b.onclick=fn
    return b
  }
  const phaseHighlight=selectionMarker('phaseHighlight')
  const cardHighlight=selectionMarker('cardHighlight')
  const header=document.querySelector('header')
  body.classList.toggle('embedded',embedded)
  if(!embedded)header.prepend(el('span','brand',icons.brand))
  $('project').title=$('project').textContent
  // Sul telefono separa il riferimento dal nome del materiale.
  const meta=header.querySelector('.identity small')
  const ref='Rif. '+body.dataset.rev
  if(meta.textContent.endsWith(' · '+ref)){
    const compactRef=el('span','compactRef')
    compactRef.textContent=ref
    header.querySelector('.progress').append(compactRef)
    const fullRef=el('span','fullRef')
    fullRef.textContent=' · '+ref
    meta.title=meta.textContent
    meta.replaceChildren(meta.textContent.slice(0,-fullRef.textContent.length),fullRef)
  }
  const save=$('save')
  if(!embedded){
    save.className='iconButton'
    save.innerHTML=icons.save
  }
  const label=embedded?'Scarica HTML':'Salva copia'
  save.title=label+' con spunte e appunti · Ctrl/⌘ S'
  save.setAttribute('aria-label',embedded?'Scarica HTML del laboratorio':'Salva copia del laboratorio in HTML')
  save.setAttribute('aria-keyshortcuts','Control+S Meta+S')
  $('notes').setAttribute('aria-haspopup','dialog')
  $('notes').setAttribute('aria-controls','memo')
  for(const button of all('[data-zoom]')){
    button.setAttribute('aria-haspopup','dialog')
    button.setAttribute('aria-controls','large')
  }
  for(const id of ['memo','large']){
    const heading=$(id).querySelector('h2')
    heading.id=id+'Title'
    $(id).setAttribute('aria-labelledby',heading.id)
  }
  $('text').autofocus=true
  $('memoTitle').insertAdjacentHTML('afterbegin',icons.edit)
  const status=$('status')
  const shortStatus=el('span','compactStatus')
  const longStatus=el('span','fullStatus')
  const statusIcon=el('span','statusIcon')
  status.replaceChildren(statusIcon,longStatus,shortStatus)
  let local
  function saved(value){
    if(local===value)return
    local=value
    statusIcon.innerHTML=value?icons.check:icons.warning
    status.classList.toggle('temporary',!value)
    longStatus.textContent=value?'Spunte e appunti salvati in locale':'Memoria non disponibile. Salva una copia.'
    shortStatus.textContent=value?'Salvato in locale':'Salva una copia'
    status.title=longStatus.textContent
  }

  // Un solo indice per l'area laterale e per il menu compatto.
  const aside=document.querySelector('aside')
  const listButton=el('button','picker',icons.list+'<span></span>'+icons.down)
  listButton.type='button'
  listButton.setAttribute('aria-expanded','false')
  aside.prepend(listButton)
  const caption=listButton.querySelector('span')
  const groups=menus.map((menu,i)=>{
    const items=menu.querySelector('.items')
    items.id='cards-'+i
    items.setAttribute('role','group')
    const select=menu.querySelector('select')
    items.setAttribute('aria-label',select.getAttribute('aria-label'))
    const b=phases[i].querySelector('b')
    b.setAttribute('aria-hidden','true')
    b.innerHTML=icons[['cut','layers','groove','joint','cube'][i]]
    return items
  })
  let active,opened=false
  function hide(focus=false){
    if(!opened)return
    opened=false
    aside.classList.remove('expanded')
    listButton.setAttribute('aria-expanded','false')
    if(focus&&compact.matches)listButton.focus({preventScroll:true})
  }
  function show(){
    if(!compact.matches||!active)return
    opened=true
    aside.classList.add('expanded')
    listButton.setAttribute('aria-expanded','true')
    active.button.focus({preventScroll:true})
    active.button.scrollIntoView({block:'nearest'})
  }
  listButton.onclick=()=>opened?hide():show()
  aside.addEventListener('keydown',e=>{
    if(!compact.matches||e.altKey||e.metaKey||e.ctrlKey)return
    if(!opened){
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();show()}
      return
    }
    if(e.key==='Escape'){e.preventDefault();hide(true);return}
    const buttons=all('[data-card]',groups[active.phase])
    const i=buttons.indexOf(e.target.closest('button'))
    const index={ArrowDown:i+1,ArrowUp:i-1,Home:0,End:buttons.length-1}[e.key]
    if(index!==undefined){
      e.preventDefault()
      buttons[(index+buttons.length)%buttons.length].focus()
    }
  })
  for(const event of ['pointerdown','focusin'])document.addEventListener(event,e=>{
    if(opened&&!aside.contains(e.target))hide()
  })
  function resize(){
    phaseHighlight.cancel()
    cardHighlight.cancel()
    if(large.open)drawSize(zoom,true)
  }
  window.addEventListener('resize',resize)
  reducedMotion.addEventListener('change',()=>{
    resize()
    if(reducedMotion.matches)document.getAnimations().forEach(a=>a.cancel())
  })
  compact.addEventListener('change',()=>{
    const focused=aside.contains(document.activeElement)
    hide()
    if(!active)return
    if(focused)(compact.matches?listButton:active.button).focus({preventScroll:true})
    if(!compact.matches)active.button.scrollIntoView({block:'nearest'})
  })
  function count(button,complete,n,total){
    const small=button.querySelector('small')
    if(complete){
      small.innerHTML=icons.check
      small.setAttribute('aria-label','Completata')
      small.title='Completata'
    }else{
      small.removeAttribute('aria-label')
      small.removeAttribute('title')
      small.textContent=total?n+'/'+total:''
    }
  }
  function select(card){
    const {phase,button}=card
    const same=active?.phase===phase
    const changed=active!==card
    hide(true)
    active=card
    listButton.setAttribute('aria-controls',groups[phase].id)
    caption.textContent=button.querySelector('b').textContent+' · '+button.querySelector('span').textContent
    listButton.title='Scegli scheda · '+caption.textContent
    listButton.setAttribute('aria-label',listButton.title)
    if(!compact.matches)button.scrollIntoView({block:'nearest'})
    phaseHighlight.moveTo(phases[phase])
    if(!same||compact.matches)cardHighlight.moveTo(button,null)
    else if(changed)cardHighlight.moveTo(button)
  }

  // I disegni rimangono SVG anche a forte ingrandimento. La vista adattata
  // usa entrambe le dimensioni disponibili e non cambia le quote del disegno.
  const large=$('large'),box=large.querySelector('div'),bar=large.querySelector('form')
  const zoomTools=el('span','zoomTools')
  zoomTools.setAttribute('role','group')
  zoomTools.setAttribute('aria-label','Inquadratura del disegno')
  let zoom=1,original=0,aspect=1
  const less=control(icons.minus,'Riduci',()=>drawSize(zoom/1.25))
  const reset=control('100%','Dimensione iniziale',()=>drawSize(1))
  reset.className='zoomValue'
  const more=control(icons.plus,'Ingrandisci',()=>drawSize(zoom*1.25))
  const fit=control(icons.fit,'Adatta al riquadro',()=>drawSize(0))
  zoomTools.append(less,reset,more,fit)
  bar.insertBefore(zoomTools,bar.lastElementChild)
  box.tabIndex=0
  box.setAttribute('role','region')
  box.setAttribute('aria-label','Disegno ingrandito')
  function drawSize(ratio,resized=false){
    if(!large.open||!original)return
    const width=box.clientWidth,height=box.clientHeight
    const previous=box.firstElementChild.getBoundingClientRect()
    const x=(box.scrollLeft+width/2)/Math.max(1,previous.width)
    const y=(box.scrollTop+height/2)/Math.max(1,previous.height)
    const min=Math.min(width,height*aspect,original*4)/original
    if(resized&&fit.getAttribute('aria-pressed')==='true')ratio=0
    zoom=Math.max(min,Math.min(4,ratio))
    const size=Math.floor(original*zoom)
    box.firstElementChild.style.width=size+'px'
    reset.textContent=Math.round(zoom*100)+'%'
    less.disabled=zoom<=min+.0001
    more.disabled=zoom>=4
    fit.setAttribute('aria-pressed',String(less.disabled))
    box.scrollTo(x*size-width/2,y*size/aspect-height/2)
  }
  function drawing(figure,svg){
    const view=svg.viewBox.baseVal
    aspect=view.width/view.height
    const title=figure.querySelector('figcaption').textContent.trim()
    $('largeTitle').textContent=title||'Disegno · mm'
    $('largeTitle').title=$('largeTitle').textContent
    original=Math.max(1120,box.clientWidth)
    fit.setAttribute('aria-pressed','false')
    drawSize(1)
    box.scrollTo(0,0)
  }
  for(const dialog of [large,$('memo')])dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return
    const r=dialog.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()
  })
  return {saved,count,select,drawing}
}
