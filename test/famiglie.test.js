import {test} from 'node:test'
import assert from 'node:assert/strict'
import {design,readProject,volumeProject,tableProject,stockOf,validate} from '../src/mobile.js'
import {newProject} from './storico.js'
import {mitreOptions,mitreLabel,completeCorners} from '../src/coste.js'
import {plan} from '../src/tagli.js'
import {exportOBJ} from '../src/scambio.js'
import {machinedGeometry} from '../src/incastri.js'
import {jointConflicts} from '../src/interferenze.js'
import {assemblyGuide} from '../src/percorso.js'
import {previewContext} from '../src/strumenti.js'
import {montaggio} from '../src/montaggio.js'
import {production} from '../src/processo.js'
import {processDefaults} from '../src/opzioni.js'
import {Vector3} from 'three'

function meshVolume(piece,g=null){
  const geo=machinedGeometry(piece,g,[]),index=geo.getIndex(),v=geo.getAttribute('position')
  const point=i=>new Vector3().fromBufferAttribute(v,index.getX(i))
  let sum=0
  for(let i=0;i<index.count;i+=3)sum+=point(i).dot(point(i+1).cross(point(i+2)))/6
  geo.dispose()
  return sum
}
function check(p){
  const m=design(p),q=readProject(JSON.parse(JSON.stringify(p)))
  assert.deepEqual(design(q),m)
  assert.equal(new Set(m.parts.map(o=>o.id)).size,m.parts.length)
  for(const o of m.parts)for(const [i,s] of o.size.entries()){
    assert.ok(s>0&&o.xyz[i]>=[0,0,-p.d][i]-.01&&o.xyz[i]+s<=[p.w,p.h,0][i]+.01,o.id+' asse '+i)
  }
  assert.equal(m.issues.length,0)
  assert.deepEqual(m.hardwareIssues,[])
  assert.deepEqual(plan(m.parts,stockOf(p)).unplaced,[])
  assert.match(exportOBJ(m),/\nf /)
  assert.equal(m.mortises.length,2*m.tenons.length)
  for(const h of m.mortises){
    const o=m.parts.find(a=>a.id===h.part)
    for(const [k,x] of h.point.entries()){
      const r=h.axis===k?0:k===(h.run??2)?h.width/2:h.d/2
      const end=x+(h.axis===k?h.sign*h.depth:0)
      assert.ok(Math.min(x-r,end)>=o.xyz[k]-.01&&Math.max(x+r,end)<=o.xyz[k]+o.size[k]+.01,o.id+' mortasa '+h.id+' asse '+k)
    }
  }
  return m
}
for(const [faces,opening,lid] of [[4,'top',false],[5,'top',false],[5,'bottom',false],[5,'bottom',true],[6,'top',false],[6,'top',true]]){
  test('Volume · '+faces+' facce, apertura '+opening+', coperchio '+lid,()=>{
    const p=volumeProject(newProject(),faces,opening,lid)
    const m=check(p)
    assert.equal(m.parts.length,faces)
    assert.equal(m.parts.some(o=>o.role==='lid'),lid)
    assert.equal(m.parts.some(o=>o.id==='B1'),faces===6||faces===5&&opening==='top')
    assert.ok(!m.joints.some(j=>[j.edge,j.face].includes('CO1')))
    const options=mitreOptions(p).filter(o=>!o.free)
    assert.equal(options.length,4*(faces-3-Number(lid)))
    const straight=m.parts.reduce((s,o)=>s+meshVolume(o),0)
    p.mitres=options.map(o=>o.key)
    const angled=check(p)
    assert.equal(angled.joints.length,0)
    assert.ok(Math.abs(angled.parts.reduce((s,o)=>s+meshVolume(o),0)-straight)<.1)
    for(const option of options){
      p.mitres=[option.key]
      const one=check(p)
      assert.ok(Math.abs(one.parts.reduce((s,o)=>s+meshVolume(o),0)-straight)<.1)
      assert.equal(one.joints.length,options.length-1)
    }
  })
}
test('Volume chiuso · tutte le combinazioni dei dodici spigoli a 45°',()=>{
  const p=volumeProject(newProject(),6)
  const keys=mitreOptions(p).map(o=>o.key)
  assert.equal(keys.length,12)
  // La geometria di un pannello dipende dalla forma e dai tagli. Riutilizza
  // le misure dei pezzi identici senza riutilizzare le decisioni sui vertici.
  const cache=new Map()
  const total=m=>m.parts.reduce((n,o)=>{
    const key=JSON.stringify([o.size,o.kind,o.mitres])
    if(!cache.has(key))cache.set(key,meshVolume(o))
    return n+cache.get(key)
  },0)
  const expected=total(design(p))
  let accepted=0
  for(let mask=0;mask<2**keys.length;mask++){
    p.mitres=keys.filter((_,i)=>mask&(1<<i))
    try{validate(p)}catch(e){
      assert.match(e.message,/vertice|tagli interrotti/)
      continue
    }
    const m=design(p),which=p.mitres.join(', ')
    assert.ok(Math.abs(total(m)-expected)<.1,which)
    assert.equal(m.joints.length,keys.length-p.mitres.length,which)
    assert.deepEqual(jointConflicts(new Map(m.parts.map(o=>[o.id,o])),m.byPart),[],which)
    accepted++
  }
  assert.equal(accepted,175)
})
test('Le tre coste a 45° si incontrano senza lasciare vuoti al vertice',()=>{
  const p=volumeProject(newProject(),6)
  const keys=completeCorners(p,['C1:F1','F1:V1'])
  assert.ok(keys.includes('C1:V1'))
  p.mitres=['C1:F1','F1:V1']
  assert.throws(()=>readProject(p),/vertice|spigoli/)
  p.mitres=keys
  check(p)
})
for(const topFit of ['between','cover'])for(const bottomFit of ['between','cover']){
  test('Coste miste · ingombro e mortase dei giunti piani · '+topFit+' '+bottomFit,()=>{
    const p={...newProject(),topFit,bottomFit}
    const initial=design(p)
    p.mitres=['C1:F1','B1:F2']
    const m=check(p)
    assert.equal(m.joints.length,initial.joints.length-2)
    const panel=m.parts.find(o=>o.id==='C1')
    assert.equal(panel.a,p.w-(topFit==='between'?p.t:0))
    assert.match(mitreLabel(panel),/45°/)
    const total=parts=>parts.reduce((v,o)=>v+meshVolume(o),0)
    assert.ok(Math.abs(total(m.parts)-total(initial.parts))<.1)
    for(const j of m.joints.filter(j=>!j.anchor)){
      const a=m.parts.find(v=>v.id===j.edge),b=m.parts.find(v=>v.id===j.face)
      const axis=a.kind==='V'?0:1
      assert.equal(j.lo,a.xyz[axis]-b.xyz[axis])
    }
    assert.equal(production(previewContext(p),processDefaults()).current.ops.filter(o=>o.setup.includes('45°')).length,4)
    assert.ok(montaggio(p,m).some(s=>s.text.includes('45°')))
  })
}
test('Selezione dei lati con fianchi a terra, coperchi e dati estranei',()=>{
  assert.equal(mitreOptions({...newProject(),floorSides:true}).length,2)
  assert.throws(()=>readProject({...newProject(),mitres:['__proto__']}))
  assert.throws(()=>readProject({...newProject(),mitres:['B1:F1','B1:F1']}))
  assert.throws(()=>readProject({...newProject(),family:'unknown'}))
  assert.throws(()=>readProject({...volumeProject(newProject()),volume:{faces:1}}))
})
for(const legs of ['spalle','elle','scatola','cavalletto']){
  test('Tavolo · '+legs+' a pannelli, piano in massello, istruzioni e ferramenta',()=>{
    const p=tableProject(newProject(),legs)
    const base=check(p)
    assert.equal(base.parts.filter(o=>o.role==='tabletop').length,1)
    p.table.top='solid'
    const m=check(p)
    assert.ok(m.parts.filter(o=>o.role==='leg').length>=2)
    assert.equal(m.parts.filter(o=>o.role==='tabletop').length,p.table.boards)
    assert.ok(m.parts.filter(o=>o.role==='tabletop').every(o=>o.grain&&o.a===p.w))
    assert.ok(m.tableHardware.some(o=>o.kind==='topFix'&&o.qty>0))
    const steps=assemblyGuide(previewContext(p))
    assert.deepEqual(steps.flatMap(s=>s.ids).sort(),m.parts.map(o=>o.id).sort())
    assert.equal(steps.flatMap(s=>s.joints).length,m.joints.length)
    assert.match(montaggio(p,m).map(s=>s.text).join(' '),/stagionale/)
    p.mitres=mitreOptions(p).map(o=>o.key)
    const milled=check(p)
    assert.ok(milled.parts.some(o=>o.mitres?.length))
  })
}
