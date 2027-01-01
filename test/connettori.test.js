import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readProject,design,tableProject,stockOf} from '../src/mobile.js'
import {newProject} from './storico.js'
import {plan} from '../src/tagli.js'
import {drawingBook,pageSVG} from '../src/tavole.js'
import {readFleet,readOrder} from '../src/parco.js'
import {connectorRows,planConnectors} from '../src/connettori.js'
import {previewContext} from '../src/strumenti.js'
import {production} from '../src/processo.js'
import {kitchenExample,assemble,batchDrawings,kitchenRows} from '../src/cucina.js'
import {overlap} from '../src/interferenze.js'
import {measure} from '../src/giunti-pannelli.js'
import {cutSize} from '../src/bordi.js'
import {toleranceDefaults} from '../src/opzioni.js'
import {round} from '../src/misure.js'
import {tolerances} from '../src/tolleranze.js'

const project=(order={},fleet={})=>Object.assign(newProject(),{order:readOrder(order),fleet:readFleet(fleet)})
function checkCuts(m){
  const {cuts}=m.connectors
  assert.ok(cuts.length)
  assert.equal(new Set(cuts.map(h=>h.id)).size,cuts.length)
  for(const h of cuts){
    const o=m.parts.find(p=>p.id===h.part)
    assert.deepEqual(h.coords.map(k=>measure(o,k,h.point)),[h.u,h.v])
    assert.equal(h.point[h.axis],round(o.xyz[h.axis]+(h.sign<0?o.size[h.axis]:0)))
    for(const other of [...m.byPart[o.id]||[],...m.holesByPart[o.id]||[],...cuts.filter(t=>t.part===h.part&&h.kit!==t.kit)])
      assert.ok(!overlap(h,other),h.id+' / '+other.id)
  }
}
test('KV D8 aggiuntivi senza sovrapporre le mortase. Due lati riflessi, battuta e centri ripetibili',()=>{
  const p=project({kv:4}),m=design(p)
  assert.equal(m.connectors.groups.length,4)
  checkCuts(m)
  for(const g of m.connectors.groups){
    const [edge,lock,face]=g.holes
    assert.deepEqual(edge.point,face.point)
    assert.equal(Math.abs(lock.point[edge.axis]-edge.point[edge.axis]),19)
    assert.equal(edge.depth,28)
    assert.equal(face.depth,15)
    assert.equal(edge.width,21)
    assert.equal(lock.d,15)
    assert.match(lock.depthText,/BS-KV/)
  }
  assert.deepEqual(design(readProject(JSON.parse(JSON.stringify(p)))).connectors,m.connectors)
  const first=m.connectors.cuts[1]
  m.holesByPart[first.part]=[first]
  const retry=planConnectors(p,m)
  assert.equal(retry.groups.length,4)
  assert.ok(retry.cuts.filter(h=>h.part===first.part).every(h=>!overlap(h,first)))
})
test('MSV, MSV-LR32 e KV-LR32 rispettano la posizione dei ripiani e i passanti',()=>{
  for(const key of ['msv','msv32','kv32']){
    const p=project({[key]:2},{lr32:true})
    p.margin=85
    p.bays[1].n=p.bays[0].n
    const m=design(p)
    checkCuts(m)
    const center=key.startsWith('msv')
    for(const g of m.connectors.groups){
      assert.equal(g.holes.length,center?5:3)
      const seat=g.holes[2]
      assert.equal(seat.through,center)
      if(key.endsWith('32')){
        assert.equal(seat.d,5)
        assert.equal(seat.u,37)
      }
      if(center){
        assert.equal(g.holes[0].point[1],g.holes[3].point[1])
        assert.equal(g.holes[0].point[2],g.holes[3].point[2])
        p.fixed=false
        assert.equal(design(p).connectors.cuts.length,0)
      }
    }
  }
})
test('SV angolare 14 su scocca spessa, profondità incrociate e allargamento SV-V',()=>{
  const p=project({ev:4,wide14:1})
  assert.equal(design(p).connectors.missing[0].n,4)
  p.t=36
  const m=design(p)
  checkCuts(m)
  assert.equal(m.connectors.groups.length,4)
  assert.equal(m.connectors.cuts.filter(h=>h.width===30.5).length,1)
  for(const g of m.connectors.groups){
    const [pin,cross,wall]=g.holes
    assert.equal(pin.depth,50)
    assert.equal(wall.depth,25)
    assert.equal(Math.abs(pin.point[pin.axis]-cross.point[pin.axis]),40)
    assert.equal(cross.depth,30)
    assert.equal(cross.tool,'xl')
  }
})
test('SV in piano solo su coste adiacenti e almeno due tiranti per linea',()=>{
  const p=Object.assign(tableProject(newProject()),{order:readOrder({fv:1})})
  Object.assign(p.table,{top:'solid',boards:3,topT:36})
  assert.equal(design(p).connectors.cuts.length,0)
  p.order.fv=4
  const m=design(p)
  checkCuts(m)
  assert.deepEqual(m.connectors.groups.map(g=>g.members.join('/')),['P1/P2','P1/P2','P2/P3','P2/P3'])
  for(const g of m.connectors.groups){
    const [a,left,b,right]=g.holes
    assert.deepEqual(a.point,b.point)
    assert.equal(a.sign,-b.sign)
    assert.equal(left.side,'inferiore')
    assert.equal(round(Math.abs(left.point[2]-right.point[2])),80)
  }
})
test('Quantità eccessive, scoperti e utensili disattivati non producono false assegnazioni',()=>{
  const p=project({kv:9999})
  p.method='none'
  const ctx=previewContext(p),links=ctx.model.connectors
  assert.equal(links.groups.length+links.missing[0].n,9999)
  assert.ok(production(ctx).current.ops.some(o=>o.tool==='pending'))
  checkCuts(ctx.model)
  p.order.kv=2
  p.domino.bit8=false
  assert.ok(production(previewContext(p)).current.ops.some(o=>o.tool==='pending'))
})
test('Grezzo, resa e riferimenti di foratura mantengono gli ingombri finiti e non accumulano sottrazioni',()=>{
  const p=project({kv:3},{ka:true,mfk:true,bandThickness:1.5})
  const ctx=previewContext(p),m=ctx.model,first=m.parts[0],work=production(ctx).current.ops
  assert.equal(first.b,300)
  assert.equal(first.blank.b,298.5)
  assert.equal(first.blank.a,first.a)
  assert.equal(m.parts.find(o=>o.role==='back').blank,undefined)
  for(const item of ctx.layout.sheets.flatMap(s=>s.items)){
    const o=m.parts.find(x=>x.id===item.id)
    assert.deepEqual(item.rotated?[item.h,item.w]:[item.w,item.h],[cutSize(o).a,cutSize(o).b])
  }
  for(const h of m.connectors.cuts){
    const i=work.findIndex(o=>o.detail.startsWith(h.id+' · '))
    assert.ok(i>=0)
    assert.ok(work.slice(0,i).some(o=>o.tool==='mfk'&&o.part===h.part))
  }
  const pages=drawingBook(p,m,'locks')
  assert.equal(pages.flatMap(o=>o.locks).length,connectorRows(m.connectors).length)
  for(const page of pages){
    const s=pageSVG(page)
    assert.match(s,/ORIGINE/)
    assert.doesNotMatch(s,/undefined|NaN|Infinity/)
    for(const h of page.locks)assert.ok(s.includes(h.id))
  }
  p.fleet.band='all'
  const full=design(p)
  assert.deepEqual([full.parts[0].blank.a,full.parts[0].blank.b],[first.a-3,first.b-3])
  assert.deepEqual(full.connectors.cuts,m.connectors.cuts)
  p.fleet.ka=false
  const original=design(p)
  assert.deepEqual(original.parts[0].size,first.size)
  assert.equal(original.parts[0].blank,undefined)
  assert.deepEqual(original.mortises,m.mortises)
  assert.ok(plan(original.parts,stockOf(p)).yield>ctx.layout.yield)
})
test('Frontali bordati con venatura continua, orientamento degli assi e giochi reali',()=>{
  const p=project({},{ka:true,band:'fronts',bandThickness:1.2})
  p.bays[0].doors=2
  p.matching={scope:'all',axis:'x',ids:[]}
  const ctx=previewContext(p)
  const panels=ctx.model.parts.filter(o=>o.blank)
  assert.equal(panels.length,2)
  for(const o of panels){
    const item=ctx.layout.sheets.flatMap(s=>s.items).find(i=>i.id===o.id)
    assert.deepEqual([item.w,item.h],[o.size[0]-2.4,o.size[1]-2.4])
  }
  const gap=edge=>tolerances(ctx,{...toleranceDefaults(),edge}).find(x=>x.label.startsWith('Fuga tra frontali'))
  assert.ok(gap(0))
  assert.equal(gap(0).rest,gap(1.2).rest)
})
test('Cucina, un ordine unico, codici per modulo e misure coerenti fra CSV e fogli',()=>{
  const k=Object.assign(kitchenExample(),{order:readOrder({kv:6}),fleet:readFleet({ka:true})})
  const c=assemble(k)
  checkCuts(c.model)
  assert.equal(c.model.connectors.groups.length,6)
  assert.equal(batchDrawings(c).flatMap(p=>p.locks||[]).length,18)
  for(const u of c.units)if(u.model.connectors.cuts.length){
    checkCuts(u.model)
    for(const group of u.model.connectors.groups)for(const h of group.holes){
      assert.ok(group.members.includes(h.part))
      assert.ok(u.model.connectors.byPart[h.part].some(v=>v.id===h.id))
    }
  }
  for(const g of c.model.connectors.groups)assert.equal(new Set(g.members.map(id=>id.slice(0,3))).size,1)
  const rows=kitchenRows(c)
  assert.equal(rows[0].length,rows[1].length)
  assert.equal(Number(rows[1][3]),c.model.parts[0].b-1)
})
