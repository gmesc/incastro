import {round,fmt} from './misure.js'
import {projection} from './posa.js'
import {contact,measure} from './giunti-pannelli.js'
import {solids,inventory} from './domino.js'
import {overlap,jointConflicts} from './interferenze.js'
import {isBackJoint} from './schiena.js'

// I moduli descrivono le luci. Le loro quote esterne includono lo spessore
// del pannello in comune. In distinta e in scena quel pannello esiste una volta.
export function readShared(data){
  if(data.version===1&&data.sharedPanels===undefined)return {}
  if(data.version!==2||typeof data.sharedPanels?.fullTop!=='boolean')
    throw Error('Controlla la versione e le impostazioni dei pannelli condivisi.')
  return {sharedPanels:{fullTop:data.sharedPanels.fullTop}}
}

// Confronto tra gli ingombri lordi. Lo spessore di contatto è ammesso
// solo per i moduli che condividono la stessa sezione del pannello.
export function sharedContact(a,b,dx,dy){
  if(dy===0&&dx>0){
    const below=a.y<b.y?a:b
    throw Error('Doppio ripiano tra '+a.id+' e '+b.id+'. Imposta la quota del modulo superiore a '+fmt(round(below.top-below.q.t))+' mm.')
  }
  if(dx<=0||dy<=0)return
  if(a.q.t!==b.q.t||a.z!==b.z||a.q.d!==b.q.d||dx!==a.q.t&&dy!==a.q.t)
    throw Error('Sovrapposizione tra '+a.id+' e '+b.id+'. Controlla quota, spessore e profondità dei pannelli condivisi.')
}

const end=(o,j)=>round(o.xyz[j]+o.size[j])
const intersects=(a,b)=>a.xyz.every((v,j)=>v<end(b,j)&&b.xyz[j]<end(a,j))
const finish=o=>JSON.stringify([o.mat,o.material,o.grain,o.tint,o.layers,o.offer])

function frameParts(unit){
  const {q,model,id}=unit
  if(unit.wall||unit.side==='rear'||q.family||q.builtin||q.base||q.sliding||q.topFit!=='cover'||q.bottomFit!=='cover')
    throw Error(id+' · I pannelli condivisi richiedono casse frontali senza zoccolo, con fondo e cielo continui.')
  if(q.mitres?.length||q.back&&(q.backMode!=='dominoInner'||q.smartBack?.groups?.some(g=>g.kind==='groove')))
    throw Error(id+' · Per i pannelli condivisi scegli coste diritte e schiene interne, a DOMINO o a posa manuale.')
  if(q.order&&Object.values(q.order).some(Boolean))
    throw Error(id+' · Imposta i kit per tutta la composizione, dopo l’unione dei pannelli.')
  return model.parts.filter(o=>['side','top','bottom'].includes(o.role)).map(o=>{
    const xyz=[unit.x,unit.y,unit.z+q.d-projection(q)].map((x,j)=>round(x+o.xyz[j]))
    return {...o,mat:o.mat||q.mat,xyz,size:o.size.slice(),sources:[{unit,o,xyz:xyz.slice()}]}
  })
}

// Unione di intervalli su uno stesso piano. Una luce vera tra due pannelli
// (ad esempio il vano alto per una scultura) interrompe la corsa.
function runs(parts,axis){
  const other=1-axis
  const sorted=parts.filter(o=>o.kind===(axis?'V':'H')).sort((a,b)=>
    a.xyz[other]-b.xyz[other]||a.xyz[2]-b.xyz[2]||a.xyz[axis]-b.xyz[axis])
  const rows=[]
  for(const p of sorted){
    const prev=rows.at(-1)
    if(!prev||prev.xyz[other]!==p.xyz[other]||prev.xyz[2]!==p.xyz[2]||
       p.xyz[axis]>end(prev,axis)||axis&&p.xyz[axis]===end(prev,axis)){
      rows.push(p)
      continue
    }
    if(p.size[2]!==prev.size[2]||p.t!==prev.t||finish(p)!==finish(prev))
      throw Error('Uniforma spessore, profondità e finitura dei pannelli da condividere.')
    prev.size[axis]=round(Math.max(end(prev,axis),end(p,axis))-prev.xyz[axis])
    prev.sources.push(...p.sources)
  }
  return rows
}

// Cilindri, sagome e accessori hanno coordinate locali al pannello.
// Il pezzo condiviso ha una nuova origine. Ogni sorgente conserva il
// proprio intervallo di identificativi per la selezione dal modello.
function attachOperations(panel,sources){
  delete panel.operations
  let offset=0
  for(const {unit,o,xyz} of sources){
    if(!o.operations?.length)continue
    unit.sharedDetails??={}
    unit.sharedDetails[o.id]={part:o,offset}
    const delta=xyz.map((v,k)=>round(v-panel.xyz[k]))
    const move=(v,k)=>delta[k]?v+delta[k]:v
    for(const op of o.operations){
      const solids=op.solids.map(s=>{
        if(s.kind==='item')offset++
        const [u,v]=[[2,1],[0,2],[0,1]][s.axis]
        return {...s,lo:move(s.lo,s.axis),hi:move(s.hi,s.axis),loop:s.loop.map(([a,b])=>[move(a,u),move(b,v)])}
      })
      const note=unit.id+' · '+o.id+' · quote locali · '+op.note
      ;(panel.operations??=[]).push({...op,note,solids,...(op.opening?{sourceModule:unit.id+'-'}:{})})
    }
  }
}

export function shareFrames(frame,options){
  const {units,d,w,h}=frame
  const parts=units.flatMap(frameParts)
  const shelves=runs(parts,0),sides=runs(parts,1)
  if(options.fullTop){
    const caps=shelves.filter(p=>end(p,1)===h)
    if(caps.length!==1)throw Error('Per il cielo a tutta larghezza serve una sola fila continua in sommità.')
    caps[0].xyz[0]=0
    caps[0].size[0]=w
    caps[0].resized=true
  }
  // Se una colonna prosegue oltre il ripiano laterale, il ripiano si
  // arresta sulla sua faccia interna. Non attraversa il montante.
  for(const p of shelves)for(const v of sides){
    if(!intersects(p,v))continue
    if(v.sources.length<2||v.xyz[1]>=p.xyz[1]||end(v,1)<=end(p,1)||
       v.xyz[2]!==p.xyz[2]||v.size[2]!==p.size[2])throw Error('Sovrapposizione fra montante e ripiano. Controlla la quota.')
    if(p.xyz[0]===v.xyz[0])p.xyz[0]=end(v,0)
    else if(end(p,0)!==end(v,0))throw Error('Un montante attraversa il ripiano. Dividi la fila.')
    p.size[0]=round(p.size[0]-v.t)
    p.resized=true
  }
  const common=[]
  for(const [axis,list] of [shelves,sides].entries()){
    let n=0
    for(const entry of list){
      const {sources,resized,...panel}=entry
      if(sources.length===1&&!resized)continue
      const id=(axis?'MP':'RP')+(++n)
      const name=(axis?'Montante condiviso ':'Ripiano passante ')+n
      for(const {unit,o} of sources){
        const m=unit.model
        if(o.groove||o.routes?.length||o.notches?.length||m.holesByPart[o.id]?.length)
          throw Error(unit.id+' · '+o.id+' ha lavorazioni locali. Controllale prima di condividere il pezzo.')
        if(o.id==='F1')m.sharedLeft=o
        m.parts=m.parts.filter(piece=>piece!==o)
        unit.shared??={}
        unit.shared[o.id]=id
      }
      attachOperations(panel,sources)
      panel.xyz[2]=round(panel.xyz[2]-d)
      common.push({...panel,id,name,role:axis?'divider':'shelf',a:panel.size[axis]})
    }
  }
  return common
}

export function checkShared(parts){
  const ordered=[...parts].sort((a,b)=>a.xyz[0]-b.xyz[0])
  for(const [i,a] of ordered.entries()){
    for(let k=i+1;k<ordered.length&&ordered[k].xyz[0]<end(a,0);k++){
      const b=ordered[k]
      if(intersects(a,b))throw Error(a.id+' e '+b.id+' si sovrappongono a quota '+fmt(Math.max(a.xyz[1],b.xyz[1]))+' mm. Controlla i pannelli condivisi.')
    }
  }
}

// Si ricalcola il contatto dopo la fusione. Il fianco di una nicchia
// può essere diventato il supporto di un ripiano, invertendo costa e faccia.
export function sharedJoints(units,model){
  const parts=new Map(model.parts.map(o=>[o.id,o]))
  const pairs=new Map(),rows=new Map()
  for(const u of units){
    u.sharedTenons=0
    const code=id=>u.shared?.[id]||u.id+'-'+id
    for(const [edge,face] of u.model.interfaces){
      let a=parts.get(code(edge)),b=parts.get(code(face))
      let c=contact(a,b)
      if(!c){
        ;[a,b]=[b,a]
        c=contact(a,b)
      }
      if(!c)throw Error(u.id+' · Manca il contatto fra '+a.id+' e '+b.id+'.')
      const key=a.id+'|'+b.id
      pairs.set(key,[a.id,b.id])
      const j=u.model.joints.find(t=>t.edge===edge&&t.face===face)
      if(!j||rows.has(key))continue
      const {anchor,cross,run}=c
      const lo=measure(b,cross,anchor)
      anchor[cross]=round(anchor[cross]+(cross===2?-1:1)*j.profile.fromLow)
      const edgeOffset=measure(a,run,anchor),faceOffset=measure(b,run,anchor)
      const row={...j,...c,sourceUnit:u.id,edge:a.id,face:b.id,lo,hi:round(lo+a.t),at:round(lo+j.profile.fromLow),
        edgeOffset,faceOffset,setback:round(faceOffset-edgeOffset),peer:-1,offset:false,paired:false,shift:0}
      rows.set(key,{row,u})
    }
  }
  model.interfaces=[...pairs.values()]
  const occupied=new Map(model.parts.map(o=>[o.id,[...model.holesByPart[o.id]||[]]]))
  const joints=[]
  // Prima la scocca, poi le schiene. Una coppia di mortase si muove
  // sempre intera. Le file opposte sul passante non condividono un foro.
  for(const {row:j,u} of [...rows.values()].sort((a,b)=>Number(isBackJoint(a.row))-Number(isBackJoint(b.row)))){
    const {mortises}=solids(parts,[j]),marks=[]
    const margin=Math.min(j.marks[0],j.length-j.marks.at(-1))
    for(const [i,target] of j.marks.entries()){
      const pair=mortises.slice(i*2,i*2+2)
      const min=i?round(marks[i-1]+j.pitchMin):margin
      const max=round(j.length-margin-j.pitchMin*(j.marks.length-1-i))
      const fits=at=>pair.every(h=>{
        const point=h.point.slice()
        point[j.run]=round(point[j.run]+(j.run===2?-1:1)*(at-target))
        const slot={...h,point,width:h.width+4,d:h.d+4}
        return !occupied.get(h.part).some(prior=>overlap(slot,prior))
      })
      const start=Math.min(Math.max(min,target),max)
      let best
      for(let d=0;d<=max-min+.001&&best===undefined;d++){
        for(const at of [round(start+d),round(start-d)])if(at>=min-.001&&at<=max+.001&&fits(at)){best=at;break}
      }
      if(best===undefined)throw Error(j.edge+' ↔ '+j.face+' · Spazio insufficiente per sfalsare le mortase. Rivedi il numero dei tasselli o il margine.')
      marks.push(best)
      if(best!==target)j.staggered=true
    }
    j.marks=marks
    j.border=marks[0]
    j.frontGap=round(j.border-j.profile.width/2)
    j.rearGap=round(j.length-marks.at(-1)-(j.profile.width+j.relief)/2)
    j.peakPitch=Math.max(0,...marks.slice(1).map((v,i)=>round(v-marks[i])))
    for(const h of solids(parts,[j]).mortises)occupied.get(h.part).push(h)
    u.sharedTenons+=marks.length
    joints.push(j)
  }
  const plan=solids(parts,joints)
  const errors=jointConflicts(parts,plan.byPart)
  if(errors.length)throw Error(errors[0])
  Object.assign(model,plan,{joints,inventory:inventory(joints),sharedFrames:true})
}
