// Non-regressione dei difetti trovati nella revisione del montaggio automatico
// e della sostituzione dei tasselli. Mobili costruiti in memoria.
import test from 'node:test'
import assert from 'node:assert/strict'
import {design,readProject,newProject} from '../src/mobile.js'
// Spazi dei nomi interi: una funzione che nel codice di prima non c'era fa
// fallire la sua prova, non il caricamento di tutto il file.
import * as S from '../src/serraggio.js'
import * as R from '../src/regola-serraggio.js'
import * as G from '../src/giunti-locali.js'
import * as A from '../src/montaggio-automatico.js'
import * as U from '../src/montaggio-ui.js'
import * as D from '../src/giunti-locali-ui.js'
import * as P from '../src/segnali-giunti.js'
import * as Z from '../src/sostituzione-giunti.js'
import {editFile} from '../src/percorso-composizione.js'
import {readKitchen,assemble} from '../src/cucina.js'
import {makePattern} from '../src/modelli-modulari.js'
import {sharePlan} from '../src/unione.js'
const {setFastening,clampSummary}=S,{clampPlaces}=R,{jointChoices}=G,{clampNotes,jointItems,trialMany}=A,{setPattern,patternChoices}=U,{ruleText}=D

const make=(raw,level='ess',mode='d8')=>{
  const q=setFastening(structuredClone(raw),mode)
  delete q.clamping
  if(level)q.clamping=level
  const file=readProject(q)
  return {file,m:design(file)}
}
const count=(m,key)=>m.connectors.groups.filter(g=>g.key===key).length
const bench=()=>({...newProject(1),name:'Bancone',w:2000,h:900,d:700,base:0,bays:[0,1,2,3].map(()=>({n:1,doors:0,levels:[]}))})

test('Sequenza su tutti i giunti · «Nessuna · vale la base» toglie la sequenza',()=>{
  const file={...newProject(0),fastening:'d8',clamping:'ess'}
  assert.ok(patternChoices(file).length>=2)
  setPattern(file,'p1')
  assert.equal(file.jointPattern.layout,patternChoices(file)[1].layout)
  setPattern(file,'')
  assert.equal(file.jointPattern,undefined)
  // Dal percorso la stessa scelta arriva come `common.jointPattern` con chiave vuota.
  const chosen=editFile({...newProject(0),fastening:'d8',clamping:'ess'},0,'common.jointPattern','p0')
  assert.ok(chosen.jointPattern)
  assert.equal(editFile(chosen,0,'common.jointPattern','').jointPattern,undefined)
  // Una chiave che non è dell'elenco non sceglie una sequenza a caso.
  for(const key of ['p','x1','p99','0'])assert.equal(setPattern({...file,jointPattern:{name:'S / D / S',layout:'SDS'}},key).jointPattern,undefined,key)
  // Senza sequenza il livello torna a valere: i numeri sono quelli degli essenziali.
  const {m}=make(bench())
  const again=setPattern(setPattern({...bench(),fastening:'d8',clamping:'ess'},'p1'),'')
  assert.equal(count(design(readProject(again)),'kv'),count(m,'kv'))
})

test('Testi · uno solo al singolare, i ripiani contati come pezzi, le note dette una volta',()=>{
  assert.equal(S.connectorCount(1,'cam34'),'1 eccentrico')
  assert.equal(S.connectorCount(2,'cam34'),'2 eccentrici')
  assert.equal(S.connectorCount(1,'kv'),'1 KV')
  // Il bancone con gli eccentrici: un connettore solo sul divisorio che spezza la luce.
  const cam=make(bench(),'ess','cam34')
  const q=jointChoices(cam.file,cam.m).find(o=>o.ref==='D2|B1')
  assert.equal(q.kits.length,1)
  assert.equal(ruleText(cam.file,q),'Essenziali · divisorio che spezza la luce · 1 eccentrico al centro')
  const corner=jointChoices(cam.file,cam.m).find(o=>o.ref==='C1|F1')
  assert.equal(ruleText(cam.file,corner),'Essenziali · spigolo di scocca · 2 eccentrici agli estremi')
  const one={...cam.m,connectors:{...cam.m.connectors,groups:cam.m.connectors.groups.slice(0,1)}}
  assert.equal(clampSummary(cam.file,one).used,'1 eccentrico')
  assert.match(clampSummary(cam.file,one).text,/^1 eccentrico · /)
  assert.equal(clampSummary(cam.file,cam.m).used,'10 eccentrici')
  // Bollini: le stesse parole del passo.
  assert.deepEqual(P.pinCounts(corner),['2 connettori','2 tasselli'])
  assert.deepEqual(P.pinCounts(q),['1 connettore','4 tasselli'])
  assert.deepEqual(P.pinCounts({kits:[],domino:{count:1}}),['','1 tassello'])
  // Il ripiano che gli essenziali serrano non è per forza a metà fianco.
  assert.equal(clampPlaces.tie,'ripiano che trattiene il fianco')
  // Libreria: cinque ripiani, dieci giunti. La nota conta i ripiani.
  const lib=make(newProject(0))
  assert.equal(lib.m.parts.filter(o=>o.role==='shelf').length,5)
  const t=trialMany(lib.file,lib.m,jointItems(lib.file,lib.m),'swap')
  assert.ok(t.notes.includes('Su 5 ripiani restano meno tasselli di quelli chiesti dal carico.'),t.notes.join(' | '))
  // Un fianco con due tratti uguali oltre la soglia si nomina una volta.
  const tall=make({...newProject(0),w:600,h:2600,bays:[{n:1,doors:0,levels:[]}]})
  assert.equal(tall.m.connectors.clamping.open.length,4)
  assert.equal(clampNotes(tall.m)[0],'F1 · 1243 mm, F2 · 1243 mm di luce senza un pannello fisso da serrare.')
})

// Pensile basso: lo spigolo B1 ↔ F1 non ha accesso per il connettore, e dà un avviso.
const low=()=>({...newProject(2),name:'Pensile basso',w:1600,h:400,d:400,base:60,bays:[{n:4,doors:0,levels:[]},{n:2,doors:0,levels:[]}],fixed:false})
test('Riporta alla regola · toglie connettori e tasselli scelti a mano, i rinvii al montaggio restano',()=>{
  let {file,m}=make(low())
  const bad=jointChoices(file,m).filter(q=>q.problem)
  assert.deepEqual(bad.map(q=>q.ref),['B1|F1'])
  assert.ok(G.canDefer(bad[0]))
  // L'avviso rinviato al montaggio, più una scelta a mano su un altro giunto.
  file=readProject(G.deferJoints(file,bad,'squadretta in montaggio'))
  const corner=jointChoices(file,design(file)).find(q=>q.ref==='C1|F2')
  file=readProject(G.chooseFastener(file,corner,'domino'))
  m=design(file)
  assert.equal(m.connectors.missing.length,0)
  assert.equal(m.connectors.assembly.length,1)
  assert.deepEqual(Object.keys(file.fastenerOverrides).sort(),['B1|F1','C1|F2'])
  // «Giunti fuori regola» conta solo ciò che il comando toglie.
  assert.deepEqual(A.ruleChoices(file),['C1|F2'])
  assert.match(U.assemblyEditor(file,m,{manual:false,picked:new Set(),solution:'two'}),/<span class="puOutside">1 giunto fuori regola<\/span>/)
  const cleared=A.clearChoices(file)
  assert.deepEqual(cleared.fastenerOverrides,{'B1|F1':file.fastenerOverrides['B1|F1']})
  const after=design(readProject(cleared))
  assert.equal(after.connectors.missing.length,0,'il rinvio resta: l’avviso non torna')
  assert.equal(after.connectors.assembly[0].note,'squadretta in montaggio')
  assert.deepEqual(file.fastenerOverrides['C1|F2'],'domino','la prova non tocca il progetto')
  // Lo stesso sui giunti scelti: torna alla regola solo la scelta a mano.
  const picked=jointItems(file,m).filter(q=>q.custom)
  assert.equal(picked.length,2)
  const back=trialMany(file,m,picked,'auto')
  assert.deepEqual(back.refs,['C1|F2'])
  assert.deepEqual(Object.keys(back.file.fastenerOverrides),['B1|F1'])
  // Senza altre scelte non c'è nulla da riportare, e nulla da contare.
  const only=A.clearChoices(file)
  assert.deepEqual(A.ruleChoices(only),[])
  assert.equal(trialMany(only,design(readProject(only)),jointItems(only,design(readProject(only))).filter(q=>q.custom),'auto').file,null)
  assert.doesNotMatch(U.assemblyEditor(only,design(readProject(only)),{manual:false,picked:new Set(),solution:'two'}),/fuori regola|ruleAll/)
  // Quote a mano dei tasselli e scelte senza connettori tornano anch'esse alla regola.
  const wood={...newProject(0),fastening:'d8',clamping:'ess',fastenerOverrides:{'R1.1|F1':{mode:'wood',wood:[60,240]},'R1.2|F1':'glued'}}
  assert.equal(A.clearChoices(wood).fastenerOverrides,undefined)
})

test('Più giunti insieme · il giunto opposto che cambia senza essere scelto entra nel prima e dopo',()=>{
  // Madia con un connettore per giunto: un MSV scelto a mano lega R1.1|D1 a R2.1|D1.
  const start=make(newProject(1),'')
  const one=jointChoices(start.file,start.m).find(q=>q.ref==='R1.1|D1')
  const file=readProject(G.chooseFastener(start.file,one,'msv')),m=design(file)
  const items=jointItems(file,m),side=items.filter(q=>q.ref==='R1.1|D1'),pair=items.filter(q=>['R1.1|D1','R2.1|D1'].includes(q.ref))
  assert.equal(pair.length,2)
  // Scelto un lato solo: l'altro perde l'MSV e segue la regola del progetto.
  const t=trialMany(file,m,side,'domino')
  assert.equal(t.text,'3 tasselli + 1 MSV → 3 tasselli')
  assert.deepEqual(t.linked,[{ref:'R2.1|D1',name:'R2.1 ↔ D1',text:'3 tasselli + 1 MSV → 3 tasselli + 1 KV'}])
  assert.ok(t.notes.includes('Cambia anche R2.1 ↔ D1, che non è fra i giunti scelti: 3 tasselli + 1 MSV → 3 tasselli + 1 KV.'),t.notes.join(' | '))
  const after=jointChoices(readProject(t.file),design(readProject(t.file))).find(q=>q.ref==='R2.1|D1')
  assert.deepEqual([after.custom,after.kits.map(k=>k.key)],[undefined,['kv']],'il testo dice ciò che poi si calcola')
  // Anche il ritorno alla regola di un lato solo lo dice.
  const back=trialMany(file,m,side,'auto')
  assert.equal(back.linked.length,1)
  assert.match(back.notes.join(' '),/Anche R2\.1 ↔ D1, che non è fra i giunti scelti, perde la sua scelta a mano/)
  // Scelti tutti e due non c'è nulla da aggiungere: sono nel prima e dopo.
  const both=trialMany(file,m,pair,'domino')
  assert.deepEqual(both.linked,[])
  assert.doesNotMatch(both.notes.join(' '),/non è fra i giunti scelti/)
  // Dove l'opposto non cambia non si dice nulla.
  const plain=make(bench())
  assert.deepEqual(trialMany(plain.file,plain.m,jointItems(plain.file,plain.m).filter(q=>q.place==='corner'),'domino').linked,[])
})
test('Più giunti insieme · i rifiuti che arrivano uno alla volta non azzerano i giunti buoni',()=>{
  const {file,m}=make(bench(),'min'),shelves=jointItems(file,m).filter(q=>q.place==='shelf')
  assert.equal(shelves.length,8)
  // Una prova che a ogni giro rifiuta un solo giunto: il primo, poi il secondo… per quattro giri.
  const refused=shelves.slice(0,4).map(q=>q.ref)
  let turns=0
  const preview=next=>{
    turns++
    const model=design(readProject(next)),hit=refused.find(ref=>next.fastenerOverrides?.[ref])
    if(hit)model.connectors.missing.push({key:'kv',n:1,ref:hit,reason:hit+' · rifiutato dalla prova',detail:'Rifiutato dalla prova'})
    return model
  }
  const t=trialMany(file,m,shelves,'add',preview)
  assert.equal(turns,5)
  assert.equal(t.count,4,'i quattro giunti buoni si applicano')
  assert.deepEqual(Object.keys(t.file.fastenerOverrides).sort(),shelves.slice(4).map(q=>q.ref).sort())
  assert.deepEqual(t.skipped.map(o=>o.ref),refused)
  assert.ok(t.skipped.every(o=>o.name&&o.reason==='Rifiutato dalla prova'))
  assert.equal(t.text,'16 tasselli → 16 tasselli + 4 KV')
  assert.equal(count(design(readProject(t.file)),'kv'),12)
  // Se la prova li rifiuta tutti non c'è nulla da applicare, e tutti sono elencati.
  const none=trialMany(file,m,shelves.slice(0,4),'add',preview)
  assert.deepEqual([none.count,none.file,none.skipped.length],[0,null,4])
})

test('Numero e posizione · «Applica anche ad altri giunti» non cancella la scelta appena scritta sull’opposto',()=>{
  // Madia: un MSV a mano con quota sul ripiano, poi il mobile si accorcia e l'MSV non entra più.
  const start=make(newProject(1))
  const first=jointChoices(start.file,start.m).find(q=>q.ref==='R1.1|D1')
  let file=readProject(G.chooseFastener(start.file,first,[{key:'msv',at:300}]))
  assert.equal(count(design(file),'msv'),1)
  file=readProject({...file,d:330})
  const m=design(file),items=jointChoices(file,m)
  const q=items.find(o=>o.ref==='R1.1|D1'),mate=q.opposite
  assert.equal(mate.ref,'R2.1|D1')
  assert.deepEqual([q.kits.length,mate.kits.length,m.connectors.missing.length],[0,0,1],'l’MSV non entra più: nessun kit, un avviso')
  // Dall'editor del giunto: un KV a quota automatica, ripetuto sul giunto opposto.
  const row=[{key:'kv',at:null}]
  const next=Z.repeatChoice(file,[q,mate],()=>row)
  assert.deepEqual(next.fastenerOverrides,{'R1.1|D1':row,'R2.1|D1':row})
  const after=design(readProject(next)),now=jointChoices(readProject(next),after)
  assert.deepEqual(['R1.1|D1','R2.1|D1'].map(ref=>now.find(o=>o.ref===ref).kits.map(k=>k.key)),[['kv'],['kv']])
  assert.equal(after.connectors.missing.length,0)
  assert.deepEqual(Z.repeatChoice(file,[mate,q],()=>row).fastenerOverrides,{'R2.1|D1':row,'R1.1|D1':row},'in qualunque ordine')
  assert.ok(file.fastenerOverrides['R1.1|D1'].some(o=>o.key==='msv'),'il progetto di partenza resta com’è')
  // Un MSV che sta al suo posto si cambia da un lato solo, come prima.
  const placed=readProject(G.chooseFastener(start.file,first,'msv')),pm=design(placed)
  const a=jointChoices(placed,pm).find(o=>o.ref==='R1.1|D1')
  assert.throws(()=>Z.repeatChoice(placed,[a,a.opposite],()=>row),/Seleziona un solo lato per ogni giunto MSV condiviso/)
  assert.throws(()=>Z.repeatChoice(start.file,[first,first.opposite],()=>[{key:'msv',at:null}],true),/Seleziona un solo lato/)
  // Un rifiuto porta il nome del giunto, e nulla viene scritto.
  const plinth=jointChoices(start.file,start.m).find(o=>o.ref==='Z3|Z1')
  assert.throws(()=>Z.repeatChoice(start.file,[first,plinth],()=>'msv'),/^Error: Z3 ↔ Z1 · Per MSV servono due elementi allineati/)
  // Un giunto solo: la stessa scrittura di chooseFastener.
  assert.deepEqual(Z.repeatChoice(start.file,[first],()=>'kv'),G.chooseFastener(start.file,first,'kv'))
})

// Gli attributi di un pulsante del passo, letti dal suo HTML.
const button=(html,mark)=>{
  const tag=html.match(new RegExp('<button[^>]*'+mark+'[^>]*>'))?.[0]||''
  return Object.fromEntries(['aria-pressed','aria-expanded','aria-controls'].map(k=>[k.slice(5),tag.match(new RegExp(k+'="([^"]*)"'))?.[1]]))
}
test('Quanti connettori? · premuto è la regola del progetto, l’apertura del pannello sta su aria-expanded',()=>{
  const ess=make(bench()),min=make(bench(),'min'),old=make(bench(),'')
  const ask=(o,manual)=>U.assemblyEditor(o.file,o.m,{manual,picked:new Set(),solution:'two'})
  const both=html=>[button(html,'data-value="ess"'),button(html,'data-do="manualJoints"')]
  // Essenziali: premuto, con il pannello chiuso o aperto da chi lavora.
  let html=ask(ess,null)
  assert.deepEqual(both(html),[{pressed:'true',expanded:undefined,controls:undefined},{pressed:'false',expanded:'false',controls:undefined}])
  assert.doesNotMatch(html,/puManual/)
  html=ask(ess,true)
  assert.deepEqual(both(html),[{pressed:'true',expanded:undefined,controls:undefined},{pressed:'false',expanded:'true',controls:'puManual'}])
  assert.match(html,/<div class="puManual" id="puManual">/)
  assert.equal(button(html,'data-value="min"').pressed,'false')
  // Una base: premuta la sequenza manuale e la base, aperta finché non la si chiude.
  html=ask(min,null)
  assert.deepEqual(both(html),[{pressed:'false',expanded:undefined,controls:undefined},{pressed:'true',expanded:'true',controls:'puManual'}])
  assert.equal(button(html,'data-value="min"').pressed,'true')
  html=ask(min,false)
  assert.deepEqual(both(html),[{pressed:'false',expanded:undefined,controls:undefined},{pressed:'true',expanded:'false',controls:undefined}])
  assert.doesNotMatch(html,/puManual/)
  assert.match(html,/Ora vale <b>«Solo spigoli»<\/b>\. Apri la sequenza manuale/)
  // File di ieri, con i connettori e senza livello: la risposta è «Sequenza manuale».
  assert.deepEqual(both(ask(old,null))[1],{pressed:'true',expanded:'true',controls:'puManual'})
  assert.match(ask(old,false),/Ora vale <b>Un connettore per giunto<\/b>/)
  for(const [o,manual,open] of [[ess,null,false],[ess,true,true],[ess,false,false],[min,null,true],[min,true,true],[min,false,false],[old,null,true]])
    assert.equal(U.manualOpen(o.file,{manual}),open)
  // Dove il livello non vale non c'è nulla da aprire.
  assert.equal(U.manualOpen({fastening:'m6',clamping:'ess'},{manual:true}),false)
  assert.equal(U.manualOpen({fastening:'domino'},{manual:true}),false)
})
test('Quanti connettori? · Annulla e Ripeti, base ed essenziali: i bollini scelgono solo a pannello aperto',()=>{
  const ess=make(bench()),min=make(bench(),'min')
  let now=ess,commits=0
  const root={addEventListener(){},querySelector:()=>null}
  const c=U.assemblyControl({root,state:()=>({file:now.file,m:now.m,ctx:{model:now.m},combined:false}),render(){},commit(file){commits++;now=make(file,file.clamping);return true}})
  const run=(key,value)=>c.run(key,value,structuredClone(now.file),now.file)
  assert.equal(c.picking(),false,'essenziali: i bollini aprono il giunto')
  run('manualJoints')
  assert.deepEqual([c.picking(),commits],[true,0],'aprire il pannello non scrive nulla')
  run('clamping','min')
  assert.deepEqual([now.file.clamping,c.picking(),commits],['min',true,1])
  // Annulla: il progetto torna sugli essenziali, il pannello aperto da chi lavora resta aperto.
  now=ess
  assert.equal(c.picking(),true)
  assert.equal(button(U.assemblyEditor(now.file,now.m,c.ui),'data-value="ess"').pressed,'true')
  // Ripeti, poi il pannello si chiude con una base scelta: i bollini tornano ad aprire la finestra.
  now=min
  run('manualJoints')
  assert.deepEqual([c.picking(),commits,now.file.clamping],[false,1,'min'])
  run('manualJoints')
  assert.equal(c.picking(),true)
  // «Meccanici essenziali» scrive un passaggio e rende il pannello al progetto.
  run('clamping','ess')
  assert.deepEqual([now.file.clamping,c.picking(),commits,c.ui.manual],['ess',false,2,null])
  // Annulla riporta alla base: il pannello segue il progetto e si riapre.
  now=min
  assert.equal(c.picking(),true)
  // In una composizione non ci sono bollini da scegliere; un file nuovo riparte dal progetto.
  assert.equal(c.picking(true),false)
  run('manualJoints')
  c.reset()
  assert.deepEqual([c.ui.manual,c.picking()],[null,true])
  now=ess
  assert.equal(c.picking(),false)
})

// Composizioni dei modelli del menu, separate e unite («fianco in comune»), con KV/MSV D8.
const composed=(raw,level='ess')=>{
  const file=readKitchen({...raw,fastening:'d8',...(level?{clamping:level}:{})})
  return {file,m:assemble(file).model}
}
const joined=id=>{
  const f=readKitchen(makePattern(id))
  return sharePlan(f,{...assemble(f),file:f},{adjust:true}).file
}
// Due casse a cappello con fondo e cielo passanti, come nella libreria a pannelli condivisi.
const box=(w,h,n=0)=>{
  const q={...newProject(4),w,h,d:320,t:18,topFit:'cover',bottomFit:'cover'}
  q.bays[0].n=n
  return {type:'custom',q,space:0,rise:0}
}
const shelving=(...modules)=>({format:'incastro-cucina',version:2,sharedPanels:{fullTop:false},name:'Libreria',level:1440,modules})
const numbers=m=>[count(m,'kv'),count(m,'msv'),m.tenons.length,m.connectors.missing.length]
// I pannelli che chiudono le casse: fianchi, fondi, cieli e pannelli in comune.
const shell=m=>m.parts.filter(o=>['side','top','bottom'].includes(o.role)||/^(RP|MP)\d+$/.test(o.id))
const unheld=m=>{
  const held=new Set(m.connectors.groups.flatMap(g=>g.members))
  return shell(m).filter(o=>!held.has(o.id)).map(o=>o.id)
}
test('Essenziali · composizioni unite: ogni cassa è serrata anche contro il montante in comune',()=>{
  for(const [id,expected,corners] of [['madia',[8,8,46,0],12],['tavola',[8,8,40,0],12],['bar',[8,8,40,0],12],['nicchia',[20,8,60,0],14]]){
    const {file,m}=composed(joined(id))
    assert.deepEqual(numbers(m),expected,id)
    assert.deepEqual(unheld(m),[],id+' · nessun pannello di scocca senza connettori')
    assert.equal(m.connectors.patternSkipped,undefined,id)
    const refs=Object.values(m.connectors.clamping.refs)
    assert.equal(refs.filter(r=>r.place==='corner').length,corners,id)
    assert.ok(refs.filter(r=>r.place==='corner').every(r=>r.choice==='two'),id)
    // Due spigoli allineati sullo stesso montante condividono gli MSV: mai due KV uno contro l'altro.
    for(const g of m.connectors.groups)if(g.key==='msv')assert.ok(g.members.some(v=>/^MP\d+$/.test(v))&&g.members.length===3,id+' · '+g.members)
    assert.ok(!clampNotes(m).some(t=>/nessun connettore|non entrano|non serrabil/.test(t)),id)
    assert.equal(A.levelPreview(file,m,'ess').missing,0,id)
    // I gruppi della scelta di più giunti leggono gli stessi spigoli.
    assert.equal(jointItems(file,m).filter(q=>q.place==='corner').length,corners,id)
  }
  const madia=composed(joined('madia'))
  assert.equal(A.clampWhere(madia.file,madia.m),'16 sugli spigoli di scocca')
  assert.equal(A.startPreview(readKitchen({...joined('madia'),fastening:'domino'})).used,'8 KV · 8 MSV')
  // La nicchia: il passante fra i due moduli sovrapposti è cielo dell'uno e fondo dell'altro. Dall'altra
  // parte del montante non c'è uno spigolo: due KV per capo, nessun MSV.
  const niche=composed(joined('nicchia')).m
  const onPass=niche.connectors.groups.filter(g=>g.members.includes('RP1'))
  assert.deepEqual([onPass.length,onPass.every(g=>g.key==='kv')],[4,true])
  // Separati, i moduli restano com'erano: otto connettori per cassa.
  assert.deepEqual(numbers(composed(readKitchen(makePattern('madia'))).m),[24,0,54,0])
})
test('Essenziali · fondo e cielo passanti: i fianchi e il montante in comune sono spigoli, e spezzano la luce',()=>{
  const two=composed(shelving(box(600,700),box(600,700)))
  assert.deepEqual(numbers(two.m).slice(0,2),[12,0])
  assert.deepEqual(unheld(two.m),[])
  assert.deepEqual(Object.values(two.m.connectors.clamping.refs).map(r=>r.place+'/'+r.choice),Array(6).fill('corner/two'))
  assert.equal(A.clampWhere(two.file,two.m),'12 sugli spigoli di scocca')
  assert.equal(A.startPreview(readKitchen({...shelving(box(600,700),box(600,700)),fastening:'domino'})).used,'12 KV')
  // Tre casse: 2000 mm di passante, ma ogni montante in comune è già serrato e non resta luce aperta.
  const three=composed(shelving(box(600,1400,1),box(800,1400,1),box(600,1400,1))).m
  assert.deepEqual(unheld(three),[])
  assert.equal(three.connectors.clamping.open,undefined)
  assert.equal(Object.values(three.connectors.clamping.refs).filter(r=>r.place==='corner').length,8)
})
test('Composizioni unite · i livelli rispettano i carichi anche sul lato opposto del passante',()=>{
  // Nella madia a livello massimo un MSV in meno lascia i tre tasselli richiesti.
  const before={madia:{'':[6,6,70,0],min:[8,0,62,0],mid:[8,6,62,0],max:[12,10,44,0]},nicchia:{'':[18,4,86,0],min:[8,0,78,0],mid:[10,4,78,0],max:[36,7,52,0]},
    griglia:{'':[4,2,30,0],min:[8,0,22,0],mid:[8,2,22,0],max:[8,4,14,0]}}
  for(const [id,rows] of Object.entries(before))for(const [level,row] of Object.entries(rows)){
    const {m}=composed(joined(id),level)
    assert.deepEqual(numbers(m),row,id+' · '+(level||'senza livello'))
    for(const j of m.joints)if(m.parts.find(p=>p.id===j.edge)?.role==='shelf')assert.ok(j.marks.length>=j.byLoad,j.edge)
  }
})
test('Essenziali · «Senza DOMINO»: due connettori per spigolo come dice la regola, e il testo dice il resto',()=>{
  for(const [k,kv] of [[0,22],[1,18],[2,10]]){
    const {file,m}=make({...newProject(k),method:'none'}),refs=m.connectors.clamping.refs
    assert.equal(m.tenons.length,0)
    const corners=jointChoices(file,m).filter(q=>refs[q.ref]?.place==='corner')
    assert.equal(corners.length,4)
    assert.ok(corners.every(q=>q.kits.length===2&&refs[q.ref].choice==='two'),newProject(k).name)
    assert.equal(count(m,'kv'),kv,newProject(k).name)
    // Gli stessi due per spigolo che dà la soluzione a mano «Due connettori agli estremi».
    const t=trialMany(file,m,jointItems(file,m).filter(q=>q.place==='corner'),'two')
    assert.equal(t.text,'nessun tassello + 8 KV → nessun tassello + 8 KV')
    assert.match(R.clampHelp('ess',file),/Dove mancano i tasselli in legno ogni giunto interno e lo zoccolo prendono un connettore: se non entra resta l’avviso\.$/)
    assert.ok(clampNotes(m).includes('Senza tasselli in legno nulla allinea i pannelli: ogni giunto interno prende un connettore.'))
  }
  // Sotto i 200 mm di contatto resta un connettore solo, come con i tasselli.
  const low=make({...newProject(2),d:180,method:'none'}).m
  assert.ok(Object.values(low.connectors.clamping.refs).filter(r=>r.place==='corner').every(r=>r.choice==='one'))
  // Con i tasselli il testo e i numeri non cambiano.
  assert.doesNotMatch(R.clampHelp('ess',make(newProject(0)).file),/Dove mancano/)
  assert.deepEqual([0,1,2].map(k=>count(make(newProject(k)).m,'kv')),[8,10,8])
  assert.deepEqual(clampNotes(make(newProject(0)).m),[])
})
test('Essenziali · spigoli a 45° o a denti: contati, detti, e la luce del pannello valutata lo stesso',()=>{
  // Cielo a 45° sui due fianchi: lì un connettore non ha sede.
  const mitre=make({...newProject(0),mitres:['C1:F1','C1:F2']})
  assert.deepEqual(mitre.m.connectors.clamping.bare,[{edge:'C1',face:'F1',mitre:true},{edge:'C1',face:'F2',mitre:true}])
  assert.equal(count(mitre.m,'kv'),4)
  assert.ok(clampNotes(mitre.m).includes('C1 ↔ F1, C1 ↔ F2 · spigoli a 45° non serrabili: vanno incollati.'),clampNotes(mitre.m).join(' | '))
  const row=A.levelPreview(mitre.file,mitre.m,'ess')
  assert.deepEqual([row.kits,mitre.m.connectors.missing.length,row.missing],[4,0,2],'i due spigoli contano fra gli avvisi della riga')
  assert.equal(A.startPreview(readProject({...newProject(0),mitres:['C1:F1','C1:F2'],fastening:'domino'})).missing,2)
  assert.match(U.assemblyEditor(mitre.file,mitre.m,{manual:null,picked:new Set(),solution:'two'}),/<span class="puWarn">2 avvisi<\/span>.*spigoli a 45° non serrabili: vanno incollati\./s)
  // Cielo a denti su una madia larga 1600: il divisorio spezza la luce del cielo come quella del fondo.
  const finger=make({...newProject(1),details:[{id:'finger',target:'C1|F1',teeth:7},{id:'finger',target:'C1|F2',teeth:7}]})
  assert.deepEqual(finger.m.connectors.clamping.bare.map(o=>[o.edge,o.face,o.mitre]),[['C1','F1',false],['C1','F2',false]])
  const refs=finger.m.connectors.clamping.refs,spans=Object.keys(refs).filter(ref=>refs[ref].place==='span').sort()
  assert.equal(spans.length,2)
  assert.deepEqual(spans.map(ref=>ref.split('|')[1]).sort(),['B1','C1'],'lo stesso divisorio serrato a fondo e a cielo')
  assert.equal(count(finger.m,'kv'),6)
  assert.ok(clampNotes(finger.m).includes('C1 ↔ F1, C1 ↔ F2 · spigoli a denti o a vista non serrabili: vanno incollati.'))
  // Un mobile con tutti gli spigoli serrabili non ha né nota né avvisi in più.
  const plain=make(bench())
  assert.equal(plain.m.connectors.clamping.bare,undefined)
  assert.deepEqual([A.levelPreview(plain.file,plain.m,'ess').missing,clampNotes(plain.m)],[0,[]])
})
test('Essenziali · lo spigolo rimasto con un connettore solo e il pannello senza connettori si dicono nel passo',()=>{
  // Madia bassa con i fianchi a terra: sul fondo, a sinistra, due connettori non hanno accesso.
  const q={...newProject(1),w:2400,h:400,d:560,base:80,floorSides:true,back:0,bays:[4,1,3,1].map(n=>({n,doors:0,levels:[]}))}
  const {file,m}=make(q)
  assert.deepEqual(Object.keys(m.connectors.patternSkipped),['B1|F1'])
  assert.equal(jointChoices(file,m).find(o=>o.ref==='B1|F1').kits.length,1)
  assert.equal(m.connectors.missing.length,0)
  assert.deepEqual(A.clampGaps(m),{bare:[],reduced:['B1 ↔ F1'],loose:[]})
  assert.ok(clampNotes(m).includes('B1 ↔ F1 · due connettori non entrano: ne resta uno al centro.'))
  assert.equal(A.levelPreview(file,m,'ess').missing,1)
  assert.equal(A.clampReport(file,m).missing,1)
  // Vale per ogni base: anche «Solo spigoli» lì ne mette uno solo.
  const min=make(q,'min')
  assert.equal(A.levelPreview(min.file,min.m,'min').missing,1)
  // Un pannello di scocca senza nessun connettore, non spiegato da un avviso o da una scelta, si nomina.
  const b=make(bench()),bare={...b.m,connectors:{...b.m.connectors,groups:b.m.connectors.groups.filter(g=>!g.members.includes('C1'))}}
  assert.deepEqual(A.clampGaps(bare).loose,['C1'])
  assert.ok(clampNotes(bare).includes('C1 · nessun connettore: resta sui soli tasselli.'))
  assert.equal(A.clampReport(b.file,bare).missing,1)
  const chosen={...bare,connectors:{...bare.connectors,fastenerOverrides:{'C1|F1':'domino'}}}
  assert.deepEqual(A.clampGaps(chosen).loose,[],'una scelta a mano non è una mancanza della regola')
})
