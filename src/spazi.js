import {coverFields,checkCovers} from './frontali-cassetti.js'
import {shelfT,bayFrame} from './struttura.js'
import {round} from './misure.js'

// Gli spazi sono numerati dal basso. In assenza di assegnazioni esplicite
// i file storici mantengono l'anta continua sopra l'eventuale cassettiera.
export function frontZones(b){
  if(b.zones)return b.zones
  const r=b.drawers
  return [...(r?[{first:0,last:0,count:r.count,heights:r.heights,...coverFields(r)}]:[]),
    ...(b.doors?[{first:r?1:0,last:b.n,doors:b.doors}]:[])]
}
// Le sponde personalizzate appartengono alla coppia (spazio, cassetto).
// Una pila in uno spazio diverso mantiene le proprie scelte.
export function trimSides(b){
  if(!b.sideHeights)return
  b.sideHeights=b.sideHeights.filter(o=>o.index<(zoneAt(b,o.space)?.count||0))
  if(!b.sideHeights.length)delete b.sideHeights
}
export function sideHeight(b,space,index,value,all=false){
  if(all){b.drawers.height=value;delete b.sideHeights;return}
  const list=(b.sideHeights||[]).filter(o=>o.space!==space||o.index!==index)
  if(value)list.push({space,index,height:value})
  if(list.length)b.sideHeights=list.sort((a,b)=>a.space-b.space||a.index-b.index)
  else delete b.sideHeights
}
export const zoneAt=(b,j)=>frontZones(b).find(z=>z.first<=j&&j<=z.last)
export const handOptions=[['sx','A sinistra'],['dx','A destra']]
export const hinged=o=>o?.role==='door'&&!o.slide&&o.drive?.type!=='drop'
export const handText=o=>o.hand==='dx'?'destra':'sinistra'
export function handSummary(m){
  return handOptions.map(([side])=>{
    const list=m.parts.filter(o=>hinged(o)&&o.hand===side)
    return list.length?'Cerniere a '+handText(list[0])+' su '+list.map(o=>o.id).join(', ')+'.':''
  }).filter(Boolean).join(' ')
}
export const doorHand=(b,z)=>z?.hand??b.hinge?.hand??b.hand??'sx'
const checkHand=hand=>{
  if(!handOptions.some(([key])=>key===hand))throw Error('Scegli il lato delle cerniere per l’apertura dell’anta.')
}
// In un vano con più ante ogni battente singolo può avere un verso proprio.
// I progetti precedenti continuano a usare il lato del profilo di foratura.
export function setDoorHand(b,j,hand){
  checkHand(hand)
  const z=b.zones?zoneAt(b,j):b
  if(z?.doors!==1)throw Error('Scegli un’anta singola a battente per invertire l’apertura.')
  if(b.zones){
    if(hand===doorHand(b))delete z.hand
    else z.hand=hand
  }else if(b.hinge){b.hinge.hand=hand;delete b.hand}
  else if(hand==='sx')delete b.hand
  else b.hand=hand
}
export const zoneName=z=>z?.count?z.count===1?'1 cassetto':z.count+' cassetti':z?.doors===2?'Anta doppia':z?.doors?'Anta singola':'Aperto'
// L'ordine segue i ripiani reali, numerati dal basso. Uno spazio è
// identificato dai due pezzi che lo delimitano, anche nell'ultimo vano.
export function spaceName(j,n){
  if(j<0||n===0)return 'Vano intero · dalla base al cielo'
  if(j===0)return 'Sotto il ripiano 1'
  if(j===n)return 'Sopra il ripiano '+j
  return 'Tra i ripiani '+j+' e '+(j+1)
}
export function spaceBounds(p,levels,first,last=first,i=0){
  const {low,high}=bayFrame(p,i)
  return {low:round(first?low+levels[first-1]+shelfT(p,p.bays[i],first-1):low),
    high:round(last===levels.length?high:low+levels[last])}
}
export function frontBounds(p,levels,z,f,i=0){
  const {first,last}=z,{low,high}=spaceBounds(p,levels,first,last,i)
  const frame=bayFrame(p,i),b=p.bays[i]
  const inset=z.doors?f.door:f.drawer
  const lower=first?shelfT(p,b,first-1):frame.bottomT
  const upper=last===levels.length?frame.topT:shelfT(p,b,last)
  return {low,high,from:round(inset?low+f.bottom:!first&&frame.floor?p.base+p.gap:low-(lower-p.gap)/2),
    end:round(inset?high-f.top:last===levels.length&&frame.ceiling?p.h-p.gap:high+(upper-p.gap)/2)}
}
export const shelfCovered=(b,j)=>frontZones(b).some(z=>z.doors&&z.first<=j&&j<z.last)
export function copyZones(b){
  return {...(b.sideHeights?{sideHeights:b.sideHeights.map(({space,index,height})=>({space,index,height}))}:{}),...(b.hand?{hand:b.hand}:{}),...(b.zones?{zones:b.zones.map(({first,last,doors,count,heights,hand,covers})=>
    doors?{first,last,doors,...(hand?{hand}:{})}:{first,last,count,heights:[...heights],...coverFields({count,covers})})}:{})}
}
export function checkZones(b,range){
  if(b.hand!==undefined)checkHand(b.hand)
  if(b.sideHeights!==undefined){
    const used=new Set()
    if(!Array.isArray(b.sideHeights)||b.sideHeights.length>8*(b.n+1))throw Error('Controlla le altezze delle sponde.')
    for(const o of b.sideHeights){
      if(!o||!Number.isInteger(o.space)||o.space<0||o.space>b.n||!Number.isInteger(o.index)||o.index<0||
        o.index>=8||used.has(o.space+'-'+o.index))throw Error('Riferimento del cassetto non valido.')
      used.add(o.space+'-'+o.index)
      range(o.height,10,4000,'Altezza delle sponde')
    }
    if(!b.drawers||b.zones&&!Array.isArray(b.zones)||b.sideHeights.some(o=>o.index>=(zoneAt(b,o.space)?.count||0)))
      throw Error('Scegli un cassetto esistente per modificare le sponde.')
  }
  if(b.zones===undefined)return
  const fail=()=>{throw Error('Controlla gli spazi assegnati ad ante e cassetti. Ogni spazio può avere un solo frontale o una sola pila di cassetti.')}
  if(!Array.isArray(b.zones)||!b.zones.length||b.zones.length>b.n+1)fail()
  let last=-1,doors=0,firstStack
  for(const z of b.zones){
    if(!z||typeof z!=='object'||Array.isArray(z))fail()
    range(z.first,last+1,b.n,'Spazio iniziale',1)
    range(z.last,z.first,b.n,'Spazio finale',1)
    last=z.last
    if(z.hand!==undefined){checkHand(z.hand);if(z.doors!==1)fail()}
    if(z.doors!==undefined){
      if(z.count!==undefined||z.heights!==undefined||z.covers!==undefined)fail()
      range(z.doors,1,2,'Ante per spazio',1)
      doors=Math.max(doors,z.doors)
    }else{
      if(z.first!==last||!Array.isArray(z.heights)||z.heights.length>=z.count)fail()
      checkCovers(z)
      range(z.count,1,8,'Cassetti per spazio',1)
      for(const h of z.heights)range(h,1,4000,'Altezza del frontale')
      firstStack??=z
    }
  }
  if(doors!==b.doors||!!firstStack!==!!b.drawers)fail()
  if(firstStack&&(b.drawers.count!==firstStack.count||JSON.stringify(b.drawers.heights)!==JSON.stringify(firstStack.heights)||
    JSON.stringify(b.drawers.covers||[])!==JSON.stringify(firstStack.covers||[])))fail()
}
