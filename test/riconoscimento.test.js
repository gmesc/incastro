import test from 'node:test'
import assert from 'node:assert/strict'
import {bores} from './campione.js'
import {readReference} from '../src/riferimento.js'
import {recognize,describeJoin,relationName} from '../src/riconoscimento.js'
import {design,round} from '../src/mobile.js'
import {newProject} from './storico.js'
import {exportOBJ} from '../src/scambio.js'

// Senza un progetto aperto il riconoscimento parte dal predefinito: qui si confronta con modelli storici.
const read=async(src,ext='obj',opts,project=newProject())=>recognize(await readReference(new File([src],'Prova.'+ext)),opts,project)
const obj=parts=>exportOBJ({parts})
const piece=(xyz,size)=>({id:'qualunque',xyz,size})
const pair=(gap=0)=>[piece([0,0,-300],[20,700,300]),piece([20+gap,250,-300],[400,20,300])]
const strip=s=>s.replace(/^o .*$/gm,'')
const toSTL=s=>{
  const vertices=[null],triangles=[]
  for(const row of s.split('\n')){
    const [action,...f]=row.split(' '),d=f.map(Number)
    if(action==='v')vertices.push([d[0],-d[2],d[1]])
    if(action==='f')triangles.push(d.flatMap(i=>vertices[i]))
  }
  const a=new Uint8Array(84+triangles.length*50),v=new DataView(a.buffer)
  v.setUint32(80,triangles.length,true)
  triangles.reverse().forEach((t,i)=>t.forEach((x,j)=>v.setFloat32(96+i*50+j*4,x,true)))
  return a
}
function glb(){
  const p=[0,0,0,1,0,0,1,1,0,0,1,0,0,0,1,1,0,1,1,1,1,0,1,1]
  const indices=[0,1,2,2,3,0,4,5,6,6,7,4,0,4,5,5,1,0,3,7,6,6,2,3,0,4,7,7,3,0,1,5,6,6,2,1]
  const bin=new Uint8Array(132)
  new Float32Array(bin.buffer,0,24).set(p);bin.set(indices,96)
  const doc={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[
    {translation:[2,4,1],children:[1,2,3,4]},
    {mesh:0,scale:[.02,.72,.3]},{mesh:0,translation:[.78,0,0],scale:[.02,.72,.3]},
    {mesh:0,translation:[.02,0,0],scale:[.76,.02,.3]},
    {mesh:0,translation:[.02,.70,0],scale:[.76,.02,.3]}],
    meshes:[{primitives:[{attributes:{POSITION:0},indices:1}]}],
    accessors:[{bufferView:0,type:'VEC3',componentType:5126,count:8},{bufferView:1,type:'SCALAR',componentType:5121,count:36}],
    buffers:[{byteLength:bin.length}],bufferViews:[{buffer:0,byteLength:96},{buffer:0,byteOffset:96,byteLength:36}]}
  const json=new TextEncoder().encode(JSON.stringify(doc)),len=Math.ceil(json.length/4)*4
  const bytes=new Uint8Array(len+28+bin.length)
  bytes.fill(32,20,20+len)
  new Uint32Array(bytes.buffer,0,5).set([0x46546c67,2,bytes.length,len,0x4e4f534a])
  bytes.set(json,20)
  new Uint32Array(bytes.buffer,20+len,2).set([bin.length,0x004e4942])
  bytes.set(bin,28+len)
  return bytes
}

test('GLB con quattro istanze trasformate di una sola mesh. Nessuna ipotesi sui fissaggi',async()=>{
  const r=await read(glb(),'glb')
  assert.deepEqual(r.frame.size,[800,720,300])
  assert.equal(r.panels.length,4)
  assert.deepEqual(r.joints.map(j=>j.type),Array(4).fill('corner'))
  assert.equal(r.project.method,'none')
  assert.equal(r.project.back,0)
  assert.equal(r.machined,0)
  assert.equal(r.unknown,0)
})

test('320 combinazioni da OBJ e STL senza gruppi ritornano alle stesse quote e alle stesse giunzioni',async()=>{
  for(const mode of ['applied','groove'])for(const t of [20,18.7])for(let k=0;k<5;k++)
  for(const ext of ['obj','stl'])for(const topFit of ['cover','between'])for(const bottomFit of ['cover','between'])for(const fixed of [true,false]){
    const p={...newProject(k),t,backMode:mode,back:k===4&&mode==='applied'?0:6,topFit,bottomFit,fixed}
    const m=design(p),src=exportOBJ(m)
    const r=await read(ext==='obj'?src:toSTL(src),ext)
    assert.ok(r.project,r.reason)
    assert.equal(r.collisions,0)
    assert.equal(r.unknown,0)
    assert.equal(r.machined,mode==='groove'?4:0)
    assert.equal(r.panels.length,m.parts.length)
    assert.deepEqual(design(r.project).parts,m.parts)
    assert.equal(r.project.method,'none')
    assert.equal(r.error,0)
    assert.equal(r.panels.flatMap(j=>j.triangles).length,r.byFace.length)
    for(const j of m.joints){
      const match=r.joints.find(o=>o.a.id===j.edge&&o.b.id===j.face)
      assert.ok(match)
      assert.equal(match.at,j.at)
      assert.equal(match.length,j.length)
    }
    for(const j of r.joints){
      assert.ok(Object.hasOwn(relationName,j.type))
      assert.doesNotMatch(describeJoin(j),/undefined|NaN|DOMINO/)
    }
  }
})
test('Vani asimmetrici, quote manuali, ante e cava con giochi al centesimo',async()=>{
  const p=newProject(1)
  Object.assign(p,{backMode:'groove',w:1600.2,h:735.1,base:76.3,d:466.4,back:6.4,widths:[394.3,568.1],gap:1.7})
  Object.assign(p.groove,{clearance:.27,depth:7.6,offset:16.3,play:1.3,relief:2.4})
  p.bays[1].levels=[330.7]
  const m=design(p),r=await read(strip(exportOBJ(m)))
  assert.ok(r.project,r.reason)
  assert.deepEqual(design(r.project).parts,m.parts)
  assert.deepEqual(r.project.groove,p.groove)
  const grooves=r.joints.filter(o=>o.type==='groove')
  assert.equal(grooves.length,4)
  assert(grooves.every(o=>o.depth===6.95&&o.play===.27))
  assert(r.joints.some(o=>o.type==='door'))
})
test('Raddrizzamento nel piano, scala e cambio del fronte',async()=>{
  const m=design({...newProject(0),backMode:'groove'}),angle=.327
  const s=exportOBJ(m).replace(/^v (.+)$/gm,(_,row)=>{
    const [x,y,z]=row.split(' ').map(Number),c=Math.cos(angle),a=Math.sin(angle)
    return 'v '+[(x*c-z*a+2000)/10,y/10,(z*c+x*a-349)/10].join(' ')
  })
  const r=await read(s,'obj',{unit:10})
  assert.ok(r.project,r.reason)
  assert.equal(round(r.frame.yaw),round(angle))
  assert.deepEqual(design(r.project).parts,m.parts)
  assert.equal((await read(s,'obj',{unit:10,align:false})).project,undefined)
  const raw=await readReference(new File([exportOBJ(design(newProject(1)))],'x.obj'))
  assert.equal(recognize(raw,{reverse:true}).project,undefined)
  assert.deepEqual(recognize(raw,{swap:true}).frame.size,[440,760,1600])
})
test('Tolleranza sul gioco separata dalle interferenze, niente contatti lungo una sola linea',async()=>{
  for(const [gap,kind] of [[0,'tee'],[.13,'gap'],[-.15,'overlap'],[.3,undefined]]){
    const r=await read(obj(pair(gap)))
    assert.equal(r.joints[0]?.type,kind)
    assert.equal(r.project,undefined)
    assert.equal(r.panels.length,2)
    if(!gap){
      const j=r.joints[0]
      assert.equal(j.at,260)
      assert.equal(j.length,300)
      assert.equal(j.sign,-1)
    }
  }
  assert.equal((await read(obj(pair(.3)),'obj',{tol:1})).gaps,1)
  const p=pair();p[1].xyz[1]=700
  assert.equal((await read(obj(p))).joints.length,0)
})
test('Gruppi OBJ per singola faccia e facce intere coincidenti in STL con due pannelli',async()=>{
  const a=piece([0,0,0],[20,500,300]),b=piece([20,0,0],[20,500,300])
  const r=await read(toSTL(obj([a,b])),'stl')
  assert.equal(r.panels.length,2)
  assert.equal(r.joints[0].type,'face')
  assert.equal((await read(obj(pair()).replace(/^f /gm,'g gruppo\nf '))).panels.length,2)
})
test('Nessuna promozione di mesh aperte, cubi o parti accessorie a pannelli',async()=>{
  const r=await read(obj([...pair(),piece([0,-100,0],[90,90,90])]))
  assert.equal(r.panels.length,2)
  assert.equal(r.unknown,12)
  const src=exportOBJ(design(newProject())).replace(/f [^\n]+\n/,'')
  const partial=await read(src)
  assert.equal(partial.panels.length,15)
  assert.equal(partial.unknown,11)
  assert.equal(partial.project,undefined)
  const bad=await read(obj([pair()[0]]).replace(/^v [^\n]+/m,'v 56 18 51'))
  assert.equal(bad.panels.length,0)
})

test('Coppie di fori e asole sono ricavate dalle pareti e dal fondo degli scavi, senza dedurre la ferramenta',async()=>{
  for(const [width,type] of [[0,'bore'],[6.5,'slot']]){
    const r=await read(bores(width))
    assert.equal(r.panels.length,2)
    assert.equal(r.machined,1)
    const j=r.joints[0]
    assert.equal(j.type,type)
    assert.equal(j.pairs[0].f.depth,18)
    assert.equal(j.pairs[0].g.depth,12)
    assert.equal((await read(bores(width,.5))).machined,0)
  }
})

test('I due imbocchi coincidenti delle mortase non saldano insieme i pezzi in uno STL unico',async()=>{
  for(const [half,type] of [[0,'bore'],[6.5,'slot']]){
    const r=await read(toSTL(bores(half)),'stl')
    assert.equal(r.panels.length,2)
    assert.equal(r.machined,1)
    assert.equal(r.joints[0].type,type)
    assert.equal(r.unknown,0)
  }
})
