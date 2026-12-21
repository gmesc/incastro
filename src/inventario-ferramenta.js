import {newProject} from './mobile.js'
import {checkedProfile} from './catalogo.js'
import {profileData} from './editorferramenta.js'
import {hingeDefaults,drawerDefaults,concealedDefaults} from './ferramenta.js'
import {hangingDefaults} from './sospensioni.js'
import {wallType} from './compatibilita.js'
import {cash,clean,itemOf} from './shop-dati.js'
import {hardwareDraft,canDraft,orderQty} from './shop-progetto.js'

export const fittingTypes={hinge:'Cerniera a tazza',guide:'Guida per cassetto',hanger:'Attaccaglia per pensile',rail:'Binario per pensile'}
export const fittingUnits={hinge:'1 pezzo',guide:'1 coppia',hanger:'1 coppia',rail:'1 binario'}
export const fittingName=profile=>profile.type==='guide'?(profile.hidden?'Guida a scomparsa':'Guida laterale'):fittingTypes[profile.type]

export function profileTemplate(type,hidden=false){
  if(!Object.hasOwn(fittingTypes,type))throw Error('Seleziona una famiglia di ferramenta.')
  const source=wallType(type)?hangingDefaults():{hinge:hingeDefaults(),
    drawers:{...drawerDefaults(),...(hidden?{concealed:concealedDefaults()}:{})}}
  const data=profileData(source,type)
  return checkedProfile({...data,name:fittingName(data)})
}

function identify(profile,a){
  const spec=profile.spec
  spec.maker=a.maker==='Non indicato'?'':clean(a.maker,70)
  spec.name=profile.name=clean(a.name,70)
  spec.code=a.code===a.id&&a.id.startsWith('ART-')?'':clean(a.code,70)
  spec.price=cash((a.cost??0)*(a.kind==='hanger'?orderQty(a,null,null,'mobile'):1))
  return checkedProfile(profile)
}

// Una scheda commerciale preesistente può avere solo alcune quote. Il
// punto di partenza è una sagoma di esempio, mai il mobile attualmente
// aperto. Viene segnalata come proposta finché non si salva nell'editor.
export function shopProfile(a){
  if(a.raw.profilo_incastro)return identify(structuredClone(a.raw.profilo_incastro),a)
  const p=newProject(1)
  p.base=0
  p.bays=[{doors:a.kind==='hinge'?1:0,n:0,levels:[],...(a.kind==='guide'?{drawers:drawerDefaults()}:{})}]
  const fallback=profileTemplate(a.kind)
  let data=fallback
  if(canDraft(a,p,0)){
    const {q}=hardwareDraft(p,{drawers:[]},a,0)
    data=profileData(wallType(a.kind)?q.hanging:q.bays[0],a.kind)
  }
  return identify(data,a)
}

export function articleWithProfile(previous,fields,profile){
  const {type}=profile
  if(previous&&previous.kind!==type)throw Error('La famiglia di un articolo esistente non può cambiare.')
  if(!Object.hasOwn(fittingTypes,type))throw Error('Famiglia di ferramenta non riconosciuta.')
  const name=clean(fields.name,160)
  if(!name)throw Error('Indica il nome del prodotto.')
  const old=previous?.raw||{}
  const raw={...old,id:previous?.id||'ART-'+crypto.randomUUID(),tipo_shop:type,nome_modello:name,
    produttore:clean(fields.maker,78),codice_produttore_mpn:clean(fields.code,78),
    prezzo:{...(typeof old.prezzo==='object'?old.prezzo:{}),con_iva_chf:fields.price??null,
      unita_vendita:clean(fields.unit,110)||fittingUnits[type]}}
  if(fields.note!==undefined)raw.note_ferramenta=clean(fields.note,1000)
  if(fields.checked===false)raw.profilo_da_verificare=true
  else delete raw.profilo_da_verificare
  delete raw.profilo_incastro
  const item=itemOf(raw,previous?.meta)
  raw.profilo_incastro=identify(structuredClone(profile),item)
  return itemOf(raw,item.meta)
}
