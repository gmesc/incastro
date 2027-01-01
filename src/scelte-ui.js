import {esc} from './shop-dati.js'
import {fmt} from './misure.js'
import {icon} from './icons.js'

export const grid=(content,n=2)=>'<div class="decisionGrid" style="--cols:'+n+'">'+content+'</div>'
export const note=s=>'<p class="decisionNote">'+s+'</p>'
export const group=(label,html)=>'<section class="decisionGroup">'+(label?'<h3>'+esc(label)+'</h3>':'')+html+'</section>'
export const extra=(title,html,open=false)=>'<details class="decisionExtra"'+(open?' open':'')+'><summary>'+esc(title)+'</summary>'+html+'</details>'
export const list=(low,high)=>Array.from({length:high-low+1},(_,i)=>[i+low,i+low])
const data=(k,t)=>'data-decision="'+esc(k)+'" data-as="'+t+'"'
export const select=(key,title,val,options,disabled=false)=>'<label class="decisionField"><span>'+esc(title)+'</span><select '+data(key,typeof val)+' '+(disabled?'disabled':'')+'>'+
  options.map(([v,name])=>'<option value="'+esc(v)+'"'+(String(v)===String(val)?' selected':'')+'>'+esc(name)+'</option>').join('')+'</select></label>'
export const number=(key,title,val,unit='mm',placeholder='',disabled=false)=>'<label class="decisionField"><span>'+esc(title)+'</span><span class="decisionUnit"><input type="text" inputmode="decimal" autocomplete="off" '+data(key,'number')+' value="'+(val==null?'':fmt(val))+'" placeholder="'+esc(placeholder)+'"'+(disabled?' disabled':'')+'>'+
  (unit?'<small>'+esc(unit)+'</small>':'')+'</span></label>'
export const field=(key,title,val,unused='',unit='mm')=>number(key,title,val,unit)
export const inherit=(k,title,value,base)=>'<label class="decisionField"><span>'+esc(title)+'</span><span class="decisionUnit"><input type="text" inputmode="decimal" autocomplete="off" '+data(k,'inherit')+' value="'+(value?fmt(value):'')+'" placeholder="'+fmt(base)+'"><small>mm</small></span></label>'
export const input=(key,title,val)=>'<label class="decisionField"><span>'+esc(title)+'</span><input type="text" autocomplete="off" maxlength="200" '+data(key,'string')+' value="'+esc(val)+'"></label>'
export const toggle=(k,title,val)=>'<label class="decisionToggle"><input type="checkbox" '+data(k,'boolean')+(val?' checked':'')+'><span>'+esc(title)+'</span></label>'
export const cmd=(key,label,attr='',symbol='')=>'<button type="button" class="decisionCmd" data-do="'+esc(key)+'" '+attr+'>'+(symbol?icon(symbol,16):'')+esc(label)+'</button>'
export const choice=(key,val,title,detail,active=false,art='')=>'<button class="decisionOption" type="button" data-do="'+esc(key)+'" data-value="'+esc(val)+'" aria-pressed="'+active+'">'+art+
  '<span><b>'+esc(title)+'</b>'+(detail?'<small>'+esc(detail)+'</small>':'')+'</span><i>'+icon('check',14)+'</i></button>'
// Spessori di listino del materiale: un pulsante per formato, quello del
// progetto premuto. `tag` dà la nota breve sotto il numero. Lo spessore
// misurato col calibro si scrive nel campo libero accanto. Ogni fila ha il
// suo nome: scocca e schiena possono stare aperte insieme.
export function sheets(key,list,val,tag=()=>'',title='Spessori di listino'){
  if(!list.length)return ''
  const id='sheets-'+key.replace(/\W/g,'-')
  return '<div class="puSheets" role="group" aria-labelledby="'+id+' '+id+'-unit"><p><span id="'+id+'">'+esc(title)+'</span><small id="'+id+'-unit">mm</small></p><div>'+
    list.map(t=>{
      const text=tag(t)
      return '<button type="button" class="decisionCmd" data-do="sheet" data-value="'+esc(key)+':'+t+'" aria-pressed="'+(t===val)+'"><b>'+fmt(t)+'</b>'+(text?'<small>'+esc(text)+'</small>':'')+'</button>'
    }).join('')+'</div></div>'
}
export const names=(q,list)=>list.find(([key])=>key===q)?.[1]||''
export const formatCount=(n,a,b)=>n+' '+(n===1?a:b)
export const alertText=message=>'<div class="decisionAlert">'+esc(message)+'</div>'
export const kv=rows=>'<dl class="decisionFacts">'+rows.filter(Boolean).map(([k,a])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(a)+'</dd></div>').join('')+'</dl>'

// Mentre si scrive una quota conserviamo i controlli già presenti. Un
// rimpiazzo dell'intero pannello sposterebbe il cursore durante Tab o
// eliminerebbe il bersaglio fra pressione e rilascio del mouse.
export function refreshDecision(host,markup,writing,invalid){
  if(!writing)host.innerHTML=markup
  else{
    const draft=document.createElement('template')
    draft.innerHTML=markup
    function patch(parent,source){
      const old=Array.from(parent.childNodes)
      const next=Array.from(source.childNodes)
      for(const [i,b] of next.entries()){
        const a=old[i]
        if(!a){parent.append(b);continue}
        if(a.isEqualNode(b))continue
        if(a.nodeType!==1||a.nodeName!==b.nodeName||a.dataset?.decision!==b.dataset?.decision||
          b.tagName==='svg'||b.tagName==='SELECT'){
          a.replaceWith(b)
          continue
        }
        for(const {name} of Array.from(a.attributes))if(!b.hasAttribute(name)&&name!=='open')a.removeAttribute(name)
        for(const {name,value} of Array.from(b.attributes))if(a.getAttribute(name)!==value)a.setAttribute(name,value)
        if(a.tagName==='INPUT'){
          if(a!==writing&&a.type==='text')a.value=b.value
          else if(a.type==='checkbox')a.checked=b.checked
        }else patch(a,b)
      }
      for(const el of old.slice(next.length))el.remove()
    }
    patch(host,draft.content)
  }
  for(const [key,bad] of invalid){
    const input=Array.from(host.querySelectorAll('[data-decision]')).find(o=>o.dataset.decision===key)
    if(!input){invalid.delete(key);continue}
    input.setAttribute('aria-invalid','true')
    if(input.value!==bad.value)input.value=bad.value
  }
  return invalid.values().next().value?.message||''
}
