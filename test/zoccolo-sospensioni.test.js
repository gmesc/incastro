import test from 'node:test'
import assert from 'node:assert/strict'
import {design,insetExample,readProject,bottomMount,round,stockOf} from '../src/mobile.js'
import {newProject} from './storico.js'
import {setHanging} from '../src/sospensioni.js'
import {newKitchen,generateModule,readKitchen,assemble,batchDrawings} from '../src/cucina.js'
import {kitchenBook} from '../src/rapporti.js'
import {drawingBook} from '../src/tavole.js'
import {drillStrips} from '../src/riscontri.js'
import {hardwareRows} from '../src/ferramenta.js'
import {plan} from '../src/tagli.js'
import {book} from '../src/stampa.js'

const part=(m,id)=>m.parts.find(o=>o.id===id)
const end=(o,i)=>round(o.xyz[i]+o.size[i])
const roundTrip=p=>readProject(JSON.parse(JSON.stringify(p)))
function fixture(mode){
  const p=newProject(2)
  setHanging(p,'mode',mode)
  return p
}

test('Fianchi a terra · la cassa mantiene i vani e il montaggio precedente è recuperabile',()=>{
  const p=insetExample(),before=design(p)
  p.floorSides=true
  const q=roundTrip(p),m=design(q)
  assert.equal(q.bottomFit,'cover')
  assert.equal(bottomMount(q),'between')
  assert.deepEqual(m.openings,before.openings)
  assert.deepEqual(m.hardwareIssues,[])
  assert.deepEqual(m.issues,[])
  assert.deepEqual(m.parts.filter(o=>o.role==='base').map(o=>o.id),['Z1','Z2'])
  for(const id of ['B1','Z1','Z2']){
    const o=part(m,id)
    assert.equal(o.xyz[0],q.t)
    assert.equal(o.a,1462)
    assert.equal(end(o,0),q.w-q.t)
  }
  for(const id of ['F1','F2']){
    assert.equal(part(m,id).a,q.h)
    assert.equal(part(m,id).xyz[1],0)
    assert.equal(part(m,id).groove.length,q.h)
    assert.ok(m.byPart[id].some(a=>a.point[1]===89.5))
    for(const a of drawingBook(q,m,id))assert.deepEqual(a.foot,{bottom:80,top:99})
    assert.deepEqual(m.holesByPart[id].map(h=>h.point),before.holesByPart[id].map(h=>h.point))
    assert.deepEqual(m.holesByPart[id].map(h=>h.v),before.holesByPart[id].map(h=>h.v+99))
  }
  assert.deepEqual(design({...q,floorSides:false}).parts,before.parts)
  assert.equal(part(design({...q,topFit:'cover'}),'F2').a,q.h-q.t)
  assert.equal(bottomMount({...q,base:0}),'cover')
  assert.throws(()=>roundTrip({...q,floorSides:1}),/fianchi a terra/)
})

test('Listelli · ingombri, gioco, presa e formato dei due grezzi con materiale separato',()=>{
  const p=fixture('cleat')
  Object.assign(p,{mat:'mdf',grain:false,bottomFit:'cover',topFit:'cover'})
  Object.assign(p.hanging,{height:100,thickness:18,gap:4,margin:10})
  const m=design(p),l=part(m,'L1'),r=part(m,'L2')
  assert.deepEqual(l.size,[760,100,18])
  assert.deepEqual(r.size,[740,100,18])
  assert.equal(end(l,1),p.h-p.t)
  assert.equal(end(r,1)-l.xyz[1],18)
  assert.equal(l.xyz[2],-m.D)
  assert.equal(p.h-end(r,1),m.mount.top)
  assert.equal(m.groove.offset,22)
  assert.equal(m.innerD,290.7)
  assert.equal(part(m,'S1').xyz[2],-m.D+22.15)
  assert.equal(part(m,'R1.1').size[2],m.innerD)
  const layout=plan(m.parts,stockOf(p))
  assert.equal(layout.unplaced.length,0)
  assert.match(book(p,m,layout),/Listello parete 45°/)
  for(const o of [l,r]){
    assert.equal(o.mat,'betulla')
    assert.equal(o.grain,true)
    assert.ok(layout.sheets.some(s=>s.material===o.material&&s.items.some(c=>c.id===o.id)))
  }
  p.groove.offset=55
  assert.equal(design(p).groove.offset,55)
  setHanging(p,'mode','none')
  assert.equal(design(p).mount,null)
  assert.equal(design(p).groove.offset,55)
  assert.equal(design(p).parts.some(o=>o.bevel),false)
})

test('Binario · ogni attaccaglia è solidale al suo fianco, con quote coerenti per entrambi i montaggi',()=>{
  for(const topFit of ['between','cover'])for(const bottomFit of ['between','cover']){
    const p=fixture('rail')
    Object.assign(p,{topFit,bottomFit})
    Object.assign(p.hanging,{plateV:44,platePitch:36,plateURear:28.5,plateD:3.5,plateDepth:11})
    const m=design(roundTrip(p))
    assert.equal(m.groove.offset,38.5)
    assert.equal(m.mountBoxes.length,9)
    assert.equal(m.holes.length,4)
    assert.equal(hardwareRows(m).length,5)
    for(const [id,x] of [['F1',20],['F2',780]]){
      const o=part(m,id)
      const pair=m.holesByPart[id]
      assert.deepEqual(pair.map(h=>h.point),[[x,676,-291.5],[x,640,-291.5]])
      assert.ok(pair.every(h=>h.kind==='hanger'&&h.d===3.5&&h.depth===11&&h.v===h.point[1]-o.xyz[1]))
      assert.equal(drillStrips(p,m,o).flatMap(r=>r.holes).length,2)
    }
  }
})

test('Punti a muro · riferimenti separati per sistema, quote valide solo sulla zona piana',()=>{
  const p=fixture('cleat')
  setHanging(p,'cleatPoints','44,5/32 550/38')
  setHanging(p,'mode','rail')
  setHanging(p,'railPoints','60/20 500/21')
  const q=roundTrip(p)
  assert.deepEqual(design(q).mountBoxes[0].wallPoints,[[60,20],[500,21]])
  assert.throws(()=>{setHanging(q,'railPoints','15/8');design(q)},/zona piana/)
  setHanging(q,'mode','cleat')
  assert.deepEqual(part(design(q),'L2').wallPoints,[[44.5,32],[550,38]])
  for(const raw of ['16/20','30/80','744/60','100/40 100/40','22 43','12/abc','23/30/40']){
    setHanging(q,'cleatPoints',raw)
    assert.throws(()=>roundTrip(q))
  }
  assert.equal(design(p).holes.length,4)
})

test('Sospensione · respinge geometrie incompatibili e sospende i fori passanti',()=>{
  const p=fixture('rail')
  assert.throws(()=>design({...p,base:80}),/zoccolo/)
  assert.throws(()=>design({...p,backMode:'applied'}),/scanalatura/)
  assert.throws(()=>design({...p,d:120}),/80 mm/)
  for(const opt of [{railTop:10},{plateV:20},{plateURear:11},{mode:'cleat',height:20},{mode:'cleat',height:370},{mode:'cleat',margin:380}]){
    assert.throws(()=>design({...p,hanging:{...p.hanging,...opt}}))
  }
  setHanging(p,'plateDepth',p.t)
  const m=design(p)
  assert.match(m.hardwareIssues[0],/cieco/)
  assert.equal(m.holes.length,0)
  assert.throws(()=>hardwareRows(m),/sospese/)
})

test('Cucina · assi interni locali e quote complessive dal pavimento, anche per pensili su misura',()=>{
  const k=newKitchen()
  const wall=generateModule('wall'),custom=generateModule('custom')
  setHanging(wall.q,'mode','cleat')
  setHanging(custom.q,'mode','rail')
  k.modules[0].q.supports={mode:'uniform',count:2,centers:[]}
  custom.space=25
  k.modules.push(wall,custom)
  const result=assemble(readKitchen(k))
  assert.deepEqual(result.conflicts,[])
  const [,a,b]=result.units
  assert.equal(b.x,625)
  assert.equal(b.y,k.level)
  assert.equal(result.model.mountBoxes[0].xyz[0],b.x+b.model.mount.margin)
  assert.equal(result.model.mountBoxes[0].xyz[1],b.y+b.model.mountBoxes[0].xyz[1])
  assert.equal(result.model.mountBoxes[0].xyz[2],-result.view.d)
  assert.equal(batchDrawings(result).filter(o=>o.mount).length,2)
  const html=kitchenBook(result)
  assert.match(html,/Traversi di rinforzo dello zoccolo/)
  assert.match(html,/Posa dei pensili/)
  for(const u of [a,b])assert.ok(html.includes('<td>'+(u.top-u.model.mount.top)+'</td>'))
})
