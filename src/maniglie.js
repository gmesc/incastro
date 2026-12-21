import {turnStart,centerOf} from './rotazione.js'
import {round} from './misure.js'

export const handleTypes={none:'Senza maniglie',bar:'Maniglia a ponte',knob:'Pomolo',edge:'Profilo di presa'}
export const handleOptions=Object.entries(handleTypes)
export const handleNote='Ingombri indicativi. Profondità del mobile senza maniglie. Per i fori usa la dima del prodotto scelto.'
export function checkHandle(p){
  if(p.handle!==undefined&&(p.family||typeof p.handle!=='string'||!Object.hasOwn(handleTypes,p.handle)))
    throw Error('Tipo di maniglia non riconosciuto.')
}

// Coordinate in opera, anche per il modulo traslato di una cucina. Nessuna
// foratura di produzione si può dedurre da queste forme di ingombro.
export function handleParts(o){
  if(!o.handle||o.handle==='none')return []
  const [x,y,z]=o.xyz,[w,h,t]=o.size,door=o.role==='door',left=o.hand==='dx'
  const front=z+t,dx=door?(left?1:-1):0,dist=Math.min(w*.28,42)
  const u=x+(door?(left?dist:w-dist):w/2),v=y+h/2
  const parts=[]
  const piece=(center,size,axis=null,tint='#354755')=>{
    parts.push({id:'MANIGLIA_'+o.id+'_'+(parts.length+1),owner:o.id,name:handleTypes[o.handle]+' · '+o.id,
      role:'handle',tint,axis,xyz:center.map((a,k)=>round(a-size[k]/2)),size:size.map(round)})
  }
  if(o.handle==='knob'){
    const d=Math.min(28,w*.68,h*.68)
    piece([u,v,front+8],[d*.48,d*.48,16],2)
    piece([u,v,front+22],[d,d,12],2,'#566a77')
  }else if(o.handle==='bar'){
    const length=Math.min(144,(door?h:w)*.76)
    for(const s of [-1,1]){
      const a=s*length*4/9
      piece([u+(door?0:a),v+(door?a:0),front+12],[10,10,24],2)
    }
    piece([u,v,front+24],door?[12,length,12]:[length,12,12],door?1:0,'#536773')
  }else{
    const length=Math.min(180,(door?h:w)*.8)
    const x0=door?x+(left?12:w-12):u,y0=door?v:y+h-12
    piece([x0,y0,front+1],door?[22,length,2]:[length,22,2])
    piece([x0-dx*10,y0+(door?0:10),front+11],door?[2,length,18]:[length,2,18])
    piece([x0-dx*7,y0+(door?0:7),front+21],door?[8,length,2]:[length,8,2],null,'#526676')
  }
  if(o.turned)for(const a of parts)a.xyz=turnStart(a.xyz,a.size,centerOf(o))
  return parts
}

export function handleList(m){
  const rows=new Map()
  for(const o of m.parts){
    if(!o.handle||o.handle==='none')continue
    const parts=handleParts(o),projection=round(o.turned?o.xyz[2]-Math.min(...parts.map(a=>a.xyz[2])):Math.max(...parts.map(a=>a.xyz[2]+a.size[2]))-o.xyz[2]-o.size[2])
    const key=o.handle+'-'+projection
    if(!rows.has(key))rows.set(key,{name:handleTypes[o.handle],ids:[],projection})
    rows.get(key).ids.push(o.id)
  }
  return [...rows.values()]
}
