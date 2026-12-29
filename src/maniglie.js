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
// Ingombri in opera delle maniglie locali per i controlli di movimento e
// profondità. La geometria dettagliata rimane quella delle tavole.
function localHandles(o){
  const op=o.operations?.find(op=>['rod','bridge','knob','profile'].includes(op.variant))
  if(!op)return []
  return op.solids.filter(s=>s.kind==='item').map((s,i)=>{
    const [u,v]=[[2,1],[0,2],[0,1]][s.axis],lo=[],hi=[]
    lo[s.axis]=s.lo;hi[s.axis]=s.hi
    for(const [j,key] of [u,v].entries()){
      const values=s.loop.map(p=>p[j])
      lo[key]=Math.min(...values);hi[key]=Math.max(...values)
    }
    const size=hi.map((x,k)=>round(x-lo[k])),min=lo.map((x,k)=>round(x+o.xyz[k]))
    const xyz=o.turned?turnStart(min,size,centerOf(o)):min
    return {id:'MANIGLIA_'+o.id+'_'+(i+1),owner:o.id,name:op.title+' · '+o.id,role:'handle',tint:s.color,axis:s.loop.length>4?s.axis:null,xyz,size}
  })
}
export function handleParts(o){
  if(!o.handle||o.handle==='none')return localHandles(o)
  const [x,y,z]=o.xyz,[w,h,t]=o.size,door=o.role==='door',left=o.hand==='dx'
  const front=z+t,dx=door?(left?1:-1):0,dist=Math.min(w*.28,42)
  const pose=o.handlePose,vertical=pose?.vertical??door
  const u=x+(pose?.x??(door?(left?dist:w-dist):w/2)),v=y+(pose?.y??h/2)
  const parts=[]
  const piece=(center,size,axis=null,tint='#354755')=>{
    parts.push({id:'MANIGLIA_'+o.id+'_'+(parts.length+1),owner:o.id,name:handleTypes[o.handle]+' · '+o.id,
      role:'handle',tint,axis,xyz:center.map((a,k)=>round(a-size[k]/2)),size:size.map(round)})
  }
  if(o.handle==='knob'){
    const d=pose?.d??Math.min(28,w*.68,h*.68)
    piece([u,v,front+8],[d*.48,d*.48,16],2)
    piece([u,v,front+22],[d,d,12],2,'#566a77')
  }else if(o.handle==='bar'){
    const length=pose?.l??Math.min(144,(door?h:w)*.76)
    for(const s of [-1,1]){
      const a=s*length*4/9
      piece([u+(vertical?0:a),v+(vertical?a:0),front+12],[10,10,24],2)
    }
    piece([u,v,front+24],vertical?[12,length,12]:[length,12,12],vertical?1:0,'#536773')
  }else{
    const length=pose?.l??Math.min(180,(door?h:w)*.8)
    const x0=pose?u:door?x+(left?12:w-12):u,y0=pose?v:door?v:y+h-12
    const sx=pose?(vertical?(pose.side==='left'?-1:1):0):-dx
    const sy=vertical?0:pose?.side==='bottom'?-1:1
    piece([x0,y0,front+1],vertical?[22,length,2]:[length,22,2])
    piece([x0+sx*10,y0+sy*10,front+11],vertical?[2,length,18]:[length,2,18])
    piece([x0+sx*7,y0+sy*7,front+21],vertical?[8,length,2]:[length,8,2],null,'#526676')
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
