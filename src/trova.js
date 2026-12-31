import {fmt} from './misure.js'
import {esc} from './shop-dati.js'
import {icon} from './icons.js'
import {worldId} from './quote-modello.js'

// L'indice dura solo finché la finestra è aperta. Si compone con i valori
// e le etichette dei pannelli realmente disponibili per questo progetto.
const strip=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim()
const words=s=>strip(s).split(/[^a-z0-9]+/).filter(Boolean)
const single={ante:'anta',ripiani:'ripiano',mensole:'mensola',cassetti:'cassetto',sponde:'sponda',coste:'costa',spessori:'spessore',
  vani:'vano',pannelli:'pannello',profondo:'profondita',divisori:'divisorio',separatori:'separatore',altezze:'altezza',larghezze:'larghezza'}
const tokens=s=>words(s).map(w=>Object.hasOwn(single,w)?single[w]:w)
const roles={
  shelf:'mensola quota altezza fondo profondità arretramento rientro spessore',
  divider:'separatore strutturale luce larghezza vano sinistra spessore profondità',
  partition:'divisorio verticale interno rientro arretramento profondità sinistra spessore',
  drawerSide:'sponda costa cassetto altezza profondità',drawerFace:'cassetto spessore frontale',
  door:'anta battente spessore larghezza',base:'altezza zoccolo basamento',back:'retro schiena spessore'
}
const clues={
  w:'larghezza totale esterna',h:'altezza totale esterna',d:'profondità totale esterna',t:'spessore pannello cassa',
  base:'alzare piedistallo basamento',keepHeight:'fissa ingombro zoccolo',back:'retro fondo verticale',backMode:'montaggio schiena',
  'load.kg':'peso portata carico ripiano', 'load.limit':'flessione freccia curvatura', 'load.E':'rigidità elasticità',
  'stock.trim':'sfrido margine bordo',margin:'primo centro mortasa distanza bordo',
  'groove.offset':'rientro lembo retro', 'estimate.rate':'costo lavoro tariffa oraria'
}
export function partEntries(units){
  return units.flatMap(u=>u.model.parts.map(o=>{
    const code=worldId(u,o.id)
    return {code,title:o.name,hint:'Modello · '+o.size.map(fmt).join(' × ')+' mm',icon:'cube',
      extra:(roles[o.role]||'')+(o.role==='partition'&&u.q.bays[o.bay].doors?' nascosto dietro anta':''),
      part:o.id,role:o.role,index:u.index}
  }))
}
export function requestedMode(role,query){
  const has=s=>tokens(query).some(w=>w.startsWith(s))
  if(has('spess'))return ['side','top','bottom'].includes(role)?'t':role==='drawerFace'?'drawerFrontT':role==='door'?'frontT':'thick'
  if(role==='drawerSide')return has('prof')?'boxDepth':'side'
  if(role==='shelf'&&(has('quot')||has('alt')||has('fond')))return 'level'
  if(['divider','partition'].includes(role)&&(has('sini')||has('larg')||has('luce')))return 'left'
  if(has('prof')||has('rient')||has('arret'))return ['shelf','partition','divider'].includes(role)?'depth':'d'
  if(has('larg'))return role==='door'?'doorWidth':'w'
  if(has('alt'))return 'h'
}

export function matchEntries(items,query){
  const ask=tokens(query).filter(w=>!['di','del','della','le','dei','delle','il','la','da','dal'].includes(w))
  if(!ask.length)return items.filter(x=>x.quick)
  const exact=strip(query)
  const exactCode=items.find(entry=>entry.code&&strip(entry.code)===exact)
  if(exactCode)return [exactCode]
  const matches=[]
  for(const entry of items){
    const {title,code='',hint='',extra=''}=entry
    const name=strip(title),id=strip(code)
    const main=tokens(title+' '+code),other=tokens(hint+' '+extra)
    let weight=exact===name?110:id.startsWith(exact)?80:name.startsWith(exact)?48:0
    let visible=true
    for(const word of ask){
      if(main.includes(word))weight+=22
      else if(main.some(w=>w.startsWith(word)))weight+=13
      else if(other.some(w=>w.startsWith(word)))weight+=6
      else{visible=false;break}
    }
    if(visible)matches.push({entry,weight:weight+(entry.role?2:entry.quick?1:0)})
  }
  return matches.sort((a,b)=>b.weight-a.weight).map(x=>x.entry)
}

export function panelEntries(place,title,html){
  const fragment=document.createElement('template')
  fragment.innerHTML=html
  const fields=[]
  for(const el of fragment.content.querySelectorAll('[data-field]:not(:disabled)')){
    const field=el.dataset.field,key=field.replace(/^k\./,'')
    const name=el.getAttribute('aria-label')||el.closest('label')?.querySelector('span')?.textContent
    if(!name)continue
    const section=el.closest('details')?.querySelector('summary')?.textContent||el.closest('section')?.querySelector('[data-section]')?.textContent
    const unit=el.closest('label')?.querySelector('small')?.textContent
    const value=el.matches('select')?el.selectedOptions[0]?.textContent:el.type==='checkbox'?(el.checked?'Sì':'No'):el.value+(unit?' '+unit:'')
    const hint=[title,section].filter((x,i,a)=>x&&a.indexOf(x)===i).join(' · ')
    fields.push({place,field,title:name,hint,value,icon:'settings',extra:clues[key]||''})
  }
  return fields
}

export function focusControl(target){
  if(!target)return
  const header=target.closest('section')?.querySelector('[data-section][aria-expanded=false]')
  header?.click()
  for(let el=target.parentElement;el;el=el.parentElement)if(el.matches('details'))el.open=true
  target.focus({preventScroll:true})
  target.select?.()
  target.scrollIntoView({block:'nearest',inline:'nearest'})
}

export function finder({modal,entries,select}){
  modal('Cerca nel progetto','<div id="finder"><label>'+icon('search',21)+
    '<input id="findText" type="search" role="combobox" aria-label="Cerca pezzi, parametri e comandi" aria-expanded="true" aria-controls="findList" aria-autocomplete="list" placeholder="Pezzo, parametro o comando" autocomplete="off" spellcheck="false"></label>'+
    '<small role="status" id="findCount"></small><div id="findList" role="listbox" aria-label="Risultati"></div>'+
    '<div class="find-help">↑ ↓ per scegliere · Invio per aprire · Esc per chiudere</div></div>')
  const root=document.getElementById('finder'),input=root.querySelector('input'),list=root.querySelector('#findList')
  const rows=entries()
  let results,index
  function move(i){
    if(!results.length)return
    list.children[index]?.setAttribute('aria-selected','false')
    index=(i+results.length)%results.length
    const selected=list.children[index]
    selected.setAttribute('aria-selected','true')
    input.setAttribute('aria-activedescendant',selected.id)
    selected.scrollIntoView({block:'nearest'})
  }
  function show(){
    const matches=matchEntries(rows,input.value)
    results=matches.slice(0,60)
    index=0
    input.removeAttribute('aria-activedescendant')
    root.querySelector('#findCount').textContent=!input.value.trim()?'Accesso rapido':!matches.length?'Nessun risultato. Prova con un codice o una parola più breve.':
      matches.length>60?'Primi 60 di '+matches.length+' · Aggiungi una parola per restringere':matches.length+(matches.length===1?' risultato':' risultati')
    list.innerHTML=results.map(({title,hint,icon:symbol,code,value},i)=>'<div id="found-'+i+'" role="option" aria-selected="false" data-result="'+i+'">'+
      icon(symbol,19)+'<div><b>'+esc(title)+'</b><small>'+esc(hint)+'</small></div><span>'+esc(code||value||'')+'</span></div>').join('')
    list.scrollTop=0
    move(0)
  }
  function choose(i){
    const row=results[i]
    if(!row)return
    root.closest('dialog').close()
    select(row,requestedMode(row.role,input.value))
  }
  list.onclick=e=>{
    const hit=e.target.closest('[data-result]')
    if(hit){e.stopPropagation();choose(+hit.dataset.result)}
  }
  input.oninput=show
  input.onkeydown=e=>{
    if(e.isComposing)return
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();root.closest('dialog').close();return}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();move(index+(e.key==='ArrowDown'?1:-1))}
    if(e.key==='Enter'){e.preventDefault();if(!e.repeat)choose(index)}
  }
  show()
  input.focus()
}
