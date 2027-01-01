import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {Matrix4} from 'three'
import {hardwareExample,insetExample,concealedExample,readProject} from '../src/mobile.js'
import {newProject} from './storico.js'
import {roomSheet} from '../src/rilievo.js'
import {generateModule,equippedKitchen,workshopKitchen,readKitchen} from '../src/cucina.js'
import {associate,purchases} from '../src/shop-progetto.js'
import {readShop} from '../src/shop-dati.js'
import {previewContext} from '../src/strumenti.js'
import {obb,separation,roomCheck,roomPlanes,roomBoxes,wallSpace,compileMotion,simulate,motionOptions} from '../src/collisioni.js'
import {tolerances,glueFrames,trialMeasurements,glueReview} from '../src/tolleranze.js'
import {toleranceDefaults,processDefaults,newRoom,readRoom,readOptions,workshopRevision} from '../src/opzioni.js'
import {production,processRows} from '../src/processo.js'
import {programBook} from '../src/programma.js'
import {assemblyGuide,stepState} from '../src/percorso.js'
import {replacementTargets,replacements} from '../src/alternative.js'
import {isFront,grainSummary,readMatching} from '../src/venatura.js'
import {materialBalance} from '../src/assistente.js'
import {plan} from '../src/tagli.js'

const root=new URL('../Cataloghi/',import.meta.url)
const items=readShop(readdirSync(root).filter(n=>/^(cappe|connettori|elettrodomestici|inserti-metrici|lavelli|rubinetteria|viti-legno|viti-metriche)\.json$/.test(n)).map(n=>JSON.parse(readFileSync(new URL(n,root),'utf8'))))
const kitchen=()=>equippedKitchen(items)
const sample=()=>previewContext(hardwareExample())
const near=(a,b,d=.00001)=>assert.ok(Math.abs(a-b)<d,a+' ≉ '+b)
const obstacle=(r,p)=>({x:r.x+200,y:0,z:p.d+200,w:80,d:120,h:2000,name:'Pilastro',type:'wall'})
const transform=(x,y,z)=>new Matrix4().makeTranslation(x,y,z)

test('Rilievo · posizione, ostacoli, pareti fuori squadra e soffitto inclinato',()=>{
  const ctx=sample(),p=ctx.view,m=ctx.model,r=newRoom(p)
  assert.deepEqual(roomCheck(m,r),[])
  r.items.push(obstacle(r,p))
  const q=readProject({...ctx.file,room:r})
  assert.deepEqual(q.room,r)
  assert.equal(roomBoxes(m,r)[0].xyz[0],200)
  assert.deepEqual(roomCheck(m,r),[])
  r.items[0].z=0;r.items[0].x=r.x
  assert.ok(roomCheck(m,r).some(o=>o.b==='LO1'))
  r.items=[];r.x=-3
  assert.ok(roomCheck(m,r).some(o=>o.b==='LS'))
  r.x=10;r.left=400
  assert.ok(roomCheck(m,r).some(o=>o.b==='LS'))
  const wall=roomPlanes(m,r).find(o=>o.id==='LS')
  const a=obb({xyz:[10,10,-m.D],size:[1,1,1]})
  assert.ok(wallSpace(a,wall)>0)
  r.left=0;r.h=p.h+50;r.slope=-300
  assert.ok(roomCheck(m,r).some(o=>o.b==='LC'))
  r.slope=0;r.y=-1
  assert.ok(roomCheck(m,r).some(o=>o.b==='LP'))
  r.y=0;r.z=-1
  assert.ok(roomCheck(m,r).some(o=>o.b==='LR'))
})
test('Rilievo · coordinate e tipi non validi respinti anche nei file cucina',()=>{
  const f=kitchen(),room=newRoom(newProject()),o=obstacle(room,newProject())
  assert.deepEqual(readKitchen({...f,room}).room,room)
  for(const bad of [{left:4000},{w:NaN},{slope:-room.h},{items:Array(81).fill(o)},{items:[{...o,type:'toString'}]},{items:[{...o,w:-4}]},{items:[{...o,name:'<b>esempio</b>'}]}]){
    assert.throws(()=>readRoom({...room,...bad}))
    assert.throws(()=>readKitchen({...f,room:{...room,...bad}}))
  }
  assert.throws(()=>readOptions({process:{mitreMax:306}}))
  assert.throws(()=>readOptions({glue:{clamps:1.2}}))
  assert.throws(()=>readOptions({tolerances:{stock:-1}}))
})
test('Collisioni · teorema degli assi separatori, contatto, compenetrazione e rettangoli ruotati',()=>{
  const o={xyz:[-10,-10,-50],size:[20,20,100]}
  const a=obb(o)
  near(separation(a,obb(o,transform(20,0,0))),0)
  near(separation(a,obb(o,transform(14,0,0))),-6)
  near(separation(a,obb(o,transform(100,0,0))),80)
  const b=obb(o,transform(62,0,0).multiply(new Matrix4().makeRotationY(Math.PI/2)))
  near(separation(a,b),2);near(separation(b,a),2)
  const c=obb(o,transform(25,0,10).multiply(new Matrix4().makeRotationY(Math.PI/4)))
  assert.ok(separation(a,c)<0)
  near(separation(a,c),separation(c,a))
})
test('Collisioni · primo urto a corsa nota, sola anta scelta e gioco prima del contatto',()=>{
  const {view:p,model:m}=sample(),room=newRoom(p)
  room.items.push(obstacle(room,p))
  const opt={selected:'CF1.1',room,margin:3,steps:120}
  const {hits}=simulate(m,opt),first=hits.find(o=>o.a==='CF1.1'&&o.b==='LO1')
  const travel=m.drawers[0].travel
  assert.ok(first.collision)
  near(first.impact,200/travel,.0001)
  near(first.first,197/travel,.0001)
  assert.ok(first.worst<0&&first.last>first.impact)
  assert.ok(!hits.some(o=>o.a==='CF1.2'))
  const at=compileMotion(m,room,'CF1.1',3).at
  assert.deepEqual(at(0),[])
  assert.ok(at(199/travel).some(o=>o.b==='LO1'&&!o.collision))
  assert.ok(at(201/travel).some(o=>o.b==='LO1'&&o.collision))
  assert.deepEqual(simulate(m,{...opt,selected:'A2.2'}).hits.filter(o=>o.b==='LO1'),[])
  assert.equal(simulate(m,{...opt,steps:10000}).steps,720)
  assert.equal(simulate(previewContext(newProject()).model).steps,0)
  const kitchenModel=previewContext(kitchen()).model
  assert.ok(motionOptions(kitchenModel).some(o=>o.id==='M04-EL1-SPORT'))
  assert.ok(simulate(kitchenModel).hits.length>0)
})
test('Tolleranze · somma degli errori, bordi, spazio guida e distanze degli incassi',()=>{
  const ctx=sample()
  const clean={...toleranceDefaults(),saw:0,square:0,stock:0,runout:0,router:0,bore:0}
  assert.equal(tolerances(ctx,clean).find(r=>r.label.includes('Fuga tra frontali')).state,'good')
  const c={...clean,paint:.15,edge:1,saw:.25,runout:.1}
  const row=tolerances(ctx,c).find(r=>r.label.includes('Fuga tra frontali'))
  near(row.loss,3)
  assert.equal(row.state,'stop')
  const list=tolerances(previewContext(kitchen()))
  assert.ok(list.some(t=>t.label.includes('Ponte fra scassi')))
  assert.ok(list.some(t=>t.label.includes('nicchia H')&&t.state==='stop'))
  assert.ok(tolerances(previewContext(insetExample())).some(t=>t.label.includes('a filo')))
  assert.ok(tolerances(previewContext(concealedExample())).some(t=>t.label.includes('Spazio guida')))
  assert.ok(list.every(r=>Number.isFinite(r.rest+r.min+r.nominal+r.loss+r.diff)))
})
test('Colla · misure reali, diagonali nominali, validità delle prove per revisione',()=>{
  const ctx=previewContext(newProject()),q=ctx.file
  const g=trialMeasurements(ctx),d=glueFrames(ctx)[0].nominal
  assert.equal(glueReview(ctx).ready,false)
  Object.assign(g,{diag1:d,diag2:d,span:q.w+50,clamps:3,needed:2,minutes:8,available:12})
  assert.equal(glueReview(ctx,g).ready,true)
  for(const change of [{span:100},{clamps:1},{diag1:1,diag2:1},{diag2:d+5},{minutes:12},{available:0}])assert.equal(glueReview(ctx,{...g,...change}).ready,false)
  const saved=previewContext({...q,glue:g})
  assert.equal(glueReview(saved).ready,true)
  const other=previewContext({...saved.file,w:q.w+10})
  assert.equal(trialMeasurements(other).diag1,0)
  assert.equal(glueReview(other).ready,false)
  assert.notEqual(workshopRevision(other.file),g.measuredFor)
  const bad=structuredClone(ctx)
  bad.model.byPart[bad.model.joints[0].edge]=[]
  assert.equal(glueReview(bad,g).ready,false)
  assert.equal(glueReview(bad,g).rows.find(r=>r.label.includes('mortase')).state,'stop')
})
test('Colla · prove distinte per cassa e dime non verificate',()=>{
  const ctx=previewContext(kitchen()),g=trialMeasurements(ctx),frames=glueFrames(ctx)
  assert.deepEqual(frames.map(o=>o.label),['M01','M03','M04','M05','M06'])
  assert.equal(g.frames.length,4)
  assert.ok(glueReview(ctx,g).rows.some(r=>r.label==='Dime non confermate'))
  for(const [i,f] of frames.entries())Object.assign(i?g.frames[i-1]:g,{diag1:f.nominal,diag2:f.nominal})
  assert.ok(glueReview(ctx,g).rows.filter(r=>r.label.includes('Scarto diagonali')).every(r=>r.state==='good'))
  const saved=previewContext({...ctx.file,glue:g})
  assert.equal(trialMeasurements(saved).frames[3].diag1,frames[4].nominal)
  assert.throws(()=>readOptions({glue:{frames:[{diag1:12,diag2:'mm'}]}}))
})


function confirmPlan(ctx){
  const {model,layout,stock}=ctx
  const pieceIds=model.parts.map(o=>o.id).sort()
  assert.deepEqual(layout.unplaced,[])
  assert.deepEqual(layout.sheets.flatMap(s=>s.items.map(o=>o.id)).sort(),pieceIds)
  const balance=materialBalance(layout,stock,60)
  near(balance.parts+balance.waste+balance.recoverable,balance.gross)
  near(balance.parts/balance.gross,layout.yield)
  const {baseline,best}=production(ctx)
  assert.ok(best.minutes<=baseline.minutes)
  assert.deepEqual(best.ops.map(o=>o.id).sort(),baseline.ops.map(o=>o.id).sort())
  for(const batch of [baseline,best]){
    const visited=new Set()
    for(const operation of batch.ops){
      assert.ok(!visited.has(operation.id))
      for(const parent of operation.deps)assert.ok(visited.has(parent),parent+' deve precedere '+operation.id)
      visited.add(operation.id)
      if(operation.cut!=null){
        const cut=layout.sheets[operation.sheet].cuts[operation.cut]
        assert.equal(operation.tool,cut.saw||stock.saw)
      }
      assert.ok(Number.isFinite(operation.time))
    }
    assert.deepEqual(batch.ops.filter(o=>o.setup==='Identificazione').map(o=>o.part).sort(),pieceIds)
    assert.equal(batch.ops.at(-1).tool,'fit')
    assert.equal(batch.ops.filter(o=>o.cut!=null).length,layout.sheets.reduce((s,v)=>s+v.cuts.length,0))
    near(batch.minutes,batch.machines.reduce((s,m)=>s+m.minutes,0),.001)
  }
}
for(const saw of ['tsc','dewalt','mixed'])for(const axis of ['x','y'])test('Venatura · conservazione del materiale e vincoli di macchina · '+saw+' / '+axis,()=>{
  for(const p of [hardwareExample(),insetExample(),concealedExample(),kitchen()]){
    const q=p.modules?.[0].q||p
    q.stock.saw=saw;q.estimate.cross=520
    const ctx=previewContext({...p,matching:{scope:'bay',axis,ids:[]}})
    assert.ok(grainSummary(ctx.layout).length)
    for(const sheet of ctx.layout.sheets)for(const sequence of sheet.sequences||[]){
      assert.ok(sequence.parts.length>1)
      for(const id of sequence.parts){
        const part=ctx.model.parts.find(o=>o.id===id)
        assert.equal(part.sequence,sequence.id)
        assert.equal(part.kind,axis==='x'?'P':'F')
        const cut=sheet.items.find(o=>o.id===id)
        assert.equal(cut.rotated,false)
        near(part.grainOrigin[0],cut.x-sequence.x+cut.w/2,.001)
        near(part.grainOrigin[1],cut.y-sequence.y+cut.h/2,.001)
        assert.equal(cut.w,part.a)
        assert.equal(cut.h,part.b)
      }
      if(saw==='mixed')for(const cut of sheet.cuts.filter(c=>c.sequence)){
        assert.equal(cut.kerf,ctx.stock.tsc);assert.equal(cut.saw,'tsc')
      }
    }
    confirmPlan(ctx)
  }
})
test('Venatura · selezione manuale, solco della lama, vincoli di materiale e di formato',()=>{
  const pref={scope:'selection',axis:'x',ids:['A2.1','A2.2']}
  const ctx=previewContext({...hardwareExample(),matching:pref})
  assert.deepEqual(readProject(ctx.file).matching,pref)
  const {model,stock,layout}=ctx
  const pieces=model.parts.filter(o=>o.sequence)
  assert.equal(pieces.length,2)
  const [left,right]=layout.sheets.flatMap(s=>s.items.filter(o=>o.sequence)).sort((a,b)=>a.x-b.x)
  near(right.x-left.x-left.w,stock.kerf)
  near(right.y,left.y)
  const tiny=plan(pieces,{...stock,w:620,h:900})
  assert.deepEqual(tiny.unplaced.sort(),pref.ids)
  assert.equal(tiny.grainErrors.length,1)
  pieces[0].t+=1
  const mixed=plan(pieces,stock)
  assert.deepEqual(mixed.unplaced.sort(),pref.ids)
  assert.match(mixed.grainErrors[0].error,/spessori/)
  assert.throws(()=>readMatching({...pref,ids:['F1']}))
  assert.throws(()=>readMatching({...pref,axis:'z'}))
})
test('Programma · KS solo sezione secondaria, parametri della macchina e solco identico',()=>{
  const ctx=previewContext(newProject())
  const spec={...processDefaults(),mitre:true,mitreMax:305,mitreDepth:88,ksKerf:ctx.stock.kerf}
  const ks=opt=>production(ctx,opt).best.ops.filter(o=>o.tool==='mitre')
  assert.ok(ks(spec).length)
  for(const o of ks(spec)){
    const c=ctx.layout.sheets[o.sheet].cuts[o.cut]
    assert.ok(o.cut>0&&c.length<=305&&c.axis==='x'&&c.section.w>c.section.h)
  }
  assert.deepEqual(ks({...spec,ksKerf:3.7}),[])
  assert.deepEqual(ks({...spec,mitreMax:0}),[])
  assert.deepEqual(ks({...spec,mitreDepth:0}),[])
  assert.equal(production(ctx,{...spec,machine:false}).current.ops[2].id,'P0003')
})
test('Programma · fori e rifili scassi, avvisi e corrispondenza fra HTML e CSV',()=>{
  const ctx=previewContext(kitchen())
  const {current,best,warn}=production(ctx)
  assert.equal(current,best)
  assert.ok(best.ops.some(o=>o.part==='PT1'&&o.tool==='jig'))
  assert.ok(best.ops.some(o=>o.tool==='router'&&o.detail.includes('M06-CA1')))
  const tap=best.ops.find(o=>o.part==='PT1'&&o.tool==='drill')
  assert.match(tap.setup,/35/)
  assert.match(tap.notes.join(' '),/Dima/)
  const done=new Set([tap.id])
  const csv=processRows(best,done)
  assert.equal(csv.length,best.ops.length+1)
  assert.equal(csv.find(r=>r[1]===tap.id).at(-1),'Sì')
  const html=programBook('A < B',best,done,warn)
  assert.match(html,/A &lt; B/)
  assert.match(html,/PT1-S2/)
  assert.doesNotMatch(html,/NaN|undefined|Infinity/)
})
test('Montaggio guidato · nessun duplicato, giunti e sequenza degli incassi',()=>{
  for(const ctx of [sample(),previewContext(kitchen()),previewContext(concealedExample()),previewContext(generateModule('dishwasher').q)]){
    const steps=assemblyGuide(ctx),m=ctx.model
    assert.deepEqual(steps.flatMap(s=>s.ids).sort(),m.parts.map(o=>o.id).sort())
    assert.deepEqual(steps.flatMap(s=>s.joints).sort((a,b)=>a-b),m.joints.map((o,i)=>i))
    const last=stepState(steps,steps.length-1)
    assert.equal(last.step.purpose,'end')
    assert.equal(last.prior.size,m.parts.length)
    if(m.combined){assert.ok(last.tops.has('PT1'));assert.ok(last.installed.has(4))}
    for(const [i,step] of steps.entries()){
      const {prior}=stepState(steps,i)
      for(const id of step.ids)assert.ok(!prior.has(id))
      for(const j of step.joints)for(const part of [m.joints[j].face,m.joints[j].edge])assert.ok(prior.has(part)||step.ids.includes(part))
    }
    if(m.groove)assert.ok(steps.findIndex(t=>t.ids.includes('S1'))<steps.findIndex(t=>t.ids.includes('F2')))
  }
})
test('Sostituzione · profili verificati prima di applicare, differenze di foratura e nessuna mutazione',()=>{
  const ctx=sample()
  const hinge={id:'CER-1',tipo_shop:'hinge',nome_modello:'Cerniera di prova',dimensioni:{spessore_anta_compatibile_mm:'16 - 26',diametro_scodellino_mm:35,profondita_scodellino_mm:13},
    estensione_o_apertura:{tipo_battuta:'Con sormonto',angolo_apertura_gradi:110},lavorazioni_montaggio:{distanza_bordo_tazza_K_mm:'3 - 7',schema_fori_viti_tazza_mm:'Interasse 45 mm, offset 9,5 mm dal centro tazza'}}
  const slide={id:'GUIDA-1',tipo_shop:'guide',nome_modello:'Guida a scomparsa',dimensioni:{profondita_interna_mobile_min_mm:453,lunghezza_nominale_NL_mm:450,spessore_fianco_cassetto_mm:'11 - 16'},
    specifiche_tecniche:{carico_ottimale_lavoro_kg:40},lavorazioni_montaggio:{formula_lunghezza_cassetto_mm:'NL - 10',posizione_fissaggio_mobile:'Prima vite a 37 mm dal bordo anteriore (sistema 32 mm)',lavorazioni_schienale_cassetto:'Foro Ø 6 mm prof. 10 mm'}}
  const lib=readShop([hinge,slide,{...hinge,id:'CER-2',dimensioni:{...hinge.dimensioni,profondita_scodellino_mm:22}},
    {...slide,id:'GUIDA-2',dimensioni:{...slide.dimensioni,lunghezza_nominale_NL_mm:800}}])
  const original=JSON.stringify(ctx.file)
  for(const t of replacementTargets(ctx)){
    const rows=replacements(ctx,t,lib)
    assert.ok(rows.some(o=>o.next))
    assert.ok(rows.some(o=>o.error))
    const selected=rows[0]
    assert.equal(selected.item.kind,t.kind)
    assert.ok(selected.diff.added.length)
    const after=previewContext(selected.next)
    assert.deepEqual(after.model.hardwareIssues,[])
    assert.ok(after.file.fittings.some(o=>o.id===selected.item.id))
  }
  assert.equal(JSON.stringify(ctx.file),original)
})
test('Sostituzione · esclusione per famiglia, filetto, lunghezza e confronto delle confezioni',()=>{
  const p=associate(newProject(),items.find(o=>o.code==='439412001'),1)
  const ctx=previewContext(p),target=replacementTargets(ctx).find(o=>o.kind==='connector')
  const rows=replacements(ctx,target,items)
  const same=rows.find(o=>o.item.id==='CH-GX-58575218')
  assert.ok(same.next)
  assert.ok(same.qty>=1)
  assert.equal(same.next.fittings.length,1)
  assert.equal(same.next.fittings[0].id,same.item.id)
  assert.match(rows.find(o=>o.item.code==='439408001').error,/Lunghezza/)
  assert.ok(rows.some(o=>o.error?.includes('Filetto')))
  assert.ok(rows.some(o=>o.error?.includes('Famiglia')))
  assert.ok(!replacements(ctx,target,items.filter(o=>o.code!=='439412001')).some(r=>r.next))
})

test('Cucina con incassi · variante senza interferenze e con rilievo esportabile',()=>{
  const ctx=previewContext(workshopKitchen(items)),{file,model:m,layout}=ctx
  assert.deepEqual([...ctx.conflicts,...ctx.issues,...m.hardwareIssues,...m.fitIssues],[])
  assert.equal(m.parts.length,49)
  assert.equal(m.holes.length,80)
  assert.equal(m.devices.length,7)
  assert.equal(m.parts.flatMap(o=>o.cutouts||[]).length,5)
  assert.equal(motionOptions(m).length,9)
  assert.deepEqual(roomCheck(m,file.room),[])
  assert.ok(tolerances(ctx).every(q=>q.state==='good'))
  for(const individual of [false,true])assert.deepEqual(simulate(m,{margin:1,steps:720,room:file.room,individual}).hits,[])
  const review=glueReview(ctx)
  assert.equal(review.ready,false)
  assert.ok(review.rows.some(r=>r.label==='Dime non confermate'))
  assert.ok(review.rows.filter(r=>r.label.startsWith('Apertur')).every(r=>r.state==='good'))
  assert.equal(layout.sheets.length,7)
  confirmPlan(ctx)
  const book=roomSheet(ctx)
  for(const txt of ['Parete di fondo','Pianta','Prospetto','LO1','Isola di esempio','PT1','M06','Nessuno sconfinamento'])assert.ok(book.includes(txt),txt)
  assert.doesNotMatch(book,/NaN|Infinity|undefined|<script/)
  file.room.items[0].x=250;file.room.items[0].z=0
  assert.match(roomSheet(ctx),/Interferenza mm/)
})

test('Composizione · frigo a due frontali, venatura e distinta acquisti',()=>{
  const file=workshopKitchen(items)
  Object.assign(file.modules[4].q.builtin,{doors:2,split:627,ref:undefined,link:'sliding',hand:'dx'})
  const ctx=previewContext(file)
  const order=purchases(null,ctx.layout,ctx)
  assert.deepEqual(order.unplaced,[])
  assert.equal(order.list.length,6)
  assert.ok(order.list.some(a=>a.targets.includes('PT1-S1')))
  file.matching.axis='x'
  const wrong=previewContext(file)
  assert.deepEqual(wrong.layout.unplaced,['M05-A1.1','M05-A1.2'])
  assert.match(wrong.layout.grainErrors[0].error,/formato/)
})

test('Aperture singole · corrispondenza con le prove separate e arresto prima della colla',()=>{
  for(const ctx of [sample(),previewContext(kitchen())]){
    const {model:m}=ctx,opts={margin:1,steps:60}
    const all=simulate(m,{...opts,individual:true}).hits
    const singles=motionOptions(m).flatMap(o=>simulate(m,{...opts,selected:o.id}).hits.map(h=>[o.id,h.key,h.worst]))
    assert.deepEqual(all.map(h=>[h.front,h.key,h.worst]).sort(),singles.sort())
    assert.ok(all.some(h=>h.collision))
    const report=glueReview(ctx)
    assert.equal(report.ready,false)
    assert.equal(report.rows.find(o=>o.label==='Aperture singole').state,'stop')
    assert.equal(report.rows.find(o=>o.label==='Apertura simultanea').state,'stop')
  }
})
