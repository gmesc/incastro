import {fmt,round} from './misure.js'
import {parsePattern,readNum} from './quoteprofilo.js'
import {dimensionDraft,worldId} from './quote-modello.js'
import {turnPoint} from './rotazione.js'
import {projection} from './posa.js'
import {guideCenters,hingeAxes,guideTarget} from './ferramenta.js'

export const boreTitle={
  'h.rim':'Distanza dal bordo alla tazza','h.cup':'Diametro della tazza','h.cupDepth':'Profondità della tazza',
  'h.low':'Centro dal basso','h.high':'Centro dall’alto','h.centers':'Centri delle cerniere dal basso',
  'h.plateDepth':'Profondità del foro della basetta','h.plateShift':'Scarto verticale della basetta',
  'h.plateSetback':'Asse basetta dal retro dell’anta','h.fixOffset':'Scarto delle viti dalla tazza',
  'h.fixDepth':'Profondità delle viti della tazza','h.fixHoles':'Viti della tazza · scarti U/V',
  'h.plateHoles':'Fori della basetta · scarti U/V','r.length':'Lunghezza della guida','r.axis':'Asse della guida dal basso',
  'r.setback':'Guida dal retro del frontale','r.under':'Spazio sotto il fondo',
  'r.caseDepth':'Foro sul mobile · profondità','r.boxDepth':'Foro sulla sponda · profondità',
  'r.caseHoles':'Fori sul mobile · dal fronte / scarto','r.boxHoles':'Fori sulla sponda · dal fronte / scarto',
  'c.clipHoles':'Clip · dal lato / dal fronte','c.clipDepth':'Profondità del foro della clip',
  'c.hookX':'Gancio · dal lato','c.hookY':'Gancio · dal basso','c.hookDepth':'Profondità del gancio',
  'c.axis':'Asse del binario','c.notchW':'Larghezza dello scasso','c.notchOffset':'Rientro dello scasso',
  'c.notchH':'Altezza dello scasso'
}
export function spotLocation(unit,model,spot){
  const u=unit,ids=[spot.part,spot.other,spot.obstacle].filter(Boolean).map(id=>worldId(u,id))
  function position(v){
    if(!u.id)return v
    const a=[round(u.x+v[0]),round(u.y+v[1]),round(v[2]+u.z+u.q.d-projection(u.q)-model.D)]
    return u.side==='rear'?turnPoint(a,[2*u.x+u.q.w,0,2*(u.z-model.D)+u.q.d]):a
  }
  return {ids,point:position(spot.point),near:spot.near&&position(spot.near)}
}
function property(q,spot){
  const [type,key]=spot.field.split('.'),bay=q.bays[spot.bay]
  const profile=type==='h'?bay.hinge:type==='r'?bay.drawers:bay.drawers?.concealed
  if(!profile||!(key in profile)||!Object.hasOwn(boreTitle,spot.field))throw Error('Apri Posa e ferramenta per questa quota.')
  return {profile,key}
}
export function spotValue(u,spot){
  const {profile,key}=property(u.q,spot)
  const value=profile[key]
  if(!Array.isArray(value))return {text:fmt(value),scalar:true}
  let list=value
  if(!list.length){
    if(key==='centers'){
      const door=u.model.parts.find(v=>v.role==='door'&&[spot.part,spot.other].includes(v.id))
      if(door)list=hingeAxes(profile,door.size[1])
    }else{
      const box=u.model.drawers.find(d=>d.bay===spot.bay&&d.space===spot.space)
      if(box){
        const type=key.slice(0,-5),width=box.boxW-2*u.q.bays[spot.bay].drawers.sideT
        list=type==='case'?box.caseCenters:guideCenters(profile,type,type==='clip'?width:box.length)
      }
    }
  }
  return {text:list.map(a=>Array.isArray(a)?fmt(a[0])+(a[1]?'/'+fmt(a[1]):''):fmt(a)).join('  '),auto:!value.length,scalar:false}
}
function correctedSpot(spot,m,q){
  const hole=m.holes.filter(o=>o.group===spot.group&&o.kind===spot.kind&&o.part===spot.part)[spot.slot||0]
  if(hole){
    const {point,u,v,d,depth}=hole
    let margin
    if(spot.reason==='depth')margin=round(spot.t-depth)
    if(spot.reason==='edge')margin=round(Math.min(u,spot.w-u,v,spot.height-v)-d/2)
    return {...spot,point,u,v,d,depth,margin}
  }
  const hinge=m.hinges.find(o=>o.group===spot.group)
  if(hinge)return {...spot,point:spot.kind==='plate'?hinge.mount:hinge.cup,margin:null}
  const slide=m.slides.find(o=>o.group===spot.group||'Cassetto '+o.drawer===spot.group)
  if(slide){
    if(spot.reason==='guide'){
      const box=m.drawers.find(o=>o.code===slide.drawer)
      if(box)return {...spot,...guideTarget(spot,box,q.bays[spot.bay].drawers,slide.x),margin:null}
    }
    return {...spot,point:[slide.x,slide.y,slide.z],margin:null}
  }
  return {...spot,margin:null}
}
export function repairTrial(context,spot,raw){
  const q=structuredClone(context.unit.q),{profile,key}=property(q,spot)
  if(key.endsWith('Holes')){
    const points=parsePattern(raw)
    profile[key]=points
    const count=key.slice(0,-5)+'N'
    if(points.length&&['clipN','caseN','boxN'].includes(count))profile[count]=points.length
  }else if(key==='centers')profile[key]=raw.trim()?raw.trim().split(/[\s;]+/).map(readNum):[]
  else{
    const v=readNum(raw)
    if(!Number.isFinite(v))throw Error('Scrivi la quota in millimetri.')
    profile[key]=v
  }
  const next=dimensionDraft(context,q),m=next.unit.model
  if(m.detailIssue&&!context.unit.model.detailIssue)throw Error(m.detailIssue)
  const issues=m.hardwareSpots||[]
  const same=issues.find(o=>o.reason===spot.reason&&o.group===spot.group&&o.part===spot.part&&o.kind===spot.kind)
  const added=m.hardwareIssues.find(msg=>!context.unit.model.hardwareIssues.includes(msg))
  const valid=!same&&!added
  const mark=same||issues.find(o=>o.text===added)||correctedSpot(spot,m,q)
  return {next,mark,valid,total:m.hardwareIssues.length,warning:same?.msg||added||''}
}
