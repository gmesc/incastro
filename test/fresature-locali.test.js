import test from 'node:test'
import assert from 'node:assert/strict'
import {design,readProject} from '../src/mobile.js'
import {newProject} from './storico.js'
import {previewContext} from '../src/strumenti.js'
import {correctionOptions} from '../src/scheda.js'
import {slideDefaults} from '../src/scorrevoli.js'
import {plinthDefaults} from '../src/rinforzi.js'
import {laboratorio} from '../src/laboratorio.js'
import {montaggio} from '../src/montaggio.js'
import {assemblyGuide} from '../src/percorso.js'
import {book} from '../src/stampa.js'
import {strips,stripSVG} from '../src/riscontri.js'
import {loadPath} from '../src/appoggi.js'
import {editBack} from '../src/schiene-progetto.js'

test('Cava S1 e piste sullo stesso fondo · schede distinte, prese effettive e riferimenti B alla scala di stampa',()=>{
  const p=newProject()
  Object.assign(p,{t:20,back:6,backMode:'groove',baseToBottom:true,plinth:{...plinthDefaults(),mode:'flush'},
    sliding:{...slideDefaults(),system:'wood',lowCut:6,highCut:9}})
  const q=correctionOptions(p,design(p)).find(o=>o.key==='depth').q
  const ctx=previewContext(q),m=ctx.model
  const lab=laboratorio(q,m,ctx.layout,{css:'',script:'',license:''},'')
  const ids=Array.from(lab.matchAll(/<article id="([^"]+)"/g),a=>a[1])
  assert.equal(ids.length,new Set(ids).size)
  assert.ok(ids.includes('groove-B1')&&ids.includes('routes-B1'))
  const trials=montaggio(q,m).map(o=>o.text).join(' ')
  assert.match(trials,/piste nel legno/i)
  assert.doesNotMatch(trials,/Centra la schiena|Allinea i listelli/)
  assert.match(assemblyGuide(ctx).map(o=>o.text).join(' '),/piste nel legno/i)
  const print=book(q,m,ctx.layout)
  assert.doesNotMatch(print,/schiena centrata/)
  assert.match(print,/B1 · 3,5 mm/)
  const panel=m.parts.find(o=>o.id==='B1')
  const sides=strips(q,m,panel)
  assert.ok(sides.some(s=>s.group.some(r=>r.groove?.source==='S1'&&r.groove.depth===4)))
  assert.ok(sides.some(s=>s.group.some(r=>r.groove?.source==='GI1'&&r.groove.depth===4)))
  assert.match(sides.map(stripSVG).join(' '),/GI1/)
})

test('Appoggio dei fianchi con scanalatura locale arrestata e passante',()=>{
  const p=newProject()
  Object.assign(p,{base:0,bottomFit:'cover',backMode:'groove'})
  const contact=()=>loadPath(p,design(readProject(p))).seats[0].area
  const normal=contact()
  editBack(p,'smart')
  const smart=contact()
  assert.ok(smart>normal)
  assert.ok(smart<p.t*p.d)
  p.floorSides=true
  p.base=80
  assert.equal(contact(),p.t*design(p).D)
})
