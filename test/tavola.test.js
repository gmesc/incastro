import test from 'node:test'
import assert from 'node:assert/strict'
import { design, fmt, stockOf, templates } from '../src/mobile.js'
import {newProject} from './storico.js'
import { plan } from '../src/tagli.js'
import { drawing } from '../src/tavola.js'

const sheet = {
  w: 2440, h: 1220, items: [
    { id: 'F1', x: 5, y: 5, w: 900.2, h: 400, grain: true },
    { id: 'F2', x: 5, y: 406.8, w: 900.2, h: 400, grain: true },
    { id: 'Z3', x: 907, y: 5, w: 54, h: 800, grain: false, rotated: true },
  ],
  cuts: [
    { x: 905.2, y: 5, length: 1210, axis: 'x', section: { x: 5, y: 5, w: 2430, h: 1210 } },
    { x: 5, y: 405, length: 900.2, axis: 'y', section: { x: 5, y: 5, w: 900.2, h: 1210 } },
  ],
  offcuts: [{ x: 962.8, y: 5, w: 1472.2, h: 1210 }],
}

test('Tavola quotata, testi italiani, orientamento e selezione del pezzo', () => {
  const svg = drawing(sheet, { selected: 'F2' })
  assert.match(svg, /^<svg viewBox=/)
  assert.doesNotMatch(svg.match(/^<svg[^>]+>/)[0], /width=|height=/)
  assert.match(svg, />2440 mm</)
  assert.match(svg, />1220 mm</)
  assert.match(svg, />900,2 × 400</)
  assert.equal(svg.match(/data-grain/g).length, 2)
  assert.match(svg, /<g data-piece="F2">[^]*?stroke="#0ea5e9"/)
  assert.match(svg, /rotate\(-90\)[^>]*>Z3<tspan[^>]*>54 × 800</)
  assert.doesNotMatch(svg, /data-cut/)
})

test('Sfridi indipendenti tra tavole e miniature prive di testi e trame', () => {
  const first = drawing(sheet)
  const second = drawing(sheet)
  const id = first.match(/<pattern id="([^"]+)"/)[1]
  assert.ok(first.includes('fill="url(#' + id + ')"'))
  assert.ok(!second.includes('id="' + id + '"'))
  const mini = drawing(sheet, { mini: true })
  assert.doesNotMatch(mini, /<text|<title|<pattern|data-grain/)
  assert.match(mini, /viewBox="0 0 2440 1220"/)
  assert.equal(mini.match(/data-piece=/g).length, sheet.items.length)
})

test('Il taglio copre solo la sezione residua indicata dal piano', () => {
  const vertical = drawing(sheet, { cut: 0 })
  assert.match(vertical, /data-cut="0"/)
  assert.match(vertical, /d="M905.2 5v1210" stroke="#0369a1"/)
  const horizontal = drawing(sheet, { cut: 1 })
  assert.match(horizontal, /d="M5 405h900.2" stroke="#0369a1"/)
  assert.match(horizontal, /<rect x="5" y="5" width="900.2" height="1210" fill="none" stroke="#0369a1"/)
  assert.doesNotMatch(drawing(sheet, { cut: 4 }), /data-cut/)
})

test('Riferimenti e quote presenti per ogni pezzo di tutti i progetti iniziali', () => {
  for (let i = 0; i < templates.length; i++) {
    const p = newProject(i)
    const { sheets } = plan(design(p).parts, stockOf(p))
    assert.ok(sheets.length > 0)
    for (const board of sheets) {
      const svg = drawing(board)
      assert.doesNotMatch(svg, /NaN|undefined|Infinity/)
      for (const item of board.items) {
        assert.ok(svg.includes('data-piece="' + item.id + '"'))
        assert.ok(svg.includes(item.id + ' · ' + fmt(item.w) + ' × ' + fmt(item.h) + ' mm'))
      }
    }
  }
})

test('Gli identificativi sono sempre trattati come testo', () => {
  const svg = drawing({ ...sheet, items: [{ ...sheet.items[0], id: '"><script>&' }] })
  assert.doesNotMatch(svg, /<script>/)
  assert.match(svg, /data-piece="&quot;&gt;&lt;script&gt;&amp;"/)
})
