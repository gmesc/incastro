// Tempi dell'intera preparazione CPU: contorni, UV, ombreggiatura e buffer.
// Una vista nuova per le prove a freddo. Mediana dopo tre iterazioni di riscaldamento.
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {assemble,readKitchen} from '../src/cucina.js'
import {design,readProject} from '../src/mobile.js'
import {allPockets} from '../src/ferramenta.js'
import {panelCache} from '../src/engine/panels.js'
import {installEngine,engine} from '../src/engine/kernel.js'
const example=async name=>JSON.parse(await readFile(new URL('../Esempi/'+name+'.incastro.json',import.meta.url)))
const view=readProject(await example('Libreria DOMINO'))
const cases=[{view,model:design(view)},assemble(readKitchen(await example('Cucina lineare.cucina')))]
function stats({view:p,model:m},detail){
  const measure=reuse=>{
    let store=panelCache(),times=[]
    for(let index=0;index<18;index++){
      if(!reuse)store=panelCache()
      const start=performance.now()
      store.begin()
      m.parts.forEach((o,i)=>{
        const holes=detail||m.holesByPart?.[o.id]?allPockets(m,o.id):[]
        const milled=holes.length||o.notches?.length||o.cutouts?.length?holes:null
        store.panel(p,m,o,i,detail||!!o.drawer||o.role==='door',milled)
      })
      store.finish()
      if(index>=3)times.push(performance.now()-start)
    }
    return +times.sort((a,b)=>a-b)[7].toFixed(2)
  }
  return {modello:p.name,pezzi:m.parts.length,motore:engine()?'C++ / WASM':'JS',dettaglio:detail,nuova_ms:measure(false),riuso_ms:measure(true)}
}
const rows=[]
for(const cpp of [false,true]){
  if(cpp)await installEngine(await readFile(new URL('../src/engine/incastro.wasm',import.meta.url)))
  for(const c of cases)for(const detail of [false,true])rows.push(stats(c,detail))
}
console.table(rows)

const reports=new URL('../.build/reports/',import.meta.url)
await mkdir(reports,{recursive:true})
await writeFile(new URL('geometrie.json',reports),JSON.stringify(rows,null,2)+'\n')
