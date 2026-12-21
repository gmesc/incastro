import {fromTemplate} from './mobile.js'
import {configureGallery} from './configuratore.js'

const types = [
  {label:'Base',    w:600, h:820,  d:580, base:100, doors:2, n:1},
  {label:'Pensile', w:800, h:720,  d:340, base:0,   doors:2, n:2},
  {label:'Colonna', w:600, h:2100, d:580, base:100, doors:1, n:4}
]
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

export function cucina(p,modal,apply){
  const cards=types.map((t,i)=>'<button type="button" class="template" data-module="'+i+'">'+sketch(t)+'<b>'+t.label+'</b><small>'+[t.w,t.h,t.d].join(' × ')+' mm</small></button>').join('')
  modal('Modulo cucina','<div class="models" data-gallery="module">'+cards+'</div><div id="projectSetup"></div>')
  configureGallery((card,t)=>{
    const {label,w,h,d,base,doors,n}=types[+card.dataset.module]
    const q=fromTemplate(2,p,t??p.t)
    return Object.assign(q,{name:label+' cucina',w,h,d,base,mat:p.mat,grain:p.grain,handle:p.handle||'none',bays:[{n,doors,levels:[]}]})
  },apply,'Crea modulo')
}
