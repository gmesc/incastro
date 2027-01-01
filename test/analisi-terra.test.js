import test from 'node:test'
import assert from 'node:assert/strict'
import {design,bottomMount,round} from '../src/mobile.js'
import {newProject} from './storico.js'
import {loadPath,supportNotes} from '../src/appoggi.js'
import {variants} from '../src/verifiche.js'
import {compare} from '../src/assistente.js'
import {comparisonRows} from '../src/confronto.js'
import {comparisonBook,kitchenBook} from '../src/rapporti.js'
import {newKitchen,assemble} from '../src/cucina.js'

test('Fianchi a pavimento · appoggio nominale al netto della sola sezione della cava',()=>{
  for(const bottomFit of ['cover','between'])for(const backMode of ['applied','groove']){
    const p={...newProject(),floorSides:true,bottomFit,backMode}
    const m=design(p),path=loadPath(p,m)
    assert.equal(path.missing,0)
    assert.deepEqual(path.seats.map(s=>s.type),['floor','bottom','bottom','floor'])
    const foot=backMode==='groove'?round(20*306-8*6.3):20*300
    const divider=round(20*m.innerD)
    assert.deepEqual(path.seats.map(s=>s.area),[foot,divider,divider,foot])
    assert.equal(round(path.seats.reduce((sum,s)=>sum+s.force,0)),round(path.total))
    assert.match(supportNotes(p,path),/poggiano sul pavimento/)
    assert.doesNotMatch(supportNotes(p,path),/sulla faccia del fondo|arretrato di 20/)
  }
})

test('Analisi e assistente · il fondo rimane interno senza duplicare i montaggi equivalenti',()=>{
  const p={...newProject(),floorSides:true,bottomFit:'cover'}
  const before=structuredClone(p)
  const rows=variants(p)
  assert.deepEqual(rows.map(q=>[q.topFit,q.side,q.current]),[['between',1040,true],['cover',1020,false]])
  assert.ok(rows.every(q=>q.floorSides&&q.bottomFit==='cover'))
  const report=compare(p)
  assert.equal(report.rows.length,24)
  assert.ok(report.rows.every(o=>!o.covered&&o.q.bottomFit==='cover'&&bottomMount(o.q)==='between'))
  assert.ok(report.rows.every(o=>o.notes.some(n=>n.head==='Fianchi a terra')))
  assert.ok(report.rows.every(o=>!o.notes.some(n=>n.body.includes('rientra di 20 mm ai lati'))))
  const [header,...data]=comparisonRows(report)
  assert.ok(data.every(row=>row[header.indexOf('Fondo')]==='Tra i fianchi a terra'))
  const html=comparisonBook(p,report)
  assert.match(html,/Tra i fianchi a terra/)
  assert.doesNotMatch(html,/poggiano sulla faccia del fondo/)
  assert.deepEqual(p,before)
  p.base=0
  assert.equal(variants(p).length,4)
  assert.equal(bottomMount(p),'cover')
  assert.equal(loadPath(p,design(p)).seats[0].type,'bottom')
})

test('Rapporto cucina · distingue i moduli con fianchi a pavimento',()=>{
  const kitchen=newKitchen()
  kitchen.modules.push(structuredClone(kitchen.modules[0]))
  kitchen.modules[1].q.floorSides=true
  assert.match(kitchenBook(assemble(kitchen)),/Fianchi a terra, fondo interno · M02<\/p>/)
})
