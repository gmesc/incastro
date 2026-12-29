import {faceGap} from './interferenze.js'
import {round,fmt} from './misure.js'

// Un riscontro non è un foro eseguibile. Conserva solo i dati che servono
// alla selezione e al disegno. Non modifica holes, notches o le esportazioni.
export const hingePosition=(h,k)=>h.centers.length||k&&k!==h.count-1?'h.centers':k?'h.high':'h.low'
const pilotKey=(kind,suffix)=>['case','box'].includes(kind)?'r.'+kind+suffix:
  ['hook','clip'].includes(kind)?'c.'+kind+suffix:['cup','fix','plate'].includes(kind)?'h.'+kind+suffix:''
export function centreField(p,h,vertical=false){
  const {kind,bay,group}=h,hinge=p.bays[bay]?.hinge,r=p.bays[bay]?.drawers
  if(kind==='hook')return vertical?'c.hookY':'c.hookX'
  if(kind==='clip')return 'c.clipHoles'
  if(kind==='case'||kind==='box')return vertical&&!r?.concealed&&!r?.[kind+'Holes'].length?'r.axis':'r.'+kind+'Holes'
  if(!hinge)return ''
  if(hinge[kind+'Holes']?.length)return 'h.'+kind+'Holes'
  if(vertical)return kind==='plate'?'h.plateShift':hingePosition(hinge,Number(group.split('-').at(-1))-1)
  return kind==='plate'?'h.plateSetback':kind==='fix'?'h.fixOffset':'h.rim'
}
export function drillProblem(p,piece,h,{w,height},reason,obstacle){
  const {point,part,other,kind,axis,u,v,from,side,label,bay,group,d,depth}=h
  const spot={point,part,other,bay,kind,reason,axis,u,v,w,height,d,depth,t:piece.t,from,group,label,side}
  if(reason==='depth'){
    spot.field=pilotKey(kind,'Depth')
    spot.margin=round(piece.t-depth)
    spot.measure='Legno residuo'
  }else if(reason==='edge'){
    const edges=[u,v,w-u,height-v],min=Math.min(...edges),k=edges.indexOf(min)
    const direction=axis===1?'fronte del fondo':'basso'
    spot.measure=['Bordo · '+from,'Bordo · '+direction,'Bordo opposto','Bordo · '+(axis===1?'retro del fondo':'alto')][k]
    spot.margin=round(min-d/2)
    spot.edge=k
    spot.field=centreField(p,h,k%2===1)
  }else{
    spot.field=centreField(p,h)
    if(obstacle){
      const margin=faceGap(h,obstacle)
      spot.near=obstacle.point
      if(margin!=null){
        spot.measure='Tra i due profili'
        spot.margin=round(margin)
      }
    }
  }
  return spot
}
export const spotAmount=s=>s.margin==null?'':s.margin<0?'Interferenza '+fmt(-s.margin)+' mm':
  s.margin===0?'A contatto · 0 mm':'Margine '+fmt(s.margin)+' mm'
export function issueCollector(pieces){
  const faults=new Set(),spots=[]
  const issue=(id,msg,info)=>{
    const text=id+' · '+msg
    faults.add(text)
    if(!info?.field||!info.point||!pieces.has(info.part))return
    const a=pieces.get(info.part),b=pieces.get(info.other),space=info.space??a.space??b?.space??0
    if(spots.some(o=>o.text===text&&o.part===info.part&&o.group===info.group))return
    spots.push({...info,text,msg,space,point:info.point.map(round)})
  }
  return {faults,spots,issue}
}
