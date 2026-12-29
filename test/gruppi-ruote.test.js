import test from 'node:test'
import assert from 'node:assert/strict'
import init from 'manifold-3d'
import {setSolidKernel} from '../src/engine/detail-solids.js'
import {design,readProject,hardwareExample} from '../src/mobile.js'
import {assemble,kitchenExample,readKitchen} from '../src/cucina.js'
import {initialDetail,catalogueDetails as types} from '../src/dettagli.js'
import {anchors,effectiveHandle} from '../src/posizione-prese.js'
import {groupKeys,batches,planHandles} from '../src/gruppi-prese.js'
import {setWheel,wheelModels} from '../src/ruote.js'
import {profileRows,detailPages,detailSVG} from '../src/tavola-dettagli.js'
import {exportOBJ} from '../src/scambio.js'

setSolidKernel(await init())
const units=assemble(kitchenExample()).units
const keys=groupKeys(units,'doors',1050)
const one=(p=hardwareExample())=>[{index:0,id:'',y:0,q:p,model:design(p)}]
const json=p=>JSON.parse(JSON.stringify(p))
const lower=groupKeys(units,'lower',1050),upper=groupKeys(units,'upper',1050)

test('Separazione di basi, pensili e colonna e posizione speculare dalla costa libera',()=>{
  assert.equal(keys.size,7)
  assert.equal(lower.size,3)
  assert.equal(upper.size,3)
  assert.equal(groupKeys(units,'tall',1050).size,1)
  const p=kitchenExample(),updated=planHandles(units,keys,initialDetail('knob',''),anchors())
  for(const u of updated)p.modules[u.index].q=u.q
  const result=assemble(readKitchen(json(p)))
  assert.equal(batches(result.units).get(1).keys.size,7)
  for(const u of result.units)for(const d of u.q.details){
    const o=u.model.parts.find(v=>v.id===d.target)
    assert.equal(d.x,o.hand==='dx'?85:o.size[0]-85)
    if(u.wall)assert.equal(d.y,65)
    else if(u.index===2)assert.equal(d.y+o.xyz[1],1050)
    else assert.equal(d.y,o.size[1]-65)
  }
  p.level=900
  p.modules[3].q.details[0].anchor.split=1380
  const wall=assemble(readKitchen(json(p))).units[3].model.parts.find(o=>o.role==='door')
  assert.ok(wall.operations[0].solids[0].loop[0][1]>wall.size[1]/2)
})
test('Il riferimento segue il ridimensionamento e il cambio del verso delle cerniere',()=>{
  const [u]=planHandles(units,lower,initialDetail('hole',''),anchors())
  const o=u.model.parts.find(o=>o.role==='door')
  const d=effectiveHandle(u.q.details[0],{...o,size:[435,625,20],hand:'dx'})
  assert.deepEqual([d.x,d.y],[85,560])
  const p=json(u.q)
  p.details[0].anchor.horizontal='esterno'
  assert.throws(()=>readProject(p),/Riferimento/)
})
test('Il gruppo rispetta le altre lavorazioni e non spezza prese condivise a metà',()=>{
  const p=hardwareExample(),before=json(p)
  p.details=[initialDetail('finger','C1|F1'),initialDetail('circle','A2.1|A2.2')]
  const list=one(p),pair=groupKeys(list,'doors',1050)
  assert.throws(()=>planHandles(list,new Set(['0/A2.1']),initialDetail('hole',''),anchors()),/entrambe/)
  const [u]=planHandles(list,pair,initialDetail('corner',''),anchors())
  assert.deepEqual(u.q.details.map(d=>d.angle),[undefined,'tr','tl'])
  assert.deepEqual(planHandles([u],pair,null,anchors())[0].q.details,[p.details[0]])
  assert.equal(p.details[1].id,'circle')
  assert.equal(before.details,undefined)
})
test('Le 22 varianti accettano la selezione di un gruppo di ante compatibili',()=>{
  const double=new Set([...keys].filter(v=>v.startsWith('1/')||v.startsWith('4/')))
  for(const type of Object.values(types).filter(v=>v.group===0)){
    const data=planHandles(units,type.target==='pair'?double:keys,initialDetail(type.id,''),anchors())
    assert.ok(data.every(u=>!u.model.detailIssue),type.id)
  }
})
test('Cassetti centrati e quota da terra riferita al singolo modulo',()=>{
  const list=one(),drawer=groupKeys(list,'drawers',1050)
  const [u]=planHandles(list,drawer,initialDetail('knob',''),anchors())
  for(const d of u.added)assert.equal(d.x,u.model.parts.find(v=>v.id===d.target).size[0]/2)
  assert.throws(()=>planHandles(units,upper,initialDetail('hole',''),{...anchors(),vertical:'level',dy:400}),/fuori dal frontale/)
})
for(const r of Object.values(wheelModels))test('Ruote · '+r.code+' · centri, piastra e passanti',()=>{
  const p=hardwareExample(),s=initialDetail('casters','B1')
  setWheel(s,r.key)
  p.details=[s];p.h+=s.total-p.base;p.base=s.total
  const m=design(readProject(json(p))),o=m.parts.find(o=>o.id==='B1')
  assert.equal(o.xyz[1],r.total)
  assert.equal(m.detailIssue,undefined)
  const csv=profileRows(m)
  assert.equal(csv.filter(row=>row[4]==='Centro senza foratura').length,16)
  assert.ok(!csv.some(row=>row[4]==='Asporta'))
  const pages=detailPages(o)
  assert.equal(pages.length,4)
  assert.ok(detailSVG(o,pages[0]).includes('LH-'+r.code))
  s.drill='through';s.mount='mixed'
  const q=design(readProject(json(p)))
  assert.equal(q.detailIssue,undefined)
  const base=q.parts.find(v=>v.id==='B1')
  assert.ok(base.operations[2].note.includes('BH-'))
  const cuts=base.operations[0].solids.filter(t=>t.kind==='remove')
  assert.equal(cuts.length,4)
  assert.ok(cuts.every(t=>t.hi===o.t))
  assert.equal(cuts[2].loop[0][0]-cuts[0].loop[0][0],r.plate.pitch)
  assert.equal(cuts[1].loop[0][1]-cuts[0].loop[0][1],r.plate.min)
  if(r.key==='alth125')assert.ok(exportOBJ(q,'assembly',p).includes('o B1_DT'))
})
test('Ruote · rifiuta interassi fuori catalogo e ingombri incompatibili',()=>{
  const p=hardwareExample(),s=initialDetail('casters','B1')
  setWheel(s,'alth160')
  p.details=[s];p.base=s.total
  s.cross=78
  assert.ok(!design(p).detailIssue)
  s.cross=81
  assert.throws(()=>readProject(p),/piastra/)
  s.cross=75;s.inset=34
  assert.match(design(p).detailIssue,/piastre/)
})
