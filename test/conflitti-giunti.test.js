import test from 'node:test'
import assert from 'node:assert/strict'
import {design,readProject,validate} from '../src/mobile.js'
import {newProject} from './storico.js'
import {readKitchen,assemble,kitchenExample} from '../src/cucina.js'
import {plinthDefaults,supportDefaults} from '../src/rinforzi.js'
import {readFasteners,woodMarks,jointChoices} from '../src/giunti-locali.js'
import {conflictItems,groupConflicts,proposals,spotOf,solid,woodRange,woodQuotas} from '../src/conflitti-giunti.js'

const copy=v=>JSON.parse(JSON.stringify(v))
const make=mut=>{
  const p=newProject(1)
  p.plinth=plinthDefaults();p.supports=supportDefaults()
  mut(p);validate(p)
  return p
}
const ctxOf=raw=>{
  const file=readProject(copy(raw)),model=design(file)
  return {file,view:file,model,units:[{q:file,model,id:'',index:0}]}
}
// Fianchi a terra e zoccolo da 80: l'eccentrico cade sul tassello a metà fascia.
const clamped=()=>make(p=>{p.base=80;p.floorSides=true;p.fastening='cam34'})
// Traverse sotto il fondo e primo centro a 30: due mortase si incontrano sul fondo.
const crossed=()=>make(p=>{p.baseToBottom=true;p.margin=30})
const grooved=()=>make(p=>{p.floorSides=true;p.backMode='groove';p.plinth.rear=5})
const inner=/\bJ\d+_\d+\b|\bG\d+\b/

test('Mortase · ogni conflitto conserva pezzo, mortase e sovrapposizione; la tracciatura resta sospesa',()=>{
  const m=design(crossed())
  assert.equal(m.joints.length,0)
  assert.equal(m.tenons.length,0)
  assert.deepEqual(m.issues,['B1 · Possibile interferenza tra le mortase G3 e G20. Rivedi spessore e disposizione.'])
  assert.equal(m.dominoConflicts.length,2)
  const [first]=m.dominoConflicts
  assert.equal(first.kind,'mortise');assert.equal(first.part,'B1');assert.equal(first.overlap,4.5)
  assert.deepEqual(first.a.point,[20,90,-384]);assert.deepEqual(first.b.point,[50,80,-384])
  const draft=m.dominoDraft
  assert.equal(draft.joints[first.b.joint].edge,'Z2');assert.equal(draft.joints[first.b.joint].face,'B1')
  assert.ok(draft.tenons.length>0)
  assert.equal(solid(m).joints,draft.joints)
  assert.equal(design(make(()=>{})).dominoConflicts,undefined)
})
test('Cava · il conflitto porta la mortasa e la cava incontrata',()=>{
  const m=design(grooved())
  assert.equal(m.joints.length,0)
  assert.deepEqual(m.dominoConflicts.map(o=>[o.kind,o.part,o.route.type]),[['route','F1','back'],['route','F2','back']])
})
test('Scelte per giunto · le quote dei tasselli sono facoltative e i file senza campo restano identici',()=>{
  const plain={'Z1|F1':'kv','Z1|F2':[{key:'kv',at:40}],'Z2|F1':[{key:'cam34',at:null,layout:'DSD'}]}
  assert.deepEqual(readFasteners(copy(plain)),plain)
  const moved={'Z1|F1':[{key:'kv',at:47,wood:[24,70]}],'Z2|B1':{mode:'wood',wood:[70,280,1490]},'Z1|B1':{mode:'wood',wood:[60],glued:true}}
  assert.deepEqual(readFasteners(copy(moved)),moved)
  for(const bad of [{mode:'wood',wood:[]},{mode:'wood',wood:[70,70]},{mode:'wood',wood:[40,'a']},[{key:'kv',at:null,layout:'DSD',wood:[40]}],[{key:'kv',at:null,wood:[90,40]}]])
    assert.throws(()=>readFasteners({'Z1|F1':bad}))
  assert.deepEqual(woodMarks(moved),{'Z1|F1':[24,70],'Z2|B1':[70,280,1490],'Z1|B1':[60]})
  assert.deepEqual(woodMarks({'U2-Z1|U2-F1':[{key:'kv',at:null,wood:[30]}],'U1-Z1|U1-F1':{mode:'wood',wood:[20]},'U2-F2+U3-F1|U2-B1':{mode:'wood',wood:[9]}},'U2-'),{'Z1|F1':[30]})
})
test('Quota manuale · spostare i tasselli scioglie il conflitto fra mortase, anche senza ferramenta',()=>{
  const p=crossed()
  p.fastenerOverrides={'Z2|B1':{mode:'wood',wood:[70,280,530,780,1030,1280,1490]}}
  const m=design(readProject(copy(p)))
  assert.deepEqual(m.issues,[])
  assert.equal(m.dominoConflicts,undefined)
  const row=m.joints.find(j=>j.edge==='Z2'&&j.face==='B1')
  assert.deepEqual(row.marks,[70,280,530,780,1030,1280,1490])
  assert.equal(m.tenons.filter(t=>m.joints[t.joint]===row).length,7)
  assert.deepEqual(m.connectors.missing,[])
  assert.equal(m.connectors.dominoOnly.length,1)
})
test('Quota manuale · fuori dal legno o ancora in conflitto non viene applicata e il giunto è segnalato',()=>{
  const p=crossed()
  // Solo il primo tassello spostato: l'ultimo incontra ancora l'altra mortasa.
  p.fastenerOverrides={'Z2|B1':{mode:'wood',wood:[70,280,530,780,1030,1280,1530]}}
  let m=design(readProject(copy(p)))
  assert.equal(m.joints.length,0)
  assert.match(m.markIssues[0].reason,/^Il tassello 7 incontra la mortasa di un altro giunto su B1 · ancora 4,5 mm\.$/)
  p.fastenerOverrides={'Z2|B1':{mode:'wood',wood:[5,280]}}
  m=design(readProject(copy(p)))
  assert.match(m.markIssues[0].reason,/fra 21,5 e 1538,5 mm/)
  // Un mobile sano con una quota che non entra: vale la regola, con l'avviso.
  const q=make(p=>{p.base=100;p.floorSides=true})
  const rule=design(q).joints.find(j=>j.edge==='Z1'&&j.face==='F1').marks
  q.fastenerOverrides={'Z1|F1':{mode:'wood',wood:[24,70]}}
  assert.deepEqual(design(readProject(copy(q))).joints.find(j=>j.edge==='Z1'&&j.face==='F1').marks,[24,70])
  q.base=80
  m=design(readProject(copy(q)))
  assert.equal(m.issues.length,0)
  assert.deepEqual(m.joints.find(j=>j.edge==='Z1'&&j.face==='F1').marks,[40])
  assert.notDeepEqual(rule,[40])
  const stale=m.connectors.missing.find(o=>o.ref==='Z1|F1')
  assert.equal(stale.stale,true)
  assert.match(stale.reason,/^Z1 ↔ F1 · Quota manuale non più valida\. /)
  const item=conflictItems({file:q,model:m,units:[{q,model:m,index:0,id:''}]})[0]
  assert.equal(item.kind,'stale')
  assert.match(item.text,/^Traversa frontale Z1 ↔ Fianco sinistro F1 · Quota manuale non più valida/)
})
test('Da risolvere · una riga per conflitto, scritta in chiaro e senza sigle interne',()=>{
  const ctx=ctxOf(clamped()),items=conflictItems(ctx),groups=groupConflicts(items)
  assert.equal(items.length,4)
  assert.equal(groups.length,1)
  assert.equal(groups[0].members.length,4)
  assert.equal(groups[0].text,'Traversa frontale Z1 ↔ Fianco sinistro F1 · l’eccentrico non ha posto accanto al tassello in legno a 40 mm · mancano 8,5 mm')
  const spot=spotOf(ctx,items[0])
  assert.deepEqual(spot.ids,['Z1','F1'])
  assert.equal(spot.label,'mancano 8,5 mm')
  assert.equal(spot.tint.size,1)
  const crossing=ctxOf(crossed()),list=conflictItems(crossing)
  assert.deepEqual(list.map(o=>o.text),['Fondo B1 · due mortase si incontrano a 30 mm da sinistra e 384 mm dal fronte','Fondo B1 · due mortase si incontrano a 1530 mm da sinistra e 384 mm dal fronte'])
  assert.equal(list[0].ref,'Z2|B1')
  const node=spotOf(crossing,list[0])
  assert.deepEqual(node.ids,['B1','F1','Z2'])
  assert.equal(node.label,'si sovrappongono di 4,5 mm')
  assert.deepEqual([...node.tint.values()],['#e87419','#c8261a'])
  const groove=conflictItems(ctxOf(grooved()))
  assert.equal(groove[0].text,'Fianco sinistro F1 · la mortasa della traversa posteriore Z2 incontra la cava della schiena')
  for(const o of [...items,...list,...groove])assert.doesNotMatch(o.text,inner)
})
test('Da risolvere · con la tracciatura sospesa i fissaggi non ripetono lo stesso avviso',()=>{
  const ctx=ctxOf({...crossed(),fastening:'cam34'})
  assert.ok(ctx.model.connectors.missing.length>2)
  assert.deepEqual(conflictItems(ctx).map(o=>o.kind),['mortise','mortise'])
})
test('Proposte · provate sul progetto intero e applicate ai giunti uguali',()=>{
  const ctx=ctxOf(clamped()),[item]=conflictItems(ctx)
  const list=proposals(ctx,ctxOf,item)
  assert.deepEqual(list.map(o=>o.key),['move','replace','bottom'])
  assert.equal(list[0].label,'Sposta il tassello di 11 mm per far posto al connettore · 4 giunti uguali')
  for(const o of list){
    assert.equal(o.before,4);assert.equal(o.after,0)
    const after=ctxOf(o.file)
    assert.equal(after.model.connectors.missing.length,0)
    assert.equal(after.model.issues.length,0)
  }
  assert.deepEqual(Object.keys(list[0].file.fastenerOverrides),['Z1|F1','Z1|F2','Z2|F1','Z2|F2'])
  assert.deepEqual(list[0].file.fastenerOverrides['Z1|F1'],[{key:'cam34',at:null,wood:[51]}])
  assert.equal(list[2].file.plinth.floorJoint,'bottom')
  // Zoccolo da 100 con KV: bastano pochi millimetri su un tassello.
  const tight=ctxOf(make(p=>{p.base=100;p.floorSides=true;p.fastening='d8';p.fastenerOverrides={'Z1|F1':'kv'}}))
  const [move]=proposals(tight,ctxOf,conflictItems(tight)[0])
  assert.equal(move.key,'move');assert.equal(move.after,0)
  assert.deepEqual(move.file.fastenerOverrides['Z1|F1'],[{key:'kv',at:47,wood:[24,70]}])
})
test('Quota respinta · si propone solo una quota libera, mai quella rifiutata',()=>{
  const p=make(p=>{p.base=100;p.floorSides=true;p.fastening='d8';p.fastenerOverrides={'Z1|F1':[{key:'kv',at:50}]}})
  const m=design(readProject(copy(p))),d=m.connectors.missing.find(o=>o.ref==='Z1|F1').diagnosis
  assert.equal(d.at,50)
  assert.notEqual(d.free,50)
  assert.equal(d.row,m.joints.findIndex(j=>j.edge==='Z1'&&j.face==='F1'))
  // Sul fianco c'è posto accanto al tassello: la quota libera viene detta.
  const wide=make(p=>{p.fastening='d8';p.clamping='min'})
  const q=jointChoices(wide,design(wide)).find(o=>o.domino&&o.kits.length&&o.c.length>300)
  const near=design(wide).tenons.find(t=>t.joint===q.domino.joint)
  const at=Math.round((near.point[q.c.run]-q.start[q.c.run])*q.direction)
  wide.fastenerOverrides={[q.ref]:[{key:'kv',at}]}
  const note=design(readProject(copy(wide))).connectors.missing.find(o=>o.ref===q.ref)?.diagnosis
  assert.ok(note,'la quota sul tassello deve essere respinta')
  assert.ok(Number.isFinite(note.free)&&note.free!==at)
})
test('Composizione · le quote manuali seguono il modulo e i suoi riferimenti',()=>{
  const k=kitchenExample()
  k.fastening='cam34'
  for(const a of k.modules)if(a.q.base){a.q.floorSides=true;a.q.base=80}
  const ctxOf=raw=>{const file=readKitchen(copy(raw));return {...assemble(file),file}}
  const ctx=ctxOf(k),items=conflictItems(ctx)
  assert.equal(items.length,12)
  assert.equal(groupConflicts(items).length,1)
  assert.match(items[0].text,/^Traversa frontale M01-Z1 ↔ Fianco sinistro M01-F1 · l’eccentrico non ha posto/)
  const [move]=proposals(ctx,ctxOf,items[0])
  assert.equal(move.key,'move');assert.equal(move.after,0)
  assert.equal(Object.keys(move.file.fastenerOverrides).length,12)
  const after=ctxOf(move.file)
  assert.equal(after.model.connectors.missing.length,0)
  assert.deepEqual(after.units[0].model.joints.find(j=>j.edge==='Z1'&&j.face==='F1').marks,move.file.fastenerOverrides['U1-Z1|U1-F1'][0].wood)
  // Un conflitto dentro un modulo ha il suo segnale nel modello d'insieme.
  const b=kitchenExample()
  Object.assign(b.modules[1].q,{floorSides:true,plinth:{...plinthDefaults(),rear:5}})
  const blocked=ctxOf(b)
  assert.equal(blocked.model.conflictPins.length,4)
  assert.equal(conflictItems(blocked)[0].text,'M02 · Fianco sinistro F1 · la mortasa della traversa posteriore Z2 incontra la cava della schiena')
  assert.equal(conflictItems(blocked)[0].unit,1)
})
// Mobile sintetico con la schiena in cava: il contatto di cielo e fondo sui
// fianchi (306 mm) è più lungo del tratto utile davanti alla cava (287,7 mm).
const cava=(extra={})=>({...newProject(0),t:19,backMode:'groove',...extra})
test('Quote manuali · l’ultimo centro si ferma al tratto utile davanti alla cava della schiena',()=>{
  const rule=design(readProject(cava())).joints.find(j=>j.edge==='C1'&&j.face==='F1')
  assert.deepEqual([rule.length,rule.usable,rule.marks],[306,287.7,[50,237.7]])
  for(const last of [270,284]){
    const m=design(readProject(cava({fastenerOverrides:{'C1|F1':{mode:'wood',wood:[50,last]}}})))
    const i=m.joints.findIndex(j=>j.edge==='C1'&&j.face==='F1'),j=m.joints[i]
    assert.deepEqual(m.markIssues,[{ref:'C1|F1',reason:'Il centro deve stare fra 21,5 e 266,2 mm.'}],'quota '+last)
    assert.deepEqual(j.marks,[50,237.7]);assert.equal(j.manual,undefined)
    // Nessuna mortasa del fianco arriva alla cava (offset 12, larga 6,3).
    for(const h of m.byPart.F1.filter(h=>h.joint===i))assert.ok(-h.point[2]+h.width/2<287.7)
  }
  const kept=design(readProject(cava({fastenerOverrides:{'C1|F1':{mode:'wood',wood:[50,266]}}})))
  assert.equal(kept.markIssues,undefined)
  assert.deepEqual(kept.joints.find(j=>j.edge==='C1'&&j.face==='F1').marks,[50,266])
  // Senza cava il limite resta quello del contatto.
  const plain=design(readProject({...newProject(0),t:19,fastenerOverrides:{'C1|F1':{mode:'wood',wood:[50,278]}}}))
  assert.equal(plain.markIssues,undefined)
  assert.deepEqual(plain.joints.find(j=>j.edge==='C1'&&j.face==='F1').marks,[50,278])
})
test('Quote manuali · editor e proposte usano lo stesso tratto utile del calcolo',()=>{
  const ctx=ctxOf(cava({fastening:'cam34'})),pick=ref=>jointChoices(ctx.file,ctx.model).find(q=>q.ref===ref)
  assert.deepEqual(woodRange(ctx.model,pick('C1|F1')),[21.5,266.2])
  assert.deepEqual(woodRange(ctx.model,pick('B1|F2')),[21.5,266.2])
  const plain=ctxOf({...newProject(0),t:19,fastening:'cam34'})
  assert.deepEqual(woodRange(plain.model,jointChoices(plain.file,plain.model).find(q=>q.ref==='C1|F1')),[21.5,278.5])
  // Un giunto letto al rovescio ha la cava all'inizio delle sue quote.
  const q=pick('C1|F1'),turned={...q,direction:-q.direction,start:q.start.map((v,k)=>k===q.c.run?v+q.direction*q.c.length:v)}
  assert.deepEqual(woodQuotas(ctx.model,turned),[68.3,256])
  assert.deepEqual(woodRange(ctx.model,turned),[39.8,284.5])
  // L'eccentrico a ridosso dell'ultimo tassello: nessuna proposta lo spinge nella cava.
  const tight=ctxOf(cava({fastening:'cam34',fastenerOverrides:{'C1|F1':[{key:'cam34',at:255,wood:[50,260]}]}}))
  const [item]=conflictItems(tight)
  assert.match(item.text,/non ha posto accanto al tassello in legno a 260 mm/)
  for(const o of proposals(tight,ctxOf,item))for(const row of Object.values(o.file.fastenerOverrides))
    for(const v of row[0]?.wood||[])assert.ok(v<=266.2,o.key+' · '+v)
})
test('Quote manuali · sotto interasse o Fascia di carico la quota resta ma il progetto lo dice',()=>{
  const wood={fastenerOverrides:{'R1.1|F1':{mode:'wood',wood:[60,240]}}},base={...newProject(0),t:19}
  const row=m=>m.joints.find(j=>j.edge==='R1.1'&&j.face==='F1')
  const same=design(readProject({...base,...wood}))
  assert.deepEqual(row(same).marks,[60,240]);assert.deepEqual(same.alerts,[])
  // Il carico sale: la regola chiede 6 tasselli per estremità.
  const heavy={...base,load:{...base.load,kg:120}}
  assert.equal(row(design(readProject(heavy))).marks.length,6)
  const loaded=design(readProject({...heavy,...wood}))
  assert.deepEqual(row(loaded).marks,[60,240]);assert.equal(row(loaded).manual,true)
  assert.deepEqual(loaded.alerts,['R1.1 ↔ F1 · le quote manuali lasciano 2 tasselli dove interasse e Fascia di carico ne chiedono 6. Aggiungi tasselli o torna alla regola del progetto.'])
  assert.deepEqual(loaded.issues,[])
  const one=design(readProject({...heavy,fastenerOverrides:{'R1.1|F1':{mode:'wood',wood:[150]},'R1.2|F1':{mode:'wood',wood:[150]}}}))
  assert.deepEqual(one.alerts,['Su 2 giunti le quote manuali lasciano meno tasselli di quelli chiesti da interasse e Fascia di carico. Aggiungi tasselli o torna alla regola del progetto.'])
  // La profondità cresce: l'interasse chiede un terzo tassello.
  const deep=design(readProject({...base,d:600,...wood}))
  assert.deepEqual(row(deep).marks,[60,240])
  assert.match(deep.alerts[0],/^R1\.1 ↔ F1 · le quote manuali lasciano 2 tasselli dove interasse e Fascia di carico ne chiedono 3\./)
  // Chi ne mette di più della regola non riceve avvisi.
  assert.deepEqual(design(readProject({...base,fastenerOverrides:{'R1.1|F1':{mode:'wood',wood:[40,150,260]}}})).alerts,[])
})
