import test from 'node:test'
import assert from 'node:assert/strict'
import {readProject,design} from '../src/mobile.js'
import {newProject} from './storico.js'
import {frontZones,doorHand,zoneAt} from '../src/spazi.js'
import {consecutive,selectionState} from '../src/gruppi-frontali.js'
import {placeHardware} from '../src/scelta-ferramenta.js'
import {profileTemplate,articleWithProfile} from '../src/inventario-ferramenta.js'
import {drawerDefaults} from '../src/ferramenta.js'
import {assignSpace} from '../src/scelta-spazi.js'

const article=articleWithProfile(null,{name:'Test',price:5},profileTemplate('hinge'))
const front={front:'single',hand:'dx',article,pose:'inset'}
const doors=p=>design(p).parts.filter(o=>o.role==='door'&&o.bay===0)
const project=(n=2)=>{
  const p=newProject()
  p.bays[0].n=n
  return p
}

test('Caselle non ordinate e selezioni discontinue producono intervalli separati senza riempire i vuoti',()=>{
  assert.deepEqual(consecutive([3,2,0,5]),[[0,0],[2,3],[5,5]])
  const p=project(4)
  p.h=2020
  const before=assignSpace(p,0,2,'drawers',2)
  const next=placeHardware(before,0,[4,1,3,0],{...front,layout:'joined'})
  assert.deepEqual(frontZones(next.bays[0]).map(z=>[z.first,z.last]),[[0,1],[2,2],[3,4]])
  assert.equal(doors(next).length,2)
  assert.equal(design(next).drawers.length,2)
  assert.equal(before.bays[0].doors,0)
  assert.equal(selectionState(next.bays[0],[0,1,3,4]).layout,'joined')
  assert.throws(()=>placeHardware(p,0,[],front),/Seleziona/)
  for(const ids of [[-1,0],[0,0],[5],[1.5]])assert.throws(()=>placeHardware(p,0,ids,front))
})

test('A parità di ripiani un’anta unica e tre ante separate producono pannelli, guide di foratura e quantità diverse',()=>{
  const p=project(),all=[2,1,0]
  const single=placeHardware(p,0,all,{...front,layout:'joined'})
  const separate=placeHardware(single,0,all,{...front,layout:'separate'})
  assert.equal(doors(single).length,1)
  assert.equal(doors(separate).length,3)
  assert.ok(doors(separate).every(o=>o.hand==='dx'))
  assert.equal(design(single).hinges.length,2)
  assert.equal(design(separate).hinges.length,6)
  assert.equal(single.fittings[0].qty,2)
  assert.equal(separate.fittings[0].qty,6)
  const shelf=q=>design(q).parts.find(o=>o.id==='R1.1')
  assert.ok(shelf(single).size[2]<shelf(separate).size[2])
  assert.equal(selectionState(separate.bays[0],all).layout,'separate')
  const restored=readProject(JSON.parse(JSON.stringify(separate)))
  assert.deepEqual(frontZones(restored.bays[0]),frontZones(separate.bays[0]))
  assert.deepEqual(design(restored).hardwareIssues,[])
  const pair=placeHardware(separate,0,[1,2],{front:'double',layout:'joined'})
  assert.equal(doors(pair).length,3)
  assert.deepEqual(frontZones(pair.bays[0]).map(z=>[z.first,z.last,z.doors]),[[0,0,1],[1,2,2]])
  assert.equal(doorHand(pair.bays[0],zoneAt(pair.bays[0],0)),'dx')
})

test('Dividere solo il centro di una porta lascia la mano delle parti esterne e gli altri vani invariati',()=>{
  const before=placeHardware(project(),0,[0,1,2],{...front,layout:'joined'})
  const changed=placeHardware(before,0,[1],{front:'single',hand:'sx',layout:'separate'})
  assert.deepEqual(doors(changed).map(o=>o.hand),['dx','sx','dx'])
  assert.deepEqual(changed.bays.slice(1),before.bays.slice(1))
  const blank=placeHardware(before,0,[1],{front:'open'})
  assert.deepEqual(doors(blank).map(o=>o.space),[0,2])
  assert.equal(blank.fittings[0].qty,4)
  assert.equal(design(before).parts.filter(o=>o.role==='shelf').length,design(changed).parts.filter(o=>o.role==='shelf').length)
})

test('Le pile sono indipendenti dagli intervalli delle ante. I ripiani si eliminano solo con una scelta esplicita',()=>{
  const p=project()
  const multiple=placeHardware(p,0,[2,1,0],{front:'drawers',count:1})
  assert.equal(multiple.bays[0].n,2)
  assert.equal(design(multiple).drawers.length,3)
  const combined=placeHardware(multiple,0,[0,1,2],{front:'drawers',count:3,replaceShelves:true})
  assert.equal(combined.bays[0].n,0)
  assert.equal(combined.bays[0].drawers.count,3)
  assert.throws(()=>placeHardware(p,0,[2,1],{front:'drawers',replaceShelves:true}))
  assert.throws(()=>placeHardware(p,0,-1,{front:'drawers'}))
  const touched=project(2)
  touched.bays[0].drawers={...drawerDefaults(),count:2,heights:[106]}
  assert.equal(placeHardware(touched,0,[1,2],{...front,layout:'joined'}).bays[0].drawers.heights[0],106)
})
