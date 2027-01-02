import {supportedBy} from './interni.js'
import {components,detailBay,interiors,selection} from './componenti.js'
import {changed,links,partLinks} from './riferimenti-pezzi.js'
import {design,readProject} from './mobile.js'
import {singleUnit,assemblyDraft,worldId} from './quote-modello.js'
import {frontZones,trimSides} from './spazi.js'
import {setDrawerFields} from './frontali-cassetti.js'
import {bayFrame,spreadWidth,rowLevels} from './struttura.js'
import {setBackMode} from './schiena.js'
import {backCells,smartGroups,setSmart,planSmart} from './schiene-smart.js'
import {projection,trimMeetings} from './posa.js'
import {round} from './misure.js'
import {catalogueDetails} from './dettagli.js'
import {syncProfileOrders} from './finiture.js'
import {settleRear,isRear} from './retro.js'

const check=(ok,message)=>{if(!ok)throw Error(message)}
const compact=(o,key)=>{if(!o[key]?.length)delete o[key]}
const idSet=(prefix,bay,n)=>prefix+(bay+1)+'.'+(n+1)
function dropAt(o,k,index){
  if(!o[k])return
  o[k].splice(index,1)
  while(o[k].length&&(o[k].at(-1)==null||o[k].at(-1)===0&&k!=='loads'))o[k].pop()
  compact(o,k)
}

// La rimozione di una mensola lascia invariata la quota di tutte le altre.
// Il primo passo torna a zero anche dopo più cancellazioni non consecutive.
function omitSideShelf(s,index){
  const keep=Array.from({length:s.count},(_,i)=>s.slots?.[i]??i)
  keep.splice(index,1)
  if(!keep.length)return false
  s.start=round(s.start+keep[0]*s.step)
  s.count=keep.length
  s.slots=keep.map(k=>k-keep[0])
  if(s.slots.every((v,i)=>v===i))delete s.slots
  return true
}

function syncZones(b,zones){
  b.doors=Math.max(0,...zones.map(z=>z.doors||0))
  if(!b.doors){delete b.hinge;delete b.hand}
  const drawers=zones.find(z=>z.count)
  if(drawers)b.drawers=setDrawerFields(b.drawers,drawers)
  else delete b.drawers
  if(zones.length&&b.n)b.zones=zones
  else{
    delete b.zones
    if(b.doors===1&&zones[0].hand){
      if(b.hinge)b.hinge.hand=zones[0].hand
      else b.hand=zones[0].hand
    }
  }
  trimSides(b)
}
function changeFaces(ctx){
  const {q,action,ids,u}=ctx,{bay:i,first,kind,box}=action,b=q.bays[i]
  const all=structuredClone(frontZones(b)),z=all.find(s=>s.first===first)
  const stack=kind==='box'&&z.count>1
  if(stack){
    if(z.covers?.some(([a,c])=>a<=box&&box<=c))
      throw Error('Separa prima il frontale alto in Ripiani e frontali, oppure rimuovi tutta la pila.')
    z.count--
    z.heights.splice(box,1)
    z.heights=z.heights.slice(0,z.count-1)
    if(z.covers)z.covers=z.covers.map(([a,c])=>a>box?[a-1,c-1]:[a,c])
    if(b.sideHeights)b.sideHeights=b.sideHeights.filter(o=>o.space!==first||o.index!==box).map(o=>
      o.space===first&&o.index>box?{...o,index:o.index-1}:o)
  }else all.splice(all.indexOf(z),1)
  const classic=!b.zones
  if(classic&&stack){
    setDrawerFields(b.drawers,z)
    trimSides(b)
  }else if(classic&&kind==='doors'){
    b.doors=0;delete b.hinge;delete b.hand
  }else syncZones(b,all)
  for(const id of action.ids)ids.set(id,null)
  for(const o of u.model.parts){
    if(o.bay!==i||ids.has(o.id))continue
    if(o.drawer&&stack&&o.space===first){
      const drawer=u.model.drawers.find(d=>d.code===o.drawer)
      if(drawer?.index>box)ids.set(o.id,idSet(o.id.slice(0,2),i,(b.zones?first*10:0)+drawer.index-1))
    }
    if(classic&&b.zones&&o.role==='door')ids.set(o.id,idSet('A',i,10*o.space+Number(o.id.split('.')[1])-1))
  }
}

function updateBack(ctx,cell,omit=new Set()){
  const {u,q,ids}=ctx
  if(!u.q.smartBack)return
  const before=u.model.smart.panels
  const groups=smartGroups(u.q),all=backCells(u.q).map(c=>c.key)
  const mapped=groups.map(g=>({...g,cells:[...new Set((g.cells||all).filter(k=>!omit.has(k)).map(cell).filter(Boolean))]})).filter(g=>g.cells.length)
  setSmart(q,mapped)
  const next=q.smartBack?planSmart(q).panels:[]
  for(const old of before){
    const keep=old.cells.filter(c=>!omit.has(c)).map(cell).filter(Boolean)
    const panel=next.find(o=>o.cells.some(k=>keep.includes(k)))
    if(panel?.id!==old.id)ids.set(old.id,panel?.id||null)
  }
}
function removeBack(ctx){
  const {q,action,ids,u,notes}=ctx
  if(!q.smartBack){
    setBackMode(q,'none');ids.set(action.code,null)
    // Senza schiena lo spazio dietro non è più delimitato: i vani sul retro escono
    // nella stessa rimozione, e l'anteprima lo dice prima della conferma.
    const lost=settleRear(u.q,q)
    if(lost){
      notes.push(lost)
      for(const o of u.model.parts)if(isRear(o))ids.set(o.id,null)
    }
    return
  }
  const old=u.model.smart.panels.find(o=>o.id===action.code)
  updateBack(ctx,s=>s,new Set(old.cells))
  delete q.corrections
}
function shiftPart(id,i,k,prefix){
  const [col,num]=id.slice(prefix.length).split('.').map(Number)
  if(col!==i+1||num<=k+1)return id
  return prefix+col+'.'+(num-1)
}
function adjustCells(ctx,at,steps){
  if(!ctx.q.smartBack)return
  const groups=smartGroups(ctx.u.q)
  const group=k=>groups.findIndex(g=>!g.cells||g.cells.includes(k))
  for(let i=0;i<steps;i++){
    const [below,above]=at(i)
    check(group(below)===group(above),'Le schiene dei due spazi sono diverse. Uniformale in Schiena prima di unire gli spazi.')
  }
}

function mapSpace(ctx,i,shift){
  const {q,u,ids}=ctx,b=q.bays[i]
  for(const a of u.model.detailBays||[]){
    if(!a.key.startsWith('V'+(i+1)+'.'))continue
    const j=+a.key.split('.')[1]-1,next=idSet('V',i,shift(j))
    ids.set(a.key,next)
    const lower=u.model.detailBays.find(v=>v.key.startsWith('V'+(i+1)+'.')&&shift(+v.key.split('.')[1]-1)===shift(j))
    for(const s of q.details||[])if(s.target===a.key){
      if(s.id==='rail')s.y=round((s.y||(a.hi-a.lo)/2)+a.lo-lower.lo)
      if(s.id==='sideShelves')s.start=round(s.start+a.lo-lower.lo)
    }
  }
  for(const o of u.model.parts){
    if(o.bay!==i||ids.has(o.id))continue
    if(o.role==='partition')ids.set(o.id,idSet('SV',i,shift(o.space)))
    if(u.q.bays[i].zones&&(o.drawer||o.role==='door')){
      const base=Number(o.id.split('.')[1])-1-o.space*10
      ids.set(o.id,idSet(o.id.split(/\d/)[0],i,base+(b.zones?shift(o.space)*10:0)))
    }
  }
}
function removePartition(ctx,action=ctx.action){
  const {q,u,ids}=ctx,b=q.bays[action.bay]
  const space=u.model.parts.find(v=>v.id===action.code).space
  for(const [index,d] of (q.details||[]).entries()){
    if(supportedBy(d,action.code))ctx.removed.add(index)
  }
  b.partitions=b.partitions.filter(s=>s.space!==space)
  compact(b,'partitions')
  ids.set(action.code,null)
}
function removeShelves(ctx,rows){
  const {q,u,ids,action}=ctx,i=action.bay
  const exclude=rows.map(o=>+o.code.split('.')[1]-1).sort((a,b)=>b-a)
  if(q.rows)return removeRow(ctx,exclude[0])
  const b=q.bays[i],zones=frontZones(b)
  const shift=j=>j-exclude.filter(k=>j>k).length
  const pairs=zones.map(z=>({...z,first:shift(z.first),last:shift(z.last)}))
  check(!pairs.some((z,k)=>pairs.some((v,j)=>j>k&&v.first<=z.last&&v.last>=z.first)),
    'Il ripiano separa due frontali. Rimuovi prima uno dei due da Componenti.')
  const spaces=(b.partitions||[]).map(o=>shift(o.space))
  check(new Set(spaces).size===spaces.length,'Ci sono due separatori sovrapposti. Rimuovine prima uno.')
  const cell=j=>(i+1)+'.'+(j+1)
  adjustCells(ctx,j=>[cell(exclude[j]),cell(exclude[j]+1)],exclude.length)
  b.levels=u.model.openings[i].ys.filter((_,j)=>!exclude.includes(j))
  b.n-=exclude.length
  for(const k of exclude)for(const key of ['shelfT','loads','shelfDepth'])dropAt(b,key,k)
  for(const o of [...b.partitions||[],...b.sideHeights||[]])o.space=shift(o.space)
  if(b.zones)syncZones(b,pairs)
  for(const o of u.model.parts){
    if(o.role!=='shelf'||!o.id.startsWith('R'+(i+1)+'.'))continue
    const n=+o.id.split('.')[1]-1
    ids.set(o.id,exclude.includes(n)?null:idSet('R',i,shift(n)))
  }
  mapSpace(ctx,i,shift)
  updateBack(ctx,key=>key.startsWith((i+1)+'.')?cell(shift(+key.split('.')[1]-1)):key)
}

function omitDetail(ctx,action){
  const {q,removed,ids,notes}=ctx,s=q.details[action.index]
  if(action.slot!=null)ids.set(action.code,null)
  if(action.slot==null||!omitSideShelf(s,action.slot))removed.add(action.index)
  if(s.id==='opener')notes.push('Rimuove meccanismo, riscontro e relative lavorazioni. Torna la presa predefinita dell’anta, se presente.')
  if(s.id==='casters'){q.base=0;q.h=round(q.h-s.total);notes.push('Senza ruote la cassa poggia a terra.')}
}

// Le scelte fanno riferimento ai codici e alle quote di partenza.
// Prima si liberano gli accessori, poi si fondono gli spazi una volta sola.
function removeSelection(ctx,chosen){
  const shelves=chosen.filter(o=>o.kind==='shelf')
  for(const o of chosen.filter(o=>o.index!=null).sort((a,b)=>(b.slot??0)-(a.slot??0)))omitDetail(ctx,o)
  for(const o of chosen)if(o.kind==='partition')removePartition(ctx,o)
  if(shelves.length)removeShelves(ctx,shelves)
}
function clearInside(ctx,i){
  const {q,u,ids}=ctx,b=q.bays[i]
  if(!b.n&&!b.partitions)return
  const zones=frontZones(b)
  check(!b.n||!zones.length||zones.length===1&&zones[0].doors&&zones[0].first===0&&zones[0].last===b.n,
    'Un ripiano sostiene un frontale separato. Rimuovi prima quel frontale o scegli un singolo interno.')
  const cell=j=>(i+1)+'.'+(j+1)
  adjustCells(ctx,j=>[cell(j),cell(j+1)],b.n)
  for(const o of u.model.parts)if(o.role==='partition'&&o.bay===i||o.role==='shelf'&&!q.rows&&o.id.startsWith('R'+(i+1)+'.'))ids.set(o.id,null)
  delete b.partitions
  if(!b.n)return
  b.n=0;b.levels=[]
  for(const k of ['loads','shelfT','shelfDepth'])delete b[k]
  if(b.zones)syncZones(b,zones)
  mapSpace(ctx,i,()=>0)
  updateBack(ctx,key=>key.startsWith((i+1)+'.')?cell(0):key)
}

// Dopo una fusione numeri di vano e numeri di fila possono divergere.
// I riferimenti ai pezzi usano il vano assoluto, le schiene la cella fisica.
function reindexBays(ctx,i){
  const {ids,u,q}=ctx
  for(const id of [...u.model.parts.map(o=>o.id),...(u.model.detailBays||[]).map(o=>o.key)]){
    if(ids.has(id))continue
    const match=/^(R|D|A|V|SV|C[BFSDIR])(\d+)(\.\d+)?$/.exec(id)
    if(!match||+match[2]<=i+1||match[1]==='R'&&q.rows)continue
    if(match[1]==='D'&&match[3])continue
    ids.set(id,match[1]+(+match[2]-1)+(match[3]||''))
  }
  ctx.bayMap=k=>k>i?k-1:k
  q.bays.splice(i+1,1)
}
function removeRow(ctx,k){
  const {u,q,action,ids}=ctx,{rows}=q,bands=rows.bands
  check(bands[k].count===1&&bands[k+1].count===1,'Il ripiano sostiene dei divisori. Unisci i vani delle due file prima di rimuoverlo.')
  const i=bands.slice(0,k).reduce((n,b)=>n+b.count,0)
  check(q.bays.slice(i,i+2).every(b=>!frontZones(b).length&&!b.partitions),
    'Il ripiano delimita cassetti, ante o separatori. Rimuovi questi elementi prima di unire le file.')
  adjustCells(ctx,()=>['1.'+(k+1),'1.'+(k+2)],1)
  rows.levels=rowLevels(q).filter((_,j)=>j!==k)
  for(const key of ['shelfT','shelfDepth','loads'])dropAt(rows,key,k)
  bands.splice(k+1,1)
  ids.set(action.code,null)
  for(const o of u.model.parts)if(o.role==='shelf'&&o.id!==action.code)ids.set(o.id,shiftPart(o.id,0,k,'R'))
  for(const s of q.details||[])if(s.target===idSet('V',i+1,0)){
    const a=u.model.openings[i+1],delta=a.y-u.model.openings[i].y
    if(s.id==='rail')s.y=round((s.y||a.height/2)+delta)
    if(s.id==='sideShelves')s.start=round(s.start+delta)
  }
  reindexBays(ctx,i)
  updateBack(ctx,key=>{
    const [x,y]=key.split('.').map(Number)
    return x+'.'+(y>k+1?y-1:y)
  })
}
function joinBays(ctx){
  const {u,q,ids,action,removed,notes}=ctx,i=action.bay
  const a=q.bays[i],b=q.bays[i+1],frame=bayFrame(q,i)
  const owner=q.rows?q.rows.bands[frame.row]:q
  const col=frame.column??i,n=owner===q?q.bays.length:owner.count
  const widths=spreadWidth(q,n,owner)
  check(!frame.last&&b,'Non ci sono due vani affiancati.')
  const doors=a.doors===1&&b.doors===1&&[a,b].every(v=>!v.zones||v.zones.length===1&&v.zones[0].first===0&&v.zones[0].last===v.n)
  check(!a.drawers&&!b.drawers&&(doors||!a.doors&&!b.doors),
    'Per unire questi vani rimuovi prima i cassetti o le ante distinte. Puoi mantenere due ante singole affiancate.')
  if(doors){
    const same=(h,k)=>JSON.stringify({...h,hand:null})===JSON.stringify({...k,hand:null})
    check(same(a.fronts,b.fronts)&&same(a.hinge,b.hinge),'Le due ante hanno impostazioni diverse. Uniforma posa e cerniere o rimuovi le ante.')
    a.doors=2
    delete a.hand
    if(a.hinge)a.hinge.hand='sx'
    ids.set(idSet('A',i+1,0),idSet('A',i,1))
    notes.push('Le due ante copriranno il vano unico e si apriranno verso l’esterno.')
  }
  const row=frame.row??0,cell=(x,y)=>(x+1)+'.'+(y+1)
  const adjacent=[]
  for(const [j,v] of [a,b].entries()){
    for(let k=0;k<=v.n;k++)adjacent.push(cell(col+j,row+k))
  }
  adjustCells(ctx,j=>[adjacent[j],adjacent[j+1]],adjacent.length-1)
  for(const [index,s] of (q.details||[]).entries()){
    if(s.target.startsWith('V')&&[i,i+1].includes(detailBay(u,s)))removed.add(index)
  }
  for(const o of u.model.parts){
    if(o.role==='shelf'&&!q.rows&&[i+1,i+2].includes(+o.id.slice(1).split('.')[0])||
       o.role==='partition'&&[i,i+1].includes(o.bay))ids.set(o.id,null)
  }
  a.n=0;a.levels=[]
  for(const k of ['shelfT','shelfDepth','loads','partitions','zones'])delete a[k]
  widths.splice(col,2,round(widths[col]+frame.rightT+widths[col+1]))
  owner.widths=widths.slice(0,-1)
  if(q.rows)owner.count--
  for(const k of ['dividerDepth','dividerT'])dropAt(owner,k,col)
  ids.set(action.code,null)
  reindexBays(ctx,i)
  updateBack(ctx,key=>{
    if(adjacent.includes(key))return adjacent[0]
    const [x,y]=key.split('.').map(Number)
    return x>col+2&&(!q.rows||y===row+1)?cell(x-2,y-1):key
  })
}

function reconcile(ctx){
  const {u,q,ids,action,removed,notes,bayMap}=ctx,old=u.q
  const keep=[]
  for(const [index,s] of (q.details||[]).entries()){
    const target=s.target.split('|').map(id=>changed(ids,id))
    if(!target.every(Boolean))removed.add(index)
    if(removed.has(index)){
      if(!ctx.requested.has(index))notes.push(catalogueDetails[s.id].name+' · '+s.target)
    }else{
      s.target=target.join('|')
      keep.push(s)
    }
  }
  if(keep.length)q.details=keep
  else delete q.details
  let next=0
  for(const o of u.model.parts){
    if(!o.detailSource)continue
    const {variant,target,slot}=o.detailSource
    const index=old.details.findIndex(s=>s.id===variant&&s.target===target)
    const drop=removed.has(index)||ids.get(o.id)===null||action.index===index&&action.slot===slot
    ids.set(o.id,drop?null:'AC'+(++next))
  }
  if(bayMap)for(const f of q.fittings||[])if(/^vano\d+$/.test(f.target))f.target='vano'+(bayMap(+f.target.slice(4)-1)+1)
  trimMeetings(q)
  partLinks(q,ids)
  if(old.corrections&&!q.corrections)notes.push('Le correzioni delle lavorazioni saranno ricalcolate.')
  if(u.id)q.d=round(old.d-projection(old)+projection(q))
  if(action.kind==='divider'||action.kind==='clear'){
    const rows=u.model.parts.filter(o=>changed(ids,o.id)===null&&!o.detailSource&&o.id!==action.code)
    if(rows.length)notes.unshift(rows.map(o=>o.id).join(', ')+' · '+rows.map(o=>o.name).join(', '))
  }
}
function nextProject(ctx,source){
  const {u,q,ids}=ctx
  const file=readProject(syncProfileOrders(q))
  if(!u.id)return {unit:singleUnit(file,design(file)),file}
  const next=structuredClone(source.file)
  next.modules[u.index].q=file
  links(next,ids,u.id+'-','U'+(u.joinId??u.index+1)+'-')
  return assemblyDraft(source,u.index,next)
}

// Un solo progetto di prova, usato dalla scena, dalla distinta e da Applica.
// Anche una bozza importata da MCP segue le stesse regole del modello nativo.
export function removalDraft({unit:u,source},key){
  const list=components(u),batch=Array.isArray(key)
  const first=list.find(o=>o.key===(batch?key[0]:key))
  check(first,'Il componente è cambiato. Selezionalo di nuovo.')
  const chosen=batch?interiors(list,first.bay).filter(o=>key.includes(o.key)):[first]
  check(chosen.length===(batch?key.length:1),'Scegli interni distinti nello stesso vano.')
  const action=batch?selection(chosen):first
  const q=structuredClone(u.q),ids=new Map(),notes=[],removed=new Set()
  const ctx={u,q,ids,action,notes,removed,requested:new Set(chosen.map(o=>o.index))}
  if(chosen.some(o=>o.kind==='rail'))notes.push('Vengono eliminate anche le sedi dell’asta.')
  if(batch)removeSelection(ctx,chosen)
  else if(action.index!=null)omitDetail(ctx,action)
  else if(action.kind==='shelf')removeShelves(ctx,chosen)
  else if(action.kind==='partition')removePartition(ctx)
  else if(action.kind==='back')removeBack(ctx)
  else if(action.kind==='divider')joinBays(ctx)
  else if(action.kind==='clear'){
    clearInside(ctx,action.bay)
    for(const row of list)if(row.index!=null&&action.children.includes(row.key))removed.add(row.index)
  }else changeFaces(ctx)
  reconcile(ctx)
  const next=nextProject(ctx,source)
  if(next.unit.model.detailIssue)throw Error(next.unit.model.detailIssue)
  const issue=next.unit.model.hardwareIssues.find(v=>!u.model.hardwareIssues.includes(v))
  if(issue)notes.push('Da verificare · '+issue)
  const affected=new Set(action.world)
  // I pezzi del retro che escono con la schiena si vedono nell'anteprima come il resto.
  for(const o of u.model.parts)if(isRear(o)&&ids.get(o.id)===null)affected.add(worldId(u,o.id))
  for(const a of u.model.openers||[]){
    const b=next.unit.model.openers?.find(v=>v.target===changed(ids,a.target))
    if(!b||changed(ids,a.support)===b.support&&a.kind===b.kind&&a.dx===b.dx&&a.dy===b.dy)continue
    notes.push(b.target+' · apertura riposizionata da '+a.support+' a '+b.support+
      (b.kind===a.kind?'':b.kind==='bore'?' con foro in costa':' con supporto')+'.')
    const row=list.find(o=>o.kind==='opener'&&o.code===a.target)
    for(const id of row?.world||[])affected.add(id)
  }
  for(const row of list){
    if(removed.has(row.index)&&!row.work||row.code&&ids.get(row.code)===null&&!row.group)
      for(const id of row.world)affected.add(id)
  }
  return {...next,ids,action,notes,affected:[...affected]}
}
