import {fmt} from './misure.js'
import {esc} from './shop-dati.js'
import {boreSize} from './aperture.js'
import {openingDoors} from './progetto-aperture.js'

const text=(x,y,label,cls='',anchor='middle')=>'<text x="'+x+'" y="'+y+'" class="'+cls+'" text-anchor="'+anchor+'">'+esc(label)+'</text>'
const box=(x,y,w,h,cls='',attr='')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" class="'+cls+'" '+attr+'/>'
const line=(x,y,X,Y,cls='')=>'<path d="M'+x+' '+y+' L'+X+' '+Y+'" class="'+cls+'" fill="none"/>'
const picture=(w,h,cls,title,body)=>'<svg viewBox="0 0 '+w+' '+h+'" class="'+cls+'" role="group" aria-label="'+esc(title)+'" xmlns="http://www.w3.org/2000/svg">'+body+'</svg>'

// Vista ortogonale in coordinate del modulo. Lo stesso fattore di scala
// serve per tornare dal puntatore ai mm, senza dipendere dallo zoom CSS.
export function openerElevation(q,m,active,poses,ids,hold=false){
  const k=Math.min(248/q.w,198/q.h),X=x=>160+(x-q.w/2)*k,Y=y=>122+(q.h/2-y)*k
  const area=(o,cls,attrs='')=>box(X(o.xyz[0]),Y(o.xyz[1]+o.size[1]),o.size[0]*k,o.size[1]*k,cls,attrs)
  const target=poses.find(v=>v.target===active.id)
  const roles=['top','bottom','side','divider','shelf','partition','drawerFace','base']
  let body=m.parts.filter(o=>roles.includes(o.role)).map(o=>area(o,'op-stock')).join('')
  const supports=new Set(poses.map(v=>v.support))
  body+=openingDoors(m).map(o=>{
    const on=ids.includes(o.id),title=o.id+' · '+o.name
    const x=X(o.xyz[0]+o.size[0]/2),y=Y(o.xyz[1]+o.size[1]/2)
    const w=o.size[0]*k,h=o.size[1]*k,px=X(o.xyz[0]+(o.hand==='dx'?o.size[0]:0))
    const middle=poses.some(v=>Math.abs(Y(v.y)-y)<17)
    const label=middle?y+4-Math.min(32,h*.27):y+4
    return '<g data-op-door="'+o.id+'" tabindex="0" role="button" aria-label="'+esc(title)+'" aria-pressed="'+on+'">'+
      area(o,on?'op-leaf op-on':'op-leaf')+
      line(px,y-h*.28,px,y+h*.28,'op-hinge')+(w>34&&h>30?text(x,label,o.id,on?'op-active':''):'')+'</g>'
  }).join('')
  body+=m.parts.filter(o=>supports.has(o.id)).map(o=>area(o,'op-support')).join('')
  for(const v of poses){
    if(v===target)continue
    body+='<circle class="op-peer" cx="'+X(v.x)+'" cy="'+Y(v.y)+'" r="5"/>'
  }
  let axis='',current
  if(target){
    const x=X(target.x),y=Y(target.y),vertical=target.place==='side'
    const edge=X(active.xyz[0]+(active.hand==='sx'?active.size[0]:0))
    axis=vertical?'y':'offset'
    current=vertical?target.dy:Math.abs(target.x-active.xyz[0]-(active.hand==='sx'?active.size[0]:0))
    const dim=fmt(current)+' mm'
    if(vertical){
      const right=x>=160,rail=right?298:22,base=Y(active.xyz[1])
      body+=line(x,y,rail,y,'op-ref')+line(edge,base,rail,base,'op-ref')+line(rail,y,rail,base,'op-axis')+
        '<g transform="translate('+rail+' '+Math.min(192,Math.max(52,(y+base)/2))+') rotate(-90)">'+
        box(-37,-10,74,20,'op-chip','rx="6"')+text(0,4,dim,'op-active')+'</g>'
    }else{
      // Sul cielo e sul fondo lascia spazio anche alla freccia di
      // trascinamento. Non sovrapporre la cifra al punto di pressione.
      const rail=y<51?y+34:y>193?y-34:y>=122?228:16
      body+=line(x,y,x,rail,'op-ref')+line(edge,y,edge,rail,'op-ref')+line(x,rail,edge,rail,'op-axis')+
        '<g transform="translate('+Math.max(44,Math.min(276,(edge+x)/2))+' '+rail+')">'+
        box(-37,-10,74,20,'op-chip','rx="6"')+text(0,4,dim,'op-active')+'</g>'
    }
    const label=vertical?'Altezza dal basso dell’anta':'Distanza dalla costa libera'
    body+='<g transform="translate('+x+' '+y+')" class="op-point'+(target.failed?' op-failed':'')+'" '+
      (hold?'':'data-op-drag="'+axis+'" tabindex="0" role="slider" aria-orientation="'+(vertical?'vertical':'horizontal')+
      '" aria-label="'+label+'" aria-valuenow="'+current+'" aria-valuetext="'+dim+'" aria-valuemin="'+(vertical?8:10)+
      '" aria-valuemax="'+Math.floor(vertical?active.size[1]-8:active.size[0]/2)+'"')+'>'+
      '<circle r="22" fill="transparent"/><circle class="op-dot" r="7"/>'+
      (target.failed?'<path d="M-3 -3L3 3M-3 3L3 -3" stroke="white" stroke-width="1.5"/>':'')+
      (hold?'':'<path d="M-19 0l6 -4v8z M19 0l-6 -4v8z" fill="#006dc4" stroke="white" stroke-width=".8" transform="rotate('+(vertical?90:0)+')"/>')+'</g>'
  }
  return {svg:picture(320,244,'op-elevation','Ante e punto di pressione',body),k,axis,current}
}

export function openerSection(a,pose,door,extended=false){
  const gap=pose.play,offset=extended?a.stroke||0:0,depth=a.depth||32,bore=pose.kind==='bore'
  const k=Math.min(2.8,280/(depth+door.t+gap+(a.stroke||0))),front=16+depth*k,back=front+(gap+offset)*k
  const cx=16+depth*k/2,gapText=(offset?'Scatto ≈ '+fmt(offset):'Luce '+fmt(gap))+' mm'
  const xBody=front-k*depth,mechanism=bore?'Foro in costa · '+boreSize(a):pose.kind==='adapter'?'Su supporto · '+a.adapter:'Posa indicativa · dima IKEA'
  let body=text(14,18,mechanism,'op-title','start')
  if(bore){
    body+=box(8,45,front-8,20*k,'op-timber')+box(xBody,45+5*k,depth*k,10*k,'op-cavity')
    body+=line(xBody,38,front,38,'op-axis')+line(xBody,33,xBody,45+5*k,'op-ref')+line(front,33,front,45+5*k,'op-ref')+
      text(cx,34,depth+' mm','op-active')
  }else{
    body+=box(8,36,front-8,13,'op-timber')+box(xBody,49,depth*k,10*k+6,'op-mount')
  }
  const cy=bore?45+10*k:52+5*k
  body+=box(xBody,cy-k*4.8,depth*k,9.6*k,'op-shell','rx="3"')+
    box(front-3,cy-3*k,back-front+3,6*k,'op-stem')+box(back,39,door.t*k,68,'op-leaf op-on')+
    text(back+door.t*k/2,31,'Anta','op-active')
  if(a.depth)body+=box(back-2,cy-6*k,2,12*k,'op-plate')
  const tag=Math.max(86,Math.min(254,(back+front)/2))
  body+=line(front,cy+4*k,front,122,'op-ref')+line(back,cy+4*k,back,122,'op-ref')+
    line(front,112,back,112,'op-axis')+box(tag-61,115,122,22,'op-chip','rx="6"')+text(tag,130,gapText,'op-active')
  return picture(316,144,'op-section','Sezione di posa. '+mechanism+'. '+gapText,body)
}
