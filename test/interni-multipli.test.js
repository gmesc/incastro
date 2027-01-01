// Ripiani e cassa dei cassetti portati negli altri vani con una sola conferma.
import test from 'node:test'
import assert from 'node:assert/strict'
import {newProject,readProject,design,validate} from '../src/mobile.js'
import {decide} from '../src/decisioni.js'
import {otherBays,boxBays,boxKeys,sameShelves,sameBoxes,freeSpaces,spread} from '../src/interni-multipli.js'
import {shelfSpread,boxSpread,boxBay,partSpread} from '../src/interni-multipli-ui.js'
import {applyFronts,spaceTargets} from '../src/frontali-multipli.js'
import {previewContext} from '../src/strumenti.js'
import {bancone} from './retro-esempio.js'

const copy=structuredClone
// Libreria a tre vani: i primi due larghi 300, il terzo prende il resto.
function libreria(){
  const p=validate(newProject())
  decide(p,'board.D1',300);decide(p,'board.D2',300)
  return validate(p)
}

test('Altri vani · tutti, oppure i soli larghi uguali; nessuno con i ripiani passanti',()=>{
  const p=validate(newProject())
  assert.deepEqual(otherBays(p,0),[1,2])
  assert.deepEqual(otherBays(p,1,'same'),[0,2])
  const q=libreria()
  assert.deepEqual(otherBays(q,0,'same'),[1])
  assert.deepEqual(otherBays(q,2,'same'),[])
  assert.deepEqual(otherBays(q,2),[0,1])
  assert.deepEqual(otherBays(bancone(),0),[])
  assert.deepEqual(otherBays(p,9),[])
})

test('Stessi ripiani · numero e quote del vano di partenza negli altri, in un solo risultato; ingresso intatto',()=>{
  const p=validate(newProject())
  decide(p,'shelves.0',3);decide(p,'board.R1.2',500)
  const q=validate(p),before=copy(q)
  assert.deepEqual(q.bays.map(b=>b.n),[3,1,2])
  const r=sameShelves(q,0,otherBays(q,0))
  assert.deepEqual(q,before)
  assert.deepEqual(r.out,[{bay:1,state:'ok'},{bay:2,state:'ok'}])
  assert.deepEqual(r.q.bays.map(b=>b.n),[3,3,3])
  assert.deepEqual(r.q.bays.map(b=>b.levels),[q.bays[0].levels,q.bays[0].levels,q.bays[0].levels])
  assert.deepEqual(r.q.bays[0],q.bays[0])
  assert.deepEqual(readProject(copy(r.q)),r.q)
  // Rifatto sullo stesso progetto non cambia nulla e lo dice.
  const again=spread('shelvesMany',r.q,0,'all')
  assert.deepEqual(again.out.map(o=>o.state),['same','same'])
  assert.deepEqual(again.notes,['Vano 2, Vano 3: erano già così'])
  assert.deepEqual(again.q,r.q)
})

test('Stessi ripiani · un vano che non può riceverli resta com’è con il motivo, gli altri li ricevono',()=>{
  // Nel terzo vano c'è un separatore sopra il secondo ripiano: scendendo a un ripiano quello spazio sparisce.
  const p=validate(newProject())
  p.bays[2].partitions=[{space:2,left:0,t:0,depth:0}]
  const q=validate(p)
  decide(q,'shelves.0',1)
  const from=validate(q)
  const r=spread('shelvesMany',from,0,'all')
  assert.deepEqual(r.out,[{bay:1,state:'same'},{bay:2,state:'skip',why:'Rimuovi prima il separatore nello spazio da eliminare.'}])
  assert.deepEqual(r.q.bays[2],from.bays[2])
  assert.deepEqual(r.notes,['Vano 2: era già così','Vano 3 resta com’è: Rimuovi prima il separatore nello spazio da eliminare'])
  // «Vani larghi uguali» tocca solo quelli.
  const narrow=libreria()
  decide(narrow,'shelves.1',4)
  const s=spread('shelvesMany',validate(narrow),1,'same')
  assert.deepEqual(s.out,[{bay:0,state:'ok'}])
  assert.deepEqual(s.q.bays.map(b=>b.n),[4,4,2])
  assert.deepEqual(s.notes,['4 ripiani anche in Vano 1','Un solo passaggio: Annulla riporta tutto a prima'])
})

test('Stessa cassa · le quote di costruzione passano agli altri vani con cassetti; guide, numero e vani senza cassetti restano',()=>{
  let p=bancone()
  const ctx=previewContext(p)
  p=applyFronts(p,spaceTargets(ctx).slice(1,2),{front:'drawers',count:2},{ctx}).file
  const q=copy(p)
  Object.assign(q.bays[0].drawers,{sideT:12,floorT:8,under:14,boxJoint:'screws'})
  q.bays[2].drawers.railH=50
  const from=readProject(q)
  assert.deepEqual(boxBays(from,0),[1,2,3])
  assert.deepEqual(boxBays(from,4),[])
  const r=sameBoxes(from,0,boxBays(from,0))
  assert.deepEqual(r.out.map(o=>o.state),['ok','ok','ok'])
  for(const i of [1,2,3])for(const k of boxKeys)assert.deepEqual(r.q.bays[i].drawers[k],from.bays[0].drawers[k],'vano '+(i+1)+' · '+k)
  assert.deepEqual(r.q.bays.map(b=>b.drawers?.count),[3,2,3,3,undefined])
  assert.equal(r.q.bays[2].drawers.railH,50)
  assert.deepEqual(r.q.bays[0],from.bays[0]);assert.deepEqual(r.q.bays[4],from.bays[4])
  assert.deepEqual(design(r.q).hardwareIssues,[])
  const told=spread('boxesMany',from,0)
  assert.deepEqual(told.notes,['Stessa cassa anche in Fila 1 · vano 2, Fila 2 · vano 1, Fila 2 · vano 2','Un solo passaggio: Annulla riporta tutto a prima'])
  assert.deepEqual(told.q,r.q)
})

test('Stessa cassa · una quota che un vano non regge lo lascia com’era, con il motivo',()=>{
  const p=bancone(),q=copy(p)
  // Sponde alte quanto il vano basso: nei tre cassetti non entrano più.
  q.bays[0].drawers.count=1
  q.bays[0].drawers.height=300
  const from=readProject(q)
  const r=spread('boxesMany',from,0)
  assert.ok(r.out.every(o=>o.state==='skip'&&o.why),JSON.stringify(r.out))
  assert.deepEqual(r.q,from)
  assert.ok(r.notes.every(t=>/ resta com’è: /.test(t)))
})

test('Comandi nel pannello · compaiono solo dove c’è un altro vano a cui portarli',()=>{
  const p=validate(newProject())
  assert.match(shelfSpread({q:p,bay:0}),/^<section class="puSpread" role="group" aria-label="Stessi ripiani, numero e quote, anche in"><span>Stessi ripiani, numero e quote, anche in<\/span><button type="button" class="decisionCmd" data-do="shelvesMany" data-value="all">.*Tutti gli altri vani · 2<\/button><\/section>$/)
  assert.match(shelfSpread({q:libreria(),bay:1}),/Tutti gli altri vani · 2<\/button>.*data-value="same">.*Vani larghi uguali · 1<\/button>/)
  // Quando tutti gli altri vani sono larghi uguali basta una voce.
  assert.doesNotMatch(shelfSpread({q:p,bay:1}),/Vani larghi uguali/)
  assert.equal(shelfSpread({q:bancone(),bay:0}),'')
  const one=validate(newProject());decide(one,'bays',1)
  assert.equal(shelfSpread({q:validate(one),bay:0}),'')
  const b=bancone()
  assert.match(boxSpread({q:b,bay:0}),/data-do="boxesMany" >.*Stesse quote in tutti i vani con cassetti · 4<\/button>/)
  // Dal vano senza cassetti la sezione mostra il primo che li ha: il comando parte da lì.
  assert.equal(boxBay(b,4),0)
  assert.match(boxSpread({q:b,bay:4}),/con cassetti · 4</)
  assert.equal(boxSpread({q:validate(newProject()),bay:0}),'')
})

test('Separatori · uno in ogni spazio libero, del vano o del mobile; cassetti e separatori già presenti restano fuori',()=>{
  const p=validate(newProject())
  assert.deepEqual(freeSpaces(p).length,8)
  assert.deepEqual(freeSpaces(p,1),[{bay:1,space:0},{bay:1,space:1}])
  // Un cassetto sotto il primo ripiano del primo vano e un separatore nel secondo: quei due spazi non sono liberi.
  const ctx=previewContext(p)
  let q=applyFronts(p,[{unit:0,bay:0,space:0}],{front:'drawers',count:1},{ctx}).file
  q=copy(q);q.bays[1].partitions=[{space:0,left:0,t:0,depth:0}];q=validate(q)
  assert.deepEqual(freeSpaces(q).map(o=>o.bay+'.'+o.space),['0.1','0.2','1.1','2.0','2.1','2.2'])
  const before=copy(q),r=spread('partsMany',q,2,'bay')
  assert.deepEqual(q,before)
  assert.deepEqual(r.out,[{bay:2,space:0,state:'ok'},{bay:2,space:1,state:'ok'},{bay:2,space:2,state:'ok'}])
  assert.deepEqual(r.q.bays[2].partitions.map(o=>o.space),[0,1,2])
  assert.deepEqual([r.q.bays[0],r.q.bays[1]],[q.bays[0],q.bays[1]])
  assert.deepEqual(r.notes,['3 separatori aggiunti, al centro dello spazio: la quota si regola con Quote','Un solo passaggio: Annulla riporta tutto a prima'])
  const all=spread('partsMany',q,0,'all')
  assert.equal(all.out.filter(o=>o.state==='ok').length,6)
  assert.equal(design(all.q).parts.filter(o=>o.role==='partition').length,7)
  assert.deepEqual(freeSpaces(all.q),[])
  assert.deepEqual(readProject(copy(all.q)),all.q)
  // Comandi nel pannello: compaiono con almeno due spazi liberi, e dicono quanti.
  assert.match(partSpread({q,bay:2}),/Un separatore in ogni spazio libero<\/span>.*data-value="bay">.*Di questo vano · 3<\/button>.*data-value="all">.*Di tutto il mobile · 6<\/button>/)
  assert.doesNotMatch(partSpread({q,bay:1}),/Di questo vano/)
  assert.match(partSpread({q,bay:1,combined:true}),/Di tutto il modulo · 6</)
  assert.equal(partSpread({q:all.q,bay:0}),'')
})
