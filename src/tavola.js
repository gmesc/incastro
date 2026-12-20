/**
 * Tavola di taglio per lo schermo e la stampa.
 * Adattamento di SheetSvg.tsx e sheetPlan.ts di pelletier197/Panelizer.
 * Copyright (c) 2026 Sunny Pelletier. MIT, vedi ../Panelizer-LICENSE.txt.
 */
import { fmt } from './mobile.js'

const WOOD = {
  F: '#e7c597', R: '#f2debd', D: '#ecd1a9', S: '#f4e5c9',
  C: '#e7b989', B: '#eac197', A: '#edd2b2', Z: '#deba8e',
}
const ESC = { '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&apos;', '&':'&amp;' }
const escape = value => String(value).replace(/[<>"'&]/g, c => ESC[c])
const textWidth = text => text.length * 5.4 + 6
let counter = 0

// planPlacements di Panelizer. Le dimensioni sul foglio restano X × Y
// anche se ruotiamo l'etichetta su un traverso. Per i pezzi minimi l'ID
// rimanda alla distinta e il titolo del gruppo mantiene le quote complete.
function planPlacements(placements, scale, label) {
  return placements.map(p => {
    const pw = p.w * scale
    const ph = p.h * scale
    const wStr = label(p.w)
    const hStr = label(p.h)
    const size = `${wStr} × ${hStr}`
    const portrait = ph > pw
    const bw = portrait ? ph : pw
    const bh = portrait ? pw : ph
    let mode
    if (pw >= textWidth(size) && ph >= (p.grain ? 49 : 38)) mode = 'stack'
    else if (Math.min(pw, ph) >= 11 && Math.max(pw, ph) >= textWidth(p.id + ' ' + size)) mode = 'dims'
    else mode = 'letter'
    return { pw, ph, bw, bh, size, mode, portrait }
  })
}

function grainArrow(x, y, length) {
  const a = length / 2
  const b = Math.min(3, length / 5)
  return `<path data-grain="" transform="translate(${x} ${y})" d="M${-a} 0H${a} M${b-a} ${-b}L${-a} 0l${b} ${b} M${a-b} ${-b}L${a} 0l${-b} ${b}" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round"/>`
}

// PrintLabel di Panelizer, reso con elementi SVG nativi così la stessa
// tavola rimane vettoriale anche quando la si stampa da Safari.
function printLabel(p, plan, unit, hot) {
  const { pw, ph, bw, bh, size, mode, portrait } = plan
  const cx = p.x + p.w / 2
  const cy = p.y + p.h / 2
  const id = escape(p.id)
  const ink = hot ? '#111111' : '#392d20'
  let content
  let arrow = ''
  if (mode === 'stack') {
    const s = Math.min(1, (ph - 4) / (p.grain ? 52 : 40),
      (pw - 6) / Math.max(size.length * 7.35, String(p.id).length * 10))
    const center = p.grain ? -6 : 0
    content = `<g transform="scale(${s})"><text y="${center-8}" font-size="16" font-weight="700">${id}</text>
      <text y="${center+10}" font-size="12.5" font-weight="500">${size}</text>
      ${p.grain ? grainArrow(0, 21, 26) : ''}</g>`
  } else {
    // La vena è sempre orizzontale sul foglio. Quando il testo gira
    // di 90° solo la scritta viene ruotata, mai la freccia.
    const reserve = p.grain ? Math.min(23, bw * 0.19) : 0
    const len = mode === 'dims' ? String(p.id).length * 1.1 + size.length + 1.3 : String(p.id).length
    const font = Math.min(mode === 'dims' ? 12 : 13, bh * 0.67, (bw - reserve * 2) * 0.93 / (len * 0.61))
    content = `<text transform="rotate(${portrait ? -90 : 0})" font-size="${font}" font-weight="700">${id}${mode === 'dims' ? `<tspan font-weight="500" dx="${font * 0.55}">${size}</tspan>` : ''}</text>`
    if (p.grain) arrow = portrait
      ? grainArrow(0, (ph - reserve) / 2, Math.min(23, pw * 0.67))
      : grainArrow((reserve - pw) / 2, 0, reserve * 0.66)
  }
  return `<g transform="translate(${cx} ${cy}) scale(${unit})" text-anchor="middle" dominant-baseline="central" fill="${ink}" color="${ink}" pointer-events="none">${content}${arrow}</g>`
}

const box = ({ x, y, w, h }) => `x="${x}" y="${y}" width="${w}" height="${h}"`

function dimension(length, vertical, unit) {
  const text = fmt(length) + ' mm'
  const span = length / unit
  const half = span / 2
  const font = Math.min(12, span / (text.length + 5))
  const gap = Math.min(half, text.length * font * 0.32 + 5)
  const position = vertical ? `translate(-19 ${half}) rotate(-90)` : `translate(${half} -19)`
  return `<g transform="scale(${unit})"><g transform="${position}">
    <path d="M${-half} -5v10m0 -5H${-gap} M${half} -5v10m0 -5H${gap}" fill="none" stroke="#86877e" stroke-width="0.95"/>
    <text text-anchor="middle" dominant-baseline="central" fill="#54574f" font-size="${font}" font-weight="500">${text}</text>
  </g></g>`
}

function activeCut(c, index, unit) {
  if (!c) return ''
  const end = c.axis === 'x' ? `v${c.length}` : `h${c.length}`
  const line = `M${c.x} ${c.y}${end}`
  return `<g pointer-events="none" data-cut="${index}">
    <rect ${box(c.section)} fill="none" stroke="#0369a1" stroke-width="${1.6*unit}" stroke-dasharray="${5*unit} ${3*unit}"/>
    <path d="${line}" stroke="white" stroke-width="${4.6*unit}"/>
    <path d="${line}" stroke="#0369a1" stroke-width="${2.8*unit}"/>
  </g>`
}

/** Coordinate geometriche in mm, con origine in alto a sinistra sul foglio
 * lordo. La prima posa del piano a ghigliottina parte dal bordo rifilato. */
export function drawing(sheet, { cut = -1, steps = false, selected = '', mini = false } = {}) {
  const { w, h, items, offcuts = [], cuts = [] } = sheet
  const unit = Math.max(w, h) / (mini ? 100 : 730)
  const inset = mini ? 0 : 32 * unit
  const edge = mini ? 0 : 2 * unit
  const margin = sheet.trim ?? items[0]?.x ?? 0
  const plan = mini ? [] : planPlacements(items, 1 / unit, fmt)
  const hatch = 'sfridi-' + (++counter)
  const pitch = 6 * unit
  const rect = { x:0, y:0, w, h }
  const inner = { x:margin, y:margin, w:w-2*margin, h:h-2*margin }
  const pieces = items.map((p, i) => {
    const hot = selected === p.id
    const id = escape(p.id)
    const color = hot ? '#e0f2fe' : (WOOD[String(p.id).replace(/^M\d+-/,'').charAt(0)] ?? '#f0d9b6')
    const stroke = hot ? '#0ea5e9' : '#665139'
    const weight = mini ? (hot ? 1.2 : 0.45) : (hot ? 2.6 : 0.9)
    return `<g data-piece="${id}">
      ${mini ? '' : `<title>${id} · ${plan[i].size} mm${p.grain ? ' · Vena orizzontale' : ''}${p.rotated ? ' · Ruotato di 90°' : ''}</title>`}
      <rect ${box(p)} fill="${color}" stroke="${stroke}" stroke-width="${weight * unit}"/>
      ${mini ? '' : printLabel(p, plan[i], unit, hot)}
    </g>`
  })
  const picked = items.findIndex(p => selected === p.id)
  if (picked >= 0) pieces.push(pieces.splice(picked, 1)[0])
  return `<svg viewBox="${-inset} ${-inset} ${w + inset + edge} ${h + inset + edge}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Piano di taglio ${fmt(w)} × ${fmt(h)} mm">
    ${mini ? '' : `<defs><pattern id="${hatch}" width="${pitch}" height="${pitch}" patternUnits="userSpaceOnUse">
      <rect width="${pitch}" height="${pitch}" fill="#f7f7f4"/>
      <path d="M0 ${pitch}L${pitch} 0" stroke="#d8dad5" stroke-width="${unit*0.9}"/>
    </pattern></defs>
    ${dimension(w, false, unit)}${dimension(h, true, unit)}`}
    <rect ${box(rect)} fill="#cfc5b4" stroke="#665139" stroke-width="${(mini ? 0.8 : 1.1)*unit}"/>
    <rect ${box(inner)} fill="#fff"/>
    ${offcuts.map(r => `<rect ${box(r)} fill="${mini ? '#f2f2ef' : 'url(#' + hatch + ')'}"/>`).join('')}
    ${mini || margin === 0 ? '' : `<rect ${box(inner)} fill="none" stroke="#9c9281" stroke-width="${0.95*unit}" stroke-dasharray="${4*unit} ${3*unit}"/>`}
    ${pieces.join('')}
    ${(sheet.sequences||[]).map(g=>`<rect ${box(g)} fill="none" stroke="#006b63" stroke-width="${1.75*unit}" stroke-dasharray="${6*unit} ${2*unit}" pointer-events="none"><title>Venatura continua · ${escape(g.id)}</title></rect>`).join('')}
    ${steps ? cuts.map((c,i)=>activeCut(c,i,unit)).join('') : activeCut(cuts[cut], cut, unit)}
  </svg>`
}
