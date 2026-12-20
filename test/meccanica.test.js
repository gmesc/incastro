import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFile} from 'node:fs/promises'
import {design,hardwareExample} from '../src/mobile.js'
import {assemble,equippedKitchen} from '../src/cucina.js'
import {newRoom} from '../src/opzioni.js'
import {simulate} from '../src/collisioni.js'
import {installEngine} from '../src/engine/kernel.js'
import {flexion} from '../src/verifiche.js'

const wasm=await readFile(new URL('../src/engine/incastro.wasm',import.meta.url))
test('Interferenze · confronto fra controllo per coppie e calcolo C++ in blocco su 720 posizioni',async()=>{
  const p=hardwareExample(),room=newRoom(p)
  room.items.push({x:room.x+200,y:0,z:p.d+200,w:80,d:120,h:2000,name:'Pilastro',type:'wall'})
  const cases=[design(p),assemble(equippedKitchen([])).model]
    .flatMap(m=>[false,true].map(individual=>[m,{room,steps:720,individual,margin:1.2}]))
  const expected=cases.map(([m,options])=>simulate(m,options))
  const kernel=await installEngine(wasm)
  assert.equal(typeof kernel.contacts,'function')
  for(let i=0;i<cases.length;i++){
    const [model,opts]=cases[i],updates=[]
    const out=simulate(model,{...opts,progress:n=>updates.push(n)})
    assert.deepEqual(out,expected[i])
    assert.ok(out.hits.length)
    assert.equal(updates.at(-1),1)
  }
})

test('Ripiano · linea elastica simmetrica con massimo al centro, peso proprio sempre distribuito',async()=>{
  const k=await installEngine(wasm)
  const part={a:830,b:260,t:18}
  const plain={kg:18,E:3800,rho:640}
  for(const mode of ['center','uniform']){
    const ref=flexion(part,{...plain,mode})
    const values=k.bending(part,plain.E,ref.mass,plain.kg,mode==='center',9.80665,64)
    assert.ok(Math.abs(values[32]-ref.sag)<1e-7)
    assert.equal(values[0],0)
    assert.equal(values[64],0)
    for(let i=0;i<=32;i++)assert.ok(Math.abs(values[i]-values[64-i])<1e-9)
    const point=mode==='center'?.6875:.7125
    assert.ok(Math.abs(values[16]-(ref.self*.7125+ref.live*point))<1e-7)
  }
  assert.throws(()=>k.bending(part,0,1,10,false,9.8,64))
})
