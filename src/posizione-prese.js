import {round,fmt} from './misure.js'

export const anchors=()=>({horizontal:'free',vertical:'auto',dx:85,dy:65,split:1050,origin:0,batch:1})
export function readAnchor(a){
  const valid=a&&['left','right','free','hinge','center'].includes(a.horizontal)&&
    ['auto','top','bottom','center','level'].includes(a.vertical)&&
    ['dx','dy','split','origin'].every(k=>Number.isFinite(a[k])&&a[k]>=0&&a[k]<=12000)&&
    Number.isSafeInteger(a.batch)&&a.batch>0&&a.batch<1e8
  if(!valid)throw Error('Riferimento della maniglia non valido.')
  return Object.fromEntries(Object.keys(anchors()).map(k=>[k,a[k]]))
}
export const isUpper=(o,origin,split)=>origin+o.xyz[1]+o.size[1]/2>split
export const spansLevel=(o,origin,split)=>o.size[1]>1300&&split-origin-o.xyz[1]>=250&&origin+o.xyz[1]+o.size[1]-split>=250
export const isCorner=s=>s.id==='corner'
export const atEdge=s=>'side' in s
export const across=s=>'shift' in s
export function effectiveHandle(s,o,origin=s.anchor?.origin){
  if(!s.anchor)return s
  const p=readAnchor(s.anchor),q={...s},[w,h]=o.size
  const relative=['free','hinge'].includes(p.horizontal)
  const side=relative?(o.role==='door'?((o.hand==='dx')===(p.horizontal==='free')?'left':'right'):'center'):p.horizontal
  const level=p.vertical==='auto'&&spansLevel(o,origin,p.split)&&('y' in q||'start' in q&&['left','right'].includes(q.side))
  const ref=p.vertical==='auto'?(isUpper(o,origin,p.split)?'bottom':'top'):p.vertical
  const x=round(side==='center'?w/2:side==='left'?p.dx:w-p.dx)
  const y=round(level?p.split-origin-o.xyz[1]:ref==='center'?h/2:ref==='top'?h-p.dy:ref==='bottom'?p.dy:p.dy-origin-o.xyz[1])
  const check=(v,limit)=>{if(v<=0||v>=limit)throw Error(o.id+' · Centro fuori dal frontale da '+fmt(w)+' × '+fmt(h)+' mm. Controlla distanze e quota.')}
  if(isCorner(q)){
    q.angle=(ref==='bottom'?'b':'t')+(side==='left'?'l':'r')
  }else if(atEdge(q)){
    const lateral=['left','right'].includes(q.side)
    q.side=lateral?(side==='left'?'left':'right'):(ref==='bottom'?'bottom':'top')
    if('start' in q){q.start=lateral?y:x;check(q.start,lateral?h:w)}
  }else{
    if('x' in q){check(x,w);q.x=x}
    check(y,h);q.y=y
  }
  return q
}
