import test from 'node:test'
import assert from 'node:assert/strict'
import {readReference,measurements,reference} from '../src/riferimento.js'

const file=(bytes,ext)=>new File([bytes],'Prova.'+ext)
const obj='v 0 0 0\nv 1200 0 0\nv 0 840 0\nv 0 0 400\nf 1 2 3\nf -4 -3 -1'
const stl='solid prova\nfacet normal 0 1 0\nouter loop\nvertex 0 0 0\nvertex 1200 0 0\nvertex 0 400 840\nendloop\nendfacet\nendsolid prova\n'
function binarySTL(){
  const bytes=new Uint8Array(134)
  bytes.set(new TextEncoder().encode('solid prova'))
  const view=new DataView(bytes.buffer)
  view.setUint32(80,1,true)
  view.setFloat32(108,1200,true)
  view.setFloat32(124,400,true)
  view.setFloat32(128,840,true)
  return bytes
}

function glb(change=()=>{}){
  const data=new Uint8Array(56)
  new Float32Array(data.buffer,0,12).set([0,0,0,.6,0,0,0,.84,0,0,0,.4])
  data.set([0,1,2,0,1,3],48)
  const doc={
    asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],
    nodes:[{translation:[-10,2,30],children:[1]},{mesh:0,scale:[2,1,1]}],
    meshes:[{primitives:[{attributes:{POSITION:0},indices:1}]}],
    buffers:[{byteLength:data.length}],
    bufferViews:[{buffer:0,byteLength:48},{buffer:0,byteOffset:48,byteLength:6}],
    accessors:[
      {bufferView:0,type:'VEC3',componentType:5126,count:4,min:[-100,-100,-100],max:[100,100,100]},
      {bufferView:1,type:'SCALAR',componentType:5121,count:6}
    ]
  }
  change(doc,data)
  const json=new TextEncoder().encode(JSON.stringify(doc))
  const len=Math.ceil(json.length/4)*4
  const bytes=new Uint8Array(len+28+data.length)
  bytes.fill(32,20,20+len)
  new Uint32Array(bytes.buffer,0,5).set([0x46546c67,2,bytes.length,len,0x4e4f534a])
  bytes.set(json,20)
  new Uint32Array(bytes.buffer,20+len,2).set([data.length,0x004e4942])
  bytes.set(data,28+len)
  return file(bytes,'glb')
}

test('Stesse quote da GLB trasformato, OBJ e STL ASCII o binario, con rispettive unità e verticali',async()=>{
  for(const model of [glb(),file(obj,'ObJ'),file(stl,'STL'),file(binarySTL(),'stl')]){
    const {size,positions,unit,up}=await readReference(model)
    assert.deepEqual(measurements(size,unit,up,false),{w:1200,h:840,d:400})
    assert.deepEqual(measurements(size,unit,up,true),{w:400,h:840,d:1200})
    assert.ok(positions.every(v=>Number.isFinite(v)&&Math.abs(v)<=1))
  }
  assert.deepEqual(measurements([100.123,80.987,23.504],10,'Y',false),{w:1001.2,h:809.9,d:235})
})

test('Le facce OBJ concave vengono triangolate e i vertici orfani non cambiano l’ingombro',async()=>{
  const model=await readReference(file('v 0 0 0\nv 0 10 0\nv 3 5 0\nv 10 10 0\nv 10 0 0\nv 500 60 20\nf 1/1/1 2 3 4 5','obj'))
  assert.equal(model.positions.length,27)
  assert.deepEqual(model.size,[10,10,0])
})

test('Nessun accesso a risorse esterne',async t=>{
  const fetch=t.mock.method(globalThis,'fetch',()=>assert.fail('Richiesta esterna'))
  await readReference(file('mtllib https://example.invalid/model.mtl\nusemtl prova\n'+obj,'obj'))
  await assert.rejects(readReference(glb(doc=>{doc.buffers[0].uri='model.bin'})),/esterni/)
  await assert.rejects(readReference(glb(doc=>{doc.images=[{uri:'https://example.invalid/model.png'}]})),/esterni/)
  assert.equal(fetch.mock.callCount(),0)
})

test('GLB con nodi ciclici, buffer troncati, valori non finiti e indici errati',async()=>{
  for(const change of [
    doc=>{doc.nodes[1].children=[0]},
    doc=>{doc.bufferViews[0].byteLength=4},
    doc=>{doc.accessors[1].count=2000000},
    doc=>{doc.nodes[0].rotation=[0,0,0,0]},
    doc=>{doc.meshes[0].primitives[0].extensions={KHR_draco_mesh_compression:{}}},
    (_,bytes)=>{new DataView(bytes.buffer).setFloat32(0,NaN,true)},
    (_,bytes)=>{bytes[50]=4}
  ])await assert.rejects(readReference(glb(change)),/GLB|Coordinate 3D non valide/)
})

test('I modelli malformati non aprono il dialogo e non modificano il progetto',async()=>{
  const dialog={open:false,innerHTML:'immutato'}
  for(const model of [
    file('','obj'),file('v 0 0 0\nf 1 1 1','obj'),file(obj+'\nf 1 2 6','obj'),
    file(obj.replace('1200','Infinity'),'obj'),file(stl.slice(0,-20),'stl'),file(binarySTL().slice(0,-1),'stl'),
    file('invalid','glb'),file(obj,'gltf'),{name:'too-big.glb',size:32*1024*1024+1}
  ])await assert.rejects(reference(model,dialog,()=>assert.fail('Chiamata inattesa')))
  assert.equal(dialog.innerHTML,'immutato')
})
