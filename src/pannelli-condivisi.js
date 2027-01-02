import {round,fmt} from './misure.js'
import {projection} from './posa.js'
import {contact,measure} from './giunti-pannelli.js'
import {solids,inventory} from './domino.js'
import {routesOf,routeIssues,routeBox} from './cave.js'
import {overlap,jointConflicts,meetsChannel} from './interferenze.js'
import {isBackJoint} from './schiena.js'
import {groundTone,resolveZones,localTone} from './zone-colore.js'
import {paintNote,thicknessAxis} from './finiture.js'

// I moduli descrivono le luci. Le loro quote esterne includono lo spessore
// del pannello in comune. In distinta e in scena quel pannello esiste una volta.
export function readShared(data){
  if(data.version===1&&data.sharedPanels===undefined)return {}
  if(data.version!==2||typeof data.sharedPanels?.fullTop!=='boolean')
    throw Error('Controlla la versione e le impostazioni dei pannelli condivisi.')
  const {fullTop,joined}=data.sharedPanels
  if(joined!==undefined&&(typeof joined!=='boolean'||joined&&fullTop))throw Error('Controlla la modalità di fusione.')
  return {sharedPanels:{fullTop,...(joined?{joined}:{})}}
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
// Il pannello in comune porta la vernice data a mano su ciascuno dei pezzi che sostituisce.
// Le coordinate della vernice sono riferite al pezzo finito. Per ogni
// proprietario portiamo il pannello nel modulo, poi intersechiamo i suoi vani.
// Bozza, modello e distinta usano lo stesso calcolo anche per cieli passanti.
export const unitShift=(u,d)=>[u.x,u.y,round(u.z+u.q.d-projection(u.q)-d)]
export function sharedCoat(panel,sources,d){
  const paint={},zones={}
  for(const {unit,coat} of sources){
    if(!coat)continue
    const shift=unitShift(unit,d)
    const local={...panel,xyz:panel.xyz.map((x,j)=>round(x-shift[j]))}
    const current=resolveZones(coat,local,thicknessAxis(panel),unit.q,unit.model)
    for(const [key,c] of Object.entries(current)){
      if(groundTone(c))paint[key]=groundTone(c)
      if(localTone(c))for(const z of c.zones)(zones[key]??=[]).push({...z,unit:unit.id})
    }
  }
  for(const [key,list] of Object.entries(zones))paint[key]={base:paint[key]||'',zones:list}
  return paint
}
function sharedPaint(panel,sources,d){
  const paint=sharedCoat(panel,sources.map(({unit,o})=>({unit,coat:unit.q.paint?.[o.id]})),d)
  delete panel.paint;delete panel.finishNote
  if(Object.keys(paint).length){
    panel.paint=paint
    panel.finishNote=paintNote(panel,paint)
  }
}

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

// Nella composizione integrata si uniscono solo pannelli sovrapposti.
// Due fondi adiacenti rimangono distinti e terminano sulle facce del montante.
function joinedFrames({units,d}){
  const groups=new Map(),common=[]
  for(const unit of units){
    const {q,model}=unit
    if(unit.side==='rear'||unit.wall)continue
    for(const o of model.parts){
      if(!['side','top','bottom','base'].includes(o.role)||o.support||o.innerRail)continue
      const axis=o.kind==='V'?1:0,xyz=[unit.x,unit.y,unit.z+q.d-projection(q)].map((x,j)=>round(x+o.xyz[j]))
      const key=[o.kind,...xyz.flatMap((v,j)=>axis===j?[]:[v,o.size[j]])].join('/')
      if(!groups.has(key))groups.set(key,[])
      groups.get(key).push({unit,o,xyz,axis})
    }
  }
  const counts={MP:0,RP:0,ZC:0}
  for(const group of groups.values()){
    const {axis}=group[0]
    group.sort((a,b)=>a.xyz[axis]-b.xyz[axis])
    for(let i=0;i<group.length;){
      const first=group[i++],sources=[first]
      let stop=round(first.xyz[axis]+first.o.size[axis])
      while(i<group.length&&group[i].xyz[axis]<stop){
        const s=group[i++]
        sources.push(s)
        stop=Math.max(stop,round(s.xyz[axis]+s.o.size[axis]))
      }
      if(sources.length<2)continue
      const base=first.o.role==='base',prefix=base?'ZC':axis?'MP':'RP'
      const n=++counts[prefix],id=prefix+n
      const name=(base?'Zoccolo comune ':axis?'Montante condiviso ':'Ripiano condiviso ')+n
      const {o,unit}=sources.find(s=>s.o.tint)||first
      const panel={...o,id,name,role:base?'base':axis?'divider':'shelf',mat:o.mat||unit.q.mat,
        xyz:first.xyz.slice(),size:o.size.slice()}
      panel.size[axis]=round(stop-panel.xyz[axis])
      if(o.kind!=='T')panel.a=panel.size[axis]
      delete panel.groove
      delete panel.routes
      for(const s of sources){
        const {unit:u,o:p,xyz}=s,m=u.model
        if((p.mat||u.q.mat)!==panel.mat||p.t!==panel.t||p.notches?.length||p.layers||p.offer||
           p.tint&&p.tint!==panel.tint||p.grain!==panel.grain)
          throw Error(u.id+' · '+p.id+' · Uniforma materiali, finiture e lavorazioni della costa comune.')
        if(p.id==='F1')m.sharedLeft=p
        m.parts=m.parts.filter(piece=>piece!==p)
        ;(u.shared??={})[p.id]=id
        for(const route of routesOf(p,m.groove)){
          const from=round(xyz[axis]-panel.xyz[axis])
          const start=round(route.start+from),end=round(start+route.length)
          const source=u.id+'-'+route.source
          const routes=panel.routes??=[]
          const prev=routes.find(r=>['face','offset','width','depth','type','bit'].every(k=>r[k]===route[k])&&
            r.start<=end&&r.start+r.length>=start)
          if(prev){
            const lo=Math.min(prev.start,start)
            prev.length=round(Math.max(prev.start+prev.length,end)-lo)
            prev.start=lo
            prev.source+=' / '+source
          }else routes.push({...route,source,key:u.id+'-'+route.key,start,length:round(end-start)})
        }
      }
      attachOperations(panel,sources)
      panel.xyz[2]=round(panel.xyz[2]-d)
      sharedPaint(panel,sources,d)
      common.push(panel)
    }
  }
  const issues=routeIssues(common)
  if(issues.length)throw Error(issues[0])
  return common
}

function inHousing(back,panel){
  if(back.role!=='back')return false
  return routesOf(panel).some(route=>{
    const {lo,hi}=routeBox(panel,route)
    return back.xyz.every((v,k)=>Math.max(v,panel.xyz[k])>=lo[k]-.01&&Math.min(end(back,k),end(panel,k))<=hi[k]+.01)
  })
}

export function shareFrames(frame,options){
  if(options.joined)return joinedFrames(frame)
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
      const shared={...panel,id,name,role:axis?'divider':'shelf',a:panel.size[axis]}
      sharedPaint(shared,sources,d)
      common.push(shared)
    }
  }
  return common
}

export function checkShared(parts){
  const ordered=[...parts].sort((a,b)=>a.xyz[0]-b.xyz[0])
  for(const [i,a] of ordered.entries()){
    for(let k=i+1;k<ordered.length&&ordered[k].xyz[0]<end(a,0);k++){
      const b=ordered[k]
      if(intersects(a,b)&&!inHousing(a,b)&&!inHousing(b,a))throw Error(a.id+' e '+b.id+' si sovrappongono a quota '+fmt(Math.max(a.xyz[1],b.xyz[1]))+' mm. Controlla i pannelli condivisi.')
    }
  }
}

// Le due traverse lavorano sulle facce opposte dello stesso montante.
// Si alternano i centri, anche quando una sola delle basi cambia altezza.
function staggerRails(rows){
  const rails=[...rows.values()].map(x=>x.row).filter(j=>j.family==='plinth'&&j.run===1)
  for(const a of rails.filter(j=>j.sign>0)){
    const b=rails.find(r=>r.face===a.face&&r.sign===-1&&r.at===a.at&&r.faceOffset===a.faceOffset)
    if(!b||a.profile.key!==b.profile.key)continue
    const [first,second]=a.length<=b.length?[a,b]:[b,a]
    const n=first.marks.length,m=second.marks.length
    if(n>m||m>n+1)continue
    const width=a.profile.width+(m>1?Math.max(a.relief,b.relief):0)
    const guard=width/2+2*a.profile.d,gap=Math.max(width+3,a.pitchMin/2,b.pitchMin/2)
    const firstOffset=m>n?1:0
    const start=Math.min(first.length-guard-(2*n-2+firstOffset)*gap,second.length-guard-(2*m-1-firstOffset)*gap)
    if(start<guard)continue
    const origin=(start+guard)/2
    for(const [offset,j] of (firstOffset?[second,first]:[first,second]).entries()){
      j.marks=j.marks.map((_,i)=>round(origin+(2*i+offset)*gap))
      j.staggered=true
    }
  }
}

// Si ricalcola il contatto dopo la fusione. Il fianco di una nicchia
// può essere diventato il supporto di un ripiano, invertendo costa e faccia.
export function sharedJoints(units,model,joined=false){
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
  if(joined)staggerRails(rows)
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
        return !meetsChannel(parts.get(h.part),{...h,point})&&!occupied.get(h.part).some(prior=>overlap(slot,prior))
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
