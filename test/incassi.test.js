import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {Vector3,Group,Matrix4,Box3} from 'three'
import {design,readProject,stockOf} from '../src/mobile.js'
import {newProject} from './storico.js'
import {plan} from '../src/tagli.js'
import {compare} from '../src/assistente.js'
import {variants} from '../src/verifiche.js'
import {book} from '../src/stampa.js'
import {kitchenBook,kitchenSheets} from '../src/rapporti.js'
import {family,thread,fastenerMates,engagement,fastenerInfo,unitCount} from '../src/fissaggi.js'
import {readShop,shopJSON,shopLibrary,filterShop,webAddress} from '../src/shop-dati.js'
import {projectArticles} from '../src/shop.js'
import {associate,purchases,kitchenUsage,kitchenMatch,usage} from '../src/shop-progetto.js'
import {sample3D} from '../src/shop3d.js'
import {generateModule,assemble,configure,equippedKitchen,workshopKitchen,batchDrawings,kitchenRows,kitchenPurchases,readKitchen} from '../src/cucina.js'
import {builtins,productRef} from '../src/incasso.js'
import {hingeDefaults,allPockets} from '../src/ferramenta.js'
import {worktopFor,extendTop,cutFor,applyTemplate,readTops,cutDistance,cutoutRows} from '../src/piani.js'
import {machinedGeometry} from '../src/incastri.js'
import {pageSVG,drawingBook} from '../src/tavole.js'
import {exportOBJ} from '../src/scambio.js'
import {sectionFrame,sectionMarks,sliceModel,onCap} from '../src/viste.js'
import {applianceMeshes,ovenLeaf} from '../src/cucina3d.js'
import {motions} from '../src/ferramenta3d.js'
import {simulate} from '../src/collisioni.js'

const root=new URL('../Cataloghi/',import.meta.url)
const docs=readdirSync(root).filter(n=>/^(cappe|connettori|elettrodomestici|inserti-metrici|lavelli|rubinetteria|viti-legno|viti-metriche)\.json$/.test(n)).map(n=>JSON.parse(readFileSync(new URL(n,root),'utf8')))
const items=readShop(docs)
const byCode=code=>items.find(a=>a.code===code)
const example=()=>readKitchen(JSON.parse(JSON.stringify(equippedKitchen(items))))
const near=(a,b,delta=.00001)=>assert.ok(Math.abs(a-b)<delta,a+' ≉ '+b)
const valid=html=>assert.doesNotMatch(html,/undefined|NaN|Infinity/)
test('Shop CH · cataloghi distinti, riferimenti https, prezzi e tracciabilità della variante',()=>{
  assert.ok(docs.length>=8)
  assert.ok(items.length>=155)
  assert.ok(docs.every(d=>d.metadata.valuta==='CHF'&&d.metadata.unita_misura==='mm'))
  assert.equal(new Set(items.map(a=>a.id)).size,items.length)
  for(const a of items){
    assert.ok(webAddress(a.raw.url_prodotto).startsWith('https://'),a.id)
    assert.ok(a.cost==null||a.cost>0)
    if(['hood','tap','sink','appliance'].includes(a.kind)){
      const r=productRef(a)
      assert.equal(r.id,a.id)
      assert.equal(r.code,a.code)
      assert.equal(r.price,a.cost)
    }
    const shape=sample3D(a,{})
    const size=new Box3().setFromObject(shape).getSize(new Vector3())
    assert.ok(size.toArray().every(x=>Number.isFinite(x)&&x>0),a.id)
    shape.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
  }
  const families=new Set(items.map(family))
  for(const f of ['trapezoid','insert','tNut','press','cross','doublePin','sleeve','detachable','topTie','legPlate','camKit','magnetic','sleeveKit','wood','metric'])assert.ok(families.has(f),f)
  assert.deepEqual(readShop(shopJSON(items)).map(a=>a.id),items.map(a=>a.id))
})
test('Shop · migrazione una sola volta, prezzi locali e rimozioni rispettati',()=>{
  const store=new Map()
  const local={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}
  const saved=structuredClone(items[2].raw)
  saved.nome_modello='La mia variante'
  store.set('incastro.shop.v1',shopJSON(readShop([saved])))
  const first=shopLibrary(docs,local)
  assert.equal(first.rows.length,items.length)
  assert.equal(first.rows.find(a=>a.id===saved.id).name,'La mia variante')
  first.remove(items[0].id)
  const later=shopLibrary(docs,local)
  assert.equal(later.rows.length,items.length-1)
  later.restore()
  assert.equal(later.rows.length,items.length)
  assert.equal(later.rows.find(a=>a.id===saved.id).name,'La mia variante')
})
test('Giunzioni · filtri nominali e abbinamento fra filetto interno ed esterno',()=>{
  for(const t of ['M3','M4','M5','M6','M8','M10','M12']){
    const list=filterShop(items,{kind:'connector',familyKey:'insert',pitch:t})
    assert.ok(list.length,t)
    for(const a of list){
      assert.equal(family(a),'insert')
      assert.equal(thread(a),t)
      const mates=fastenerMates(a,items)
      assert.ok(mates.some(b=>b.kind==='machineScrew'),a.id)
      assert.ok(mates.every(b=>thread(b)===t&&!b.raw.specifiche_tecniche?.filetto_interno))
      assert.ok(mates.every(b=>fastenerMates(b,items).some(k=>k.id===a.id)))
    }
  }
  const a=byCode('439408001'),b=fastenerMates(a,items).find(o=>o.kind==='machineScrew')
  assert.equal(unitCount(byCode('144022')),100)
  assert.equal(engagement(a,b,9,1).reach,6)
  assert.match(engagement(a,b,20).limit,/non entra/)
  assert.match(engagement(a,b,1).limit,/oltrepassa/)
  assert.throws(()=>engagement(a,a,7))
  assert.throws(()=>engagement(a,b,-1))
  const coarse=structuredClone(a),fine=structuredClone(b)
  coarse.raw.specifiche_tecniche.passo_mm=.7
  fine.raw.specifiche_tecniche.passo_mm=.5
  assert.deepEqual(fastenerMates(coarse,[fine]),[])
  assert.throws(()=>engagement(coarse,fine,8))
})
test('Inserti RAMPA · diametri, residuo minimo e dati mancanti',()=>{
  const list=items.filter(a=>a.id.startsWith('MFG-RAMPA-')&&a.raw.specifiche_tecniche.serie!=='A')
  assert.ok(list.length>=18)
  for(const a of list){
    const j=a.raw.lavorazioni_montaggio
    assert.ok(j.preforo_min_mm>0&&j.preforo_max_mm>=j.preforo_min_mm)
    assert.equal(j.profondita_min_mm,a.raw.dimensioni.lunghezza_mm+2)
    assert.match(fastenerInfo(a,j.profondita_min_mm).notes.join(' '),/raggiunge/)
  }
  assert.match(fastenerInfo(byCode('144022'),18).notes.join(' '),/Preforo da verificare/)
})
for(const type of Object.keys(builtins))test('Incasso singolo · '+type+' · lettura, confronto, stampa e varianti ammissibili',()=>{
  const {q}=generateModule(type)
  const r=readProject(JSON.parse(JSON.stringify(q))),m=design(r)
  assert.deepEqual(m.fitIssues,[])
  assert.equal(m.devices?.length,['sink','hob'].includes(type)?0:1)
  const alts=variants(r),rows=compare(r).rows
  assert.ok(rows.find(a=>a.current&&a.status!=='excluded'))
  assert.ok(!rows.some(a=>a.split))
  if(type==='dishwasher'){
    assert.equal(alts.length,0)
    assert.deepEqual(m.parts.map(o=>o.role),['door'])
    assert.equal(m.joints.length,0)
  }
  if(['sink','hob'].includes(type)){
    assert.equal(alts.length,2)
    assert.ok(!m.parts.some(o=>o.id==='C1'||o.id==='S1'))
    assert.equal(m.parts.filter(o=>o.role==='brace').length,2)
    assert.ok(rows.every(o=>!o.q.back&&o.q.topFit==='between'))
    assert.throws(()=>configure({type,q},{back:6}))
  }
  if(type==='tower'||type==='oven'){
    assert.equal(m.niche.h,q.builtin.opening)
    const base=m.parts.find(o=>o.id==='AP1')
    assert.equal(base.xyz[1]+base.t,m.devices[0].xyz[1])
    assert.throws(()=>configure({type,q},{builtin:{...q.builtin,lift:5000}}))
    assert.equal(ovenLeaf(m.devices[0]).id,'EL1-SPORT')
  }
  valid(book(r,m,plan(m.parts,stockOf(r))))
  assert.throws(()=>configure({type,q},{n:1}))
})

test('Frigo · frontali indipendenti, divisione, lato della cerniera e cambio di collegamento',()=>{
  const unit=generateModule('fridge')
  unit.q.builtin={...unit.q.builtin,doors:2,link:'sliding',hand:'dx'}
  unit.q.bays[0].hinge=hingeDefaults()
  const entry=configure(unit,{w:600})
  const q=readProject(entry.q),m=design(q)
  const [low,high]=m.parts.filter(o=>o.drive)
  assert.deepEqual(m.hardwareIssues,[])
  assert.equal(m.hinges.length,4)
  assert.equal(high.pivot,q.w-q.gap)
  assert.equal(low.xyz[1]+low.size[1]+q.gap,high.xyz[1])
  assert.equal(high.xyz[1]+high.size[1],q.h-q.gap)
  const tr=motions(m,1,high.id)
  assert.ok(tr.get(low.id).equals(new Matrix4()))
  assert.ok(!tr.get(high.id).equals(new Matrix4()))
  const root=new Group()
  const move=applianceMeshes(root,m)
  move(tr)
  const attached=root.children.filter(o=>o.name===high.id)
  assert.equal(attached.length,2)
  near(attached[0].position.distanceTo(attached[1].position),q.builtin.travel)
  const fixed=configure(entry,{article:byCode('KIR81AFE0')})
  assert.equal(fixed.q.builtin.link,'fixed')
  assert.equal(fixed.q.bays[0].hinge,undefined)
  assert.equal(design(fixed.q).hinges.length,0)
  assert.throws(()=>configure(entry,{builtin:{...q.builtin,split:2}}))
  assert.throws(()=>configure(entry,{article:byCode('HBA574BS3')}))
})
test('Lavastoviglie · a riposo il frontale è a battuta, la slitta avanza sulla ribalta',()=>{
  const {q}=generateModule('dishwasher')
  const sliding=design(q),door=sliding.parts[0]
  const fixed=design({...q,builtin:{...q.builtin,link:'fixed'}})
  const point=(m,t)=>new Vector3(...door.xyz).applyMatrix4(motions(m,t).get(door.id))
  near(point(sliding,0).distanceTo(point(fixed,0)),0)
  near(point(sliding,1).z-point(fixed,1).z,q.builtin.travel)
  near(point(sliding,1).y,point(fixed,1).y)
  const ctx=assemble(example())
  const hits=simulate(ctx.model,{selected:'M02-A1.1'}).hits
  assert.ok(!hits.some(h=>h.b==='PT1'))
})
test('Cucina di prova · sei moduli, sette apparecchi, sette fogli e cinque lavorazioni in pianta',()=>{
  const ctx=assemble(example()),{model,layout,worktops:[o]}=ctx
  assert.deepEqual(ctx.conflicts,[])
  assert.deepEqual(model.fitIssues,[])
  assert.deepEqual(layout.unplaced,[])
  assert.equal(model.parts.length,49)
  assert.equal(model.devices.length,7)
  assert.equal(layout.sheets.length,7)
  assert.deepEqual(o.xyz,[0,840,-620])
  assert.deepEqual(o.size,[2200,38,620])
  assert.deepEqual(o.cutouts.map(c=>[c.kind,c.x,c.y]),[['sink',400,310],['tap',400,555],['hob',1800,340]])
  assert.equal(cutoutRows(model).length,6)
  assert.equal(kitchenRows(ctx).length,50)
  assert.equal(kitchenPurchases(ctx).length,8)
  assert.ok(model.devices.every(o=>!model.parts.some(p=>p.id===o.id)))
  const pages=batchDrawings(ctx),slots=pages.filter(o=>o.cutStart!=null)
  assert.equal(pages.length,51)
  assert.deepEqual(slots.map(o=>o.piece.id).sort(),['M06-B1','M06-C1','PT1'])
  for(const page of pages)valid(pageSVG(page))
  for(const page of slots)for(const c of page.piece.cutouts)assert.ok(pageSVG(page).includes(c.id))
  assert.match(kitchenBook(ctx),/Piani di lavoro/)
  assert.match(kitchenBook(ctx),/PT1-S2/)
  assert.match(kitchenBook(ctx),/Da verificare/)
  assert.match(kitchenBook(ctx),/KIR81NSE0/)
  valid(exportOBJ(model,'assembly'))
  assert.deepEqual(assemble(readKitchen(equippedKitchen())).conflicts,[])
})
test('Cucina · la dima sul piano e il riferimento della base non raddoppiano gli acquisti',()=>{
  const file=example()
  file.modules[2].q=associate(file.modules[2].q,byCode('439408001'),4)
  const ctx=assemble(file)
  const order=purchases(null,ctx.layout,ctx),products=kitchenUsage(ctx)
  assert.equal(products.length,7)
  assert.equal(order.list.length,8)
  assert.equal(order.list.find(r=>r.code==='439408001').qty,4)
  assert.equal(order.list.find(r=>r.code==='902.021.26').qty,1)
  const {q,model}=ctx.units[0]
  const refs=usage(q,model,items,ctx)
  const placed=refs.get(byCode('439408001').id)
  assert.equal(placed[0].unitId,'M03')
  assert.equal(placed[0].target,'M03-mobile')
  assert.equal(placed[0].qty,4)
  assert.equal(refs.get(q.builtin.ref.id).filter(o=>o.target==='PT1-S1').length,1)
  assert.equal(purchases(q,plan(model.parts,stockOf(q))).list[0].code,q.builtin.ref.code)
  assert.ok(order.list.every(row=>row.subtotal===null||Number.isFinite(row.subtotal)))
})
test('Piano · estensione e riallineamento con X assoluta invariata, invalidazione della dima',()=>{
  const ctx=assemble(example())
  const top=worktopFor(ctx.units,2)
  top.cuts.push({...cutFor('hob',top),checked:true})
  assert.equal(top.x,1400)
  const extended=extendTop(top,ctx.units)
  assert.equal(extended.x,0)
  assert.equal(extended.w,2200)
  assert.equal(extended.cuts[0].x,top.x+top.cuts[0].x)
  assert.equal(extended.cuts[0].checked,false)
  assert.equal(applyTemplate(top.cuts[0],byCode('105.594.60')).checked,false)
  assert.equal(top.cuts[0].checked,true)
  assert.throws(()=>applyTemplate(top.cuts[0],byCode('902.021.26')))
})
test('Scassi · controllo della dima, distanza esatta ai raccordi, sovrapposizioni e sottostruttura',()=>{
  const file=example(),top=file.tops[0]
  const change=patch=>readTops([{...top,cuts:[{...top.cuts[0],...patch}]}])
  for(const patch of [{r:400},{x:0},{y:0},{w:-5},{checked:1},{kind:'invalid'},{kind:'circle'},{ref:{id:'bad'}}])assert.throws(()=>change(patch))
  const circle={...cutFor('circle',top),x:100,y:120}
  near(cutDistance(circle,{...circle,x:160}),0)
  near(cutDistance(circle,{...circle,x:136,y:168}),0)
  assert.ok(cutDistance(circle,{...circle,x:144,y:164})>0)
  assert.throws(()=>readTops([{...top,cuts:[circle,{...circle,x:159}]}]),/sovrapposto/)
  top.cuts[2].y=310
  assert.match(assemble(file).model.fitIssues.join(' '),/M03-TR1/)
  top.y=830
  assert.ok(assemble(file).conflicts.some(x=>x.includes('PT1')))
  top.cuts[0].x=0
  assert.throws(()=>readKitchen(file))
})
test('Scassi · sei direzioni di sezione, centri e volume reale del solido',()=>{
  const {view,model,worktops:[piece]}=assemble(example())
  for(const c of piece.cutouts){
    const pos=[piece.xyz[0]+c.x,piece.xyz[1]+piece.t/2,piece.xyz[2]+piece.size[2]-c.y]
    for(const v of ['front','rear','side','right','top','bottom']){
      const f=sectionFrame(view,model,v),depth=f.sign*(pos[f.axis]-f.start)
      const cut=sliceModel(model,f,depth).pieces.find(o=>o.part.id===piece.id)
      assert.ok(cut)
      assert.ok(!onCap(cut,pos[f.u],pos[f.v]),c.id+' '+v)
      assert.ok(sectionMarks(model,f).some(o=>Math.abs(o.at-depth)<.01))
    }
  }
  const geo=machinedGeometry(piece,null,[])
  const v=geo.attributes.position,ids=geo.index.array
  const p=i=>new Vector3().fromBufferAttribute(v,ids[i])
  let volume=0
  for(let i=0;i<ids.length;i+=3)volume+=p(i).dot(p(i+1).cross(p(i+2)))/6
  const area=piece.a*piece.b-piece.cutouts.reduce((sum,c)=>sum+c.w*c.d-(4-Math.PI)*c.r*c.r,0)
  near(Math.abs(volume)/(piece.t*area),1,.0001)
  geo.dispose()
})
test('Cappa · foro di mandata assente con ricircolo, controlli fuori pannello e tavole multiple',()=>{
  const unit=generateModule('hood')
  const b=unit.q.builtin
  const m=design({...unit.q,builtin:{...b,vent:0}})
  assert.equal(m.parts.filter(o=>o.cutouts).length,1)
  const other=design({...unit.q,builtin:{...b,ventX:310}})
  assert.ok(other.fitIssues.some(t=>t.includes('C1')))
  const file=example(),top=file.tops[0]
  top.cuts=Array.from({length:13},(_,i)=>({...cutFor('circle',top),x:100+i*90}))
  const pages=batchDrawings(assemble(file)).filter(p=>p.piece.id==='PT1'&&p.cutStart!=null)
  assert.deepEqual(pages.map(p=>p.cutStart),[0,6,12])
  assert.ok(pageSVG(pages.at(-1)).includes('PT1-S13'))
})

test('Shop · una seconda estensione del catalogo conserva le rimozioni della prima',()=>{
  const data=new Map(),local={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}
  const older=docs.map(d=>({...d,prodotti:d.prodotti.filter(o=>!o.aggiornamento)}))
  const old=shopLibrary(older,local)
  const removed=byCode('439408001').id
  old.remove(removed)
  const next=shopLibrary(docs,local)
  assert.ok(!next.rows.some(o=>o.id===removed))
  assert.ok(next.rows.some(o=>o.code==='309000060.800'))
  next.remove(byCode('001308').id)
  const again=shopLibrary(docs,local)
  assert.ok(!again.rows.some(o=>o.code==='001308'||o.id===removed))
  assert.equal(again.rows.length,items.length-2)
})
test('Cappa · cambio grezzo, scasso sul condotto e DOMINO in costa sospendono le quote non valide',()=>{
  const e=generateModule('hood')
  const saved=configure(e,{builtin:{...e.q.builtin,checked:true}})
  assert.ok(readProject(saved.q).builtin.checked)
  assert.ok(!configure(saved,{w:610}).q.builtin.checked)
  assert.ok(!configure(saved,{t:19}).q.builtin.checked)
  assert.ok(!configure(saved,{article:null}).q.builtin.checked)
  const bad=[
    {builtin:{...saved.q.builtin,cutW:555},bottomFit:'between'},
    {builtin:{...saved.q.builtin,ventX:200}},
    {builtin:{...saved.q.builtin,cutW:590}}
  ]
  for(const patch of bad){
    const {q}=configure(saved,patch),m=design(q)
    assert.match(m.issues.join(' '),/scasso CA[12].*DOMINO G/)
    assert.equal(m.joints.length,0)
    assert.equal(m.mortises.length,0)
    assert.ok(!m.parts.some(o=>o.cutouts?.some(c=>c.checked)))
    const paper=drawingBook(q,m).filter(p=>p.cutStart!=null)
    assert.ok(paper.every(p=>pageSVG(p).includes('SCASSI SOSPESI')))
    assert.match(cutoutRows(m)[1].at(-1),/Sospesa/)
    valid(exportOBJ(m,'mortises'))
  }
  const {q}=configure(saved,{back:6,backMode:'groove',builtin:{...saved.q.builtin,front:25}})
  const m=design(q)
  assert.match(m.fitIssues.join(' '),/zona della schiena/)
  assert.equal(m.parts.find(o=>o.id==='B1').cutouts,undefined)
  assert.match(pageSVG(drawingBook(q,m,'B1')[0]),/SCASSO SOSPESO/)
  valid(exportOBJ(m,'assembly'))
})
test('Cucina · riconciliazione riferimenti base e dima, un solo apparecchio in distinta',()=>{
  const file=example(),sink=file.tops[0].cuts[0]
  delete sink.ref
  const inherited=assemble(file)
  assert.equal(kitchenUsage(inherited).length,7)
  assert.equal(inherited.model.devices.find(o=>o.id==='PT1-S1').ref.code,'902.021.26')
  const ref=productRef(byCode('303.151.74'))
  sink.ref=ref;sink.checked=true
  const wrong=assemble(file)
  assert.ok(wrong.model.fitIssues.some(s=>s.includes('base M01 è diversa')))
  const cart=kitchenUsage(wrong)
  assert.equal(cart.length,7)
  assert.ok(!cart.some(x=>x.ref.code==='902.021.26'))
  assert.equal(cart.find(x=>x.ref.code===ref.code).target,'PT1-S1')
  const page=batchDrawings(wrong).find(p=>p.piece.id==='PT1'&&p.cutStart===0)
  assert.match(pageSVG(page),/SCASSI SOSPESI/)
  assert.equal(page.piece.cutouts[0].checked,false)
  assert.equal(sink.checked,true)
  const fresh=example(),top=fresh.tops[0]
  top.cuts[0].x=1100
  assert.ok(assemble(fresh).model.fitIssues.some(s=>s.includes('sotto piano su M02')))
})

test('Shop · Adatti considera nicchie, numero dei frontali, ingombri e dime della composizione aperta',()=>{
  const file=workshopKitchen(items),ctx=assemble(file),p=newProject()
  const before=JSON.stringify(file)
  const rows=projectArticles(items,p,design(p),'',ctx)
  const applied=filterShop(rows,{used:true,suitable:true}).filter(o=>['appliance','tap','sink','hood'].includes(o.kind))
  assert.equal(applied.length,7)
  for(const o of applied)assert.ok(o.match.sites.length)
  const tap=structuredClone(byCode('105.073.05'))
  assert.deepEqual(kitchenMatch(tap,ctx),['PT1-S2'])
  tap.raw.incasso.spessore_max_mm=22
  assert.deepEqual(kitchenMatch(tap,ctx),[])
  const basin=structuredClone(byCode('902.021.26'))
  basin.raw.lavorazioni_montaggio.taglio_larghezza_mm=451
  assert.deepEqual(kitchenMatch(basin,ctx),[])
  const fridge=structuredClone(byCode('KIR81NSE0'))
  for(const key of [{frontale:'fixed'},{porte:2},{larghezza_min_mm:570},{profondita_min_mm:670}]){
    const other=structuredClone(fridge)
    Object.assign(other.raw.incasso,key)
    assert.deepEqual(kitchenMatch(other,ctx),[])
  }
  assert.equal(JSON.stringify(file),before)
})
test('Tagli HTML · ordine, fogli, quote provvisorie e caratteri speciali del progetto',()=>{
  const file=workshopKitchen(items)
  file.name='Legno & <test>'
  const ctx=assemble(file),html=kitchenSheets(ctx)
  assert.match(html,/Legno &amp; &lt;test&gt;/)
  assert.match(html,/Scassi provvisori/)
  assert.match(html,/PT1-S2/)
  assert.match(html,/Foglio 7 di 7/)
  assert.equal((html.match(/<article class=/g)||[]).length,(kitchenBook(ctx).match(/<article class=/g)||[]).length)
  assert.doesNotMatch(html,/<script|<test>|NaN|undefined/)
})
