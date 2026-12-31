import {categories} from './progetti-ui.js'
import {catalogueItems,canVary,canExtend,extended,shuffled,extendSides} from './scelta-mobile.js'
import {previewContext} from './strumenti.js'
import {preview3D,movable} from './anteprima-mobile.js'
import {icon} from './icons.js'
import {esc} from './shop-dati.js'
import {fmt} from './misure.js'

export const brand=()=>document.getElementById('file').querySelector('svg').outerHTML
export const dimensions=q=>[q.w,q.h,q.d].map(fmt).join(' × ')+' mm'
export const tool=(id,title,symbol,attr='')=>'<button type="button" class="launchIcon" data-start="'+id+'" aria-label="'+esc(title)+'" title="'+esc(title)+'" '+attr+'>'+icon(symbol,20)+'</button>'
const byId=s=>document.getElementById(s)
export function chooseMobile(api,restore){
  const root=byId('chooseMobile'),items=catalogueItems()
  let family=restore?.family||api.family||'cabinet',item,file,ctx,open=false,choice=-1
  let renamed=!!restore?.renamed,initial,source,disposed=false
  root.innerHTML='<div class="launchHead"><div class="launchIdentity">'+brand()+'<h1 id="chooseTitle">Scegli mobile</h1></div>'+
    '<div class="launchTools"><button type="button" data-start="load">'+icon('folder')+'Apri file</button>'+
    '<button type="button" data-start="manage">'+icon('save')+'File e cronologia</button>'+
    tool('exit','Torna al progetto aperto','close')+'</div></div>'+
    '<div class="chooseBody"><div class="chooseName"><label for="startName">Nome progetto</label>'+
    '<input id="startName" autocomplete="off" maxlength="72" required placeholder="Dai un nome al progetto">'+
    '<h2>Famiglia</h2><div class="chooseFamily" role="group" aria-label="Famiglia del mobile">'+
    categories.map(([key,name,symbol])=>'<button type="button" data-family="'+key+'">'+icon(symbol,23)+'<span>'+esc(name)+'</span>'+icon('right',17)+'</button>').join('')+'</div>'+
    '<div class="chooseResume"><span>Progetto aperto</span><button type="button" data-start="exit"><b>'+esc(api.currentName)+'</b>'+icon('next',17)+'</button></div></div>'+
    '<div class="chooseItems"><div class="chooseFilter"><input id="startSearch" type="search" autocomplete="off" placeholder="Cerca un modello" aria-label="Cerca tra i modelli della famiglia"></div>'+
    '<div id="startItems" role="group" aria-label="Modelli disponibili"></div></div>'+
    '<div class="chooseStage"><div class="chooseControls">'+
    '<button type="button" role="switch" data-start="extend"><i></i>Fianchi a terra</button>'+
    '<button type="button" data-start="random" title="Prova un’altra combinazione di ante e cassetti">'+icon('random')+'Casuale</button>'+
    '<button type="button" data-start="open"></button>'+tool('reset','Ripristina modello e vista iniziali','reset')+'</div>'+
    '<div id="startCanvas" class="furniturePreview"></div><div class="chooseCaption"><div><h2 id="itemName"></h2><div id="itemDetails"></div></div><div id="startSize"></div></div>'+
    '<div class="chooseFoot"><p id="startMessage" role="status" aria-live="polite"></p>'+
    '<div class="chooseActions"><button type="button" data-start="design" class="launchPrimary"><span>Progetta</span>'+icon('next',20)+'</button>'+
    '<button type="button" data-start="adapt" class="launchOutline"><span>Adatta</span>'+icon('cube',20)+'</button></div></div></div></div>'
  const name=byId('startName'),search=byId('startSearch'),list=byId('startItems'),message=byId('startMessage')
  const button=s=>root.querySelector('[data-start="'+s+'"]')
  const preview=preview3D(byId('startCanvas'))
  function hint(error=''){
    message.toggleAttribute('data-error',!!error)
    message.textContent=error||(ctx?.combined?'Progetta passo per passo o adatta direttamente il modello 3D.':'Il modello si apre con il percorso accanto. Ogni fase resta modificabile.')
  }
  function confirmLabel(){
    const valid=!!name.value.trim()
    name.setAttribute('aria-invalid',String(!valid))
    for(const id of ['design','adapt'])button(id).disabled=!valid||!ctx
    hint(valid?'':'Inserisci il nome del progetto.')
  }
  function opening(){
    button('open').innerHTML=icon('doors')+(open?'Chiudi':'Apri')
    button('open').setAttribute('aria-pressed',String(open))
    button('open').disabled=!movable(ctx.model)
    button('open').title=button('open').disabled?'Questo modello non ha parti apribili.':(open?'Chiudi':'Apri')+' le parti mobili'
  }
  function refresh(next,reset=false){
    const context=previewContext(next)
    file=context.file
    ctx=context
    if(!movable(ctx.model))open=false
    preview.update(ctx,open,reset?'iso':undefined)
    button('extend').disabled=!canExtend(file)
    button('extend').setAttribute('aria-checked',String(extended(file)))
    button('extend').title=canExtend(file)?'Porta i fianchi a pavimento'+(!ctx.combined&&!initial.base?' con uno zoccolo da 80 mm':''):'Disponibile sui mobili con zoccolo'
    button('random').disabled=!canVary(file)
    opening()
    const info=[]
    if(ctx.combined)info.push(file.modules.length+' moduli')
    const doors=ctx.model.parts.filter(o=>o.role==='door').length,n=ctx.model.drawers?.length||0
    if(doors)info.push(doors===1?'1 anta':doors+' ante')
    if(n)info.push(n===1?'1 cassetto':n+' cassetti')
    if(!ctx.combined&&file.base)info.push('Zoccolo '+fmt(file.base)+' mm')
    byId('itemName').textContent=item.name
    byId('itemDetails').textContent=info.join(' · ')||item.hint||'Trascina per ruotare il modello.'
    byId('startSize').textContent=dimensions(ctx.view)
    button('adapt').hidden=!ctx.combined
    confirmLabel()
  }
  function select(target,previous){
    item=target
    initial=item.create(api.current)
    if(!initial.family&&!initial.order)initial.fastening??=initial.method==='none'?'manual':'domino'
    open=previous?.open??false
    choice=previous?.choice??-1
    source=previous?.source||initial
    if(!renamed)name.value=item.name
    for(const b of list.querySelectorAll('[data-item]'))b.setAttribute('aria-pressed',String(b.dataset.item===item.id))
    try{refresh(previous?.file||initial,true)}
    catch(e){ctx=null;confirmLabel();hint(e.message)}
  }
  function catalogue(reset=false){
    const filter=search.value.toLocaleLowerCase('it').trim()
    const filtered=items.filter(o=>o.family===family&&(!filter||(o.section+' '+o.name+' '+o.hint).toLocaleLowerCase('it').includes(filter)))
    let last=''
    list.innerHTML=filtered.map(o=>{
      const heading=last===o.section?'':'<h2>'+esc(o.section)+'</h2>'
      last=o.section
      return heading+'<button type="button" data-item="'+o.id+'" aria-pressed="'+(o===item)+'"><span>'+esc(o.name)+'</span>'+icon('check',17)+'</button>'
    }).join('')||'<p>Nessun modello trovato in questa famiglia.</p>'
    list.scrollTop=0
    for(const el of root.querySelectorAll('[data-family]'))el.setAttribute('aria-pressed',String(el.dataset.family===family))
    if(reset)select(filtered[0])
  }
  function dispose(){
    if(disposed)return
    disposed=true
    preview.dispose()
    root.removeEventListener('close',dispose)
    root.onclick=null
    root.replaceChildren()
  }
  function close(){
    root.close()
    dispose()
  }
  function launch(guided){
    if(!ctx||!name.value.trim()){name.focus();confirmLabel();return}
    const saved={family,choice,open,source,item:item.id,renamed,name:name.value,file,filter:search.value}
    const draft={...structuredClone(file),name:name.value.trim()}
    close()
    if(guided)api.design(draft,()=>chooseMobile(api,saved))
    else api.adapt(draft)
  }
  root.onclick=e=>{
    const target=e.target.closest('button')
    if(!target||target.disabled)return
    const key=target.dataset
    try{
      if(key.family){
        if(key.family!==family){family=key.family;search.value='';catalogue(true)}
        return
      }
      if(key.item)return select(items.find(o=>o.id===key.item))
      switch(key.start){
        case 'load':close();api.load();break
        case 'manage':close();api.manage();break
        case 'exit':close();break
        case 'reset':select(item);break
        case 'random':{
          const result=shuffled(file,choice)
          refresh(result.file)
          choice=result.choice
          break
        }
        case 'open':open=!open;preview.show(open);opening();break
        case 'extend':{
          const active=extended(file),next=extendSides(file,!active)
          if(active&&!file.modules&&!initial.base){next.base=0;next.floorSides=false}
          refresh(next)
          break
        }
        case 'design':launch(true);break
        case 'adapt':launch(false);break
      }
    }catch(err){hint(err.message)}
  }
  root.addEventListener('close',dispose)
  name.oninput=()=>{renamed=true;confirmLabel()}
  name.onfocus=()=>name.select()
  search.oninput=()=>catalogue()
  if(restore){name.value=restore.name;search.value=restore.filter}
  catalogue()
  root.showModal()
  select(items.find(o=>o.id===restore?.item)||items.find(o=>o.family===family),restore)
  if(restore)list.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'})
}
