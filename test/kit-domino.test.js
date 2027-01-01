import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Group,Matrix4,Vector3} from 'three'
import {design,tableProject,volumeProject} from '../src/mobile.js'
import {newProject} from './storico.js'
import {readOrder,readFleet} from '../src/parco.js'
import {kitchenExample} from '../src/cucina.js'
import {previewContext} from '../src/strumenti.js'
import {kitInfo,kitInstructions} from '../src/kit-domino.js'
import {kitParts,placedComponents,putConnectors,kitDetail} from '../src/kit3d.js'
import {connectorGeometry} from '../src/connettori3d.js'
import {explodedOffsets} from '../src/esploso.js'
import {assemblyGuide,stepState} from '../src/percorso.js'
import {previewStep} from '../src/verifica3d.js'
import {montaggio} from '../src/montaggio.js'
import {laboratorio} from '../src/laboratorio.js'
import {exportOBJ} from '../src/scambio.js'
import {readReference} from '../src/riferimento.js'
import {recognize} from '../src/riconoscimento.js'

function cabinet(t=20){
  const order=readOrder(t>28?{ev:4,wide14:1}:{kv:4,msv:2,kv32:2,msv32:2})
  const fleet=readFleet({lr32:true,cap8:'slr',cap14:'brn2'})
  const p=Object.assign(newProject(),{t,margin:85,order,fleet,method:'none'})
  p.bays[1].n=p.bays[0].n
  return p
}
function boards(){
  const p=tableProject(newProject())
  Object.assign(p.table,{top:'solid',boards:3,topT:36})
  p.order=readOrder({fv:4,wide14:3})
  p.fleet=readFleet({cap14:'slr'})
  return p
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<.002,a+' ≠ '+b)
function inside(h,v,cap){
  const depth=(v[h.axis]-h.point[h.axis])*h.sign
  if(depth<-.002&&!(cap&&depth>=-1.2)||depth>h.depth+.002)return false
  const cross=3-h.axis-h.run
  const u=Math.max(0,Math.abs(v[h.run]-h.point[h.run])-(h.width-h.d)/2)
  const r=Math.hypot(u,v[cross]-h.point[cross])
  return r<=h.d/2+(cap&&depth<0?2:.002)
}
test('Kit D8 e D14 · tutti i vertici sono nelle asole e nei fori del kit, a parte il bordo dei tappi',()=>{
  const systems=new Set()
  for(const p of [cabinet(),cabinet(36),boards()]){
    const {connectors:plan}=design(p)
    const parts=[...placedComponents(plan)]
    assert.equal(new Set(parts.map(c=>c.id)).size,parts.length)
    assert.equal(plan.missing.length,0)
    for(const g of plan.groups){
      systems.add(g.key)
      const k=kitInfo(plan,g),bodies=parts.filter(o=>o.kit===k.id)
      const holes=plan.pockets.filter(h=>h.kit===k.id)
      const count=type=>bodies.filter(c=>c.shape[0]===type).length
      assert.equal(count('cap'),k.sides.length)
      assert.equal(count('cam'),k.sides.length)
      assert.equal(count('clip'),2*k.wide)
      assert.equal(count('pin'),k.middle?2:1)
      assert.equal(count('shell'),2*k.sides.length)
      for(const c of bodies){
        near(c.matrix.determinant(),1)
        assert.ok(holes.some(h=>h.id===c.hole&&h.part===c.part))
        const geo=connectorGeometry(c.shape)
        const attr=geo.attributes.position
        for(let j=0;j<attr.count;j++){
          const v=new Vector3().fromBufferAttribute(attr,j).applyMatrix4(c.matrix).toArray()
          const cap=c.code==='TAPPO'
          if(!holes.some(h=>(!cap||h.id===c.hole)&&inside(h,v,cap)))assert.fail(c.id+' fuori sede in '+v)
        }
        geo.dispose()
      }
    }
  }
  assert.deepEqual([...systems].sort(),['ev','fv','kv','kv32','msv','msv32'])
})

test('Fornitura · niente corpi fantasma, tappi o ampliamenti non ordinati',()=>{
  const p=cabinet()
  p.order=readOrder({kv:2,ev:1})
  p.fleet=readFleet({camDepth:15.5})
  const plan=design(p).connectors,parts=[...placedComponents(plan)]
  assert.equal(plan.groups.length,2)
  assert.equal(plan.missing.length,1)
  assert.ok(parts.every(o=>o.id.includes('_KV_D8_')&&!['cap','clip'].includes(o.shape[0])))
  assert.ok(plan.groups.every(g=>!kitInfo(plan,g).estimated))
  const root=new Group()
  putConnectors(root,plan,{emptyLocks:true})
  assert.equal(root.children.length,0)
  putConnectors(root,plan,{single:plan.pockets[0].part})
  assert.ok(root.children.length)
  assert.ok(root.children.flatMap(o=>o.userData.kits).every(o=>o.part===plan.pockets[0].part))
})

test('Montaggio · ogni kit compare una volta sola quando sono presenti tutti i pezzi, anche in cucina',()=>{
  const kitchen=Object.assign(kitchenExample(),{order:readOrder({kv:6})})
  for(const p of [cabinet(),cabinet(36),boards(),kitchen]){
    const ctx=previewContext(p),m=ctx.model,plan=m.connectors
    assert.ok(plan.groups.length)
    const steps=assemblyGuide(ctx)
    if(p.table){
      assert.match(steps.find(s=>s.kits.length).text,/SV-DB/)
      assert.doesNotMatch(steps.map(s=>s.text).join(' '),/prima di incollare/)
    }
    const all=plan.groups.map(k=>k.id).sort()
    assert.deepEqual(steps.flatMap(s=>s.kits.map(k=>k.id)).sort(),all)
    if(!ctx.combined)assert.deepEqual(montaggio(ctx.file,m).flatMap(s=>(s.kits||[]).map(k=>k.id)).sort(),all)
    const root=new Group()
    putConnectors(root,plan,{assembly:true})
    assert.equal(root.children.length,[...placedComponents(plan)].length)
    for(const [i,s] of steps.entries()){
      const state=stepState(steps,i)
      for(const k of s.kits){
        assert.ok(k.members.every(id=>state.prior.has(id)||s.ids.includes(id)))
        assert.ok(k.members.some(id=>s.ids.includes(id)))
        const text=kitInstructions(k).join(' ')
        assert.ok(s.instructions.includes(k.id+' · '+text))
        for(const h of plan.cuts.filter(h=>h.kit===k.id))assert.ok(text.includes(h.id))
      }
      for(const amount of [0,1]){
        previewStep(root,m,state,amount,false)
        for(const mesh of root.children){
          const c=mesh.userData.stageKit
          if(s.kits.some(k=>k.id===c.kit)){
            assert.equal(mesh.visible,c.code!=='TAPPO'||amount===1)
            assert.equal(mesh.material.depthTest,false)
          }
          if(s.purpose==='end')assert.ok(mesh.visible)
          if(amount===1)near(mesh.position.distanceTo(new Vector3().setFromMatrixPosition(c.matrix)),0)
        }
      }
    }
  }
})

test('Istruzioni offline · legenda numerata, disegni condivisi e rimandi alle schede K senza tasselli',()=>{
  const p=cabinet(),{model:m,layout}=previewContext(p)
  const html=laboratorio(p,m,layout,{css:'',script:'',license:''},'')
  assert.doesNotMatch(html,/undefined|NaN|Infinity/)
  assert.equal((html.match(/class="kit-key"/g)||[]).length,m.connectors.groups.length)
  assert.equal((html.match(/<g id="kit-/g)||[]).length,4)
  for(const g of m.connectors.groups){
    for(const attr of ['id','data-go','data-kit'])assert.ok(html.includes(attr+'="'+g.id+'"'),attr+' '+g.id)
    for(const part of kitParts(kitInfo(m.connectors,g)))assert.ok(html.includes(part.label+' · '+part.hole))
  }
})

test('Dettaglio · l’esploso locale muove corpi rigidi e torna alla posizione di partenza',()=>{
  for(const p of [cabinet(),cabinet(36),boards()]){
    const {connectors:plan}=design(p)
    for(const g of plan.groups){
      const root=new Group(),pose=kitDetail(root,kitInfo(plan,g)),meshes=root.children
      const xyz=meshes.map(o=>o.position.clone()),rotations=meshes.map(o=>o.quaternion.clone())
      pose(1,0)
      assert.equal(meshes[0].material.color.getHex(),0x0789c4)
      assert.ok(meshes.some((o,i)=>o.position.distanceTo(xyz[i])>=10))
      pose(0,0)
      assert.ok(meshes.slice(1).every(o=>o.material.transparent&&o.material.opacity<.3))
      pose(.5)
      pose(0)
      for(const [i,mesh] of meshes.entries()){
        near(mesh.position.distanceTo(xyz[i]),0)
        near(mesh.quaternion.angleTo(rotations[i]),0)
        assert.equal(mesh.material.color.getHex(),mesh.userData.kitPart.color)
      }
    }
  }
})

test('Esploso affollato · ferramenta fuori dal legno e dai tasselli anche dietro ai divisori',()=>{
  for(const p of [cabinet(),cabinet(36),volumeProject(newProject(),6),boards()]){
    if(!p.table)p.order=readOrder(p.t>28?{ev:30,wide14:14}:{kv:20,msv:2,kv32:4})
    const m=design(p),layout=explodedOffsets(m,p)
    assert.ok(m.connectors.groups.length)
    for(const body of placedComponents(m.connectors,layout)){
      const geo=connectorGeometry(body.shape)
      geo.computeBoundingBox()
      const box=new Box3().copy(geo.boundingBox).applyMatrix4(body.matrix)
      assert.ok(!layout.obstacles.some(o=>o.intersectsBox(box)),body.id)
      geo.dispose()
    }
  }
})

function componentsOBJ(text){
  const result=new Map()
  let name=''
  for(const line of text.split('\n')){
    if(line.startsWith('o ')){
      name=line.slice(2)
      if(!name.startsWith('DOMINO_K'))continue
      assert.ok(!result.has(name))
      result.set(name,[])
    }
    if(line.startsWith('v ')&&result.has(name))result.get(name).push(line.slice(2).split(' ').map(Number))
  }
  return result
}

test('Scena e OBJ · ogni corpo ha gli stessi vertici e la stessa posa, montato e in esploso',()=>{
  for(const p of [cabinet(),cabinet(36),boards()]){
    const m=design(p),offsets=explodedOffsets(m,p)
    assert.equal(componentsOBJ(exportOBJ(m)).size,0)
    assert.equal(componentsOBJ(exportOBJ(m,'mortises')).size,0)
    const count=[...placedComponents(m.connectors)].length
    for(const explode of [false,true]){
      const root=new Group(),matrix=new Matrix4(),v=new Vector3()
      putConnectors(root,m.connectors,{explode},offsets)
      const obj=componentsOBJ(exportOBJ(m,explode?'exploded':'assembly',p))
      assert.equal(obj.size,count)
      for(const mesh of root.children){
        const position=mesh.geometry.attributes.position
        for(const [j,c] of mesh.userData.kits.entries()){
          mesh.getMatrixAt(j,matrix)
          const vertices=obj.get(c.id)
          assert.ok(vertices?.length>5)
          const seen=new Set()
          let index=0
          for(let i=0;i<position.count;i++){
            v.fromBufferAttribute(position,i)
            const key=v.toArray().map(x=>Math.round(x*1000)).join(',')
            if(seen.has(key))continue
            seen.add(key)
            v.applyMatrix4(matrix).toArray().forEach((x,k)=>near(x,vertices[index][k]))
            index++
          }
          assert.equal(index,vertices.length)
          obj.delete(c.id)
        }
      }
      assert.equal(obj.size,0)
    }
  }
})

test('Cucina · asole K allineate alle mortase, senza triangoli degeneri e con tutti i moduli riconosciuti',async()=>{
  const p=Object.assign(kitchenExample(),{order:readOrder({kv:6}),fleet:readFleet({cap8:'wht'})})
  const {model:m}=previewContext(p)
  const obj=exportOBJ(m,'assembly')
  const data=await readReference(new File([obj],'Cucina.obj'))
  assert.equal(data.positions.length/9,obj.match(/^f /gm).length)
  const r=recognize(data)
  assert.equal(r.panels.length,m.parts.length)
  assert.equal(r.kits.length,6)
  assert.equal(r.inserts.length,m.tenons.length)
  assert.equal(r.unknown,0)
})

test('Riapertura OBJ · solo i corpi chiusi in sede sono esclusi dal conteggio dei pannelli',async()=>{
  const open=async text=>recognize(await readReference(new File([text],'Kit.obj')))
  for(const p of [cabinet(),cabinet(36),boards()]){
    const m=design(p),obj=exportOBJ(m,'assembly'),r=await open(obj)
    assert.equal(r.panels.length,m.parts.length)
    assert.equal(r.inserts.length,m.tenons.length)
    assert.equal(r.collisions,0)
    assert.equal(r.unknown,0)
    assert.deepEqual(r.kits.map(k=>k.id),m.connectors.groups.map(g=>g.id))
    assert.equal(r.kits.reduce((n,k)=>n+k.components,0),[...placedComponents(m.connectors)].length)
    if(p.t!==20||p.table)continue
    const broken=await open(obj.replace(/(o DOMINO_K1_[^\n]*\n(?:v [^\n]*\n)+)f [^\n]*\n/,'$1'))
    assert.ok(broken.unknown>0)
    assert.ok(!broken.kits.some(k=>k.id==='K1'))
    const relabelled=await open(obj.replace('DOMINO_K1_MSV32_D8_1_VITE','DOMINO_K1_MSV32_D8_1_FERMO'))
    assert.ok(relabelled.unknown>0)
    assert.ok(!relabelled.kits.some(k=>k.id==='K1'))
    const exploded=await open(exportOBJ(m,'exploded',p))
    assert.equal(exploded.kits.length,0)
  }
})
