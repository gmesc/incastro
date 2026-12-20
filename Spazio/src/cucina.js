import {fromTemplate, validate, mats, fmt} from './mobile.js'

const types = [
  {label:'Base',    w:600, h:820,  d:580, base:100, doors:2, n:1},
  {label:'Pensile', w:800, h:720,  d:340, base:0,   doors:2, n:2},
  {label:'Colonna', w:600, h:2100, d:580, base:100, doors:1, n:4}
]
const measures = {w:'Larghezza', h:'Altezza', d:'Profondità', base:'Zoccolo'}

// Prospetto con profondità in proiezione obliqua. I ripiani dietro le ante
// sono tratteggiati, così si vedono anche in un modulo chiuso.
function sketch(m) {
  const scale = Math.min(65 / (m.w + .46*m.d), 74 / (m.h + .24*m.d))
  const w = m.w*scale, h = (m.h-m.base)*scale, b = m.base*scale
  const x = .46*m.d*scale, y = .24*m.d*scale
  const plinth = b > 0 ? `<path fill="#ddd" d="M1 ${h}v${b}h${w-2}l${x} ${-y}v${-b}Z"/>` : ''
  const shelves = Array.from({length:m.n}, (_,i) =>
    `M0 ${h*(i+1)/(m.n+1)}h${w}`).join('')
  return `<svg viewBox="0 0 90 86" aria-hidden="true">
    <g transform="translate(${(90-w-x)/2} ${(86-h-b+y)/2})" stroke="currentColor" stroke-width="1.2" fill="none">
      ${plinth}
      <path fill="#f5f5f5" d="M0 0l${x} ${-y}h${w}l${-x} ${y}Z"/>
      <path fill="#e2e2e2" d="M${w} 0l${x} ${-y}v${h}l${-x} ${y}Z"/>
      <rect width="${w}" height="${h}" fill="white"/>
      <path d="${shelves}" stroke-dasharray="${m.doors ? '3 2' : 'none'}" opacity="${m.doors ? .55 : 1}"/>
      ${m.doors === 2 ? `<path d="M${w/2} 0v${h}"/>` : ''}
      ${m.doors ? `<path stroke-width="2" d="M${w/m.doors-3} ${h*.32}v5${m.doors===2?'m6 -5v5':''}"/>` : ''}
    </g>
  </svg>`
}

export function cucina(p,modal,apply) {
  const cards = types.map((t,i) => `<label>
    <input type="radio" name="module" value="${i}" ${i===0?'checked':''}>
    <span class="cuCard">
      <span aria-hidden="true">0${i+1}</span>
      <span class="cuSketch">${sketch(t)}</span>
      <b>${t.label}</b>
    </span>
  </label>`).join('')
  const fields = Object.entries(measures).map(([key,label]) =>
    `<label>${label}<input name="${key}" type="text" inputmode="decimal" autocomplete="off" required></label>`).join('')
  modal('Moduli cucina',`<form id="cuModule">
    <div class="cuTypes" role="radiogroup" aria-label="Tipo di modulo">${cards}</div>
    <div class="cuMeta">Misure esterne in mm</div>
    <div class="cuFields">
      ${fields}
      <label>Ante<select name="doors"><option value="0">Nessuna</option><option value="1">Una</option><option value="2">Due</option></select></label>
      <label>Ripiani<select name="n">${Array.from({length:13},(_,i)=>`<option>${i}</option>`).join('')}</select></label>
    </div>
    <div class="cuMaterial">${mats[p.mat][0]} · ${fmt(p.t)} mm</div>
    <div class="cuError" role="alert"></div>
    <div class="cuActions">
      <span>Il modulo sostituisce il progetto aperto. Puoi tornare indietro con Annulla.</span>
      <button type="submit" class="primary">Crea modulo</button>
    </div>
  </form>`)
  const form = document.getElementById('cuModule')
  const error = form.querySelector('.cuError')
  const drawings = form.querySelectorAll('.cuSketch')
  const keys = [...Object.keys(measures),'doors','n']
  const drafts = types.map(type => ({...type}))
  const chosen = () => Number(form.elements.module.value)
  function showType() {
    const draft = drafts[chosen()]
    for (const key of keys) form.elements[key].value = draft[key]
    error.textContent = ''
  }
  function readFields() {
    const data = {}
    for (const key of keys) {
      const value = form.elements[key].value.trim().replace(',','.')
      data[key] = /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) ? Number(value) : NaN
    }
    return data
  }
  showType()
  form.addEventListener('input', event => {
    if (event.target.name === 'module') return showType()
    error.textContent = ''
    const i = chosen()
    drafts[i][event.target.name] = event.target.value
    const data = readFields()
    if (data.w>=200 && data.w<=6000 && data.d>=100 && data.d<=1800 &&
        data.h>=200 && data.h<=4000 && data.base<data.h)
      drawings[i].innerHTML = sketch(data)
  })
  form.addEventListener('submit', event => {
    event.preventDefault()
    const {w,h,d,base,doors,n} = readFields()
    const q = fromTemplate(2,p,p.t)
    Object.assign(q,{
      name:types[chosen()].label+' cucina', w,h,d,base,
      mat:p.mat, grain:p.grain, bays:[{n,doors,levels:[]}]
    })
    try { validate(q) }
    catch (e) { error.textContent = e.message; return }
    if (!apply(q)) error.textContent = 'Controlla le misure del modulo.'
  })
}
