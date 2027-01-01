import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fromTemplate,design,readProject,stockOf,round} from '../src/mobile.js'
import {newProject} from './storico.js'
import {predefinito} from '../src/finiture.js'
import {plan} from '../src/tagli.js'
import {readReference} from '../src/riferimento.js'
import {recognize} from '../src/riconoscimento.js'
import {stockPlan} from '../src/importazione.js'
import {jointDetail} from '../src/dettaglio.js'
import {compare} from '../src/assistente.js'
import {cutBook,comparisonBook} from '../src/rapporti.js'
const path=name=>new URL('../Esempi/'+name,import.meta.url)
const model=async name=>recognize(await readReference(new File([await readFile(path(name))],name)))

test('Esempio pratico. La proposta divide il vano e preserva gli ingombri con stime esplicite',async()=>{
  const p=readProject(JSON.parse(await readFile(path('Ripiani lunghi.incastro.json'),'utf8')))
  const result=compare(p)
  assert.equal(result.rows.length,96)
  const {current:c,recommended:r}=result
  assert.equal(c.status,'review')
  assert.equal(r.bay,1)
  assert.deepEqual(r.lights,[560,560])
  assert.equal(round(c.sag),3.863)
  assert.equal(round(r.sag),.416)
  assert.equal(round(r.cost-c.cost),20.56)
  assert.equal(round(r.minutes-c.minutes),43.2)
  const text=comparisonBook(p,result)
  assert.match(text,/Attuale/)
  assert.match(text,/0,416 mm/)
  assert.match(text,/3,863 mm/)
  assert.match(text,/289,84/)
  assert.match(text,/24 kg/)
  assert.doesNotMatch(text,/undefined|NaN/)
})
test('Libreria di prova. Il piano importato è identico a quello del progetto dopo la ricostruzione',async()=>{
  const r=await model('Libreria con scanalature.obj')
  assert(r.project)
  const cut=stockPlan(r,r.project,r.panels.map(()=>'a'))
  const fromProject=plan(design(r.project).parts,stockOf(r.project))
  assert.deepEqual(cut.layout,fromProject)
  const html=cutBook(r,cut)
  assert.match(html,/16 inclusi su 16/)
  assert.match(html,/Foglio 2 di 2/)
  assert.doesNotMatch(html,/undefined|NaN/)
  for(const j of r.joints.filter(o=>o.g)){
    const text=jointDetail(j)
    assert.match(text,/Cava 6,3 mm/)
    assert.match(text,/7,5 mm/)
    assert.match(text,/0,15 \/ 0,15 mm/)
  }
})
test('Giunto con due asole. La sezione riporta gli scavi e i centri sui rispettivi pezzi',async()=>{
  const r=await model('Giunto con asole.obj')
  assert.equal(r.panels.length,2)
  assert.equal(r.joints.length,1)
  assert.equal(r.joints[0].type,'slot')
  const content=jointDetail(r.joints[0])
  assert.match(content,/5 × 18 mm/)
  assert.match(content,/Y 10 · Z 150/)
  assert.match(content,/Y 350 · Z 150/)
  assert.doesNotMatch(content,/DOMINO|undefined|NaN/)
})
test('Il profilo sopravvive al cambio di modello e i prezzi seguono lo scambio degli spessori',()=>{
  // Il modello nuovo nasce con lo spessore predefinito: se coincide con lo spessore B, i prezzi si scambiano.
  const p=newProject();p.t=23;p.estimate.altT=predefinito.t
  Object.assign(p.estimate,{bodyPrice:123,altPrice:78,tsc:2.3,split:true})
  p.stock.saw='mixed'
  const q=fromTemplate(2,p)
  assert.deepEqual([q.estimate.bodyPrice,q.estimate.altPrice,q.estimate.altT],[78,123,23])
  assert.equal(q.estimate.tsc,2.3)
  assert.equal(q.estimate.split,false)
  assert.equal(q.stock.saw,'mixed')
  delete p.estimate.cross
  assert.equal(readProject(p).estimate.cross,0)
})
test('Il controllo delle corse trasversali è indipendente dalla guida e cambia anche le assegnazioni miste',()=>{
  const p=newProject()
  p.stock.saw='mixed'
  const a=compare(p)
  assert.equal(a.current.runs.dewalt,0)
  assert(a.rows.filter(o=>o.q.stock.saw==='dewalt').every(o=>o.status==='review'))
  p.estimate.cross=400
  const b=compare(p)
  assert.equal(b.current.runs.dewalt,4)
  assert.equal(b.current.maxCross,300)
  assert.equal(b.current.maxStop,0)
  assert(b.rows.filter(o=>o.q.stock.saw==='dewalt').every(o=>o.status==='review'))
})
test('Rapporto con piano impossibile, progetto senza ripiani e nome non fidato',()=>{
  const p=newProject(4)
  p.bays[0].n=0;p.name='<img onerror=alert(1)>'
  const r=compare(p)
  const a=comparisonBook(p,r)
  assert.match(a,/Senza ripiani/)
  assert(!a.includes('<img'))
  p.stock.w=350;p.stock.h=200
  const b=comparisonBook(p,compare(p))
  assert.match(b,/Nessuna proposta/)
  assert.doesNotMatch(b,/NaN|undefined/)
})
