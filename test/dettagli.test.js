import test from 'node:test'
import assert from 'node:assert/strict'
import init from 'manifold-3d'
import {setSolidKernel} from '../src/engine/detail-solids.js'
import {design,readProject,hardwareExample} from '../src/mobile.js'
import {newProject} from './storico.js'
import {catalogueDetails,initialDetail,targets} from '../src/dettagli.js'
import {exportOBJ} from '../src/scambio.js'
import {machinedGeometry} from '../src/incastri.js'
import {allPockets} from '../src/ferramenta.js'
const api=await init()
setSolidKernel(api)
function check(p,id,target,params={}){
  p.details=[{...initialDetail(id,target),...params}]
  const m=design(readProject(JSON.parse(JSON.stringify(p))))
  assert.equal(m.detailIssue,undefined,id+' · '+m.detailIssue)
  const parts=m.parts.filter(o=>o.operations||o.recess)
  assert.ok(parts.length,id)
  for(const o of parts){
    const g=machinedGeometry(o,o.channel||m.groove,allPockets(m,o.id))
    const mesh=new api.Mesh({numProp:3,vertProperties:g.attributes.position.array,triVerts:Uint32Array.from(g.index.array)})
    const solid=new api.Manifold(mesh.merge())
    assert.ok(solid.volume()>0,id)
    solid.delete();g.dispose()
  }
  assert.ok(exportOBJ(m,'assembly',p).includes('o '+parts[0].id))
  return m
}
for(const {id,group,target} of Object.values(catalogueDetails).filter(q=>!q.group)){
  test('Maniglia · '+id,()=>check(hardwareExample(),id,target==='pair'?'A2.1|A2.2':'A2.1'))
}
test('Presa condivisa con fuga reale e tagli speculari',()=>{
  const p=hardwareExample(),key='A2.1|A2.2'
  let m=check(p,'circle',key,{shift:10,diam:80})
  assert.match(m.parts.find(o=>o.id==='A2.1').operations[0].note,/incavo 29/)
  m=check(p,'corner',key,{angle:'both'})
  assert.equal(m.parts.filter(o=>o.operations).length,2)
  p.details=[{...initialDetail('circle',key),shift:100}]
  assert.ok(design(p).detailIssue)
})
for(const {id,group,target} of Object.values(catalogueDetails).filter(q=>q.group===1)){
  test('Giunto · '+id,()=>{
    const p=newProject()
    const pair=target==='outer'?'C1|F1':target==='divider'?'D1|C1':target==='bay'?'V1.1':'R1.1|F1'
    const m=check(p,id,pair)
    assert.equal(m.parts.filter(o=>o.operations).length,2)
    assert.ok(!m.joints.some(q=>q.edge+'|'+q.face===pair))
  })
}
for(const {id,group,target} of Object.values(catalogueDetails).filter(q=>q.group===2)){
  test('Accessorio · '+id,()=>{
    const p=target==='drawer'?hardwareExample():newProject()
    if(target==='door')p.bays[0].doors=1
    const key={door:'A1.1',base:'B1',bay:'V1.1',drawer:'CF1.2',panel:'S1',horizontal:'R1.1'}[target]
    if(id==='casters')p.base=85
    check(p,id,key)
  })
}

import {tableProject,volumeProject} from '../src/mobile.js'
import {detailExamples} from '../src/esempi-dettagli.mjs'
import {panelPages,pageSVG} from '../src/tavole.js'
import {profileRows} from '../src/tavola-dettagli.js'
import {motions} from '../src/ferramenta3d.js'
import {previewContext} from '../src/strumenti.js'
import {laboratorio} from '../src/laboratorio.js'
import {montaggio} from '../src/montaggio.js'
import {buildOperations} from '../src/processo.js'
for(const example of detailExamples())test(example.name+' · tavole, distinta, sequenza, laboratorio e montaggio',()=>{
  const p=readProject(JSON.parse(JSON.stringify(example))),ctx=previewContext(p),m=ctx.model
  assert.deepEqual(m.issues,[])
  assert.deepEqual(m.hardwareIssues,[])
  assert.equal(ctx.layout.unplaced.length,0)
  assert.ok(exportOBJ(m,'assembly',p).includes('_DT'))
  const jobs=m.parts.flatMap(o=>o.operations||[])
  const pages=m.parts.flatMap(o=>panelPages(p,m,o)).filter(a=>a.detail)
  assert.ok(pages.length>=jobs.length)
  for(const page of pages){
    const svg=pageSVG(page)
    assert.doesNotMatch(svg,/undefined|NaN|Infinity/)
    assert.match(svg,/class="tp-paper"/)
    assert.ok(svg.includes('Tavola '+page.number+'/'+page.total))
  }
  const profiles=profileRows(m),ops=buildOperations(ctx).ops,steps=montaggio(p,m)
  assert.ok(profiles.length>100&&profiles.every(a=>a.length===profiles[0].length))
  const html=laboratorio(p,m,ctx.layout,{css:'',script:'',license:''},'')
  const ids=Array.from(html.matchAll(/<article id="([^"]+)"/g),a=>a[1])
  assert.equal(ids.length,new Set(ids).size)
  assert.ok(ids.some(id=>id.startsWith('detail-')))
  for(const op of jobs){
    assert.ok(ops.some(a=>a.setup===op.title),op.title)
    assert.ok(html.includes(op.title))
    assert.ok(steps.some(a=>a.title.includes(op.title)))
  }
})
test('Il piano indipendente si apre da solo e quello solidale segue il cassetto',()=>{
  const p=hardwareExample()
  p.details=[initialDetail('independent','CF1.2'),initialDetail('onDrawer','CF1.1')]
  const m=design(p)
  assert.equal(m.detailIssue,undefined)
  const tray=m.parts.find(o=>o.coverOf),lid=m.parts.find(o=>o.moveWith)
  const single=motions(m,.5,tray.id)
  assert.equal(single.get(tray.id).elements[14],tray.travel/2)
  assert.equal(single.get(tray.coverOf).elements[14],0)
  const drawer=motions(m,1,lid.moveWith)
  assert.equal(drawer.get(tray.id).elements[14],0)
  assert.equal(drawer.get(lid.id),drawer.get(lid.moveWith))
  assert.ok(drawer.get(lid.id).elements[14]>0)
})
test('Ruote · fondo sollevato, sedici prefori e nessun pezzo dello zoccolo',()=>{
  const m=design(detailExamples()[1])
  const o=m.parts.find(o=>o.id==='B1')
  assert.equal(o.xyz[1],85)
  assert.equal(m.parts.filter(o=>o.role==='base').length,0)
  assert.equal(o.operations.flatMap(op=>op.solids.filter(v=>v.kind==='remove')).length,16)
})
test('Due prese sullo stesso frontale o forature sovrapposte sospendono la produzione',()=>{
  const p=hardwareExample()
  p.details=[initialDetail('lip','A2.1'),initialDetail('circle','A2.1|A2.2')]
  const m=design(p)
  assert.match(m.detailIssue,/già una presa/)
  assert.throws(()=>exportOBJ(m,'assembly',p),/sospesi/)
  assert.throws(()=>profileRows(m),/sospesi/)
  p.details=[initialDetail('vent','A2.1'),initialDetail('hole','A2.1')]
  assert.match(design(p).detailIssue,/sovrapposti/)
})
test('Passacavi su piano da tavolo e asole di ventilazione su contenitore',()=>{
  check(tableProject(newProject()),'cable','P1')
  check(volumeProject(newProject()),'vent','F1')
})


import {motionOptions,compileMotion} from '../src/collisioni.js'
import {handleParts} from '../src/maniglie.js'

test('Ingombri · piani, gruppo estraibile e maniglie partecipano al collaudo',()=>{
  const p=newProject()
  p.details=[initialDetail('pantry','V1.1'),initialDetail('hidden','V3.1')]
  const m=design(p)
  assert.equal(m.detailIssue,undefined)
  const options=motionOptions(m)
  assert.equal(options.length,2)
  const {active}=compileMotion(m,null,options[0].id)
  assert.equal(active.length,m.parts.filter(o=>o.moveWith===options[0].id).length+1)
  const q=hardwareExample()
  q.details=[initialDetail('bridge','A2.1')]
  const box=design(q)
  const handle=handleParts(box.parts.find(o=>o.id==='A2.1'))
  assert.equal(handle.length,3)
  assert.equal(compileMotion(box,null,'A2.1').active.filter(o=>o.o.role==='handle').length,3)
})
test('Il piano di taglio tiene conto di entrambe le maggiorazioni di costa',()=>{
  const p=newProject()
  const original=design(p).parts.find(o=>o.id==='R1.1')
  p.details=[initialDetail('groove','R1.1|F1'),{...initialDetail('groove','R1.1|D1'),depth:5}]
  const m=design(p),o=m.parts.find(o=>o.id==='R1.1')
  assert.equal(m.detailIssue,undefined)
  assert.equal(o.a,original.a+12)
  assert.deepEqual(o.detailExtension,[7,5])
  assert.deepEqual(o.xyz,original.xyz)
  assert.deepEqual(profileRows(m).find(r=>r[0]===o.id).slice(13,15),[7,5])
})
