import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {spawnSync} from 'node:child_process'
import {resolve} from 'node:path'
import {sample} from './scena-campione.mjs'
import {installEngine} from '../src/engine/kernel.js'
import {startJob} from '../desktop/render.cjs'

const exe=resolve(process.argv[2]||('.build/incastro-render'+(process.platform==='win32'?'.exe':'')))
test('C++ nativo e WebAssembly producono la stessa immagine con il medesimo seme',async()=>{
  const data=await sample()
  const kernel=await installEngine(await readFile(new URL('../src/engine/incastro.wasm',import.meta.url)))
  const scene=kernel.renderer(data)
  for(let i=0;i<4;i++)scene.rows(0,72,i)
  const expected=scene.image(),passes=[]
  const last=await startJob(exe,data,f=>passes.push(f.pass)).result
  assert.equal(last.progress,1)
  assert.deepEqual(passes,[1,2])
  assert.ok(last.done&&last.pass===4)
  assert.equal(last.image.length,expected.length)
  let delta=0
  for(let i=0;i<expected.length;i++)delta+=Math.abs(expected[i]-last.image[i])
  assert.ok(delta/expected.length<.02,'Scarto cumulato '+delta)
})

test('Il processo controlla le dimensioni della scena e rifiuta valori non finiti',async()=>{
  const good=await sample()
  const broken=good.slice()
  new Float32Array(broken.buffer)[38]=Infinity
  const huge=good.slice()
  new Float32Array(huge.buffer)[2]=1e8
  assert.throws(()=>startJob(exe,huge,()=>{}))
  assert.throws(()=>startJob(exe,new Float32Array(50),()=>{}))
  for(const data of [new Uint8Array(0),good.slice(0,-1),broken,huge]){
    const size=Buffer.alloc(4)
    size.writeUInt32LE(data.length)
    const command=spawnSync(exe,[],{input:Buffer.concat([size,data]),timeout:5000})
    assert.equal(command.status,2)
    assert.equal(command.stdout.length,0)
  }
  await assert.rejects(startJob(exe,broken,()=>{}).result,/non valida/)
})

test('Annullamento del render anche mentre il processo sta partendo',async()=>{
  const data=await sample()
  new Float32Array(data.buffer).set([1280,960,64],2)
  const task=startJob(exe,data,()=>{})
  task.cancel()
  await assert.rejects(task.result,/interrotto/)
})
