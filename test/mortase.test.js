import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh,Raycaster,Vector3} from 'three'
import {allPockets} from '../src/ferramenta.js'
import {newProject,design,round,hardwareExample,concealedExample} from '../src/mobile.js'
import {machinedGeometry,tenonGeometry} from '../src/incastri.js'
import {exportOBJ} from '../src/scambio.js'
import {readReference} from '../src/riferimento.js'
import {recognize} from '../src/riconoscimento.js'

const near=(a,b,tol=.0001)=>assert(Math.abs(a-b)<=tol,a+' ≠ '+b+' (±'+tol+')')
function meshVolume(g){
  const {position,normal}=g.attributes
  const verts=Array.from({length:position.count},(_,i)=>new Vector3().fromBufferAttribute(position,i))
  const edges=new Map(),indices=g.index.array
  let volume=0
  for(let i=0;i<indices.length;i+=3){
    const points=[0,1,2].map(k=>verts[indices[i+k]])
    const [a,b,c]=points
    const norm=b.clone().sub(a).cross(c.clone().sub(a)).normalize()
    for(let k=0;k<3;k++){
      near(norm.dot(new Vector3().fromBufferAttribute(normal,indices[i+k])),1,.00001)
      const start=points[k].toArray().join(','),end=points[(k+1)%3].toArray().join(',')
      const edge=start+'>'+end
      assert.notEqual(start,end)
      assert(!edges.has(edge),'Doppione '+edge)
      edges.set(edge,end+'>'+start)
    }
    volume+=a.dot(b.clone().cross(c))/6
  }
  for(const [a,b] of edges)assert(edges.has(b),'Bordo aperto '+a)
  assert(volume>0)
  return volume
}
const volume=o=>((o.width-o.d)*o.d+(o.round?16*Math.sin(Math.PI/16):12*Math.sin(Math.PI/12))*(o.d/2)**2)*(o.depth??o.length)
test('Solidi chiusi e orientati. Volume esatto dei prismi con archi poligonali, cave e mortase sottratte',()=>{
  for(const t of [13,18.4,20,24,30]){
    const p={...newProject(1),t,d:528.6,topFit:t<20?'between':'cover',bottomFit:t<20?'cover':'between',backMode:'groove'}
    p.domino.fit='play'
    p.load.kg=40
    const m=design(p)
    assert.equal(m.issues.length,0)
    const dowel=m.tenons[0]
    near(meshVolume(tenonGeometry(dowel)),volume(dowel),.002)
    for(const piece of m.parts.filter(o=>m.byPart[o.id])){
      const holes=m.byPart[piece.id]
      const geometry=machinedGeometry(piece,m.groove,holes)
      const blank=piece.a*piece.b*piece.t
      const channel=piece.groove?m.groove.depth*m.groove.width*piece.a:0
      near(meshVolume(geometry),blank-channel-holes.reduce((s,h)=>s+volume(h),0),blank*2e-7)
      const mesh=new Mesh(geometry)
      mesh.position.fromArray(piece.xyz.map((x,k)=>x+piece.size[k]/2))
      mesh.updateMatrixWorld()
      for(const h of holes){
        const dir=new Vector3().setComponent(h.axis,h.sign)
        for(const [k,b] of [[2,0],[2,h.width/2-.01],[2,h.width/2+.01],[1-h.axis,h.d/2-.01],[1-h.axis,h.d/2+.01]]){
          const start=new Vector3(...h.point).sub(dir).add(new Vector3().setComponent(k,b))
          const hits=new Raycaster(start,dir).intersectObject(mesh)
          assert(hits.length,'Nessun fondo su '+piece.id)
          near(hits[0].distance,1+(b<(k===2?h.width:h.d)/2?h.depth:0))
        }
      }
      geometry.dispose()
    }
  }
})
test('Lo scambio OBJ conserva gli oggetti separati. Un secondo lettore riconosce tutte le coppie cieche',async()=>{
  for(const t of [13,19,25,30]){
    const p={...newProject(),t,backMode:'groove',bottomFit:'cover'}
    p.load.kg=40
    const m=design(p)
    assert(m.tenons.length)
    for(const mode of ['mortises','assembly']){
      const content=exportOBJ(m,mode)
      assert.equal((content.match(/^o /gm)||[]).length,m.parts.length+(mode==='assembly'?m.tenons.length:0))
      const r=recognize(await readReference(new File([content],'Test.obj')))
      assert.equal(r.panels.length,m.parts.length)
      assert.equal(r.collisions,0)
      assert.equal(r.joints.filter(j=>j.type==='groove').length,4)
      const pairs=r.joints.flatMap(j=>j.pairs||[])
      assert.equal(pairs.length,m.tenons.length)
      const slots=r.panels.flatMap(o=>o.features.filter(f=>f.type==='slot'))
      assert.equal(slots.length,m.mortises.length)
      assert(slots.every(f=>!f.through))
      assert.deepEqual(pairs.map(({f,g})=>round(f.depth+g.depth)).sort(),m.tenons.map(o=>o.length).sort())
      assert.equal(r.unknown,0)
      assert.equal(r.inserts.length,mode==='mortises'?0:m.tenons.length)
      if(mode==='assembly')for(const [index,j] of r.joints.entries()){
        for(const pair of j.pairs||[]){
          assert(pair.insert.triangles.every(k=>r.byFace[k]===-index-2))
          assert.equal(pair.insert.length,round(pair.f.depth+pair.g.depth))
        }
      }
    }
  }
})
test('L’esportazione lavorata è disattivata quando il piano è sospeso',()=>{
  for(const p of [{...newProject(),t:10},{...newProject(),method:'none'}]){
    const m=design(p)
    assert.throws(()=>exportOBJ(m,'assembly'))
    assert.throws(()=>exportOBJ(m,'mortises'))
    assert.match(exportOBJ(m),/^# Incastro/)
  }
})

test('Tazze e fori sono scavi ciechi con bordo chiuso. Il volume coincide con i cilindri sottratti insieme a mortase e cave',()=>{
  const p=hardwareExample(),m=design(p)
  assert.equal(m.holes.length,56)
  let verified=0
  for(const part of m.parts.filter(o=>m.holesByPart[o.id])){
    const cuts=allPockets(m,part.id)
    const g=machinedGeometry(part,m.groove,cuts)
    const net=part.a*part.b*part.t-(part.groove?part.a*m.groove.width*m.groove.depth:0)
    near(meshVolume(g),net-cuts.reduce((v,h)=>v+volume(h),0),net*3e-7)
    const mesh=new Mesh(g)
    mesh.position.fromArray(part.xyz.map((n,k)=>n+part.size[k]/2))
    mesh.updateMatrixWorld()
    for(const o of cuts.filter(h=>h.round)){
      const axis=new Vector3().setComponent(o.axis,o.sign)
      for(const sign of [1,-1]){
        const point=new Vector3(...o.point).sub(axis)
        const r=o.d/2
        for(const delta of [0,r-.05,r+.05]){
          const ray=new Raycaster(point.clone().add(new Vector3(0,delta*sign,0)),axis)
          const hit=ray.intersectObject(mesh)[0]
          assert.ok(hit,'Nessun impatto '+o.id)
          near(hit.distance,1+(delta<r?o.depth:0))
        }
      }
      verified++
    }
    g.dispose()
  }
  assert.equal(verified,m.holes.length)
})

test('Guide nascoste · volumi chiusi con scassi a filo e rientrati, fori su fondo inferiore e retro',()=>{
  for(const offset of [0,1.5,2]){
    const p=concealedExample()
    p.bays[0].drawers.concealed.notchOffset=offset
    const m=design(p)
    assert.deepEqual(m.hardwareIssues,[])
    for(const part of m.parts.filter(o=>o.notches||o.role==='drawerBottom')){
      const cuts=allPockets(m,part.id),g=machinedGeometry(part,m.groove,cuts)
      const blank=part.a*part.b*part.t
      const removed=(part.notches||[]).reduce((s,n)=>s+n.w*n.h*n.depth,0)
      near(meshVolume(g),blank-removed-cuts.reduce((s,h)=>s+volume(h),0),blank*3e-7)
      const mesh=new Mesh(g)
      mesh.position.fromArray(part.xyz.map((v,k)=>v+part.size[k]/2))
      mesh.updateMatrixWorld()
      for(const n of part.notches||[]){
        const [x,y,z]=part.xyz
        const ray=new Raycaster(new Vector3(x+n.u+n.w/2,y+n.h/2,z-1),new Vector3(0,0,1))
        assert.equal(ray.intersectObject(mesh).length,0)
      }
      for(const h of cuts){
        const dir=new Vector3().setComponent(h.axis,h.sign)
        const hit=new Raycaster(new Vector3(...h.point).sub(dir),dir).intersectObject(mesh)[0]
        near(hit.distance,1+h.depth)
      }
      g.dispose()
    }
  }
})
