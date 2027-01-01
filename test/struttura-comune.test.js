import test from 'node:test'
import assert from 'node:assert/strict'
import init from 'manifold-3d'
import {setSolidKernel} from '../src/engine/detail-solids.js'
import {machinedGeometry} from '../src/incastri.js'
import {allPockets} from '../src/ferramenta.js'
import {joinStructure,integrateUnit} from '../src/struttura-comune.js'
import {readKitchen,assemble,batchDrawings,kitchenRows,configure,generateModule,followStack} from '../src/cucina.js'
import {defaultCover} from '../src/composizione.js'
import {flowSteps} from '../src/decisioni.js'

import {plinthDefaults} from '../src/rinforzi.js'
import {pageSVG} from '../src/tavole.js'
import {connectorExport} from '../src/connettori.js'
import {similarJoints,proposeBottomJoints} from '../src/correzioni-giunti.js'
import {jointChoices,chooseFastener,deferJoints} from '../src/giunti-locali.js'
import {assemblyGuide} from '../src/percorso.js'
import {buildOperations} from '../src/processo.js'

const api=await init()
setSolidKernel(api)
const file=(...modules)=>({name:'Composizione di prova',version:1,format:'incastro-cucina',level:820,modules})
const unit=(w,h,wall=false,ground=true)=>configure(generateModule(wall?'wall':'base'),
  {w,h,d:580,doors:0,base:wall?0:80,floorSides:ground},'outer')
const fixture=(ground=true)=>file(unit(480,1440,false,ground),unit(800,820,false,ground),
  unit(480,1440,false,ground),{...unit(800,620,true,false),space:480})
const covered=(f,split='single',t=12)=>readKitchen({...f,cover:{...defaultCover('all'),align:'flush',split,t}})
const reload=f=>readKitchen(JSON.parse(JSON.stringify(f)))
const part=(r,id)=>r.model.parts.find(o=>o.id===id)
function volume(r,o){
  const g=machinedGeometry(o,o.channel||r.model.groove,allPockets(r.model,o.id))
  const mesh=new api.Mesh({numProp:3,vertProperties:g.attributes.position.array,triVerts:Uint32Array.from(g.index.array)})
  const solid=new api.Manifold(mesh.merge())
  const v=solid.volume()
  solid.delete();g.dispose()
  return v
}

test('Parete · quattro volumi ancora modificabili, due montanti e un solo ripiano di appoggio',()=>{
  const f=fixture(),before=structuredClone(f)
  const {file:g,result:r}=joinStructure(f)
  assert.deepEqual(f,before)
  assert.deepEqual([r.view.w,r.view.h,r.view.d],[1760,1440,580])
  assert.deepEqual(r.units.map(u=>[u.x,u.y,u.q.w,u.q.h]),[[0,0,489,1440],[471,0,818,820],[1271,0,489,1440],[471,802,818,638]])
  assert.equal(g.modules[3].type,'custom')
  assert.ok(!g.modules[3].q.hanging)
  assert.deepEqual(r.shared.map(o=>o.id),['MP1','MP2','RP1'])
  assert.deepEqual(r.units[1].shared,{F1:'MP1',F2:'MP2',C1:'RP1'})
  assert.equal(r.units[3].shared.B1,'RP1')
  assert.ok(!r.model.parts.some(o=>o.role==='cleat'))
  assert.deepEqual([...r.issues,...r.conflicts,...r.model.fitIssues,...r.model.hardwareIssues],[])
  assert.deepEqual(reload(g),g)
  assert.deepEqual(assemble(reload(g)).shared,r.shared)
  for(const bore of r.model.holes)assert.ok(part(r,bore.part),bore.part)
  const f2=structuredClone(g)
  f2.modules[1]=configure(f2.modules[1],{base:120})
  const moved=assemble(readKitchen(followStack(f2,r,1)))
  assert.equal(moved.units[3].y,842)
  assert.equal(moved.units[3].shared.B1,moved.units[1].shared.C1)
})

test('Pensile · rimozione indipendente della sospensione solo con un appoggio completo',()=>{
  const f=fixture()
  const g=integrateUnit(f,3)
  assert.equal(g.modules[3].rise,820)
  assert.equal(g.modules[3].space,480)
  assert.equal(assemble(g).units[3].wall,false)
  f.level++
  assert.throws(()=>integrateUnit(f,3),/appoggio/)
  assert.throws(()=>joinStructure(f),/appoggio/)
  assert.equal(f.modules[3].type,'wall')
  assert.throws(()=>joinStructure(file(unit(500,800),unit(500,800,true))),/Avvicina/)
})

test('Coprizoccolo a filo · scassi reali e reversibili, disegni e quote assolute anche dopo la riapertura',()=>{
  const {file:f}=joinStructure(fixture())
  const g=covered(f)
  assert.equal(g.cover.mode,'front')
  const steps=flowSteps(g,0,false,assemble(g).units[0].model)
  assert.equal(steps.indexOf('cover'),steps.indexOf('plinth')+1)
  const single=assemble(reload(g)),split=assemble(covered(g,'split'))
  assert.deepEqual(single.covers.map(o=>[o.xyz,o.size]),[[[18,4,-12],[1724,76,12]]])
  assert.deepEqual(split.covers.map(o=>o.a),[453,782,453])
  assert.deepEqual([...single.issues,...single.conflicts,...split.conflicts],[])
  assert.ok(!part(single,'M01-F1').operations&&!part(single,'M03-F2').operations)
  for(const id of ['MP1','MP2']){
    const solid=part(single,id),plain=part(split,id)
    assert.equal(solid.operations[0].id,'plinthSeat')
    assert.ok(!plain.operations)
    const removed=volume(split,plain)-volume(single,solid)
    assert.ok(Math.abs(removed-12*80*18)<.05,removed)
  }
  assert.match(JSON.stringify(kitchenRows(single)),/Scasso coprizoccolo/)
  assert.match(JSON.stringify(batchDrawings(single)),/Scasso coprizoccolo/)
  assert.doesNotMatch(JSON.stringify(kitchenRows(split)),/Scasso coprizoccolo/)
  assert.equal(part(assemble(covered(g,'single',16)),'M01-Z1').xyz[2],-34)
  assert.equal(part(assemble(g),'M01-Z1').xyz[2],-30)
  assert.equal(part(assemble(f),'M01-Z1').xyz[2],-58)
  assert.deepEqual(g.modules,f.modules)
  assert.throws(()=>readKitchen({...g,cover:{...g.cover,split:'altro'}}),/divisione/)
})

test('Basi sospese sul telaio · fronte e retro condivisi, un solo traverso laterale al giunto',()=>{
  const g=joinStructure(file(generateModule('base'),generateModule('base')))
  assert.ok(g.notes.some(o=>o.includes('Frontali a filo tra i fianchi')))
  // «Sponde» resta il nome dei pezzi del cassetto: per la scocca si dice «fianchi».
  assert.ok(!g.notes.some(o=>/spond/.test(o)))
  const r=assemble(covered(g.file))
  assert.equal(r.shared.filter(o=>o.role==='base').length,3)
  assert.deepEqual(r.conflicts,[])
  assert.equal(part(r,'CZ1').a,r.view.w)
  assert.equal(part(r,'CZ1').xyz[2],-12)
  assert.equal(r.model.coverExcess,undefined)
  assert.deepEqual(assemble(reload(covered(g.file))).covers,r.covers)
})

test('La fascia divisa funziona anche prima della fusione e non crea un pezzo tra due fianchi a contatto',()=>{
  const f=fixture()
  const r=assemble(covered(f,'split'))
  assert.deepEqual(r.covers.map(o=>o.a),[444,764,444])
  const s=assemble(covered(f))
  assert.equal(s.model.parts.filter(o=>o.operations?.some(op=>op.id==='plinthSeat')).length,4)
  assert.ok(s.units[1].model.parts.find(o=>o.id==='F2').operations)
  assert.throws(()=>joinStructure(covered(joinStructure(f).file)),/già/)
  f.modules[1].q.d-=10
  assert.throws(()=>joinStructure(f),/allinea/)
})

const lowFrame=()=>{
  const f=fixture()
  f.fastening='mixed'
  for(const u of f.modules.slice(0,3)){
    u.q.base=30
    u.q.plinth={...plinthDefaults(),front:0,rear:32}
  }
  return covered(joinStructure(f).file)
}

test('Zoccolo da 30 mm · passa dai dodici contatti di testa alle sei coste sotto il fondo',()=>{
  const f=lowFrame(),before=assemble(f)
  assert.equal(before.model.connectors.missing.length,12)
  const moved=proposeBottomJoints({...before,file:f},preview,'glued')
  const r=assemble(reload(moved.file)),joints=r.model.joints.filter(j=>j.family==='plinth')
  assert.equal(joints.length,6)
  assert.ok(joints.every(j=>j.face.endsWith('-B1')&&j.run===0&&j.marks.length>=2))
  assert.deepEqual(r.model.parts.map(o=>[o.id,o.xyz,o.size]),before.model.parts.map(o=>[o.id,o.xyz,o.size]))
  assert.deepEqual([...r.model.connectors.missing,...r.issues,...r.conflicts,...r.model.hardwareIssues],[])
  assert.equal(r.model.connectors.dominoOnly.length,6)
  assert.equal(r.model.connectors.glued.length,6)
  assert.ok(moved.rails.every(q=>q.custom==='glued'&&q.glued))
  const dry=preview(chooseFastener(moved.file,moved.rails[0],'domino'))
  assert.equal(dry.model.connectors.glued.length,5)
  const mechanical=proposeBottomJoints({...before,file:f},preview,'kv')
  assert.equal(mechanical.rails.length,6)
  assert.ok(mechanical.rails.every(q=>q.kit.key==='kv'&&!q.glued))
  assert.equal(mechanical.model.connectors.missing.length,0)
  assert.equal(mechanical.model.connectors.glued,undefined)
  assert.doesNotMatch(JSON.stringify(assemblyGuide(mechanical)),/incollaggio/)
  assert.deepEqual(mechanical.covers,before.covers)
  assert.throws(()=>proposeBottomJoints({...before,file:f},preview,'cam34'),/sedi|spazio|incompatibil/i)
  assert.equal(r.covers.length,1)
  assert.equal(r.covers[0].b,26)
})

const preview=file=>({...assemble(readKitchen(file)),file})
test('Correzione collettiva · rientra solo la traversa che tocca la cava e conserva gli altri fissaggi',()=>{
  const f=lowFrame()
  for(const u of f.modules.slice(0,3))u.q.plinth.rear=20
  const centre=f.modules[1].q
  centre.groove.offset=24
  const original=structuredClone(f),ctx=preview(f)
  const proposal=proposeBottomJoints(ctx,preview)
  assert.deepEqual(f,original)
  const next=reload(proposal.file),r=assemble(next)
  assert.deepEqual(next.modules.slice(0,3).map(u=>u.q.plinth.rear),[20,32,20])
  const guide=assemblyGuide({...r,file:next})
  const rails=guide.filter(o=>o.title.includes('sotto il fondo'))
  assert.equal(rails.length,3)
  assert.ok(rails.every(o=>o.ids.length===2&&o.text.includes('incollaggio')))
  assert.equal(proposal.count,12)
  assert.equal(proposal.rails.length,6)
  assert.deepEqual(r.model.connectors.missing,[])
  assert.deepEqual(r.model.connectors.groups.map(g=>g.members),ctx.model.connectors.groups.map(g=>g.members))
  assert.deepEqual(r.covers,ctx.covers)
  assert.deepEqual(r.model.parts.filter(o=>o.id!=='M02-Z2').map(o=>[o.xyz,o.size]),ctx.model.parts.filter(o=>o.id!=='M02-Z2').map(o=>[o.xyz,o.size]))
  const q=jointChoices(f,ctx.model).find(o=>o.problem)
  const manual=chooseFastener(f,q,'m6')
  assert.ok(!proposeBottomJoints(preview(manual),preview)?.file?.modules[0].q.plinth.floorJoint)
})

test('Intervento manuale · solo il giunto scelto, senza forature fittizie, resta in guida e distinta',()=>{
  const f=lowFrame(),r=assemble(f),points=jointChoices(f,r.model).filter(o=>o.problem)
  const first=points[0],file=reload(deferJoints(f,[first],'Prova su scarto'))
  const next=assemble(file),ctx={...next,file},plan=next.model.connectors
  assert.equal(plan.missing.length,11)
  assert.equal(plan.assembly.length,1)
  assert.ok(!plan.groups.some(g=>g.members.includes(first.edge)))
  assert.deepEqual(plan.cuts,r.model.connectors.cuts)
  assert.match(JSON.stringify(assemblyGuide(ctx)),/Prova su scarto/)
  assert.match(JSON.stringify(buildOperations(ctx)),/Prova su scarto/)
  assert.match(JSON.stringify(kitchenRows(next)),/Prova su scarto/)
  assert.match(JSON.stringify(connectorExport(plan)),/Prova su scarto/)
  const pages=batchDrawings(next)
  for(const id of [first.edge,first.face])assert.ok(pages.some(o=>o.piece.id===id&&pageSVG(o).includes('IN MONTAGGIO')))
  assert.ok(!pages.some(o=>o.piece.id.endsWith('-Z2')&&pageSVG(o).includes('IN MONTAGGIO')))
  assert.equal(similarJoints(r.model,points,first).length,12)
  assert.equal(similarJoints(r.model,points.map((o,i)=>i===1?{...o,custom:'m6'}:o),first).length,11)
  assert.ok(!f.fastenerOverrides)
  const q=jointChoices(file,next.model).find(o=>o.ref===first.ref)
  assert.equal(assemble(reload(chooseFastener(file,q,'auto'))).model.connectors.missing.length,12)
  const all=reload(deferJoints(f,points))
  assert.equal(assemble(all).model.connectors.missing.length,0)
  assert.equal(assemble(all).model.connectors.assembly.length,12)
  assert.throws(()=>deferJoints(f,points,'a'.repeat(161)),/nota/i)
  for(const u of file.modules.slice(0,3))u.q.base=32
  assert.ok(assemble(reload(file)).model.connectors.missing.some(o=>o.ref===first.ref&&o.key==='assembly'))
})
