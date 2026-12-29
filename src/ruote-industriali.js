import {wheelModels,wheelCode} from './ruote.js'
import {operation,box,rect,prism,arc,ensure} from './dettagli.js'
import {fmt} from './misure.js'

const steel='#87939e',rim='#c1cbd0',dark='#374454'
export function industrialWheels(s,o,m){
  const r=wheelModels[s.model],p=r.plate,[W,T,D]=o.size,i=s.inset
  const depth=s.drill==='through'?T:Math.min(T-5,12)
  const radius=r.diam/2,travel=r.offset+radius
  ensure(i>p.width/2&&W-2*i>p.width&&D-2*i>p.depth&&T>=10,'Le piastre non entrano sul fondo. Verifica rientro, larghezza e profondità.')
  ensure(W-2*i>2*(radius+(s.mount==='fixed'?0:r.offset)),'Le ruote si toccano. Riduci il rientro o scegli un diametro inferiore.')
  ensure(s.drill!=='pilot'||s.bore<=8,'Controlla il diametro del preforo nel pannello.')
  const swing=s.mount!=='fixed'&&Math.min(W,D)-2*i<2*Math.hypot(travel,r.tread/2)
  const caution=swing?'Gli ingombri di rotazione delle ruote possono sovrapporsi. Verifica la manovra.':''
  if(caution)(m.fitNotes??=[]).push(caution)
  for(const [j,[x,z]] of [[i,D-i],[W-i,D-i],[i,i],[W-i,i]].entries()){
    const moving=s.mount==='swivel'||s.mount==='mixed'&&j<2
    const brake=moving&&(s.brakes==='all'||s.brakes==='front'&&j<2)
    const dir=j%2?-1:1,hub=x+dir*(moving?r.offset:0),y=radius-r.total
    const solids=[],items=[]
    // La piastra ha il lato lungo parallelo a X. I centri sono riferiti
    // al fondo B1, anche quando il fondo rientra tra i fianchi.
    solids.push(prism(1,-6,0,rect(x-p.width/2,z-p.depth/2,p.width,p.depth),'item',steel))
    for(const a of [-1,1])for(const b of [-1,1]){
      const X=x+a*p.pitch/2,Z=z+b*s.cross/2
      if(s.drill==='mark'){
        solids.push({...prism(1,-8,-6,arc(X,Z,p.hole/2),'item',dark),mark:[X,Z]})
      }else solids.push(prism(1,0,depth,arc(X,Z,s.bore/2)))
      items.push(prism(1,-10,-6,arc(X,Z,p.hole*.72,0,Math.PI*2,6),'item',dark))
    }
    const axle=(lo,hi,R,color,n=48)=>prism(2,z+lo,z+hi,arc(hub,y,R,0,Math.PI*2,n),'item',color)
    const half=r.tread/2
    if(moving){
      items.push(prism(1,-15,-6,arc(x,z,p.depth*.39),'item',dark))
      items.push(prism(1,-21,-15,arc(x,z,p.depth*.35),'item',rim))
    }
    items.push(box(x-24,moving?-25:-12,z-half-7,48,6,r.tread+14,'item',steel))
    items.push(axle(-half,half,radius,r.color),axle(-half-1,half+1,radius*.7,rim),
      axle(-half-2,half+2,radius*.56,dark),axle(-half-3,half+3,radius*.4,steel))
    const y0=moving?-22:-8
    for(const sign of [-1,1]){
      const outer=sign<0?-half-9:half+3
      items.push(prism(2,z+outer,z+outer+6,[[x-23,y0],[x+23,y0],[hub+14,y-7],[hub+9,y-14],[hub-9,y-14],[hub-14,y-7]],'item',steel))
    }
    items.push(axle(-half-10,half+10,11,dark),axle(-half-13,half+13,8,rim,6))
    if(brake){
      items.push(box(hub+(dir<0?-radius:0),y+radius*.52,z-half-14,radius,7,9,'item',dark))
      items.push(box(hub+dir*radius-12,y+radius*.52,z-half-15,24,7,r.tread+30,'item','#b95d24'))
    }
    for(const item of items)solids.push({...item,illustration:true})
    const fixing=s.drill==='mark'?'Solo centri · conferma la dima prima di forare':s.drill==='through'?'Fori passanti Ø '+fmt(s.bore):'Prefori Ø '+fmt(s.bore)+' prof. '+fmt(depth)
    const note=(j+1)+' · '+wheelCode(r,moving)+(brake?' · freno da verificare':'')+' · Ø '+r.diam+' × '+r.tread+' · H '+r.total+' · centro X/Z '+fmt(x)+' / '+fmt(z)+
      ' · piastra '+p.width+' × '+p.depth+' · interassi '+p.pitch+' × '+fmt(s.cross)+' · '+fixing+'. '+caution
    operation(o,s,note,solids,'bench')
  }
}
