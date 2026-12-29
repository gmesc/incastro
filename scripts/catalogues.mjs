import {readFile} from 'node:fs/promises'
import {tableCatalogue} from '../src/famiglie.js'
import {openerCatalogue} from '../src/aperture.js'
import {camCatalogue} from '../src/eccentrici.js'
import {readShop} from '../src/shop-dati.js'

// Elenco esplicito: copiare un import nella cartella non lo rende distribuibile.
const included=['cappe','connettori','elettrodomestici','inserti-metrici','lavelli','rubinetteria','viti-legno','viti-metriche']
const load=async file=>JSON.parse(await readFile(file,'utf8'))
export async function catalogues({local=false,empty=false,personal=new URL('../Dati locali/Shop.json',import.meta.url)}={}){
  if(empty)return []
  const stock=await load(new URL('../src/catalogo-base.json',import.meta.url))
  for(const name of included)stock.push(await load(new URL('../Cataloghi/'+name+'.json',import.meta.url)))
  stock.push(tableCatalogue(),camCatalogue(),openerCatalogue())
  readShop(stock)
  if(!local)return stock
  let extra
  try{extra=await load(personal)}catch(e){if(e.code==='ENOENT')return stock;throw e}
  if(!Array.isArray(extra))extra=[extra]
  if(!extra.length)return stock
  const ids=new Set(readShop(extra).map(x=>x.id))
  const result=[...extra]
  for(const doc of stock){
    const prodotti=doc.prodotti.filter(p=>!ids.has(p.id))
    if(prodotti.length)result.push({...doc,prodotti})
  }
  readShop(result)
  return result
}
