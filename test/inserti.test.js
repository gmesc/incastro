import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Group,Matrix4,Vector3} from 'three'
import {compareFixing,families,useFor,unitCount,panelTrials} from '../src/fissaggi.js'
import {fastenerRows} from '../src/fissaggi-confronto.js'
import {readShop,filterShop} from '../src/shop-dati.js'
import {hardwareRows,allPockets} from '../src/ferramenta.js'
import {stripSVG,drillStrips} from '../src/riscontri.js'
import {sectionAt} from '../src/sezione.js'
import {machinedGeometry} from '../src/incastri.js'
import {cutFeature,sectionFrame,onCap} from '../src/viste.js'
import {associate} from '../src/shop-progetto.js'
import {seatProject} from '../src/sedi.js'
import {insertSpec,insertFaces,readInserts} from '../src/inserti.js'
import {hardwareExample,design,readProject} from '../src/mobile.js'
import {previewContext} from '../src/strumenti.js'
import {generateModule,assemble,readKitchen,batchDrawings} from '../src/cucina.js'
import {fittingFrame} from '../src/movimento3d.js'
import {installedMap,installations} from '../src/shop-montaggi.js'
import {motions,hardwareMeshes} from '../src/ferramenta3d.js'
import {drawingBook,pageSVG} from '../src/tavole.js'
import {production} from '../src/processo.js'
import {replacementTargets,replacements} from '../src/alternative.js'
const rows=readShop(readFileSync(new URL('../Cataloghi/inserti-metrici.json',import.meta.url),'utf8'))
const item=rows.find(a=>a.code==='439408001')
const seat={part:'F1',side:'dx',d:7,depth:10,u:125,v:200}
const points=[['F1','dx'],['F1','sx'],['C1','upper'],['B1','under'],['CF1.2','innerFace'],['A2.1','inside'],['A2.2','inside']].map(([part,side],i)=>({...seat,part,side,u:102+i*18,v:95}))
const place=()=>seatProject(hardwareExample(),item,points).q
const near=(a,b)=>assert.ok(a.distanceTo(b)<.0001)

test('Inserti · articolo, preforo e centro documentati, intervallo e filettatura verificati',()=>{
  const spec=insertSpec(item)
  assert.deepEqual(spec,{thread:'M4',body:8,length:8,min:7,max:7,limit:10,pack:1})
  const value={...spec,seats:[seat]}
  assert.deepEqual(readInserts(value),value)
  for(const bad of [{seats:[]},{seats:Array(121).fill(seat)},{length:0},{thread:'M8'},{pack:0},{thread:'M-5'}])assert.throws(()=>readInserts({...value,...bad}))
  for(const bad of [{side:'rear'},{part:'**'},{part:'CF4.'},{d:6.9},{d:8},{depth:9.9},{u:-1},{v:NaN}])assert.throws(()=>readInserts({...value,seats:[{...seat,...bad}]}))
  assert.throws(()=>insertSpec(rows.find(a=>a.raw.famiglia==='tNut')),/bussola/)
  const incomplete=rows.find(a=>a.code==='10779551')
  assert.throws(()=>seatProject(hardwareExample(),incomplete,[seat]),/diametro esterno/)
})
test('Inserti · stessi assi su entrambi i versi, anta destra, frontale e piano di lavorazione',()=>{
  const q=readProject(JSON.parse(JSON.stringify(place()))),m=design(q)
  assert.equal(q.fittings[0].qty,7)
  assert.ok(!insertFaces(m.parts.find(o=>o.id==='S1')).length)
  const holes=m.holes.filter(h=>h.kind==='threaded')
  assert.deepEqual(holes.map(h=>h.point),[[19,194,-102],[0,194,-120],[157,840,-95],[156,80,-95],[176,469,0],[751.5,177,0],[1288,177,0]])
  assert.deepEqual(holes.map(h=>[h.u,h.v,h.side,h.d,h.depth]),points.map(h=>[h.u,h.v,h.side,h.d,h.depth]))
  assert.deepEqual(holes.map(h=>[h.axis,h.sign]),[[0,-1],[0,1],[1,-1],[1,1],[2,1],[2,1],[2,1]])
  const pages=drawingBook(q,m,'hardware')
  for(const h of holes){
    const page=pages.find(o=>o.holes.some(q=>q.id===h.id))
    assert.equal(page.face.side,h.side)
    const printable=pageSVG(page)
    assert.match(printable,/439408001/)
    assert.match(printable,/Ø indica il preforo/)
    assert.doesNotMatch(printable,/undefined|NaN|Infinity/)
  }
  const ops=production(previewContext(q)).current.ops.filter(j=>j.detail.includes(item.code))
  assert.equal(ops.length,7)
  assert.ok(ops.every(o=>o.setup==='Punta Ø 7 · prof. 10'&&!o.detail.includes('innerFace')))
})
test('Inserti · il corpo esterno non può incontrare fori, DOMINO, scassi, scanalature o bordi',()=>{
  const p=hardwareExample(),m=design(p),f=m.parts[0]
  const check=(bad,re)=>assert.throws(()=>seatProject(p,item,[{...seat,...bad}]),re)
  check({depth:19},/cieco/)
  check({u:4},/bordo/)
  check({part:'F12'},/Pannello/)
  check({side:'upper'},/faccia/)
  check({u:50,v:m.byPart.F1[0].point[1]-f.xyz[1]},/DOMINO/)
  check({u:m.groove.innerD+1},/scanalatura/)
  const cup=m.holes.find(o=>o.kind==='cup')
  check({part:cup.part,side:cup.side,u:cup.u,v:cup.v},/incontrano/)
  for(const b of [{...seat,u:seat.u+7.8},{...seat,side:'sx'}])
    assert.throws(()=>seatProject(p,item,[seat,b]),/incontrano/)
  const {q:hood}=generateModule('hood')
  const o=design(hood).parts.find(o=>o.id==='C1')
  const {x:u,y:v}=o.cutouts[0]
  assert.throws(()=>seatProject(hood,item,[{...seat,part:o.id,side:'upper',u,v}]),/scasso/)
  assert.deepEqual(design(p).holes,m.holes)
})
test('Inserti · il modello conserva le sedi dopo la variazione delle quantità e permette di rimuoverle',()=>{
  const q=place()
  const a=associate(q,item,2)
  assert.equal(a.fittings.length,1)
  assert.equal(a.fittings[0].inserts.seats.length,7)
  assert.ok(design(a).hardwareWarnings.some(s=>s.includes('Quantità')))
  const b=seatProject(a,item,[])
  assert.equal(b.q.fittings[0].qty,2)
  assert.equal(b.q.fittings[0].inserts,undefined)
  assert.ok(!design(b.q).holes.some(o=>o.kind==='threaded'))
  const changed=structuredClone(q);changed.fittings[0].inserts.seats[0].part='B83'
  assert.match(design(changed).hardwareIssues.join(' '),/faccia non disponibili/)
})
test('Inserti · il corpo cavo e la vista di dettaglio seguono il cassetto e la rotazione delle ante',()=>{
  const p=place(),m=design(p),mount=installations(p,m,[]).find(a=>a.id===item.id)
  const root=new Group(),map=installedMap([mount])
  const pose=hardwareMeshes(root,m,new Map(),false,map,mount)
  assert.equal(mount.places.length,7)
  for(const t of [0,.36,.75,1]){
    const moves=motions(m,t)
    pose(moves)
    for(const o of mount.places){
      const h=o.holes[0],tr=moves.get(o.part)||new Matrix4(),axis=new Vector3().setComponent(h.axis,h.sign)
      const center=new Vector3(...h.point).addScaledVector(axis,h.length/2).applyMatrix4(tr)
      const frame=fittingFrame(root,m,mount,o,t,moves)
      near(center,frame.center)
      assert.ok(frame.eye.dot(axis.transformDirection(tr))<-.75)
      const mesh=root.children.find(mesh=>mesh.userData.hardware?.some(r=>r.hole===h.id))
      const i=mesh.userData.hardware.findIndex(r=>r.hole===h.id)
      const mat=new Matrix4()
      mesh.getMatrixAt(i,mat)
      near(center,new Vector3().setFromMatrixPosition(mat))
    }
  }
})
test('Inserti · la sostituzione mantiene le sedi solo con misure compatibili e preforo documentato',()=>{
  const ctx=previewContext(place())
  const variant=structuredClone(item);variant.id='VARIANTE-CORTA';variant.code='PROVA'
  const choice=replacementTargets(ctx).find(o=>o.line?.id===item.id)
  const res=()=>replacements(ctx,choice,[item,variant])[0]
  assert.deepEqual(res().next.fittings[0].inserts.seats,points)
  variant.raw.lavorazioni_montaggio.preforo_min_mm=7.1
  assert.equal(res().next,undefined)
  variant.raw.lavorazioni_montaggio={}
  assert.equal(res().next,undefined)
})
test('Inserti · salvataggio e tavole di una composizione con più moduli',()=>{
  const unit=generateModule('base')
  unit.q=seatProject(unit.q,item,[seat]).q
  const file=readKitchen({format:'incastro-cucina',version:1,name:'Prova',level:1440,modules:[unit,structuredClone(unit)]})
  const result=assemble(file)
  const rows=result.model.holes.filter(o=>o.kind==='threaded')
  assert.deepEqual(rows.map(h=>h.group),['M01-IT1.1','M02-IT1.1'])
  assert.equal(rows[1].point[0]-rows[0].point[0],unit.q.w)
  const pages=batchDrawings(result).filter(o=>o.holes?.some(h=>h.kind==='threaded'))
  assert.equal(pages.length,2)
  for(const page of pages){
    assert.equal(page.holes.find(o=>o.kind==='threaded').other,item.code)
    assert.ok(!pageSVG(page).includes('M01-'+item.code))
  }
})
test('Inserti · preforo specifico per legno duro e tenero, con controllo della svasatura',()=>{
  const a=rows.find(r=>r.code==='309000060.800')
  const q=hardwareExample()
  const value={...seat,wood:'hard',d:7.8,depth:17,flare:11.5}
  const check=(data)=>seatProject(q,a,[{...value,...data}])
  assert.throws(()=>check({wood:''}),/supporto/)
  assert.throws(()=>check({d:7.6}),/diametro/)
  assert.throws(()=>check({flare:12.1}),/svasatura/)
  assert.throws(()=>check({u:5.6}),/bordo/)
  assert.throws(()=>check({depth:16.9}),/profondità/)
  assert.throws(()=>check({wood:'soft',d:7.5}),/diametro/)
  assert.doesNotThrow(()=>check({wood:'soft',d:7.6}))
  const data=readProject(check({}).q)
  assert.deepEqual(data.fittings[0].inserts.seats[0],value)
  const ctx=previewContext(data),m=ctx.model,h=m.holes.at(-1),piece=m.parts.find(o=>o.id==='F1')
  const order=production(ctx).current.ops.filter(o=>o.detail.includes(a.code))
  assert.equal(order.length,2)
  assert.ok(order[1].deps.includes(order[0].id))
  assert.match(order[0].setup,/Punta Ø 7,8/)
  assert.match(order[1].setup,/Svasatura 90° · Ø 11,5/)
  const csv=hardwareRows(m)
  assert.ok(csv.every(row=>row.length===csv[0].length))
  assert.deepEqual(csv.at(-1).slice(8,12),['7,8','17','11,5','Duro'])
  const paper=pageSVG(drawingBook(data,m,'hardware').find(o=>o.holes.some(t=>t.id===h.id)))
  assert.match(paper,/Sv. 90°/)
  assert.match(paper,/11,5/)
  assert.match(stripSVG(drillStrips(data,m,piece).find(o=>o.group===h.group)),/svasatura a 90° Ø 11,5/)
  const axis=sectionFrame(data,m,'side')
  const width=v=>Math.max(...cutFeature(h,axis,v).map(p=>p[3]-p[1]))
  assert.ok(width(18.95)>11.3&&width(16)<7.9)
  const plane=sectionAt(m,h.u).pieces.find(g=>g.part===piece)
  assert.equal(onCap(plane,18.9,h.point[1]+5),false)
  assert.equal(onCap(plane,16,h.point[1]+5),true)
  const g=machinedGeometry(piece,m.groove,allPockets(m,piece.id))
  const array=g.attributes.position
  const vertex=(x,y,z)=>Array.from({length:array.count},(_,i)=>new Vector3().fromBufferAttribute(array,i)).some(v=>v.distanceTo(new Vector3(x,y,z))<.001)
  const y=h.v-piece.size[1]/2,z=piece.size[2]/2-h.u
  assert.ok(vertex(9.5,y+5.75,z))
  assert.ok(vertex(9.5-1.85,y+3.9,z))
  assert.ok(vertex(9.5-17,y+3.9,z))
  g.dispose()
})
test('Tipo A · senza indicazione di profondità nessun automatismo SKD viene applicato',()=>{
  const a=rows.find(r=>r.code==='001308')
  const s=insertSpec(a)
  assert.equal(s.min,5);assert.equal(s.limit,0)
  assert.throws(()=>seatProject(hardwareExample(),a,[{...seat,d:5,depth:0}]),/profondità/)
})

test('Shop · confronto dei fissaggi per spessore, confezione e prezzo senza dedurre prefori mancanti',()=>{
  assert.deepEqual(Object.keys(useFor).sort(),Object.keys(families).sort())
  const pack={...item,cost:5.05,unit:'4 pezzi'}
  const result=compareFixing(pack,18,9)
  assert.equal(result.rest,8)
  assert.equal(result.packs,3)
  assert.equal(result.total,15.15)
  assert.deepEqual(result.flags,[])
  assert.deepEqual(compareFixing(pack,10,1).flags,['Fondo raggiunto'])
  const manual=rows.find(o=>o.raw.specifiche_tecniche.serie==='A')
  assert.equal(compareFixing(manual,18,1).rest,null)
  assert.equal(compareFixing(item,18,1).total,null)
  for(const pair of [[0,1],[-1,1],[1,0],[1,2.5],[NaN,2]])assert.throws(()=>compareFixing(item,...pair))
  const list=filterShop(rows,{query:'inserti filettati',pitch:'M6'})
  assert.ok(list.length>2)
  assert.ok(list.every(r=>r.raw.famiglia==='insert'&&r.raw.specifiche_tecniche.filetto_interno==='M6'))
  const [head,...data]=fastenerRows(rows,18,5)
  assert.equal(data.length,rows.length)
  for(const [i,line] of data.entries()){
    assert.equal(line.length,head.length)
    assert.equal(line[head.indexOf('Confezioni')],Math.ceil(5/unitCount(rows[i])))
    assert.match(line[head.indexOf('Riferimento')],/^https:/)
    assert.doesNotMatch(line.join(' '),/NaN|undefined|Infinity/)
  }
  const v=data.find(o=>o[2]===manual.code)
  assert.equal(v[head.indexOf('Residuo max mm')],'')
  assert.equal(v[head.indexOf('Profondità min mm')],'')
})

test('Inserti · confezioni CH e prove per materiale sempre separate dalla dima',()=>{
  const art=rows.find(a=>a.code==='420615001')
  const r=compareFixing(art,18,11)
  assert.equal(art.seller,'Werchzueglade')
  assert.deepEqual([r.rest,r.packs,r.n,r.total],[1,2,10,20.8])
  assert.equal(panelTrials(art,'MDF',19)[0].preforo_mm,10)
  assert.equal(panelTrials(art,'MDF',18).length,0)
  assert.equal(panelTrials(art,'Multistrato di betulla',15)[0].blind,false)
  const other=rows.find(a=>a.code==='439618001')
  const spec=insertSpec(other)
  assert.ok(panelTrials(other,'MDF',22)[0].different)
  assert.equal(spec.min,10)
  assert.equal(rows.flatMap(a=>panelTrials(a)).length,50)
  const list=rows.filter(a=>a.seller==='Werchzueglade')
  assert.equal(list.length,12)
  for(const a of list){
    assert.ok(unitCount(a)>1&&a.cost>0)
    assert.match(a.raw.scheda_produttore,/^https:\/\/www\.rampa\.com\//)
  }
  const csv=fastenerRows([art],19,11,'MDF')[1].join(';')
  assert.match(csv,/MDF 19 mm/)
  assert.doesNotMatch(csv,/Truciolare/)
})
