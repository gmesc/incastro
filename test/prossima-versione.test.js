import test from 'node:test'
import assert from 'node:assert/strict'
import {newProject,readProject,design} from '../src/mobile.js'
import {generateModule,newKitchen,assemble,readKitchen} from '../src/cucina.js'
import {conRetro} from './retro-esempio.js'
import {withPaint,setSheet} from '../src/colore.js'
import {chooseAssembly} from '../src/montaggio-automatico.js'
import {sharePlan} from '../src/unione.js'
import {documentForSave} from '../src/formato.js'

const json=v=>JSON.parse(JSON.stringify(v))
const bases=(n=2)=>readKitchen({...newKitchen(),modules:Array.from({length:n},()=>generateModule('base'))})
const scene=file=>({...assemble(file),file})
const share=file=>sharePlan(file,scene(file)).file

test('File · anche la singola novità cambia la versione, mentre i file compatibili restano leggibili',()=>{
  const plain=newProject()
  assert.equal(documentForSave(plain).v,1)
  for(const p of [conRetro(),withPaint(plain,{S1:{lo:'#ae3e24'}}),setSheet(plain,'#ababab'),
    ...['ess','max','min','mid'].map(clamping=>({...plain,fastening:'d8',clamping})),
    {...plain,fastenerOverrides:{'C1|F1':[{key:'kv',at:null,wood:[60,245]}]}}]){
    const raw=json(documentForSave(p))
    assert.equal(raw.v,2)
    assert.equal(p.v,1)
    assert.deepEqual(readProject(raw),readProject(p))
  }
  assert.throws(()=>readProject({...plain,v:3}))
})
test('File · salvataggio e riapertura di bancone, composizione e fianco comune',()=>{
  const p=chooseAssembly(setSheet(withPaint(conRetro(),{S1:{lo:'#ae3e24'},'RT1.1':{hi:'#464caf'}}),'#ababab'),'mixed')
  const k=bases(),joined=share(bases())
  assert.equal(documentForSave(k).version,1)
  assert.equal(documentForSave(joined).version,2)
  k.modules[0]={type:'custom',q:p,space:0}
  joined.modules[0].q=withPaint(joined.modules[0].q,{F1:{lo:'#464caf'}})
  for(const composition of [readKitchen(k),readKitchen(chooseAssembly(joined,'mixed'))]){
    const raw=json(documentForSave(composition))
    assert.equal(raw.version,3)
    const back=readKitchen(raw)
    assert.deepEqual(back,composition)
    assert.deepEqual(assemble(back).model.parts.map(o=>o.id),assemble(composition).model.parts.map(o=>o.id))
    assert.deepEqual(json(documentForSave(back)),raw)
    assert.throws(()=>readKitchen({...raw,version:4}))
  }
  assert.equal(design(readProject(json(documentForSave(p)))).parts.length,85)
})

import {makePattern} from '../src/modelli-modulari.js'
import {editFile} from '../src/percorso-composizione.js'
import {equippedKitchen} from '../src/cucina.js'
const edit=(file,index,key,value)=>readKitchen(editFile(structuredClone(file),index,key,value,{ctx:scene(file),mode:'shell'}))
test('Dime · il lavello traslato di 10 mm sotto un piano immutato richiede una nuova conferma',()=>{
  const k=edit(makePattern('atlante'),0,'module.out',10)
  for(const c of k.tops[0].cuts)c.checked=true
  assert.equal(k.tops[0].cuts.length,2)
  const next=edit(k,1,'module.out',10)
  assert.equal(next.tops[0].d,k.tops[0].d)
  assert.deepEqual(next.tops[0].cuts.map(c=>c.checked),[false,false])
  assert.ok(edit(k,1,'mat','mdf').tops[0].cuts.every(c=>c.checked))
  assert.ok(k.tops[0].cuts.every(c=>c.checked))
})
test('Dime · si controllano entrambe le direzioni rispetto al piano fisso',()=>{
  const k=equippedKitchen()
  for(const c of k.tops[0].cuts)c.checked=true
  assert.equal(k.tops[0].cuts.length,3)
  for(const [key,value] of [['module.space',40],['module.out',5]]){
    assert.ok(edit(k,0,key,value).tops[0].cuts.every(c=>!c.checked))
  }
})
