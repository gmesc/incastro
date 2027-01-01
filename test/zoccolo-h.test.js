import test from 'node:test'
import assert from 'node:assert/strict'
import {readProject,design} from '../src/mobile.js'
import {newProject} from './storico.js'
import {plinthDefaults,railLayout,setPlinth} from '../src/rinforzi.js'
import {montaggio} from '../src/montaggio.js'
import {assemblyGuide} from '../src/percorso.js'
import {previewContext} from '../src/strumenti.js'
import {mitreOptions} from '../src/coste.js'

test('Zoccolo a H · traversa longitudinale centrata fra i due lati o i fianchi estesi',()=>{
  for(const floorSides of [false,true]){
    const p=newProject()
    Object.assign(p,{w:1200,d:606,base:80,floorSides,baseToBottom:true,plinth:{...plinthDefaults(),rails:1},
      supports:{mode:'uniform',count:2,centers:[]}})
    const q=readProject(structuredClone(p)),m=design(q)
    const sides=floorSides?['F1','F2']:['Z3','Z4']
    const feet=m.parts.filter(o=>o.role==='base')
    assert.deepEqual(feet.map(o=>o.id),floorSides?['Z1']:['Z1','Z3','Z4'])
    assert.deepEqual(feet[0].xyz,floorSides?[20,0,-310]:[40,0,-320])
    assert.deepEqual(feet[0].size,[floorSides?1160:1120,80,20])
    assert.deepEqual(railLayout(q).positions,[floorSides?290:300])
    if(!floorSides){
      assert.deepEqual(feet[1].xyz,[20,0,-580])
      assert.deepEqual(feet[1].size,[20,80,540])
      assert.equal(feet[2].xyz[0],1160)
    }
    assert.ok(!mitreOptions(q).some(o=>o.a?.role==='base'))
    assert.deepEqual(m.issues,[])
    assert.deepEqual(m.alerts,[])
    assert.deepEqual(m.joints.filter(j=>j.edge==='Z1').map(j=>j.face),floorSides?sides:[...sides,'B1'])
    const guide=assemblyGuide(previewContext(q))
    assert.deepEqual(guide.flatMap(s=>s.ids).sort(),m.parts.map(o=>o.id).sort())
    for(const text of [guide,montaggio(q,m)].map(steps=>steps.map(s=>s.text).join(' '))){
      assert.match(text,/a H/)
      assert.doesNotMatch(text,/Z2\b/)
    }
    setPlinth(q,'rails',2)
    assert.equal(design(q).parts.filter(o=>o.support).length,2)
  }
})

test('Il rientro di Z2 libera la cava sui fianchi o sul fondo senza alterare i tre bordi a filo',()=>{
  for(const floorSides of [false,true]){
    const p={...newProject(),floorSides,backMode:'groove',baseToBottom:true,plinth:{...plinthDefaults(),mode:'flush'}}
    const blocked=design(p)
    assert.ok(blocked.issues.some(s=>s.includes('scanalatura')))
    assert.equal(blocked.tenons.length,0)
    assert.equal(blocked.rearSuggestion,13)
    setPlinth(p,'flushRear',blocked.rearSuggestion)
    const m=design(readProject(p))
    assert.deepEqual(m.issues,[])
    assert.ok(m.tenons.length)
    const get=id=>m.parts.find(o=>o.id===id)
    assert.equal(get('Z1').xyz[2],-20)
    assert.equal(get('Z2').xyz[2],-293)
    assert.equal(get('Z2').size[0],floorSides?1120:1160)
    if(!floorSides)assert.equal(get('Z3').size[2],253)
    assert.equal(m.rearSuggestion,undefined)
    assert.throws(()=>readProject({...p,plinth:{...p.plinth,flushRear:-2}}))
  }
})
