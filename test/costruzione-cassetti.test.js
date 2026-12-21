import test from 'node:test'
import assert from 'node:assert/strict'
import {hardwareExample,concealedExample,design,readProject} from '../src/mobile.js'
import {frontPlan,projection} from '../src/posa.js'

const piece=(m,key)=>m.parts.find(o=>o.id===m.drawers[0][key])
test('Ante e frontali cassetto hanno spessori e piani di posa indipendenti',()=>{
  const q=hardwareExample()
  q.frontT=17
  q.drawerFrontT=23
  const r=q.bays[0].drawers
  r.innerT=12
  r.rearT=16
  r.floorMount='inside'
  r.floorRise=9
  const m=design(readProject(q)),box=m.drawers[0],floor=piece(m,'floor')
  assert.equal(projection(q),23)
  assert.equal(m.parts.find(o=>o.role==='door').t,17)
  assert.equal(piece(m,'face').t,23)
  assert.equal(piece(m,'back').t,16)
  assert.equal(piece(m,'inner').t,12)
  assert.equal(floor.xyz[1],box.y+9)
  assert.equal(floor.size[0],box.boxW-2*r.sideT)
  assert.equal(floor.size[2],box.boxD-28)
  assert.equal(floor.xyz[2],piece(m,'back').xyz[2]+16)
  assert.equal(floor.xyz[2]+floor.size[2],piece(m,'inner').xyz[2])
  q.bays[0].fronts={door:'overlay',drawer:'inset'}
  assert.equal(projection(q),17)
  assert.equal(frontPlan(q,q.bays[0]).drawerZ,-23)
})
test('Guide nascoste con spessori diversi mantengono ganci su CR e clip sotto CB',()=>{
  const q=concealedExample(),r=q.bays[0].drawers
  Object.assign(r,{rearT:17,innerT:11,floorMount:'applied',floorRise:37})
  const m=design(readProject(q)),floor=piece(m,'floor')
  assert.deepEqual(m.hardwareIssues,[])
  assert.equal(floor.xyz[1],m.drawers[0].y+r.concealed.rise)
  assert.equal(floor.size[2],r.depth-28)
  assert.equal(piece(m,'back').t,17)
  assert.equal(piece(m,'inner').t,11)
  assert.equal(m.slides[0].hidden.clips[0][2],-11-14)
})
test('I vecchi cassetti seguono le sponde. Quote impossibili vengono respinte',()=>{
  const q=hardwareExample(),r=q.bays[0].drawers
  q.frontT=17
  const m=design(readProject(q))
  assert.equal(piece(m,'face').t,17)
  assert.equal(piece(m,'inner').t,r.sideT)
  assert.equal(piece(m,'back').t,r.sideT)
  assert.equal(piece(m,'floor').size[2],r.depth)
  r.floorMount='inside'
  r.floorRise=245
  assert.throws(()=>design(q),/rialzato/)
  r.floorRise=0
  r.innerT=2
  assert.throws(()=>design(q),/controfrontale/)
  r.innerT=15
  q.drawerFrontT=-2
  assert.throws(()=>design(q),/frontali/)
})
