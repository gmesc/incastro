import {frontLinks} from './riferimenti-pezzi.js'
import {openingDepth} from './schiene-smart.js'
import {bayTitle} from './struttura.js'
import {levelsOf,widthsOf,innerDepth,validate,fromTemplate,newProject} from './mobile.js'
import {drawerDefaults,drawerStack,hingeDefaults,ensureHinge,guideClearance} from './ferramenta.js'
import {frontPlan,frontDefaults} from './posa.js'
import {trimSides,frontZones,frontBounds,zoneAt,spaceBounds,spaceName,zoneName,setDoorHand} from './spazi.js'
import {setDrawerFields,drawerFields,resizedCovers} from './frontali-cassetti.js'
import {round,fmt} from './misure.js'
import {storico} from './finiture.js'

export function spaceChoices(p,i,whole=true){
  const b=p.bays[i],levels=levelsOf(p,b)
  const list=Array.from({length:b.n+1},(_,j)=>{
    const {low,high}=spaceBounds(p,levels,j,j,i)
    const z=zoneAt(b,j)
    const front=z&&z.last>z.first?(z.doors===2?'Ante continue':'Anta continua'):zoneName(z)
    return [j,(p.rows?bayTitle(p,i):spaceName(j,b.n))+' · H '+fmt(high-low)+' mm · '+front]
  })
  return whole&&b.n?[[-1,spaceName(-1,b.n)],...list]:list
}

// La cassa può entrare in altezza senza lasciare spazio alla guida.
// Verifica ogni pila usando lo stesso calcolo di design, inclusi i giochi,
// il frazionamento al decimo di mm e l'eventuale frontale interno.
export function drawerLimit(p,i,j,profile=p.bays[i].drawers||drawerDefaults(),adjust){
  const b=p.bays[i]
  if(!Number.isInteger(j)||j>b.n||j< -1||b.partitions?.some(s=>s.space===j||j<0))return 0
  const current=zoneAt(b,Math.max(0,j))
  const r={...profile,sideHeights:b.sideHeights?.filter(o=>o.space===j),heights:profile===b.drawers?current?.heights||[]:profile.heights}
  const q={...p,bays:p.bays.map((v,k)=>i!==k?v:{...b,drawers:r,...(j<0?{n:0,doors:0,levels:[]}: {})})}
  if(adjust)adjust(q)
  const target=q.bays[i],f=frontPlan(q,target),levels=levelsOf(q,target),at=Math.max(j,0)
  const {low,high,from,end}=frontBounds(q,levels,{first:at,last:at},f,i)
  const width=widthsOf(q)[i],d=openingDepth(q,i,at,innerDepth(q))
  for(let count=8;count>0;count--){
    try{
      const stack=drawerStack(q,{...r,count,covers:resizedCovers(profile===b.drawers?current:r,count),heights:r.heights.slice(0,count-1)},width,d,f,low,high,from,end,s=>s)
      if(stack.every(box=>!guideClearance(r,box,d).issues.length))return count
    }catch(err){if(err instanceof TypeError)throw err}
  }
  return 0
}

// Suddividi soltanto l'anta continua che attraversa il piano selezionato.
// I profili rimangono per vano, quantità e quote dei frontali per spazio.
export function replaceZone(b,j,assignment){
  if(!Number.isInteger(j)||j<0||j>b.n)throw Error('Seleziona uno spazio tra i ripiani.')
  // Un progetto storico con cassetti sul fondo usa già questa ripartizione.
  // Mantieni i codici delle ante superiori e delle finiture a loro assegnate.
  if(!b.zones&&b.drawers&&j===0&&assignment?.count){
    b.drawers=setDrawerFields({...b.drawers},assignment)
    trimSides(b)
    return
  }
  const zones=[]
  for(const z of frontZones(b)){
    if(j<z.first||j>z.last)zones.push(z)
    else{
      if(j>z.first)zones.push({...z,last:j-1})
      if(j<z.last)zones.push({...z,first:j+1})
    }
  }
  if(assignment){
    const hand=assignment.doors===1?zoneAt(b,j)?.hand:null
    zones.push({first:j,last:j,...assignment,...(hand?{hand}:{})})
  }
  zones.sort((a,b)=>a.first-b.first)
  b.doors=Math.max(0,...zones.map(z=>z.doors||0))
  if(!b.doors)delete b.hinge
  const first=zones.find(z=>z.count)
  if(!first)delete b.drawers
  else b.drawers=setDrawerFields(b.drawers||drawerDefaults(),first)
  if(zones.length&&b.n)b.zones=zones
  else delete b.zones
  trimSides(b)
}
export function assignSpace(p,i,j,type,count=1){
  if(p.builtin||p.family)throw Error('Usa la configurazione specifica di questo modello.')
  const next=structuredClone(p),b=next.bays[i]
  let assignment
  if(type==='drawers'){
    if(b.partitions?.some(s=>s.space===j||j<0))throw Error('Rimuovi il separatore verticale prima di inserire cassetti nello stesso spazio.')
    const max=drawerLimit(p,i,j)
    if(!max)throw Error('Spazio insufficiente per la guida e i giochi. Aumenta la luce o modifica il profilo.')
    if(!Number.isInteger(count)||count<1)throw Error('Scegli il numero di cassetti.')
    count=Math.min(count,max)
    const z=zoneAt(b,j)
    assignment=z?.count?drawerFields(z,count):{count,heights:[]}
  }else if(type==='single'||type==='double'){
    assignment={doors:type==='single'?1:2}
    ensureHinge(b)
  }else if(type!=='open')throw Error('Scegli un frontale.')
  replaceZone(b,j,assignment)
  frontLinks(p,next,i)
  return validate(next)
}

export function changeHand(p,i,j,hand){
  const next=structuredClone(p)
  if(next.builtin?.kind==='fridge'){
    next.builtin.hand=hand
    if(next.bays[0].hinge)next.bays[0].hinge.hand=hand
  }else setDoorHand(next.bays[i],j,hand)
  return validate(next)
}

export function mixedExample(current=newProject()){
  let p=fromTemplate(1,current,storico.t)
  Object.assign(p,{name:'Madia a spazi misti',w:1800,h:1080,d:480,base:90,mat:'betulla',handle:'bar',
    plinth:{mode:'inset',front:55,rear:20,left:32,right:32,rails:3,short:'all'},
    supports:{mode:'dividers',count:1,centers:[]}})
  for(const b of p.bays)Object.assign(b,{n:2,doors:0,fronts:{...frontDefaults(),door:'inset',drawer:'inset'}})
  p.bays[2].doors=1
  p.bays[2].hinge={...hingeDefaults(),hand:'dx'}
  for(const [bay,space,type,n] of [[0,0,'single'],[0,1,'drawers',2],[1,0,'double'],[1,2,'drawers',1]])
    p=assignSpace(p,bay,space,type,n)
  return p
}
