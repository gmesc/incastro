import test from 'node:test'
import assert from 'node:assert/strict'
import {Color} from 'three'
import {superfici} from '../src/superfici.js'

const tick=()=>new Promise(resolve=>setImmediate(resolve))
function setup(t,complete=true){
  const img=Object.assign(new EventTarget(),{complete,naturalWidth:complete?2560:0})
  const ctx={fillRect(){}}
  const document={querySelector:()=>img,createElement:()=>({getContext:()=>ctx})}
  const bitmap={closes:0,close(){this.closes++}}
  const state={reads:0,img,bitmap}
  const values={document,createImageBitmap:async (source,opts)=>{
    state.reads++
    assert.equal(source,img)
    assert.equal(opts.imageOrientation,'flipY')
    return bitmap
  }}
  for(const [key,value] of Object.entries(values)){
    const old=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{configurable:true,value})
    t.after(()=>old?Object.defineProperty(globalThis,key,old):delete globalThis[key])
  }
  return state
}
function view(){
  const target={draws:0}
  const finish=superfici({capabilities:{getMaxAnisotropy:()=>16}},()=>target.draws++)
  const texture=()=>{
    const mat={color:new Color()}
    finish(mat,'rovere',false,{})
    return mat.map
  }
  return Object.assign(target,{texture,dispose:finish.dispose})
}

test('Banco e anteprima condividono la venatura fino alla chiusura dell’ultima vista',async t=>{
  const state=setup(t)
  const a=view(),b=view(),one=a.texture(),two=b.texture()
  assert.equal(one.image.width,1)
  assert.equal(a.texture(),one)
  assert.notEqual(one,two)
  await tick()
  assert.equal(state.reads,1)
  assert.equal(one.image,state.bitmap)
  assert.equal(two.image,one.image)
  assert.deepEqual([a.draws,b.draws],[1,1])
  const later=view()
  assert.equal(later.texture().image,one.image)
  b.dispose();a.dispose();a.dispose()
  assert.equal(state.bitmap.closes,0)
  later.dispose()
  assert.equal(state.bitmap.closes,1)
})

test('Chiudere l’anteprima durante la lettura evita sia il ridisegno sia una risorsa residua',async t=>{
  const state=setup(t)
  const a=view()
  a.texture()
  a.dispose()
  await tick()
  assert.equal(a.draws,0)
  assert.equal(state.bitmap.closes,1)
})

test('Un browser privo di ImageBitmap conserva il campione HTML a piena risoluzione',async t=>{
  const {img}=setup(t,false)
  delete globalThis.createImageBitmap
  const a=view(),map=a.texture()
  img.naturalWidth=2560
  img.dispatchEvent(new Event('load'))
  await tick()
  assert.equal(map.image,img)
  assert.equal(a.draws,1)
  a.dispose()
})

test('Una texture assente mantiene il colore del materiale, senza caricare una mappa vuota',async t=>{
  const {img}=setup(t,false)
  const a=view(),map=a.texture()
  img.dispatchEvent(new Event('error'))
  await tick()
  assert.equal(map.image.width,1)
  assert.equal(map.image.getContext('2d').fillStyle,'#dcb47e')
  assert.equal(a.draws,0)
  a.dispose()
})
