// Dati sintetici e schede di riferimento del progetto. I cataloghi
// personali e lo stato del browser non partecipano alla generazione.
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {equippedKitchen,workshopKitchen,batchDrawings,kitchenRows} from './cucina.js'
import {readShop} from './shop-dati.js'
import {previewContext} from './strumenti.js'
import {encodeCSV} from './scambio.js'
import {cutoutRows} from './piani.js'
import {standaloneDrawings} from './tavole.js'
import {programBook} from './programma.js'
import {production} from './processo.js'
import {roomSheet} from './rilievo.js'
import {kitchenSheets} from './rapporti.js'
import {connectorKind,family} from './fissaggi.js'
import {fastenerRows} from './fissaggi-confronto.js'
import {purchases,purchaseRows} from './shop-progetto.js'

const names=['cappe','elettrodomestici','lavelli','rubinetteria','connettori','inserti-metrici','viti-legno','viti-metriche']
const products=readShop(await Promise.all(names.map(async name=>JSON.parse(await readFile(new URL('../Cataloghi/'+name+'.json',import.meta.url),'utf8')))))
const list=products.filter(connectorKind).sort((a,b)=>family(a).localeCompare(family(b))||a.name.localeCompare(b.name,'it',{numeric:true}))
const dir=new URL('../Esempi/',import.meta.url)
const original=previewContext({...equippedKitchen(products),name:'Cucina da verificare'})
const ctx=previewContext(workshopKitchen(products)),{file,layout,model}=ctx
const errors=[...ctx.conflicts,...ctx.issues,...model.hardwareIssues,...model.fitIssues,...layout.unplaced]
if(errors.length)throw Error(errors.join(' '))
const tasks=production(ctx)
const asJson=v=>JSON.stringify(v,null,2)+'\n'
const order=purchases(null,layout,ctx)
const out=[
  ['Cucina con incassi.cucina.incastro.json',asJson(file)],
  ['Cucina da verificare.cucina.incastro.json',asJson(original.file)],
  ['Cucina con incassi - Tagli.html',kitchenSheets(ctx).replace(/^[ \t]+$/gm,'')],
  ['Cucina con incassi - Pannelli.csv',encodeCSV(kitchenRows(ctx))],
  ['Cucina con incassi - Scassi.csv',encodeCSV(cutoutRows(model))],
  ['Cucina con incassi - Tavole.html',standaloneDrawings(file,batchDrawings(ctx))],
  ['Cucina con incassi - Lavorazioni.html',programBook(file.name,tasks.current,new Set(),tasks.warn)],
  ['Cucina con incassi - Rilievo.html',roomSheet(ctx)],
  ['Cucina con incassi - Acquisti Shop.csv',encodeCSV(purchaseRows(order))],
  ['Fissaggi - Confronto 18 mm.csv',encodeCSV(fastenerRows(list,18,1))]
]
for(const [path,data] of out){
  if(!data||/NaN|undefined|Infinity|file:\/\//.test(data))throw Error('Verifica le quote e i riferimenti in '+path)
}
await mkdir(dir,{recursive:true})
for(const [path,data] of out)await writeFile(new URL(path,dir),data,'utf8')
console.log(out.length+' file · '+model.parts.length+' pannelli · '+layout.sheets.length+' fogli · '+list.length+' fissaggi')
