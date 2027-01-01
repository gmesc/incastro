import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3} from 'three'
import {readProject,design,stockOf,hardwareExample,insetExample,concealedExample} from '../src/mobile.js'
import {newProject} from './storico.js'
import {newKitchen,assemble,readKitchen} from '../src/cucina.js'
import {setHanging} from '../src/sospensioni.js'
import {setFinish,materialSummary,grainSummary,palette,plyCount} from '../src/finiture.js'
import {readShop,itemOf,shopJSON,shopLibrary,makersOf,filterShop,webAddress} from '../src/shop-dati.js'
import {assess,associate,unlink,proposeBoard,hardwareDraft,cupPattern,firstScrew,orderQty,purchases,purchaseRows} from '../src/shop-progetto.js'
import {projectArticles} from '../src/shop.js'
import {specs} from '../src/shop-schede.js'
import {sample3D} from '../src/shop3d.js'
import {camCatalogue} from '../src/eccentrici.js'
import {fastenerInfo} from '../src/fissaggi.js'
import {plan} from '../src/tagli.js'
import {evaluate,materialBalance} from '../src/assistente.js'
import {sawWork} from '../src/seghe.js'
import {encodeCSV} from '../src/scambio.js'
import {book} from '../src/stampa.js'
import {panelPages,pageSVG} from '../src/tavole.js'
import {shelfCheck} from '../src/verifiche.js'
import {massOf} from '../src/misure.js'

const panel=(patch={})=>({id:'LEGNO-01',nome_materiale:'Multistrato betulla',produttore:'Pannelli',numero_catalogo:'A32',
  dimensioni_pannello_intero_mm:{lunghezza:3000,larghezza:1250},spessore_mm:20,
  info_aggiuntive:{densita_kg_m3:700,proprieta:['uso interno','a più strati']},prezzo_al_m2:{con_iva_chf:12.5},...patch})
const hinge=(patch={})=>({id:'CERN-01',nome_modello:'Cerniera 110°',produttore:'Gamma',codice_produttore_mpn:'H01',nome_rivenditore:'Negozio',
  prezzo:{unita_vendita:'1 pezzo',con_iva_chf:3.15},
  dimensioni:{spessore_anta_compatibile_mm:'16 - 26',diametro_scodellino_mm:35,profondita_scodellino_mm:13},
  estensione_o_apertura:{tipo_battuta:'Con sormonto',angolo_apertura_gradi:110},
  lavorazioni_montaggio:{distanza_bordo_tazza_K_mm:'3 - 7',schema_fori_viti_tazza_mm:'Interasse 45 mm, offset 9,5 mm dal centro tazza'},
  ...patch})
const guide=(patch={})=>({id:'GUIDA-01',nome_modello:'Guida a scomparsa',produttore:'Beta',
  dimensioni:{profondita_interna_mobile_min_mm:453,lunghezza_nominale_NL_mm:450,spessore_fianco_cassetto_mm:'11 - 16'},
  specifiche_tecniche:{carico_ottimale_lavoro_kg:40},
  lavorazioni_montaggio:{formula_lunghezza_cassetto_mm:'NL - 10',posizione_fissaggio_mobile:'Prima vite a 37 mm dal bordo anteriore (sistema 32 mm)',lavorazioni_schienale_cassetto:'Foro Ø 6 mm prof. 10 mm'},
  ...patch})
const source=[{metadata:{valuta:'CHF',tipologia:'Legno'},prodotti:[panel()]},
  {metadata:{valuta:'CHF',note:'Misure in mm'},prodotti:[hinge(),guide()]}]
const layoutFor=p=>plan(design(p).parts,stockOf(p))
const piece=(p,id)=>design(p).parts.find(o=>o.id===id)

test('Shop · cataloga e riesporta i dati completi incluse le chiavi aggiuntive',()=>{
  const input=readShop('\ufeff'+JSON.stringify(source))
  assert.deepEqual(JSON.parse(shopJSON(input)),source)
  assert.deepEqual(input.map(x=>x.kind),['board','hinge','guide'])
  assert.equal(input[0].total,46.88)
  assert.equal(input[0].layers,plyCount(20))
  assert.equal(itemOf(panel({nome_materiale:'Abete 3-strati'})).layers,3)
  assert.equal(itemOf(panel({nome_materiale:'Massello di frassino'})).layers,0)
  assert.equal(itemOf(panel({prezzo_al_m2:{prezzo_pannello_intero_con_iva_chf:75}})).cost,20)
  assert.equal(input[0].rho,700)
  assert.match(specs(input[0]),/uso interno/)
  assert.match(specs(input[1]),/45 mm/)
  assert.match(specs(input[2]),/37 mm/)
})
test('Shop · schede non valide, protocolli, HTML e formule nei campi testuali',()=>{
  for(const raw of [[panel(),panel()],panel({id:'base:legno'}),guide({tipo_shop:['rail']}),panel({spessore_mm:-4}),panel({strati:123}),
      hinge({prezzo:{con_iva_chf:-3}}),panel({colore_hex:'url(http://esempio.test)'}),panel({id:'a"><x>'}),
      {metadata:{valuta:'EUR'},prodotti:[panel()]},JSON.parse('{"id":"X","nome_modello":"X","__proto__":{}}')])
    assert.throws(()=>readShop(raw))
  assert.throws(()=>readShop('{'))
  assert.throws(()=>readShop(' '.repeat(4000001)))
  assert.equal(webAddress('javascript:alert(1)'),'')
  assert.equal(webAddress('https://utente@example.org/'),'')
  const html=specs(itemOf(hinge({url_prodotto:'javascript:alert(1)',note:'<script>test</script>'})))
  assert.doesNotMatch(html,/<script|href=/)
  assert.match(html,/&lt;script&gt;/)
  assert.equal(encodeCSV([['=3+5','-25,4',-1,'+SUM()']]),'\ufeff"\'=3+5";"-25,4";"-1";"\'+SUM()"')
})
test('Shop · i filtri si combinano e il prezzo mancante resta in fondo nei due sensi',()=>{
  const items=readShop(source)
  assert.deepEqual(makersOf(items),['Beta','Gamma','Pannelli'])
  const ids=opts=>filterShop(items,opts).map(r=>r.id)
  assert.deepEqual(ids({order:'price'}),['CERN-01','LEGNO-01','GUIDA-01'])
  assert.deepEqual(ids({order:'priceDesc'}),['LEGNO-01','CERN-01','GUIDA-01'])
  assert.deepEqual(ids({order:'nameDesc'}),ids({order:'name'}).reverse())
  assert.deepEqual(ids({query:'piu   BETULLA',kind:'board',maker:'Pannelli'}),['LEGNO-01'])
  items[1].used=[{}];items[0].match=items[1].match={ok:true}
  assert.deepEqual(ids({used:true,suitable:true,query:'interasse 45'}),['CERN-01'])
  assert.deepEqual(ids({used:true,maker:'Beta'}),[])
})
test('Shop · operazioni locali atomiche, rimozione persistente e recupero senza sovrascritture',()=>{
  let data
  const storage={getItem:()=>data,setItem:(k,v)=>{data=v}}
  const l=shopLibrary(source,storage)
  l.remove('CERN-01')
  const next=shopLibrary(source,storage)
  assert.equal(next.rows.length,2)
  next.merge(readShop(panel({nome_materiale:'Aggiornato'})))
  next.restore()
  assert.equal(next.rows.length,3)
  assert.equal(next.rows[0].name,'Aggiornato')
  storage.setItem=()=>{throw Error()}
  assert.throws(()=>next.remove('CERN-01'))
  assert.deepEqual(next.rows,shopLibrary(source,storage).rows)
  assert.equal(shopLibrary([],{getItem:()=>'[]'}).rows.length,0)
})

test('Materiali · ante, fianchi, fondi, schiena e pezzi dei cassetti restano indipendenti',()=>{
  const p=hardwareExample(newProject()),ids=design(p).parts.map(o=>o.id)
  const q=setFinish(p,ids,{mat:'betulla',grain:true,layers:13})
  const v=setFinish(q,['F2','CB1.1','A2.1'],{mat:'mdf',grain:false,tint:'#2D5578'})
  assert.deepEqual(readProject(JSON.parse(JSON.stringify(v))),v)
  assert.equal(materialSummary(design(v)),'2 materiali')
  assert.equal(grainSummary(design(v)),'Vena per pannello')
  assert.equal(piece(v,'CB1.1').material,'MDF · Blu')
  assert.equal(piece(v,'CB1.2').layers,13)
  assert.equal(piece(v,'F1').tint,undefined)
  assert.ok(!p.finishes)
  assert.equal(piece(setFinish(v,['F2'],null),'F2').material,'Rovere naturale')
  assert.throws(()=>setFinish(p,['<id>'],null))
  assert.throws(()=>setFinish(p,['F1'],{mat:'rovere',grain:true,tint:'url(test)'}))
  assert.equal(palette.length,13)
})
test('Shop · l’articolo resta associato anche dopo la rimozione, calcolo per fogli reali e listino storico',()=>{
  const p=newProject(),m=design(p),a=itemOf(panel())
  assert.ok(assess(a,p,m,'F1').ok)
  assert.ok(!assess(a,p,m,'S1').ok)
  const {q,ids,changes,count,cost}=proposeBoard(p,m,a,'F1','role')
  assert.deepEqual(ids,['F1','F2'])
  assert.deepEqual(changes,[])
  assert.equal(count,1)
  assert.equal(cost,a.total)
  const n=design(q),layout=layoutFor(q),sheet=layout.sheets.find(s=>s.offer)
  assert.equal(sheet.w,3000)
  assert.equal(sawWork(layout,stockOf(q)).longest,3000)
  assert.deepEqual(sheet.items.map(o=>o.id).sort(),ids)
  const face=piece(q,'F1')
  assert.equal(massOf(face,q.load),face.a*face.b*face.t*700/1e9)
  const balance=materialBalance(layout,stockOf(q),150)
  assert.ok(Math.abs(layout.yield-balance.parts/balance.gross)<1e-9)
  const val=evaluate({q,current:true},new Map())
  assert.equal(val.prices.other,cost)
  const other=associate(q,itemOf(hinge()),4,'vano1'),used=projectArticles([],other,n)
  assert.equal(used.filter(a=>a.missing).length,2)
  assert.equal(used.find(r=>r.id==='LEGNO-01').used.length,2)
  const summary=purchases(other,layout)
  assert.equal(summary.total,59.48)
  assert.equal(purchaseRows(summary).length,3)
  assert.deepEqual(unlink(other,itemOf(hinge()),'vano1'),q)
  assert.deepEqual(readProject(other),other)
  assert.match(book(q,n,layout),/A32/)
  assert.match(pageSVG(panelPages(q,n,face)[0]),/A32/)
})

test('Shop · formati, rifilo, vena, spessore collegato e pezzi non posabili',()=>{
  const p=newProject(),m=design(p)
  const short=itemOf(panel({dimensioni_pannello_intero_mm:{lunghezza:550,larghezza:1300}}))
  assert.equal(assess(short,p,m,'F1').ok,false)
  assert.throws(()=>proposeBoard(p,m,short,'F1'))
  assert.equal(proposeBoard(p,m,short,'F1','one',{grain:false}).q.finishes.F1.grain,false)
  const a=itemOf(panel({spessore_mm:18}))
  const {q,changes}=proposeBoard(p,m,a,'F1')
  assert.equal(q.t,18);assert.equal(p.t,20);assert.equal(changes.length,1)
  assert.equal(piece(q,'B1').a,piece(p,'B1').a+4)
  assert.throws(()=>proposeBoard(q,design(q),itemOf(panel()),'F2'),/F1/)
  const invalid={...q,t:20}
  assert.deepEqual(layoutFor(invalid).unplaced,['F1'])
  assert.equal(piece(invalid,'F1').offer.t,18)
  assert.throws(()=>proposeBoard(p,m,itemOf(panel({spessore_mm:2})),'F1'))
  const same=proposeBoard(p,m,itemOf(panel()),'F1','compatible')
  assert.ok(same.ids.includes('B1')&&!same.ids.includes('S1'))
  assert.equal(proposeBoard(p,m,itemOf(panel({prezzo_al_m2:null})),'F1').cost,null)
})
test('Shop · separa materiali, articoli e colori nei tagli, anche nei moduli cucina',()=>{
  const p=newProject()
  p.mat='mdf';p.mdfTint='#2d5578';p.grain=false
  const a=setFinish(p,['F1'],{mat:'mdf',grain:false,tint:'#747575'})
  const b=proposeBoard(a,design(a),itemOf(panel()),'F2').q
  const c=proposeBoard(b,design(b),itemOf(panel({id:'LEGNO-02'})),'C1').q
  const s=layoutFor(c).sheets
  assert.ok(s.some(q=>q.material==='MDF · Grigio'))
  assert.ok(s.some(q=>q.material==='MDF · Blu'))
  assert.equal(s.filter(q=>q.offer).length,2)
  assert.equal(projectArticles([],c,design(c)).filter(q=>q.generic).length,2)
  const k=newKitchen()
  k.modules[0].q=c;k.modules.push(structuredClone(k.modules[0]))
  const result=assemble(readKitchen(JSON.parse(JSON.stringify(k))))
  assert.equal(result.layout.unplaced.length,0)
  assert.equal(result.layout.sheets.filter(o=>o.offer).length,2)
  assert.equal(result.model.parts.find(o=>o.id==='M02-F1').tint,'#747575')
  assert.equal(result.model.parts.find(o=>o.id==='M01-F2').offer.sku,'A32')
})
test('Shop · cerniere sovrapposte e interne, interassi, limiti, passaggio reversibile all’editor',()=>{
  const p=hardwareExample(newProject()),m=design(p),a=itemOf(hinge())
  const inset=insetExample(newProject()),internal=itemOf(hinge({estensione_o_apertura:{tipo_battuta:'Battuta interna'}}))
  assert.ok(assess(a,p,m).ok)
  assert.ok(!assess(a,inset,design(inset)).ok)
  assert.ok(assess(internal,inset,design(inset)).ok)
  assert.deepEqual(cupPattern(a),{pitch:45,offset:9.5})
  assert.deepEqual(cupPattern(itemOf(hinge({lavorazioni_montaggio:{schema_fori_viti_tazza_mm:'TH 52 x 5.5 mm'}}))),{pitch:52,offset:5.5})
  const {q}=hardwareDraft(p,m,a,1)
  assert.equal(q.bays[1].hinge.cupDepth,13)
  assert.equal(q.bays[1].hinge.spec.mount,'overlay')
  assert.equal(q.fittings[0].qty,4)
  assert.ok(!p.fittings)
  assert.equal(design(q).hardwareIssues.length,0)
  assert.throws(()=>hardwareDraft(p,m,itemOf(hinge({dimensioni:{diametro_scodellino_mm:'Ø 35?'}})),1))
})
test('Shop · la prima cerniera scelta per una porta con apertura a destra mantiene il lato',()=>{
  const p=newProject(3)
  p.bays[0].hand='dx'
  const {q}=hardwareDraft(p,design(p),itemOf(hinge()),0)
  assert.equal(q.bays[0].hinge.hand,'dx')
  assert.deepEqual(design(q).hinges.map(h=>h.wall),['F2','F2'])
  assert.equal(p.bays[0].hinge,undefined)
})
test('Shop · guide, quota anteriore e nessun centro per deduzione dal sistema 32',()=>{
  const p=concealedExample(newProject()),a=itemOf(guide())
  const {q,notes}=hardwareDraft(p,design(p),a,0)
  const n=design(q),r=q.bays[0].drawers
  assert.equal(firstScrew(a),37)
  assert.equal(r.depth,440);assert.equal(r.spec.maxKg,40)
  assert.equal(r.caseN,1);assert.deepEqual(r.caseHoles,[[37,0]])
  assert.ok(notes.some(t=>t.includes('un solo centro')))
  assert.equal(n.holes.filter(o=>o.part==='F1'&&o.point[2]===-37).length,r.count)
  assert.ok(assess(a,q,n).ok)
  const other=itemOf(guide({dimensioni:{...a.raw.dimensioni,lunghezza_nominale_NL_mm:400},
    lavorazioni_montaggio:{...a.raw.lavorazioni_montaggio,formula_lunghezza_cassetto_mm:'',interasse_fori_fissaggio_mm:224}}))
  const draft=hardwareDraft(p,design(p),other,0).q
  assert.deepEqual(draft.bays[0].drawers.caseHoles,[[37,0],[261,0]])
  assert.ok(!assess(other,draft,design(draft)).ok)
  r.extraKg=42
  assert.ok(!assess(a,q,design(q)).ok)
})
test('Shop · attaccaglie, binario e acquisto per coppia, retro e diametri effettivi',()=>{
  const p=newProject();p.base=0;setHanging(p,'mode','rail')
  const a=itemOf(hinge({id:'ATT-1',tipo_shop:'hanger',dimensioni:{ritorno_schienale_min_mm:15},
    lavorazioni_montaggio:{foro_fianco_diametro_mm:8,foro_fianco_profondita_mm:11.5}}))
  assert.ok(assess(a,p,design(p)).ok)
  assert.equal(orderQty(a,p,design(p),'mobile'),2)
  const {q}=hardwareDraft(p,design(p),a,0)
  assert.equal(q.hanging.plateD,8)
  assert.equal(q.hanging.hangerSpec.price,6.30)
  const rail=itemOf(hinge({id:'RAIL-1',tipo_shop:'rail',dimensioni:{lunghezza_mm:2100,larghezza_altezza_mm:30,profondita_mm:8}}))
  const next=hardwareDraft(q,design(q),rail,0).q
  assert.equal(design(next).mount.railHeight,30)
  assert.equal(next.fittings.length,2)
  assert.equal(readProject(next).hanging.railSpec.maxWidth,2100)
})
test('Shop · le varianti Minifix mostrano i solidi e le quote della ferramenta scelta',()=>{
  const list=readShop(camCatalogue())
  assert.equal(list.length,8)
  for(const a of list){
    const sample=sample3D(a),box=new Box3().setFromObject(sample)
    const data=a.raw.lavorazioni_montaggio
    const text=fastenerInfo(a,18).items.join(' ')
    if(a.raw.famiglia==='cam'){
      assert.match(text,/Asse dalla faccia/)
      assert.ok(Math.abs(box.max.y-box.min.y-data.profondita_min_mm)<.5)
    }else{
      assert.match(text,/Centro B dalla costa/)
      assert.match(text,/Lunghezza filetto/)
      assert.equal(box.min.x,-a.raw.specifiche_tecniche.lunghezza_filetto_mm)
      assert.equal(box.max.x,data.distanza_foratura_mm-2)
    }
    sample.traverse(c=>{c.geometry?.dispose();c.material?.dispose()})
  }
})
test('Shop · solidi 3D finiti per famiglie note e nessuna forma inventata per oggetti sconosciuti',()=>{
  const list=readShop(source)
  for(const kind of ['hanger','rail','peg','pin'])list.push(itemOf({id:kind,tipo_shop:kind,nome_modello:'Prova'}))
  for(const a of list){
    const g=sample3D(a)
    assert.ok(g.children.length)
    const b=new Box3().setFromObject(g)
    assert.ok(!b.isEmpty()&&[...b.min.toArray(),...b.max.toArray()].every(Number.isFinite))
    g.traverse(c=>{c.geometry?.dispose();c.material?.dispose()})
  }
  assert.equal(sample3D(itemOf({id:'non-classificato',nome_modello:'Altra ferramenta'})),null)
})


test('Shop · riconoscimento di profili esistenti solo con identificazione univoca, senza raddoppiare il costo',()=>{
  const p=hardwareExample(newProject()),a=itemOf(hinge()),b=itemOf(hinge({id:'CERN-02',nome_modello:'Alternativa'}))
  const {q}=hardwareDraft(p,design(p),a,1)
  delete q.fittings
  const m=design(q),rows=projectArticles([a,b],q,m)
  assert.equal(rows[0].used.length,1)
  assert.equal(rows[0].used[0].profile,true)
  assert.equal(rows[1].used.length,0)
  assert.equal(purchases(q,layoutFor(q)).list.length,0)
  q.bays[1].hinge.spec.name='Ambiguo'
  assert.equal(projectArticles([a,b],q,m).filter(r=>!r.generic&&r.used.length).length,0)
})

test('Analisi · due ripiani uguali con densità diverse non vengono accorpati',()=>{
  const p=newProject(),m=design(p)
  const {q}=proposeBoard(p,m,itemOf(panel()),'R1.1')
  const rows=shelfCheck(q,design(q))
  const x=rows.find(r=>r.ids.includes('R1.1')),y=rows.find(r=>r.ids.includes('R1.2'))
  assert.equal(x.part.rho,700)
  assert.equal(design(q).joints.find(j=>j.edge==='R1.1').mass,x.mass)
  assert.ok(x.mass>y.mass&&x.sag>y.sag)
})
