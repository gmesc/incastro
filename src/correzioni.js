import {correctedProfile,sizesFor,stopsFor} from './domino.js'
import {readProject,design} from './mobile.js'
import {round,fmt} from './misure.js'
import {plinthDefaults} from './rinforzi.js'
import {routeBox} from './cave.js'

const pair=c=>c.edge+'-'+c.face
const direction=['da sinistra','dal basso','dal fronte']
const descriptions={
  shift:'Decentra le mortase in costa',
  thinner:'Usa un DOMINO più sottile e affonda di più in costa',
  balance:'Aumenta l’affondo in costa',
  small:'Usa un DOMINO più sottile',
  depth:'Riduci la profondità della fresatura',
  rear:'Aumenta il rientro della traversa posteriore'
}
function placements(p,c,mode){
  const cfg=p.domino,old=c.profile,step=.5
  const choices=[]
  if(c.cross==null||old.through)return choices
  for(const size of sizesFor(cfg).slice().reverse()){
    if(mode==='shift'||mode==='balance'){
      if(size.key!==old.key)continue
    }else if(size.d>=old.d)continue
    const stops=stopsFor(cfg,size.d)
    for(const edge of stops.slice().reverse()){
      const face=size.length-edge
      if(!stops.includes(face)||edge<face)continue
      if(mode==='shift'&&edge!==old.edgeDepth)continue
      if(mode==='balance'&&edge<=old.edgeDepth)continue
      if(mode==='thinner'&&edge<=old.edgeDepth)continue
      if(mode==='small'&&edge>old.edgeDepth)continue
      const axes=[old.fromLow]
      if(mode==='shift'||mode==='small')for(let i=step;i<c.edgeT;i+=step)axes.push(round(old.fromLow+i),round(old.fromLow-i))
      for(const at of axes){
        if(mode==='shift'&&at===old.fromLow)continue
        const a={size:size.key,at,edge,face}
        if(mode==='shift'&&Math.min(at,c.edgeT-at)<1.5*size.d)continue
        if(!correctedProfile(p,c.edgeT,c.faceT,a))continue
        // Scarto sullo stesso asse usato dalla geometria delle mortase.
        // Il controllo completo viene ripetuto con tutte le nuove file.
        const z=c.point[2]-(c.cross===2?at-old.fromLow:0)
        const r=c.route,lo=c.partFrom[2]+r.offset
        if(c.cross===2&&z+size.d/2>=lo-.001&&z-size.d/2<=lo+r.width+.001){
          const other=c.pocket.face&&(r.face==='sopra'&&c.pocket.sign===1||r.face==='sotto'&&c.pocket.sign===-1||
            r.face==='dx'&&c.pocket.sign===1||r.face==='sx'&&c.pocket.sign===-1)
          if(!other||face+r.depth>=c.partT)continue
        }
        choices.push(a)
      }
    }
  }
  return choices
}
function localSettings(p,m,mode){
  const q=structuredClone(p),details=[]
  const edits=q.corrections??={}
  const done=new Set()
  for(const c of m.clashes){
    if(mode==='depth'){
      const o=m.parts.find(o=>o.id===c.id),r=c.route,{axis}=routeBox(o,r)
      const h=c.pocket
      if(axis!==h.axis)continue
      const d=Math.floor((c.partT-h.depth-1)*10+.000001)/10
      if(d<1||d>=r.depth)continue
      const values=edits.depths??={}
      values[r.key]=Math.min(values[r.key]??Infinity,d)
      if(!done.has(r.key))details.push(c.id+' · '+r.face+' · '+r.source+' da '+fmt(r.depth)+' a '+fmt(d)+' mm')
      done.add(r.key)
    }else{
      const key=pair(c)
      if(done.has(key))continue
      done.add(key)
      let options=placements(p,c,mode)
      for(const other of m.clashes.filter(u=>u!==c&&pair(u)===key)){
        const keys=new Set(placements(p,other,mode).map(v=>JSON.stringify(v)))
        options=options.filter(v=>keys.has(JSON.stringify(v)))
      }
      if(!options.length)return
      const a=options[0]
      ;(edits.joints??={})[key]=a
      const old=c.profile,change=[]
      if(a.size!==old.key)change.push(old.label+' → '+a.size.replace('x',' × ')+' mm')
      if(a.at!==old.fromLow)change.push('asse da '+fmt(old.fromLow)+' a '+fmt(a.at)+' mm '+direction[c.cross])
      if(a.edge!==old.edgeDepth||a.face!==old.faceDepth)change.push('costa / faccia da '+old.edgeDepth+' / '+old.faceDepth+' a '+a.edge+' / '+a.face+' mm')
      details.push(c.edge+' ↔ '+c.face+' · '+change.join(' · '))
    }
  }
  if(details.length)return {q,details}
}
function moveRear(p,m){
  const q=structuredClone(p),z=q.plinth??=plinthDefaults(),field=z.mode==='flush'?'flushRear':'rear'
  const old=z[field]||0
  z[field]=m.rearSuggestion
  return {q,details:['Z2 · rientro dal retro da '+fmt(old)+' a '+fmt(m.rearSuggestion)+' mm']}
}

export function routeCorrections(p,m){
  if(!m.clashes?.length)return []
  const options=[]
  function verify(result,key,label=descriptions[key]){
    if(!result)return
    try{
      const q=readProject(result.q),trial=design(q)
      if(trial.issues.length||!trial.tenons.length||trial.hardwareIssues.some(s=>!m.hardwareIssues.includes(s)))return
      if(trial.alerts.some(s=>/insufficiente|non entrano|non disponibile/.test(s)&&!m.alerts.includes(s)))return
      const details=[...result.details]
      for(const part of trial.parts.filter(o=>o.role==='back'||o.slide||o.role==='base')){
        const old=m.parts.find(o=>o.id===part.id)
        if(old&&old.size.some((v,i)=>part.size[i]!==v))details.push(part.id+' · nuovo taglio '+[part.a,part.b,part.t].map(fmt).join(' × ')+' mm')
      }
      if(m.clashes.some(c=>c.route.type==='track'&&q.corrections?.depths?.[c.route.key]!==p.corrections?.depths?.[c.route.key]))
        details.push('Verifica la presa o l’altezza del binario sulla dima.')
      options.push({key,label,q,inventory:trial.inventory,details})
      return true
    }catch(error){if(error instanceof TypeError)throw error}
  }
  const modes=['shift','thinner','balance','small','depth']
  const rear=m.rearSuggestion?moveRear(p,m):null
  const moved=verify(rear,'rear')
  for(const key of modes)verify(localSettings(p,m,key),key)

  // Dopo aver spostato Z2 si rifà il calcolo. Una seconda collisione,
  // ad esempio fra Z1 e una guida, può richiedere una scelta diversa.
  if(rear&&!moved&&m.clashes.some(c=>c.edge!=='Z2')){
    let remaining
    try{remaining=design(readProject(rear.q))}catch(error){if(error instanceof TypeError)throw error}
    if(remaining?.clashes?.length&&!remaining.clashes.some(c=>c.edge==='Z2')){
      for(const key of ['shift','depth','thinner','balance','small']){
        const other=localSettings(rear.q,remaining,key)
        if(!other)continue
        const label='Aumenta il rientro di Z2 e '+descriptions[key].toLowerCase().replace('domino','DOMINO')
        if(verify({q:other.q,details:[...rear.details,...other.details]},'combined',label))break
      }
    }
  }
  return options
}
