import {engine} from './kernel.js'
import {fmt,gravity,shelfLoad} from '../misure.js'
import {flexion,shelfCheck} from '../verifiche.js'

// Il grafico e la tabella usano gli stessi parametri e le stesse unità.
// La scala verticale è comune alle due curve, ampliata per leggibilità.
export function curve(part,load,steps=100){
  const {self,live,mass}=flexion(part,load)
  const center=load.mode==='center'
  if(engine())return engine().bending(part,load.E,mass,load.kg,center,gravity,steps)
  return Float64Array.from({length:steps+1},(_,i)=>{
    const x=Math.min(i,steps-i)/steps
    const u=3.2*x*(1-2*x*x+x*x*x)
    return self*u+live*(center?x*(3-4*x*x):u)
  })
}

export function mountBending(host,p,m){
  const panel=host.querySelector('[data-deflection]')
  if(!panel)return
  const rows=shelfCheck(p,m)
  if(!rows.length)return
  panel.innerHTML='<div class="beam-top"><label>Ripiano <select aria-label="Ripiano da analizzare"></select></label>'+
    '<span>Scala verticale amplificata</span></div>'+
    '<svg viewBox="0 0 520 120" role="img" aria-label="Flessione stimata lungo il ripiano nelle due configurazioni">'+
    '<path d="M10 33 20 19 30 33Z M490 33 500 19 510 33Z" fill="#59788a"/>'+
    '<path d="M20 17H500" stroke="#7e929e" stroke-dasharray="4 5"/>'+
    '<path class="beam-curve" stroke="#016e94"/><path class="beam-curve" stroke="#98601d" stroke-dasharray="8 4"/>'+
    '<g><path d="M0 6V112" stroke="#445e72"/><circle r="5" fill="#016e94"/><circle r="5" fill="#98601d"/></g></svg>'+
    '<input type="range" min="0" max="100" value="50" aria-label="Posizione lungo la luce del ripiano">'+
    '<div class="beam-read"><output></output><b></b><b></b></div>'
  const select=panel.querySelector('select'),slider=panel.querySelector('input')
  const lines=panel.querySelectorAll('.beam-curve'),labels=panel.querySelectorAll('b')
  const dots=panel.querySelectorAll('circle')
  rows.forEach((row,i)=>select.add(new Option(row.ids.join(' · '),String(i))))
  select.disabled=rows.length<2
  const x=i=>20+4.8*i
  let data,scale,part
  function move(){
    const i=+slider.value
    panel.querySelector('g').setAttribute('transform','translate('+x(i)+' 0)')
    panel.querySelector('output').textContent='A '+fmt(i*part.a/100)+' mm da sinistra'
    data.forEach((a,n)=>{
      dots[n].setAttribute('cy',17+a[i]*scale)
      labels[n].textContent=fmt(part.t+3*n)+' mm · freccia '+fmt(a[i])+' mm'
    })
    slider.setAttribute('aria-valuetext',panel.querySelector('output').textContent+' · '+labels[0].textContent)
  }
  function draw(){
    const row=rows[+select.value],load=shelfLoad(p,row.ids[0])
    part=row.part
    data=[curve(part,load),curve({...part,t:part.t+3},load)]
    scale=88/Math.max(data[0][50],data[1][50],.000001)
    data.forEach((values,n)=>lines[n].setAttribute('d',
      Array.from(values,(v,i)=>(i?'L':'M')+x(i)+' '+(17+scale*v).toFixed(3)).join('')))
    move()
  }
  slider.oninput=move
  select.onchange=draw
  draw()
}
