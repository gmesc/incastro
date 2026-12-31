import {round,fmt} from './misure.js'
import {bayFrame,setThickness} from './struttura.js'
import {spaceBounds,zoneAt} from './spazi.js'
import {frontPlan,frontThickness} from './posa.js'
import {openerGap} from './aperture.js'
import {discardCorrections} from './cave.js'

// La profondità è riferita al retro effettivo del pezzo. Lo zero eredita
// il fronte utile, incluse le piste e la luce delle ante a filo.
export function boardSlot(p,id){
  const [i,j]=id.slice(1).split('.').map(v=>+v-1)
  if(id.startsWith('R'))return {owner:p.rows||p.bays[i],index:j,bay:i,key:'shelfDepth'}
  const f=bayFrame(p,i)
  if(f.last)throw Error('Divisorio assente.')
  return {owner:p.rows?p.rows.bands[f.row]:p,index:p.rows?f.column:i,bay:i,key:'dividerDepth'}
}
export function localDepth(p,id,depth){
  const {owner,index,key}=boardSlot(p,id)
  setThickness(owner,key,index,depth)
}
export const partitionId=(i,j)=>'SV'+(i+1)+'.'+(j+1)
export const supportedBy=(d,id)=>d.id==='sideShelves'&&d.edge.startsWith('partition')&&'SV'+d.target.slice(1)===id
export const partitionInUse=(p,id)=>p.details?.some(d=>supportedBy(d,id))
export function changePartition(p,i,j,patch){
  const b=p.bays[i]
  if(!b||!Number.isInteger(j)||j<0||j>b.n||p.builtin||p.family)throw Error('Scegli uno spazio tra due piani.')
  const list=b.partitions||[],current=list.find(o=>o.space===j)
  if(!patch&&partitionInUse(p,partitionId(i,j)))
    throw Error('Questo separatore sostiene ripiani laterali. Spostali in Giunti e accessori o usa Componenti per rimuoverli insieme.')
  discardCorrections(p,'board')
  const kept=list.filter(o=>o!==current)
  if(patch)kept.push({space:j,left:0,t:0,depth:0,...current,...patch})
  if(kept.length)b.partitions=kept.sort((a,b)=>a.space-b.space)
  else delete b.partitions
}
export function copyInteriors(b){
  return {
    ...(b.meeting?{meeting:{offset:b.meeting.offset,gap:b.meeting.gap}}:{}),
    ...(b.leafOffset?{leafOffset:b.leafOffset}:{}),
    ...(b.shelfDepth?{shelfDepth:b.shelfDepth.slice()}:{}),
    ...(b.partitions?{partitions:b.partitions.map(({space,left,t,depth})=>({space,left,t,depth}))}:{})
  }
}
export function checkInteriors(p,range){
  let custom=false
  const check=(values,n)=>{
    if(values===undefined)return
    if(!Array.isArray(values)||values.length>n)throw Error('Controlla le profondità dei pezzi interni.')
    for(const d of values)if(d!==0)range(d,40,1800,'Profondità del pannello')
    custom=true
  }
  check(p.dividerDepth,p.rows?0:p.bays.length-1)
  if(p.rows){
    check(p.rows.shelfDepth,p.rows.bands.length-1)
    for(const b of p.rows.bands)check(b.dividerDepth,b.count-1)
  }
  for(const [i,b] of p.bays.entries()){
    if(b.meeting)custom=true
    check(b.shelfDepth,b.n)
    if(b.partitions===undefined)continue
    custom=true
    const list=b.partitions,spaces=new Set()
    if(!Array.isArray(list)||list.length>b.n+1)throw Error('Controlla i separatori verticali.')
    for(const s of list){
      if(!s||!Number.isInteger(s.space)||s.space<0||s.space>b.n||spaces.has(s.space))
        throw Error('Ogni separatore deve avere uno spazio distinto nel vano '+(i+1)+'.')
      spaces.add(s.space)
      if(zoneAt(b,s.space)?.count)throw Error('Rimuovi il separatore '+partitionId(i,s.space)+' prima di inserire i cassetti nello stesso spazio.')
      if(s.t!==0)range(s.t,4,50,'Spessore separatore')
      if(s.depth!==0)range(s.depth,40,1800,'Profondità separatore')
      if(s.left!==0)range(s.left,20,6000,'Luce a sinistra del separatore')
    }
  }
  if(custom&&(p.family||p.builtin))throw Error('Le quote interne richiedono una cassa senza incasso.')
  return custom
}

function depthOf(o,value,limit){
  if(value>limit+.001)throw Error(o.id+' · Profondità massima '+fmt(limit)+' mm. Riduci la quota o ripristina la profondità automatica.')
  o.maxDepth=limit
  if(value)o.size[2]=o.b=value
}

// Dopo aver calcolato le schiene, ogni pezzo ha il proprio piano di
// battuta posteriore. Solo ora è possibile accorciarlo dal lato anteriore.
export function fitInteriors(p,{parts,openings,connections,track,innerD,vertical,link}){
  const byId=new Map(parts.map(o=>[o.id,o]))
  for(const o of parts){
    if(o.role!=='shelf'&&o.role!=='divider')continue
    const {owner,index,key,bay}=boardSlot(p,o.id)
    const value=owner[key]?.[index]
    if(o.role==='divider'&&p.bays[bay].meeting){
      const limit=round(-o.xyz[2]-frontThickness(p)-Math.max(openerGap(p,bay),openerGap(p,bay+1)))
      if(limit<40)throw Error(o.id+' · Profondità insufficiente dietro le ante.')
      depthOf(o,value||limit,limit)
    }else if(value)depthOf(o,value,o.size[2])
  }
  for(const [i,b] of p.bays.entries())for(const s of b.partitions||[]){
    const j=s.space,{x,width,ys}=openings[i],id=partitionId(i,j)
    const {low,high}=spaceBounds(p,ys,j,j,i)
    const floor=parts.find(o=>['shelf','bottom'].includes(o.role)&&round(o.xyz[1]+o.size[1])===low&&o.xyz[0]<x+width/2&&o.xyz[0]+o.size[0]>x+width/2)
    const top=parts.find(o=>['shelf','top'].includes(o.role)&&o.xyz[1]===high&&o.xyz[0]<x+width/2&&o.xyz[0]+o.size[0]>x+width/2)
    if(!floor||!top)throw Error(id+' · Servono due piani di appoggio.')
    const t=s.t||p.t,left=s.left||Math.round((width-t)*5)/10
    if(Math.min(left,round(width-left-t))<20)throw Error(id+' · Lascia almeno 20 mm liberi per lato.')
    const rear=Math.max(-innerD,top.xyz[2],floor.xyz[2])
    const plan=frontPlan(p,b),door=zoneAt(b,j)?.doors
    const front=Math.min(-track,door?-plan.shelfInset:0,...[floor,top].map(o=>round(o.xyz[2]+o.size[2])))
    const limit=round(front-rear)
    if(limit<40)throw Error(id+' · Lascia almeno 40 mm di profondità fra i due piani.')
    // In automatico resta dietro la battuta e segue i ripiani adiacenti.
    const inset=Math.max(track,door?-plan.doorZ:0)+20
    const d=Math.min(limit,Math.max(40,round(-rear-inset)))
    const partition=vertical(id,'Separatore '+(i+1)+'.'+(j+1),'partition',x+left,low,rear,t,high-low,d)
    partition.bay=i;partition.space=j
    depthOf(partition,s.depth,limit)
    byId.set(id,partition)
    if(p.fixed||[floor,top].every(o=>o.role!=='shelf')){
      link(partition,'alto',top,'sotto',x+left+t/2-top.xyz[0])
      link(partition,'basso',floor,'sopra',x+left+t/2-floor.xyz[0])
    }
  }
  // Il riferimento comune dei due pannelli è l'intervallo di contatto,
  // anche quando il divisorio arretra più del ripiano su cui lavora.
  for(const c of connections){
    const edge=byId.get(c.edge),face=byId.get(c.face)
    const front=o=>round(o.xyz[2]+o.size[2])
    c.length=round(Math.min(front(edge),front(face))-Math.max(edge.xyz[2],face.xyz[2]))
    if(c.length<=0)throw Error(c.edge+' e '+c.face+' non sono più a contatto.')
  }
}
