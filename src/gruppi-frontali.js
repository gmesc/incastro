import {trimSides,frontZones,zoneAt,doorHand,setDoorHand} from './spazi.js'
import {drawerDefaults} from './ferramenta.js'
import {drawerFields,setDrawerFields,coverFields} from './frontali-cassetti.js'

export const whichFront=z=>z?.count?'drawers':z?.doors===1?'single':z?.doors===2?'double':'open'
export const frontAt=(b,j)=>whichFront(j<0?b.drawers||b:zoneAt(b,j))
export const allSpaces=b=>Array.from({length:b.n+1},(_,i)=>i)
export function consecutive(indices){
  const out=[]
  for(const i of indices.slice().sort((a,b)=>a-b)){
    const last=out.at(-1)
    if(last&&last[1]+1===i)last[1]=i
    else out.push([i,i])
  }
  return out
}
const same=values=>values.length&&values.every(v=>v===values[0])?values[0]:null
export function selectionState(b,selection){
  const indices=selection.slice().sort((a,b)=>a-b)
  const zones=indices.map(j=>zoneAt(b,j)),front=same(zones.map(whichFront))
  const runs=consecutive(indices),joins=[]
  for(let i=1;i<indices.length;i++)if(indices[i]===indices[i-1]+1)
    joins.push(zones[i]?.doors&&zones[i].first===zones[i-1]?.first?'joined':'separate')
  const layout=front==='single'||front==='double'?same(joins):null
  const hand=same(zones.map(z=>doorHand(b,z)))
  const count=front==='drawers'?same(zones.map(z=>z.count)):null
  const covers=count?same(zones.map(z=>JSON.stringify(z.covers||[]))):null
  return {front,runs,adjacent:!!joins.length,layout,hand,count,covers:covers?JSON.parse(covers):null}
}

// Sostituisce solo l'unione degli intervalli spuntati. Le porzioni di
// un'anta tagliate fuori dalla selezione restano chiuse e conservano la mano.
export function assignFronts(b,areas,opts){
  if(!areas.length)throw Error('Seleziona almeno uno spazio del vano.')
  const selected=new Set(areas)
  if(selected.size!==areas.length||areas.some(i=>!Number.isInteger(i)||i<0||i>b.n))throw Error('Scegli una zona valida tra i ripiani.')
  const {front,count=1,layout='joined',hand,replaceShelves=false}=opts
  if(!['single','double','drawers','open'].includes(front))throw Error('Scegli il tipo di frontale.')
  if(!['joined','separate'].includes(layout))throw Error('Scegli ante separate o un’unica anta.')
  const doors=front==='single'?1:front==='double'?2:0,boxes=front==='drawers'
  if(boxes&&(!Number.isInteger(count)||count<1||count>8))throw Error('Scegli da uno a otto cassetti.')
  if(replaceShelves&&(!boxes||selected.size!==b.n+1))throw Error('Per rimuovere i ripiani seleziona tutto il vano.')
  const baseHand=doorHand(b)
  if(opts.keepFronts){
    if(doors===1&&hand)for(const j of selected)setDoorHand(b,j,hand)
    return
  }
  const list=[]
  for(const z of frontZones(b)){
    const rest=Array.from({length:z.last-z.first+1},(_,i)=>z.first+i).filter(i=>!selected.has(i))
    for(const [first,last] of consecutive(rest))list.push({...z,first,last})
  }
  const ranges=replaceShelves?[[0,0]]:doors&&layout==='joined'?consecutive(areas):areas.map(i=>[i,i])
  for(const [first,last] of ranges){
    const prior=zoneAt(b,first)
    if(doors){
      const side=hand||doorHand(b,prior)
      list.push({first,last,doors,...(doors===1&&side!==baseHand?{hand:side}:{})})
    }else if(boxes){
      const data=prior?.count?drawerFields(prior,count):{count,heights:[]}
      if(opts.covers!==undefined){
        delete data.covers
        Object.assign(data,coverFields({count,covers:opts.covers}))
      }
      list.push({first,last,...data})
    }
  }
  if(replaceShelves){b.n=0;b.levels=[];delete b.loads;delete b.shelfT;delete b.shelfDepth}
  list.sort((a,b)=>a.first-b.first)
  b.doors=Math.max(0,...list.map(z=>z.doors||0))
  if(!b.doors){delete b.hinge;delete b.hand}
  const row=list.find(z=>z.count)
  if(!row)delete b.drawers
  else b.drawers=setDrawerFields(b.drawers||drawerDefaults(),row)
  // Mantieni i codici originari quando la configurazione è rappresentabile
  // da un'unica anta continua, con o senza pila inferiore.
  const above=list[row?1:0],simple=(!row||row.first===0)&&list.length===(row?1:0)+(above?1:0)&&
    (!above||above.doors&&above.first===(row?1:0)&&above.last===b.n)
  if(list.length&&b.n&&(!simple||b.zones&&row&&above))b.zones=list
  else{
    delete b.zones
    if(above?.doors===1)setDoorHand(b,0,above.hand||baseHand)
  }
  trimSides(b)
}
