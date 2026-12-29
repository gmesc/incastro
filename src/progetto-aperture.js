import {catalogueDetails,ensure,initialDetail,targets} from './dettagli.js'
import {openers,openerOptions,trialGap} from './aperture.js'
import {round} from './misure.js'
import {dimensionDraft} from './quote-modello.js'
import {projection} from './posa.js'
import {readProject} from './mobile.js'

export const openingDoors=m=>{
  const usable=new Set(targets(m,{id:'opener'}).map(row=>row[0]))
  return m.parts.filter(o=>usable.has(o.id))
}
export const matchingDoors=(m,o)=>openingDoors(m).filter(d=>d.bay===o.bay&&d.space===o.space)
export const savedOpener=(p,id)=>p.details?.find(s=>s.id==='opener'&&s.target===id)
export function firstOpener(p,o,product){
  const keep=savedOpener(p,o.id)
  const s=keep?{...keep}:initialDetail('opener',o.id)
  s.product=product||keep?.product||(o.inset||o.size[1]>1300?'blum956a':'blum956')
  if(!keep||keep.product!==s.product){
    delete s.price
    s.mount='auto';s.place='auto';s.play=trialGap(openers[s.product])
  }
  return s
}

// È un solo intervento anche con due battenti. Le prese locali sostituite
// sono nominate nella prova. Una presa condivisa resta indivisibile.
export function openerDraft(ctx,s,pair=false,remove=false){
  const {unit}=ctx,old=unit.q,q=structuredClone(old),m=unit.model
  const door=openingDoors(m).find(o=>o.id===s.target)
  ensure(door,'Scegli un’anta a battente libera.')
  const doors=pair?matchingDoors(m,door):[door]
  const ids=doors.map(o=>o.id),replaced=[],aligned=[]
  q.details=(q.details||[]).filter(v=>{
    const parts=v.target.split('|')
    if(!parts.some(id=>ids.includes(id)))return true
    if(v.id==='opener')return false
    const type=catalogueDetails[v.id]
    if(remove||type.group!==0)return true
    ensure(parts.every(id=>ids.includes(id)),'La presa comprende due ante. Seleziona la coppia o rimuovi prima la presa condivisa in Componenti.')
    replaced.push(type.name+' · '+parts.join(' + '))
    return false
  })
  // La luce riguarda il piano dei frontali del vano. Quando si modifica
  // da un solo battente, mantieni i modelli già scelti sugli altri.
  if(!remove)for(const v of q.details){
    if(v.id==='opener'&&v.target.startsWith('A'+(door.bay+1)+'.')&&v.play!==s.play){
      v.play=s.play
      aligned.push(v.target)
    }
  }
  if(!remove)for(const o of doors){
    if(!savedOpener(old,o.id)&&(o.recess||o.handle)&&!old.details?.some(v=>catalogueDetails[v.id].group===0&&v.target.split('|').includes(o.id)))
      replaced.push('Presa predefinita · '+o.id)
    q.details.push({...s,target:o.id})
  }
  if(!q.details.length)delete q.details
  if(unit.id)q.d=round(old.d-projection(old)+projection(q))
  const trial=dimensionDraft(ctx,readProject(q))
  const model=trial.unit.model
  if(model.detailIssue){
    const error=new Error(model.detailIssue)
    if(ids.includes(model.openerSpot?.target))error.openerSpot=model.openerSpot
    throw error
  }
  const newError=model.hardwareIssues.find(v=>!m.hardwareIssues.includes(v))
  ensure(!newError,newError)
  const poses=(model.openers||[]).filter(v=>ids.includes(v.target))
  ensure(remove||poses.length===ids.length,'Verifica la posa di '+openerOptions[s.product]+'.')
  return {...trial,poses,replaced,ids,aligned}
}

// Una quota viene proposta solo se tutti i battenti e il modulo intero
// superano gli stessi controlli della conferma, sullo stesso supporto.
export function openerRepair(ctx,s,pair,spot){
  if(!spot)return
  for(const value of spot.alternatives){
    const adjusted={...s,[spot.key]:value,place:spot.place}
    try{
      const draft=openerDraft(ctx,adjusted,pair)
      const pose=draft.poses.find(v=>v.target===spot.target)
      if(pose?.support===spot.support&&pose.kind===spot.kind)
        return {key:spot.key,value,adjusted}
    }catch(error){if(error instanceof TypeError)throw error}
  }
}
