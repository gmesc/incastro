import {storage} from './runtime/storage.js'
import {clean} from './shop-dati.js'

const key='incastro.schemi.v1'
export const sequences=['DSD','SDS','SDDS']
export const patternText=s=>[...s].join(' / ')
// In chiaro per chi legge: la sigla resta solo nel nome salvato.
export const patternWords=s=>[...s].map(k=>k==='S'?'serraggio':'tassello').join(' · ')
export const presets=sequences.map(layout=>({layout,name:patternText(layout)}))
export const validPattern=s=>typeof s==='string'&&/^(?=.*S)(?=.*D)[DS]{2,32}$/.test(s)

export function readPattern(p){
  if(typeof p?.name!=='string'||!p.name||clean(p.name,48)!==p.name||!validPattern(p.layout))
    throw Error('Schema non valido. Usa un nome di massimo 48 caratteri e da 2 a 32 elementi con almeno un D e una S.')
  return {name:p.name,layout:p.layout}
}
export function catalog(){
  const data=JSON.parse(storage.getItem(key)??'[]')
  if(!Array.isArray(data))throw Error('Catalogo degli schemi non leggibile.')
  return data.map(readPattern)
}
export function savePattern(name,layout){
  const pattern=readPattern({name:name.trim(),layout}),items=catalog()
  if([...presets,...items].some(o=>o.name.toLowerCase()===pattern.name.toLowerCase()))
    throw Error('Nome già utilizzato. Scegli un altro nome.')
  storage.setItem(key,JSON.stringify([...items,pattern]))
  return pattern
}
export function removePattern(pattern){
  const items=catalog().filter(o=>o.name!==pattern.name||o.layout!==pattern.layout)
  storage.setItem(key,JSON.stringify(items))
}
