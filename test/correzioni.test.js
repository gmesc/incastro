import test from 'node:test'
import assert from 'node:assert/strict'
import {newProject,design,readProject} from '../src/mobile.js'
import {correctionOptions,mortiseRows} from '../src/scheda.js'
import {plinthDefaults} from '../src/rinforzi.js'
import {slideDefaults} from '../src/scorrevoli.js'
import {wardrobe} from '../src/scelta-mobile.js'
import {discardCorrections} from '../src/cave.js'
import {configure} from '../src/cucina.js'
import {decide} from '../src/decisioni.js'

function example(t=22,offset=13.5){
  const p=newProject()
  Object.assign(p,{t,backMode:'groove',baseToBottom:true,plinth:{...plinthDefaults(),mode:'flush'}})
  p.groove.offset=offset
  return p
}
function options(p){
  const m=design(p)
  assert.ok(m.issues.length&&m.clashes?.length)
  const before=structuredClone(p)
  const result=correctionOptions(p,m)
  assert.deepEqual(p,before)
  return Object.fromEntries(result.map(o=>{
    const test=design(readProject(o.q))
    assert.deepEqual(test.issues,[])
    assert.ok(test.joints.length)
    return [o.key,{...o,m:test}]
  }))
}
test('Cambiare la profondità in Progetto o nei moduli supera le eccezioni locali della vecchia cava',()=>{
  const {q}=options(example()).depth
  const {q:next}=configure({q,type:'custom',space:0},{groove:{depth:5}})
  assert.ok(q.corrections.depths)
  assert.equal(next.corrections,undefined)
  assert.equal(next.groove.depth,5)
  decide(q,'groove.depth',5)
  assert.equal(q.corrections,undefined)
  assert.equal(q.groove.depth,5)
})
test('La corsa conserva le lavorazioni. Cambiare la pista rimuove la correzione della pista ma conserva la schiena',()=>{
  const {q}=options(example()).depth
  const previous=structuredClone(q.corrections)
  q.corrections.depths['GI1-B1-sopra']=4
  discardCorrections(q,'sliding.active')
  assert.equal(q.corrections.depths['GI1-B1-sopra'],4)
  discardCorrections(q,'sliding.lowCut')
  assert.deepEqual(q.corrections,previous)
})
test('Z2 · spostamento in costa, affondi e cava locale producono piani completi ripetibili',()=>{
  const q=example(),list=options(q)
  assert.ok(list.shift&&list.depth&&list.rear&&list.balance)
  const joint=m=>m.joints.find(j=>j.edge==='Z2'&&j.face==='B1')
  const changed=joint(list.shift.m)
  assert.notEqual(changed.profile.fromLow,11)
  assert.equal(changed.profile.d,6)
  assert.ok(changed.profile.cheek>=changed.profile.d)
  const csv=mortiseRows(list.shift.q,list.shift.m)
  assert.ok(csv.some(row=>row[4]==='Z2'&&row[6]==='B1'&&row[9]==='dal fronte'))
  const adjusted=joint(list.balance.m)
  assert.equal(adjusted.profile.faceDepth,12)
  assert.equal(adjusted.profile.edgeDepth,28)
  const m=list.depth.m
  assert.equal(m.parts.find(o=>o.id==='B1').channel.depth,6)
  assert.equal(m.parts.find(o=>o.id==='C1').channel.depth,8)
  assert.equal(m.groove.backH,design(q).groove.backH-2)
  assert.equal(q.groove.depth,8)
})
test('Tassello più sottile con ripartizione più profonda in Z2, solo con frese abilitate',()=>{
  const p=example(28,13),choices=options(p)
  const get=o=>o.m.joints.find(j=>j.edge==='Z2'&&j.face==='B1').profile
  assert.equal(get(choices.thinner).d,6)
  assert.equal(get(choices.thinner).edgeDepth,28)
  p.domino.bit6=false
  assert.ok(!options(p).thinner||get(options(p).thinner).d!==6)
})
test('Il cambio di profondità su una sola faccia modifica la sola battuta della schiena fresata',()=>{
  const p=wardrobe(newProject())
  p.stock={...p.stock,w:3200,h:1900}
  p.backMode='dominoInner';p.back=19
  p.smartBack={groups:[
    {layout:'auto',kind:'domino',t:19,inset:0,cells:['1.1','2.1','3.1']},
    {layout:'auto',kind:'groove',t:6,groove:p.groove,cells:['1.2','1.3','2.3']}
  ]}
  const m=design(p),after=options(p).depth.m
  const size=(m,id)=>m.parts.find(o=>o.id===id).size
  assert.deepEqual(size(m,'S1'),size(after,'S1'))
  assert.equal(size(m,'S2')[1]-size(after,'S2')[1],4)
  assert.equal(after.parts.find(o=>o.id==='R1.1').routes[0].depth,4)
  assert.equal(after.parts.find(o=>o.id==='C1').routes[0].depth,8)
})
test('Una correzione sulla pista di legno cambia solo la relativa anta, non l’altra pista',()=>{
  const p=example(20)
  p.backMode='applied'
  p.sliding={...slideDefaults(),system:'wood',lowCut:6,highCut:9}
  const q=options(p).depth
  assert.ok(q)
  const m=design(p),size=(model,id)=>model.parts.find(o=>o.id===id).size[1]
  assert.equal(size(q.m,'A1.1'),size(m,'A1.1'))
  assert.equal(size(q.m,'A1.2'),size(m,'A1.2')-2)
})
test('Senza spazio per decentrare una mortasa non viene proposta',()=>{
  const p=example(20,12)
  assert.ok(!options(p).shift)
  p.corrections={joints:{'Z2-B1':{size:'6x40',edge:30,face:10,at:10}}}
  assert.ok(design(p).issues.length)
  p.corrections.joints['Z2-B1'].at=0
  assert.throws(()=>readProject(p),/correzione/)
})

import {editBack} from '../src/schiene-progetto.js'
test('Anche una cava locale su B1 può richiedere un diverso rientro di Z2',()=>{
  const q=example()
  editBack(q,'smart')
  const m=design(q),choice=options(q).rear
  assert.ok(m.rearSuggestion>0)
  assert.equal(choice.q.plinth.flushRear,m.rearSuggestion)
  assert.equal(choice.m.parts.find(o=>o.id==='B1').routes[0].depth,8)
  assert.equal(choice.q.plinth.front,q.plinth.front)
})
test('Scorrevoli e schiena · correggi Z2 e la sola sede che incontra Z1 nello stesso progetto',()=>{
  const p=example(20,12)
  editBack(p,'smart')
  p.sliding={...slideDefaults(),system:'wood',lowCut:6,highCut:9}
  const m=design(p)
  assert.deepEqual(m.clashes.map(c=>c.edge).sort(),['Z1','Z2'])
  const list=options(p),choice=list.combined
  assert.ok(!list.rear)
  assert.ok(choice)
  assert.ok(choice.q.plinth.flushRear>0)
  assert.deepEqual(choice.q.corrections.depths,{'GI1-B1-sopra':4})
  assert.match(choice.details.join(' '),/Z2.*GI1.*A1.2/)
  assert.equal(choice.m.parts.find(o=>o.id==='B1').routes.find(o=>o.source==='S1').depth,8)
})
