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
import {editFile} from '../src/percorso-composizione.js'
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
