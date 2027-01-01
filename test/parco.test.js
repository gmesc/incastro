import test from 'node:test'
import assert from 'node:assert/strict'
import {fromTemplate,readProject} from '../src/mobile.js'
import {newProject} from './storico.js'
import {kitchenExample,readKitchen} from '../src/cucina.js'
import {profiles,switchDomino,playOf} from '../src/domino.js'
import {previewContext} from '../src/strumenti.js'
import {production} from '../src/processo.js'
import {fleetDefaults,orderDefaults,readFleet,readOrder,blades,rails,bladeFor} from '../src/parco.js'
import {processDefaults} from '../src/opzioni.js'
import {captureBench,applyBench,modulesOf} from '../src/dotazioni.js'
import {compareFleet} from '../src/confronto-officina.js'
import {connectorNote,edging,lrCandidates,materials} from '../src/consumi.js'

const equipped=(p=newProject())=>Object.assign(p,{fleet:fleetDefaults(),order:orderDefaults(),process:processDefaults()})
const work=p=>production(previewContext(p))
test('Lame vincolate al modello e binari LR separati dalle guide piene',()=>{
  assert.equal(new Set(blades.map(o=>o.code)).size,21)
  for(const [machine,n] of Object.entries({tsc:8,csc:5,ks60:4,mitre:4})){
    const choices=blades.filter(o=>o.saw===machine)
    assert.equal(choices.length,n)
    for(const b of choices){
      const f=readFleet({['blade_'+machine]:b.code})
      assert.equal(bladeFor(f,machine),b)
      assert.throws(()=>readFleet({['blade_'+(machine==='tsc'?'csc':'tsc')]:b.code}))
    }
  }
  assert.equal(new Set(rails.map(o=>readFleet({rail:o.name}).rail)).size,12)
  assert.equal(rails.filter(o=>o.perforated).length,2)
  assert.throws(()=>readFleet({rail32:'FS 1400/2'}))
  assert.throws(()=>readFleet({width60:305.1}))
  assert.throws(()=>readOrder({kv:1.5}))
  assert.throws(()=>readOrder({rate:62}))
})
test('DF 700 XL, battute, gioco, frese distinte, codici Sipo e cambio di modello',()=>{
  const p=equipped()
  p.domino.fit='wide'
  switchDomino(p.domino,'xl')
  assert.equal(playOf(p.domino),3)
  assert.equal(profiles(20,'center',p.domino).length,0)
  assert.ok(previewContext(p).model.issues.length)
  p.t=42
  p.domino.wood='sipo'
  p.estimate.price14x100=.81
  const ctx=previewContext(p),r=production(ctx)
  const cut=ctx.model.mortises.find(o=>o.d===14&&!o.face)
  assert.equal(cut.width,27.5)
  assert.equal(cut.depth,65)
  assert.ok(ctx.model.mortises.every(o=>o.machine==='xl'&&o.depth<=70&&o.depth%5===0))
  assert.ok(r.current.ops.some(o=>o.tool==='xl'))
  assert.ok(r.supplies.some(row=>row[3].includes('498693')))
  assert.equal(ctx.file.estimate.price14x100,.81)
  const beech=structuredClone(p)
  beech.fleet.rods=true
  beech.domino.wood='beech'
  assert.ok(work(beech).supplies.some(row=>row[3].includes('498689')))
  assert.equal(readProject(fromTemplate(1,p,42)).domino.size,'8x40')
  p.domino.xl14=false
  assert.ok(previewContext(p).model.inventory.every(o=>o.d!==14))
  Object.assign(p.domino,{mode:'manual',size:'14x140',xl14:true})
  assert.ok(previewContext(p).model.issues.length)
  assert.throws(()=>readProject({...p,domino:{...p.domino,xl14:null}}))
})
test('CSC solo a valle della prima divisione e KS 60 solo a solco verificato',()=>{
  const p=equipped()
  Object.assign(p.stock,{saw:'compact',cscCross:450})
  p.fleet.blade_csc='205765'
  const ctx=previewContext(p)
  assert.equal(ctx.stock.bench,'csc')
  assert.ok(ctx.layout.sheets.every(s=>s.cuts[0]?.saw!=='csc'))
  assert.ok(production(ctx).current.ops.some(o=>o.tool==='csc'&&o.detail.includes('205765')))
  assert.throws(()=>readProject({...p,stock:{...p.stock,cscCross:451}}))
  p.fleet.ks='ks60'
  p.process.mitre=true
  p.fleet.kerf60=2.3
  assert.equal(work(p).mitreReport.assigned,0)
  p.fleet.kerf60=1.8
  assert.ok(work(p).mitreReport.assigned>0)
  p.fleet.ks60=false
  assert.equal(work(p).mitreReport.assigned,0)
})
test('LR 32 conserva foro, faccia, asse, diametro e passo. Rispetta corsa e fresatrice',()=>{
  const f=readFleet({lr32:true}),part={a:1200,role:'side'}
  const h={axis:0,side:'sx',u:37,round:true,d:5,depth:12,v:20}
  const holes=[h,{...h,v:84},{...h,v:45},{...h,v:52,d:3},{...h,v:52,side:'dx'},{...h,v:52,u:38}]
  assert.deepEqual([...lrCandidates(holes,part,f)],holes.slice(0,2))
  assert.equal(lrCandidates(holes,part,{...f,router:false}).size,0)
  assert.equal(lrCandidates(holes,{...part,a:1900},f).size,0)
})
test('Bordatura, rifilo e connettori supplementari condividono la distinta del progetto',()=>{
  const p=equipped(),before=previewContext(p).model
  Object.assign(p.fleet,{ka:true,mfk:true,cap8:'wht',cap14:'slr'})
  Object.assign(p.order,{kv:3,msv:1,ev:1,fv:2,extra8:3,extra14:2})
  const ctx=previewContext(p),r=production(ctx)
  assert.deepEqual(ctx.model.mortises,before.mortises)
  assert.match(connectorNote(p.order),/3 × KV D8/)
  assert.deepEqual(r.supplies,materials(ctx.file,ctx.model))
  assert.equal(r.supplies.find(row=>row[0].includes('Gusci'))[1],'5')
  assert.equal(r.supplies.find(row=>row[0].includes('SV-QA'))[1],'5')
  assert.ok(r.current.ops.some(o=>o.tool==='pending'&&o.setup.includes('D14')))
  const flush=r.current.ops.filter(o=>o.tool==='mfk')
  assert.ok(flush.length)
  assert.ok(flush.every(o=>r.current.ops.some(b=>b.tool==='ka'&&o.deps.includes(b.id))))
  assert.ok(edging({role:'side',t:24},p.fleet).error)
  assert.ok(edging({role:'side',t:20,mitres:[{}]},p.fleet).error)
})
test('Profili portabili per moduli e cucina, senza duplicare tariffa, pannelli e quantità',()=>{
  for(const [file,read] of [[equipped(),readProject],[equipped(kitchenExample()),readKitchen]]){
    file.benches={lab:captureBench(file)}
    assert.ok(!('rate' in file.benches.lab.estimate))
    file.order.kv=9
    for(const p of modulesOf(file)){p.estimate.rate=85;p.stock.w=2700;p.stock.saw='compact'}
    const next=read(JSON.parse(JSON.stringify(file)))
    applyBench(next,next.benches.lab)
    assert.equal(next.order.kv,9)
    for(const p of modulesOf(next)){
      assert.equal(p.estimate.rate,85)
      assert.equal(p.stock.w,2700)
      assert.equal(p.stock.saw,'tsc')
    }
    file.benches.lab.stock.cscFence=9999
    assert.throws(()=>read(file))
  }
})
test('Confronto senza mutazioni. Nessun preventivo su piani incompleti',()=>{
  const p=equipped()
  p.benches={hire:captureBench(p)}
  p.estimate.rate=60
  p.fleet.tsc=false
  const original=structuredClone(p),ctx=previewContext(p)
  const rows=compareFleet(p,previewContext,ctx,production(ctx))
  assert.deepEqual(p,original)
  assert.equal(rows[0].row.at(-2),'—')
  assert.equal(rows.find(o=>o.name==='Con DF 700 XL').row.at(-2),'—')
  const hire=rows.find(o=>o.name==='Noleggio')
  assert.notEqual(hire.row.at(-2),'—')
  assert.match(hire.load,/Festool TSC 55/)
  applyBench(p,p.benches.hire)
  const plan=work(p).current
  assert.equal(plan.cost,plan.minutes)
})

