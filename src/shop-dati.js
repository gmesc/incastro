import {family,families,thread} from './fissaggi.js'
import {checkedProfile} from './catalogo.js'
import {mats,validTint,plyCount} from './finiture.js'

import {tableKinds} from './famiglie.js'
export const groups={board:'Legno e pannelli',hinge:'Cerniere',opener:'Aperture a pressione',guide:'Guide per cassetti',hanger:'Attaccaglie',rail:'Binari e piastre',peg:'Tasselli DOMINO',appliance:'Elettrodomestici',hood:'Cappe',sink:'Lavelli',tap:'Rubinetteria',woodScrew:'Viti per legno',machineScrew:'Viti metriche',connector:'Giunzioni e connettori',pin:'Reggipiani',flap:'Aperture a ribalta',...tableKinds,other:'Altra ferramenta'}
const collator=new Intl.Collator('it-CH',{numeric:true,sensitivity:'base'})
const text=v=>String(v??'').trim()
export const fold=v=>text(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
export const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
export const chf=v=>v==null?'Su richiesta':'CHF '+v.toFixed(2).replace('.',',')
export const cash=x=>Math.round((x+Number.EPSILON)*100)/100
export const clean=(v,n=80)=>text(v).replace(/[<>\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/gu,' ').replace(/\s+/g,' ').trim().slice(0,n)
const validNumber=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max
const object=v=>!!v&&typeof v==='object'&&!Array.isArray(v)
export const shopLimit=4000000
const maxEntries=2000
export function webAddress(s){
  try{
    const u=new URL(s)
    if(['https:','http:'].includes(u.protocol)&&!u.username&&!u.password)return u.href
  }catch{}
  return ''
}
function checkTree(value,depth=0){
  if(typeof value==='number'&&!Number.isFinite(value))throw Error('Numero non valido nella scheda.')
  if(depth>10)throw Error('Troppi livelli nei dettagli della scheda.')
  if(typeof value==='string'&&value.length>12000)throw Error('Testo troppo lungo nella scheda.')
  if(!value||typeof value!=='object')return
  for(const [key,item] of Object.entries(value)){
    if(key.length>155||['__proto__','constructor','prototype'].includes(key))throw Error('Chiave del catalogo non valida.')
    checkTree(item,depth+1)
  }
}
function classify(r,meta){
  if(r.nome_materiale)return 'board'
  if(r.tipo_shop&&r.tipo_shop!=='board'&&Object.hasOwn(groups,r.tipo_shop))return r.tipo_shop
  const t=fold([r.id,r.nome_modello].join(' '))
  if(/cern[- ]|cernier|scodellino/.test(t))return 'hinge'
  if(/guida|guide per cassetti|movento|quadro v6/.test(t))return 'guide'
  if(/ribalta|aventos/.test(t))return 'flap'
  if(/reggip/.test(t))return 'pin'
  if(/domino.*tassell|tassell.*domino/.test(t))return 'peg'
  if(/attaccag|attacc-|sah \d/.test(t))return 'hanger'
  if(/binario|piastra|wandschiene/.test(t))return 'rail'
  if(/giunz|domino|eccentric/.test(t))return 'connector'
  return /cerniere/i.test(meta.tipologia)?'hinge':'other'
}
function material(r){
  const s=fold(r.nome_materiale+' '+(r.essenza_legno||''))
  if(Object.hasOwn(mats,r.finitura))return r.finitura
  if(/\bmdf\b/.test(s))return 'mdf'
  if(/melamin|truciolar|nobilitato|bianco/.test(s))return 'bianco'
  if(/noce|walnut|termofaggio/.test(s))return 'noce'
  if(/betulla|multistrato|multiplex|compensato|birch|plywood|abete|frassino/.test(s))return 'betulla'
  return 'rovere'
}
function maker(r){
  const provided=text(r.produttore||r.marca)
  if(provided)return provided
  return text(r.nome_materiale).match(/^(SWISS KRONO|Oecoplan|Exclusivholz|COMMODO)\b/i)?.[0]||(/WISA-/i.test(r.nome_materiale)?'WISA':'Non indicato')
}
export function itemOf(raw,meta={}){
  if(!object(raw)||!object(meta))throw Error('Ogni scheda deve essere un oggetto JSON.')
  if(meta.valuta&&text(meta.valuta).toUpperCase()!=='CHF')throw Error('Importa prezzi in CHF. Le valute non vengono convertite.')
  checkTree(raw)
  for(const key of ['id','nome_materiale','nome_modello','produttore','tipo_shop','marca','finitura']){
    if(raw[key]!=null&&typeof raw[key]!=='string')throw Error('Controlla il campo '+key+' della scheda.')
  }
  const id=text(raw.id),kind=classify(raw,meta),panel=kind==='board'
  const name=text(panel?raw.nome_materiale:raw.nome_modello)
  if(!/^[a-z0-9][\w.+:/-]{0,123}$/i.test(id)||id.startsWith('base:')||!name||name.length>370)
    throw Error('Indica ID e nome validi per ogni articolo. '+clean(id))
  const price=panel?raw.prezzo_al_m2:raw.prezzo
  const cost=typeof price==='number'?price:price?.con_iva_chf??null
  if(cost!==null&&!validNumber(cost,0,1000000))throw Error('Prezzo non valido per '+id+'.')
  const unit=panel?'m²':text(price?.unita_vendita)||'1 pezzo'
  const code=text(raw.codice_produttore_mpn)||text(raw.numero_catalogo)||(raw.profilo_incastro&&id.startsWith('ART-')?'':id)
  const seller=text(raw.nome_rivenditore)
  if(raw.profilo_incastro!==undefined){
    const profile=checkedProfile(raw.profilo_incastro)
    if(profile.type!==kind)throw Error('Profilo non compatibile con la famiglia dell’articolo '+id+'.')
    raw={...raw,profilo_incastro:profile}
  }
  const result={id,kind,name,maker:maker(raw),seller,code,cost,unit,meta,raw}
  if(panel){
    const d=raw.dimensioni_pannello_intero_mm,w=d?.lunghezza,h=d?.larghezza,t=raw.spessore_mm
    if(!validNumber(w,10,20000)||!validNumber(h,10,20000)||!validNumber(t,.1,150))throw Error('Formato o spessore non valido per '+id+'.')
    const total=price?.prezzo_pannello_intero_con_iva_chf??(cost==null?null:cash(w*h*cost/1e6))
    if(cost==null&&total!=null)result.cost=cash(1e6*total/(w*h))
    if(total!=null&&!validNumber(total,0,1000000))throw Error('Prezzo del foglio non valido per '+id+'.')
    const mat=material(raw),grain=raw.vena??mats[mat][2]
    const s=fold(name+' '+(raw.essenza_legno||''))
    const layers=raw.strati??(/3[ -]?strati/.test(s)?3:/multistrato|multiplex|compensato|plywood|wisa-/.test(s)?plyCount(t):0)
    const tint=raw.colore_hex||(/fenolico/i.test(name)?'#52372a':'')
    if(typeof grain!=='boolean'||!validTint(tint)||layers!=null&&(!Number.isInteger(layers)||layers<0||layers>55))throw Error('Finitura non valida per '+id+'.')
    const info=raw.info_aggiuntive||{}
    const density=info.densita_kg_m3||info.peso_specifico_kg_m2*1000/t||info.peso_pannello_intero_kg*1e9/(w*h*t)
    const rho=validNumber(density,1,3000)?Math.round(density):0
    Object.assign(result,{mat,grain,w,h,t,layers,tint:tint.toLowerCase(),total,rho})
  }
  return result
}

export function readShop(input){
  if(typeof input==='string'){
    if(input.length>shopLimit)throw Error('File troppo grande. Limite di 4 MB per importazione.')
    try{input=JSON.parse(input.replace(/^\uFEFF/,''))}catch{throw Error('Il contenuto non è un JSON valido.')}
  }
  const items=[],ids=new Set()
  function read(v){
    if(!object(v))throw Error('Formato Shop non riconosciuto.')
    const meta=v.metadata??{}
    checkTree(meta)
    const entries=v.prodotti??[v]
    if(!Array.isArray(entries))throw Error('Elenco dei prodotti non valido.')
    for(const raw of entries){
      const item=itemOf(raw,meta)
      if(ids.has(item.id))throw Error('ID duplicato · '+item.id)
      ids.add(item.id)
      items.push(item)
      if(items.length>maxEntries)throw Error('Troppi articoli. Massimo '+maxEntries+'.')
    }
  }
  if(Array.isArray(input))input.forEach(read)
  else read(input)
  if(!items.length)throw Error('Nessun articolo trovato.')
  return items
}
export function shopJSON(rows){
  const buckets=new Map()
  for(const {meta,raw} of rows){
    const key=JSON.stringify(meta)
    if(!buckets.has(key))buckets.set(key,{metadata:meta,prodotti:[]})
    buckets.get(key).prodotti.push(raw)
  }
  return JSON.stringify([...buckets.values()],null,2)
}
export const makersOf=list=>[...new Set(list.map(x=>x.maker))].sort(collator.compare)
export function filterShop(items,{kind='',maker='',order='name',query='',used=false,suitable=false,familyKey='',pitch=''}={}){
  const words=fold(query).split(/\s+/).filter(Boolean)
  const out=items.filter(r=>{
    if(familyKey&&family(r)!==familyKey||pitch&&thread(r)!==pitch)return false
    if(kind&&r.kind!==kind||maker&&r.maker!==maker||used&&!r.used?.length||suitable&&!r.match?.ok)return false
    if(!words.length)return true
    const s=fold([r.name,r.maker,r.seller,r.code,r.id,r.raw.numero_catalogo,groups[r.kind],families[family(r)],JSON.stringify(r.raw)].join(' '))
    return words.every(w=>s.includes(w))
  })
  const dir=order.endsWith('Desc')?-1:1,byPrice=order.startsWith('price')
  return out.sort((a,b)=>{
    const byName=collator.compare(a.name,b.name)||collator.compare(a.id,b.id)
    if(!byPrice)return dir*byName
    if(a.cost==null||b.cost==null)return Number(a.cost==null)-Number(b.cost==null)||byName
    return dir*(a.cost-b.cost)||byName
  })
}
const storageKey='incastro.shop.v1'
export function shopLibrary(initial,storage){
  const defaults=initial.length?readShop(initial):[]
  let list=defaults,error=''
  const edition='cucina-officina-1'
  const batches=new Map()
  for(const row of defaults)if(row.meta.incastro===edition){
    const key=storageKey+'.'+(['fissaggi-2','tavoli-1','aperture-1','minifix-1'].includes(row.raw.aggiornamento)?row.raw.aggiornamento:edition)
    if(!batches.has(key))batches.set(key,[])
    batches.get(key).push(row)
  }
  try{
    const saved=storage.getItem(storageKey)
    if(saved)list=saved==='[]'?[]:readShop(saved)
    // Una sola migrazione. Non ripristinare né sovrascrivere gli articoli modificati.
    if(saved&&batches.size){
      const ids=new Set(list.map(r=>r.id))
      const additions=[...batches].filter(([marker])=>!storage.getItem(marker)).flatMap(([,rows])=>rows.filter(r=>!ids.has(r.id)))
      if(additions.length)save([...list,...additions])
      else remember()
    }
  }catch{error='Non riesco a leggere lo Shop salvato. Puoi esportare le schede disponibili.'}
  function remember(){
    for(const marker of batches.keys())try{storage.setItem(marker,'1')}catch{error='Non riesco a memorizzare la versione del catalogo.'}
  }
  function save(next){
    const json=shopJSON(next)
    if(json.length>shopLimit||next.length>maxEntries)throw Error('Catalogo troppo grande. Esporta una copia e riduci il numero di articoli.')
    try{storage.setItem(storageKey,json)}catch{throw Error('Spazio locale insufficiente o disattivato. Il catalogo non è cambiato.')}
    list=next
    error=''
    remember()
  }
  return {
    get rows(){return list},get error(){return error},get hasDefaults(){return !!defaults.length},
    save,remove(id){save(list.filter(x=>x.id!==id))},
    merge(incoming){
      const all=new Map(list.map(x=>[x.id,x]))
      for(const a of incoming)all.set(a.id,a)
      save([...all.values()])
    },
    restore(){save([...list,...defaults.filter(r=>!list.some(x=>x.id===r.id))])}
  }
}
