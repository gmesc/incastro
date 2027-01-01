import test from 'node:test'
import assert from 'node:assert/strict'
import {design,insetExample,stockOf} from '../src/mobile.js'
import {newProject} from './storico.js'
import {montaggio} from '../src/montaggio.js'
import {makePattern} from '../src/modelli-modulari.js'
import {laboratorio} from '../src/laboratorio.js'
import {setHanging} from '../src/sospensioni.js'
import {supportDefaults} from '../src/rinforzi.js'
import {plan} from '../src/tagli.js'

function fascicolo(p,m=design(p)){
  const layout=plan(m.parts,stockOf(p))
  const html=laboratorio(p,m,layout,{css:'',script:'',license:''},'')
  const ids=new Set([...html.matchAll(/ id="([^"]+)"/g)].map(a=>a[1]))
  for(const [,id] of html.matchAll(/data-(?:card|go)="([^"]+)"/g))assert.ok(ids.has(id),id)
  assert.doesNotMatch(html,/NaN|undefined/)
  return html
}

test('Laboratorio · lo zoccolo segue i fianchi a terra e i supporti effettivi',()=>{
  const p=insetExample()
  p.floorSides=true
  p.supports={...supportDefaults(),mode:'dividers'}
  const m=design(p),steps=montaggio(p,m)
  assert.match(steps.find(s=>s.title==='Orienta il corpo').text,/B1 entra tra i fianchi/)
  const base=steps.find(s=>s.parts.includes('Z1'))
  assert.deepEqual(base.parts,['Z1','Z2','Z5','F1','F2'])
  assert.match(base.text,/Z5 a 558,5 mm/)
  assert.doesNotMatch(base.text,/Z3|Z4/)
  assert.match(fascicolo(p,m),/Zoccolo in pianta/)
})

test('Laboratorio · guide a scomparsa, sei pannelli per cassetto e passaggi di controllo',()=>{
  const p=insetExample(),m=design(p),html=fascicolo(p,m)
  const steps=montaggio(p,m).filter(s=>s.title.startsWith('Cassetto '))
  assert.equal(steps.length,m.drawers.length)
  assert.equal(steps.length,3)
  for(const [i,step] of steps.entries()){
    const parts=m.parts.filter(o=>o.drawer===m.drawers[i].code)
    assert.deepEqual(step.parts,parts.map(o=>o.id))
    assert.equal(step.parts.length,6)
    assert.match(step.text,/guide a scomparsa/)
  }
  assert.match(html,/id="hardware-CR/)
  assert.doesNotMatch(html,/data-go="mount"/)
})

test('Laboratorio · i pensili hanno la tavola di posa collegata ai pannelli e al montaggio',()=>{
  for(const mode of ['cleat','rail']){
    const p=newProject(2)
    setHanging(p,'mode',mode)
    const html=fascicolo(p)
    assert.equal([...html.matchAll(/<article id="mount"/g)].length,1)
    assert.match(html,/data-go="mount">Tavola di posa/)
    assert.match(html,mode==='cleat'?/Sospensione · French cleat/:/Sospensione · Binario metallico/)
  }
})

test('Laboratorio · una lavorazione sospesa blocca il fascicolo',()=>{
  const p=insetExample(),m=design(p)
  assert.throws(()=>fascicolo(p,{...m,hardwareIssues:['Forature sospese']}),/Fascicolo incompleto/)
})

test('Laboratorio · profili di presa, coppie fronte e controfrontale e controlli su provino',()=>{
  const griglia=makePattern('griglia').modules[0].q
  const html=fascicolo(griglia)
  assert.match(html,/data-go="grip-CI1.1">In coppia con CI1.1/)
  assert.match(html,/data-go="grip-CF1.1">In coppia con CF1.1/)
  assert.equal(html.match(/<article id="grip-/g).length,6)
  const q=makePattern('linea').modules[0].q
  assert.match(fascicolo(q),/Sottosquadro R6/)
  q.frontT=16
  assert.throws(()=>fascicolo(q),/Fascicolo incompleto/)
})
