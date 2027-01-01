import test from 'node:test'
import assert from 'node:assert/strict'
import {readProject,design} from '../src/mobile.js'
import {newProject} from './storico.js'
import {montaggio} from '../src/montaggio.js'

const mobile=()=>({...newProject(1),w:1200,h:840,d:606,base:80,
  plinth:{mode:'inset',front:50,rear:30,left:25,right:45,rails:2,short:'all'},
  supports:{mode:'uniform',count:1,centers:[]}})
const get=(m,id)=>m.parts.find(o=>o.id===id)

test('Zoccolo con quattro rientri indipendenti e posa a filo, quote dal corpo',()=>{
  const p=mobile(),q=readProject(p),m=design(q)
  assert.deepEqual(get(m,'Z1').xyz,[25,0,-70])
  assert.deepEqual(get(m,'Z2').xyz,[25,0,-550])
  assert.deepEqual(get(m,'Z1').size,[1130,80,20])
  assert.deepEqual(get(m,'Z4').xyz,[1135,0,-530])
  assert.deepEqual(get(m,'Z5').size,[20,80,460])
  assert.equal(get(m,'Z5').centerX,590)
  assert.equal(m.joints.filter(j=>j.family==='plinth').length,6)
  q.plinth.mode='flush'
  const full=design(q)
  assert.deepEqual(get(full,'Z1').xyz,[0,0,-20])
  assert.equal(get(full,'Z1').a,1200)
  assert.equal(get(full,'Z3').a,540)
  assert.equal(p.plinth.mode,'inset')
  assert.ok(!design({...q,base:0}).parts.some(o=>o.role==='base'))
})

test('Tre fasce lasciano due luci da 220 mm, traversi corti separati e mortase opposte sfalsate',()=>{
  const p=mobile()
  p.plinth.rails=3
  const m=design(p),middle=get(m,'ZL1')
  assert.deepEqual(middle.xyz,[45,0,-310])
  assert.equal(middle.a,1090)
  assert.deepEqual(m.parts.filter(o=>o.support).map(o=>[o.xyz[2],o.size[2]]),[[-290,220],[-530,220]])
  assert.deepEqual(m.issues,[])
  assert.deepEqual(m.alerts,[])
  assert.equal(m.joints.filter(j=>j.family==='plinth').length,10)
  const pair=m.joints.filter(j=>j.face==='ZL1')
  assert.equal(pair.length,2)
  assert.notDeepEqual(pair[0].marks,pair[1].marks)
  const step=montaggio(p,m).find(s=>s.parts.includes('Z1'))
  assert.ok(step.parts.includes('ZL1'))
  assert.match(step.text,/50 mm/)
  assert.match(step.text,/30 mm/)
  assert.match(step.text,/25 mm/)
  assert.match(step.text,/45 mm/)
  p.plinth.short='alternate'
  p.supports.count=3
  assert.deepEqual(design(p).parts.filter(o=>o.support).map(o=>o.xyz[2]),[-290,-530,-290])
  p.floorSides=true
  assert.equal(get(design(p),'ZL1').a,1160)
  assert.throws(()=>readProject({...p,plinth:{...p.plinth,rails:6},d:300}),/traverse/i)
  for(const patch of [{front:-2},{rear:0.01},{mode:'err'},{short:'x'},{rails:99},{rails:2.1},{left:1200}])
    assert.throws(()=>readProject({...p,floorSides:false,plinth:{...p.plinth,...patch}}))
})
