import {test} from 'node:test'
import assert from 'node:assert/strict'
import {design,stockOf} from '../src/mobile.js'
import {newProject} from './storico.js'
import {plan} from '../src/tagli.js'
import {exportOBJ} from '../src/scambio.js'
import {recognize} from '../src/riconoscimento.js'
import {readReference} from '../src/riferimento.js'
import {panelRows,stockPlan,jointRows,cutRows} from '../src/importazione.js'
import {book} from '../src/stampa.js'
import {compare} from '../src/assistente.js'
import {comparisonRows} from '../src/confronto.js'
function rectangular(data){assert(data.every(r=>r.length===data[0].length&&!r.some(cell=>cell===undefined||/NaN|undefined/.test(cell))))}
const read=async src=>recognize(await readReference(new File([src],'nome.obj')))

test('Distinte e CSV di confronto rettangolari anche con esclusioni. Nessun dato personale dai nomi',async()=>{
  const p=newProject()
  p.name='<script>x</script>'
  p.stock.saw='mixed'
  p.estimate.cross=400
  p.backMode='groove'
  const m=design(p),raw=exportOBJ(m)
  assert(!raw.includes(p.name))
  const result=await read(raw)
  const options=result.panels.map((o,i)=>i===1?'exclude':'a')
  const cut=stockPlan(result,p,options)
  assert.equal(cut.parts.length,15)
  rectangular(panelRows(result,options,cut))
  rectangular(jointRows(result))
  rectangular(cutRows(cut))
  assert(cutRows(cut).some(a=>a.includes('DWE7492')))
  assert(jointRows(result).filter(a=>a.includes('Inserimento in cava')).length===4)
  const report=comparisonRows(compare(p))
  rectangular(report)
  assert.equal(report.length,49)
  assert(!JSON.stringify(report).includes(p.name))
  p.estimate.altT=8
  rectangular(comparisonRows(compare(p)))
  p.stock.w=100
  const outside=stockPlan(result,p,options)
  assert.throws(()=>cutRows(outside))
  rectangular(panelRows(result,options,outside))
  rectangular(comparisonRows(compare(p)))
})

test('Piano autonomo da una sola tavola, vena controllabile anche se manca un mobile parametrico',async()=>{
  const p=newProject(),size=[500,18,270]
  const r=await read(exportOBJ({parts:[{id:'unico',size,xyz:[0,0,0]}]}))
  assert.equal(r.project,undefined)
  p.stock={...p.stock,w:270,h:500,trim:0}
  assert.equal(stockPlan(r,p,['a']).layout.unplaced.length,1)
  const cut=stockPlan(r,p,['b'])
  assert.equal(cut.layout.sheets[0].cuts.length,0)
  rectangular(cutRows(cut))
  assert.equal(cutRows(cut).length,2)
  assert(stockPlan(r,p,['free']).layout.sheets[0].items[0].rotated)
  assert(stockPlan(r,p,['exclude']).blocked)
})

test('Un incrocio senza cava blocca il piano finché entrambi i pezzi sono inclusi',async()=>{
  const p=newProject()
  const parts=[{id:'A',size:[20,600,250],xyz:[0,0,0]},{id:'B',size:[300,20,250],xyz:[12,45,0]}]
  const r=await read(exportOBJ({parts}))
  const x=stockPlan(r,p,['a','a'])
  assert.match(x.blocked,/Interferenza/)
  assert.throws(()=>cutRows(x))
  assert.equal(stockPlan(r,p,['a','exclude']).layout.sheets.length,1)
})

test('Fascicolo con solco e sega di ciascuna passata per il flusso combinato',()=>{
  const p=newProject(),m=design(p)
  p.stock.saw='mixed'
  p.estimate.cross=400
  const layout=plan(m.parts,stockOf(p)),html=book(p,m,layout)
  for(const [saw,label] of [['tsc','TSC · 1,8'],['dewalt','DWE T · 2,8']]){
    assert.equal(html.split(label).length-1,layout.sheets.flatMap(s=>s.cuts.filter(c=>c.saw===saw)).length)
  }
  assert(!/NaN|undefined/.test(html))
})
