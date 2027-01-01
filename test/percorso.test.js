import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {design,readProject,tableProject,volumeProject,widthsOf,levelsOf} from '../src/mobile.js'
import {newProject} from './storico.js'
import {configure,generateModule,newKitchen,isWall,readKitchen,assemble} from '../src/cucina.js'
import {defaultIsland,resizeLinked} from '../src/composizione.js'
import {previewContext} from '../src/strumenti.js'
import {flowSteps} from '../src/decisioni.js'
import {frontSummary,designReview} from '../src/percorso-progetto.js'
import {usableMeasures} from '../src/ingombri.js'
import {sideboardExample,backComparison,frontExample} from '../src/esempi-schiena.js'
import {glueMotion} from '../src/tolleranze.js'

test('Regolazioni successive · conserva larghezze, quote e carichi espliciti e divide il solo residuo',()=>{
  const e=generateModule('custom',newProject())
  e.q.w=1300
  e.q.bays=[{n:2,doors:0,levels:[220,470],loads:[8,18]},{n:1,doors:0,levels:[]}]
  e.q.widths=[480]
  const original=structuredClone(e)
  const larger=configure(e,{bays:4,n:3})
  assert.deepEqual(widthsOf(larger.q),[480,240,240,240])
  assert.deepEqual(larger.q.bays[0].levels,[220,470,665])
  assert.deepEqual(larger.q.bays[0].loads,[8,18])
  assert.deepEqual(larger.q.bays[1].levels,[])
  assert.deepEqual(levelsOf(larger.q,larger.q.bays[1]),[200,420,640])
  const smaller=configure(larger,{bays:2,n:1})
  assert.deepEqual(widthsOf(smaller.q),[480,760])
  assert.deepEqual(smaller.q.bays[0].levels,[220])
  assert.deepEqual(smaller.q.bays[0].loads,[8])
  assert.deepEqual(e,original)
  assert.throws(()=>configure(e,{w:780,bays:4}),/100|Larghezza/)
  assert.throws(()=>configure(e,{h:500,n:3}),/luce|Quota/)
  assert.deepEqual(e,original)
})

test('PT1 a quota finita · spessore e zoccolo aggiornano esclusivamente le basi sotto il piano',()=>{
  const k=newKitchen()
  const a=configure(generateModule('base'),{base:100})
  a.q.bays[0].levels=[290]
  k.modules=[a,configure(generateModule('base'),{base:80}),generateModule('wall'),generateModule('tall')]
  const original=structuredClone(k)
  const s={...defaultIsland(),finishedHeight:900,back:10}
  const lock=t=>readKitchen(resizeLinked(k,s,t,'rovere',isWall))
  const first=lock(40),second=lock(60)
  const boxes=file=>file.modules.map(u=>u.q.h-u.q.base)
  assert.deepEqual(boxes(first),[760,780,720,2040])
  assert.deepEqual(boxes(second),[740,760,720,2040])
  assert.equal(assemble(second).worktops[0].xyz[1],840)
  assert.deepEqual(second.modules[0].q.bays[0].levels,[290])
  assert.deepEqual(readKitchen(JSON.parse(JSON.stringify(second))),second)
  assert.deepEqual(k,original)
  const free=structuredClone(first)
  delete free.island.finishedHeight
  free.tops[0].t=60
  assert.equal(assemble(readKitchen(free)).worktops[0].xyz[1],860)
  const incompatible=structuredClone(first)
  incompatible.island.finishedHeight=405
  assert.throws(()=>readKitchen(incompatible),/PT1|luce/)
  assert.deepEqual(boxes(first),[760,780,720,2040])
})

test('Percorso · fasi contestuali e dati esposti alle stesse misure del modello',()=>{
  const p=newProject(1),k=newKitchen()
  for(const q of [p,tableProject(p),volumeProject(p),generateModule('dishwasher').q,k]){
    const ctx=previewContext(q),u=ctx.units[0],steps=flowSteps(ctx.file,0,false,u.model)
    assert.equal(steps.at(-1),'summary')
    assert.ok(steps.includes('sizes')&&steps.includes('joints'))
    if(q.family||q.builtin)assert.ok(!steps.includes('bays')&&!steps.includes('hardware'))
    if(q===k)assert.ok(steps.includes('tops')&&steps.includes('smart'))
    assert.doesNotMatch(JSON.stringify([steps,designReview(ctx),usableMeasures(u.q,u.model)]),/undefined|NaN|Infinity/)
  }
  const back=readProject({...p,backMode:'dominoInner',back:18,backInset:10})
  assert.deepEqual(usableMeasures(back,design(back)).find(([k])=>k==='Profondità interna'),['Profondità interna','392 mm'])
  const thin={...back,back:6,backMode:'dominoOuter',backEnd:'proud'}
  assert.ok(designReview(previewContext(thin)).some(o=>o.label==='Fissaggio schiena'))
})

test('Esempi apribili · la madia e i quattro nodi corrispondono ai file e alle quote utili',()=>{
  const file=name=>JSON.parse(readFileSync(new URL('../Esempi/'+name+'.incastro.json',import.meta.url),'utf8'))
  const side=sideboardExample(),compare=backComparison()
  assert.deepEqual(readProject(file('Madia con S1 interna')),side)
  assert.deepEqual(readKitchen(file('Quattro schiene DOMINO.cucina')),compare)
  const a=previewContext(side),b=previewContext(compare)
  assert.deepEqual(designReview(a),[])
  assert.deepEqual(a.model.openings.map(o=>o.width),[510,480,614])
  assert.deepEqual(a.model.drawers.map(d=>d.boxD),[450,450,450])
  assert.equal(a.model.innerD,498)
  assert.deepEqual(b.units.map(u=>u.q.d),[580,580,580,580])
  for(const ctx of [a,b])assert.deepEqual(glueMotion(ctx).map(o=>o.state),['good','good'])
  assert.deepEqual(b.units.map(u=>u.model.innerD),[554,554,542,527])
  assert.deepEqual(b.units.map(u=>u.model.byPart.S1.length),[14,14,14,14])
  const warnings=designReview(b)
  assert.deepEqual(warnings.map(w=>w.label),['Fissaggio schiena'])
  assert.match(warnings[0].messages[0],/M01 .*Rifilo.*4 mm/)
  assert.match(warnings[0].messages[1],/M02 .*Sporgenza.*584 mm/)
})

test('Esempio · stessa ripartizione con anta unica, frontale alto parziale e ante separate',()=>{
  const q=frontExample(),ctx=previewContext(q)
  const saved=JSON.parse(readFileSync(new URL('../Esempi/Madia con frontale alto.incastro.json',import.meta.url),'utf8'))
  assert.deepEqual(readProject(saved),q)
  assert.deepEqual(glueMotion(ctx).map(o=>o.state),['good','good'])
  assert.deepEqual(designReview(ctx),[])
  assert.deepEqual(ctx.model.drawers.map(d=>d.faceH),[716.5,0,0,237.5])
  assert.deepEqual(ctx.model.parts.filter(o=>o.role==='door').map(o=>o.bay),[0,2,2,2])
  const descriptions=q.bays.map(frontSummary)
  assert.match(descriptions[0],/Anta unica/)
  assert.match(descriptions[1],/4 cassetti · 2 interni/)
  assert.match(descriptions[2],/3 ante separate/)
})
