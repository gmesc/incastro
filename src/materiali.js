import {palette,mats,toneName,colourName,materialFor,targetsFor,setFinish,fitsCleat,plyCount} from './finiture.js'
import {esc} from './shop-dati.js'
import {fmt,validate} from './mobile.js'
import {icon} from './icons.js'

const join=(items,fn)=>items.map(fn).join('')
const dialog=()=>document.getElementById('dialog')
// Non replicare centinaia di kB di dati immagine nel markup di ogni riga.
const textures=new Set()
export const swatch=(mat,tint='')=>{
  if(!textures.has(mat)&&!tint){
    const img=document.querySelector('#finishes [data-wood="'+mat+'"] img')
    if(img){
      document.documentElement.style.setProperty('--sh-'+mat,'url("'+img.src+'")')
      textures.add(mat)
    }
  }
  return '<i class="sh-swatch" style="background-color:'+(tint||mats[mat][1])+(tint?'':';background-image:var(--sh-'+mat+')')+'"></i>'
}
export const finishButton=(o,p)=>`<button data-act="finish" class="link sh-finish" data-id="${o.id}" title="Modifica il materiale di ${o.id}">${swatch(o.mat||p.mat,o.tint)}<span>${esc(o.material)}</span>${icon('edit',14)}</button>`
export const boardOptions=(m,selected)=>join(m.parts,o=>`<option value="${o.id}" ${o.id===selected?'selected':''}>${o.id} · ${esc(o.name)} · ${fmt(o.t)} mm</option>`)
export const scopeSelect=(extra=false)=>`<label>Applica a<select name="scope">
  <option value="one">Solo questo pannello</option><option value="role">Tutti i pezzi dello stesso tipo</option>
  ${extra?'<option value="compatible">Tutti i pannelli già compatibili</option>':''}
  <option value="all">Tutti i pannelli del mobile</option></select></label>`

// `mat` diverso dall'MDF: è il colore di un foglio già finito, e la prima voce è «Nessun colore».
const noTone=mat=>mat==='mdf'?palette[0][0]:'Nessun colore'
export const paletteFields=(tint='',mat='mdf')=>`<fieldset class="sh-tones"><legend>${mat==='mdf'?'Colore MDF':'Colore del foglio'} <strong data-tone>${esc(tint?colourName(tint):noTone(mat))}</strong></legend>
  <div class="sh-chips">${join(palette,([label,c])=>`<button type="button" data-tint="${c}" aria-pressed="${c===tint}" title="${c?label:noTone(mat)}" aria-label="${c?label:noTone(mat)}">
    <i style="background:${c||mats[mat][1]}"></i><span>${c?label:noTone(mat)}</span></button>`)}
    <label>Altro colore<input type="color" aria-label="${mat==='mdf'?'Colore MDF personalizzato':'Colore del foglio personalizzato'}" value="${tint||mats[mat][1]}"></label>
  </div><p>${mat==='mdf'?`Simulazioni digitali ispirate alla gamma Valchromat nel <a href="https://www.holzsteiner.ch/file/233/Preislisten%20Uetendorf/Preislisten%20Holzwerkstoffe/preisliste-3.pdf#page=6" target="_blank" rel="noopener noreferrer">listino Steiner</a>. Verifica tinta, disponibilità e prezzo sul campione.`:
    'Foglio già finito: il pezzo intero si taglia da quel foglio e nel piano di taglio sta a parte. Per dipingere solo alcune facce usa il secchiello in Scocca › Colore e finitura.'}</p></fieldset>`
export function bindPalette(root,onchange,mat='mdf'){
  const update=c=>{
    for(const el of root.querySelectorAll('[data-tint]'))el.setAttribute('aria-pressed',el.dataset.tint===c)
    root.querySelector('[data-tone]').textContent=c?colourName(c):noTone(mat)
    root.querySelector('input[type=color]').value=c||mats[mat][1]
    onchange(c)
  }
  for(const el of root.querySelectorAll('[data-tint]'))el.onclick=()=>update(el.dataset.tint)
  root.querySelector('input[type=color]').oninput=e=>update(e.target.value)
}
// Ciò che «Applica» scrive sul pezzo. Il colore del foglio resta finché non lo si
// cambia: confermare senza toccare nulla non lo cancella, su nessun materiale.
export function finishValue({start,key,keep,grain,tint,layers}){
  const value=keep?{...start}:{mat:key}
  value.grain=grain
  if(!keep){
    if(tint)value.tint=tint
    else delete value.tint
  }
  if(layers!==undefined){
    if(layers)value.layers=layers
    else delete value.layers
  }
  return value
}
// Cambiando materiale il colore non segue: appartiene al foglio di prima. L'MDF riparte da quello del mobile.
export const tintFor=(p,start,key)=>key===start.mat?start.tint||'':key==='mdf'?p.mdfTint||'':''
export function materialEditor({state,modal,notify,update,shop,showFinish}){
  function commit(q,msg){
    try{validate(q)}catch(e){dialog().querySelector('.sh-error').textContent=e.message;return}
    if(update(q)){dialog().close();showFinish();notify(msg)}
  }
  function mdfColor(){
    const {p}=state()
    let tint=p.mdfTint||''
    modal('Colore MDF del mobile',`<form class="sh-form" id="shMdf">
      <p>Vale per i pannelli che seguono il materiale del mobile. Le assegnazioni singole restano invariate.</p>
      ${paletteFields(tint)}<div class="sh-error" role="alert"></div>
      <div class="sh-actions"><button class="primary">Applica colore</button></div></form>`)
    const form=document.getElementById('shMdf')
    bindPalette(form,c=>{tint=c})
    form.onsubmit=e=>{
      e.preventDefault()
      const q=structuredClone(p)
      if(tint)q.mdfTint=tint
      else delete q.mdfTint
      commit(q,'MDF · '+toneName(tint))
    }
  }
  function editFinish(id){
    const {p,m,sel}=state()
    const o=m.parts.find(o=>o.id===(id||sel))||m.parts[0]
    const start=materialFor(o,p)
    let key=start.mat,grain=start.grain,tint=start.tint||'',inherit=false
    modal('Materiale del pannello',`<form id="shMaterial" class="sh-form">
      <div class="sh-fields"><label>Pannello<select name="target">${boardOptions(m,o.id)}</select></label>${scopeSelect()}</div>
      <div class="sh-current"><span>Attuale · ${esc(o.material)}${p.finishes?.[o.id]?'':' · ereditato'}</span>
        <button class="link" type="button" data-open-shop>${icon('layers')}Scegli dallo Shop</button></div>
      <div class="sh-samples">${join(Object.entries(mats),([k,[title]])=>`<button type="button" data-material="${k}" aria-pressed="${k===key}">${swatch(k)}<span>${title}</span></button>`)}</div>
      <div data-mdf></div>
      <div class="sh-fields"><label class="sh-check"><input type="checkbox" name="grain" ${grain?'checked':''}>Rispetta la vena su A</label>
      <label data-layers>Strati sul bordo<input name="layers" type="number" min="1" max="55" step="1" placeholder="Auto · ${plyCount(o.t)}" value="${start.layers||''}"></label></div>
      <p data-info></p><div class="sh-error" role="alert"></div>
      <div class="sh-actions"><button type="button" class="outline" data-inherit>Usa materiale del mobile</button>
      <button class="primary" data-apply>Applica</button></div>
      </form>`)
    const form=document.getElementById('shMaterial'),el=s=>form.querySelector(s),f=form.elements
    const ids=()=>targetsFor(m,o,f.scope.value)
    let keep=!!start.offer
    function refresh(){
      const n=ids().length
      // Un articolo dello Shop porta il suo colore: la tavolozza torna scegliendo un materiale generico.
      el('[data-mdf]').hidden=keep
      const ply=key==='betulla'&&(!keep||start.layers!==0)||keep&&start.layers>0
      el('[data-layers]').hidden=!ply
      f.layers.disabled=!ply
      for(const b of form.querySelectorAll('[data-material]'))b.setAttribute('aria-pressed',b.dataset.material===key)
      el('[data-info]').textContent=(keep?'Articolo Shop mantenuto. Per sostituirlo con un materiale generico, scegli un campione. ':'I materiali generici usano il formato standard in Officina. ')+
        'Spessore invariato. '+(n===1?o.id:ids().map(x=>x.id).join(', '))+'.'
      el('[data-apply]').textContent=n===1?'Applica ad '+o.id:'Applica a '+n+' pezzi'
      el('.sh-error').textContent=''
    }
    const apply=()=>{
      const pieces=ids()
      if(!inherit&&!pieces.every(part=>fitsCleat(part,key))){el('.sh-error').textContent='Per i listelli della sospensione scegli legno o multistrato.';return}
      if(!inherit&&keep&&pieces.some(r=>r.t!==start.offer.t)){el('.sh-error').textContent='Gli spessori sono diversi. Usa lo Shop per adattare il progetto.';return}
      const value=finishValue({start,key,keep,grain:f.grain.checked,tint,layers:f.layers.disabled?undefined:f.layers.value?f.layers.valueAsNumber:0})
      const q=setFinish(p,pieces.map(r=>r.id),inherit?null:value)
      commit(q,'Materiale aggiornato · '+pieces.length+(pieces.length===1?' pannello':' pannelli'))
    }
    f.target.onchange=()=>editFinish(f.target.value)
    f.scope.onchange=refresh
    el('[data-open-shop]').onclick=()=>{dialog().close();shop(o.id,o.offer?.id)}
    const tones=()=>{
      el('[data-mdf]').innerHTML=paletteFields(tint,key)
      bindPalette(el('[data-mdf]'),c=>{tint=c},key)
    }
    tones()
    for(const b of form.querySelectorAll('[data-material]'))b.onclick=()=>{
      key=b.dataset.material;keep=false
      tint=tintFor(p,start,key)
      f.grain.checked=mats[key][2];f.layers.value=''
      tones()
      refresh()
    }
    form.onsubmit=e=>{e.preventDefault();apply()}
    el('[data-inherit]').onclick=()=>{inherit=true;apply();inherit=false}
    refresh()
  }
  return {editFinish,mdfColor}
}
