// Non-regressione dei difetti trovati nella revisione del montaggio automatico
// e della sostituzione dei tasselli. Mobili costruiti in memoria.
import test from 'node:test'
import assert from 'node:assert/strict'
import {design,readProject,newProject} from '../src/mobile.js'
import {setFastening} from '../src/serraggio.js'
import {setPattern,patternChoices} from '../src/montaggio-ui.js'
import {editFile} from '../src/percorso-composizione.js'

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
