import {test} from 'node:test'
import assert from 'node:assert/strict'
import {design,round} from '../src/mobile.js'
import {newProject} from './storico.js'
import {loadPath} from '../src/appoggi.js'
import {compare} from '../src/assistente.js'

test('Reazioni dei due estremi per carichi simmetrici. Si sommano entrambi i vani sui divisori',()=>{
  const p=newProject()
  for(const mode of ['center','uniform']){
    p.load.mode=mode
    const path=loadPath(p,design(p))
    const N=(20+360*300*20*650/1e9)*9.80665
    assert.equal(round(path.total),round(5*N))
    assert.deepEqual(path.seats.map(o=>o.shelves),[2,3,3,2])
    assert.deepEqual(path.seats.map(o=>round(o.force)),[N,1.5*N,1.5*N,N].map(round))
    assert.equal(round(path.seats.reduce((s,o)=>s+o.force,0)),round(path.total))
  }
})
test('Fianchi da 20 su zoccolo arretrato di 20. Nessun appoggio diretto con il fondo interno',()=>{
  const p=newProject(),a=loadPath(p,design(p))
  assert.equal(a.missing,2)
  assert.deepEqual(a.seats.map(o=>o.area),[0,6000,6000,0])
  const r=compare(p)
  assert.equal(r.recommended.q.bottomFit,'cover')
  assert.equal(r.current.sag,r.recommended.sag)
  assert.equal(r.current.cost,r.recommended.cost)
  assert.equal(r.current.waste,r.recommended.waste)
  p.bottomFit='cover'
  const b=loadPath(p,design(p))
  assert.equal(b.missing,0)
  assert.equal(b.seats[0].area,6000)
  p.backMode='groove'
  const c=loadPath(p,design(p))
  assert.equal(c.seats[0].area,round(20*(306-6.3)))
  assert.equal(c.seats[1].area,round(20*286.7))
})
test('Appoggio parziale sul telaio e assenza di dati sul supporto esterno',()=>{
  const p=newProject()
  p.t=23
  const path=loadPath(p,design(p))
  assert.deepEqual(path.seats.map(o=>o.type),['plinth','bottom','bottom','plinth'])
  assert.equal(path.seats[0].area,3*(300-60))
  p.base=0
  const wall=loadPath(p,design(p)).seats[0]
  assert.equal(wall.type,'external')
  assert.equal(wall.area,null)
})
