import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {installEngine} from '../src/engine/kernel.js'
import {sample} from './scena-campione.mjs'

test('Rendering · inquadratura, facce e istanze della ferramenta seguono la scena',async()=>{
  const bytes=await sample(),header=new Float32Array(bytes.buffer,0,32)
  assert.deepEqual([...header.slice(2,8)],[96,72,4,0,36,0])
  assert.equal(bytes.length,(32+36*33)*4)
  assert.deepEqual([...header.slice(12,15)],[0,0,300])
})

test('Tracciamento progressivo · ombre, colore del mobile e rifiuto di pacchetti incompleti',async()=>{
  const kernel=await installEngine(await readFile(new URL('../src/engine/incastro.wasm',import.meta.url)))
  const data=await sample()
  assert.throws(()=>kernel.renderer(data.slice(0,-4)),/Scena/)
  const bad=data.slice()
  new Float32Array(bad.buffer)[32]=NaN
  assert.throws(()=>kernel.renderer(bad),/Scena/)
  const render=kernel.renderer(data)
  for(let i=0;i<4;i++)render.rows(0,72,i)
  const image=render.image(),mid=4*(36*96+48)
  assert.equal(image.length,96*72*4)
  assert.ok(image[mid]>2*image[mid+1])
  assert.ok(image[2]>190&&image[3]===255)
  assert.ok(image[mid+3]===255)
  assert.throws(()=>render.rows(-1,72,0))
})
test('Qualità · luce uniforme sulla faccia frontale, senza sfumare la ferramenta nera',async()=>{
  const kernel=await installEngine(await readFile(new URL('../src/engine/incastro.wasm',import.meta.url)))
  const render=kernel.renderer(await sample())
  for(let i=0;i<4;i++)render.rows(0,72,i)
  const pixels=render.image()
  const red=(x,y)=>pixels[4*(x+y*96)]
  const values=[]
  for(let y=24;y<50;y++)for(let x=40;x<56;x++)values.push(red(x,y))
  const mean=values.reduce((a,b)=>a+b)/values.length
  const std=Math.sqrt(values.reduce((s,v)=>s+(v-mean)**2,0)/values.length)
  assert.ok(std<6,'Deviazione sul pannello '+std)
  assert.ok(red(62,36)<mean*.7,'Il bordo degli accessori deve restare netto')
})

test('Render · la prospettiva conserva il centro e la parete riceve l’ombra del mobile',async()=>{
  const kernel=await installEngine(await readFile(new URL('../src/engine/incastro.wasm',import.meta.url)))
  async function shot(mode){
    const data=await sample(mode)
    const render=kernel.renderer(data)
    for(let i=0;i<4;i++)render.rows(0,72,i)
    return render.image()
  }
  const flat=await shot({})
  const lens=await shot({perspective:true})
  const room=await shot({perspective:true,wall:-30})
  const red=(frame,x,y)=>frame[4*(96*y+x)]
  for(const image of [flat,lens,room]){
    assert.ok(red(image,48,36)>2*image[4*(96*36+48)+1])
    assert.equal(image[3],255)
  }
  assert.notDeepEqual(lens,flat)
  assert.ok(red(room,76,46)<red(lens,76,46)-10,'Ombra sulla parete')
  assert.ok(red(room,8,8)>red(room,76,46),'Illuminazione ambiente')
})
