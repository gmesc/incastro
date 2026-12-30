import {readKitchen,assemble,isWall} from './cucina.js'
import {modulePositions} from './composizione.js'
import {readProject,design,round,fmt} from './mobile.js'
import {projection,frontDefaults} from './posa.js'

const overlap=(a,b)=>Math.min(a.end,b.end)>Math.max(a.x,b.x)
const bearing=(a,b)=>a!==b&&!a.wall&&a.top===b.y&&overlap(a,b)&&a.z===b.z&&a.q.d===b.q.d
export const supportedWall=(units,b)=>b.wall&&units.some(a=>bearing(a,b)&&a.x<=b.x&&a.end>=b.end)

function embed(entry,y){
  entry.type='custom'
  entry.rise=y
  delete entry.q.hanging
}
// Ricostruisce le distanze nella nuova fila mantenendo le posizioni assolute.
function place(file,positions){
  const cursor=new Map()
  for(const u of modulePositions(file,isWall)){
    const entry=file.modules[u.index],x=positions[u.index]
    const prev=cursor.get(u.line),gap=round(x-(prev??0))
    if(prev!=null&&file.sharedPanels&&gap===-u.q.t)entry.space=0
    else if(gap<0||prev!=null&&file.sharedPanels&&gap===0)throw Error('Moduli fuori sequenza. Ordina la fila da sinistra a destra.')
    else entry.space=gap
    cursor.set(u.line,round(x+u.q.w))
  }
  return readKitchen(file)
}
export function integrateUnit(source,index){
  const file=readKitchen(structuredClone(source)),units=modulePositions(file,isWall),u=units[index]
  if(!u||!supportedWall(units,u))throw Error('Prima di togliere la sospensione serve un appoggio sotto tutto il modulo.')
  embed(file.modules[index],u.y)
  return place(file,units.map(a=>a.x))
}

// Solo per una sovrapposizione già segnalata tra una mortasa e una cava
// smart. La proposta è esplicitata in anteprima e ricalcolata prima dell’uso.
function resolveGroove(entry,id,notes){
  const q=entry.q
  if(!q.smartBack)return
  const m=design(q)
  if(!m.clashes?.length)return
  const test=structuredClone(q),changes=[]
  for(const group of test.smartBack.groups){
    const g=group.groove
    if(!g||!m.clashes.some(c=>c.route.type==='back'&&c.route.offset===g.offset))continue
    changes.push(fmt(g.offset)+' → '+fmt(g.offset+4)+' mm')
    g.offset=round(g.offset+4)
  }
  if(!changes.length)return
  try{
    const candidate=readProject(test),verified=design(candidate)
    if(verified.issues.length||verified.hardwareIssues?.length||verified.fitIssues?.length)return
    entry.q=candidate
    notes.push(id+' · Cava schiena dal retro '+changes.join(', ')+' per liberare le mortase.')
  }catch{ /* Resta visibile la segnalazione del progetto originale. */ }
}

export function joinStructure(source,adjust=true){
  const file=readKitchen(structuredClone(source)),units=modulePositions(file,isWall),notes=[]
  if(file.sharedPanels)throw Error('Questa composizione ha già pannelli condivisi.')
  const left=new Set(),right=new Set(),above=new Set(),linked=new Set()
  for(const a of units)for(const b of units){
    if(a===b)continue
    const vertical=a.top===b.y&&overlap(a,b)
    const horizontal=a.end===b.x&&Math.min(a.top,b.top)>Math.max(a.y,b.y)
    if(!vertical&&!horizontal)continue
    if(a.side==='rear'||b.side==='rear'||a.z!==b.z||a.q.d!==b.q.d||a.q.t!==b.q.t||a.q.mat!==b.q.mat)
      throw Error('Per condividere un pannello allinea profondità, fronte, spessore e materiale delle casse a contatto.')
    if(vertical){
      if(a.x!==b.x||a.end!==b.end||a.wall)throw Error('Allinea le larghezze dei due moduli sovrapposti e verifica l’appoggio inferiore.')
      above.add(b)
    }else{right.add(a);left.add(b)}
    linked.add(a);linked.add(b)
  }
  if(!linked.size)throw Error('Avvicina i moduli fino a portare le sponde o i ripiani a contatto.')
  const positions=units.map(u=>u.x)
  for(const unit of linked){
    const {index:i,wall,y}=unit,entry=file.modules[i],q=entry.q,id='M'+String(i+1).padStart(2,'0')
    if(q.family||q.builtin||q.mitres?.length||q.sliding||wall&&!above.has(unit))
      throw Error(id+' · Servono coste diritte e un appoggio sotto i pensili. Separa incassi e scorrevoli.')
    const half=round(q.t/2)
    if(left.has(unit)){positions[i]=round(unit.x-half);q.w=round(q.w+half)}
    if(right.has(unit))q.w=round(q.w+q.t-half)
    if(projection(q)){
      for(const b of q.bays)b.fronts={...frontDefaults(),...b.fronts,door:'inset',drawer:'inset'}
      notes.push(id+' · Frontali a filo tra le sponde, profondità esterna invariata. Verifica le cerniere per la nuova posa.')
    }
    q.topFit=q.bottomFit='between'
    if(above.has(unit)){
      embed(entry,round(y-q.t))
      q.h=round(q.h+q.t)
      if(wall)notes.push(id+' · Integrato sul ripiano a '+fmt(y)+' mm, sospensione rimossa.')
    }
    entry.q=readProject(q)
    if(adjust)resolveGroove(entry,id,notes)
  }
  file.version=2
  file.sharedPanels={fullTop:false,joined:true}
  const clean=place(file,positions)
  let result
  try{result=assemble(clean)}catch(error){
    if(!adjust||!error.message.includes('sfalsare le mortase'))throw error
    // Se sul retro del montante arriva una mortasa dall’altra faccia,
    // portiamo la sede oltre lo spessore della schiena strutturale.
    for(const u of linked){
      const entry=clean.modules[u.index],q=entry.q
      if(q.smartBack||q.backMode!=='groove'||!q.back)continue
      const neighbours=[...linked].filter(v=>(u.x===v.end||u.end===v.x)&&v.q.smartBack)
      const rear=Math.max(0,...neighbours.flatMap(v=>v.q.smartBack.groups.map(g=>g.kind==='domino'?g.t+(g.inset||0)+6:0)))
      if(rear<=q.groove.offset)continue
      notes.push('M'+String(u.index+1).padStart(2,'0')+' · Cava dal retro '+fmt(q.groove.offset)+' → '+fmt(rear)+' mm per il montante condiviso.')
      q.groove.offset=rear
      entry.q=readProject(q)
    }
    result=assemble(clean)
  }
  if(!result.shared.length)throw Error('Nessuna costa compatibile da condividere.')
  return {file:clean,result,notes}
}
