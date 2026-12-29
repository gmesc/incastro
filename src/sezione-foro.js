import {fmt,round} from './misure.js'
import {esc} from './shop-dati.js'
import {insideFloor} from './cassa-cassetto.js'
import {bayFrame} from './struttura.js'

const mm=v=>fmt(v)+' mm'
const text=(x,y,label,cls='',anchor='middle')=>'<text x="'+x+'" y="'+y+'" class="'+cls+'" text-anchor="'+anchor+'">'+esc(label)+'</text>'
const path=(d,cls='')=>'<path d="'+d+'" class="'+cls+'"/>'
const line=(x,y,a,b,cls='')=>path('M'+x+' '+y+'L'+a+' '+b,cls)
const rect=(x,y,w,h,cls)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" class="'+cls+'"/>'
const svg=(h,label,body)=>'<svg class="bore-cut" viewBox="0 0 300 '+h+'" role="img" aria-label="'+esc(label)+'">'+body+'</svg>'

// Sezione ortogonale alla costa. La quota K è la distanza libera dal
// bordo, la quota dell’asse comprende anche il raggio della tazza.
export function boreSection({rim,d,depth,t},prior,active){
  if(![rim,d,depth,t].every(Number.isFinite)||d<=0||depth<=0||t<=0)return ''
  const range=[{rim,d,depth,t},...(prior&&[prior.rim,prior.d,prior.depth,prior.t].every(Number.isFinite)?[prior]:[])]
  const from=Math.min(...range.map(a=>a.rim),0)
  const scale=Math.min(210/(Math.max(0,...range.map(a=>a.rim+a.d))-from+6),61/Math.max(...range.map(a=>Math.max(a.depth,a.t))))
  const x=27-from*scale,y=45,edge=x+rim*scale,right=edge+d*scale,w=243-x
  const bottom=y+t*scale,bore=y+depth*scale,mid=(edge+right)/2,residue=round(t-depth)
  const base=rect(x,y,w,bottom-y,'wood')+line(243,y,243,bottom,'end')
  const cut=rect(edge,y,right-edge,bore-y,'bore')+
    (rim<=0?rect(edge,y,Math.max(1.7,x-edge),bore-y,'fault'):'')+
    (residue<=0?rect(edge,bottom,right-edge,Math.max(1.7,bore-bottom),'fault'):'')
  const old=range.length===2?rect(x+prior.rim*scale,y,prior.d*scale,prior.depth*scale,'was'):''
  const center=line(mid,y-8,mid,bore+4,'centre')
  const a=edge-9
  const margin=path('M'+x+' '+(y+3)+'V28H'+edge+'V'+(y+3)+'M'+((x+edge)/2)+' 28L'+Math.max(23,a)+' 19','metric')+
    text(8,14,'Bordo '+mm(rim),rim>0?'measure':'bad','start')
  const diameter=path('M'+mid+' 31V21H202','metric')+text(291,25,'Ø '+mm(d),'measure','end')
  const stop=path('M'+right+' '+bore+'H255V'+y+'H244','metric')+text(293,40,'Prof. '+fmt(depth),'measure','end')
  const foot=text(9,126,'Asse '+mm(round(rim+d/2)),'','start')+text(291,126,
    residue>=0?'Residuo '+mm(residue):'Oltre di '+mm(-residue),residue>0?'':'bad','end')
  const handle={
    rim:[edge,(y+bore)/2,0],d:[right,(y+bore)/2,0],depth:[mid,bore,90],t:[x+(243-x)*.74,bottom,90]
  }[active]
  const knob=handle?'<g class="bore-handle" data-scale="'+scale+'" transform="translate('+handle[0]+' '+handle[1]+') rotate('+handle[2]+')">'+
    '<circle r="10"/><path d="M-6 0H6M-3 -3L-6 0L-3 3M3 -3L6 0L3 3"/></g>':''
  return svg(136,'Sezione · bordo '+mm(rim)+', diametro '+mm(d)+', profondità '+mm(depth)+', residuo '+mm(residue),
    base+cut+old+center+margin+diameter+stop+foot+knob)
}

// Sezione laterale della cassa. La scala è comune alla guida e alla
// sponda. L’asse e il fronte usano gli stessi riferimenti delle verifiche.
function railSection(q,m,spot){
  const slide=m?.slides.find(o=>o.group===spot.group||'Cassetto '+o.drawer===spot.group)
  const box=slide&&m.drawers.find(o=>o.code===slide.drawer)
  if(!box)return ''
  const r=q.bays[box.bay].drawers
  const b=round(slide.y-box.y),start=r.setback,end=round(start+slide.length),low=b-slide.height/2,high=low+slide.height
  const top=box.sideH+(insideFloor(r)?0:r.floorT),lo=Math.min(low,0),hi=Math.max(top,high)
  const k=Math.min(262/Math.max(box.boxD,end),73/(hi-lo)),x=(300-Math.max(end,box.boxD)*k)/2,y=96+lo*k
  const label='Sponda '+mm(box.boxD)+' · guida '+mm(slide.length)
  const body=rect(x,y-top*k,box.boxD*k,top*k,'wood')+
    rect(x+start*k,y-high*k,slide.length*k,slide.height*k,spot.margin<0?'fault':'bore')+
    line(x-7,y-b*k,x+end*k+6,y-b*k,'centre')
  return svg(127,label+' · asse '+mm(b),text(150,14,label,'measure')+body+
    text(10,117,'Arretramento '+mm(start),'','start')+text(291,117,'Asse '+mm(b),'','end'))
}

// In prospetto il punto di riferimento è il centro della cerniera.
// Si mostra la zona che deve restare libera e il ripiano coinvolto.
function hingeSection(q,m,spot){
  const row=m?.hinges.find(a=>a.group===spot.group)
  if(!row)return ''
  const frame=bayFrame(q,spot.bay),h=q.bays[spot.bay].hinge
  const board=m.parts.find(o=>o.id===spot.obstacle),door=m.parts.find(o=>o.id===row.door)
  const at=spot.kind==='plate'?spot.point[1]:row.cup[1]
  const low=Math.min(row.cup[1],row.mount[1])-h.envelope/2,high=Math.max(row.cup[1],row.mount[1])+h.envelope/2
  const y0=Math.min(frame.low,low),y1=Math.max(frame.high,high),k=76/(y1-y0),y=v=>98-(v-y0)*k
  const panel=rect(46,y(frame.high),85,(frame.high-frame.low)*k,'wood')+
    (board?rect(45,y(board.xyz[1]+board.size[1]),112,Math.max(1,board.size[1]*k),'obstacle'):'')
  const band=rect(33,y(high),58,(high-low)*k,spot.margin<0?'fault':'bore')+
    line(32,y(at),158,y(at),'centre')
  const pos=round(at-(door?.xyz[1]??frame.low))
  return svg(123,'Cerniera · centro dal basso '+mm(pos)+' · ingombro '+mm(round(high-low)),
    panel+band+text(165,37,'Centro dal basso','','start')+text(165,53,mm(pos),'measure','start')+
    text(165,79,'Ingombro','','start')+text(165,95,mm(round(high-low)),'measure','start')+
    text(16,115,board?'Ostacolo · '+board.id:'Luce del vano '+mm(round(frame.high-frame.low)),'','start'))
}

export function faultSection(q,spot,prior,m,active){
  const h=q.bays[spot.bay]?.hinge
  if(m&&spot.reason==='guide'&&['r.length','r.axis','r.setback','c.axis','r.under'].includes(spot.field))return railSection(q,m,spot)
  if(m&&h&&spot.reason==='hinge'&&(spot.kind==='cup'||spot.field==='h.plateShift'))return hingeSection(q,m,spot)
  if(h&&spot.kind==='cup'&&!['h.low','h.high','h.centers'].includes(spot.field))return boreSection({rim:h.rim,d:h.cup,depth:h.cupDepth,t:spot.t||q.frontT||q.t},prior,active)
  if(spot.reason==='depth'&&spot.t)return boreSection({...spot,rim:round(spot.u-spot.d/2)})
  const {w,height,u,v,d}=spot
  if(![w,height,u,v,d].every(Number.isFinite))return ''
  const x0=Math.min(0,u-d/2),y0=Math.min(0,v-d/2)
  const k=Math.min(260/(Math.max(w,u+d/2)-x0),79/(Math.max(height,v+d/2)-y0))
  const x=(300-(Math.max(w,u+d/2)-x0)*k)/2-x0*k,y=93+(y0*k),a=x+u*k,b=y-v*k
  return svg(127,'Foro su '+spot.part+' · centro '+mm(u)+' / '+mm(v),
    rect(x,y-height*k,w*k,height*k,'wood')+line(a,b,a,y,'centre')+line(a,b,x,b,'centre')+
    '<circle cx="'+a+'" cy="'+b+'" r="'+Math.max(3,k*d/2)+'" class="'+(spot.margin>0?'bore':'fault')+'"/>'+
    text(150,116,'Centro · '+mm(u)+' / '+mm(v),'measure'))
}
