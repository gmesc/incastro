import {Vector3} from 'three'
import {solid} from './incastri.js'

// Sagome parametriche in mm. Rappresentano l'ingombro montato nel legno,
// con gioco grafico nelle sedi. Filetti, dentini e deformazione elastica
// sono semplificati. Nessuna mesh esterna o sorgente CAD è distribuita.
const pi=Math.PI
const circle=(r,n=16)=>Array.from({length:n},(_,i)=>[r*Math.cos(2*pi*i/n),r*Math.sin(2*pi*i/n)])
function capsule(r,b,n=6,flat=0){
  if(!b&&!flat)return circle(r)
  const arc=[]
  for(let i=0;i<=n;i++){
    const a=flat+i*(pi-2*flat)/n
    arc.push([r*Math.cos(a),b+r*Math.sin(a)])
  }
  return [...arc,...arc.map(([u,v])=>[-u,-v])]
}
const axisVector=(axis,sign)=>new Vector3().setComponent(axis,sign)
const ring=(axis,h,shape)=>shape.map(([u,v])=>axis===0?new Vector3(h,u,v):new Vector3(u,h,v))

// Estrusione con spallamenti, foro coassiale o sede cieca. I due
// perimetri condividono i vertici con le chiusure di testa.
function loft(axis,rows,inner=[],blind=false){
  const {polygon,geometry}=solid()
  function wall(sections,inward){
    const rings=sections.map(([h,shape])=>ring(axis,h,shape))
    for(let k=1;k<rings.length;k++){
      const lower=rings[k-1],upper=rings[k]
      for(let i=0;i<lower.length;i++){
        const j=(i+1)%lower.length,a=lower[i],b=lower[j],c=upper[j],d=upper[i]
        const normal=b.clone().sub(a).cross(d.clone().sub(a)).normalize()
        if((axis===1)!==inward)normal.negate()
        if(Math.abs(c.clone().sub(a).dot(normal))<1e-7)polygon([a,b,c,d],normal)
        else{
          polygon([a,b,d],normal)
          const other=d.clone().sub(c).cross(b.clone().sub(c)).normalize()
          if((axis===1)!==inward)other.negate()
          polygon([b,c,d],other)
        }
      }
    }
    return [rings[0],rings.at(-1)]
  }
  const [start,finish]=wall(rows,false)
  const [a,b]=inner.length?wall(inner,true):[]
  polygon(start,axisVector(axis,-1),1,a&&!blind?[a]:[])
  if(blind)polygon(a,axisVector(axis,1))
  polygon(finish,axisVector(axis,1),1,b?[b]:[])
  return geometry()
}

function bolt(d,style,length){
  const small=d===8
  // Profilo del collo e della testa allineato alla vite trasversale.
  const head=small?[[.2,2.33],[12.8,2.33],[15.9,2.62],[19,1.76],[22.2,2.72],[25.5,2.72],[26.45,1.82]]:
    [[.2,4.24],[31.6,4.24],[35.2,4.65],[40,3.12],[44.8,4.68],[48.4,4.68],[49.45,3.61]]
  const left=style==='double'?head.slice(1).reverse().map(([x,r])=>[-x,r]):[]
  if(style!=='double'){
    const r=small?2.04:3.62
    if(style==='male')left.push([-length-2.9,1.03],[-length-2.55,1.36],[-length+.1,1.36])
    left.push([-length+.16,r*.88],[-length+Math.min(.8,length*.46),r])
    if(style==='euro'&&length>3){
      for(let x=-length+1.1;x<-.9;x+=1.3)left.push([x,2.32],[x+.38,1.96])
    }
    left.push([-.06,r])
  }
  // Il perno femmina ha un invito cieco sul lato del divisorio.
  const profile=[...left,...head]
  if(style==='female')return loft(0,profile.reverse().map(([x,r])=>[-x,circle(r,12)]),
    [[length-3.35,circle(1.52,12)],[length-.16,circle(1.52,12)]],true).rotateY(pi)
  return loft(0,profile.map(([x,r])=>[x,circle(r,12)]))
}

function anchor(d,length){
  const r=d===8?3.79:6.68,b=d===8?6.42:6.65,bore=d===8?2.36:4.04
  const start=-length+.34,profile=[[start,r-.64],[start+.85,r]]
  for(let x=start+2.2;x< -1.9;x+=d*.31)profile.push([x,r-.46],[x+.46,r])
  profile.push([-1,r],[-.23,r-.28])
  return loft(0,profile.map(([x,v])=>[x,capsule(v,b,5)]),[[start,circle(bore,12)],[-.23,circle(bore,12)]])
}

// Due semigusci distinti con canale centrale e nervature di presa.
function halfShell(d,flat){
  const small=d===8,end=small?12.55:flat?16:32.55
  const bore=small?2.62:4.62,r=small?3.77:6.67,b=small?6.4:6.64
  function contour(radius){
    const a=Math.acos(.1/radius),points=[]
    for(let i=-4;i<=4;i++){
      const t=a*i/4
      if(!i)points.push([radius,-b],[radius,b])
      else points.push([radius*Math.cos(t),Math.sign(t)*b+radius*Math.sin(t)])
    }
    const c=Math.acos(.1/bore)
    for(let i=8;i>=0;i--)points.push([bore*Math.cos(-c+i*c/4),bore*Math.sin(-c+i*c/4)])
    return points
  }
  return loft(0,[[.5,r-.54],[1.2,r],[end*.38,r],[end*.4,r-.36],[end*.52,r-.36],
    [end*.54,r],[end-.94,r],[end,r-.54]].map(([x,v])=>[x,contour(v)]))
}

// Il foro passante del tirante attraversa realmente le due facce piane
// del fermo. La vite si appoggia in una sede separata, con impronta esagonale.
function crossAnchor(d,base,top){
  const {polygon,geometry}=solid()
  const small=d===8,outline=small?capsule(7.21,0,8,Math.acos(5.46/7.21)):capsule(6.48,5.42,8)
  const w=outline[0][0],r=small?3.09:5.12,seat=small?3.6:4.82
  const low=ring(1,base,outline),high=ring(1,top,outline)
  const bottom=small?3.38:5.48
  const neck=ring(1,bottom,circle(seat)),mouth=ring(1,top,circle(seat))
  const left=ring(0,-w,circle(r)),right=ring(0,w,circle(r))
  polygon(low,new Vector3(0,-1,0))
  polygon(high,new Vector3(0,1,0),1,[mouth])
  polygon(neck,new Vector3(0,1,0))
  for(const [a,b] of [[neck,mouth],[left,right],[low,high]]){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length,normal=a[j].clone().sub(a[i]).cross(b[i].clone().sub(a[i])).normalize()
      if(a!==neck)normal.negate()
      const openings=a===low&&Math.abs(normal.x)>.99999?[normal.x>0?right:left]:[]
      polygon([a[i],a[j],b[j],b[i]],normal,1,openings)
    }
  }
  return geometry()
}

function lockScrew(d){
  const r=d===8?3.39:4.59,key=d===8?1.73:2.31
  return loft(1,[[-3,circle(r-.28)],[-2.7,circle(r)],[-.33,circle(r)],[0,circle(r-.33)]],
    [[-1.86,circle(key,6)],[0,circle(key,6)]],true)
}

function clip(){
  const outer=capsule(6.63,8.15,8).slice(0,9)
  const inner=capsule(6.59,5.58,8).slice(0,9).reverse()
  const profile=[...outer,...inner]
  return loft(1,[[-10.65,profile],[10.72,profile]])
}
function cover(d){
  const face=(v)=>d===8?circle(9.46-v,24):capsule(7.84-v,6.83,10)
  const stem=(v)=>d===8?circle(7.04-v,24):capsule(6.6-v,6.36,10)
  return loft(1,[[d===8?-1.62:-2.28,stem(.33)],[-.28,stem(0)],[.02,stem(0)],[.02,face(0)],
    [.51,face(0)],[.94,face(.59)],[1.19,face(1.72)]])
}

// Il barilotto ha un foro trasversale passante, la camma ha una
// finestra per la testa del tirante. Sagome di ingombro, non filettature.
function receiver(d,height,depth=13.7,bore=8){
  const nut=d===10,r=nut?4.89:d/2-.14,w=nut?3.7:d*.385
  const outline=capsule(r,0,12,Math.acos(w/r)),{polygon,geometry}=solid()
  const top=nut?6.92:height-.1,bottom=nut?-6.92:height-depth+.14
  const low=ring(1,bottom,outline),high=ring(1,top,outline)
  const throat=circle(nut?3.08:bore*.455,24),entry=ring(0,-w,throat),exit=ring(0,nut?w:1,throat)
  const socket=nut?[[3,.64],[-3,.64],[-3,-.64],[3,-.64]]:
    [[.75,3.8],[-.75,3.8],[-.75,.75],[-3.8,.75],[-3.8,-.75],[-.75,-.75],[-.75,-3.8],[.75,-3.8],[.75,-.75],[3.8,-.75],[3.8,.75],[.75,.75]]
  const base=ring(1,top-1.6,socket),mouth=ring(1,top,socket)
  polygon(low,axisVector(1,-1))
  polygon(high,axisVector(1,1),1,[mouth])
  polygon(base,axisVector(1,1))
  if(!nut)polygon(exit,axisVector(0,-1))
  for(const [a,b] of [[low,high],[entry,exit],[base,mouth]]){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length,normal=a[j].clone().sub(a[i]).cross(b[i].clone().sub(a[i])).normalize()
      if(a!==base)normal.negate()
      const inner=a!==low?[]:normal.x<-.99999?[entry]:nut&&normal.x>.99999?[exit]:[]
      polygon([a[i],a[j],b[j],b[i]],normal,1,inner)
    }
  }
  return geometry()
}

export function connectorGeometry([type,d,...args]){
  if(type==='receiver')return receiver(d,...args)
  if(type==='m6')return loft(0,[[d-50,circle(2.45)],[d-49.5,circle(2.95)],[d-2.95,circle(2.95)],[d,circle(5.9)]],
    [[d-2.3,circle(2.29,6)],[d,circle(2.29,6)]],true).rotateY(pi)
  if(type==='camPin'){
    // Creste indicative sul tratto filettato. La testa segue il centro B.
    const [center=34,bore=8]=args,length=d-.5,scale=bore/8
    const tip=[[-length,1.7]]
    for(let i=0;i<Math.floor((length-1.4)/1.55);i++){
      const x=-length+.45+1.55*i
      tip.push([x,2.44],[x+.22,2.44],[x+.96,1.89])
    }
    const head=[[-11,2.35],[-8,1.9],[-5.3,1.9],[-5,3.48],[-2.7,3.48],[-2,2.82]]
    return loft(0,[...tip,[-1.4,2.34],[0,2.34],[0,3.72*scale],[1.3,3.72*scale],[1.4,2.35*scale],
      ...head.map(([x,r])=>[center+x,r*scale])].map(([x,r])=>[x,circle(r,24)]))
  }
  if(type==='camSleeve'){
    const ribs=circle(3.88,48).map(([x,y],i)=>i%4<2?[x,y]:[x*.91,y*.91])
    return loft(0,[[1.5,circle(3.48,48)],[2,ribs],[22,ribs],[22.7,circle(3.48,48)]],
      [[1.5,circle(2.5,24)],[22.7,circle(2.5,24)]])
  }
  if(type==='pin')return bolt(d,...args)
  if(type==='anchor')return anchor(d,...args)
  if(type==='shell')return halfShell(d,...args)
  if(type==='cam')return crossAnchor(d,...args)
  if(type==='screw')return lockScrew(d)
  if(type==='clip')return clip()
  if(type==='cap')return cover(d)
  throw Error('Componente DOMINO non previsto.')
}
