import test from 'node:test'
import assert from 'node:assert/strict'
import {newProject,design} from '../src/mobile.js'
import {exportOBJ} from '../src/scambio.js'
import {readReference} from '../src/riferimento.js'
import {recognize} from '../src/riconoscimento.js'

async function rebuild(m,source){
  const obj=exportOBJ(m).replace(/^o .+$/gm,'')
  return recognize(await readReference(new File([obj],'pezzi.obj')),{},source)
}

test('OBJ · fianchi a pavimento, traversi e fondo rialzato si ricostruiscono dalle sole posizioni',async()=>{
  for(const topFit of ['cover','between'])for(const backMode of ['groove','applied']){
    const p={...newProject(1),floorSides:true,base:86.3,t:18.7,bottomFit:'cover',topFit,backMode}
    const m=design(p),r=await rebuild(m,newProject())
    assert.ok(r.project,r.reason)
    assert.equal(r.project.floorSides,true)
    assert.equal(r.project.base,p.base)
    assert.equal(r.project.bottomFit,'between')
    assert.equal(r.project.topFit,topFit)
    assert.equal(r.error,0)
    assert.equal(r.collisions,0)
    assert.deepEqual(design(r.project).parts,m.parts)
    assert.deepEqual(r.panels.filter(o=>o.role==='base').map(o=>o.id),['Z1','Z2'])
    assert.deepEqual(r.joints.filter(j=>j.type==='base').map(j=>j.axis),[1,1])
    const lateral=r.joints.filter(j=>j.a.role==='base'&&j.b.role==='side')
    assert.equal(lateral.length,4)
    assert.ok(lateral.every(j=>j.type==='tee'&&j.length===p.base))
    assert.equal(r.machined,backMode==='groove'?4:0)
  }
})

test('OBJ · il progetto aperto non forza i fianchi a pavimento sulle altre scocche',async()=>{
  const source={...newProject(),floorSides:true}
  for(const base of [0,80])for(const bottomFit of ['between','cover']){
    const m=design({...newProject(),base,bottomFit})
    const r=await rebuild(m,source)
    assert.ok(r.project,r.reason)
    assert.equal(r.project.floorSides,false)
    assert.deepEqual(design(r.project).parts,m.parts)
  }
})

test('OBJ · senza entrambi i traversi il solo fondo rialzato non basta per ricostruire lo zoccolo',async()=>{
  const m=design({...newProject(),floorSides:true})
  m.parts=m.parts.filter(o=>o.id!=='Z2')
  const r=await rebuild(m)
  assert.equal(r.project,undefined)
  assert.equal(r.panels.length,m.parts.length)
})
