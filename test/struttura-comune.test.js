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
  assert.ok(g.notes.some(o=>o.includes('Frontali a filo')))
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
