import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Matrix4} from 'three'
import {obb,separation} from '../src/collisioni.js'
import {installEngine} from '../src/engine/kernel.js'

const wasm=await readFile(new URL('../src/engine/incastro.wasm',import.meta.url))
const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps, a+' ≠ '+b)
const box=(x,y,z,size=[20,20,20])=>({xyz:[x,y,z],size})
test('Motore C++ · gioco, tangenza e penetrazione tra pannelli, anche a 45°',async()=>{
  const kernel=await installEngine(wasm)
  const a=obb(box(-10,-10,-10))
  for(const [x,want] of [[10,0],[11.25,1.25],[8,-2]]){
    const b=obb(box(x,-10,-10))
    near(kernel.separation(a,b),want)
    near(separation(b,a),want)
  }
  const b=obb(box(-10,-10,-10),new Matrix4().makeRotationY(Math.PI/4).setPosition(25,0,0))
  near(separation(a,b),15-10*Math.SQRT2)
  near(kernel.separation(a,b),15-10*Math.SQRT2)
})

import {BoxGeometry,EdgesGeometry} from 'three'
import {design,hardwareExample} from '../src/mobile.js'
import {newProject} from './storico.js'
import {machinedGeometry} from '../src/incastri.js'
import {allPockets} from '../src/ferramenta.js'
test('Spigoli tecnici · solo 12 linee su un parallelepipedo, contorni dei fori uguali al riferimento',async()=>{
  const kernel=await installEngine(wasm)
  function edges(g){return kernel.edges(g.attributes.position.array,g.index.array,22)}
  assert.equal(edges(new BoxGeometry(40,700,330)).length,72)
  const lines=buffer=>{
    const out=[]
    for(let i=0;i<buffer.length;i+=6){
      const point=j=>[...buffer.subarray(j,j+3)].map(x=>Math.round(x*1e4)).join(',')
      out.push([point(i),point(i+3)].sort().join('|'))
    }
    return out.sort()
  }
  for(const p of [newProject(),hardwareExample(newProject())]){
    const m=design(p)
    for(const o of m.parts){
      const holes=allPockets(m,o.id)
      if(!holes.length)continue
      const g=machinedGeometry(o,m.groove,holes)
      assert.deepEqual(lines(edges(g)),lines(new EdgesGeometry(g,22).attributes.position.array))
    }
  }
})

test('Solido parametrico · 6 facce chiuse, volume e normali uscenti anche con griglia non uniforme', async()=>{
  const kernel=await installEngine(wasm)
  const {position,normal,indices}=kernel.box([20,60,330],[2,4,7])
  assert.equal(indices.length,12*(2*4+2*7+4*7))
  const {Vector3:V}=await import('three')
  let volume=0
  for(let i=0;i<indices.length;i+=3){
    const [a,b,c]=[0,1,2].map(k=>new V().fromArray(position,indices[i+k]*3))
    const n=new V().fromArray(normal,indices[i]*3)
    assert.ok(n.dot(a)>0)
    near(n.dot(b.clone().sub(a).cross(c.clone().sub(a)).normalize()),1)
    volume+=a.dot(b.clone().cross(c))/6
  }
  near(volume,396000,.0001)
  assert.throws(()=>kernel.box([2,40,100],[0,1,2]))
})
test('Estrusione · quattro pareti di una tasca cieca con normali dirette verso il vuoto',async()=>{
  const kernel=await installEngine(wasm)
  const {Vector3}=await import('three')
  const low=[[1,1,0],[-1,1,0],[-1,-1,0],[1,-1,0]].map(v=>new Vector3(...v))
  const high=low.map(v=>v.clone().setZ(9))
  const {position,normal,indices}=kernel.walls(low,high,new Vector3(),true)
  assert.equal(indices.length,24)
  for(let i=0;i<24;i+=3){
    const [a,b,c]=[0,1,2].map(k=>new Vector3().fromArray(position,indices[i+k]*3))
    const n=new Vector3().fromArray(normal,indices[i]*3)
    near(a.dot(n),-1)
    near(n.dot(b.clone().sub(a).cross(c.clone().sub(a)).normalize()),1)
  }
})
test('Vena e luce · fibre continue, strati del multistrato e attenuazione interna in mm',async()=>{
  const kernel=await installEngine(wasm)
  const mesh=kernel.surface({position:new Float32Array([80,50,0]),normal:new Float32Array([0,0,1]),
    origin:[120,20],side:1,axis:0,scale:500,offset:[0,0],edge:1,t:200,layers:8,
    center:[0,0,-20],extent:[160,120,0,100],neighbors:[],open:false})
  near(mesh.uv[0],.4);near(mesh.uv[1],.28)
  near(mesh.ply[0],7)
  near(mesh.colors[0],1.165)
})

test('Materiale · una superficie uniforme resta piana, la vena genera normali inclinate e rugosità',async()=>{
  const kernel=await installEngine(wasm)
  const pixels=new Uint8ClampedArray(5*5*4).fill(120)
  const normal=kernel.relief(pixels,5,5,1)
  assert.deepEqual([...normal.slice(0,3)],[128,128,255])
  pixels.fill(250,13*4,14*4)
  const stripe=kernel.relief(pixels,5,5,1)
  assert.ok(stripe[12*4]<128&&stripe[12*4+2]>128)
  assert.notEqual(stripe[13*4+3],normal[13*4+3])
})
