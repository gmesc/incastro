import test from 'node:test'
import assert from 'node:assert/strict'
import {design,dominoExample,round} from '../src/mobile.js'
import {newProject} from './storico.js'
import {arrange,assemble,batchDrawings,configure,followStack,generateModule,kitchenRows,newKitchen,readKitchen,recipes,shellOf} from '../src/cucina.js'
import {exportOBJ} from '../src/scambio.js'
import {pageSVG} from '../src/tavole.js'
import {kitchenBook} from '../src/rapporti.js'

const kitchen=(...types)=>({...newKitchen(),modules:types.map(t=>generateModule(t))})
test('Tutte le larghezze nominali e ogni famiglia sono lavorabili con i parametri predefiniti',()=>{
  for(const [k,r] of Object.entries(recipes)){
    const entry=generateModule(k)
    assert.deepEqual(shellOf(entry.q),{w:r.w,h:r.h,d:r.d})
    for(const w of r.widths.length?r.widths:[573.4]){
      const u=configure(entry,{w})
      const result=assemble({...newKitchen(),modules:[u]})
      assert.equal(result.view.w,w)
      assert.deepEqual(result.issues,[])
      assert.deepEqual(result.layout.unplaced,[])
      assert.ok(result.model.tenons.length)
      assert.equal(result.model.parts.filter(o=>o.groove).length,4)
    }
  }
})
test('Le quote della cassa escludono frontali e zoccolo. Le esterne li includono',()=>{
  const q=generateModule('base80')
  assert.deepEqual([q.q.h,q.q.d],[880,618])
  const a=configure(q,{t:20,base:105.5,d:542.1,h:792.3})
  assert.deepEqual([a.q.h,a.q.d],[897.8,562.1])
  const b=configure(a,{doors:0,base:30,t:16},'outer')
  assert.deepEqual(shellOf(b.q),{w:600,h:867.8,d:562.1})
  assert.deepEqual(shellOf(configure(b,{doors:2}).q),shellOf(b.q))
  assert.equal(configure(b,{doors:2}).q.d,578.1)
})
test('Cava e schiena applicata aggiornano dimensioni di spalle, ripiani e pannello posteriore',()=>{
  const u=generateModule('base'),m=design(u.q)
  assert.equal(m.D,560)
  assert.equal(m.innerD,540.7)
  assert.equal(m.groove.backH,699)
  const v=configure(u,{backMode:'applied'}),n=design(v.q)
  assert.equal(n.D,554)
  assert.equal(n.groove,null)
  assert.equal(v.q.d,u.q.d)
  const q=configure(v,{backMode:'none'})
  assert.ok(!design(q.q).parts.some(o=>o.role==='back'))
})
test('I profili delle macchine, i carichi e il materiale di partenza si conservano',()=>{
  const p=dominoExample()
  p.mat='betulla';p.domino.bit6=false;p.stock.tsc=2.15;p.load.kg=32
  const {q}=generateModule('wall',p)
  assert.equal(q.load.kg,32);assert.equal(q.stock.tsc,2.15)
  assert.equal(q.mat,'betulla');assert.equal(q.domino.bit6,false)
  assert.notEqual(q.stock,p.stock)
  assert.equal(q.base,0)
})
test('Posa per file parallele, spazi vuoti, ingombri e interferenze anche parziali',()=>{
  const k=kitchen('tall','base','wall')
  let r=arrange(k)
  assert.equal(r.conflicts.length,1)
  k.modules[2].space=600
  r=arrange(k)
  assert.equal(r.conflicts.length,0)
  assert.deepEqual(r.units.map(({x,y})=>[x,y]),[[0,0],[600,0],[600,1440]])
  assert.deepEqual([r.w,r.h,r.d],[1200,2160,578])
  k.modules[2].space=599.9
  assert.equal(arrange(k).conflicts.length,1)
  assert.match(kitchenBook(assemble(k)),/sospeso/)
})
test('Cambiare lo zoccolo propaga la quota lungo la pila e conserva la posizione delle altre casse',()=>{
  const base=generateModule('base80'),above=configure(generateModule('custom'),{w:600,h:300,base:0})
  const file=readKitchen({...newKitchen(),modules:[
    base,{...base,space:100},
    {...above,rise:880},{...above,space:100,rise:880},
    {...above,rise:1180},
    {...above,space:1450,rise:890},
  ]})
  const before=assemble(file),changed=structuredClone(file)
  changed.modules[0]=configure(file.modules[0],{base:50})
  const next=followStack(changed,before,0),after=assemble(readKitchen(next))
  assert.deepEqual(after.units.map(({x,y})=>[x,y]),[[0,0],[700,0],[0,850],[700,880],[0,1150],[1450,890]])
  assert.deepEqual(after.conflicts,[])
  assert.deepEqual(after.model.fitIssues,before.model.fitIssues)
  assert.equal(file.modules[2].rise,880)
  assert.equal(changed.modules[2].rise,880)
  changed.modules[0]=configure(file.modules[0],{base:50},'outer')
  assert.deepEqual(followStack(changed,before,0),changed)
})
test('Armadio · altezza della cassa, anche se il file ha già i due moduli sovrapposti',()=>{
  const shell=configure(generateModule('custom'),{w:1000,d:500,h:675,base:50,n:0})
  const top=configure(generateModule('custom'),{w:1000,d:500,h:1275,n:0})
  for(const rise of [575,725,780]){
    const file=readKitchen({...newKitchen(),modules:[shell,{...top,rise}]})
    const before=assemble(file),next=structuredClone(file)
    next.modules[0]=configure(shell,{h:700})
    const moved=followStack(next,before,0)
    assert.equal(moved.modules[1].rise,rise===780?780:750)
    assert.deepEqual(assemble(readKitchen(moved)).conflicts,[])
    assert.equal(file.modules[1].rise,rise)
  }
})
test('La modifica in altezza conserva lo spessore di contatto nelle casse con pannello condiviso',()=>{
  const open=configure(generateModule('custom'),{h:400,n:0,backMode:'none',topFit:'cover',bottomFit:'cover'})
  const file=readKitchen({...newKitchen(),version:2,sharedPanels:{fullTop:false},
    modules:[open,{...open,rise:400-open.q.t}]})
  const before=assemble(file)
  const changed={...file,modules:[configure(file.modules[0],{h:440}),file.modules[1]]}
  const next=followStack(changed,before,0),after=assemble(readKitchen(next))
  assert.equal(next.modules[1].rise,440-open.q.t)
  assert.equal(after.units[0].shared.C1,after.units[1].shared.B1)
  assert.deepEqual(after.conflicts,[])
})
test('Su misura con riferimento esterno, precisione decimale e ripiani divisi per vano',()=>{
  const e=configure(generateModule('custom'),{w:1359.5,h:817.4,d:458.1,base:70,doors:2,bays:3,n:2,t:19.3},'outer')
  assert.equal(e.q.bays.length,3)
  assert.equal(design(e.q).parts.filter(o=>o.role==='door').length,6)
  assert.deepEqual(shellOf(e.q),{w:1359.5,h:747.4,d:438.8})
  assert.throws(()=>configure(e,{w:290}))
  assert.throws(()=>configure(e,{groove:{depth:19.3}}))
  assert.throws(()=>configure(e,{bays:7}))
  assert.throws(()=>configure(generateModule('wall'),{base:90}))
})
test('La composizione salvata è autosufficiente e scarta chiavi estranee',()=>{
  const k=kitchen('tall200','wall80')
  assert.deepEqual(readKitchen(JSON.parse(JSON.stringify({...k,external:'ignored'}))),k)
  assert.throws(()=>readKitchen({...k,format:'bad'}))
  assert.throws(()=>readKitchen({...k,level:NaN}))
  assert.throws(()=>readKitchen({...k,modules:[]}))
  const out=structuredClone(k)
  out.modules[0].q.w='600'
  assert.throws(()=>readKitchen(out))
  out.modules[0].q.w=600
  out.modules[1].type='constructor'
  assert.throws(()=>readKitchen(out))
})
test('Tutti i solidi hanno riferimenti trasformati, dorsali complanari e posizioni di taglio univoche',()=>{
  const k=kitchen('base','base80','wall','tall')
  k.modules[1]=configure(k.modules[1],{backMode:'applied',mat:'bianco'})
  k.modules[2]=configure(k.modules[2],{groove:{depth:6.5,offset:20},t:20})
  const result=assemble(k),{model,view,layout}=result
  assert.deepEqual(result.conflicts,[])
  assert.deepEqual(layout.unplaced,[])
  const ids=model.parts.map(o=>o.id)
  assert.equal(new Set(ids).size,ids.length)
  assert.equal(new Set(model.tenons.map(t=>t.id)).size,model.tenons.length)
  for(const u of result.units){
    const parts=model.parts.filter(o=>o.module===u.index)
    assert.equal(Math.min(...parts.map(o=>o.xyz[2])),-view.d)
    for(const o of parts){
      for(const mark of model.byPart[o.id]||[]){
        assert.ok(mark.point.every((q,i)=>q>=o.xyz[i]-.001&&q<=o.xyz[i]+o.size[i]+.001))
        assert.equal(model.joints[mark.joint][mark.face?'face':'edge'],o.id)
        assert.equal(mark.part,o.id)
      }
    }
  }
  const pages=batchDrawings(result)
  assert.equal(pages.length,ids.length)
  assert.deepEqual([...new Set(pages.map(page=>page.piece.id))],ids)
  assert.deepEqual(layout.sheets.flatMap(s=>s.items.map(o=>o.id)).sort(),ids.sort())
  assert.equal(kitchenRows(result).length,ids.length+1)
  assert.match(pageSVG(pages[0]),/M01-F1/)
  assert.ok(pages.every(pg=>pg.groups.every(g=>g.other.slice(0,4)===pg.piece.id.slice(0,4))))
  assert.equal(round(pages.find(p=>p.piece.id==='M03-F1').groove.depth),6.5)
  assert.match(kitchenBook(result),/M03-F1/)
  const modelOBJ=exportOBJ(model,'assembly')
  assert.equal((modelOBJ.match(/^o /gm)||[]).length,model.parts.length+model.tenons.length)
  assert.doesNotMatch(modelOBJ,/NaN|undefined/)
})
test('Separazione per materiale e spessore e nessun piano parziale dato per completo',()=>{
  const k=kitchen('base','base','wall')
  k.modules[1]=configure(k.modules[1],{mat:'mdf'})
  const result=assemble(k)
  assert.ok(result.layout.sheets.every(s=>s.items.every(o=>result.model.parts.find(p=>p.id===o.id).material===s.material)))
  k.modules[0].q.stock.w=300
  const bad=assemble(k)
  assert.ok(bad.layout.unplaced.length)
  assert.match(kitchenBook(bad),/sospeso/)
})
test('Con soli pensili la quota di posa resta distinta dall’altezza effettiva',()=>{
  const k=kitchen('wall','wall80')
  const {model,view,units}=assemble(k)
  assert.equal(view.h,800)
  assert.equal(model.originY,1440)
  assert.ok(units.every(o=>o.y===1440))
  assert.equal(Math.min(...model.parts.map(o=>o.xyz[1])),1440)
})
