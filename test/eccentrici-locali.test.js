import test from 'node:test'
import assert from 'node:assert/strict'
import {design,readProject} from '../src/mobile.js'
import {newProject} from './storico.js'
import {assemble,readKitchen} from '../src/cucina.js'
import {setFastening,fasteningText} from '../src/serraggio.js'
import {setCam,camProfile} from '../src/eccentrici.js'
import {compareCams,tryJointCam} from '../src/avvisi-giunti.js'
import {chooseFastener,chooseJointCam,jointChoices} from '../src/giunti-locali.js'
import {materials} from '../src/consumi.js'
import {connectorRows} from '../src/connettori.js'
import {stackWithCams,small,large} from './eccentrici-locali.mjs'

const roundtrip=file=>readKitchen(JSON.parse(JSON.stringify(file)))
const preview=file=>assemble(roundtrip(file))
test('Zoccolo da 50 e cassa · la coppia locale sopravvive al cambio della regola generale e al riordino',()=>{
  let file=stackWithCams()
  const original=structuredClone(file),model=preview(file).model
  assert.equal(model.connectors.missing.length,8)
  const choices=jointChoices(file,model)
  for(const item of choices.filter(q=>q.problem&&q.face.includes('-Z'))){
    const trial=tryJointCam({file,model:preview(file).model},item,camProfile({eccentric:small}),preview)
    assert.ok(!trial.blocked)
    file=roundtrip(trial.file)
  }
  assert.deepEqual(original,stackWithCams())
  assert.deepEqual(file.eccentric,large)
  const ctx=preview(file),plan=ctx.model.connectors
  assert.equal(plan.missing.length,4)
  assert.ok(plan.missing.every(o=>o.diagnosis.actual===50&&o.diagnosis.required===70))
  const blocked=jointChoices(file,ctx.model).find(o=>o.problem)
  const trial=tryJointCam({...ctx,file},blocked,camProfile({eccentric:small}),preview)
  assert.equal(trial.blocked.ref,blocked.ref)
  assert.match(trial.blocked.system,/Ø12/)
  assert.match(trial.html,/mancano 20 mm/)
  assert.equal(trial.model.connectors.groups.length,plan.groups.length)
  const groups=plan.groups.filter(g=>g.cam?.diameter===12)
  assert.equal(groups.length,4)
  for(const g of groups){
    assert.ok(g.members.every(id=>id.startsWith('M01-Z')))
    assert.deepEqual(g.holes.map(h=>[h.d,h.depth]),[[5,34],[12,9.5],[5,12.5]])
  }
  const total15=plan.groups.length-4
  const txt=fasteningText(plan)
  assert.ok(txt.includes('4 × eccentrici Ø12')&&txt.includes(total15+' × eccentrici Ø15'))
  const list=materials(file,ctx.model)
  const rows=JSON.stringify(connectorRows(plan))
  for(const [code,n] of [[small.housing,4],[small.bolt,4],[large.housing,total15],[large.bolt,total15]]){
    assert.equal(list.find(o=>o[3].includes(code))?.[1],String(n))
    assert.ok(rows.includes(code))
  }
  const changed=compareCams({...ctx,file},'262.26.033|262.27.920',blocked,preview)
  assert.deepEqual(changed.file.fastenerOverrides,file.fastenerOverrides)
  assert.equal(changed.model.connectors.groups.filter(g=>g.cam?.diameter===12).length,4)
  assert.deepEqual(file.eccentric,large)
  file.modules.reverse()
  const reordered=preview(file).model
  const local=jointChoices(file,reordered).filter(o=>o.custom)
  assert.equal(local.length,4)
  assert.ok(local.every(o=>o.edge.startsWith('M02-Z')&&o.kit.cam.diameter===12))
  const restored=chooseFastener(file,local[0],'auto')
  assert.equal(preview(restored).model.connectors.missing.length,5)
})
test('Eccentrici per giunto · posizioni, scelta su DOMINO e rimozione della coppia',()=>{
  const base=setFastening({...newProject(),base:50},'domino')
  const q=jointChoices(base,design(base)).find(o=>o.edge.startsWith('Z')&&o.face.startsWith('Z'))
  const file=readProject(chooseJointCam(base,q,small))
  assert.equal(file.eccentric,undefined)
  assert.equal(design(file).connectors.groups[0].cam.diameter,12)
  setFastening(file,'cam34')
  assert.deepEqual(file.eccentric,large)
  const model=design(file)
  const cabinet=jointChoices(file,model).find(o=>o.kit?.cam?.diameter===15)
  const multi=chooseFastener(file,cabinet,[{key:'cam34',at:115},{key:'cam34',at:195}])
  const item=jointChoices(multi,design(multi)).find(o=>o.ref===cabinet.ref)
  const changed=readProject(chooseJointCam(multi,item,small))
  const row=changed.fastenerOverrides[cabinet.ref]
  assert.deepEqual(row.map(o=>o.at),[115,195])
  assert.deepEqual(row[0].eccentric,small)
  const moved=chooseFastener(changed,item,[{key:'cam34',at:125}])
  assert.deepEqual(moved.fastenerOverrides[item.ref][0].eccentric,small)
  setCam(moved,'camBolt','262.27.920')
  assert.equal(camProfile(moved,item.ref).bolt,small.bolt)
  const reset=chooseFastener(moved,item,'auto')
  assert.equal(camProfile(reset,item.ref).bolt,'262.27.920')
  assert.equal(chooseFastener(moved,item,'m6').fastenerOverrides[item.ref],'m6')
})
test('Eccentrici per giunto · convalida il codice e la compatibilità anche nei vecchi progetti',()=>{
  const q=newProject()
  const open=row=>readProject({...q,fastenerOverrides:{'F1|B1':row}})
  const cam={key:'cam34',at:null}
  const bad={...small,bolt:large.bolt}
  assert.throws(()=>open([{...cam,eccentric:bad}]),/compatibili/)
  assert.throws(()=>open([{...cam,eccentric:null}]),/compatibili/)
  assert.throws(()=>open([{key:'kv',at:null,eccentric:small}]),/richiede/)
  assert.throws(()=>open([cam,{...cam,eccentric:small}]),/sola coppia/)
  assert.deepEqual(open([cam]).fastenerOverrides['F1|B1'],[cam])
  assert.equal(open('cam34').fastenerOverrides['F1|B1'],'cam34')
})
