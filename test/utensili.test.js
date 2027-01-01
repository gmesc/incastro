import {test} from 'node:test'
import assert from 'node:assert/strict'
import {design,readProject,fromTemplate} from '../src/mobile.js'
import {newProject} from './storico.js'
import {production} from '../src/processo.js'
import {processDefaults} from '../src/opzioni.js'
import {previewContext} from '../src/strumenti.js'
import {toolParameters,parseTools,toolFile,mergeTools,applyTool} from '../src/utensili.js'

test('Importazione di un binario e frese, dati controllati e riutilizzabili',()=>{
  const p=newProject()
  const tools=parseTools('tipo;nome;corsa;diametro\nbinario;Binario lungo;2690;\nfresa;Fresa diritta;;4,5\ndomino;Giunzioni;;6')
  assert.deepEqual(parseTools(toolFile(tools)),tools)
  assert.deepEqual(mergeTools(tools,tools),tools)
  assert.equal(mergeTools(tools,[{...tools[0],corsa:2100}])[0].corsa,2100)
  assert.equal(p.estimate.rail,0)
  p.tools=tools
  p.domino.bit6=false
  tools.forEach(t=>applyTool(p,t))
  assert.equal(p.groove.bit,4.5)
  assert.equal(p.estimate.rail,2690)
  assert.equal(p.domino.bit6,true)
  assert.deepEqual(readProject(p).tools,tools)
  assert.deepEqual(fromTemplate(1,p).tools,tools)
  assert.doesNotThrow(()=>design(p))
})
test('Rifiuto di chiavi arbitrarie, numeri fuori scala e dati non riconosciuti',()=>{
  for(const t of [{tipo:'fresa',nome:'<script>',diametro:4},{tipo:'domino',nome:'Errata',diametro:7},
    {tipo:'binario',nome:'Lungo',corsa:10001},{tipo:'binario',nome:'Vuoto'},{tipo:'troncatrice',nome:'KS',larghezza:320},
    {tipo:'__proto__',nome:'a'},{tipo:'binario',nome:'Vuoto',corsa:700,onload:true}])
    assert.throws(()=>toolParameters([t]))
  for(const f of ['{}','null', 'tipo;nome;nome\nbinario;b;c','tipo;nome;corsa\nbinario;b;12x','a'.repeat(131073)])
    assert.throws(()=>parseTools(f))
  assert.throws(()=>readProject({...newProject(),tools:[{}]}))
})
test('KS 120 · tagli assegnati, limiti geometrici e solchi diversi',()=>{
  const ctx=previewContext(newProject()),opt={...processDefaults(),mitre:true,mitreMax:305,mitreDepth:88,ksKerf:ctx.stock.kerf}
  const run=patch=>production(ctx,{...opt,...patch})
  const ok=run({})
  assert.ok(ok.mitreReport.assigned>0)
  assert.equal(ok.mitreReport.assigned,ok.current.ops.filter(o=>o.tool==='mitre').length)
  for(const [patch,reason] of [[{mitreMax:1},'larghezza'],[{mitreDepth:1},'spessore'],[{ksKerf:3.9},'solco']]){
    const v=run(patch)
    assert.equal(v.mitreReport.assigned,0)
    assert.ok(v.mitreReport.message.includes(reason))
    assert.ok(!v.current.machines.find(o=>o.tool==='mitre'))
  }
})
