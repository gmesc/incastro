import test from 'node:test'
import assert from 'node:assert/strict'
import {newProject,readProject,design} from '../src/mobile.js'
import {wardrobe} from '../src/scelta-mobile.js'
import {slideDefaults} from '../src/scorrevoli.js'
import {plinthDefaults} from '../src/rinforzi.js'

const unit=()=>{
  const q=wardrobe(newProject())
  q.stock.w=3200;q.stock.h=2050
  q.backMode='dominoInner';q.back=19;q.backInset=0
  q.smartBack={groups:[
    {layout:'auto',kind:'domino',t:19,inset:0,cells:['1.1','2.1','3.1']},
    {layout:'auto',kind:'groove',t:6,groove:{...q.groove},cells:['1.2','1.3','2.3']}
  ]}
  return q
}
test('Armadio misto con due schiene indipendenti e cava sulla sola faccia superiore di R1.1',()=>{
  const p=unit(),q=readProject(p),m=design(q)
  assert.deepEqual(q.smartBack,p.smartBack)
  const [s,t]=m.parts.filter(o=>o.role==='back')
  assert.equal(s.t,19);assert.equal(t.t,6)
  assert.equal(s.size[0],1460);assert.equal(t.size[0],1475)
  const shelf=m.parts.find(o=>o.id==='R1.1')
  assert.equal(shelf.size[2],m.D)
  assert.equal(shelf.routes.length,1)
  assert.equal(shelf.routes[0].face,'sopra')
  assert.equal(shelf.routes[0].width,6.3)
  assert.equal(shelf.routes[0].length,1460)
  assert.equal(m.parts.find(o=>o.id==='D1').size[2],m.D-19)
  assert.equal(m.parts.find(o=>o.id==='D5').size[2],m.D-19.3)
  assert.ok(m.clashes.some(c=>c.edge==='S1'&&c.face==='R1.1'&&c.route.source==='S2'))
  assert.equal(m.tenons.length,0)
})
test('Con rientro diverso la schiena DOMINO libera la cava e resta collegata ai montanti',()=>{
  const p=unit()
  p.smartBack.groups[0].inset=p.backInset=30
  const m=design(p)
  assert.deepEqual(m.issues,[])
  assert.deepEqual(m.joints.filter(j=>j.face==='S1').map(j=>j.edge).sort(),['D1','D2'])
  assert.ok(!(m.byPart.S2||[]).length)
  assert.ok(m.parts.find(o=>o.id==='F1').routes.every(a=>a.start>p.base+300))
})
test('Scanalature locali su due facce, anche in una libreria con vani sfalsati',()=>{
  const q=newProject()
  q.backMode='dominoInner'
  q.smartBack={groups:[{layout:'cells',kind:'groove',t:6,groove:{...q.groove},cells:['1.1','1.2','2.1']}]}
  const m=design(readProject(q))
  assert.equal(m.parts.filter(o=>o.role==='back').length,3)
  const shelf=m.parts.find(o=>o.id==='R1.1')
  assert.deepEqual(new Set(shelf.routes.map(a=>a.face)),new Set(['sotto','sopra']))
  assert.equal(m.parts.find(o=>o.id==='F2').routes,undefined)
  assert.equal(m.parts.find(o=>o.id==='D1').routes.length,3)
  assert.deepEqual(m.issues,[])
  q.smartBack.groups.push({...q.smartBack.groups[0]})
  assert.throws(()=>readProject(q),/più gruppi/)
})
test('Piste ricavate nel legno e binari incassati sono distinti dai listelli applicati',()=>{
  for(const system of ['strips','rail','wood']){
    const q=newProject()
    q.sliding={...slideDefaults(),system,lowCut:5,highCut:9}
    q.plinth={...plinthDefaults(),mode:'flush'}
    q.baseToBottom=true
    const m=design(readProject(q))
    const top=m.parts.find(o=>o.id==='C1'),bottom=m.parts.find(o=>o.id==='B1')
    if(system==='strips'){
      assert.equal(bottom.routes,undefined)
      assert.ok(m.parts.some(o=>o.track))
    }else{
      assert.ok(bottom.routes.length>=2)
      assert.equal(bottom.routes[0].depth,5)
      assert.equal(top.routes[0].depth,9)
      assert.ok(m.clashes.some(c=>c.edge==='Z1'&&c.face==='B1'&&c.route.type==='track'))
      assert.equal(m.tenons.length,0)
      assert.equal(m.parts.filter(o=>o.track).length,0)
      const door=m.parts.find(o=>o.role==='door')
      if(system==='wood')assert.ok(door.xyz[1]<q.base+q.t)
      else assert.ok(door.xyz[1]>=q.base+q.t)
    }
  }
})
