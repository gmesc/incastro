import {round,fmt} from './misure.js'

// Gola continua con sottosquadro. La sezione nominale usa due archi tangenti.
// larghezza = quanto entra la gola dalla costa. Profondità = dal fronte.
// I raggi e l'altezza di lavoro sono riferimenti, la forma è di progetto.
export function lipProfile(r,n=16){
  const radius=r.bottom,rounding=r.ease,back=r.depth-radius
  const rise=back-rounding,tilt=Math.asin(rise/(radius+rounding))
  const du=Math.sqrt((radius+rounding)**2-rise**2)
  const base=r.width-radius,out=[]
  // A ogni profondità corrisponde una sola distanza dalla costa, anche
  // nella parte sotto il labbro. Il profilo torna verso il bordo sul fondo.
  const half=Math.max(2,Math.ceil(n/2))
  for(let i=0;i<=2*half;i++){
    const angle=i<=half?-Math.PI/2-Math.PI/2*i/half:-Math.PI-tilt*(i-half)/half
    out.push([base+du+rounding*Math.cos(angle),rounding*(1+Math.sin(angle))])
  }
  for(let i=1;i<=2*half;i++){
    const angle=i<=half?-tilt*(1-i/half):Math.PI/2*(i-half)/half
    out.push([base+radius*Math.cos(angle),back+radius*Math.sin(angle)])
  }
  return out
}
export function makeLip(s,o){
  const [w,h]=o.size,door=o.role==='door',axis=door&&s.orient!=='horizontal'&&s.orient!=='bottom'?0:1
  const sign=axis===0?(o.hand==='dx'?-1:1):s.orient==='bottom'?-1:1
  const side=axis===0?(sign>0?'destra':'sinistra'):sign>0?'superiore':'inferiore'
  if(o.t<18)throw Error(o.id+' · Per questo profilo serve uno spessore di almeno 18 mm. Verifica il residuo sul campione.')
  if(o.size[axis]<=s.width+6)throw Error(o.id+' · Gola troppo larga rispetto al frontale.')
  if(o.slide&&axis===1)throw Error(o.id+' · I listelli delle scorrevoli coprono la gola orizzontale. Scegli il bordo libero.')
  const W=axis?w:s.width,H=axis?s.width:h
  const x=axis?w/2:sign>0?w-W/2:W/2,y=axis?(sign>0?h-H/2:H/2):h/2
  return {type:'lip',axis,sign,side,x:round(x),y:round(y),w:W,h:H,r:0,width:s.width,depth:16,ease:2.5,bottom:6,exit:0,through:false}
}

export function lipSpace(o,parts){
  const {axis,sign}=o.recess,run=1-axis,dir=o.turned&&!axis?-sign:sign
  const edge=o.xyz[axis]+(dir>0?o.size[axis]:0)
  const mid=o.xyz[run]+o.size[run]/2
  const front=o.xyz[2]+(o.turned?0:o.t)
  const lo=front-(o.turned?0:16),hi=lo+16
  let gap=Infinity,part
  for(const v of parts){
    if(v===o||v.xyz[2]>=hi-.001||v.xyz[2]+v.size[2]<=lo+.001)continue
    if(v.xyz[run]>mid||v.xyz[run]+v.size[run]<mid)continue
    const dist=round(dir*(v.xyz[axis]+(dir<0?v.size[axis]:0)-edge))
    if(dist>=0&&dist<gap){gap=dist;part=v.id}
  }
  return {gap,part}
}
export function lipAccess(m,o,assembled=false){
  const {gap,part}=lipSpace(o,m.parts)
  if(assembled&&part?.split('-')[0]===o.id.split('-')[0])return
  const note=[]
  if(gap<18)note.push('Al centro del bordo restano '+fmt(gap)+' mm fino a '+part+'. Prova l’accesso delle dita o aumenta la fuga.')
  if(!assembled&&o.t-o.recess.depth<4)note.push('Residuo di '+fmt(o.t-o.recess.depth)+' mm. Valuta un frontale più spesso e verifica il bordo sul provino.')
  if(!note.length)return
  const message=o.id+' · '+note.join(' ')
  o.recessNote=[o.recessNote,message].filter(Boolean).join(' ')
  m.fitNotes??=[]
  m.fitNotes.push(message)
}
