import {across,continuousDoors,frontPlan,inset} from './posa.js'
import {bayFrame} from './struttura.js'
import {boardSlot,localDepth} from './interni.js'
import {discardCorrections} from './cave.js'
import {round,fmt} from './misure.js'
import {design,validate,widthsOf} from './mobile.js'
import {partLinks,changed} from './riferimenti-pezzi.js'

export function doorPair(p,i){
  if(p.family||p.builtin||p.sliding)return
  if(continuousDoors(p.bays[i],2)){
    const plan=frontPlan(p,p.bays[i])
    return {index:i,across:false,offset:p.bays[i].leafOffset||0,gap:plan.door?plan.between:p.gap}
  }
  const index=[i,i-1].find(k=>across(p,k))
  if(index===undefined)return
  const link=p.bays[index].meeting
  return {index,across:true,linked:!!link,offset:link?.offset||0,gap:link?.gap||p.gap,id:'D'+(index+1)}
}

// Un solo vano ha un solo profilo cerniere. Non comprimere due profili
// diversi, schiene suddivise o piani strutturali in una scelta implicita.
export function convertible(p){
  if(p.bays.length!==2||p.rows||p.smartBack||!across(p,0)||p.bays.some(b=>b.n||b.partitions?.length||b.loads?.length))return false
  if(p.fittings?.some(f=>f.target.startsWith('vano')))return false
  if(p.details?.some(d=>d.target.startsWith('V')&&d.id!=='sideShelves'))return false
  const [a,b]=p.bays.map(b=>JSON.stringify({...b.hinge,hand:null}))
  return a===b
}
export const insideIds=()=>new Map([['A2.1','A1.2'],['D1','SV1.1'],['V2.1','V1.1']])
function insidePair(p,gap,offset,depth){
  if(!convertible(p))throw Error('Per il vano unico servono due vani semplici e cerniere compatibili.')
  const [b,r]=p.bays,lPlan=frontPlan(p,b),rPlan=frontPlan(p,r)
  if(['hinge','top','bottom'].some(k=>lPlan[k]!==rPlan[k]))throw Error('Uniforma le fughe esterne per creare il vano unico.')
  const [left,right]=widthsOf(p),t=bayFrame(p,0).rightT
  b.doors=2
  delete b.hand
  delete b.zones
  delete b.meeting
  b.fronts.between=gap
  const shift=round((left-right)/2+offset)
  if(shift)b.leafOffset=shift
  b.partitions=[{space:0,t:t===p.t?0:t,left:left===right?0:left,depth:depth||0}]
  p.bays=[b]
  p.widths=[]
  delete p.dividerDepth
  delete p.dividerT
  const ids=insideIds()
  for(const d of p.details||[]){
    if(d.id==='sideShelves'){
      if(d.target==='V1.1'&&d.edge==='right')d.edge='partitionLeft'
      if(d.target==='V2.1'&&d.edge==='left')d.edge='partitionRight'
    }
    d.target=d.target.split('|').map(k=>changed(ids,k)).join('|')
  }
  partLinks(p,ids)
  discardCorrections(p,'board')
  const m=design(p)
  if(m.detailIssue)throw Error(m.detailIssue)
  return validate(p)
}

export function arrangeDoors(original,i,options){
  const pair=doorPair(original,i)
  if(!pair)throw Error('Scegli due ante nello stesso vano o due ante a filo con cerniere esterne.')
  const {index,id}=pair,p=structuredClone(original),b=p.bays[index]
  const {uniform=false,inside=false,linked=pair.linked,gap=pair.gap,offset=pair.offset,depth}=options
  if(!Number.isFinite(gap)||gap<.1||gap>50)throw Error('Fuga centrale da 0,1 a 50 mm.')
  const local=gap===p.gap?0:gap
  if(uniform&&inset(b,'door')&&(!pair.across||linked||inside)){
    for(const a of p.bays.slice(index,index+(pair.across?2:1)))
      for(const key of ['hingeGap','sideGap','topGap','bottomGap','between'])a.fronts[key]=local
  }
  if(inside)return insidePair(p,local,offset,depth)
  if(pair.across){
    if(linked)b.meeting={gap:local,offset}
    else delete b.meeting
    if(depth!==undefined){
      const slot=boardSlot(p,id)
      if((slot.owner[slot.key]?.[slot.index]||0)!==depth)discardCorrections(p,'board')
      localDepth(p,id,depth)
    }
  }else{
    if(inset(b,'door'))b.fronts.between=local
    else p.gap=gap
    if(offset===0)delete b.leafOffset
    else b.leafOffset=offset
  }
  return validate(p)
}

// Un delta è sempre misurato dal bordo delle cerniere. Su una coppia
// l'altra anta compensa esattamente lo spostamento della fuga.
export function widthControl(p,o,parts){
  const pair=doorPair(p,o.bay),w=o.size[0],right=o.hand==='dx',sign=right?-1:1
  if(pair&&(!pair.across||pair.linked)){
    const center=round(w-sign*pair.offset)
    const limit=pair.across?(bayFrame(p,pair.index).rightT-pair.gap)/2:center
    const neighbor=parts.find(v=>v.role==='door'&&v!==o&&v.bay===(pair.across?pair.index+(right?0:1):o.bay))
    const opposite=neighbor?neighbor.id+' · '+fmt(neighbor.size[0])+' mm':'L’altra anta si adatta'
    return {min:round((Math.floor(round((center-limit)*10))+1)/10),max:round((Math.ceil(round((center+limit)*10))-1)/10),
      right,partner:neighbor?.id,auto:!!pair.offset,reset:'Centra la fuga',snaps:[center],note:opposite+' · fuga '+fmt(pair.gap)+' mm'}
  }
  const b=p.bays[o.bay]
  if(continuousDoors(b,1)&&inset(b,'door')){
    const edge=round(w+frontPlan(p,b).side)
    return {right,min:Math.max(.1,round(edge-50)),max:round(edge-.1),auto:!!b.fronts.sideGap,
      reset:'Fuga del modulo',snaps:[round(edge-p.gap)],note:'Regola la fuga sul lato libero'}
  }
}
export function changeWidth(p,o,value){
  const pair=doorPair(p,o.bay),b=p.bays[o.bay]
  if(pair&&(!pair.across||pair.linked)){
    const offset=value?round(pair.offset+(o.hand==='dx'?-1:1)*(value-o.size[0])):0
    if(pair.across)p.bays[pair.index].meeting.offset=offset
    else if(offset)b.leafOffset=offset
    else delete b.leafOffset
  }else b.fronts.sideGap=value?round(frontPlan(p,b).side+o.size[0]-value):0
}
