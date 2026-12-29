import {fmt,round} from './misure.js'
import {gripFrame,gripView} from './tavola-prese.js'
import {button} from './strumenti-ui.js'
import {colors} from './profilo-presa.js'
import {esc} from './shop-dati.js'

export const gripPanel=()=>'<div class="ig-stage"><div data-ig-part></div>'+
  '<div class="op-switch" role="group" aria-label="Vista della presa">'+button('face','Prospetto')+button('cut','Sezione')+'</div>'+
  '<div data-ig-view tabindex="-1"></div><strong data-ig-value aria-live="polite"></strong>'+
  '<small data-ig-info></small><div data-ig-error role="alert"></div></div>'

const mm=v=>fmt(v)+' mm'
const limit=(v,min,max)=>Math.min(max,Math.max(min,v))
function diagram(o,s,face){
  const r=o.recess,lip=r.type==='lip',door=o.role==='door'
  const {face:{s:scale,cx,cy},section:a}=gripFrame(o)
  const frame=face?[2,28,115,84]:lip?[137,27,120,73]:[118,27,153,61]
  const handles={}
  if(face&&!lip){
    handles.center={x:cx,y:cy,k:scale,title:'Sposta la presa',door,sign:o.hand==='sx'?-1:1}
  }else if(!face&&lip){
    handles.width={x:a.base-r.width*a.k,y:a.front+(r.depth-r.bottom)*a.k,k:-a.k,min:8,max:11,title:'Estensione dalla costa'}
  }else if(!face){
    handles.width={x:a.mid+a.half*a.k,y:a.fy+a.k*(r.ease+1),k:a.k/2,min:24,
      max:s.type==='round'?150:Math.min(150,s.length),title:s.type==='round'?'Diametro utile':'Luce utile'}
    if(!r.through)handles.depth={x:a.mid,y:a.fy+a.k*r.depth,k:a.k,min:10,max:Math.min(15.9,o.t-4),title:'Profondità dello scavo'}
  }
  const mark=([key,h])=>{
    const v=key==='depth',both=key==='center',value=s[key]
    const axis=both?'role="group" aria-label="'+h.title+' con le frecce. Centro X '+mm(r.x)+' Y '+mm(r.y)+'"':
      'role="slider" aria-orientation="'+(v?'vertical':'horizontal')+'" aria-label="'+h.title+'" aria-valuenow="'+value+
      '" aria-valuetext="'+mm(value)+'" aria-valuemin="'+h.min+'" aria-valuemax="'+h.max+'"'
    const arrows='<path d="M-8 0l3 -2v4zM8 0l-3 -2v4z" class="ig-knob"/>'
    return '<g transform="translate('+h.x+' '+h.y+')" data-grip-axis="'+key+'" tabindex="0" '+axis+'>'+
      '<circle r="9" fill="transparent"/><circle r="2.85" class="ig-knob"/>'+(!v?arrows:'')+
      (v||both?'<g transform="rotate(90)">'+arrows+'</g>':'')+'</g>'
  }
  const title=face?'Prospetto del frontale':'Sezione della presa'
  const svg='<svg role="group" aria-label="'+title+'" viewBox="'+frame.join(' ')+'" xmlns="http://www.w3.org/2000/svg" font-family="Arial,sans-serif">'+
    '<defs><clipPath id="igFocus"><rect x="'+frame[0]+'" y="'+frame[1]+'" width="'+frame[2]+'" height="'+frame[3]+'"/></clipPath></defs>'+
    '<g clip-path="url(#igFocus)" aria-hidden="true">'+gripView(o,true)+'</g>'+Object.entries(handles).map(mark).join('')+'</svg>'
  const value=face?lip?'Gola sulla costa '+r.side:'Centro X '+mm(r.x)+' · Y '+mm(r.y):
    (r.through?'Passante · '+mm(o.t):(lip?'Gola':'Ritorno a 45°')+' · scavo '+mm(r.depth)+' · residuo '+mm(round(o.t-r.depth)))
  const note=face?lip?'Cambia la costa per spostare la gola.':'Trascina il centro o usa le frecce.':
    (r.finish?colors[r.finish][0]+' · ':'')+(lip?'Trascina il bordo per regolare l’estensione.':r.through?
    'Trascina il bordo per regolare la luce.':'Trascina il bordo per la luce o il fondo per la profondità.')
  return {svg,handles,value,note}
}

// Il gesto lavora sulla stessa bozza dei campi. Un movimento che porterebbe
// fuori pezzo si ferma all'ultima quota valida, con la causa in chiaro.
export function gripInspector(form,s,render){
  const el=k=>form.querySelector('[data-ig-'+k+']'),view=el('view')
  let face=false,current,drag,frame
  function select(mode){
    face=mode==='face'
    for(const k of ['face','cut'])form.querySelector('[data-ix='+k+']').setAttribute('aria-pressed',String(k===mode))
  }
  function show(o,errors){
    const focus=document.activeElement?.dataset?.gripAxis
    current=o?diagram(o,s,face):null
    view.innerHTML=current?.svg||''
    el('value').textContent=current?.value||''
    el('info').textContent=current?.note||''
    el('error').innerHTML=errors.slice(0,3).map(v=>'<p>'+esc(v)+'</p>').join('')
    if(focus)view.querySelector('[data-grip-axis='+focus+']')?.focus({preventScroll:true})
  }
  function set(values){
    for(const [key,n] of Object.entries(values)){
      s[key]=n
      const input=form.elements.namedItem(key)
      input.value=fmt(n)
      input.setCustomValidity('')
    }
  }
  function adjust(key,h,base,x,y){
    const delta=n=>Math.round(n*10)/10
    const values=key==='center'?{
      edge:round(base.edge+delta((h.door?x*h.sign:y)/h.k)),shift:round(base.shift+delta((h.door?-y:x)/h.k))
    }:{[key]:limit(round(base[key]+delta((key==='depth'?y:x)/h.k)),h.min,h.max)}
    const prior=Object.fromEntries(Object.keys(values).map(k=>[k,s[k]]))
    if(Object.keys(values).every(k=>values[k]===s[k]))return
    set(values)
    if(!render()){
      const message=el('error').textContent
      set(prior);render()
      el('error').textContent=message
    }
  }
  function move(){
    cancelAnimationFrame(frame);frame=0
    if(drag)adjust(drag.key,drag.h,drag.base,drag.x,drag.y)
  }
  view.onpointerdown=e=>{
    const key=e.target.closest('[data-grip-axis]')?.dataset.gripAxis
    if(e.button||!key||drag)return
    const k=view.firstElementChild.getScreenCTM()?.a
    if(!k)return
    e.preventDefault()
    const base=key==='center'?{edge:s.edge,shift:s.shift}:{[key]:s[key]}
    drag={key,k,h:current.handles[key],id:e.pointerId,x0:e.clientX,y0:e.clientY,x:0,y:0,base}
    view.focus({preventScroll:true})
    view.setPointerCapture(e.pointerId)
  }
  view.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return
    drag.x=(e.clientX-drag.x0)/drag.k;drag.y=(e.clientY-drag.y0)/drag.k
    if(!frame)frame=requestAnimationFrame(move)
  }
  function stop(cancel){
    if(!drag)return
    if(!cancel&&frame)move()
    cancelAnimationFrame(frame);frame=0
    const {id,key,base}=drag
    drag=null
    if(view.hasPointerCapture(id))view.releasePointerCapture(id)
    if(cancel){set(base);render()}
    view.querySelector('[data-grip-axis='+key+']')?.focus({preventScroll:true})
  }
  view.onpointerup=e=>{if(drag?.id===e.pointerId)stop(false)}
  view.onlostpointercapture=view.onpointercancel=e=>{if(drag?.id===e.pointerId)stop(true)}
  view.onkeydown=e=>{
    if(e.key==='Escape'&&drag){e.preventDefault();e.stopPropagation();stop(true);return}
    const key=e.target.dataset.gripAxis,h=current?.handles[key]
    if(!h||drag)return
    const x=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft'),y=Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp')
    if(!x&&!y)return
    e.preventDefault();e.stopPropagation()
    const step=(e.shiftKey?1:.5)*Math.abs(h.k)
    if(key==='center')adjust(key,h,s,x*step,y*step)
    else adjust(key,h,s,(x||-y)*step,(y||x)*step)
  }
  form.addEventListener('focusin',e=>{
    const k=e.target.name
    if(!['width','depth','length','edge','shift','finish','orient'].includes(k))return
    const next=['length','edge','shift','orient'].includes(k)
    if(face!==next){select(next?'face':'cut');render()}
  })
  select('cut')
  return {show,select}
}
