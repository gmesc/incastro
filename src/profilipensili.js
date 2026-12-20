import {checkWallProfile,copyHanging,hangingDefaults,setHanging} from './sospensioni.js'
import {specDefaults} from './compatibilita.js'
import {parsePattern,readNum} from './quoteprofilo.js'
import {fmt} from './misure.js'

// I due articoli sono riutilizzabili e indipendenti. Il gioco della schiena,
// il prezzo del kit e il sistema di sospensione appartengono al mobile.
export const wallFamilies={hanger:'Attaccaglia',rail:'Binario pensile'}
const keys={
  hanger:['plateURear','plateV','platePitch','plateD','plateDepth','plateHoles','cutW','cutH','cutSide','cutTop'],
  rail:['railHeight','railDepth','railTop','railD','railHoles']
}
const prop=key=>key==='railHoles'?'railPoints':key
export const wallPattern=list=>list.map(p=>p.map(fmt).join('/')).join('  ')
export function wallFields(type){
  const defaults=hangingDefaults()
  return Object.fromEntries(keys[type].map(key=>['a.'+key,defaults[prop(key)]]))
}
export function wallProfile(a,type){
  const values={}
  for(const key of keys[type]){
    const v=a[prop(key)]
    values['a.'+key]=Array.isArray(v)?wallPattern(v):fmt(v)
  }
  return {type,hidden:false,values,spec:structuredClone(a[type+'Spec']||specDefaults(type))}
}
export function wallPoints(text,key){
  const points=parsePattern(text)
  const count=key==='railHoles'?8:16
  if(points.length>count||points.some(([u,v])=>u<=0||v<=0))
    throw Error('Inserisci fino a '+count+' coppie X/Y con due quote positive per ogni centro.')
  return points
}
function readInto(a,type,get){
  for(const key of keys[type]){
    const raw=get('a.'+key)
    if(typeof raw!=='string'||raw.length>500)throw Error('Quota non valida per '+key+'.')
    a[prop(key)]=key.endsWith('Holes')?wallPoints(raw,key):readNum(raw)
  }
}
export function checkedWallProfile(raw,spec,range){
  const {type,values}=raw,a=hangingDefaults()
  a.mode='rail'
  readInto(a,type,k=>values[k])
  a[type+'Spec']=spec
  checkWallProfile(a,type,range)
  return {name:spec.name,...wallProfile(a,type)}
}
function wallValues(type,get){
  const values=Object.fromEntries(keys[type].map(k=>['a.'+k,get('a.'+k)]))
  if(type==='hanger'&&values['a.plateHoles'].trim()){
    // Le quote dell'interasse restano disponibili quando si torna allo schema automatico.
    const defaults=hangingDefaults()
    for(const k of ['plateURear','plateV','platePitch']){
      const n=readNum(values['a.'+k])
      if(!(n>=1&&n<=(k==='plateV'?1000:300)&&Math.abs(n*100-Math.round(n*100))<1e-6))values['a.'+k]=fmt(defaults[k])
    }
  }
  return values
}
export function formWallProfile(type,get){
  const spec=specDefaults(type)
  for(const [k,v] of Object.entries(spec)){
    const val=get(type+'.'+k)
    spec[k]=typeof v==='string'?val.trim():readNum(val)
  }
  return {type,hidden:false,spec,values:wallValues(type,get)}
}

export function editWall(next,get){
  const mode=get('a.mode')
  if(mode!=='rail'){
    if(next.hanging?.mode==='rail')setHanging(next,'mode','none')
    return
  }
  if(next.base)throw Error('Per montare il binario imposta Zoccolo a 0 in Modello o Cucina. Puoi salvare i profili nel catalogo.')
  const a=next.hanging=copyHanging(next.hanging||{})
  for(const type of Object.keys(wallFamilies)){
    const {spec,values}=formWallProfile(type,get)
    readInto(a,type,k=>values[k])
    if(Object.values(spec).some(v=>v!==''&&v!==0))a[type+'Spec']=spec
    else delete a[type+'Spec']
  }
  a.gap=readNum(get('a.gap'))
  a.kitPrice=readNum(get('a.kitPrice'))
  setHanging(next,'mode','rail')
}
