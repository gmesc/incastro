import {clean} from './shop-dati.js'
import {diameters} from './domino.js'
import {fmt} from './misure.js'

// Parametri misurati in mm. I file non possono indicare percorsi di proprietà,
// comandi o nomi di funzioni. Le sole destinazioni sono definite qui.
const kerf=[.1,10,.01],travel=[.1,10000,.1]
const profiles={
  binario:{label:'Binario per sega a immersione',corsa:travel},
  immersione:{label:'Sega circolare a immersione',solco:kerf,corsa:travel},
  banco:{label:'Sega circolare da banco',solco:kerf,guida:[1,825,.1],trasversale:[.1,8000,.1],sezione:[1,8000,.1]},
  troncatrice:{label:'Troncatrice radiale',solco:kerf,larghezza:[.1,305,.1],spessore:[.1,88,.1]},
  fresa:{label:'Fresa diritta per scanalature',diametro:[.1,50,.01]},
  domino:{label:'Fresa DOMINO DF 500',diametro:[4,10,1]},
  domino700:{label:'Fresa DOMINO XL DF 700',diametro:[8,14,2]}
}
export const toolExamples=[
  {tipo:'binario',nome:'Binario di prova',corsa:1250},
  {tipo:'fresa',nome:'Fresa diritta di prova',diametro:6}
]
export const maxToolBytes=128*1024
const names=['tipo','nome']
const key=t=>t.tipo+'|'+t.nome.toLowerCase()
export function toolParameters(items){
  if(!Array.isArray(items)||items.length>100)throw Error('Puoi conservare fino a 100 utensili per progetto.')
  const used=new Set()
  return items.map((item,i)=>{
    const fail=msg=>{throw Error('Utensile '+(i+1)+' · '+msg)}
    const {tipo,nome}=item||{}
    if(typeof tipo!=='string'||!Object.hasOwn(profiles,tipo))fail('Tipo non riconosciuto.')
    if(typeof nome!=='string'||!nome||clean(nome,72)!==nome||/^[=+\-@]/u.test(nome))fail('Nome non valido.')
    const id=key(item)
    if(used.has(id))fail('Nome duplicato per questo tipo.')
    used.add(id)
    const profile=profiles[tipo],out={tipo,nome}
    for(const k of Object.keys(item)){
      if(names.includes(k))continue
      if(!Object.hasOwn(profile,k)||k==='label')fail('Parametro estraneo al tipo di utensile.')
      const [min,max,step]=profile[k],v=item[k]
      if(!Number.isFinite(v)||v<min||v>max||Math.abs(v/step-Math.round(v/step))>1e-6)fail(k+' da '+fmt(min)+' a '+fmt(max)+' mm.')
      if(tipo==='domino'&&!diameters.includes(v))fail('Diametro DOMINO non previsto per la DF 500.')
      out[k]=v
    }
    if(Object.keys(out).length===2)fail('Indica almeno una misura utile in mm.')
    return out
  })
}
export function mergeTools(current,more){
  const byName=new Map(toolParameters(current).map(o=>[key(o),o]))
  for(const o of toolParameters(more))byName.set(key(o),o)
  return toolParameters([...byName.values()])
}
export const toolFile=items=>JSON.stringify({formato:'incastro-utensili',versione:1,utensili:toolParameters(items)},null,2)
export function parseTools(source){
  if(typeof source!=='string'||source.length>maxToolBytes)throw Error('Il file utensili supera 128 KiB.')
  const raw=source.trim()
  let items
  if(raw.startsWith('{')){
    const data=JSON.parse(raw)
    if(data.formato!=='incastro-utensili'||data.versione!==1||Object.keys(data).some(k=>!['formato','versione','utensili'].includes(k)))
      throw Error('Scegli un file Incastro Utensili versione 1.')
    items=data.utensili
  }else{
    const [header,...rows]=raw.split(/\r?\n/),keys=header.split(';').map(k=>k.trim().toLowerCase())
    const allowed=new Set([...names,...Object.values(profiles).flatMap(o=>Object.keys(o).filter(k=>k!=='label'))])
    if(rows.length>100||new Set(keys).size!==keys.length||keys.some(k=>!allowed.has(k))||names.some(k=>!keys.includes(k)))
      throw Error('Usa il modello JSON o il CSV con intestazioni tipo;nome e misure separate da punto e virgola.')
    items=rows.filter(s=>s.trim()).map((line,i)=>{
      const fields=line.split(';')
      if(fields.length!==keys.length)throw Error('Numero di colonne errato alla riga '+(i+2)+'.')
      return Object.fromEntries(keys.flatMap((k,index)=>{
        const value=fields[index].trim()
        if(!value)return []
        if(names.includes(k))return [[k,value]]
        if(!/^\d+(?:[.,]\d+)?$/.test(value))throw Error('Verifica la misura alla riga '+(i+2)+'.')
        return [[k,Number(value.replace(',','.'))]]
      }))
    })
  }
  if(!items?.length)throw Error('Elenco utensili vuoto.')
  return toolParameters(items)
}
export const toolCaption=o=>profiles[o.tipo].label+' · '+Object.entries(o)
  .filter(([k])=>!names.includes(k)).map(([k,v])=>k+' '+fmt(v)+' mm').join(' · ')

export function applyTool(file,tool){
  const [t]=toolParameters([tool])
  const units=file.format==='incastro-cucina'?file.modules.map(m=>m.q):[file]
  const copy=(target,map)=>{
    for(const [from,to] of Object.entries(map))if(t[from]!==undefined)target[to]=t[from]
  }
  if(t.tipo==='troncatrice'){
    file.process??={}
    copy(file.process,{larghezza:'mitreMax',spessore:'mitreDepth',solco:'ksKerf'})
  }
  for(const p of units){
    if(t.tipo==='fresa')p.groove.bit=t.diametro
    if(t.tipo==='domino700')p.domino['xl'+t.diametro]=true
    if(t.tipo==='domino')p.domino['bit'+t.diametro]=true
    if(t.tipo==='binario'||t.tipo==='immersione'){
      copy(p.estimate,{corsa:'rail'})
      copy(p.stock,{solco:'tsc'})
    }
    if(t.tipo==='banco'){
      copy(p.stock,{solco:'dewalt'})
      copy(p.estimate,{guida:'fence',trasversale:'cross',sezione:'benchMax'})
    }
  }
}
