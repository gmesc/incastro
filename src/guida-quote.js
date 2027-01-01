import {fmt,round} from './misure.js'
import {worldId,dimensions,dimensionSpan,directionTitle} from './quote-modello.js'
import {esc} from './shop-dati.js'

const path=points=>'M'+points.map(([x,y])=>round(x)+' '+round(y)).join('L')
const border=([[x,y],[X,Y]])=>'<path d="M'+x+' '+y+'L'+X+' '+Y+'"/>'
const move=([x,y],v,t)=>[x+v[0]*t,y+v[1]*t]
export const bound=(x,min,max)=>Math.max(min,Math.min(x,max))
export const signed=v=>(v>0?'+':'')+fmt(v)
export const fieldTitle=el=>el.getAttribute('aria-label')||el.closest('label')?.querySelector(':scope > span:not(.input):not(.decisionUnit)')?.textContent||
  el.closest('label')?.firstChild?.textContent?.trim()||el.name||'Parametro'

// Proietta la faccia vera anche se viene osservata attraverso un frontale.
// La cornice tratteggiata indica il resto dell'ingombro del pannello.
export function outline(frame,o,axis=2,side=1,solid=false){
  const corners=Array.from({length:8},(_,mask)=>frame.point(o.xyz.map((v,k)=>v+((1<<k)&mask?o.size[k]:0)),o.id))
  const bit=1<<axis,a=side>0?bit:0,rest=[1,2,4].filter(z=>z!==bit)
  const face=z=>path([z,z+rest[0],z+rest[0]+rest[1],z+rest[1]].map(i=>corners[i]))+'Z'
  const edges=[0,rest[0],rest[1],rest[0]+rest[1]].map(i=>path([corners[i],corners[i+bit]])).join('')
  return '<g data-outline="'+esc(o.id)+'"><path class="dq-back" d="'+face(bit-a)+edges+'"/><path class="'+(solid?'dq-face':'dq-wash')+'" d="'+face(a)+'"/></g>'
}
// Se l'asse è parallelo allo sguardo lo mostriamo in sezione con
// l'estensione disponibile e una guida fino al punto toccato.
function section(frame,at,d,sign){
  const w=Math.min(210,frame.width-26),rail=w-64
  const x=bound(at[0]-w/2,10,frame.width-w-10)
  const y=bound(at[1]+(at[1]>frame.height*.52?-112:30),10,frame.height-88)
  const max=['depth','side','boxDepth','thick','t','frontT','drawerFrontT','doorWidth','back','left','level'].includes(d.key)?d.max:d.value
  const scale=rail/Math.max(1,max,d.value),length=scale*d.value
  const a=sign>0?x+18:x+w-18,b=a+sign*length,cy=y+55
  const anchor=[b+sign*24,cy],label=[x+w-56,y+21]
  const svg='<g class="dq-section">'+
    '<path class="dq-link" d="'+path([at,[x+w/2,cy]])+'"/>'+
    '<circle class="dq-dot" cx="'+at[0]+'" cy="'+at[1]+'" r="4"/>'+
    '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="77" rx="12"/>'+
    '<text x="'+(x+14)+'" y="'+(y+25)+'">Sezione</text>'+
    '<path class="dq-back" d="'+path([[a,cy-7],[a+sign*rail,cy-7],[a+sign*rail,cy+7],[a,cy+7]])+'Z"/>'+
    '<path class="dq-face" d="'+path([[a,cy-7],[b,cy-7],[b,cy+7],[a,cy+7]])+'Z"/>'+
    border([[b,cy],anchor])+'</g>'
  return {along:[sign,0],anchor,label,short:true,scale,svg,avoid:{x,y,w,h:77}}
}
export function lineGeometry(frame,span,d){
  const {start,end,id}=span,a=frame.point(start,id),b=frame.point(end,id)
  const direction=end.slice()
  if(!d.value)direction[d.axis]++
  const toward=d.value?b:frame.point(direction,id)
  const dx=toward[0]-a[0],dy=toward[1]-a[1],length=Math.hypot(dx,dy)
  // Una misura vista di punta non ha una direzione leggibile. Si può
  // comunque scrivere la quota o usare un asse orizzontale in sezione.
  const short=length<Math.max(.01,.15*frame.zoom*d.value)
  const sign=d.key==='boxDepth'||d.key==='doorWidth'&&d.right?-1:1
  if(short)return section(frame,b,d,sign)
  const along=[dx/length,dy/length]
  const normal=[-along[1],along[0]]
  if(d.axis===1?normal[0]<0:normal[1]>0){normal[0]*=-1;normal[1]*=-1}
  const tick=v=>path([move(v,normal,-5),move(v,normal,5)])
  const from=move(a,normal,13),to=move(b,normal,13)
  const anchor=move(b,along,28)
  const label=move([(a[0]+b[0])/2,(a[1]+b[1])/2],normal,37)
  if(length<60){label[0]+=normal[0]*12;label[1]+=normal[1]*12}
  const line='<path class="dq-extension" d="'+path([a,from])+path([b,to])+'"/><path class="dq-rule" d="'+path([from,to])+tick(from)+tick(to)+'"/>'
  return {along,anchor,label,short,scale:length/(d.value||1),
    svg:line+'<circle cx="'+b[0]+'" cy="'+b[1]+'" r="4" class="dq-dot"/>'+border([b,anchor])}
}
function selectField(u,key,bay,mode){
  const {q,model:m}=u,[name,a,b]=key.split('.')
  const rows=m.parts,byRole=(...roles)=>rows.filter(o=>roles.includes(o.role))
  const byBay=(role,i=bay)=>rows.filter(o=>o.role===role&&(role==='shelf'?q.rows||o.id.startsWith('R'+(i+1)+'.'):o.bay===i))
  const find=id=>rows.filter(o=>o.id===id)
  const one=(id,k)=>dimensions(u,id,{mode}).find(o=>o.key===k)
  let parts=[],dim,axis=2
  if(['boardDepth','thickness','board'].includes(name)){
    const id=key.slice(name.length+1)
    parts=find(id)
    dim=one(id,name==='boardDepth'?'depth':name==='thickness'?'thick':id.startsWith('R')?'level':'left')
  }else if(['h','w','d'].includes(name)){
    axis='whd'.indexOf(name)
    dim=one(rows.find(o=>['side','tabletop','wall'].includes(o.role))?.id,name)
    parts=byRole(...(name==='h'?['top','tabletop','lid']:name==='d'?['side','tabletop']:['top','bottom','tabletop']))
    if(!parts.length)parts=byRole('wall')
  }else if(['base','baseOn','hasBase','keepHeight','plinth','supports','baseDomino','baseToBottom'].includes(name)){
    parts=byRole('base')
    if(name==='base')dim=one(parts[0]?.id,'base')
    if(name==='plinth'&&['front','rear','left','right'].includes(a))parts=find('Z'+(['front','rear','left','right'].indexOf(a)+1))
    if(name==='supports'&&parts.some(o=>o.support))parts=parts.filter(o=>o.support)
    axis=1
  }else if(['back','backMode','backInset','backEnd','smart','offset','depth','bit','clearance','groove','hanging'].includes(name)){
    parts=byRole('back','cleat');if(name==='back')dim=one(parts[0]?.id,'back')
  }else if(name==='box'||name==='front'&&a==='sideH'){
    const i=name==='box'?+a:bay,key=name==='box'?b:'height'
    const role=key==='floorT'||key==='floorRise'?'drawerBottom':key==='innerT'?'drawerInner':key==='rearT'?'drawerBack':'drawerSide'
    parts=byBay(role,i)
    if(key==='height'||key==='depth')dim=one(parts[0]?.id,key==='height'?'side':'boxDepth')
    axis=key==='depth'?2:1
  }else if(['doors','front','grip','handle','frontT','drawerFrontT','gap','sliding','pose'].includes(name)){
    parts=name==='front'?byBay('door').concat(byBay('drawerFace')):byRole('drawerFace','door')
    if(name==='drawerFrontT')parts=byRole('drawerFace')
    if(name==='frontT')parts=byRole('door')
    if(name==='frontT'||name==='drawerFrontT')dim=one(parts[0]?.id,name)
  }else if(['n','shelves','rows','shelfLoad','load','fixed'].includes(name)){
    parts=name==='load'||name==='fixed'?byRole('shelf'):byBay('shelf',a===undefined?bay:+a)
    if(name==='shelfLoad')parts=parts.slice(+b,+b+1)
    axis=1
  }else if(['bays','band','columns'].includes(name)){parts=byRole('divider');axis=0}
  // Vani sul retro: il campo accende i pezzi dietro la schiena, anche visti dal fronte.
  else if(name==='rear'){
    const id=key.slice(11)
    parts=a==='board'?find(id):a==='shelves'?byRole('rearShelf').filter(o=>o.rearBay===+b):a==='width'?find('DT'+(+b+1)):byRole(a==='bays'?'rearDivider':'rearShelf','rearDivider')
    axis=a==='board'||a==='shelves'?1:0
  }
  else if(name==='topFit')parts=byRole('top')
  else if(name==='bottomFit')parts=byRole('bottom')
  else if(name==='floorSides')parts=byRole('side')
  else if(name==='table')parts=byRole(...(['width','legs','offset','apron','brace'].includes(a)?['leg','apron','foot']:['tabletop']))
  else if(name==='rise'||key==='module.rise'){
    parts=byRole('bottom','leg')
    dim=one(parts[0]?.id,'rise');axis=1
  }
  else if(name==='module'||['out','space','level'].includes(name))parts=byRole('side','bottom','top','base')
  else if(name==='t'){
    parts=byRole('side','top','bottom','shelf','divider','base','partition','rearDivider','rearShelf').filter(o=>o.t===q.t)
    dim=one(parts.find(o=>o.role==='side')?.id,'t')
  }else if(['volume','mat','grain','domino','method','mitresEnabled','mitre','fastening'].includes(name))parts=byRole('side','top','bottom','wall','tabletop')
  return {parts,dim,axis}
}
export function fieldGuide(u,key,bay,mode,frame){
  const {parts,dim,axis}=selectField(u,key,bay,mode)
  const ids=new Set(parts.map(o=>worldId(u,o.id)))
  const targets=frame.model.parts.filter(o=>ids.has(o.id))
  const span=dim&&dimensionSpan(u,frame.model,dim)
  const line=span&&lineGeometry(frame,span,dim)
  if(line?.short)line.svg=line.svg.replace('</g>','<text x="'+line.label[0]+'" y="'+(line.label[1]+4)+'" text-anchor="middle">'+fmt(dim.value)+' mm</text></g>')
  const side=dim&&['left','level','boxDepth'].includes(dim.key)?-1:1
  const normal=dim?.axis??axis
  const svg=targets.map(o=>outline(frame,o,normal,o.turned&&normal!==1?-side:side)).join('')+(line?.svg||'')
  return {svg,dim,ids,line,targets}
}
export function feedbackCaption(title,value,note=''){
  return '<strong>'+esc(title)+'</strong>'+(value?'<b>'+esc(value)+'</b>':'')+(note?'<small>'+esc(note)+'</small>':'')
}
export function guideName(key,dim,title,mode){
  if(dim&&['h','d'].includes(dim.key)&&mode==='shell')return dim.note
  return dim&&directionTitle[dim.key]||title
}

// Il percorso guidato dispone già di una bozza validata. Leggi la sua
// proiezione anche dopo ogni cambio di vista, senza costruire una seconda scena.
export function decisionGuide(host,fields,viewer,state){
  const layer=document.createElement('div')
  layer.className='direct-quote'
  layer.hidden=true
  layer.innerHTML='<svg class="dq-guide" aria-hidden="true"></svg><div class="dq-info" role="status"></div>'
  host.append(layer)
  const [lines,info]=layer.children
  function render(frame){
    const el=document.activeElement,{unit,bay,editor,error,baseline}=state()
    const key=fields.contains(el)&&el.dataset.decision
    layer.hidden=true
    if(!key||!unit||editor||frame.model!==unit.model&&!unit.id)return
    const {dim,svg,targets}=fieldGuide(unit,key,bay,'outer',frame)
    if(!targets.length&&!dim)return
    const value=el.matches('select')?el.selectedOptions[0]?.textContent:el.type==='checkbox'?(el.checked?'Sì':'No'):
      (el.value||el.placeholder)+' '+(el.closest('label')?.querySelector('small')?.textContent||'')
    const name=(dim&&targets.length===1?targets[0].id+' · ':'')+guideName(key,dim,fieldTitle(el),'outer')
    const prior=baseline?.modules?.[unit.index]?.q||baseline
    const delta=prior?.h?round(unit.q.h-prior.h):0
    const detail=error?'Ultima anteprima valida':
      key==='base'&&delta?'Altezza totale '+fmt(unit.q.h)+' mm ('+signed(delta)+' mm)':
      dim?.note||(targets.length<=4?targets.map(o=>o.id).join(' · '):targets.length+' pezzi')
    lines.innerHTML=svg
    const caption=feedbackCaption(name,dim?fmt(dim.value)+' mm':value,detail===name?'':detail)
    if(caption!==info.innerHTML)info.innerHTML=caption
    info.dataset.kind=error?'error':''
    layer.hidden=false
  }
  function refresh(){
    if(!fields.contains(document.activeElement)||!document.activeElement?.dataset.decision)return clear()
    viewer.measure?.(render)
  }
  function clear(){viewer.measure?.(null);layer.hidden=true}
  fields.addEventListener('focusin',refresh)
  fields.addEventListener('focusout',clear)
  return {refresh,dispose(){
    fields.removeEventListener('focusin',refresh)
    fields.removeEventListener('focusout',clear)
    clear();layer.remove()
  }}
}

// L'ingombro dei moduli trascinati dall'appoggio e la loro quota di
// partenza rimangono distinguibili dal pezzo su cui si sta intervenendo.
export function stackGuide({unit,source},draft,frame){
  if(!draft?.result)return ''
  return draft.result.units.map(u=>{
    const prior=source.units[u.index]
    if(u.index===unit.index||!prior||u.y===prior.y)return ''
    const z=u.z-draft.result.view.d+(u.side==='rear'?0:u.q.d)
    const point=(x,y)=>frame.point([x,y,z])
    const face=path([point(u.x,u.y),point(u.end,u.y),point(u.end,u.top),point(u.x,u.top)])+'Z'
    const old=path([point(u.x,prior.y),point(u.end,prior.y)])
    return '<g class="dq-follow" data-follow="'+esc(u.id)+'"><path d="'+face+'"/><path class="dq-origin" d="'+old+'"/></g>'
  }).join('')
}
