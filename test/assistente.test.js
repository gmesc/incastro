import {test} from 'node:test'
import assert from 'node:assert/strict'
import {compare,evaluate,solutions} from '../src/assistente.js'
import {design,stockOf,readProject,round,validate} from '../src/mobile.js'
import {newProject} from './storico.js'
import {plan} from '../src/tagli.js'
import {shelfCheck} from '../src/verifiche.js'
const near=(a,b)=>assert(Math.abs(a-b)<.0000001,a+' ≠ '+b)

test('Verifica indipendente di ogni piano e del bilancio in m², compresi rifili, kerf e ritagli',()=>{
  const p=newProject()
  p.estimate.split=true
  const before=structuredClone(p),r=compare(p)
  assert.deepEqual(p,before)
  assert.equal(r.rows.length,96)
  assert.deepEqual(r.current.q,p)
  assert.equal(new Set(r.rows.map(o=>JSON.stringify(o.q))).size,96)
  for(const o of r.rows){
    const q=o.q,m=design(q),s=stockOf(q),layout=plan(m.parts,s)
    assert.deepEqual([q.w,q.h,q.d],[p.w,p.h,p.d])
    assert.deepEqual(readProject(q),q)
    assert.equal(layout.unplaced.length,0)
    assert.equal(o.cuts,layout.sheets.flatMap(a=>a.cuts).length)
    assert.equal(o.passes,o.cuts+4*o.sheets)
    assert.equal(o.sag,shelfCheck(q,m)[0].sag)
    assert.equal(o.sheets,layout.sheets.length)
    assert.equal(o.mortises,m.joints.reduce((n,j)=>n+2*j.marks.length,0))
    assert.equal(o.channels,q.backMode==='groove'?4:0)
    const b=o.material
    near(b.gross,b.kerf+b.trim+b.recoverable+b.small+b.parts)
    near(b.waste,b.unused-b.recoverable)
    near(b.parts,m.parts.reduce((u,v)=>u+v.a*v.b/1e6,0))
    near(b.parts/b.gross,o.yield)
    near(o.cost,Object.values(o.prices).reduce((u,v)=>u+v,0))
    near(o.minutes,Object.values(o.time).reduce((u,v)=>u+v,0))
    assert.equal(o.prices.body,o.body*(q.t===20?90:110))
    assert.equal(o.prices.back,30)
  }
})

test('Le tariffe vengono applicate una volta sola anche per spessori identici e dopo il cambio di variante',()=>{
  const p=newProject()
  p.back=p.t
  Object.assign(p.estimate,{rate:60,bodyPrice:60,altPrice:85,backPrice:20,
    dowelPrice:.5,backFix:3,extras:5,tsc:1,setup:2,mortise:1,sanding:0,assembly:1,fitBack:4})
  const result=compare(p)
  const o=result.current
  assert.equal(o.prices.back,0)
  assert.equal(o.prices.body,60*o.sheets)
  assert.equal(o.minutes,o.passes+o.mortises+4+o.parts+4)
  assert.equal(o.cost,o.prices.body+o.minutes+.5*o.dowels+3+5)
  const q=result.rows.find(r=>r.q.t===23&&r.q.backMode==='applied'&&r.changes===1)
  assert.equal(q.q.estimate.bodyPrice,85)
  assert.equal(q.q.estimate.altT,20)
  const after=compare(q.q)
  assert.equal(after.current.cost,q.cost)
  assert.equal(after.rows.find(v=>v.q.t===20&&v.changes===1).cost,o.cost)
})
test('Ogni priorità cerca il minimo tra le sole alternative confrontabili',()=>{
  const p=newProject(2)
  p.estimate.split=true
  for(const [priority,key] of Object.entries({cost:'cost',waste:'waste',easy:'minutes',stiff:'sag',balance:'distance'})){
    p.estimate.priority=priority
    const {rows,recommended:r}=compare(p)
    const accepted=rows.filter(v=>v.status==='ready')
    assert.equal(r[key],Math.min(...accepted.map(v=>v[key])))
    assert(r.efficient)
    if(priority==='stiff'){
      assert.equal(r.bay,1)
      assert.equal(r.q.estimate.split,false)
      assert.equal(r.q.bays.length,2)
      assert.deepEqual(r.q.bays.map(b=>b.doors),[1,1])
    }
  }
})
test('Uno sforamento del binario utile, della guida o della freccia resta visibile fuori dalla scelta',()=>{
  const p=newProject()
  p.estimate.rail=2000
  const {rows,recommended}=compare(p)
  assert(!recommended)
  assert(rows.every(o=>o.status==='review'&&o.cautions.length))
  assert(rows.some(o=>o.cautions[0].includes('binario')))
  assert(rows.some(o=>o.cautions[0].includes('DWE')))
  p.estimate.rail=0
  p.load.limit=.1
  const r=compare(p)
  assert.equal(r.current.status,'review')
  assert.equal(r.recommended.q.t,23)
  p.load.kg=1000
  assert(!compare(p).recommended)
})
test('Nessuna economia apparente sui pezzi fuori formato, sulle lavorazioni impossibili o sui giunti non calcolabili',()=>{
  const p=newProject()
  p.stock.w=170;p.stock.h=240
  const r=compare(p)
  assert(!r.recommended)
  assert(r.rows.every(o=>o.status==='excluded'&&!Number.isFinite(o.cost)))
  const q=newProject()
  q.domino.mode='manual' // Mantiene il riferimento 5 × 30 che non entra nei 16 mm.
  q.estimate.altT=16
  q.groove.bit=20
  assert(compare(q).rows.filter(o=>o.q.t===16||o.q.backMode==='groove').every(o=>o.status==='excluded'&&o.reason))
})
test('Le varianti prive di ripiani non simulano una freccia pari a zero',()=>{
  const p=newProject(4)
  p.bays[0].n=0
  p.estimate.priority='stiff'
  const r=compare(p)
  assert.equal(r.current.status,'review')
  assert(!r.active.includes('sag'))
  assert(r.recommended.q.back>0)
  assert.equal(r.recommended.sag,null)
  Object.assign(p.estimate,{fits:false,saws:false,backs:false,thickness:false,split:false})
  assert.equal(solutions(p).length,1)
})
test('La soglia di recupero modifica la perdita, senza scontare gli avanzi dal costo di acquisto',()=>{
  const p=newProject(),cache=new Map()
  p.estimate.offcut=0
  const a=evaluate(solutions(p)[0],cache)
  p.estimate.offcut=4000
  const b=evaluate(solutions(p)[0],cache)
  assert.equal(cache.size,1)
  assert(a.waste<b.waste)
  assert.equal(a.cost,b.cost)
  assert.equal(a.material.small,0)
  assert.equal(b.material.recoverable,0)
  near(a.material.recoverable,b.material.small)
  p.stock.trim=0
  assert.equal(evaluate(solutions(p)[0],cache).trimCuts,0)
  assert.equal(cache.size,2)
})
test('Una stima non valida viene scartata. I progetti precedenti caricano il profilo di esempio',()=>{
  const p=newProject(),{estimate,...old}=p
  assert.deepEqual(readProject(old),p)
  for(const change of [{fits:1},{rate:-.1},{fence:826},{priority:'x'},{offcut:NaN},{tsc:1.234},{bodyPrice:'1'}])
    assert.throws(()=>validate({...p,estimate:{...estimate,...change}}))
  assert.deepEqual(readProject({...p,estimate:{...estimate,x:'y'}}),p)
  assert.equal(round(compare(p).current.sag),.106)
})

test('Doppia sega. Ogni cambio e ogni rifilo sono contati, anche sul foglio schiena',()=>{
  const p=newProject()
  p.stock.saw='mixed'
  p.estimate.cross=400
  const {current:o}=compare(p)
  assert.deepEqual(o.runs,{tsc:27,dewalt:4})
  assert.equal(o.transfers,4)
  assert.equal(o.time.transfer,4*p.estimate.transfer)
  assert.equal(o.tools.length,4)
  p.estimate.benchMax=1
  const c=compare(p).current
  assert.equal(c.runs.dewalt,0)
  assert.equal(c.time.transfer,0)
  assert.equal(c.tools.length,3)
})
