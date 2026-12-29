import {esc} from './shop-dati.js'
import {fmt} from './misure.js'
export const join=(list,fn)=>list.map(fn).join('')
export const button=(key,title,cls='outline',attrs='')=>`<button type="button" data-ix="${esc(key)}" class="${cls}" ${attrs}>${esc(title)}</button>`
export const press=(key,title,active)=>button(key,title,'outline','aria-pressed="'+!!active+'"')
export const num=(key,label,value,unit='mm')=>`<label>${esc(label)}<span class="ix-val"><input data-n name="${esc(key)}" type="text" inputmode="decimal" value="${fmt(value)}" autocomplete="off" required>${unit?'<small>'+esc(unit)+'</small>':''}</span></label>`
export const input=(key,label,value,len=64)=>`<label>${esc(label)}<input name="${esc(key)}" maxlength="${len}" type="text" value="${esc(value)}" required></label>`
export const pick=(key,label,value,items)=>`<label>${esc(label)}<select name="${esc(key)}">${join(items,([k,v])=>`<option value="${esc(k)}" ${String(k)===String(value)?'selected':''}>${esc(v)}</option>`)}</select></label>`
export const check=(key,label,value)=>`<label class="ix-check"><input name="${esc(key)}" type="checkbox" ${value?'checked':''}><span>${esc(label)}</span></label>`
export const grid=(html,n=3)=>`<div class="ix-grid" style="--cols:${n}">${html}</div>`
export const row=html=>'<div class="ix-row">'+html+'</div>'
export const bar=html=>'<div class="ix-bar">'+html+'</div>'
export const notice=(msg,red=false)=>'<p class="ix-note'+(red?' ix-warn':'')+'">'+esc(msg)+'</p>'
export const table=(titles,rows)=>`<div class="ix-table"><table><thead><tr>${join(titles,a=>'<th>'+esc(a)+'</th>')}</tr></thead><tbody>${join(rows,r=>'<tr>'+join(r,v=>'<td>'+esc(v)+'</td>')+'</tr>')}</tbody></table></div>`
export const numberOf=el=>{const value=el.value.trim().replace(',','.')
  if(!/^-?(?:\d+\.?\d*|\.\d+)$/.test(value)||!Number.isFinite(+value))throw Error('Inserisci un numero valido per '+(el.closest('label')?.firstChild?.textContent||el.name)+'.')
  return +value
}
export const read=el=>el.type==='checkbox'?el.checked:el.hasAttribute('data-n')?numberOf(el):el.value
export function patch(target,element){
  const keys=element.name.split('.'),last=keys.pop()
  let v=target
  for(const k of keys){if(!Object.hasOwn(v,k))throw Error('Parametro non disponibile.');v=v[k]}
  if(!Object.hasOwn(v,last))throw Error('Parametro non disponibile.')
  v[last]=read(element)
}
export const applyButton=(label='Applica')=>`<button type="submit" class="primary">${esc(label)}</button>`
export const toolForm=(id,content,cls='')=>`<form id="${id}" class="ix ${cls}">${content}<div class="ix-error" role="alert"></div></form>`
export function bindToolForm(form,handle,{onError,settings,liveNumbers=false}={}){
  const out=form.querySelector('.ix-error')
  const sideError=settings?.querySelector('.ix-error')
  if(settings){
    // Le impostazioni partecipano alla convalida dello stesso modulo.
    form.noValidate=true
    for(const field of settings.querySelectorAll('input,select'))field.setAttribute('form',form.id)
  }
  const dispatch=(cmd,el,e)=>{
    try{
      if(cmd==='change'&&el.hasAttribute('data-n')){
        try{numberOf(el)}catch(err){el.setCustomValidity(err.message);throw err}
      }
      if(cmd==='save'){
        if(settings){
          if(!form.checkValidity())throw Error('Controlla i valori nella barra Impostazioni.')
        }else if(!form.reportValidity())return
      }
      out.textContent=''
      if(sideError)sideError.textContent=''
      handle(cmd,el,form,e)
    }
    catch(err){
      onError?.(cmd,el,err)
      const alert=sideError&&settings.contains(el)?sideError:out
      alert.textContent=err.message
      alert.scrollIntoView({block:'nearest'})
    }
  }
  for(const area of settings?[form,settings]:[form]){
    // Mostra la prova mentre si scrive. Al blur si convalida comunque la
    // misura completa. Non sostituire i campi mentre il numero è parziale.
    let pending=0
    area.addEventListener('input',e=>{
      const el=e.target
      el.setCustomValidity?.('')
      if(!liveNumbers||!el.hasAttribute('data-n')||e.isComposing)return
      cancelAnimationFrame(pending)
      try{numberOf(el)}catch{return}
      pending=requestAnimationFrame(()=>{
        if(area.isConnected&&area.contains(el)&&document.activeElement===el)dispatch('change',el,e)
      })
    })
    area.addEventListener('click',e=>{
      const btn=e.target.closest('[data-ix]')
      if(btn){e.preventDefault();dispatch(btn.dataset.ix,btn,e)}
    })
    area.addEventListener('change',e=>{
      if(pending)cancelAnimationFrame(pending)
      if(e.target.name)dispatch('change',e.target,e)
    })
  }
  form.onsubmit=e=>{e.preventDefault();dispatch('save',e.submitter,e)}
  return form
}
export function toolDialog(api,title,id,content,handle,options={}){
  api.modal(title,toolForm(id,content,options.cls))
  return bindToolForm(document.getElementById(id),handle,options)
}
