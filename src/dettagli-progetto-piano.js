import {catalogueDetails as types,readDetails,ensure,targets,handleDetail} from './dettagli.js'
import {checkOperations} from './sedi-dettagli.js'
import {effectiveHandle} from './posizione-prese.js'
import {accessories} from './accessori-dettagli.js'
import {crossRail,joinPanels} from './giunti-vista.js'
import {isRear} from './retro.js'

export function prepareDetails(p,parts,edges,bays){
  const detailLinks=edges.connections.flatMap(c=>{
    const a=parts.find(o=>o.id===c.edge)
    // I giunti a vista sul retro sono fuori da questo giro.
    if(isRear(a))return []
    return {...c,role:['shelf','divider'].includes(a.role)?a.role:'outer'}
  })
  const info={detailLinks,detailBays:bays,...(p.family?{detailFamily:p.family}:{})}
  const fronts=new Set(),list=readDetails(p.details||[])
  for(const s of list){
    if(types[s.id].group===0||s.id==='opener')for(const id of s.target.split('|')){
      ensure(!fronts.has(id),'Esiste già una presa o un’apertura sul pezzo '+id+'. Sostituiscila in Apertura a pressione.')
      fronts.add(id)
    }
    ensure(targets({...info,parts},s).some(([id])=>id===s.target),s.target+' · '+types[s.id].name+' non disponibile. Controlla la struttura.')
  }
  const taken=new Set()
  for(const s of list.filter(s=>types[s.id].group===1&&s.id!=='rail')){
    ensure(!taken.has(s.target),'Giunto già assegnato al contatto '+s.target+'.')
    taken.add(s.target)
    joinPanels(s,parts,detailLinks.find(l=>l.edge+'|'+l.face===s.target))
  }
  if(taken.size)edges.connections=edges.connections.filter(l=>!taken.has(l.edge+'|'+l.face))
  return info
}
export function finishDetails(p,m,add,origin){
  const list=readDetails(p.details||[])
  for(const s of list.filter(s=>types[s.id].group===0)){
    const o=m.parts.find(o=>o.id===s.target.split('|')[0])
    handleDetail(effectiveHandle(s,o,origin),m)
  }
  for(const s of list.filter(s=>s.id==='rail'))crossRail(s,m)
  accessories(list,p,m,add)
  checkOperations(m,m.parts)
  return m
}
export {checkOperations} from './sedi-dettagli.js'
