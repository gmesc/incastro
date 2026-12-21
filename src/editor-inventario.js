import {esc} from './shop-dati.js'
import {options} from './shop-schede.js'
import {fmt} from './misure.js'
import {icon} from './icons.js'
import {whenClosed} from './runtime/dialog.js'
import {readNum} from './quoteprofilo.js'
import {articleWithProfile,profileTemplate,shopProfile,fittingTypes,fittingUnits,fittingName} from './inventario-ferramenta.js'
import {technicalForm,readTechnical,fieldGroups,lockAutomatic} from './quote-inventario.js'
import {templatesFor,templateTitle} from './dime-ferramenta.js'
import {readingPanel} from './quote-lette.js'
import {drawingAccept,tracePanel,tracing} from './ricalco-ferramenta.js'

const types=[['hinge','Cerniera a tazza'],['guide','Guida laterale'],['hidden','Guida a scomparsa'],['hanger','Attaccaglia per pensile'],['rail','Binario per pensile']]
const actual=k=>k==='hidden'?'guide':k
const templateName=p=>p.hidden?'hidden':p.type
const input=(k,title,value='',len=78,opts='')=>'<label>'+title+'<input name="'+k+'" type="text" maxlength="'+len+
  '" value="'+esc(value)+'" '+opts+'></label>'
const pages=[['product','Articolo'],['drawing','Dima e ricalco','Disegno'],['points','Misure'],['read','Quote lette','Lettura'],['specs','Specifiche tecniche','Specifiche']]
const shortcut=(key,title,pic)=>'<button type="button" data-fit="'+key+'" aria-label="'+title+'" title="'+title+'">'+icon(pic,17)+'</button>'
function productForm(a,p){
  const kinds=a?types.filter(([k])=>actual(k)===p.type):types
  const code=a?.raw.codice_produttore_mpn||a?.raw.numero_catalogo||''
  return '<div class="fitProduct"><div class="fitGrid">'+
    '<label>Tipo di ferramenta<select name="family"'+(kinds.length<2?' disabled':'')+'>'+options(kinds,templateName(p))+'</select></label>'+
    input('product','Nome del prodotto',a?.name,160,'required placeholder="Es. Cerniera a tazza 110°"')+
    input('maker','Produttore',a?.maker==='Non indicato'?'':a?.maker)+input('code','Codice articolo',code)+
    input('price','Costo con IVA · CHF',a?.cost!=null?fmt(a.cost):'',14,'inputmode="decimal" placeholder="Su richiesta"')+
    input('unit','Unità di vendita',a?.unit||fittingUnits[p.type],110)+
    '<label class="fitLong">Note tecniche<textarea name="note" maxlength="1000" placeholder="Riferimento della scheda, revisione o note di montaggio">'+
    esc(a?.raw.note_ferramenta)+'</textarea></label></div>'+
    '<div class="fitStart"><div><h3 data-family-title></h3><p data-templates></p></div>'+
    '<button type="button" class="fitDrop" data-fit="load">'+icon('folder',24)+
    '<b>Apri PDF o scansione</b><span>Trascina qui un PDF, PNG, JPEG o WebP fino a 32 MB.</span></button>'+
    '<button type="button" class="outline" data-fit="draw">'+icon('ruler',17)+'Inserisci le quote sulla dima</button>'+
    '<p>Il disegno resta sul dispositivo. Lo Shop conserva solo la scheda e le misure salvate.</p></div></div>'
}
function content(items,a,p){
  const list=[['','Nuovo articolo'],...items.map(r=>[r.id,[r.maker,r.code!==r.id?r.code:'',r.name].filter(Boolean).join(' · ')])]
  return '<form id="fittingEditor" autocomplete="off" novalidate><div class="fitHeader">'+
    '<select name="inventory" aria-label="Articolo dello Shop">'+options(list,a?.id||'')+'</select>'+
    '<div class="fitTabs" role="group" aria-label="Editor ferramenta">'+pages.map(([k,t,short])=>
      '<button type="button" data-fit-tab="'+k+'"'+(k==='read'?' hidden':'')+'>'+
      (short?'<span class="fitFull">'+t+'</span><span class="fitShort">'+short+'</span>':t)+'</button>').join('')+'</div>'+
    '<div class="fitUndo">'+shortcut('undo','Annulla la modifica alla dima','undo')+shortcut('redo','Ripeti la modifica alla dima','redo')+'</div></div>'+
    '<input type="file" hidden data-source accept="'+drawingAccept+'">'+
    '<section data-fit-pane="product">'+productForm(a,p)+'</section>'+
    '<section data-fit-pane="drawing" hidden>'+tracePanel()+'</section>'+
    '<section data-fit-pane="read" hidden>'+readingPanel()+'</section>'+
    '<section data-fit-pane="specs" hidden></section>'+
    '<div class="pathActions"><label class="pickCheck"><input type="checkbox" name="verified"'+
      (a?.raw.profilo_incastro&&!a.raw.profilo_da_verificare?' checked':'')+'>Quote verificate</label>'+
    '<div role="status" aria-live="polite"></div>'+
    '<button type="button" class="link" data-fit="cancel">Annulla</button><button type="submit" class="primary">Salva nello Shop</button></div>'+
    '<div class="fitDiscard" hidden><b>Scartare le modifiche non salvate?</b><button type="button" class="link" data-fit="stay">Continua a modificare</button>'+
    '<button type="button" class="outline" data-fit="discard">Scarta</button></div></form>'
}

export function editInventory(api,existing=null){
  const {modal,library,refresh,notify}=api
  const items=library.rows.filter(r=>Object.hasOwn(fittingTypes,r.kind)).sort((a,b)=>
    (a.maker+' '+a.name).localeCompare(b.maker+' '+b.name,'it',{numeric:true}))
  let profile=existing?shopProfile(existing):profileTemplate('hinge'),active='product',technical=false,dirty=false,proceed,group=0
  const past=[],future=[]
  modal('Editor ferramenta',content(items,existing,profile))
  const form=document.getElementById('fittingEditor'),dialog=form.closest('dialog')
  const narrow=matchMedia('(max-width:600px)')
  // Sul telefono la dima e le misure usano gli stessi dati.
  // Cambiare vista non deve confermare un foro ancora incompleto.
  const resize=()=>{if(!narrow.matches&&active==='points'){active='drawing';display()}}
  narrow.addEventListener('change',resize)
  whenClosed(form,()=>narrow.removeEventListener('change',resize))
  const isDrawing=k=>k==='drawing'||k==='points'
  const field=k=>form.elements.namedItem(k),get=k=>field(k).value
  const find=k=>form.querySelector('[data-fit="'+k+'"]'),pane=k=>form.querySelector('[data-fit-pane="'+k+'"]')
  const read=form.querySelector('[data-fit-tab=read]'),file=form.querySelector('[data-source]'),status=form.querySelector('.pathActions [role=status]')
  if(!document.getElementById('pdf-modules')){
    file.accept='.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp'
    find('load').querySelector('b').textContent='Apri una scansione'
    find('load').querySelector('span').textContent='PNG, JPEG o WebP. PDF e OCR sono disponibili nell’edizione completa.'
  }
  const message=(s,bad=false)=>{status.textContent=s;status.classList.toggle('bad',bad)}
  const error=s=>message(s,true)
  const explain=()=>message(field('verified').checked?'Profilo controllato. Le modifiche non aggiornano i progetti già salvati.':
    'Salvataggio come bozza. Controlla le quote di esempio sulla scheda del produttore.')
  function header(){
    field('family').value=templateName(profile)
    form.querySelector('[data-family-title]').textContent=fittingName(profile)
    form.querySelector('[data-templates]').textContent=templatesFor(profile).map(templateTitle).join(' · ')
    find('undo').disabled=!past.length;find('redo').disabled=!future.length
  }
  function writeTech(){
    group=Math.min(group,fieldGroups(profile).length-1)
    pane('specs').innerHTML=technicalForm(profile,group)
    lockAutomatic(form)
    technical=false
  }
  function replace(next,journal=true){
    if(journal&&JSON.stringify(next)===JSON.stringify(profile))return
    if(journal){past.push(profile);if(past.length>80)past.shift();future.length=0}
    const oldUnit=fittingUnits[profile.type]
    if(get('unit')===oldUnit)field('unit').value=fittingUnits[next.type]
    profile=next;dirty=true;field('verified').checked=false
    writeTech();header()
  }
  function commit(){
    if(isDrawing(active)&&!trace.commit())return false
    if(technical){
      try{
        const next=readTechnical(form,profile)
        replace(next)
        technical=false
        trace.reload()
      }catch(e){error(e.message);return false}
    }
    return true
  }
  function activate(name){
    if(name===active)return
    const sameDrawing=isDrawing(active)&&isDrawing(name)
    if(!sameDrawing&&!commit())return
    active=name
    display()
    if(!sameDrawing)explain()
  }
  function display(){
    for(const tab of form.querySelectorAll('[data-fit-tab]'))tab.setAttribute('aria-pressed',String(tab.dataset.fitTab===active))
    for(const el of form.querySelectorAll('[data-fit-pane]'))el.hidden=el.dataset.fitPane!==(active==='points'?'drawing':active)
    form.dataset.view=active
    form.parentElement.scrollTop=0
    if(active==='drawing')trace.redraw()
  }
  const trace=tracing(form,{
    profile:()=>profile,replace,message,error,
    chooseFile:()=>file.click(),switchToTrace:()=>activate('drawing'),
    proposals:n=>{read.querySelector('.fitFull').textContent='Quote lette'+(n?' · '+n:'')},
    source(yes){
      read.hidden=!yes||!document.getElementById('ocr-worker')
      if(yes&&narrow.matches&&active==='drawing')activate('points')
    },
    transferred(keys){
      group=fieldGroups(profile).findIndex(([,ks])=>ks.includes(keys[0]))
      if(group<0)group=0
      writeTech();trace.reload();activate('specs')
      message(keys.length===1?'Una quota trasferita. Controlla il risultato.':keys.length+' quote trasferite. Controlla il risultato.')
    }
  })
  function history(back){
    const from=back?past:future,to=back?future:past
    if(!commit()||!from.length)return
    const prev=from.pop(),reset=templateName(prev)!==templateName(profile)
    to.push(profile)
    replace(prev,false)
    trace.reload(reset)
    message(back?'Modifica tecnica annullata.':'Modifica tecnica ripetuta.')
  }
  function changeType(next){
    const type=actual(next)
    if(templateName(profile)===next)return
    const replacement=profileTemplate(type,next==='hidden')
    if(type===profile.type){
      replacement.spec=structuredClone(profile.spec)
      for(const k of Object.keys(replacement.values))if(Object.hasOwn(profile.values,k))replacement.values[k]=profile.values[k]
    }
    group=0
    replace(replacement);trace.reload(true);explain()
  }
  const discard=form.querySelector('.fitDiscard'),actions=form.querySelector('.pathActions')
  const close=()=>dialog.close()
  function guard(callback){
    if(!dirty&&!trace.pending)return callback()
    proceed=callback
    discard.hidden=false;actions.hidden=true
    find('stay').focus()
  }
  function stay(){
    proceed=null;actions.hidden=false;discard.hidden=true
  }
  const cancel=e=>{
    if(!form.isConnected)return
    e?.preventDefault()
    if(proceed)stay()
    else guard(close)
  }
  const closeButton=dialog.querySelector('.modalhead [data-act=close]')
  closeButton.removeAttribute('data-act')
  closeButton.onclick=cancel
  dialog.addEventListener('cancel',cancel)
  whenClosed(form,()=>dialog.removeEventListener('cancel',cancel))
  form.oninput=e=>{
    if(proceed)stay()
    const el=e.target
    if(el.closest('[data-fit-pane=product]')||el.hasAttribute('data-technical')){
      dirty=true
      if(el.hasAttribute('data-technical')){if(el.name.endsWith('Holes'))lockAutomatic(form);technical=true;field('verified').checked=false;explain()}
      if(['product','maker','code'].includes(el.name)&&field('verified').checked){field('verified').checked=false;explain()}
    }
    if(el.name==='verified'){
      const checked=el.checked
      if(!commit()){el.checked=false;return}
      el.checked=checked;dirty=true;explain()
    }
  }
  form.onchange=e=>{
    const el=e.target
    if(el.name==='inventory'){
      const target=items.find(a=>a.id===el.value)
      el.value=existing?.id||''
      if(target?.id!==existing?.id)guard(()=>editInventory(api,target))
    }
    if(el.name==='family')changeType(el.value)
  }
  file.onchange=()=>{const f=file.files[0];file.value='';if(f&&commit())trace.open(f)}
  form.ondragover=e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault()}
  form.ondrop=e=>{
    e.preventDefault()
    if(commit())trace.open(e.dataTransfer.files[0])
  }
  form.onclick=e=>{
    if(proceed&&!discard.contains(e.target))stay()
    const b=e.target.closest('button')
    if(!b)return
    if(b.dataset.fitTab)return activate(b.dataset.fitTab)
    if(b.hasAttribute('data-fit-group')){
      group=+b.dataset.fitGroup
      for(const el of form.querySelectorAll('[data-fit-group]'))el.setAttribute('aria-pressed',String(+el.dataset.fitGroup===group))
      for(const el of form.querySelectorAll('[data-spec-group]'))el.hidden=+el.dataset.specGroup!==group
      return
    }
    switch(b.dataset.fit){
      case 'load':file.click();break
      case 'draw':activate('drawing');break
      case 'undo':history(true);break
      case 'redo':history(false);break
      case 'cancel':cancel();break
      case 'stay':stay();break
      case 'discard':{const cb=proceed;stay();cb?.();break}
    }
  }
  form.onsubmit=e=>{
    e.preventDefault()
    if(proceed||!commit())return
    const name=get('product').trim(),price=get('price').trim()?readNum(get('price')):null
    if(!name||price!==null&&(!Number.isFinite(price)||price<0)){
      activate('product')
      error(name?'Indica un prezzo valido in CHF.':'Indica il nome del prodotto.')
      field(name?'price':'product').focus()
      return
    }
    try{
      const item=articleWithProfile(existing,{name,price,maker:get('maker'),code:get('code'),unit:get('unit'),
        note:get('note'),checked:field('verified').checked},profile)
      library.merge([item])
      close();refresh(item.id,true)
      notify(item.raw.profilo_da_verificare?'Bozza salvata nello Shop. Quote da verificare.':'Scheda tecnica salvata nello Shop.')
    }catch(e){error(e.message)}
  }
  header();writeTech();display();explain()
}
