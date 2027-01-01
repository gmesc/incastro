import test from 'node:test'
import assert from 'node:assert/strict'
import {profileTemplate,articleWithProfile,shopProfile} from '../src/inventario-ferramenta.js'
import {calibrate,mmAt,pointAt,checkDistance,templatesFor,jigFor,editJig,cutFrom,cupFrom,importDimensions} from '../src/dime-ferramenta.js'
import {readShop,shopJSON} from '../src/shop-dati.js'
import {parsePattern} from '../src/quoteprofilo.js'
import {design} from '../src/mobile.js'
import {newProject} from './storico.js'
import {placeHardware} from '../src/scelta-ferramenta.js'

test('Una quota reale calibra sia PDF sia scansioni, senza dipendere dallo zoom o dai DPI',()=>{
  const axes={...calibrate([40,90],[104,90],32),origin:[40,90]}
  assert.equal(axes.mm,.5)
  assert.deepEqual(mmAt(axes,[59,135]),[9.5,-22.5])
  assert.deepEqual(pointAt(axes,[9.5,-22.5]),[59,135])
  const check=checkDistance(axes,[80,120],[80,162],20)
  assert.equal(check.measured,21)
  assert.equal(check.delta,1)
  assert.equal(check.percent,5)
  assert.throws(()=>checkDistance(axes,[104,90],[40,90],32),/altra quota/)
  assert.throws(()=>calibrate([0,0],[0,0],10),/distinti/)
  assert.throws(()=>calibrate([0,0],[1,1],0),/positiva/)
  assert.throws(()=>mmAt({...axes,origin:null},[4,8]),/origine/)
})

test('Raddrizzare gli assi di una scansione inclinata e invertire il verso sono operazioni reversibili',()=>{
  const axes={...calibrate([10,10],[40,50],100,true),origin:[80,60]}
  for(const reverse of [false,true])for(const down of [false,true]){
    const frame={...axes,reverse,down}
    const at=pointAt(frame,[9.5,-22.5])
    assert.deepEqual(mmAt(frame,at),[9.5,-22.5])
    assert.deepEqual(mmAt(frame,[110,100]),[reverse?-100:100,0])
  }
})

test('Tutte le dime hanno riferimenti distinti. I centri manuali prevalgono sugli interassi di esempio',()=>{
  const h=profileTemplate('hinge')
  assert.deepEqual(templatesFor(h),['fix','cup','plate'])
  assert.deepEqual(jigFor(h,'fix').points,[[9.5,-22.5],[9.5,22.5]])
  const changed=editJig(h,'fix',{points:[[10,-24],[10,24]],diameter:3,depth:10})
  assert.equal(h.values['h.fixHoles'],'')
  assert.deepEqual(jigFor(changed,'fix').points,[[10,-24],[10,24]])
  assert.equal(changed.values['h.fixDepth'],'10')
  assert.equal(jigFor(changed,'plate').auto,true)
  assert.deepEqual(jigFor(editJig(changed,'fix',{points:[]}),'fix').points,jigFor(h,'fix').points)
  assert.throws(()=>editJig(h,'fix',{points:[[10,2],[10,2]]}),/ripetut/)
  assert.throws(()=>editJig(h,'rail',{points:[[5,5]]}),/dima/)
  const g=editJig(profileTemplate('guide'),'case',{points:[[37,-1],[96,2.5],[165,2.5]]})
  assert.equal(g.values['r.caseN'],'3')
  assert.deepEqual(parsePattern(g.values['r.caseHoles']),[[37,-1],[96,2.5],[165,2.5]])
  const rail=editJig(profileTemplate('rail'),'rail',{points:[[32,18],[170,18]],diameter:4})
  assert.equal(rail.values['a.railHoles'],'32/18  170/18')
  assert.throws(()=>editJig(rail,'rail',{points:[[10,2]]}),/binario/)
})

test('Due angoli definiscono lo scasso di S1. Il retro del cassetto ha lo scasso vincolato al bordo inferiore',()=>{
  const back=cutFrom('backcut',[56,70],[16,10])
  assert.deepEqual(back,{x:16,y:10,w:40,h:60})
  const h=editJig(profileTemplate('hanger'),'backcut',{cut:back})
  assert.deepEqual(jigFor(h,'backcut').cut,back)
  assert.throws(()=>cutFrom('notch',[6,5],[42,20]),/inferiore/)
  const n=cutFrom('notch',[42,14],[6,0])
  const guide=editJig(profileTemplate('guide',true),'notch',{cut:n})
  assert.deepEqual(jigFor(guide,'notch').cut,n)
  const g=editJig(guide,'hook',{points:[[8,24]],diameter:5.5,depth:11})
  assert.equal(g.values['c.hookX'],'8')
  assert.equal(g.values['c.hookY'],'24')
  assert.equal(g.values['c.notchOffset'],'6')
  assert.deepEqual(templatesFor(g),['case','clip','hook','notch'])
})

test('Le quote lette sono di una sola famiglia, non sovrascrivono la posa o altri dati commerciali',()=>{
  const h=profileTemplate('hinge')
  const m=editJig(h,'fix',{points:[[12,26],[12,-26]]})
  const p=importDimensions(m,{'h.fixPitch':'44','h.cupDepth':'12,5','spec.minT':'16'})
  assert.equal(jigFor(p,'fix').auto,true)
  assert.equal(p.values['h.cupDepth'],'12,5')
  assert.equal(p.spec.minT,16)
  for(const key of ['r.length','hinge.price','spec.price','h.low','h.hand','guide.minReveal'])
    assert.throws(()=>importDimensions(h,{[key]:'20'}))
  assert.throws(()=>importDimensions(m,{'h.fixHoles':'0/10 0/10'}),/ripetut/)
  assert.throws(()=>importDimensions(m,{'h.fixPitch':'45','h.fixHoles':'10/24'}),/interasse/)
})

test('Una dima ricalcata si salva nello Shop senza documento sorgente e si ritrova sui fori del mobile',()=>{
  const p=editJig(profileTemplate('hinge'),'fix',{points:[[9.5,-24],[9.5,24]],diameter:3,depth:10})
  const item=articleWithProfile(null,{name:'Esempio',code:'H01',price:6.5,checked:false},p)
  const json=shopJSON([item])
  assert.doesNotMatch(json,/\.pdf|image\/|base64|canvas/)
  const saved=readShop(json)[0]
  assert.equal(saved.raw.profilo_da_verificare,true)
  const model=placeHardware(newProject(1),0,-1,{front:'single',article:saved})
  assert.equal(model.fittings[0].provisional,true)
  const screws=design(model).holes.filter(h=>h.kind==='fix'&&h.bay===0)
  assert.ok(screws.length>=2)
  assert.equal(Math.abs(screws[1].v-screws[0].v),48)
  assert.equal(screws[0].d,3)
  assert.equal(screws[0].depth,10)
  const complete=articleWithProfile(saved,{name:'Esempio',code:'H01',price:6.5,checked:true},shopProfile(saved))
  assert.equal(complete.raw.profilo_da_verificare,undefined)
  assert.equal(complete.id,saved.id)
})

test('Tazza tracciata dal bordo anta, con diametro ricavato e profondità indipendente',()=>{
  const p=profileTemplate('hinge')
  const change=cupFrom([22.5,47],[22.5,64.5])
  const q=editJig(p,'cup',change)
  assert.deepEqual(jigFor(q,'cup').points,[[22.5,0]])
  assert.equal(q.values['h.rim'],'5')
  assert.equal(q.values['h.cup'],'35')
  assert.equal(q.values['h.cupDepth'],p.values['h.cupDepth'])
  assert.equal(editJig(q,'cup',{center:21.5,diameter:35,depth:12.5}).values['h.cupDepth'],'12,5')
  assert.throws(()=>cupFrom([5,0],[14,0]),/bordo/)
  assert.throws(()=>editJig(p,'cup',{center:12,diameter:35,depth:10}),/bordo/)
})
