import {fmt} from './mobile.js'
import {transverse} from './tagli.js'

export const sawNames={tsc:'TSC 55',dewalt:'DWE7492',mixed:'TSC + DWE',compact:'TSC + CSC SYS 50',csc:'CSC SYS 50'}
export const sawText=s=>s.bench==='csc'?'TSC 55 + CSC SYS 50':s.saw==='mixed'?'TSC 55 + DWE7492':s.saw==='tsc'?'Festool TSC 55 KEB':'DeWalt DWE7492'
export const kerfText=s=>s.bench==='csc'?'Solchi TSC '+fmt(s.tsc)+' e CSC '+fmt(s.csc)+' mm':s.saw==='mixed'?'Solchi TSC '+fmt(s.tsc)+' e DWE '+fmt(s.dewalt)+' mm':'Solco '+fmt(s.kerf)+' mm'
export const passText=(s,c)=>sawNames[c.saw||s.saw]+(['csc','dewalt'].includes(c.saw||s.saw)&&transverse(c.axis,c.section)?' T':'')+' · '+fmt(c.kerf??s.kerf)+' mm'
export function sawWork(layout,s){
  const cuts=layout.sheets.flatMap(sheet=>sheet.cuts)
  const raw=s.saw==='mixed'?'tsc':s.saw
  const trimCuts=s.trim?layout.sheets.length*4:0
  const tsc=cuts.filter(c=>(c.saw||raw)==='tsc')
  const bench=cuts.filter(c=>['csc','dewalt'].includes(c.saw||raw))
  let previous=null,changes=0
  function move(machine){
    if(previous&&previous!==machine)changes++
    previous=machine
  }
  for(const sheet of layout.sheets){
    if(s.trim)move(raw)
    for(const c of sheet.cuts)move(c.saw||raw)
  }
  const runs={tsc:tsc.length+(raw==='tsc'?trimCuts:0),dewalt:bench.length+(raw==='dewalt'?trimCuts:0)}
  if(s.bench==='csc'){runs.csc=runs.dewalt;runs.dewalt=0}
  const longest=Math.max(trimCuts&&raw==='tsc'?Math.max(...layout.sheets.map(q=>Math.max(q.w,q.h))):0,...tsc.map(c=>c.length))
  const longitudinal=bench.filter(c=>!transverse(c.axis,c.section))
  const crosses=bench.filter(c=>transverse(c.axis,c.section))
  const maxStop=Math.max(0,...longitudinal.map(c=>c.size))
  const crossTrims=raw==='dewalt'?trimCuts/2:0
  const maxCross=Math.max(crossTrims?Math.max(...layout.sheets.map(q=>q.h)):0,...crosses.map(c=>c.length))
  return {cuts:cuts.length,passes:cuts.length+trimCuts,trimCuts,changes,runs,longest,maxStop,bench:longitudinal,maxCross,crossCount:crosses.length+crossTrims}
}
