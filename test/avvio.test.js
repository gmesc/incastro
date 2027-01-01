import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {design,readProject} from '../src/mobile.js'
import {newProject} from './storico.js'
import {previewContext} from '../src/strumenti.js'
import {aboveShelf} from '../src/struttura.js'
import {assemble,readKitchen} from '../src/cucina.js'
import {patterns} from '../src/modelli-modulari.js'
import {catalogueItems,variant,extendSides,canVary,canExtend,convertLayout,mixedWardrobe,openBookcase,largeWardrobe} from '../src/scelta-mobile.js'

const items=catalogueItems(),current=newProject()
// Il file documenta l'esempio con il suo materiale storico. Dal catalogo lo
// stesso esempio si apre nel predefinito: lo verifica predefinito.test.js.
for(const [id,count,documented] of [['wardrobe-mixed',2,mixedWardrobe],['bookcase',5,openBookcase],['wardrobe-large',3,largeWardrobe]]){
  const item=items.find(o=>o.id===id)
  test(item.name+' · esempio riapribile, pannelli sostenuti e taglio sui fogli scelti',()=>{
    const saved=JSON.parse(readFileSync(new URL('../Esempi/'+item.name+'.incastro.json',import.meta.url),'utf8'))
    const c=previewContext(saved)
    assert.deepEqual(saved,JSON.parse(JSON.stringify(documented())))
    assert.equal(c.model.smart.panels.length,count)
    assert.deepEqual(c.model.issues,[])
    assert.deepEqual(c.layout.unplaced,[])
  })
}
test('Scegli mobile propone quattro famiglie e ogni composizione modulare una sola volta',()=>{
  assert.equal(new Set(items.map(o=>o.family)).size,4)
  assert.equal(new Set(items.map(o=>o.id)).size,items.length)
  for(const p of patterns)assert.equal(items.filter(o=>o.id==='mod-'+p.id).length,1)
  const before=structuredClone(current)
  for(const item of items){
    const file=item.create(current)
    assert.ok(file.name)
    const m=file.modules?assemble(readKitchen(file)).model:design(readProject(file))
    assert.ok(m.parts.length,item.name)
  }
  assert.deepEqual(current,before)
})
test('Una variante resta una bozza e il modello che si adatta è quello visto',()=>{
  const file=items.find(i=>i.id==='case-0').create(current),copy=structuredClone(file)
  const a=variant(file,1),b=variant(file,2)
  assert.notDeepEqual(a.bays,b.bays)
  for(const q of [a,b]){
    const m=design(q)
    assert.ok(m.parts.some(o=>o.role==='door'))
    assert.ok(m.drawers.length)
    assert.deepEqual(m.hardwareIssues,[])
  }
  const q=extendSides(a,true)
  assert.ok(q.floorSides)
  assert.equal(design(q).parts.find(o=>o.id==='F1').xyz[1],0)
  assert.deepEqual(file,copy)
  assert.equal(canVary(items.find(i=>i.family==='table').create(current)),false)
  assert.equal(canExtend(items.find(i=>i.family==='volume').create(current)),false)
})
test('Armadio centrale passante modificabile, cambio di concetto solo sulla nuova bozza',()=>{
  const q=items.find(i=>i.id==='wardrobe').create(current)
  assert.deepEqual(q.rows.bands.map(b=>b.count),[3,1,2])
  assert.deepEqual(aboveShelf(q,'R1.1'),{bay:3,space:0})
  assert.deepEqual(aboveShelf(q,'R1.2'),{bay:4,space:0})
  assert.deepEqual(aboveShelf(current,'R2.1'),{bay:1,space:1})
  const m=design(q)
  assert.ok(m.openings[3].height>1200)
  assert.equal(m.openings[3].width,q.w-2*q.t)
  assert.ok(!m.issues.length)
  const r=convertLayout(q,false)
  assert.ok(!r.rows)
  assert.ok(q.rows)
  assert.ok(design(r).parts.length)
})
