import {toolDialog,applyButton,button,bar,pick,notice} from './strumenti-ui.js'
import {handleOptions} from './maniglie.js'
import {chooseGrip} from './scelta-maniglie.js'
import {recessTypes} from './prese.js'
import {eligible} from './prese-ui.js'
import {catalogueDetails} from './dettagli.js'
import {hasFront} from './posa.js'
import {esc} from './shop-dati.js'

export const handlesButton=(act,p,composed=false)=>hasFront(p)?
  act(composed?'kHandles':'handles','Maniglie e prese','edit','outline hw-launch'):''
export const localGrip=d=>catalogueDetails[d.id]?.group===0

// L'ambito si sceglie prima della variante. Le eccezioni locali sopravvivono
// a un cambio di profilo generale, finché non vengono rimosse esplicitamente.
export function handlesDialog(api,p,save,actions,module=''){
  const local=(p.details||[]).filter(localGrip),targets=[...new Set(local.flatMap(d=>d.target.split('|')))]
  const scope=module?'Modulo '+module:'Mobile'
  const options=p.recess?[['current',recessTypes[p.recess.type]],...handleOptions]:handleOptions
  const base=p.recess?'current':p.handle||'none'
  const path=(key,title,description)=>'<div class="handle-path">'+button(key,title,'outline')+'<span>'+esc(description)+'</span></div>'
  const html='<div class="handle-base">'+pick('base',scope+' · predefinita',base,options)+
    (eligible(p)?button('profile',p.recess?'Regola presa fresata':'Crea presa fresata','outline'):'')+'</div>'+
    '<p data-base-hint></p>'+
    '<h3>Personalizzazioni</h3>'+
    path('groups','Posizione e gruppi','Seleziona i frontali nel modello e trascina le prese insieme.')+
    path('local','Singolo o coppia','Imposta forma e quote su un frontale o a cavallo della fuga.')+
    (targets.length?notice('Hanno una presa personalizzata e mantengono la loro scelta · '+targets.join(', ')):'')+
    bar(button('cancel','Annulla')+applyButton(module?'Applica a '+module:'Applica al mobile'))
  const form=toolDialog(api,'Maniglie e prese','ixHandles',html,(cmd,el,f)=>{
    if(cmd==='cancel')return api.close()
    if(cmd==='change')return state()
    if(cmd==='save'){
      const q=structuredClone(p),v=f.elements.namedItem('base').value
      if(v!==base)chooseGrip(q,v)
      if(save(q)!==false)api.close()
    }else actions[cmd]()
  })
  function state(){
    const field=form.elements.namedItem('base'),changed=field.value!==base
    form.querySelector('[type=submit]').disabled=!changed
    for(const node of form.querySelectorAll('[data-ix]:not([data-ix=cancel])'))node.disabled=changed
    form.querySelector('[data-base-hint]').textContent=changed?
      'Conferma per applicare “'+field.selectedOptions[0].textContent+'” ai frontali senza personalizzazioni.':
      'Vale per '+({door:'le ante',drawerFace:'i cassetti'}[p.recess?.scope]||'ante e cassetti')+' senza una presa personalizzata.'
  }
  state()
}
