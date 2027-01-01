import {test} from 'node:test'
import assert from 'node:assert/strict'
import {design,tableProject,volumeProject,stockOf} from '../src/mobile.js'
import {newProject} from './storico.js'
import {variants,observations} from '../src/verifiche.js'
import {plan} from '../src/tagli.js'
import {compare} from '../src/assistente.js'
import {comparisonRows} from '../src/confronto.js'
import {comparisonBook} from '../src/rapporti.js'

for(const p of [tableProject(newProject()),volumeProject(newProject(),6,'top',true)]){
  test(p.family+' · verifiche solo sulle lavorazioni presenti e confronto senza vani fittizi',()=>{
    p.estimate.saws=p.estimate.thickness=p.estimate.split=p.estimate.backs=p.estimate.fits=true
    p.mitres=p.table?['P:sx']:['F1:V1']
    const m=design(p),layout=plan(m.parts,stockOf(p))
    assert.deepEqual(variants(p),[])
    const notes=observations(p,m,layout,[])
    assert.ok(notes.length)
    assert.doesNotMatch(JSON.stringify(notes),/Corpo aperto|schiena|divisori|ripian[io]/i)
    const result=compare(p)
    assert.equal(result.rows.length,6)
    assert.ok(result.rows.every(o=>!o.split&&!o.q.back&&o.q.family===p.family))
    assert.equal(result.current.tools.find(t=>t.name.includes('45°')).count,p.table?1:2)
    const csv=comparisonRows(result)
    assert.ok(csv.every(r=>r.length===csv[0].length))
    for(const doc of [JSON.stringify(csv),comparisonBook(p,result),comparisonBook(p,result,result.current)]){
      assert.doesNotMatch(doc,/NaN|undefined|ripian[io]|schiena|divisori/i)
      assert.match(doc,/45°/)
    }
  })
}

import {previewContext} from '../src/strumenti.js'
import {glueFrames,glueReview,tolerances} from '../src/tolleranze.js'
import {Group,Vector3} from 'three'
import {assemblyGuide,stepState} from '../src/percorso.js'
import {trialTenons,previewStep,stepBounds} from '../src/verifica3d.js'

test('Tavolo · diagonali in pianta, controllo corsa stagionale e prova a secco',()=>{
  const p=tableProject(newProject(),'scatola')
  p.table.top='solid';p.table.movement=9
  for(const [travel,status] of [[0,'check'],[6,'stop'],[10,'good']]){
    p.table.travel=travel
    const ctx=previewContext(p)
    const [base,top]=glueFrames(ctx)
    assert.equal(base.width,p.w-2*p.table.inset)
    assert.equal(base.height,p.d-2*p.table.inset)
    assert.equal(top.width,p.w)
    assert.equal(top.height,p.d)
    assert.equal(top.clamp,p.d)
    assert.equal(tolerances(ctx).find(r=>r.label.includes('fissaggi')).state,status)
    assert.ok(glueReview(ctx).actions.some(a=>a.includes('trasversali')))
  }
  const v=volumeProject(newProject(),6,'top',true)
  assert.equal(glueFrames(previewContext(v))[0].height,v.d)
})
test('Montaggio guidato · il riquadro segue i pannelli presenti e include la corsa completa',()=>{
  for(const p of [newProject(),tableProject(newProject(),'scatola'),volumeProject(newProject(),6)]){
    const ctx=previewContext(p),guide=assemblyGuide(ctx),m=ctx.model
    for(const [i,s] of guide.entries()){
      const state=stepState(guide,i),box=stepBounds(m,state)
      if(!s.ids.length){assert.equal(box,null);continue}
      const travel=new Vector3(...s.dir).multiplyScalar(Math.min(270,Math.max(110,m.D*.35)))
      for(const o of m.parts){
        const active=s.ids.includes(o.id)
        if(!active&&!state.prior.has(o.id))continue
        const lo=new Vector3(...o.xyz),hi=lo.clone().add(new Vector3(...o.size))
        assert.ok(box.containsPoint(lo)&&box.containsPoint(hi))
        if(active)assert.ok(box.containsPoint(lo.add(travel))&&box.containsPoint(hi.add(travel)))
      }
      if(i===0&&p.table)assert.ok(box.max.x<p.w/2)
    }
  }
})
test('Montaggio guidato · i DOMINO interni seguono la gamba, senza deriva tra fotogrammi',()=>{
  const ctx=previewContext(tableProject(newProject(),'scatola')),m=ctx.model
  const group=new Group(),guide=assemblyGuide(ctx),state=stepState(guide,0)
  trialTenons(group,m)
  const peg=group.children.find(o=>state.step.joints.includes(o.userData.stageJoint))
  const goal=peg.position.clone()
  for(const fraction of [0,.2,.6,1,.12,1]){
    previewStep(group,m,state,fraction,false)
    assert.ok(peg.visible)
    assert.ok(Math.abs(peg.position.distanceTo(goal)-Math.min(270,Math.max(110,m.D*.35))*(1-fraction))<1e-6)
  }
})
