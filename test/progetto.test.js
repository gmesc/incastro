import test from 'node:test'
import assert from 'node:assert/strict'
import {readProject,design,resizeShelves,resizeBays} from '../src/mobile.js'
import {newProject} from './storico.js'
import {resizeBand,resizeRows} from '../src/struttura.js'
import {wardrobe,convertLayout} from '../src/scelta-mobile.js'
import {activeBack,editBack,assignCells,changeGroup,checkBackDraft} from '../src/schiene-progetto.js'
import {drawingBook,pageSVG} from '../src/tavole.js'
import {correctionOptions} from '../src/scheda.js'

test('Progetto · la fila bassa richiede lo spessore e le altre due condividono un pannello leggero',()=>{
  const q=wardrobe(newProject(),1200)
  editBack(q,'mixed')
  assert.match(checkBackDraft(q),/spessore/)
  changeGroup(q,0,'t',19)
  assert.equal(checkBackDraft(q),'')
  const m=design(readProject(q))
  assert.equal(m.smart.panels.length,2)
  assert.equal(m.smart.panels[1].kind,'groove')
  assert.deepEqual(m.smart.panels[1].cells,['1.2','1.3','2.3'])
  assert.equal(m.smart.issues.length,0)
  assert.ok(m.clashes.length)
  const fix=correctionOptions(q,m).find(t=>t.key==='depth')
  assert.ok(fix)
  const corrected=design(readProject(fix.q))
  const pages=drawingBook(fix.q,corrected,'milled').filter(page=>page.routes)
  assert.equal(pages.length,4)
  const face=pages.find(page=>page.piece.id==='R1.1')
  assert.equal(face.routes[0].depth,fix.q.corrections.depths['S2-R1.1-sopra'])
  assert.match(pageSVG(face),/Schiena S2/)
  assert.ok(!pages.some(page=>/NaN|undefined/.test(pageSVG(page))))
  changeGroup(q,0,'layout','cells')
  assert.equal(design(q).smart.panels.length,4)
  changeGroup(q,0,'kind','groove')
  changeGroup(q,0,'kind','domino')
  assert.match(checkBackDraft(q),/spessore/)
})
test('Progetto · spostamento tra gruppi e rimozione degli appoggi conservano solo i vani esistenti',()=>{
  const q=wardrobe(newProject())
  editBack(q,'mixed')
  changeGroup(q,0,'t',19)
  assignCells(q,1,['2.1'])
  assert.deepEqual(q.smartBack.groups[0].cells,['1.1','3.1'])
  assert.ok(q.smartBack.groups[1].cells.includes('2.1'))
  resizeBand(q,0,1)
  assert.deepEqual(q.smartBack.groups[1].cells,['1.2','1.3','2.3'])
  resizeRows(q,0)
  assert.equal(q.smartBack.groups.length,1)
  assert.equal(readProject(q).back,19)
  const r=convertLayout(q,false)
  assert.equal(activeBack(r),'none')
  const u=newProject()
  editBack(u,'smart')
  changeGroup(u,0,'t',18)
  resizeBays(u,1)
  resizeShelves(u,u.bays[0],0)
  assert.deepEqual(readProject(u).smartBack.groups[0].cells,['1.1'])
  editBack(u,'dominoOuter')
  assert.match(checkBackDraft(u),/spessore/)
  assert.ok(!u.smartBack)
})

import {catalogueItems} from '../src/scelta-mobile.js'
import {decide,flowSteps,drawerBays,useSliding} from '../src/decisioni.js'
import {renderDecision} from '../src/passi-mobile.js'
import {assemble,readKitchen} from '../src/cucina.js'
test('Ogni modello ha decisioni in linea, un riepilogo finale e un impianto immutabile alla riapertura',()=>{
  for(const item of catalogueItems()){
    const raw=item.create(newProject())
    const file=raw.modules?readKitchen(raw):readProject(raw)
    const ctx=file.modules?assemble(file):{units:[{q:file,model:design(file)}]}
    for(const [index,{q,model:m}] of ctx.units.entries()){
      const steps=flowSteps(file,index,true,m)
      assert.equal(steps.at(-1),'summary')
      assert.ok(!flowSteps(file,index,false,m).includes('concept'))
      for(const step of steps.slice(0,-1)){
        const html=renderDecision({file,q,m,index,step,ctx,bay:step==='drawers'?drawerBays(q)[0]:0,row:0,groupIndex:0,options:[],articles:()=>[]})
        assert.ok(html.length,item.name+' · '+step)
        assert.doesNotMatch(html,/data-act=|href=|<dialog|NaN|undefined/,item.name+' · '+step)
      }
    }
  }
})
test('Il passaggio alle ante scorrevoli conserva in bozza le scelte del vano',()=>{
  const q=catalogueItems().find(o=>o.id==='front').create(newProject()),stash={}
  const before=structuredClone(q.bays)
  useSliding(q,true,stash)
  decide(q,'sliding.system','wood')
  assert.ok(design(readProject(q)).parts.some(o=>o.routes))
  useSliding(q,false,stash)
  assert.deepEqual(q.bays,before)
  assert.ok(!q.sliding)
})
