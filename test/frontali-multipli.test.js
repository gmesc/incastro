// Frontali su più spazi in una sola conferma: bersagli, «uguali a questo»,
// esito spazio per spazio e un solo risultato. Esempi sintetici in memoria.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {newProject,readProject,design,validate} from '../src/mobile.js'
import {readKitchen,kitchenExample,generateModule,shellOf} from '../src/cucina.js'
import {previewContext} from '../src/strumenti.js'
import {decide,useSliding} from '../src/decisioni.js'
import {changePartition} from '../src/interni.js'
import {zoneAt} from '../src/spazi.js'
import {articleWithProfile,profileTemplate} from '../src/inventario-ferramenta.js'
import {spaceTargets,scopeTargets,sameAs,spotName,spotKey,manyState,donorOf,applyFronts,lockReason} from '../src/frontali-multipli.js'
import {backMap} from '../src/schiene-ui.js'
import {spaceMap,mapCell,mapLevels} from '../src/mappa-spazi.js'
import {bancone} from './retro-esempio.js'

const copy=structuredClone
const issues=m=>[...m.hardwareIssues,...(m.recessIssues||[]),...(m.fitIssues||[])]
const ready=file=>{const ctx=previewContext(file);return {ctx,all:spaceTargets(ctx)}}
const apply=(file,scope,opts,ref={unit:0,bay:0,space:0},env={})=>{
  const {ctx,all}=ready(file)
  return applyFronts(file,scopeTargets(all,scope,ref),opts,{ctx,...env})
}
const names=(file,list)=>list.map(o=>spotName(file,o))
const frontsOf=b=>Array.from({length:b.n+1},(_,j)=>zoneAt(b,j)?.count||0)
// Libreria 3 × 3 con il vano centrale fitto di ripiani e un separatore nel terzo.
function fitta(){
  let p=validate(newProject())
  decide(p,'shelves.1',8)
  p=validate(changePartition(p,2,1,{})??p)
  return p
}
// Cucina lineare con un forno a incasso e una base girata nella fila posteriore.
function cucina(){
  const k=kitchenExample()
  k.modules.push(generateModule('oven',k.modules[0].q),{...copy(k.modules[0]),side:'rear',space:0})
  return readKitchen(k)
}

test('Bersagli · uno per spazio, in prospetto, con il nome che si legge nel pannello',()=>{
  const p=bancone(),{all}=ready(p)
  assert.deepEqual(all.map(t=>t.key),['0.0.0','0.1.0','0.2.0','0.3.0','0.4.0'])
  assert.deepEqual(all.map(t=>[t.x,t.y,t.w,t.h]),[[18,158,553,393],[589,158,553,393],[18,569,362.7,393],[398.7,569,362.6,393],[779.3,569,362.7,393]])
  assert.ok(all.every(t=>t.z===0&&!t.rear&&!t.lock))
  assert.deepEqual(names(p,all),['Fila 1 · vano 1','Fila 1 · vano 2','Fila 2 · vano 1','Fila 2 · vano 2','Fila 2 · vano 3'])
  const q=fitta(),list=ready(q).all
  assert.equal(list.length,15)
  assert.deepEqual(names(q,list.filter(t=>t.bay===0)),['Vano 1 · sotto il ripiano 1','Vano 1 · tra i ripiani 1 e 2','Vano 1 · sopra il ripiano 2'])
  assert.equal(spotName(q,{unit:0,bay:1,space:8}),'Vano 2 · sopra il ripiano 8')
})

test('Scelte rapide · questo vano, uguali a questo, tutto il mobile, scelti sul disegno',()=>{
  const p=bancone(),{all}=ready(p),keys=l=>l.map(t=>t.key)
  assert.deepEqual(keys(scopeTargets(all,'bay',{unit:0,bay:3,space:0})),['0.3.0'])
  assert.deepEqual(keys(scopeTargets(all,'unit',{unit:0,bay:3,space:0})),keys(all))
  assert.deepEqual(keys(scopeTargets(all,'all',{unit:0,bay:3,space:0})),keys(all))
  assert.deepEqual(keys(scopeTargets(all,'pick',{unit:0,bay:0,space:0},new Set(['0.4.0','0.1.0','9.9.9']))),['0.1.0','0.4.0'])
  // Le luci della fila alta differiscono di un decimo per il resto della divisione: al millimetro sono uguali.
  assert.deepEqual(keys(sameAs(all,{unit:0,bay:0,space:0})),['0.0.0','0.1.0'])
  assert.deepEqual(keys(scopeTargets(all,'same',{unit:0,bay:3,space:0})),['0.2.0','0.3.0','0.4.0'])
  assert.deepEqual(sameAs(all,{unit:0,bay:7,space:0}),[])
})

test('«Uguali a questo» · stessa luce, altezza e profondità: un ripiano spostato cambia la famiglia',()=>{
  const p=validate(newProject()),{all}=ready(p)
  // Vani 1 e 3 con due ripiani alla stessa quota: sei spazi uguali. Il vano 2 ne ha uno.
  assert.equal(sameAs(all,{unit:0,bay:0,space:0}).length,6)
  assert.equal(sameAs(all,{unit:0,bay:1,space:0}).length,2)
  const q=copy(p)
  decide(q,'board.R1.1',200)
  const moved=ready(validate(q)).all
  assert.deepEqual(sameAs(moved,{unit:0,bay:0,space:0}).map(t=>t.key),['0.0.0'])
  assert.deepEqual(sameAs(moved,{unit:0,bay:2,space:0}).map(t=>t.key),['0.0.2','0.2.0','0.2.1','0.2.2'])
})

test('Bancone · «Tutto il mobile» con cassetti: cinque spazi, un solo risultato, ingresso intatto',()=>{
  const p=bancone(),before=copy(p)
  const r=apply(p,'unit',{front:'drawers',count:1})
  assert.deepEqual(p,before)
  assert.equal(r.out.length,5)
  assert.ok(r.out.every(o=>o.state==='ok'&&!o.why))
  assert.equal(r.done.length,5);assert.equal(r.skipped.length,0)
  const m=design(r.file)
  assert.equal(m.drawers.length,5)
  assert.deepEqual(issues(m),[])
  assert.deepEqual(r.file.bays.map(b=>b.drawers.count),[1,1,1,1,1])
  assert.deepEqual(readProject(copy(r.file)),r.file)
})

test('«Come ora» · chi ha già le guide le tiene, il vano nuovo prende guide, cassa e riga d’acquisto dal vano di partenza',()=>{
  const guide=articleWithProfile(null,{name:'Guida da banco',code:'G-45',price:12},profileTemplate('guide'))
  let p=bancone()
  // Le quattro pile esistenti: guida dello Shop e sponde da 12 nel primo vano, cassa di serie negli altri.
  p=apply(p,'bay',{front:'drawers',count:3,article:guide}).file
  p=copy(p);p.bays[0].drawers.sideT=12;p=readProject(p)
  assert.deepEqual(p.fittings.map(f=>[f.target,f.qty,f.byProfile]),[['vano1',3,true]])
  assert.deepEqual([donorOf(p,{unit:0,bay:0,space:0},'guide').bay,donorOf(p,{unit:0,bay:4,space:0},'guide').bay,donorOf(p,{unit:0,bay:4,space:0},'hinge')],[0,0,null])
  const r=apply(p,'unit',{front:'drawers',count:2,inherit:true,ref:{unit:0,bay:0,space:0}})
  assert.equal(r.done.length,5)
  const q=r.file
  assert.deepEqual(q.bays.map(b=>b.drawers.count),[2,2,2,2,2])
  // I vani che avevano già i cassetti tengono guide e cassa: cambia solo il numero.
  for(const i of [0,1,2,3])assert.deepEqual({...q.bays[i].drawers,count:3},p.bays[i].drawers,'vano '+(i+1))
  assert.deepEqual({...q.bays[4].drawers,count:3},p.bays[0].drawers)
  assert.equal(q.bays[4].drawers.sideT,12)
  // Una riga d'acquisto per vano, ciascuna con la sua quantità.
  assert.deepEqual(q.fittings.map(f=>[f.target,f.qty,f.byProfile,f.id]),[['vano1',2,true,guide.id],['vano5',2,true,guide.id]])
  assert.deepEqual(issues(design(q)),[])
  // Senza «Come ora» il vano nuovo parte dalla cassa di serie, senza riga d'acquisto.
  const plain=apply(p,'unit',{front:'drawers',count:2}).file
  assert.equal(plain.bays[4].drawers.sideT,15)
  assert.deepEqual(plain.fittings.map(f=>f.target),['vano1'])
})

test('«Come ora» · la ferramenta ereditata porta la sua posa; una pila che non entra dice quanti cassetti ha il vano di partenza',()=>{
  const madia=readProject(JSON.parse(readFileSync(new URL('../Esempi/Madia a filo.incastro.json',import.meta.url),'utf8'))),{ctx,all}=ready(madia)
  const ref=all.find(t=>madia.bays[t.bay].drawers)
  assert.ok(ref&&madia.bays[ref.bay].drawers.spec?.mount==='inset','l’esempio ha guide per posa a filo')
  const r=applyFronts(madia,all,{front:'drawers',keepCount:true,inherit:true,ref},{ctx})
  assert.deepEqual(r.skipped,[])
  assert.ok(r.file.bays.every(b=>b.drawers&&b.fronts.drawer==='inset'))
  assert.deepEqual(issues(design(r.file)),issues(design(madia)))
  // Libreria: il primo vano con tre cassetti sotto un solo ripiano; negli spazi più bassi ne entrano due.
  let p=validate(newProject())
  decide(p,'shelves.0',1)
  p=apply(validate(p),'bay',{front:'drawers',count:3}).file
  assert.deepEqual(frontsOf(p.bays[0]),[3,3])
  const tight=apply(p,'unit',{front:'drawers',keepCount:true,inherit:true,ref:{unit:0,bay:0,space:0}})
  assert.ok(tight.skipped.length>0)
  assert.ok(tight.skipped.some(o=>/^Entrano al massimo \d cassett[oi]: il vano di partenza ne ha 3\.$/.test(o.why)),tight.skipped.map(o=>o.why).join(' | '))
  assert.ok(tight.skipped.every(o=>!/ne hai chiesti/.test(o.why)))
  assert.deepEqual(tight.file.bays[0],p.bays[0])
})

test('Articolo dello Shop su più vani · una riga d’acquisto per vano con la sua quantità',()=>{
  const guide=articleWithProfile(null,{name:'Guida da banco',price:12},profileTemplate('guide'))
  const r=apply(bancone(),'same',{front:'drawers',count:2,article:guide},{unit:0,bay:2,space:0})
  assert.deepEqual(r.done.map(spotKey),['0.2.0','0.3.0','0.4.0'])
  assert.deepEqual(r.file.fittings.map(f=>[f.target,f.kind,f.qty,f.byProfile]),[['vano3','guide',2,true],['vano4','guide',2,true],['vano5','guide',2,true]])
})

test('Spazio troppo basso e separatore · saltati con il motivo, gli altri ricevono i cassetti e i saltati restano identici',()=>{
  const p=fitta()
  const r=apply(p,'unit',{front:'drawers',count:1})
  assert.equal(r.out.length,15)
  assert.deepEqual(names(p,r.done),['Vano 1 · sotto il ripiano 1','Vano 1 · tra i ripiani 1 e 2','Vano 1 · sopra il ripiano 2','Vano 3 · sotto il ripiano 1','Vano 3 · sopra il ripiano 2'])
  const why={}
  for(const o of r.skipped)(why[o.why]??=[]).push(o.bay+'.'+o.space)
  assert.deepEqual(why,{
    'Luce insufficiente per la guida e i giochi del cassetto.':Array.from({length:9},(_,j)=>'1.'+j),
    'C’è un separatore verticale: toglilo in Interni › Separatori dentro il vano.':['2.1']})
  // Il vano fitto resta com'era, e nel terzo lo spazio con il separatore resta aperto.
  assert.deepEqual(r.file.bays[1],p.bays[1])
  assert.equal(zoneAt(r.file.bays[2],1),undefined)
  assert.deepEqual(r.file.bays[2].partitions,p.bays[2].partitions)
  const m=design(r.file)
  assert.equal(m.drawers.length,5)
  assert.deepEqual(issues(m),[])
})

test('Più cassetti di quanti ne entrano · il motivo dice quanti ne entrano',()=>{
  const p=validate(newProject())
  const r=apply(p,'bay',{front:'drawers',count:8},{unit:0,bay:1,space:0})
  assert.equal(r.done.length,0)
  assert.equal(r.skipped.length,2)
  for(const o of r.skipped)assert.match(o.why,/^Entrano al massimo \d cassett[oi]: ne hai chiesti 8\.$/)
  assert.deepEqual(r.file,p)
})

test('Un mobile che fallisce in blocco si riprova vano per vano e spazio per spazio: nessun avviso nuovo nel modello finale',()=>{
  const p=validate(newProject()),known=issues(design(p))
  const r=apply(p,'unit',{front:'drawers',count:3})
  // Tre cassetti per spazio: nel vano centrale entrano; ai lati o non c'è altezza, o la guida tocca una mortasa del ripiano.
  assert.deepEqual(r.done.map(spotKey),['0.1.0','0.1.1'])
  assert.deepEqual(r.skipped.map(o=>[spotKey(o),o.why.replace(/G\d+\.?$/,'…')]),[
    ['0.0.0','Entrano al massimo 2 cassetti: ne hai chiesti 3.'],
    ['0.0.1','D1 · G1.12D guida fissa · Interferenza possibile con la mortasa DOMINO …'],
    ['0.0.2','Entrano al massimo 2 cassetti: ne hai chiesti 3.'],
    ['0.2.0','Entrano al massimo 2 cassetti: ne hai chiesti 3.'],
    ['0.2.1','D2 · G3.12S guida fissa · Interferenza possibile con la mortasa DOMINO …'],
    ['0.2.2','Entrano al massimo 2 cassetti: ne hai chiesti 3.']])
  const m=design(r.file)
  assert.deepEqual(issues(m),known)
  assert.equal(m.drawers.length,6)
  for(const o of r.skipped)assert.equal(zoneAt(r.file.bays[o.bay],o.space),undefined)
  assert.deepEqual([r.file.bays[0],r.file.bays[2]],[p.bays[0],p.bays[2]])
})

test('Ante · un’anta unica su spazi contigui resta dentro il vano; separate, una per spazio',()=>{
  const p=validate(newProject())
  const joined=apply(p,'unit',{front:'single',layout:'joined'})
  assert.equal(joined.done.length,8)
  assert.deepEqual(joined.file.bays.map(b=>design(joined.file).parts.filter(o=>o.role==='door').length>0&&b.doors),[1,1,1])
  assert.equal(design(joined.file).parts.filter(o=>o.role==='door').length,3)
  const separate=apply(p,'unit',{front:'double',layout:'separate'})
  assert.equal(design(separate.file).parts.filter(o=>o.role==='door').length,16)
  const open=apply(separate.file,'unit',{front:'open'})
  assert.equal(open.done.length,8)
  assert.equal(design(open.file).parts.filter(o=>o.role==='door').length,0)
  assert.ok(open.file.bays.every(b=>!b.doors&&!b.zones&&!b.hinge))
})

test('Stato della scelta · un valore solo quando è uguale in tutti gli spazi',()=>{
  const p=bancone(),{all}=ready(p)
  // Quattro pile da tre cassetti e un vano aperto: il tipo non è unico, il numero di cassetti delle pile sì.
  assert.deepEqual(manyState(p,all),{front:null,count:3,varied:false,hand:'sx',covers:null,adjacent:false,layout:null,runs:[[0,0],[0,0],[0,0],[0,0],[0,0]]})
  const four=manyState(p,all.slice(0,4))
  assert.equal(four.front,'drawers');assert.equal(four.count,3)
  const mixed=apply(p,'bay',{front:'drawers',count:1},{unit:0,bay:1,space:0}).file
  assert.deepEqual([manyState(mixed,ready(mixed).all).count,manyState(mixed,ready(mixed).all).varied],[null,true])
  const q=apply(validate(newProject()),'unit',{front:'single',layout:'joined'}).file,list=ready(q).all
  const state=manyState(q,list)
  assert.equal(state.front,'single');assert.equal(state.adjacent,true);assert.equal(state.layout,'joined');assert.equal(state.count,null);assert.equal(state.varied,false)
})

test('Cassetti «Come ora» · le pile che ci sono restano com’erano, i vani nuovi prendono il numero del vano di partenza',()=>{
  let p=bancone()
  p=apply(p,'bay',{front:'drawers',count:1},{unit:0,bay:1,space:0}).file
  assert.deepEqual(p.bays.map(b=>b.drawers?.count),[3,1,3,3,undefined])
  const r=apply(p,'unit',{front:'drawers',keepCount:true,inherit:true,ref:{unit:0,bay:0,space:0}})
  assert.equal(r.done.length,5)
  assert.deepEqual(r.file.bays.map(b=>b.drawers.count),[3,1,3,3,3])
  assert.deepEqual(r.file.bays.slice(0,4),p.bays.slice(0,4))
  // Con un numero scritto tutte le pile lo prendono.
  assert.deepEqual(apply(p,'unit',{front:'drawers',count:2}).file.bays.map(b=>b.drawers.count),[2,2,2,2,2])
})

test('Composizione · più moduli in un solo risultato, incassi saltati con il motivo, fila posteriore compresa',()=>{
  const k=cucina(),{ctx,all}=ready(k),before=copy(k)
  assert.deepEqual(all.filter(t=>t.lock).map(t=>[t.unit,t.lock]),[[5,'è un modulo a incasso']])
  assert.deepEqual([...new Set(all.filter(t=>t.rear).map(t=>t.unit))],[6])
  assert.equal(lockReason(k.modules[5].q),'è un modulo a incasso')
  assert.equal(scopeTargets(all,'all',{unit:0,bay:0,space:0}).length,17)
  assert.deepEqual(scopeTargets(all,'unit',{unit:2,bay:0,space:0}).map(t=>t.key),['2.0.0','2.0.1','2.0.2','2.0.3','2.0.4'])
  const targets=[...scopeTargets(all,'all',{unit:0,bay:0,space:0}),{unit:5,bay:0,space:0}]
  const r=applyFronts(k,targets,{front:'drawers',count:1},{ctx})
  assert.deepEqual(k,before)
  assert.equal(r.done.length,17)
  assert.deepEqual(r.skipped,[{unit:5,bay:0,space:0,state:'skip',why:'M06 è un modulo a incasso.'}])
  assert.equal(spotName(k,r.skipped[0]),'M06 · Vano 1')
  const after=previewContext(r.file)
  assert.equal(after.model.drawers.length,17)
  assert.deepEqual(after.conflicts,ctx.conflicts)
  assert.deepEqual(after.model.hardwareIssues,ctx.model.hardwareIssues)
  assert.deepEqual(r.file.modules[5],k.modules[5])
  assert.deepEqual(readKitchen(copy(r.file)),r.file)
})

test('Composizione · «Tutto il modulo» tocca solo quel modulo; la cassa resta ferma nel riferimento Cassa',()=>{
  const k=cucina(),open=apply(k,'all',{front:'open'}).file
  // Tolte le ante, la profondità totale scende alla cassa.
  assert.deepEqual(open.modules.slice(0,3).map(a=>a.q.d),[560,560,560])
  const r=apply(open,'unit',{front:'single',layout:'joined'},{unit:1,bay:0,space:0})
  assert.deepEqual(r.done.map(o=>o.unit),[1,1])
  for(const i of [0,2,3,4,5,6])assert.deepEqual(r.file.modules[i],open.modules[i],'modulo '+(i+1))
  assert.equal(r.file.modules[1].q.d,578)
  assert.deepEqual(shellOf(r.file.modules[1].q),shellOf(open.modules[1].q))
  // Nel riferimento Ingombro totale la profondità scritta resta quella.
  const outer=apply(open,'unit',{front:'single',layout:'joined'},{unit:1,bay:0,space:0},{mode:()=>'outer'})
  assert.equal(outer.file.modules[1].q.d,560)
})

test('Composizione · il frontale nuovo eredita la finitura di quello che sostituisce',()=>{
  const k=cucina()
  const door=design(k.modules[0].q).parts.find(o=>o.role==='door')
  k.modules[0].q.finishes={[door.id]:{mat:'betulla',grain:true,tint:'#336699'}}
  const file=readKitchen(k)
  const r=apply(file,'unit',{front:'drawers',count:1})
  const fronts=design(r.file.modules[0].q).parts.filter(o=>o.role==='drawerFace')
  assert.equal(fronts.length,2)
  assert.ok(fronts.some(o=>r.file.modules[0].q.finishes?.[o.id]?.tint==='#336699'))
})

test('Fianco in comune · i frontali nuovi partono a filo',()=>{
  const box=(w,space=0)=>{
    const q={...newProject(4),w,h:620,d:320,t:18,method:'none',topFit:'cover',bottomFit:'cover'}
    q.bays[0].n=1
    return {type:'custom',q,space}
  }
  const k=readKitchen({format:'incastro-cucina',version:2,sharedPanels:{fullTop:false},name:'Libreria unita',level:1440,modules:[box(600),box(600)]})
  const r=apply(k,'all',{front:'single',layout:'separate'})
  assert.equal(r.done.length,4)
  assert.ok(r.file.modules.every(a=>a.q.bays[0].fronts.door==='inset'))
  assert.deepEqual(previewContext(r.file).conflicts,previewContext(k).conflicts)
  // I cassetti forerebbero il fianco in comune: la composizione li rifiuta modulo per modulo, e lo si sa prima di confermare.
  const drawers=apply(k,'all',{front:'drawers',count:1})
  assert.equal(drawers.done.length,0)
  assert.deepEqual(drawers.skipped.map(o=>[o.unit,o.why]),[
    [0,'M01 · F2 ha lavorazioni locali. Controllale prima di condividere il pezzo.'],[0,'M01 · F2 ha lavorazioni locali. Controllale prima di condividere il pezzo.'],
    [1,'M02 · F1 ha lavorazioni locali. Controllale prima di condividere il pezzo.'],[1,'M02 · F1 ha lavorazioni locali. Controllale prima di condividere il pezzo.']])
  assert.equal(drawers.file,k)
})

test('Ante scorrevoli e scelta vuota · motivo chiaro, niente scritto',()=>{
  const p=validate(newProject()),{ctx,all}=ready(p)
  assert.throws(()=>applyFronts(p,[],{front:'drawers'},{ctx}),/Seleziona almeno uno spazio\./)
  assert.throws(()=>applyFronts(p,all,{front:'ribalta'},{ctx}),/Scegli il tipo di frontale\./)
  const q=copy(p)
  useSliding(q,true,{})
  const slid=validate(q)
  assert.deepEqual(ready(slid).all.map(t=>t.lock),['ha le ante scorrevoli'])
  const r=applyFronts(slid,all.slice(0,2),{front:'drawers',count:1})
  assert.deepEqual(r.out.map(o=>[o.state,o.why]),[['skip','Il mobile ha le ante scorrevoli.'],['skip','Il mobile ha le ante scorrevoli.']])
  assert.equal(r.file,slid)
  // Uno spazio che non c'è più (un ripiano tolto dopo la scelta) si salta senza fermare gli altri.
  const gone=applyFronts(p,[{unit:0,bay:1,space:0},{unit:0,bay:1,space:5}],{front:'single'},{ctx})
  assert.deepEqual(gone.out.map(o=>[o.space,o.state,o.why||'']),[[0,'ok',''],[5,'skip','Questo spazio non c’è più.']])
})

test('Esempi · «Aperto» su tutti gli spazi di ogni esempio dà un progetto valido',()=>{
  const folder=new URL('../Esempi/',import.meta.url)
  let seen=0
  for(const name of readdirSync(folder).filter(n=>n.endsWith('.incastro.json'))){
    const raw=JSON.parse(readFileSync(new URL(name,folder),'utf8'))
    const file=raw.format==='incastro-cucina'?readKitchen(raw):readProject(raw),{ctx,all}=ready(file)
    const free=all.filter(t=>!t.lock)
    if(!free.length)continue
    const r=applyFronts(file,free,{front:'open'},{ctx})
    assert.equal(r.done.length,free.length,name)
    const after=previewContext(r.file)
    assert.equal(after.model.parts.filter(o=>o.role==='door'&&free.some(t=>t.unit===(o.module??0))).length,0,name)
    seen++
  }
  assert.ok(seen>20,'pochi esempi provati: '+seen)
})

test('Prospetto a caselle · le schiene per gruppi lo usano senza cambiare una virgola',()=>{
  const p=bancone()
  p.smartBack={groups:[{layout:'auto',kind:'domino',t:18,inset:425}]}
  const html=backMap(readProject(p),0)
  assert.ok(html.startsWith('<div class="backMap"><div class="backMapHead"><strong>Gruppo 1 · 5 di 5 vani</strong><button type="button" class="decisionCmd" data-do="allCells" >Tutti</button><button type="button" class="decisionCmd" data-do="noCells" >Svuota</button></div>'+
    '<div class="backMapFrame"><div class="backMapGrid" style="--ratio:1.380952380952381;--rows:2;--columns:3">'+
    '<button type="button" data-do="cell" data-value="1.1" role="checkbox" aria-checked="true" aria-label="Fila 1, vano 1, gruppo 1 · DOMINO" title="Fila 1, vano 1, gruppo 1 · DOMINO · 553 × 393 mm" style="--group:#096f9f;left:1.552%;bottom:2.143%;width:47.672%;height:46.786%" data-owned="true"><svg '))
  assert.ok(html.includes('<span>G1</span></button><button type="button" data-do="cell" data-value="3.2" role="checkbox" aria-checked="true" aria-label="Fila 2, vano 3, gruppo 1 · DOMINO" title="Fila 2, vano 3, gruppo 1 · DOMINO · 362,7 × 393 mm" style="--group:#096f9f;left:67.181%;bottom:51.071%;width:31.267%;height:46.786%" data-owned="true">'))
  assert.ok(html.endsWith('</div></div><div class="backLevel"><span>Intera fila</span><button type="button" class="decisionCmd" data-do="row" data-value="0" title="Fila 1 dal basso">1</button><button type="button" class="decisionCmd" data-do="row" data-value="1" title="Fila 2 dal basso">2</button></div>'+
    '<p class="decisionNote">Vista dal fronte. Seleziona un vano per assegnarlo al gruppo attivo. Selezionalo di nuovo per lasciarlo senza schiena.</p></div>'))
  assert.equal((html.match(/role="checkbox"/g)||[]).length,5)
  // Lo stesso componente con altri contenuti: una casella, una riga di scorciatoie, una variante di stile.
  assert.equal(mapCell({command:'spot',key:'0.1.0',checked:false,label:'Vano 2 · "alto"',box:[.5,0,.25,1]}),
    '<button type="button" data-do="spot" data-value="0.1.0" role="checkbox" aria-checked="false" aria-label="Vano 2 · &quot;alto&quot;" title="Vano 2 · &quot;alto&quot;" style="left:50%;bottom:0%;width:25%;height:100%"></button>')
  assert.equal(spaceMap({kind:'spotMap',title:'1 di 2 spazi scelti',ratio:2,rows:1,columns:2,cells:'<i></i>',levels:mapLevels('Intera fila','<b></b>')}),
    '<div class="backMap spotMap"><div class="backMapHead"><strong>1 di 2 spazi scelti</strong></div><div class="backMapFrame"><div class="backMapGrid" style="--ratio:2;--rows:1;--columns:2"><i></i></div></div><div class="backLevel"><span>Intera fila</span><b></b></div></div>')
})
