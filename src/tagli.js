// Tagli a ghigliottina. Tutte le quote sono in mm, con origine in alto
// a sinistra sul foglio intero, x lungo la vena e y verso il basso.
// La tolleranza assorbe solo errori aritmetici, ad es. 3 × 0,1 ≠ 0,3.
import {blankPart} from './bordi.js'
import {grainBlanks,expandGrain} from './venatura.js'
const EPS = 1e-7
const positive = n => Number.isFinite(n) && n > EPS
const nonnegative = n => Number.isFinite(n) && n >= 0
const clean = n => Math.round(n * 1e9) / 1e9
const rect = (x, y, w, h) => ({x, y, w, h})
const area = r => r.w * r.h
// La X del foglio è la direzione longitudinale. Tratta come trasversali
// anche le corse sul lato corto della sezione, per tenerle fuori dal solo
// controllo del limite della guida parallela.
export const transverse=(axis,r)=>axis==='x'||r.w<r.h-EPS

// Se il pezzo non arriva esattamente al bordo della sezione deve esserci
// spazio per l'intero solco, anche se lo sfrido finale fosse piccolissimo.
function fits(gap, kerf) {
  return Math.abs(gap) <= EPS || gap >= kerf - EPS
}

function orientations(p, usable, kerf) {
  if (!positive(p.a) || !positive(p.b) || !positive(p.t)) return []
  const grain = p.grain !== false
  const options = [{id:p.id, w:p.a, h:p.b, rotated:false, grain}]
  if (!grain && p.a !== p.b)
    options.push({id:p.id, w:p.b, h:p.a, rotated:true, grain})
  return options.filter(o => fits(usable.w - o.w, kerf) && fits(usable.h - o.h, kerf))
}

// La posa più vicina a un bordo non è necessariamente la migliore per
// pezzi identici. Nei passaggi longX e longY, a parità di area, si allinea
// sistematicamente il lato lungo. A parità di punteggio vince il primo.
function choose(available, options, kerf, mode) {
  let best, first = Infinity, second = Infinity
  for (let i = 0; i < available.length; i++) {
    const {box} = available[i]
    for (const item of options) {
      const dx = box.w - item.w, dy = box.h - item.h
      if (!fits(dx, kerf) || !fits(dy, kerf)) continue
      const gap = Math.min(dx, dy)
      const waste = area(box) - area(item)
      const a = mode === 'gap' ? gap : waste
      const b = mode === 'gap' ? waste :
        mode === 'longX' ? item.h : mode === 'longY' ? item.w : gap
      if (a < first - EPS || (Math.abs(a - first) <= EPS && b < second - EPS)) {
        best = {i, item}
        first = a
        second = b
      }
    }
  }
  return best
}

// Il rettangolo a sinistra (x) o in alto (y) contiene sempre il pezzo.
// Si registra il bordo iniziale del solco. La lama occupa [x,x+kerf]
// o [y,y+kerf]. size è la quota finita dal bordo locale di section.
function split(available, sheet, section, axis, size, stock) {
  const {x,y,w,h} = section
  const vertical = axis === 'x'
  const gap = (vertical ? w : h) - size
  if (gap <= EPS) return section
  // In sequenza mista il primo taglio di ogni foglio e i rifili sono
  // TSC. Sul pezzo già sezionato il banco è candidato solo se il solco
  // reale ci sta. La scelta avviene prima di creare il rettangolo residuo.
  const mixed=stock.saw==='mixed'
  const validRun=transverse(axis,section)?(vertical?h:w)<=(stock.cross||0)+EPS:size<=stock.fence+EPS
  const saw=stock.bench==='csc'?'csc':'dewalt'
  const bench=mixed&&(saw!=='csc'||sheet.t<=48)&&sheet.cuts.length>0&&Math.max(w,h)<=stock.benchMax+EPS&&validRun&&fits(gap,stock[saw])
  const kerf=bench?stock[saw]:stock.kerf
  const sx = vertical ? x + size : x
  const sy = vertical ? y : y + size
  const cut={axis, x:sx, y:sy, size, length:vertical ? h : w, section}
  if(mixed){cut.saw=bench?saw:'tsc';cut.kerf=kerf}
  sheet.cuts.push(cut)
  if (gap > kerf + EPS) {
    const box = vertical
      ? rect(sx + kerf, y, gap - kerf, h)
      : rect(x, sy + kerf, w, gap - kerf)
    available.push({sheet, box})
  }
  return vertical ? rect(x,y,size,h) : rect(x,y,w,size)
}

function pack(parts, stock, usable, direction, mode) {
  const {w,h,kerf} = stock
  const sheets = [], available = []
  let count = 0, distance = 0, reserve = 0
  for (const {part, options} of parts) {
    let choice = choose(available, options, kerf, mode)
    if (!choice) {
      const sheet = {material:part.material, t:part.t, w,h, items:[], cuts:[], offcuts:[]}
      if(part.offer)sheet.offer=part.offer
      sheets.push(sheet)
      const fresh = {sheet, box:usable}
      // Le opzioni sono già state verificate sul rettangolo utile.
      choice = choose([fresh], options, kerf, mode)
      choice.i = available.length
      available.push(fresh)
    }
    const {item, i} = choice
    const [{sheet, box}] = available.splice(i, 1)
    sheet.items.push({...item, x:box.x, y:box.y})
    // Orientamento fisso per ottenere strisce ripetibili oppure adattivo
    // per conservare il rettangolo residuo di superficie maggiore.
    const xFirst = direction === 'x' || (direction === 'auto' &&
      (box.w - item.w - kerf) * box.h >= (box.h - item.h - kerf) * box.w)
    if (xFirst) {
      const left = split(available, sheet, box, 'x', item.w, stock)
      split(available, sheet, left, 'y', item.h, stock)
    } else {
      const top = split(available, sheet, box, 'y', item.h, stock)
      split(available, sheet, top, 'x', item.w, stock)
    }
  }
  for (const {sheet, box} of available) {
    sheet.offcuts.push(box)
    reserve += area(box) ** 2
  }
  for (const sheet of sheets) {
    count += sheet.cuts.length
    for (const cut of sheet.cuts) distance += cut.length
  }
  // Ordinamento lessicografico. A pari fogli, meno tagli, sfridi ampi
  // anziché frammentati e infine minore lunghezza totale da segare.
  return {sheets, score:[sheets.length, count, -reserve, distance]}
}

function better(a, b) {
  for (let i = 0; i < a.length; i++)
    if (Math.abs(a[i] - b[i]) > EPS) return a[i] < b[i]
  return false
}

function optimize(parts, stock, usable) {
  let best
  const extent = p => Math.max(p.a, p.b)
  const byArea = p => p.a * p.b
  const modes = ['area', 'gap']
  if (parts.some(p => p.options.length > 1)) modes.push('longX','longY')
  const seen = new Set()
  for (const key of [byArea, extent, p => p.a, p => p.b]) {
    const order = [...parts].sort(({part:a},{part:b}) =>
      key(b) - key(a) || byArea(b) - byArea(a))
    const sequence = JSON.stringify(order.map(p => p.part.id))
    if (seen.has(sequence)) continue
    seen.add(sequence)
    for (const direction of ['x','y','auto']) {
      for (const mode of modes) {
        const result = pack(order, stock, usable, direction, mode)
        if (!best || better(result.score, best.score)) best = result
      }
    }
  }
  return best.sheets
}

// Evita decimali spuri nella serializzazione. Per non accumulare errori
// su una serie di tagli si arrotonda solo a piano completato.
function finalize(sheet) {
  sheet.yield = Math.min(1, sheet.items.reduce((sum, p) => sum + area(p), 0) / area(sheet))
  function box(r) {
    return rect(clean(r.x), clean(r.y), clean(r.w), clean(r.h))
  }
  sheet.offcuts = sheet.offcuts.map(box)
  for (const p of sheet.items) {
    p.x = clean(p.x)
    p.y = clean(p.y)
  }
  for (const c of sheet.cuts) {
    c.x = clean(c.x)
    c.y = clean(c.y)
    c.length = clean(c.length)
    c.section = box(c.section)
  }
}

/**
 * parts: un elemento fisico per id univoco, con a lungo vena, b trasversale,
 * t spessore, material nome materiale. Solo grain === false libera la rotazione.
 * stock: w × h lordi, trim per ciascun lato, kerf perdita di ciascun taglio.
 * Le passate di rifilo iniziali sono escluse da cuts. Gli offcuts sono tutti
 * gli avanzi interni dopo solchi e rifili. yield è la frazione utile del lordo.
 * Se il formato è invalido, tutti gli id finiscono in unplaced. Il risultato
 * è una ricerca euristica deterministica, senza garanzia di minimo globale.
 */
export function plan(parts, stock) {
  const {w,h,trim,kerf} = stock
  const usable = rect(trim, trim, w - 2*trim, h - 2*trim)
  if (!positive(w) || !positive(h) || !nonnegative(trim) || !nonnegative(kerf)
    || (stock.saw==='mixed'&&(!positive(stock[stock.bench==='csc'?'csc':'dewalt'])||!positive(stock.fence)||!positive(stock.benchMax)||!nonnegative(stock.cross??0)||stock.tsc!==kerf))
    || !positive(usable.w) || !positive(usable.h))
    return {sheets:[], unplaced:parts.map(p => p.id), yield:0}
  const groups = new Map(), sheets = [], unplaced = []
  const {singles,blanks,errors}=grainBlanks(parts.map(blankPart),stock)
  for(const e of errors)unplaced.push(...e.parts)
  for (const part of singles) {
    const offer=part.offer
    const raw=offer?{...stock,w:offer.w,h:offer.h}:stock
    const space=offer?rect(trim,trim,raw.w-2*trim,raw.h-2*trim):usable
    const options=offer&&part.t!==offer.t?[]:orientations(part,space,kerf)
    if (!options.length) {
      const block=blanks.get(part.id)
      if(block){
        unplaced.push(...block.ids)
        errors.push({id:block.id,parts:block.ids,error:'Il gruppo intero non entra nel formato disponibile. Suddividi il gruppo o cambia foglio.'})
      }else unplaced.push(part.id)
      continue
    }
    const key=JSON.stringify([part.material,part.t,offer?.id,raw.w,raw.h,offer?.price,part.tint,part.layers])
    if(!groups.has(key))groups.set(key,{raw,space,list:[]})
    groups.get(key).list.push({part,options})
  }
  let total=0,net=0
  for(const {raw,space,list} of groups.values())sheets.push(...optimize(list,raw,space))
  for(const sheet of sheets){
    if(blanks.size)expandGrain(sheet,blanks,stock)
    finalize(sheet)
    total+=area(sheet)
    net+=sheet.yield*area(sheet)
  }
  return {sheets,unplaced,yield:total?net/total:0,...(errors.length?{grainErrors:errors}:{})}
}
