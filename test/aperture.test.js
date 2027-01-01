import test from 'node:test'
import assert from 'node:assert/strict'
import init from 'manifold-3d'
import {readFileSync} from 'node:fs'
import {design,readProject,hardwareExample,depth} from '../src/mobile.js'
import {newProject} from './storico.js'
import {photoDraft} from '../src/bozza-foto.js'
import {openerExample,contentsExample} from '../src/esempi-quote.mjs'
import {assignSpace} from '../src/scelta-spazi.js'
import {changeFront,withoutDoors} from '../src/frontali-composizione.js'
import {frontLinks} from '../src/riferimenti-pezzi.js'
import {assemble,newKitchen,readKitchen,generateModule,configure} from '../src/cucina.js'
import {singleUnit,editContext} from '../src/quote-modello.js'
import {components,componentBoxes,componentEntries} from '../src/componenti.js'
import {removalDraft} from '../src/rimozione.js'
import {initialDetail,targets} from '../src/dettagli.js'
import {frontDefaults,projection} from '../src/posa.js'
import {openers,openerCatalogue,openerId,edgeBores,boreCount,openerOrders} from '../src/aperture.js'
import {openerDraft,openerRepair,firstOpener,openingDoors,matchingDoors} from '../src/progetto-aperture.js'
import {pressurePoint} from '../src/punto-apertura.js'
import {openerElevation,openerSection} from '../src/sezione-aperture.js'
import {hardwareRows,allPockets,hingeDefaults} from '../src/ferramenta.js'
import {machinedGeometry} from '../src/incastri.js'
import {setSolidKernel} from '../src/engine/detail-solids.js'
import {drawingBook,pageSVG} from '../src/tavole.js'
import {profileRows} from '../src/tavola-dettagli.js'
import {setRecess,recessDefaults} from '../src/prese.js'
import {evaluate} from '../src/assistente.js'
import {impact} from '../src/impatto.js'
import {readShop,shopLibrary,shopJSON,filterShop} from '../src/shop-dati.js'
import {catalogues} from '../scripts/catalogues.mjs'
import {assess,purchases,purchaseRows,usage} from '../src/shop-progetto.js'
import {sample3D} from '../src/shop3d.js'

const api=await init()
setSolidKernel(api)
const layout={sheets:[],unplaced:[]}
const cabinet=(doors=1,opts={})=>({...newProject(),w:500*doors,d:430,handle:'knob',t:18,bays:[{n:1,doors,levels:[]}],...opts})
const model=(p,i=0)=>{
  if(p.modules)return editContext({...assemble(p),file:p},i)
  const m=design(p)
  return editContext({units:[singleUnit(p,m)],model:m,file:p})
}
const by=(m,id)=>m.parts.find(o=>o.id===id)
const read=p=>readProject(JSON.parse(JSON.stringify(p)))
const spec=(product,edit={})=>({...initialDetail('opener','A1.1'),product,...edit})
function volume(m,id){
  const piece=by(m,id)
  const g=machinedGeometry(piece,piece.channel||m.groove,allPockets(m,id))
  const mesh=new api.Mesh({numProp:3,vertProperties:g.attributes.position.array,triVerts:Uint32Array.from(g.index.array)})
  const solid=new api.Manifold(mesh.merge())
  const n=solid.volume()
  solid.delete();g.dispose()
  return n
}

for(const [product,mm] of Object.entries({blum956:50,blum956a:76,hettichShort:50,hettichLong:70,salicePush:40})){
  test('Aperture · foro in costa, solido, sezione e CSV · '+product,()=>{
    const p=cabinet(1,{h:product==='blum956a'?1810:1010}),old=JSON.stringify(p)
    const s=spec(product,{place:'side',mount:'bore',y:330})
    const t=openerDraft(model(p),s),q=read(t.file),m=design(q)
    assert.equal(JSON.stringify(p),old)
    assert.deepEqual(t.poses,m.openers)
    assert.equal(m.openers[0].kind,'bore')
    assert.equal(m.openers[0].support,'F2')
    const o=by(m,'F2'),door=by(m,'A1.1'),bore=edgeBores(o)[0]
    assert.equal(door.handle,undefined)
    assert.equal(door.xyz[2],2.6)
    assert.equal(projection(q),20.6)
    assert.equal(q.d,p.d)
    assert.equal(depth(q),depth(p)-2.6)
    assert.equal(bore.d,10)
    assert.ok(Math.abs(bore.depth-mm)<1e-5)
    assert.equal(bore.other,door.id)
    assert.ok(Math.abs(door.xyz[1]+330-o.xyz[1]-bore.v)<1e-5)
    const blank=design({...q,d:q.d-2.6,details:undefined})
    const delta=volume(blank,'F2')-volume(m,'F2')
    assert.ok(Math.abs(delta-Math.PI*25*mm)<mm*.2,'Volume tolto '+delta)
    assert.equal(boreCount(m),m.holes.length+1)
    assert.equal(hardwareRows(m).length,2)
    assert.deepEqual(hardwareRows(m).at(-1).slice(8,10),['10',String(mm)])
    const rows=profileRows(m).slice(1)
    assert.equal(rows.filter(r=>r[0]==='F2').length,64)
    assert.ok(rows.some(r=>r[0]===door.id&&r[4]==='Montaggio'))
    assert.equal(rows[0][5],'Z')
    const sheets=drawingBook(q,m,'hardware')
    assert.equal(sheets.filter(v=>v.detail).length,2)
    assert.match(pageSVG(sheets.find(v=>v.piece===o)),new RegExp(openers[product].code))
    assert.ok(openerSection(openers[product],m.openers[0],door).includes('Ø10 × '+mm))
    assert.ok(openerElevation(q,m,door,m.openers,[door.id]).svg.includes('330 mm'))
  })
}

test('Aperture · l’esempio si riapre e la posa non avanza i prefori della basetta',()=>{
  const ex=openerExample()
  const file=JSON.parse(readFileSync(new URL('../Esempi/Ante a pressione.incastro.json',import.meta.url)))
  assert.deepEqual(file,ex)
  const q=read(file),p=read({...q,details:undefined}),old=design(p),m=design(q)
  assert.deepEqual(m.hinges.map(h=>h.mount),old.hinges.map(h=>h.mount))
  assert.deepEqual(m.hinges.map(h=>h.mount[2]),[-37,-37,-37,-37])
  assert.deepEqual(m.hinges.map(h=>h.cup[2]),[2.6,2.6,2.6,2.6])
  assert.equal(evaluate({q}).bores,m.holes.length+2)
  assert.deepEqual(edgeBores(by(m,'R1.1')).map(h=>h.other),['A1.1','A1.2'])
  const order=purchases(q,layout)
  assert.equal(order.list.length,1)
  assert.equal(order.list[0].qty,2)
  assert.equal(order.unknown,1)
  assert.deepEqual(order.list[0].targets,['A1.1','A1.2'])
  assert.deepEqual(purchaseRows(order)[1].slice(3,5),['956.1004','Galaxus CH'])
})
test('Aperture · codice e accessori Salice in distinta, prezzi dichiarati sul progetto',()=>{
  const q=openerDraft(model(cabinet(2)),spec('salicePush',{price:4.85}),true).file
  const bill=purchases(read(q),layout)
  assert.deepEqual(bill.list.map(r=>[r.code,r.qty]),[['DPMSNG',2],['DP38XX91',2]])
  assert.equal(bill.unknown,1)
  assert.equal(bill.total,9.7)
  const k=firstOpener(q,by(design(q),'A1.1'),'blum956')
  assert.equal(k.price,undefined)
  assert.equal(k.mount,'auto')
  assert.equal(k.play,2.6)
})

test('Shop · migra una sola volta, lascia inalterati i dati locali e le eliminazioni',async()=>{
  const existing=structuredClone(openerCatalogue().prodotti[0])
  existing.nome_modello='La mia scheda';existing.prezzo.con_iva_chf=6.9
  const key='incastro.shop.v1',files=new Map([[key,shopJSON(readShop([existing]))]])
  for(const name of ['fissaggi-2','tavoli-1','cucina-officina-1','minifix-1'])files.set(key+'.'+name,'1')
  const store={getItem:k=>files.get(k),setItem:(k,v)=>files.set(k,v)}
  const seed=await catalogues(),first=shopLibrary(seed,store)
  assert.equal(first.rows.length,7)
  assert.equal(first.rows.find(o=>o.id===existing.id).name,'La mia scheda')
  assert.equal(first.rows.find(o=>o.id===existing.id).cost,6.9)
  first.remove(openerId(openers.ikeaUtrusta))
  const next=shopLibrary(seed,store)
  assert.equal(next.rows.length,6)
  assert.equal(filterShop(next.rows,{kind:'opener',query:'Ikea'}).length,1)
  assert.equal(filterShop(next.rows,{kind:'opener',query:'9089632'}).length,1)
  assert.equal(filterShop(next.rows,{kind:'opener',query:'TIP-ON'}).length,2)
  next.restore()
  assert.equal(next.rows.filter(r=>r.kind==='opener').length,7)
  assert.equal(next.rows.find(o=>o.id===existing.id).cost,6.9)
})
test('IKEA · una confezione serve due ante, anche su moduli diversi',()=>{
  const f=newKitchen()
  const block=()=>({...generateModule('custom'),q:cabinet()})
  f.modules=[block(),block(),block()]
  const s=spec('ikeaUtrusta',{play:3,price:8})
  for(const [i,n] of [1,1,2].entries()){
    const before=model(f,i),draft=openerDraft(before,s)
    assert.equal(draft.unit.q.d,433)
    assert.equal(depth(draft.unit.q),depth(before.unit.q))
    assert.equal(draft.result.conflicts.length,0)
    const result=assemble(readKitchen(draft.file)),bill=purchases(null,layout,result)
    assert.equal(bill.list[0].targets.length,i+1)
    assert.equal(bill.list[0].qty,n)
    assert.equal(bill.total,n*8)
    assert.equal(boreCount(result.model),0)
    const item=openerId(openers.ikeaUtrusta)
    assert.equal(usage(newProject(),design(newProject()),[],result).get(item).length,i+1)
    Object.assign(f,draft.file)
  }
  const cost=evaluate({q:f.modules[0].q})
  assert.equal(cost.prices.extras,8)
})

test('Blum · per le due ante a filo usa la versione lunga e un supporto se manca il ripiano',()=>{
  const q=cabinet(2)
  Object.assign(q.bays[0],{fronts:{...frontDefaults(),door:'inset'},n:0})
  const src=model(q),door=openingDoors(src.unit.model)[0]
  assert.equal(firstOpener(q,door).product,'blum956a')
  assert.throws(()=>openerDraft(src,spec('blum956')),/956A lungo/)
  assert.throws(()=>openerDraft(src,spec('blum956a',{mount:'bore'})),/Nessun appoggio/)
  const trial=openerDraft(src,firstOpener(q,door),true)
  const {model:m}=trial.unit
  assert.equal(depth(trial.file),depth(q))
  assert.equal(projection(trial.file),0)
  assert.equal(trial.poses.length,2)
  assert.deepEqual(trial.poses.map(v=>v.kind),['adapter','adapter'])
  assert.deepEqual(openerOrders([trial.unit]).map(r=>[r.code,r.qty]),[['956A1004',2],['956A1201',2]])
  assert.equal(edgeBores(by(m,'C1')).length,0)
  assert.ok(profileRows(m).slice(1).every(row=>row[4]==='Montaggio'))
  assert.match(openerSection(openers.blum956a,trial.poses[0],door,true),/38 mm/)
})
test('Luce dietro il fronte · ripiano interno, contropiastra e secondo battente',()=>{
  const q=cabinet(2)
  q.bays[0].fronts={...frontDefaults(),door:'inset'}
  const trial=openerDraft(model(q),spec('blum956a',{mount:'bore',place:'shelf'}),true)
  assert.equal(trial.poses[0].support,'R1.1')
  const shelf=by(trial.unit.model,'R1.1')
  assert.ok(Math.abs(shelf.xyz[2]+shelf.size[2]+q.t+2.6)<1e-5)
  const second=openerDraft(model(trial.file),spec('ikeaUtrusta',{target:'A1.2',play:3.1}))
  assert.deepEqual(second.aligned,['A1.1'])
  assert.deepEqual(second.file.details.map(s=>s.play),[3.1,3.1])
  assert.deepEqual(second.file.details.map(s=>s.product),['blum956a','ikeaUtrusta'])
  assert.equal(second.unit.model.openers[0].play,3.1)
  assert.equal(second.unit.model.openers[0].kind,'bore')
  const revised=read(second.file)
  assert.throws(()=>openerDraft(model(revised),spec('ikeaUtrusta',{target:'A1.2',play:2})),/almeno 2,6/)
})
test('Blum · selezione in altezza anche senza cerniere configurate',()=>{
  for(const height of [1299,1300,1301]){
    const q=cabinet(1,{h:height+64})
    const ctx=model(q),door=openingDoors(ctx.unit.model)[0]
    assert.equal(door.size[1],height)
    assert.equal(firstOpener(q,door).product,height>1300?'blum956a':'blum956')
    if(height>=1300)assert.ok(openerDraft(ctx,spec('blum956a')))
    if(height<=1300)assert.ok(openerDraft(ctx,spec('blum956')))
    if(height>1300)assert.throws(()=>openerDraft(ctx,spec('blum956')),/956A/)
    if(height<1300)assert.throws(()=>openerDraft(ctx,spec('blum956a')),/956 corto/)
  }
})
test('Hettich · battuta, innesco e gioco del progetto sono verifiche distinte',()=>{
  const q=cabinet(),ctx=model(q)
  assert.throws(()=>openerDraft(ctx,spec('hettichLong',{play:1.4})),/azionamento/)
  assert.throws(()=>openerDraft(ctx,spec('hettichLong',{mount:'plate'})),/foro in costa/)
  q.bays[0].fronts={...frontDefaults(),door:'inset'}
  assert.throws(()=>openerDraft(model(q),spec('hettichShort')),/sormonto totale/)
  const other=newProject()
  other.bays[1].doors=1
  assert.throws(()=>openerDraft(model(other),spec('hettichShort',{target:'A2.1'})),/sormonto totale/)
})
test('IKEA · riferimenti da dima, verifica dei formati e dei ripiani centrali',()=>{
  for(const product of ['ikeaUtrusta','ikeaKomplement']){
    const q=cabinet(2),c=model(q)
    const result=openerDraft(c,spec(product),true)
    const m=result.unit.model
    assert.deepEqual(m.openers.map(v=>v.support),['R1.1','R1.1'])
    assert.equal(boreCount(m),0)
    assert.equal(hardwareRows(m).length,1)
    assert.equal(profileRows(m).length,5)
    assert.ok(profileRows(m).slice(1).every(row=>row[4]==='Montaggio'))
    assert.throws(()=>openerDraft(c,spec(product,{mount:'bore'})),/dima/)
    q.bays[0].n=0
    if(product==='ikeaKomplement')assert.throws(()=>openerDraft(model(q),spec(product),true),/ripiano centrale/)
  }
  assert.throws(()=>openerDraft(model(cabinet(1,{w:250})),spec('ikeaKomplement')),/PAX/)
})
test('Interferenza con l’asta · fallisce la prova senza sospendere le lavorazioni valide del progetto',()=>{
  const q=cabinet()
  q.details=[{...initialDetail('rail','V1.1'),y:120,offset:28}]
  const c=model(q),s=spec('blum956',{y:136,place:'side',mount:'bore'})
  assert.throws(()=>openerDraft(c,s),/F2.*Traverso/)
  assert.equal(c.unit.model.detailIssue,undefined)
  const conflict=design({...q,details:[...q.details,s]})
  assert.ok(conflict.detailIssue)
  assert.throws(()=>hardwareRows(conflict),/Dettagli sospesi/)
  assert.throws(()=>profileRows(conflict),/Dettagli sospesi/)
  const pass=openerDraft(c,{...s,y:180})
  assert.equal(pass.file.details.length,2)
  assert.equal(pass.poses[0].support,'F2')
})

test('Posa automatica · evita la mortasa, la scelta esplicita mantiene l’errore sul fianco',()=>{
  const q=cabinet(1,{h:1364}),ctx=model(q)
  const trial=openerDraft(ctx,spec('blum956'))
  assert.match(trial.poses[0].avoided,/F2.*J6/)
  assert.equal(trial.poses[0].support,'R1.1')
  assert.throws(()=>openerDraft(ctx,spec('blum956',{place:'side'})),/F2.*J6/)
})
test('Componenti · solo un inserto, il suo supporto o la coppia di ante',()=>{
  const q=openerExample(),ctx=model(q)
  const list=components(ctx.unit).filter(row=>row.kind==='opener')
  assert.equal(list.length,2)
  assert.ok(componentEntries([ctx.unit]).some(e=>e.title.includes('956.1004')))
  const d=removalDraft(ctx,list[0].key),m=d.unit.model
  assert.deepEqual(m.openers.map(p=>p.target),['A1.2'])
  assert.deepEqual(m.parts.flatMap(edgeBores).map(h=>h.other),['A1.2'])
  assert.equal(purchases(read(d.file),layout).list[0].qty,1)
  const data=impact(ctx,d)
  assert.equal(data.before.holes-data.after.holes,1)
  assert.equal(data.after.holes,evaluate({q:d.file}).bores)
  assert.equal(data.delta.bores,1)
  assert.equal(data.delta.cuts,0)
  const moved=removalDraft(ctx,'R1.1')
  assert.equal(moved.unit.model.openers.length,2)
  assert.equal(moved.notes.filter(s=>s.includes('riposizionata da R1.1')).length,2)
  assert.equal(moved.unit.model.parts.flatMap(edgeBores).length,2)
  const bare=removalDraft(ctx,'doors:0.0')
  assert.equal(bare.unit.model.openers,undefined)
  assert.equal(purchases(bare.file,layout).list.length,0)
  assert.equal(q.details.length,2)
})

test('Componenti · solo ante battenti e nessun cambio implicito alla presa condivisa',()=>{
  const ex=hardwareExample(),old=model(ex),m=old.unit.model
  assert.ok(openingDoors(m).every(o=>o.role==='door'))
  assert.ok(targets(m,spec('blum956')).every(([id])=>id[0]==='A'))
  assert.equal(matchingDoors(m,by(m,'A2.1')).length,2)
  assert.throws(()=>openerDraft(old,spec('blum956',{target:'CF1.1'})),/battente/)
  const q=cabinet(2)
  q.details=[initialDetail('circle','A1.1|A1.2')]
  const ctx=model(q)
  assert.throws(()=>openerDraft(ctx,spec('blum956')),/coppia/)
  const change=openerDraft(ctx,spec('blum956'),true)
  assert.equal(change.replaced.length,1)
  assert.equal(change.file.details.length,2)
  assert.ok(change.file.details.every(s=>s.id==='opener'))
  assert.equal(q.details[0].id,'circle')
})
test('Presa generale · una sola anta esclusa e ripristino quando si rimuove l’apertura',()=>{
  const q=cabinet(2)
  setRecess(q,recessDefaults('round'))
  const trial=openerDraft(model(q),spec('ikeaUtrusta'))
  assert.ok(by(trial.unit.model,'A1.2').recess)
  assert.ok(!by(trial.unit.model,'A1.1').recess)
  const back=openerDraft(model(trial.file),trial.file.details[0],false,true)
  assert.equal(back.unit.model.openers,undefined)
  assert.ok(by(back.unit.model,'A1.1').recess.through)
  assert.deepEqual(read(q),back.file)
})
test('MCP · i supporti dello stesso pannello condiviso restano distinti',()=>{
  let f=photoDraft({width:1182,height:1490,depth:520,thickness:18,grip:'none',
    finish:'birch',fastening:'domino',fullTop:true,
    modules:[0,582].map((x,i)=>({x,y:0,w:600,h:1490,clear:[],fronts:i?'R':'L',backs:[]}))})
  for(const i of [0,1]){
    const ctx=model(f,i),s=firstOpener(ctx.unit.q,openingDoors(ctx.unit.model)[0])
    assert.equal(s.product,'blum956a')
    f=readKitchen(openerDraft(ctx,s).file)
  }
  const scene=assemble(f)
  assert.equal(scene.model.detailIssue,undefined)
  const items=scene.units.map(u=>components(u).find(r=>r.kind==='opener'))
  assert.ok(items[0].world.every(id=>!items[1].world.includes(id)))
  for(const r of items)assert.ok(componentBoxes(scene.model,new Set(r.world)).length>=3)
  const order=purchases(null,layout,scene)
  assert.equal(order.list.find(r=>r.code==='956A1004').qty,2)
  assert.equal(order.list.find(r=>r.code==='956A1201').qty,2)
  for(const i of [0,1]){
    const restored=removalDraft(model(f,i),items[i].key)
    assert.equal(restored.result.conflicts.length,0)
    assert.equal(restored.result.units[1-i].model.openers[0].product,'blum956a')
    assert.equal(purchases(null,layout,restored.result).list[0].qty,1)
  }
})
test('Riferimento in 3D · segue il battente anche sul modulo rivolto al retro',()=>{
  const trial=openerDraft(model(cabinet()),spec('blum956'))
  const pose=trial.poses[0]
  const world={...by(trial.unit.model,'A1.1'),xyz:[100,240,-330],id:'M05-A1.1',turned:true}
  const frame={model:{parts:[world]},point:(pt,id)=>[...pt,id]}
  const pt=pressurePoint(frame,{id:'M05'},pose)
  assert.deepEqual(pt,[100+world.size[0]-pose.dx,240+pose.dy,-330,world.id])
})
test('Shop · gli articoli hanno un codice e una forma selezionabile, senza caricare risorse esterne',()=>{
  const stock=readShop([openerCatalogue()]),q=cabinet()
  assert.equal(new Set(stock.map(x=>x.maker)).size,4)
  for(const a of stock){
    assert.ok(a.raw.url_prodotto.startsWith('https://'))
    assert.ok(!a.raw.url_prodotto.includes('utm_'))
    assert.equal(a.cost,null)
    assert.ok(sample3D(a).children.length>=3)
    const p=a.code==='956A1004'?{...q,h:1800}:q
    assert.ok(assess(a,p,design(p)).ok)
    assert.ok(!assess(a,newProject(),design(newProject())).ok)
  }
})
test('Salvataggio · catalogo chiuso di prodotti, campi e quantità validati',()=>{
  for(const edit of [{price:-1},{product:'ignoto'},{mount:'vite'},{place:'AC1'},{y:-1},{play:-1},{play:11},{offset:4}]){
    const q={...cabinet(),details:[spec('blum956',edit)]}
    assert.throws(()=>read(q))
  }
  const q=cabinet()
  q.details=[spec('blum956'),spec('ikeaUtrusta')]
  assert.match(design(q).detailIssue,/già/)
  q.details=[spec('blum956'),initialDetail('hole','A1.1')]
  assert.match(design(q).detailIssue,/già/)
})

test('Rimuovi tutte le ante · libera le sedi, conserva la cassa, le aste e le mensole',()=>{
  const trial=openerDraft(model(contentsExample()),spec('blum956a'),true)
  const before=trial.file,old=trial.unit
  const pasted=withoutDoors(before),u=model(readKitchen(pasted)).unit
  assert.equal(u.q.bays[0].doors,0)
  assert.equal(u.model.D,old.model.D)
  assert.equal(u.model.detailIssue,undefined)
  assert.deepEqual(u.q.details,old.q.details.slice(0,2))
  assert.equal(u.q.details[0].id,'ceilingRail')
  assert.equal(u.model.parts.filter(o=>o.detailSource?.variant==='sideShelves').length,3)
  assert.equal(u.model.parts.flatMap(edgeBores).length,0)
  assert.equal(openerOrders([u]).length,0)
  assert.equal(before.modules[0].q.details.length,4)
  assert.equal(before.modules[0].q.bays[0].doors,2)
})
test('Vani · il battente che conserva la cerniera eredita il proprio meccanismo',()=>{
  for(const hand of ['sx','dx']){
    const q=cabinet(2,{bays:[{n:0,levels:[],doors:2,hand}],
      details:[spec('blum956'),spec('ikeaUtrusta',{target:'A1.2',play:2.6})]})
    for(const next of [changeFront(q,0,0,'type','single'),assignSpace(q,0,0,'single')]){
      assert.equal(next.details.length,1)
      assert.equal(next.details[0].target,'A1.1')
      assert.equal(next.details[0].product,hand==='sx'?'blum956':'ikeaUtrusta')
      assert.equal(design(read(next)).detailIssue,undefined)
      const pair=changeFront(next,0,0,'type','double')
      assert.equal(pair.details[0].target,hand==='sx'?'A1.1':'A1.2')
      assert.equal(pair.details.length,1)
    }
    assert.equal(assignSpace(q,0,0,'open').details,undefined)
    const entry={...generateModule('custom'),q}
    const cleared=configure(entry,{doors:0})
    assert.equal(cleared.q.details,undefined)
    assert.equal(design(cleared.q).D,design(q).D)
    assert.equal(q.details.length,2)
  }
})
test('Cambio di spazio · la presa di un’anta superiore mantiene il riferimento passando ai codici per piano',()=>{
  const q=cabinet(1,{bays:[{n:1,levels:[],doors:1}],details:[spec('blum956')]})
  const next=assignSpace(q,0,0,'open')
  assert.equal(next.details[0].target,'A1.11')
  assert.equal(design(read(next)).openers[0].target,'A1.11')
  assert.equal(q.details[0].target,'A1.1')
  const empty=assignSpace(next,0,1,'open')
  assert.equal(empty.details,undefined)
})
test('Riduzione della pila · rimuove il foro del frontale ritirato e non ricicla il fondello di un cassetto coperto',()=>{
  const stack=count=>({count,heights:[]})
  const q=cabinet(0,{w:560,bays:[{n:0,levels:[],doors:0,drawers:stack(3)}],
    details:[1,2,3].map(n=>initialDetail('hole','CF1.'+n)),matching:{ids:['CF1.1','CF1.3']}})
  const next=structuredClone(q)
  next.bays[0].drawers={...stack(2),covers:[[0,1]]}
  frontLinks(q,next,0)
  assert.deepEqual(next.details.map(s=>s.target),['CF1.1'])
  assert.deepEqual(next.matching.ids,['CF1.1'])
  assert.equal(q.details.length,3)
})

test('Posa occupata · punto correggibile, foro sospeso e alternativa controllata sullo stesso supporto',()=>{
  for(const [place,h,t,n,key] of [['side',1364,18,1,'y'],['top',1100,20,2,'offset']]){
    const q=cabinet(1,{h,t,bays:[{n,doors:1,levels:[]}]}),ctx=model(q),s=spec('blum956',{place})
    const original=structuredClone(q),m=design({...q,details:[s]})
    assert.match(m.detailIssue,/interferisce/)
    assert.equal(m.parts.flatMap(edgeBores).length,0)
    assert.equal(m.openerSpot.key,key)
    assert.ok(openerElevation(q,m,by(m,s.target),[m.openerSpot],[s.target]).svg.includes('op-failed'))
    assert.throws(()=>openerDraft(ctx,s),err=>err.openerSpot?.key===key)
    const repair=openerRepair(ctx,s,false,m.openerSpot)
    const {poses,unit}=openerDraft(ctx,repair.adjusted)
    assert.notEqual(repair.value,m.openerSpot.value)
    assert.equal(poses[0].support,m.openerSpot.support)
    assert.equal(poses[0].place,place)
    assert.equal(unit.model.parts.flatMap(edgeBores).length,1)
    assert.deepEqual(q,original)
  }
})
