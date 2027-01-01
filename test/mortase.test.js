import test from 'node:test'
import assert from 'node:assert/strict'
import {readOrder,readFleet} from '../src/parco.js'
import {sectionFrame,sectionMarks,sliceModel,onCap} from '../src/viste.js'
import {DoubleSide,Mesh,Raycaster,Vector3} from 'three'
import {allPockets} from '../src/ferramenta.js'
import {tableProject,design,round,hardwareExample,concealedExample} from '../src/mobile.js'
import {newProject} from './storico.js'
import {machinedGeometry,tenonGeometry} from '../src/incastri.js'
import {placedComponents} from '../src/kit3d.js'
import {connectorGeometry} from '../src/connettori3d.js'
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

function withLocks(key){
  const p=key==='fv'?tableProject(newProject()):newProject()
  p.order=readOrder({[key]:4,wide14:1})
  p.fleet=readFleet({lr32:true})
  if(p.table)Object.assign(p.table,{top:'solid',boards:3,topT:36})
  else{
    if(key==='ev')p.t=36
    p.bays[1].n=p.bays[0].n
    p.margin=85
  }
  return p
}

test('Componenti DOMINO · ogni sagoma è un solido chiuso con normali esterne',()=>{
  const seen=new Set()
  for(const key of ['kv','msv','kv32','msv32','ev','fv']){
    const p=withLocks(key)
    p.fleet=readFleet({lr32:true,cap8:'wht',cap14:'brn1'})
    const m=design(p)
    assert.equal(m.connectors.groups.length,4)
    for(const part of placedComponents(m.connectors)){
      const sig=JSON.stringify(part.shape)
      if(seen.has(sig))continue
      seen.add(sig)
      const geo=connectorGeometry(part.shape)
      meshVolume(geo)
      geo.dispose()
    }
  }
  assert.ok(seen.size>=16)
})

test('Sedi K · solidi chiusi, incroci senza pareti interne, passanti e fondi ciechi',()=>{
  for(const key of ['kv','msv','kv32','msv32','ev','fv']){
    const p=withLocks(key),m=design(p)
    assert.equal(m.connectors.groups.length,4)
    for(const part of m.parts){
      const locks=m.connectors.byPart[part.id]
      if(!locks)continue
      const g=machinedGeometry(part,m.groove,allPockets(m,part.id))
      meshVolume(g)
      const mesh=new Mesh(g)
      mesh.material.side=DoubleSide
      mesh.position.fromArray(part.xyz.map((x,k)=>x+part.size[k]/2))
      mesh.updateMatrixWorld()
      for(const h of locks){
        const dir=new Vector3().setComponent(h.axis,h.sign)
        const start=new Vector3(...h.point).sub(dir)
        const cast=pos=>new Raycaster(pos,dir).intersectObject(mesh)
        // Nessun diaframma all'incrocio. Raggio centrale e decentrato
        // su entrambi gli ingressi, anche dal lato opposto del mobile.
        for(const z of [.13,h.width/2-.15]){
          const hits=cast(start.clone().add(new Vector3().setComponent(h.run,z)))
          if(h.through)assert.equal(hits.length,0)
          else near(hits[0].distance,h.depth+1,.001)
        }
        near(cast(start.clone().add(new Vector3().setComponent(h.run,h.width/2+.2)))[0].distance,1,.001)
        if(h.jig){
          const reverse=start.clone().addScaledVector(dir,part.t+2)
          near(new Raycaster(reverse,dir.clone().negate()).intersectObject(mesh)[0].distance,1)
        }
      }
      g.dispose()
    }
  }
})
test('OBJ lavorati D8 e D14 · riapertura geometrica di ogni pannello e di entrambe le sedi',async()=>{
  for(const key of ['kv','msv','kv32','msv32','ev','fv']){
    const p=withLocks(key)
    if(key==='msv32')p.method='none'
    const m=design(p)
    const raw=exportOBJ(m)
    assert.doesNotMatch(raw,/^# K/m)
    const mode=key==='ev'||key==='kv'?'assembly':'mortises'
    const obj=exportOBJ(m,mode)
    assert.equal(obj.match(/^# K/gm).length,m.connectors.cuts.length)
    assert.doesNotMatch(obj,/NaN|Infinity|undefined/)
    const r=recognize(await readReference(new File([obj],'Sedi.obj')))
    assert.equal(r.unknown,0)
    assert.equal(r.collisions,0)
    assert.equal(r.panels.length,m.parts.length)
    assert.equal(r.inserts.length,mode==='assembly'?m.tenons.length:0)
    const features=r.panels.flatMap(p=>p.features.filter(h=>['slot','bore'].includes(h.type)))
    const sizes=list=>list.map(h=>[h.axis,h.through||false,h.depth,...[h.w,h.h].sort()].join('/')).sort()
    const expected=[...m.mortises,...m.connectors.pockets].map(h=>({...h,w:h.d,h:h.width}))
    assert.deepEqual(sizes(features),sizes(expected))
  }
})

test('D8 · quote di battuta distinte dal volume riservato e dai fondi del modello',()=>{
  const p=withLocks('kv32')
  p.method='none'
  const m=design(p)
  assert.ok(m.connectors.cuts.length)
  assert.match(exportOBJ(m,'mortises'),/fondo indicativo/)
  const edge=m.connectors.pockets[0],lock=m.connectors.pockets[1]
  const frame=sectionFrame(p,m,'front'),at=-edge.point[2]
  assert.ok(sectionMarks(m,frame).some(s=>s.at===at&&s.name.includes(edge.id)))
  const cut=sliceModel(m,frame,at).pieces.find(o=>o.part.id===edge.part)
  const middle=[...edge.point]
  middle[edge.axis]=lock.point[edge.axis]
  assert.equal(onCap(cut,middle[0],middle[1]),false)
  p.fleet=readFleet({camDepth:15.5,lrDepth:11.2})
  const measured=design(p)
  assert.deepEqual(measured.connectors.cuts,m.connectors.cuts)
  assert.deepEqual(measured.connectors.pockets.slice(0,3).map(h=>h.depth),[28,15.5,11.2])
  assert.doesNotMatch(exportOBJ(measured,'mortises'),/indicativo/)
  p.fleet=readFleet({camDepth:13,lrDepth:p.t})
  const bad=design(p)
  for(const h of bad.connectors.pockets.filter(h=>h.jig)){
    assert.ok(h.invalidDepth&&h.estimated)
    assert.ok(h.depth<p.t)
  }
})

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
        const along=h.run??2,across=3-along-h.axis
        for(const [k,b] of [[along,0],[along,h.width/2-.01],[along,h.width/2+.01],[across,h.d/2-.01],[across,h.d/2+.01]]){
          const start=new Vector3(...h.point).sub(dir).add(new Vector3().setComponent(k,b))
          const hits=new Raycaster(start,dir).intersectObject(mesh)
          assert(hits.length,'Nessun fondo su '+piece.id)
          near(hits[0].distance,1+(b<(k===along?h.width:h.d)/2?h.depth:0))
        }
      }
      geometry.dispose()
    }
  }
})
test('S1 su quattro lati · solidi chiusi, asole cieche o passanti e volume dei tasselli finiti',()=>{
  for(const [backMode,back,backEnd] of [['dominoInner',18],['dominoOuter',19],['dominoOuter',6,'flush'],['dominoOuter',6,'proud']]){
    const p={...newProject(1),backMode,back,backEnd,backInset:15}
    p.domino.fit='play'
    const m=design(p)
    assert.deepEqual(m.issues,[])
    for(const piece of m.parts.filter(o=>['F1','F2','S1','C1','B1'].includes(o.id))){
      const holes=m.byPart[piece.id],geo=machinedGeometry(piece,null,holes)
      const blank=piece.a*piece.b*piece.t
      near(meshVolume(geo),blank-holes.reduce((s,h)=>s+volume(h),0),blank*2e-7)
      const mesh=new Mesh(geo)
      mesh.position.fromArray(piece.xyz.map((x,k)=>x+piece.size[k]/2))
      mesh.updateMatrixWorld()
      for(const h of holes){
        const dir=new Vector3().setComponent(h.axis,h.sign)
        const start=new Vector3(...h.point).sub(dir)
        const hits=new Raycaster(start,dir).intersectObject(mesh)
        if(h.through)assert.equal(hits.length,0)
        else near(hits[0].distance,h.depth+1,.001)
      }
      geo.dispose()
    }
    const t=m.tenons.find(t=>t.id===m.byPart.S1[0].id)
    near(meshVolume(tenonGeometry(t)),volume(t),.002)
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

import {routesOf,routeBox} from '../src/cave.js'
import {slideDefaults} from '../src/scorrevoli.js'

test('Sedi locali e piste · solidi chiusi, volume netto e sezioni sugli stessi limiti',()=>{
  for(const mode of ['vani','piste','insieme']){
    const p=newProject()
    if(mode!=='piste'){
      p.backMode='dominoInner'
      p.smartBack={groups:[{layout:'cells',kind:'groove',t:6,groove:{...p.groove},cells:['1.1','1.2','2.1']}]}
    }else p.backMode='groove'
    if(mode!=='vani')p.sliding={...slideDefaults(),system:'wood',lowCut:5,highCut:9}
    const m=design(p),pieces=m.parts.filter(o=>o.routes)
    assert.ok(pieces.length>1)
    for(const piece of pieces){
      const holes=allPockets(m,piece.id),routes=routesOf(piece,m.groove)
      const geometry=machinedGeometry(piece,m.groove,holes)
      const blank=piece.a*piece.b*piece.t
      const cut=routes.reduce((a,r)=>a+r.length*r.width*r.depth,0)
      near(meshVolume(geometry),blank-cut-holes.reduce((s,h)=>s+volume(h),0),blank*4e-7)
      for(const r of piece.routes){
        const {lo,hi}=routeBox(piece,r),center=lo.map((x,k)=>(x+hi[k])/2)
        for(const dir of ['front','side','top']){
          const f=sectionFrame(p,m,dir)
          const slice=sliceModel(m,f,(center[f.axis]-f.start)/f.sign)
          const cap=slice.pieces.find(o=>o.part===piece)
          assert(!onCap(cap,center[f.u],center[f.v]),[piece.id,r.source,dir].join(' · '))
        }
      }
    }
  }
})

test('Sedi a T · barilotto ed eccentrico hanno un solo imbocco in costa e pareti chiuse',()=>{
  for(const variant of [{fastening:'mixed'},{fastening:'cam34'},
    {fastening:'cam34',eccentric:{housing:'262.17.020',bolt:'262.28.188'}},
    {fastening:'cam34',eccentric:{housing:'262.26.033',bolt:'262.27.920'}}]){
    const m=design({...newProject(),t:18,...variant})
    assert.ok(m.connectors.groups.length)
    const parts=new Set()
    for(const component of placedComponents(m.connectors)){
      if(parts.has(component.code))continue
      parts.add(component.code)
      const geo=connectorGeometry(component.shape)
      meshVolume(geo)
      geo.dispose()
    }
    for(const o of m.parts){
      const cuts=m.connectors.byPart[o.id]
      if(!cuts)continue
      const geo=machinedGeometry(o,m.groove,allPockets(m,o.id))
      meshVolume(geo)
      const mesh=new Mesh(geo)
      mesh.material.side=DoubleSide
      mesh.position.fromArray(o.xyz.map((x,k)=>x+o.size[k]/2))
      mesh.updateMatrixWorld()
      for(const h of cuts){
        const dir=new Vector3().setComponent(h.axis,h.sign)
        const start=new Vector3(...h.point).sub(dir)
        const hits=new Raycaster(start,dir).intersectObject(mesh)
        const socket=cuts.find(b=>b.kit===h.kit&&b.d>h.d)
        if(h.through)assert.equal(hits.length,0)
        else near(hits[0].distance,1+h.depth+(socket?socket.d/2:0),.001)
      }
      geo.dispose()
    }
  }
})
