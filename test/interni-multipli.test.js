// Ripiani e cassa dei cassetti portati negli altri vani con una sola conferma.
import test from 'node:test'
import assert from 'node:assert/strict'
import {newProject,readProject,design,validate,levelsOf,widthsOf} from '../src/mobile.js'
import {decide,projectUnit,replaceUnit} from '../src/decisioni.js'
import {changePartition} from '../src/interni.js'
import {readKitchen,shellOf} from '../src/cucina.js'
import {settle} from '../src/percorso-composizione.js'
import {frontExample} from '../src/esempi-schiena.js'
import {openBookcase} from '../src/scelta-mobile.js'
import {initialDetail} from '../src/dettagli.js'
import {correctionOptions} from '../src/scheda.js'
import {plinthDefaults} from '../src/rinforzi.js'
import {newProject as oak} from './storico.js'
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

const json=v=>JSON.parse(JSON.stringify(v))
const fronts=q=>design(q).parts.filter(o=>o.role==='door'||o.role==='drawerFace').map(o=>o.id+' '+o.size.slice(0,2).join('×'))
const keep='Ante o cassetti di questo vano cambierebbero insieme ai ripiani. Cambia i ripiani dal vano stesso.'

test('Stessi ripiani · un vano che perderebbe o cambierebbe ante, cassetti o schiena resta com’è, con il motivo',()=>{
  // Esempio dell'app «Madia con frontale alto»: vano 1 con un'anta intera, vano 2 con i cassetti e nessun ripiano, vano 3 con tre ante per spazio.
  const madia=readProject(json(frontExample()))
  assert.deepEqual(madia.bays.map(b=>[b.n,b.doors,b.zones?.length||0,!!b.drawers]),[[2,1,0,false],[0,0,0,true],[2,1,3,false]])
  const r=spread('shelvesMany',madia,1,'all')
  // L'anta intera del vano 1 non dipende dai ripiani: li riceve. Le tre ante del vano 3 sì: restano, e si dice perché.
  assert.deepEqual(r.out,[{bay:0,state:'ok'},{bay:2,state:'skip',why:keep}])
  assert.deepEqual(r.q.bays.map(b=>b.n),[0,0,2])
  assert.deepEqual(r.q.bays[2],madia.bays[2])
  assert.deepEqual(fronts(r.q),fronts(madia))
  assert.deepEqual(r.notes,['0 ripiani anche in Vano 1','Vano 3 resta com’è: '+keep.slice(0,-1),'Un solo passaggio: Annulla riporta tutto a prima'])
  // Un cassetto nello spazio alto e un'anta in quello di mezzo: scendendo a un ripiano sparirebbero cassetto e cassa.
  let p=validate(newProject())
  p=applyFronts(p,[{unit:0,bay:2,space:2}],{front:'drawers',count:1},{ctx:previewContext(p)}).file
  p=applyFronts(p,[{unit:0,bay:2,space:1}],{front:'single'},{ctx:previewContext(p)}).file
  const lost=spread('shelvesMany',p,1,'all')
  assert.deepEqual(lost.out,[{bay:0,state:'ok'},{bay:2,state:'skip',why:keep}])
  assert.equal(design(lost.q).drawers.length,1)
  assert.deepEqual(lost.q.bays[2],p.bays[2])
  // Una pila di due cassetti a tutta altezza: con un ripiano in più i frontali si dimezzerebbero.
  let pile=validate(newProject())
  decide(pile,'shelves.2',0)
  pile=validate(pile)
  pile=applyFronts(pile,[{unit:0,bay:2,space:0}],{front:'drawers',count:2},{ctx:previewContext(pile)}).file
  const half=spread('shelvesMany',pile,1,'all')
  assert.deepEqual(half.out.map(o=>[o.bay,o.state]),[[0,'ok'],[2,'skip']])
  assert.deepEqual(fronts(half.q),fronts(pile))
  // Schiene divise per vani: con meno ripiani sparirebbero pannelli di schiena. Nessun vano li riceve, niente cambia.
  const alternate=readProject(json(openBookcase())),less=copy(alternate)
  decide(less,'shelves.0',0)
  const from=validate(less),backs=q=>design(q).parts.filter(o=>o.role==='back').length
  const s=spread('shelvesMany',from,0,'all')
  assert.ok(s.out.every(o=>o.state==='skip'&&/^La schiena divisa per vani cambierebbe insieme ai ripiani\./.test(o.why)),JSON.stringify(s.out))
  assert.equal(s.q,from)
  assert.equal(backs(s.q),backs(from))
})

test('Avvisi nuovi · accessori sospesi e connettori senza posto lasciano quel vano com’era; un avviso che c’era già, rinumerato, non conta',()=>{
  // Bancone con «Fila 2 · vano 2» riaperto e i ripiani laterali in «Fila 2 · vano 3»: un separatore lì li sospenderebbe, con le ruote.
  let p=bancone()
  p=applyFronts(p,[{unit:0,bay:3,space:0}],{front:'open'},{ctx:previewContext(p)}).file
  const q=copy(p)
  q.details=[...q.details,initialDetail('sideShelves','V5.1')]
  const bench=readProject(q)
  assert.equal(design(bench).detailIssue,undefined)
  const r=spread('partsMany',bench,4,'all')
  assert.deepEqual(r.out,[{bay:3,space:0,state:'ok'},{bay:4,space:0,state:'skip',why:'Dettagli sospesi · Un ripiano laterale incontra un pannello o un frontale.'}])
  const m=design(r.q)
  assert.equal(m.detailIssue,undefined);assert.deepEqual(m.issues,[])
  assert.equal(m.parts.filter(o=>o.role==='base').length,0,'le ruote restano: nessuno zoccolo di ripiego')
  assert.equal(m.parts.filter(o=>o.role==='partition').length,1)
  assert.deepEqual(r.notes,['1 separatore aggiunto, al centro dello spazio: la quota si regola con Quote',
    'Fila 2 · vano 3 resta com’è: Dettagli sospesi · Un ripiano laterale incontra un pannello o un frontale','Un solo passaggio: Annulla riporta tutto a prima'])
  // Un passacavi sul ripiano che «Stessi ripiani» toglierebbe.
  const cable=validate(newProject())
  cable.details=[initialDetail('cable','R3.2')]
  const wired=validate(cable),c=spread('shelvesMany',wired,1,'all')
  assert.deepEqual(c.out.map(o=>[o.bay,o.state]),[[0,'ok'],[2,'skip']])
  assert.match(c.out[1].why,/^Dettagli sospesi · R3\.2 · Passacavi/)
  assert.equal(design(c.q).detailIssue,undefined)
  // Viti M6: ripiani allineati ai due lati di un divisorio non lasciano posto alla testa della vite.
  const screws=readProject({...copy(validate(newProject())),fastening:'m6'})
  assert.equal(design(screws).connectors.missing.length,0)
  const a=spread('shelvesMany',screws,0,'all')
  assert.deepEqual(a.out,[{bay:1,state:'skip',why:'R1.1 ↔ D1 · Accesso insufficiente per la testa della vite o per il barilotto.'},{bay:2,state:'same'}])
  assert.equal(a.q,screws)
  // Un'interferenza che c'è già cambia numero di mortasa quando entrano i ripiani: non è un avviso nuovo.
  const o=oak()
  Object.assign(o,{t:22,backMode:'groove',baseToBottom:true,plinth:{...plinthDefaults(),mode:'flush'}})
  o.groove.offset=13.5
  for(const b of o.bays)Object.assign(b,{n:2,levels:[]})
  o.bays[0].n=3
  const clash=readProject(json(o)),before=design(clash)
  assert.equal(before.issues.length,1);assert.match(before.issues[0],/^B1 · La mortasa G\d+ incontra la scanalatura\./)
  const known=spread('shelvesMany',clash,0,'all')
  assert.deepEqual(known.out.map(x=>x.state),['ok','ok'])
  assert.equal(design(known.q).issues.length,1);assert.notEqual(design(known.q).issues[0],before.issues[0])
  // Con una correzione locale il comando la fa decadere, come il campo del singolo vano: l'esito lo dice.
  const fixed=readProject(correctionOptions(clash,before).find(x=>x.q.corrections).q)
  assert.equal(design(fixed).issues.length,0)
  const dropped=spread('shelvesMany',fixed,0,'all')
  assert.deepEqual(dropped.out.map(x=>x.state),['ok','ok'])
  assert.equal(dropped.q.corrections,undefined)
  assert.deepEqual(dropped.notes,['3 ripiani anche in Vano 2, Vano 3','Giunti e cave ricalcolati senza le precedenti correzioni locali','Un solo passaggio: Annulla riporta tutto a prima'])
})

test('Composizione, riferimento «Cassa» · il comando per più vani non sposta la cassa del modulo',()=>{
  // Due moduli liberi con la cassa profonda 560; in M01 il vano 2 ha un ripiano e un cassetto sovrapposto nello spazio alto.
  const box={...newProject(0),name:'Modulo a due vani',w:900,h:720,d:560,base:0,back:6,backMode:'groove',bottomFit:'cover'}
  box.bays=[{n:0,doors:0,levels:[]},{n:1,doors:0,levels:[]}]
  let k=readKitchen({format:'incastro-cucina',version:1,name:'Prova',level:1440,modules:[{type:'custom',q:box,space:0},{type:'custom',q:copy(box),space:0}]})
  k=applyFronts(k,[{unit:0,bay:1,space:1}],{front:'drawers',count:1},{ctx:previewContext(k)}).file
  assert.equal(k.modules[0].q.d,578);assert.equal(shellOf(k.modules[0].q).d,560)
  // Gli stessi passi del percorso: copia, comando, e solo se qualche vano ha ricevuto, modulo sostituito e appoggi riallineati.
  const ctx=previewContext(k),file=copy(k),unit=projectUnit(file,0),before=copy(unit)
  const r=spread('shelvesMany',unit,0,'all',{code:'M01',mode:'shell'})
  const after=r.out.some(o=>o.state==='ok')?settle(replaceUnit(file,0,r.q),before,0,ctx):k
  assert.deepEqual(after.modules.map(a=>shellOf(a.q).d),[560,560])
  // Il cassetto sarebbe uscito con il ripiano: il vano resta com'è e l'esito nomina il modulo.
  assert.deepEqual(r.notes,['M01 · Vano 2 resta com’è: '+keep.slice(0,-1)])
  assert.equal(r.q,unit)
  assert.equal(design(after.modules[0].q).drawers.length,1)
})

test('«Erano già così» · niente cambia davvero: stesso progetto, correzioni locali comprese, qualunque sia l’ordine delle chiavi',()=>{
  // Una correzione locale dei giunti in una libreria con i tre vani già uguali.
  const o=oak()
  Object.assign(o,{t:22,backMode:'groove',baseToBottom:true,plinth:{...plinthDefaults(),mode:'flush'}})
  o.groove.offset=13.5
  for(const b of o.bays)Object.assign(b,{n:2,levels:[]})
  const raw=readProject(json(o)),fixed=readProject(correctionOptions(raw,design(raw)).find(x=>x.q.corrections).q)
  assert.ok(fixed.corrections);assert.equal(design(fixed).issues.length,0)
  const r=spread('shelvesMany',fixed,0,'all')
  assert.deepEqual(r.out,[{bay:1,state:'same'},{bay:2,state:'same'}])
  assert.deepEqual(r.notes,['Vano 2, Vano 3: erano già così'])
  assert.equal(r.q,fixed,'lo stesso oggetto: nessun passaggio di cronologia')
  assert.equal(design(r.q).issues.length,0)
  // Come nell'app, dove ogni gesto scrive le chiavi nel suo ordine: portata di un ripiano, poi un separatore.
  let p=validate(newProject())
  decide(p,'shelves.1',2);p=validate(copy(p))
  decide(p,'shelfLoad.1.0',35);p=validate(copy(p))
  changePartition(p,1,0,{});p=validate(copy(p))
  assert.notDeepEqual(Object.keys(p.bays[1]),Object.keys(readProject(copy(p)).bays[1]))
  const s=spread('shelvesMany',p,0,'all')
  assert.deepEqual(s.out,[{bay:1,state:'same'},{bay:2,state:'same'}])
  assert.equal(s.q,p)
  // Cassa e separatori: anche loro tornano il progetto di ingresso quando nessun vano cambia.
  const b=bancone()
  assert.equal(spread('boxesMany',b,0).q,b)
  assert.deepEqual(spread('boxesMany',b,0).notes,['Fila 1 · vano 2, Fila 2 · vano 1, Fila 2 · vano 2: erano già così'])
})

test('Stesse quote · ripiani di altro spessore nel vano che riceve finiscono alle quote del vano di partenza',()=>{
  // Nel vano 3 due ripiani da 40 mm: distribuiti da soli stanno a 288 e 616, quelli da 18 del vano 1 a 302,7 e 623,3.
  const p=validate(newProject())
  decide(p,'thickness.R3.1',40);decide(p,'thickness.R3.2',40)
  const q=validate(p)
  assert.deepEqual([levelsOf(q,q.bays[0]),levelsOf(q,q.bays[2])],[[302.7,623.3],[288,616]])
  const r=spread('shelvesMany',q,0,'all')
  assert.deepEqual(r.out,[{bay:1,state:'ok'},{bay:2,state:'ok'}])
  for(const b of r.q.bays)assert.deepEqual(levelsOf(r.q,b),[302.7,623.3])
  assert.deepEqual(r.q.bays[2].shelfT,q.bays[2].shelfT)
  // Le quote uniformi restano uniformi dove bastano: nel vano 2, con ripiani da 18, non si scrive alcuna quota.
  assert.deepEqual(r.q.bays[1].levels,[])
  // Quote scritte a mano nel vano che riceve: prende quelle del vano di partenza, non una distribuzione sua.
  const hand=copy(q)
  decide(hand,'board.R3.1',250)
  const h=validate(hand),t=spread('shelvesMany',h,0,'all')
  assert.notDeepEqual(levelsOf(h,h.bays[2]),[302.7,623.3])
  assert.deepEqual(levelsOf(t.q,t.q.bays[2]),[302.7,623.3])
  // Rifatto, dice che erano già così.
  assert.deepEqual(spread('shelvesMany',r.q,0,'all').out.map(o=>o.state),['same','same'])
})

test('Vani larghi uguali · un decimo di resto a cavallo del mezzo millimetro non li separa',()=>{
  // Spessore misurato 17,9 mm, larghezza 1162: tre vani uniformi con luci 363,5 / 363,4 / 363,5.
  const p=newProject()
  Object.assign(p,{t:17.9,w:1162})
  const q=validate(p)
  assert.deepEqual(widthsOf(q),[363.5,363.4,363.5])
  for(const bay of [0,1,2])assert.deepEqual(otherBays(q,bay,'same'),otherBays(q,bay,'all'),'dal vano '+(bay+1))
  assert.doesNotMatch(shelfSpread({q,bay:0}),/Vani larghi uguali/)
  // Un millimetro intero di differenza resta un'altra larghezza.
  assert.deepEqual(otherBays(libreria(),2,'same'),[])
})

test('Composizione · comandi ed esito dicono che si tocca solo il modulo in uso',()=>{
  const p=validate(newProject()),b=bancone()
  assert.match(shelfSpread({q:p,bay:0,combined:true}),/>Tutti gli altri vani del modulo · 2<\/button>/)
  assert.match(shelfSpread({q:libreria(),bay:1,combined:true}),/>Vani larghi uguali del modulo · 1<\/button>/)
  assert.match(boxSpread({q:b,bay:0,combined:true}),/>Stesse quote in tutti i vani con cassetti del modulo · 4<\/button>/)
  // Nel mobile singolo i testi restano quelli di prima.
  assert.match(shelfSpread({q:p,bay:0,combined:false}),/>Tutti gli altri vani · 2<\/button>/)
  assert.match(boxSpread({q:b,bay:0}),/>Stesse quote in tutti i vani con cassetti · 4<\/button>/)
  assert.deepEqual(spread('shelvesMany',p,0,'all',{code:'M02'}).notes,['2 ripiani anche in M02 · Vano 2','M02 · Vano 3: era già così','Un solo passaggio: Annulla riporta tutto a prima'])
  assert.match(spread('partsMany',p,2,'bay',{code:'M02'}).notes[0],/^3 separatori aggiunti/)
  const boxes=copy(b)
  boxes.bays[0].drawers.sideT=12
  assert.deepEqual(spread('boxesMany',readProject(boxes),0,undefined,{code:'M03'}).notes[0],'Stessa cassa anche in M03 · Fila 1 · vano 2, M03 · Fila 2 · vano 1, M03 · Fila 2 · vano 2')
})
