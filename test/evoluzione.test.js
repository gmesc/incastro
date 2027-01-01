import {test} from 'node:test'
import assert from 'node:assert/strict'
import {design,insetExample} from '../src/mobile.js'
import {newProject} from './storico.js'
import {previewContext} from '../src/strumenti.js'
import {assemblyGuide} from '../src/percorso.js'
import {montaggio} from '../src/montaggio.js'
import {production} from '../src/processo.js'
import {processDefaults} from '../src/opzioni.js'

const baseJoints=m=>m.joints.filter(j=>[j.edge,j.face].some(id=>id.startsWith('Z')))
for(const p of [newProject(),{...insetExample(),floorSides:true}]){
  test('Zoccolo · collegamenti di ogni elemento · fianchi a terra '+!!p.floorSides,()=>{
    const m=design(p),base=baseJoints(m)
    for(const part of m.parts.filter(v=>v.role==='base')){
      assert.ok(base.some(j=>j.edge===part.id||j.face===part.id),'DOMINO assenti su '+part.id)
      assert.ok(m.mortises.some(h=>h.part===part.id))
    }
  })
  test('Zoccolo · istruzioni e montaggio guidato indicano i DOMINO',()=>{
    const ctx=previewContext(p),m=ctx.model
    const guide=assemblyGuide(ctx).filter(step=>step.joints.some(i=>baseJoints(m).includes(m.joints[i])))
    assert.ok(guide.length,'Nessuna istruzione per i DOMINO dello zoccolo')
    assert.ok(guide.every(step=>/DOMINO/.test(step.note+step.text)))
    assert.ok(montaggio(p,m).some(step=>step.parts.some(id=>id.startsWith('Z'))&&step.links.length&&/DOMINO/.test(step.text)))
  })
}
test('KS 120 · se mancano i parametri l’assenza di proposte è motivata',()=>{
  const ctx=previewContext(newProject()),settings={...processDefaults(),mitre:true}
  const result=production(ctx,settings)
  assert.equal(result.best.ops.filter(o=>o.tool==='mitre').length,0)
  assert.match(result.mitreReport?.message||'',/larghezza|capacità/i)
})

import {readProject} from '../src/mobile.js'
import {mitreOptions} from '../src/coste.js'
import {drawingBook} from '../src/tavole.js'
test('Zoccolo indipendente · smussi scelti e attacco facoltativo al fondo senza perdere gli altri DOMINO',()=>{
  const p=newProject()
  assert.equal(mitreOptions(p).filter(o=>o.a?.role==='base').length,4)
  p.mitres=['Z1:Z3','Z2:Z4'];p.baseToBottom=true
  const q=readProject(p)
  assert.equal(q.baseToBottom,true)
  const ctx=previewContext(q),m=ctx.model
  assert.deepEqual(m.issues,[])
  assert.deepEqual(baseJoints(m).filter(j=>j.face==='B1').map(j=>j.edge),['Z1','Z2'])
  assert.ok(!baseJoints(m).some(j=>j.edge==='Z3'&&j.face==='Z1'))
  assert.ok(m.joints.some(j=>j.edge==='Z4'&&j.face==='Z1'))
  assert.ok(drawingBook(q,m,'B1').some(page=>page.groups.some(g=>g.other==='Z1'&&g.side==='sotto')))
  const shown=assemblyGuide(ctx).flatMap(s=>s.joints)
  assert.ok(m.joints.every((_,i)=>shown.filter(k=>k===i).length===1))
  q.baseDomino=false
  assert.equal(baseJoints(design(q)).length,0)
})
test('Zoccolo basso e schiena in cava · nessuna intersezione silenziosa con le mortase di fondo',()=>{
  const p=newProject()
  p.baseToBottom=true;p.backMode='groove';p.groove.offset=26
  const m=design(p)
  assert.match(m.issues.join(' '),/scanalatura/)
  assert.equal(m.tenons.length,0)
})
