import {modelCard} from './scheda-modello.js'
import {outline} from './guida-quote.js'
import {spotAmount} from './diagnosi-fori.js'
import {spotValue,spotLocation,repairTrial,boreTitle} from './controllo-ferramenta.js'
import {faultSection} from './sezione-foro.js'
import {esc} from './shop-dati.js'
import {icon} from './icons.js'
import {fmt} from './misure.js'
import {readNum} from './quoteprofilo.js'
import {enablePull} from './confronto-tazza.js'
import {editContext} from './quote-modello.js'
import {bayTitle} from './struttura.js'

export function spotLink(m,index,opts={}){
  const n=m.hardwareSpots?.length
  if(!n)return ''
  const {compact=false,number=0}=opts,spot=m.hardwareSpots[number]
  const window=index==null?'modelSpot':'kSpot'
  const title=compact?'Forature sospese · '+n:'Mostra sul modello'
  const help=spot.part+' · '+(boreTitle[spot.field]||spot.label)+' · '+spotAmount(spot)
  return '<button type="button" class="link hw-locate" data-act="'+window+'" data-spot="'+number+'" '+
    (index==null?'':'data-unit="'+index+'" ')+'title="'+esc(help)+'">'+icon('search',15)+title+'</button>'
}
function allSpots(source){
  return source.units.flatMap(u=>(u.model.hardwareSpots||[]).map((spot,n)=>({u,spot,n})))
}
const show=(spot,u)=>[u.id,bayTitle(u.q,spot.bay),spot.part+' ↔ '+spot.other].filter(Boolean).join(' · ')
const keyName=spot=>boreTitle[spot.field]||spot.label

// Il mirino è un riscontro a schermo. Rimane leggibile anche con l’anta
// chiusa. Le geometrie di taglio sono ricreate solo dal motore di progetto.
export function spotEditor(host,viewer,api){
  const pane=modelCard(host,viewer,'Correggi una verifica sul modello')
  const {layer,card,guide,isOpen}=pane
  layer.classList.add('hw-spot')
  let rows,index,context,spot,mark,unit,trial,input,result,origin,initial,scheduled,prior
  const get=sel=>card.querySelector(sel)
  const before=()=>context.source.view?context.source:{view:context.unit.q,model:context.unit.model}
  const solved=()=>!!trial?.valid&&!prior
  function draw(frame){
    if(!isOpen()||!mark)return
    const {ids,point,near}=spotLocation(unit,frame.model,mark)
    const [x,y]=frame.point(point,ids[0])
    const parts=frame.model.parts.filter(o=>ids.includes(o.id))
    const wash=parts.map(o=>outline(frame,o,o.role==='side'||o.role==='divider'?0:2,o.id===ids[0]?1:-1)).join('')
    const crossed=near?'<path class="hw-spot-line" d="M'+[x,y]+'L'+frame.point(near,ids[1])+'"/>':''
    const tag=solved()?'Corretto':spotAmount(mark)||mark.label
    const right=x<frame.width*.55,span=Math.max(84,Math.min(frame.width-8,tag.length*6.8+20))
    const a=Math.max(4,Math.min(frame.width-4-span,x+(right?25:-span-25)))
    const b=Math.max(15,Math.min(frame.height-16,y+(y>57?-37:37)))
    const end=Math.max(a+6,Math.min(a+span-6,x))
    guide.innerHTML=wash+crossed+
      '<g class="hw-pin"><path d="M'+x+' '+y+'L'+end+' '+b+'"/><circle cx="'+x+'" cy="'+y+'" r="10"/>'+
      '<circle class="hw-bull" cx="'+x+'" cy="'+y+'" r="4"/><rect x="'+a+'" y="'+(b-13)+'" width="'+span+'" height="26" rx="8"/>'+
      '<text x="'+(a+span/2)+'" y="'+(b+4)+'" text-anchor="middle">'+esc(tag)+'</text></g>'
  }
  function display(old=false){
    prior=old
    const now=trial?.next&&!old?trial.next:null
    mark=now?trial.mark:spot
    unit=now?.unit||context.unit
    const scene=now?now.result||{view:unit.q,model:unit.model}:before()
    const {ids}=spotLocation(unit,scene.model,mark)
    viewer.preview({view:scene.view,model:scene.model,selected:new Set(ids),reveal:false})
    viewer.measure(draw)
    layer.dataset.solved=String(solved())
    get('[data-hs=before]').setAttribute('aria-pressed',String(old))
    get('[data-hs=before]').disabled=!trial
    const h=context.unit.q.bays[spot.bay].hinge
    const prev=h&&solved()?{rim:h.rim,d:h.cup,depth:h.cupDepth,t:spot.t||context.unit.q.frontT||context.unit.q.t}:null
    const pic=get('.hw-spot-picture')
    const key=spot.field==='h.cupDepth'?'depth':spot.field==='h.rim'?'rim':null
    pic.innerHTML=faultSection(unit.q,mark,prev,unit.model,old?null:key)
    pic.classList.toggle('tc-pull',!!key&&!old)
    if(key)pic.dataset.axis=key==='depth'?'y':'x'
    const label=get('.hw-spot-message'),amount=spotAmount(mark)
    label.textContent=solved()?'Punto corretto'+(trial.total?' · Restano '+trial.total+' verifiche':' · Forature disponibili'):
      [mark.measure,amount].filter(Boolean).join(' · ')||mark.label
    result.textContent=old?'Misura iniziale · '+initial.text+(initial.scalar?' mm':''):trial?.warning||(!trial?spot.msg:
      trial.total?'Gli altri errori bloccano ancora le forature.':'Controlla le quote dichiarate per questa ferramenta.')
    get('[data-hs=apply]').disabled=!solved()
  }
  function change(){
    cancelAnimationFrame(scheduled);scheduled=0
    input.removeAttribute('aria-invalid')
    try{
      trial=input.value===initial.text?null:repairTrial(context,spot,input.value)
      display()
    }catch(e){
      trial=null
      display()
      input.setAttribute('aria-invalid','true')
      result.textContent=e.message
    }
  }
  function select(indexToShow){
    cancelAnimationFrame(scheduled);scheduled=0
    index=indexToShow
    const {u,spot:s}=rows[index]
    context=editContext(context.source,u.index,context.options.mode)
    spot=s;trial=null;initial=spotValue(u,spot)
    const title=keyName(s)
    const values=rows.map(({u,spot},i)=>'<option value="'+i+'"'+(i===index?' selected':'')+'>'+esc((i+1)+' / '+rows.length+' · '+show(spot,u)+' · '+spot.label)+'</option>').join('')
    card.innerHTML='<header><strong>Verifica sul modello</strong><button type="button" data-hs="close" aria-label="Chiudi verifica">'+icon('close',17)+'</button></header>'+
      '<select aria-label="Punto da controllare">'+values+'</select>'+
      '<div class="hw-spot-message"></div><div class="hw-spot-picture"></div>'+
      '<label class="hw-spot-entry"><b>'+esc(title)+'</b><span><input type="text" autocomplete="off" data-fix-field="'+esc(s.field)+'" '+(initial.scalar?'inputmode="decimal"':'')+'><small>mm</small></span></label>'+
      '<small>'+esc(!initial.scalar?(initial.auto?'Centri automatici · scrivi per personalizzare. ':'')+'Separa i centri con spazi.':'La quota vale per il vano. Valore iniziale '+initial.text+' mm.')+'</small>'+
      '<div class="hw-spot-reason" role="status"></div><button type="button" data-hs="profile">Apri Posa e ferramenta '+icon('right',16)+'</button>'+
      '<footer><button type="button" data-hs="before" aria-pressed="false">Prima</button>'+
      '<button type="button" data-hs="close">Annulla</button><button type="button" class="cm-accent" data-hs="apply">Applica</button></footer>'
    input=get('input')
    input.value=initial.text
    enablePull(get('.hw-spot-picture'),()=>readNum(input.value),v=>{
      if(v!==input.value){input.value=v;input.oninput()}
    })
    result=get('.hw-spot-reason')
    get('select').onchange=e=>select(+e.target.value)
    input.oninput=()=>{
      cancelAnimationFrame(scheduled);get('[data-hs=apply]').disabled=true
      scheduled=requestAnimationFrame(change)
    }
    input.onkeydown=e=>{
      if(e.isComposing)return
      if(e.key==='Enter'){e.preventDefault();apply()}
      if(initial.scalar&&['ArrowUp','ArrowDown'].includes(e.key)){
        const n=Number(input.value.replace(',','.'))
        if(Number.isFinite(n)){
          e.preventDefault()
          input.value=fmt(n+(e.key==='ArrowUp'?1:-1)*(e.altKey?.1:e.shiftKey?10:1))
          change()
        }
      }
    }
    display()
    card.scrollTop=0
    input.focus({preventScroll:true});input.select()
  }

  function open(source,n=0){
    rows=allSpots(source.source)
    if(!rows.length)return api.notify('Non ci sono punti da correggere sul modello.')
    const selected=rows.findIndex(o=>o.u===source.unit&&o.n===n)
    origin=document.activeElement
    api.suspend()
    context=source
    pane.reveal()
    select(Math.max(0,selected))
  }
  function hide(){
    cancelAnimationFrame(scheduled);scheduled=0
    pane.hide()
    trial=null;mark=null
  }
  function close(){
    hide();api.resume?.()
    if(origin?.isConnected&&origin.offsetWidth)origin.focus({preventScroll:true})
  }
  function apply(){
    if(scheduled)change()
    if(!solved())return
    if(api.file()!==context.source.file){close();api.notify('Verifica di nuovo il progetto aggiornato.');return}
    const {next,total}=trial
    hide()
    try{
      api.confirmSpot(next.file,next.unit.index,spot)
      api.notify(total?'Punto corretto · restano '+total+' verifiche nel modulo':'Forature disponibili nel modulo')
    }catch(e){api.notify(e.message)}
  }
  card.onclick=e=>{
    const action=e.target.closest('button')?.dataset.hs
    if(action==='close')close()
    if(action==='before'&&trial)display(!prior)
    if(action==='apply')apply()
    if(action==='profile'){
      if(scheduled)change()
      const chosen=trial?.next.unit||context.unit
      hide()
      api.profile(chosen,spot)
    }
  }
  const listeners=new AbortController(),options={capture:true,signal:listeners.signal}
  window.addEventListener('keydown',e=>{
    if(!isOpen()||!host.isConnected||e.isComposing||get('[data-pulling]')||document.querySelector('dialog[open]'))return
    if(e.key==='Escape'||(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'&&e.target!==input){
      e.preventDefault();e.stopImmediatePropagation();close()
    }
  },options)
  document.addEventListener('pointerdown',e=>{
    if(!isOpen()||host.contains(e.target)||e.target.closest('#cam,#zoom,[data-act=kFront],[data-act=kRear],[data-act=kFit]'))return
    hide()
  },options)
  function dispose(){hide();listeners.abort();layer.remove()}
  return {open,hide,isOpen,dispose}
}
