import test from 'node:test'
import assert from 'node:assert/strict'
import {readProject,design,stockOf} from '../src/mobile.js'
import {newProject} from './storico.js'
import {startRows,resizeBand} from '../src/struttura.js'
import {isBackJoint,setBackMode} from '../src/schiena.js'
import {plan} from '../src/tagli.js'
import {jointConflicts} from '../src/interferenze.js'

function project(k=0){
  const q=newProject(k)
  q.backMode='dominoInner'
  q.back=19
  q.backInset=0
  q.smartBack={layout:'auto'}
  return q
}
const backs=m=>m.parts.filter(o=>o.role==='back')
function check(m,n){
  assert.equal(backs(m).length,n)
  assert.deepEqual(m.issues,[])
  const parts=new Map(m.parts.map(o=>[o.id,o]))
  assert.deepEqual(jointConflicts(parts,m.byPart),[])
  for(const s of backs(m)){
    const rows=m.joints.filter(j=>j.edge===s.id)
    assert.equal(rows.length,4)
    assert.ok(rows.every(j=>j.marks.length>=2&&isBackJoint(j)))
    for(const o of m.parts){
      if(o.id===s.id)continue
      assert.ok(s.xyz.some((v,k)=>v+s.size[k]<=o.xyz[k]+.001||o.xyz[k]+o.size[k]<=v+.001),s.id+' incrocia '+o.id)
    }
  }
}
test('Schiena solo per due spazi scelti, senza togliere profondità ai vani aperti',()=>{
  const p=project()
  p.smartBack.cells=['1.2','3.1']
  p.backInset=7.5
  const q=readProject(p),m=design(q)
  assert.deepEqual(q.smartBack,p.smartBack)
  check(m,2)
  assert.deepEqual(backs(m).map(o=>o.xyz[2]),[-m.D+7.5,-m.D+7.5])
  assert.equal(m.parts.find(o=>o.id==='D1').size[2],m.D)
  assert.deepEqual(m.joints.filter(j=>j.edge==='S1').map(j=>j.face).sort(),['D1','F1','R1.1','R1.2'])
  assert.equal(m.smart.covered,2)
  assert.ok(m.smart.area<m.smart.full)
  setBackMode(q,'applied')
  assert.equal(q.smartBack,undefined)
})
test('Pannello su più vani con DOMINO anche su ripiani e divisori intermedi',()=>{
  const q=project(),m=design(q)
  check(m,1)
  const interior=m.parts.filter(o=>['shelf','divider'].includes(o.role))
  assert.ok(interior.every(o=>o.size[2]===m.innerD&&m.joints.some(j=>j.edge===o.id&&j.face==='S1')))
  assert.equal(m.smart.area,m.smart.full)
})
test('Pannelli contigui su un divisore sottile e su un ripiano hanno affondi sfalsati',()=>{
  const p=project()
  p.smartBack.layout='cells'
  p.smartBack.cells=['1.1','1.2','2.1','2.2']
  const m=design(p)
  check(m,4)
  assert.equal(m.joints.filter(j=>j.face==='D1'&&isBackJoint(j)).length,4)
  assert.equal(m.parts.find(o=>o.id==='R1.1').size[2],m.D)
})
test('Armadio a ripiani passanti, tagli su appoggi e selezione conservata per fila',()=>{
  const p=project(3)
  p.w=1640;p.h=2300
  startRows(p,2)
  p.rows.levels=[450,1800]
  resizeBand(p,0,3)
  resizeBand(p,2,2)
  p.smartBack.cells=['1.2','1.3','2.3']
  p.stock.w=2200;p.stock.h=1450
  let m=design(p)
  check(m,2)
  resizeBand(p,0,2)
  m=design(readProject(p))
  check(m,2)
  assert.equal(backs(m)[0].size[0],1600)
  assert.equal(m.smart.covered,3)
  assert.ok(m.joints.some(j=>j.edge==='D4'&&j.face==='S2'))
})
test('Il formato utile dopo rifilo separa la schiena dove esiste un montante',()=>{
  const p=project()
  p.w=2400;p.h=2020
  p.stock.w=2500;p.stock.h=1200
  const m=design(p)
  check(m,3)
  assert.ok(!plan(backs(m),stockOf(p)).unplaced.length)
  assert.ok(backs(m).every(o=>o.a<=2490&&o.b<=1190))
})
test('Per un vano più grande del foglio la giunta richiede un appoggio esplicito',()=>{
  const p=project(3)
  p.bays=[{n:0,levels:[],doors:0}]
  p.w=2000;p.h=2300
  let m=design(p)
  assert.ok(!m.tenons.length)
  assert.match(m.smart.issues.join(' '),/appoggio/)
  assert.equal(backs(m).length,1)
})
test('Le schiene smart seguono le specifiche del materiale e non inventano lavorazioni',()=>{
  const p=project()
  p.smartBack.manual=true
  p.back=6
  p.finishes={S1:{mat:'mdf',grain:false,offer:{id:'retro',name:'Retro',maker:'',code:'R',price:20,w:1150,h:550,t:6,rho:650}}}
  const m=design(readProject(p))
  assert.equal(backs(m).length,3)
  assert.ok(backs(m).every(o=>o.offer?.id==='retro'))
  assert.equal(m.joints.filter(isBackJoint).length,0)
  p.smartBack.cells=['20.3']
  assert.throws(()=>readProject(p),/spazi/)
})
