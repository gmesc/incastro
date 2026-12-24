import test from 'node:test'
import assert from 'node:assert/strict'
import {newProject} from '../src/mobile.js'
import {readKitchen,assemble,batchDrawings,kitchenRows} from '../src/cucina.js'

function box(w,h,rise=0,space=0){
  const q={...newProject(4),w,h,d:320,t:18,method:'none',topFit:'cover',bottomFit:'cover'}
  q.bays[0].n=0
  return {type:'custom',q,space,rise}
}
const shelves=(...modules)=>({format:'incastro-cucina',version:2,sharedPanels:{fullTop:false},
  name:'Libreria',level:1440,modules})
const at=(r,y)=>r.model.parts.filter(o=>o.kind==='H'&&o.xyz[1]===y)

test('un passante unico fra file sfalsate, anche in distinta, taglio e tavole',()=>{
  const raw=shelves(box(840,320),box(840,300,302,120))
  raw.sharedPanels.fullTop=true
  const k=readKitchen(raw)
  assert.deepEqual(readKitchen(JSON.parse(JSON.stringify(k))),k)
  const r=assemble(k)
  assert.deepEqual(r.conflicts,[])
  assert.deepEqual(r.model.fitIssues,[])
  assert.equal(r.model.parts.length,7)
  for(const y of [302,584]){
    const list=at(r,y)
    assert.equal(list.length,1)
    assert.deepEqual(list[0].xyz,[0,y,-320])
    assert.deepEqual(list[0].size,[960,18,320])
  }
  const ids=r.model.parts.map(o=>o.id).sort()
  assert.deepEqual(kitchenRows(r).slice(1).map(a=>a[0]).sort(),ids)
  assert.deepEqual(r.layout.sheets.flatMap(s=>s.items.map(o=>o.id)).sort(),ids)
  assert.deepEqual(batchDrawings(r).map(page=>page.piece.id).sort(),ids)
  assert.deepEqual(assemble(k).model.parts,r.model.parts)
})

test('una nicchia alta resta aperta, il passante laterale finisce sul montante unico',()=>{
  const r=assemble(readKitchen(shelves(box(510,620),box(758,420),box(632,218,402,492))))
  assert.deepEqual(r.conflicts,[])
  assert.equal(r.view.w,1250)
  assert.equal(at(r,402).length,1)
  assert.deepEqual(at(r,402)[0].xyz,[510,402,-320])
  assert.deepEqual(at(r,402)[0].size,[740,18,320])
  assert.equal(r.model.parts.filter(o=>o.kind==='V'&&o.xyz[0]===492).length,1)
  assert.deepEqual(at(r,602)[0].size,[1124,18,320])
})

test('non colma spazi vuoti, non fonde finiture diverse né ignora compenetrazioni',()=>{
  const a=box(400,320),b=box(380,320,0,180)
  assert.equal(at(assemble(readKitchen(shelves(a,b))),302).length,2)
  assert.throws(()=>assemble(readKitchen(shelves(a,box(400,320,320)))),/Doppio ripiano.*302 mm/)
  assert.throws(()=>assemble(readKitchen(shelves(a,box(400,320,300)))),/sovrapp|quota|spessore/i)
  const other=box(400,320,302)
  other.q.mat='noce'
  assert.throws(()=>assemble(readKitchen(shelves(a,other))),/material|finitur/i)
  const drilled=box(400,320,302)
  drilled.q.method='domino'
  const open=assemble(readKitchen(shelves(a,drilled))).model
  assert.equal(open.joints.length,4)
  assert.ok(open.joints.some(j=>j.face==='RP1'))
  assert.throws(()=>readKitchen({...shelves(a),sharedPanels:{fullTop:'no'}}))
  assert.throws(()=>readKitchen({...shelves(a),version:1}))
})

test('nelle composizioni indipendenti i moduli restano separati',()=>{
  const k=shelves(box(510,620),box(758,420))
  k.version=1
  delete k.sharedPanels
  const r=assemble(readKitchen(k))
  assert.equal(r.view.w,1268)
  assert.equal(r.model.parts.length,8)
  assert.equal(r.common.length,0)
})
