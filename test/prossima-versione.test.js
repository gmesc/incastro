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

test('Fianco comune · il cambio di materiale e di spessore rispetta la base separata',()=>{
  const raw=bases(3)
  raw.modules[2].space=300
  const k=share(raw),mats=f=>f.modules.map(m=>m.q.mat)
  assert.deepEqual(mats(edit(k,0,'mat','mdf')),['mdf','mdf','betulla'])
  assert.deepEqual(mats(edit(k,2,'mat','noce')),['betulla','betulla','noce'])
  const n=edit(k,1,'t',21)
  assert.deepEqual(n.modules.map(m=>m.q.t),[21,21,18])
  assert.equal(assemble(n).units[2].x,assemble(k).units[2].x)
})
test('Fila · M01 non prende il posto di M02 spingendola a destra',()=>{
  const k=bases()
  k.modules[0].side='rear'
  k.modules[1].q.w=800
  assert.throws(()=>edit(k,0,'module.side','front'),/M01.*M02/)
  k.modules[1].space=700
  assert.deepEqual(assemble(edit(k,0,'module.side','front')).units.map(u=>u.x),[0,700])
})

import {patterns} from '../src/modelli-modulari.js'
import {previewContext} from '../src/strumenti.js'
import {phases,problems} from '../src/percorso-unico.js'
import {changeSupport} from '../src/appoggio-terra.js'
import {initialDetail} from '../src/dettagli.js'
import {fusePlan} from '../src/unione.js'
test('Riepilogo · ogni avviso con un rinvio porta a un comando disponibile nel modulo indicato',()=>{
  for(const {id} of patterns){
    const ctx=previewContext(makePattern(id))
    for(const {index} of ctx.units)for(const p of problems(ctx,[],index)){
      if(p.stay)continue
      const u=ctx.units[p.index??index],s={ctx,index:u.index,q:u.q,m:u.model,file:ctx.file,combined:true}
      const step=phases.find(x=>x.id===p.phase)?.steps.find(x=>x.id===p.step)
      assert.ok(step?.when(u.q,u.model,s),id+' / '+u.id+' / '+p.text+' → '+p.step)
    }
  }
  const cuts=problems(previewContext(makePattern('atlante'))).filter(p=>p.top!=null)
  assert.deepEqual(cuts.map(p=>[p.step,p.top,p.slot]),[['cutouts',0,0],['cutouts',0,1]])
})
test('Appoggio · gli spigoli sospesi tornano anche dopo riapertura con fianchi a terra',()=>{
  const mitres=['C1:F1','B1:F1','Z1:Z3','Z1:Z4']
  const q=readProject({...newProject(),mitres})
  changeSupport(q,'sides')
  const file=documentForSave(q)
  assert.equal(file.v,2)
  const next=readProject(json(file))
  assert.deepEqual(next.mitres,['C1:F1'])
  assert.match(changeSupport(next,'plinth').join(' '),/3 spigoli/)
  assert.deepEqual(readProject(next).mitres,mitres)
  assert.ok(!next.mitresBefore)
  assert.throws(()=>readProject({...file,mitresBefore:['S1:S9']}))
})

test('Fusione · trasferisce il traverso e il giunto incollato della seconda cassa nella nuova',()=>{
  const k=bases()
  k.modules.forEach((u,i)=>u.joinId=i+1)
  k.fastening='domino'
  k.modules[1].q.details=[{...initialDetail('rail','V1.1'),y:165}]
  k.fastenerOverrides={'U2-C1|U2-F2':'glued'}
  const file=readKitchen(k),plan=fusePlan(file,scene(file),0,1)
  assert.equal(plan.unit.q.details[0].target,'V2.1')
  assert.deepEqual(plan.file.fastenerOverrides,{'U1-C1|U1-F2':'glued'})
  assert.match(JSON.stringify(plan.changes),/V2\.1/)
  assert.equal(file.modules[1].q.details[0].target,'V1.1')
  assert.ok(!plan.result.model.connectors.missing.some(o=>o.orphan))
})
test('Fusione · blocca accessori e scelte senza destinazione sicura',()=>{
  const k=bases()
  k.modules.forEach((u,i)=>u.joinId=i+1)
  k.fastening='domino'
  k.fastenerOverrides={'U1-C1|U1-F2':'glued'}
  const file=readKitchen(k)
  assert.throws(()=>fusePlan(file,scene(file),0,1),/giunto.*F2/i)
  const other=bases()
  other.modules[1].q.details=[initialDetail('sideShelves','F2')]
  assert.throws(()=>fusePlan(other,scene(other),0,1),/M02.*F2/)
})
