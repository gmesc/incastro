import {mitreOptions,completeCorners,validateEdges} from './coste.js'
import {makeFamily,solidWoods,legTypes,jointTypes,fixTypes,familyCaption,movementText} from './famiglie.js'
import {volumeProject,tableProject} from './mobile.js'
import {esc} from './shop-dati.js'
import {icon} from './icons.js'

export const categories=[
  ['volume','Volumi','box'],['cabinet','Armadi e scaffali','layers'],
  ['kitchen','Moduli cucina','kitchen'],['table','Tavoli','technical']
]
export const families=(selected,{act,multi})=>'<div class="projectKinds" role="group" aria-label="Categorie di progetto">'+
  multi(categories,([key,label,symbol])=>act('chooseFamily',label,symbol,'','type="button" data-family="'+key+'" aria-pressed="'+(key===selected)+'"'))+'</div>'
export const volumes=[
  ['Piedistallo passante','4 facce · aperto sopra e sotto',4,'top',false],
  ['Piedistallo','5 facce · aperto sotto',5,'bottom',false],
  ['Contenitore','5 facce · aperto sopra',5,'top',false],
  ['Con coperchio','6 facce · coperchio rimovibile',6,'top',true],
  ['Volume chiuso','6 facce · cielo fisso',6,'top',false]
]
export function createFamily(current,group,id){
  if(group==='volume')return volumeProject(current,...volumes[+id].slice(2))
  if(group==='table')return tableProject(current,id)
  throw Error('Seleziona una categoria del progetto.')
}

// Assonometria delle stesse parti usate nel modello. Il coperchio è sollevato
// nella miniatura per distinguere il contenitore dal volume chiuso.
export function thumbnail(p){
  const parts=[]
  makeFamily(p,(id,name,role,x,y,z,sx,sy,sz)=>{
    const o={x,y:y+(role==='lid'?p.h*.24:0),z,sx,sy,sz,role}
    parts.push(o);return o
  })
  const project=([x,y,z])=>[x+.61*z,-y+.31*z-.17*x]
  const polys=[]
  for(const o of parts){
    const {x,y,z,sx,sy,sz}=o
    const corners=Array.from({length:8},(_,n)=>[x+(n&1?sx:0),y+(n&2?sy:0),z+(n&4?sz:0)])
    for(const [idx,color] of [[[0,4,6,2],'#bfd4dd'],[[4,5,7,6],'#e6f0f3'],[[2,3,7,6],'#fff']]){
      const points=idx.map(i=>corners[i])
      const depth=points.reduce((sum,[x,y,z])=>sum-.61*x+.41*y+z,0)
      polys.push({points:points.map(project),depth,color:o.role==='lid'?'#9dd8f5':color})
    }
  }
  const all=polys.flatMap(t=>t.points)
  const low=k=>Math.min(...all.map(q=>q[k])),size=k=>Math.max(...all.map(q=>q[k]))-low(k)
  const s=Math.min(110/size(0),74/size(1))
  const xy=([x,y])=>[(60+s*(x-low(0)-size(0)/2)).toFixed(2),(40+s*(y-low(1)-size(1)/2)).toFixed(2)].join(',')
  return '<svg aria-hidden="true" viewBox="0 0 120 80" stroke="#274a61" stroke-width=".76" stroke-linejoin="round">'+
    polys.sort((a,b)=>a.depth-b.depth).map(o=>'<polygon fill="'+o.color+'" points="'+o.points.map(xy).join(' ')+'"/>').join('')+'</svg>'
}
export function gallery(p,group,{act,multi,dims}){
  const card=(id,name,note)=>{
    const q=createFamily(p,group,id)
    return act('familyNew',thumbnail(q)+'<b>'+name+'</b><small>'+(note||dims(q.w,q.h,q.d)+' mm')+'</small>','','template',
      'data-group-id="'+group+'" data-template="'+id+'"')
  }
  if(group==='volume')return multi(volumes,([name,note],i)=>card(i,name,note))
  if(group==='table')return multi(Object.entries(legTypes),([k,label])=>card(k,label))
  return act('kitchen',icon('technical',48)+'<b>Modulo singolo</b><small>Misure personalizzate</small>','','template')+
    act('toKitchen',icon('kitchen',48)+'<b>Composizione cucina</b><small>Moduli, incassi e piani</small>','','template')
}

export function familyFields(p,{field,select,section,toggle,act}){
  const note='<p class="note">'+familyCaption(p)+'</p>'
  if(p.family==='volume'){
    const {faces,opening,lid}=p.volume
    return section('',select('volume.faces','Numero di facce',faces,[[4,'4 · passante'],[5,'5 · aperto'],[6,'6 · chiuso']])+
      (faces===5?select('volume.opening','Apertura',opening,[['top','Sopra'],['bottom','Sotto']]):'')+
      toggle('volume.lid','Coperchio rimovibile',lid)+note+
      '<p class="note">Il coperchio conta come faccia e rientra nell’altezza totale. Puoi toglierlo scegliendo l’apertura sopra.</p>')
  }
  const v=p.table,solid=v.top==='solid'
  return section('',select('table.legs','Gambe',v.legs,Object.entries(legTypes))+
    field('table.inset','Sbalzo del piano',v.inset)+
    (v.legs!=='spalle'?field('table.width',v.legs==='cavalletto'?'Larghezza pattino':'Larghezza gamba',v.width):'')+
    field('table.apron','Altezza fasce',v.apron)+
    toggle('table.brackets','Squadre sulle fasce',v.brackets)+toggle('table.feet','Piedini regolabili',v.feet)+
    (v.feet?'<p class="note">Piedini in distinta. Compensa separatamente la loro altezza di posa.</p>':'')+note)+
    section('',select('table.top','Piano',v.top,[['panel','Pannello'],['solid','Massello']])+
      field('table.topT','Spessore piano',v.topT)+
      (solid?select('table.wood','Essenza di base',v.wood,Object.entries(solidWoods))+
        field('table.boards','Numero di tavole',v.boards,'','pz')+
        select('table.joining','Unione tavole',v.joining,Object.entries(jointTypes))+
        (v.joining!=='colla'?field('table.aligners','Riferimenti per giunto',v.aligners,'','pz'):'')+
        field('table.movement','Movimento previsto',v.movement||0)+field('table.travel','Corsa utile fissaggi',v.travel)+
        '<p class="note">Indica l’escursione totale trasversale in mm sullo stesso riferimento. Zero significa dato da verificare.</p>':'')+
      select('table.fixing','Fissaggio piano',v.fixing,Object.entries(fixTypes))+
      field('table.fasteners','Numero di fissaggi',v.fasteners,'','pz')+
      '<p class="note">'+movementText(p)+'</p>'+act('tableShop','Ferramenta per tavoli','fittings','link'))
}
export function changeFamily(next,field,value){
  const [group,key]=field.split('.')
  if(group==='volume'){
    const v=next.volume
    if(key==='faces'){
      v.faces=Number(value)
      if(v.faces===4||v.faces===5&&v.opening==='top')v.lid=false
    }
    if(key==='opening'){
      v.opening=value
      if(value==='top')v.lid=false
    }
    if(key==='lid'){
      v.lid=value
      if(value&&v.faces===4){v.faces=5;v.opening='bottom'}
      else if(value&&v.faces===5&&v.opening==='top')v.faces=6
    }
  }else if(group==='table'){
    if(key==='legs'&&next.name==='Tavolo · '+legTypes[next.table.legs])next.name='Tavolo · '+legTypes[value]
    next.table[key]=value
  }
}
export function edgeFields(p,{toggle,act},prefix=''){
  const options=mitreOptions(p)
  if(!options.length)return ''
  const count=p.mitres?.length||0
  return '<div class="edgeFields">'+toggle(prefix+'mitresEnabled','Coste con taglio a 45°',!!count)+
    act(prefix?'kEditEdges':'editEdges','Scegli i lati'+(count?' · '+count+' di '+options.length:''),'edit','link')+
    (count?'<p class="note">Quote sulle punte lunghe. Sulle coste inclinate verifica i rinforzi. Le mortase diritte restano sui giunti a squadra.</p>':'')+'</div>'
}

export function edgeDialog(p,modal,update){
  const options=mitreOptions(p)
  const groups=new Map()
  for(const o of options){
    const label=o.group?'Gamba '+o.group:o.a?.role==='base'?'Zoccolo indipendente':o.free?'Coste libere · smusso inferiore':'Spigoli da giuntare'
    if(!groups.has(label))groups.set(label,[])
    groups.get(label).push(o)
  }
  const item=o=>'<label><input type="checkbox" name="edges" value="'+o.key+'" '+(p.mitres?.includes(o.key)?'checked':'')+'>'+
    '<span>'+esc(o.label)+(o.free?'':'<small>'+o.a.id+' ↔ '+o.b.id+'</small>')+'</span></label>'
  modal('Coste con taglio a 45°','<form id="edgeForm"><p>Seleziona gli spigoli. Su ogni giunzione vengono tagliate entrambe le coste. Le quote esterne restano invariate.</p>'+
    '<div class="filebuttons"><button type="button" class="link" data-all>Tutte</button><button type="button" class="link" data-none>Nessuna</button></div>'+
    [...groups].map(([label,list])=>'<fieldset><legend>'+label+'</legend><div>'+list.map(item).join('')+'</div></fieldset>').join('')+
    '<p role="status"></p><div class="filebuttons"><button hidden type="button" data-complete class="outline">Completa vertici</button>'+
    '<button class="primary" type="submit">Applica alle coste</button></div></form>')
  const form=document.getElementById('edgeForm'),boxes=Array.from(form.querySelectorAll('input'))
  const read=()=>boxes.filter(o=>o.checked).map(o=>o.value)
  const complete=form.querySelector('[data-complete]')
  const refresh=()=>{
    const selected=read(),extra=completeCorners(p,selected).length-selected.length
    complete.hidden=!extra
    complete.textContent='Completa vertici · +'+extra
    const msg=form.querySelector('[role=status]'),save=form.querySelector('button[type=submit]')
    try{
      validateEdges({...p,mitres:selected})
      msg.textContent=selected.length?'Selezione · '+selected.length+' su '+options.length+'. Controlla i tagli su scarto e pianifica gli eventuali rinforzi.':'Tutte le coste saranno a squadra.'
      save.disabled=false
    }catch(err){msg.textContent=err.message;save.disabled=true}
  }
  const choose=keys=>{boxes.forEach(b=>b.checked=keys.includes(b.value));refresh()}
  form.querySelector('[data-all]').onclick=()=>choose(options.map(o=>o.key))
  form.querySelector('[data-none]').onclick=()=>choose([])
  complete.onclick=()=>choose(completeCorners(p,read()))
  form.onchange=refresh
  form.onsubmit=e=>{
    e.preventDefault()
    if(update({...p,mitres:read()}))form.closest('dialog').close()
  }
  refresh()
}
