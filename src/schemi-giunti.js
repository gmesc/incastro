import {round} from './misure.js'
import {inventory} from './domino.js'
import {contactRef,structuralPair} from './giunti-locali.js'
import {fastenerPairs} from './serraggio.js'
import {contact} from './giunti-pannelli.js'

// Le quote seguono l'asse del contatto. Il primo e l'ultimo tassello
// della fila originale delimitano il tratto sul quale distribuire lo schema.
function distribute(row,original,length,span){
  const layout=row[0].layout
  if(layout==='replace'){
    const free=original.slice(),ordered=row.map((o,i)=>({o,i})).sort((a,b)=>Number(a.o.at===null)-Number(b.o.at===null))
    for(const {o,i} of ordered){
      if(!free.length)throw Error('I connettori sono più dei tasselli in legno. Riduci i connettori o scegli «Aggiungi accanto ai tasselli».')
      const target=o.at??length*(i+1)/(row.length+1)
      const near=free.reduce((a,b)=>Math.abs(a-target)<=Math.abs(b-target)?a:b)
      free.splice(free.indexOf(near),1)
      o.at??=near
    }
    return free
  }
  const first=span?.[0]??(original.length>1?original[0]:Math.min(50,length/4))
  const last=span?.[1]??(original.length>1?original.at(-1):length-first)
  let k=0,previous=-1
  const marks=[]
  for(const [i,s] of [...layout].entries()){
    const target=round(first+(last-first)*i/(layout.length-1))
    const at=s==='D'?target:(row[k++].at??=target)
    if(at<=previous)throw Error('La quota inverte lo schema. Ripristina le quote automatiche o cambia sequenza.')
    if(s==='D')marks.push(at)
    previous=at
  }
  return marks
}

// Sposta sempre insieme tassello, mortasa in costa e mortasa in faccia.
// Usa i riferimenti già trasformati anche nelle composizioni con passanti.
export function rebuildWood(m,changes){
  const joints=m.joints.slice(),tenons=m.tenons.filter(t=>!changes.has(t.joint))
  const mortises=(m.mortises||Object.values(m.byPart).flat()).filter(t=>!changes.has(t.joint))
  for(const [index,marks] of changes){
    const j={...joints[index],marks},t=m.tenons.find(t=>t.joint===index)
    const pair=[j.edge,j.face].map(id=>m.byPart[id].find(h=>h.joint===index))
    const run=t.run??2,sign=run===2?-1:1
    const base=m.joints[index].marks[0]
    for(const [k,at] of marks.entries()){
      if(k&&round(at-marks[k-1])<j.pitchMin)throw Error('Tasselli in legno troppo vicini. Riduci il numero di elementi.')
      const move=p=>p.map((x,n)=>n===run?round(x+sign*(at-base)):x)
      const fields={id:t.id.replace(/_\d+$/,'_'+(k+1)),index:k,point:move(t.point)}
      tenons.push({...t,...fields,center:move(t.center)})
      for(const h of pair)mortises.push({...h,...fields,width:j.profile.width+(h.face&&k?j.relief:0)})
    }
    j.peakPitch=Math.max(0,...marks.slice(1).map((n,i)=>round(n-marks[i])))
    j.frontGap=marks.length?round(marks[0]-j.profile.width/2):0
    j.rearGap=marks.length?round((j.usable??j.length)-marks.at(-1)-(j.profile.width+(marks.length>1?j.relief:0))/2):0
    j.perTenon=j.force==null||!marks.length?null:j.force/marks.length
    joints[index]=j
  }
  if(joints.some(j=>!j.marks.length)){
    const map=new Map(),keep=joints.filter((j,i)=>{
      if(!j.marks.length)return false
      map.set(i,map.size)
      return true
    })
    joints.splice(0,joints.length,...keep.map(j=>({...j,peer:map.get(j.peer)??-1,paired:map.has(j.peer)})))
    const remap=h=>({...h,joint:map.get(h.joint)})
    for(const group of [tenons,mortises])for(const [i,h] of group.entries())group[i]=remap(h)
  }
  const byPart={},sort=(a,b)=>a.joint-b.joint||a.index-b.index
  for(const h of mortises.sort(sort))(byPart[h.part]??=[]).push(h)
  return {joints,tenons:tenons.sort(sort),mortises,byPart,inventory:inventory(joints).filter(o=>o.n)}
}

export function applyLayouts(file,m,plan,valid,across){
  const {opposites}=fastenerPairs(m,across)
  const overrides=structuredClone(file.fastenerOverrides),changes=new Map()
  const entries=Object.entries(overrides).filter(([,row])=>row[0]?.layout&&row[0].layout!=='near')
  const parts=new Map(m.parts.map(o=>[o.id,o]))
  const rows=new Map(m.joints.map((j,i)=>[contactRef(m,j.edge,j.face),i]))
  // Due serie indipendenti sul passante non possono avere lo stesso
  // centro. Sfalsa le file entro i margini di origine senza muovere
  // le quote esplicite. Gli MSV hanno invece un solo asse comune.
  const spans=new Map()
  for(const [ref,row] of entries){
    const a=m.joints[rows.get(ref)]
    if(!a)continue
    // Anche i montanti leggermente disassati si contendono lo spazio
    // nella stessa faccia, pur non essendo candidati a un MSV.
    const peer=!opposites[ref]&&m.joints.find(o=>o.face===a.face&&o.side!==a.side&&Math.abs(o.at-a.at)<Math.max(a.profile.d,o.profile.d))
    const mate=opposites[ref]||(peer&&contactRef(m,peer.edge,peer.face)),other=overrides[mate]
    if(!mate||spans.has(ref)||!other?.[0]?.layout||[other[0].layout,row[0].layout].some(v=>['replace','near'].includes(v)))continue
    if(!file.inheritedRefs?.[ref]&&!file.inheritedRefs?.[mate])continue
    const b=m.joints[rows.get(mate)]
    if(!a||!b||a.marks.length<2||b.marks.length<2||a.length!==b.length)continue
    const start=Math.min(a.marks[0],b.marks[0]),end=Math.max(a.marks.at(-1),b.marks.at(-1))
    const shift=Math.max(a.profile.width+a.relief,b.profile.width+b.relief)+5
    const first=a.marks[0]<b.marks[0]||a.marks[0]===b.marks[0]&&ref<mate
    spans.set(first?ref:mate,[start,round(end-shift)])
    spans.set(first?mate:ref,[round(start+shift),end])
  }
  const resolve=(ref,row)=>{
    const i=rows.get(ref),j=m.joints[i],t=m.tenons.find(o=>o.joint===i)
    if(!j||!t)throw Error('Su questo giunto non c’è una fila di tasselli in legno da sostituire.')
    const {run,anchor,length}=contact(parts.get(j.edge),parts.get(j.face))
    const offset=round((t.point[run]-anchor[run])*(run===2?-1:1)-j.marks[0])
    const marks=distribute(row,j.marks.map(v=>round(v+offset)),length,spans.get(ref))
    if(marks.some((v,k)=>k&&round(v-marks[k-1])<j.pitchMin))
      throw Error('Tasselli in legno troppo vicini. Riduci il numero di elementi.')
    changes.set(i,marks.map(v=>round(v-offset)))
    return {j,run,anchor}
  }
  let failed=entries[0][0]
  try{
    for(const [ref,row] of entries){
      failed=ref
      const {j,run,anchor}=resolve(ref,row)
      const shared=row.filter(o=>o.key==='msv')
      if(!shared.length)continue
      const other=opposites[ref],otherRow=overrides[other],mate=m.joints[rows.get(other)]
      if(!mate||!Array.isArray(otherRow))throw Error('Manca la fila opposta per lo schema MSV.')
      const b=contact(parts.get(mate.edge),parts.get(mate.face))
      const opposite=otherRow.filter(h=>h.key==='msv')
      if(opposite.length!==shared.length||otherRow[0].layout)throw Error('Modifica lo schema MSV da un solo lato.')
      for(const [k,h] of shared.entries())opposite[k].at=round(h.at+(anchor[run]-b.anchor[run])*(run===2?-1:1))
      resolve(other,opposite.map(h=>({...h,layout:'replace'})))
    }
    const wood=rebuildWood(m,changes)
    const edited=new Set([...changes.keys()].map(i=>contactRef(m,m.joints[i].edge,m.joints[i].face)))
    const changed=h=>edited.has(contactRef(m,wood.joints[h.joint].edge,wood.joints[h.joint].face))
    const occupied=new Map(m.parts.map(p=>[p.id,[...m.holesByPart[p.id]||[],...(wood.byPart[p.id]||[]).filter(h=>!changed(h))]]))
    for(const h of wood.mortises)if(changed(h)){
      const j=wood.joints[h.joint],id=contactRef(m,j.edge,j.face)
      failed=overrides[id]?.[0]?.layout?id:opposites[id]
      const slot={...h,run:h.run??2}
      if(!valid(parts.get(h.part),slot,m,occupied))throw Error('La mortasa su '+h.part+' incontra un bordo o un’altra lavorazione.')
      occupied.get(h.part).push(slot)
    }
    const result=plan({...file,fastenerOverrides:overrides},{...m,...wood})
    const bad=result.missing.find(o=>entries.some(([ref])=>o.ref===ref||result.opposites?.[ref]===o.ref&&o.key==='msv'))
    if(bad){
      failed=overrides[bad.ref]?.[0]?.layout?bad.ref:opposites[bad.ref]
      throw Error(bad.detail||bad.reason)
    }
    Object.assign(m,wood)
    result.fastenerOverrides=file.fastenerOverrides
    return result
  }catch(error){
    // Una modifica del mobile può rendere irrealizzabile uno schema salvato.
    // In tal caso mantieni le mortase originali e segnala le serie sospese.
    const fallback={...file.fastenerOverrides},row=fallback[failed]
    if(!row?.[0]?.layout)throw error
    const general=file.inheritedRefs?.[failed]
    if(general)delete fallback[failed]
    else fallback[failed]='domino'
    const mate=opposites[failed]
    if(mate&&row.some(h=>h.key==='msv')){
      const rest=fallback[mate]?.filter?.(h=>h.key!=='msv')
      if(general)delete fallback[mate]
      else fallback[mate]=rest?.length?rest:'domino'
    }
    const next={...file,fastenerOverrides:fallback}
    const result=entries.length>1?applyLayouts(next,m,plan,valid,across):plan(next,m)
    result.fastenerOverrides=file.fastenerOverrides
    if(general){
      ;(result.patternSkipped??={})[failed]=error.message
      if(mate&&row.some(h=>h.key==='msv'))result.patternSkipped[mate]=error.message
      return result
    }
    result.missing.push({ref:failed,key:row[0].key,n:row.length,reason:'Schema sospeso · '+error.message,detail:error.message,orphan:!rows.has(failed)})
    return result
  }
}

// La regola generale non materializza eccezioni nel progetto. Ricalcola
// i tipi sul mobile corrente e lascia le coppie MSV come un solo kit.
export function inheritLayouts(file,m,base){
  const {layout}=file.jointPattern,local=file.fastenerOverrides||{},inherited={}
  const wood=new Set(m.joints.map(j=>contactRef(m,j.edge,j.face)))
  const parts=new Map(m.parts.map(o=>[o.id,o]))
  const count=layout.split('S').length-1
  const series=(key,main)=>Array.from({length:count},(_,i)=>({key,at:null,...(main&&!i?{layout}:{})}))
  for(const {members:[edge,face,other],key} of base.groups){
    if(!['m6','cam34','kv','msv'].includes(key))continue
    const ref=contactRef(m,edge,face),mate=other&&contactRef(m,other,face)
    if(local[ref]||!wood.has(ref)||inherited[ref]||mate&&(local[mate]||!wood.has(mate)))continue
    if(!structuralPair({a:parts.get(edge),b:parts.get(face)}))continue
    inherited[ref]=series(key,true)
    if(mate)inherited[mate]=series(key,false)
  }
  return inherited
}
