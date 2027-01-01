import test from 'node:test'
import assert from 'node:assert/strict'
import { design, fmt, stockOf, templates } from '../src/mobile.js'
import {newProject} from './storico.js'
import { plan } from '../src/tagli.js'
import { book } from '../src/stampa.js'

function render(p) {
  const m = design(p)
  const layout = plan(m.parts, stockOf(p))
  const html = book(p,m,layout)
  return { m, layout, html }
}

function checkAll(p) {
  const {m,layout,html} = render(p)
  assert.deepEqual(layout.unplaced, [])
  assert.doesNotMatch(html,/undefined|NaN|Infinity|<script\b/)
  const pages = html.split('<article class="sp-page">').slice(1)
  assert.ok(pages.length > 1)
  pages.forEach((page,i) => assert.ok(page.includes('Pag. '+(i+1)+' / '+pages.length)))
  assert.equal(html.match(/<svg /g).length,layout.sheets.length+1+Number(!!m.groove))
  assert.equal(html.match(/class="sp-elevation"/g).length,1)
  assert.match(html,/Fronte senza ante/)
  assert.equal((html.match(/data-print-joint=/g) ?? []).length, m.joints.length)
  const ids = Array.from(html.matchAll(/data-print-piece="([^"]+)"/g), m=>m[1])
  assert.deepEqual(ids,m.parts.map(q=>q.id))
  const cuts = Array.from(html.matchAll(/data-print-cut="(\d+)"/g), m=>Number(m[1]))
  assert.deepEqual(cuts,layout.sheets.flatMap(s=>s.cuts.map((c,i)=>i+1)))
  for (const [i,s] of layout.sheets.entries()) {
    assert.ok(html.includes('Foglio '+(i+1)+' di '+layout.sheets.length))
    for (const item of s.items) {
      const row = html.split('data-print-piece="'+item.id+'"')[1].split('</tr>')[0]
      assert.ok(row.includes('<td>'+(i+1)+'</td><td>'+(item.rotated?'90°':'—')+'</td>'))
    }
  }
}

test('Ogni commessa riporta tutti i pezzi, i fogli, le passate e i centri', () => {
  templates.forEach((t,i)=>checkAll(newProject(i)))
  const mobile = newProject()
  mobile.w = 1800
  mobile.h = 2200
  mobile.stock.h = 2250
  mobile.bays = Array.from({length:6},()=>({n:12,doors:0,levels:[]}))
  checkAll(mobile)
})

test('Quote relative distinte dalle origini sul foglio e lato del solco corretto', () => {
  const p = newProject(0,{saw:'dewalt',dewalt:2.35,trim:7.5})
  p.grain = false
  const {html,layout} = render(p)
  assert.match(html,/DeWalt DWE7492 · Solco 2,35 · Rifilo 7,5 per lato/)
  assert.match(html,/Vena libera/)
  const rows = html.split(/data-print-cut="\d+">/).slice(1)
  layout.sheets.flatMap(s=>s.cuts).forEach((c,i) => {
    const row = rows[i].split('</tr>')[0]
    assert.ok(row.includes(fmt(c.section.x)+' · '+fmt(c.section.y)))
    assert.ok(row.includes('<b>'+fmt(c.size)+'</b> '+(c.axis==='x'?'da sinistra':'dall’alto')))
    assert.ok(row.includes(c.axis==='x'?'A destra':'In basso'))
  })
})

test('Quote di posizionamento anche senza giunti e nome progetto neutralizzato', () => {
  const p = newProject()
  p.name = '<script>alert(1)</script> & "legno"'
  p.bays[0].levels = [213.7,515]
  p.method = 'none'
  p.fixed = false
  const {html} = render(p)
  assert.match(html,/&lt;script&gt;alert\(1\)&lt;\/script&gt; &amp; &quot;legno&quot;/)
  assert.doesNotMatch(html,/<script>|data-print-joint|DOMINO/)
  assert.match(html,/213,7 · 515/)
  assert.match(html,/mobili con 1 mm di gioco per lato/)
})

test('Assi della costa e della faccia con quote da bordi diversi', () => {
  const p = newProject()
  p.t = 18
  const {html,m} = render(p)
  assert.match(html,/metà spessore, 9 mm/)
  assert.match(html,/suola fissa è a 10 mm e non coincide/)
  for (const [i,j] of m.joints.entries()) {
    const row = html.split('data-print-joint="'+(i+1)+'">')[1].split('</tr>')[0]
    assert.ok(row.includes(fmt(j.at)+(['B1','C1','Z1','Z2'].includes(j.face)?' da sinistra':' dal basso')))
    assert.ok(row.includes(j.marks.map(fmt).join(' · ')))
  }
})

test('Le anomalie escludono la tracciatura e i piani incompleti restano vuoti', () => {
  const p = newProject()
  p.t = 12
  const {html} = render(p)
  assert.match(html,/Tracciatura DOMINO sospesa/)
  assert.doesNotMatch(html,/data-print-joint/)
  p.stock.w = 150
  assert.equal(render(p).html,'')
})

test('Le proiezioni mostrano solo i pannelli effettivamente visibili sul fianco', () => {
  for (const topFit of ['between','cover']) {
    for (const bottomFit of ['between','cover']) {
      for (const backMode of ['applied','groove']) {
        const p = { ...newProject(),topFit,bottomFit,backMode }
        const {m,html} = render(p)
        assert.equal(html.includes('data-profile="B1"'),bottomFit==='cover')
        assert.equal(html.includes('data-profile="C1"'),topFit==='cover')
        assert.equal(html.includes('data-profile="S1"'),backMode==='applied')
        assert.equal(html.includes('sp-groove'),backMode==='groove')
        assert.ok(html.includes('Profondità ripiani e divisori '+fmt(m.innerD)))
        for (const [i,j] of m.joints.entries()) {
          const row = html.split('data-print-joint="'+(i+1)+'">')[1].split('</tr>')[0]
          assert.ok(row.includes('<td>'+fmt(j.length)+'</td>'))
        }
        checkAll(p)
      }
    }
  }
})

test('Fascicolo OF 1400 con intervallo dal retro, formato schiena e quattro cave', () => {
  const p = newProject()
  p.topFit = 'cover'
  p.backMode = 'groove'
  p.method = 'none'
  p.groove = { offset:13.2, depth:7.5, clearance:.25, bit:5.5, play:1.2, relief:2.4 }
  const {html,m} = render(p)
  assert.match(html,/Festool OF 1400 · 4 scanalature passanti/)
  assert.match(html,/Lembo 13,2/)
  assert.match(html,/Larghezza cava 6,25/)
  assert.match(html,/Prof\. 7,5/)
  assert.match(html,/finisce a <b>19,45 mm/)
  assert.match(html,/asse è a 16,325 mm/)
  assert.match(html,/Fresa indicata Ø 5,5 mm/)
  assert.match(html,/presa teorica è 6,9 mm per lato/)
  assert.ok(html.includes([m.groove.backW,m.groove.backH,p.back].map(fmt).join(' × ')))
  const labels = {F1:'Destra',F2:'Sinistra',C1:'Inferiore',B1:'Superiore'}
  const ends = {F1:'in basso',F2:'in basso',C1:'a sinistra e a destra',B1:'—'}
  assert.equal(html.match(/data-print-groove=/g).length,4)
  for (const {id,groove} of m.parts.filter(q=>q.groove)) {
    const row = html.split('data-print-groove="'+id+'">')[1].split('</tr>')[0]
    assert.ok(row.includes('<td>'+labels[id]+'</td>'))
    assert.ok(row.includes('<td>'+fmt(groove.length)+'</td><td>'+ends[id]+'</td>'))
  }
  assert.doesNotMatch(html,/data-print-joint|DOMINO/)
})
