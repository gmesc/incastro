import {edgeBores} from './aperture.js'
import {trimDepth} from './struttura.js'
import {retainBackCells} from './assegnazioni.js'
import {routeLabel,routesOf,discardCorrections} from './cave.js'
import {lipAccess} from './gola.js'
import {frameFor,modulePositions,readPosition,composeOptions,addLevel,seating,addCover,coverOverhang} from './composizione.js'
import {gripHead,gripCells} from './prese.js'
import {faceRear} from './rotazione.js'
import {rearBlock} from './retro.js'
import {identifyUnits,assemblyRefs,woodMarks} from './giunti-locali.js'
import {rebuildWood} from './schemi-giunti.js'
import {connectorPlan,planConnectors} from './connettori.js'
import {cutSize,bandNote} from './bordi.js'
import {mitreOptions} from './coste.js'
import {readOptions,newRoom} from './opzioni.js'
import {annotateGrain,readMatching} from './venatura.js'
import {addWorktops,readTops,cutFor} from './piani.js'
import {builtins,builtinDefaults,chooseBuiltin,readBuiltin} from './incasso.js'
import {newProject,fromTemplate,design,readProject,stockOf,validate,mats,fmt,round,resizeWidths,resizeShelves} from './mobile.js'
import {storico} from './finiture.js'
import {isHanging} from './sospensioni.js'
import {setBackMode,pinConflicts} from './schiena.js'
import {plan} from './tagli.js'
import {inventory} from './domino.js'
import {drawingBook} from './tavole.js'
import {frontLinks,frontChanges,links} from './riferimenti-pezzi.js'
import {projection,frontDefaults} from './posa.js'
import {drawerDefaults,hingeDefaults} from './ferramenta.js'
import {specDefaults} from './compatibilita.js'
import {checkOperations} from './dettagli-progetto-piano.js'
import {withPlinth} from './zoccolo-comune.js'
import {clampActive} from './regola-serraggio.js'
import {readShared,sharedContact,shareFrames,checkShared,sharedJoints} from './pannelli-condivisi.js'

// Dimensioni nominali della cassa (L × H × P). H non include lo zoccolo.
// P comprende la schiena e non comprende il frontale. Sono punti di partenza
// dimensionali, senza ipotesi di compatibilità con ferramenta industriale.
export const recipes={
  base:{label:'Base',widths:[300,400,450,500,600,800,900,1200],w:600,h:720,d:560,z:120,n:1,doors:1},
  drawers:{label:'Cassettiera',widths:[300,400,450,500,600,800,900],w:600,h:720,d:560,z:120,n:0,doors:0},
  wall:{label:'Pensile',widths:[300,400,450,500,600,800,900],w:600,h:720,d:320,z:0,n:2,doors:1},
  tall:{label:'Colonna',widths:[400,450,500,600,800],w:600,h:2040,d:560,z:120,n:4,doors:1},
  base80:{label:'Base H 800',widths:[200,300,400,600,800],w:600,h:800,d:600,z:80,n:1,doors:1},
  wall80:{label:'Pensile H 800',widths:[300,400,600,800],w:600,h:800,d:370,z:0,n:2,doors:1},
  tall200:{label:'Colonna H 2000',widths:[400,600],w:600,h:2000,d:600,z:80,n:4,doors:1},
  tall220:{label:'Colonna H 2200',widths:[400,600],w:600,h:2200,d:600,z:80,n:5,doors:1},
  custom:{label:'Su misura',widths:[],w:900,h:900,d:400,z:0,n:2,doors:0}
}
export const moduleTypes={...recipes,...builtins}
export const isWall=type=>type==='wall'||type==='wall80'||type==='hood'
export const frontOf=projection
export const shellOf=p=>({w:p.w,h:round(p.h-p.base),d:round(p.d-frontOf(p))})
export function generateModule(type,current=newProject()){
  if(!Object.hasOwn(moduleTypes,type))throw Error('Scegli un modello di partenza.')
  const r=moduleTypes[type]
  const q=fromTemplate(0,current,type==='custom'?current.t:18)
  Object.assign(q,{name:r.label+' · '+fmt(r.w),w:r.w,h:r.h+r.z,d:r.d+(r.doors||type==='drawers'?q.t:0),base:r.z,
    mat:current.mat,grain:current.grain,backMode:'groove',back:6,bottomFit:'cover',gap:current.gap,
    method:current.method,margin:current.margin,count:current.count,load:{...current.load},
    bays:[{n:r.n,doors:r.doors,levels:[]}]})
  if(current.handle)q.handle=current.handle
  if(current.recess&&!q.builtin&&!Object.hasOwn(builtins,type))q.recess=structuredClone(current.recess)
  if(Object.hasOwn(builtins,type)){
    q.builtin=builtinDefaults(type)
    q.back=0;q.backMode='applied'
    if(type==='dishwasher')q.method='none'
  }
  if(type==='drawers')q.bays[0].drawers={...drawerDefaults(),depth:500,length:500}
  if(q.t<=q.groove.depth)q.groove.depth=round(q.t/2)
  return {type,space:0,q:validate(q)}
}
export const newKitchen=p=>({format:'incastro-cucina',version:1,name:'La mia cucina',level:1440,modules:[generateModule('base',p)]})
// Esempi documentati da file: i moduli nascono con il materiale storico.
const documented=type=>generateModule(type,newProject(0,{},storico))
export function kitchenExample(){
  const file=newKitchen()
  file.name='Cucina lineare'
  file.modules=[['base',600],['base',800],['tall',600],['wall',600],['wall',800]].map(([type,w])=>
    configure(documented(type),{w,doors:w>600?2:1}))
  return file
}
export const moduleCode=i=>'M'+String(i+1).padStart(2,'0')

export function assemblyFrontLinks(file,old,index,ids){
  if(!file.matching&&!file.fastenerOverrides)return
  const mod=file.modules[index]
  links(file,ids||frontChanges(old,mod.q),moduleCode(index)+'-','U'+(mod.joinId??index+1)+'-')
}

function validOffset(n,max){
  if(!Number.isFinite(n)||n<0||n>max||Math.abs(n*10-Math.round(n*10))>1e-6)
    throw Error('Inserisci un valore da 0 a '+max+' mm, passo 0,1.')
  return n
}
export function readKitchen(data){
  if(data?.version===3)data={...data,version:data.sharedPanels===undefined?1:2}
  if(!data||data.format!=='incastro-cucina'||typeof data.name!=='string'||!data.name.trim()||data.name.length>72||
    !Array.isArray(data.modules)||!data.modules.length||data.modules.length>24)throw Error('Composizione non valida. Sono ammessi da 1 a 24 moduli.')
  const modules=data.modules.map(entry=>{
    if(!entry||typeof entry.type!=='string'||!Object.hasOwn(moduleTypes,entry.type))throw Error('Tipo di modulo non valido.')
    const q=readProject(entry.q)
    if(Object.hasOwn(builtins,entry.type)&&q.builtin?.kind!==builtinDefaults(entry.type).kind)throw Error('Incasso mancante o diverso dal tipo di modulo.')
    if(isWall(entry.type)&&q.base)throw Error('Togli lo zoccolo prima di sospendere il modulo.')
    // Un pensile sta contro la parete: i vani sul retro valgono solo per le casse a terra.
    if(isWall(entry.type)&&q.rearSide)throw Error(rearBlock(q,true))
    return {type:entry.type,...(entry.joinId!==undefined?{joinId:entry.joinId}:{}),space:validOffset(entry.space,6000),q,...readPosition({...entry,q},isWall(entry.type))}
  })
  const kitchen={format:'incastro-cucina',version:data.version,...readShared(data),...composeOptions(data),name:data.name.trim(),level:validOffset(data.level,5000),modules,...readOptions(data),...(data.matching!==undefined?{matching:readMatching(data.matching)}:{}),...(data.tops!==undefined?{tops:readTops(data.tops)}:{})}
  identifyUnits(modules,kitchen.fastenerOverrides)
  if(kitchen.island){
    const previous=kitchen.tops?.[0]
    const frame=frameFor(kitchen,isWall)
    kitchen.tops=frame.tops
    for(const {q,index} of frame.units){
      if(q===modules[index].q)continue
      try{modules[index].q=validate(q)}
      catch(e){throw Error(moduleCode(index)+' · Quota di PT1 incompatibile. '+e.message)}
    }
    const current=kitchen.tops[0]
    if(previous&&['x','y','wall','w','d','t'].some(k=>current[k]!==previous[k]))for(const c of current.cuts)c.checked=false
  }
  if(kitchen.cover?.mode==='none')delete kitchen.cover.wide
  if(kitchen.cover&&kitchen.cover.mode!=='none'){
    const bases=modules.filter(a=>a.q.base&&!isWall(a.type)&&!a.rise),c=kitchen.cover
    // Tra i fianchi a terra la fascia è solo frontale. La scelta più ampia
    // resta in memoria e torna con lo zoccolo.
    if(bases.some(a=>a.q.floorSides)){
      if(c.mode!=='front'){c.wide=c.mode;c.mode='front'}
    }else if(c.wide){
      if(c.mode==='front')c.mode=c.wide
      delete c.wide
    }
    if(!bases.some(a=>a.q.builtin?.kind!=='dishwasher'))throw Error('Prima di togliere l’ultimo telaio disattiva il coprizoccolo comune.')
    if(bases.some(a=>a.q.base<kitchen.cover.clear+10))throw Error('Riduci la luce da terra del coprizoccolo o aumenta lo zoccolo.')
  }
  return kitchen
}

// Le misure personalizzate possono riferirsi alla cassa o all'ingombro.
// L'altra terna viene ricalcolata anche quando cambia il numero di ante.
export function configure(entry,patch,mode='shell'){
  const {q,type}=entry,next=structuredClone(q),shell=shellOf(q)
  for(const key of Object.keys(patch))discardCorrections(next,key)
  if('builtin' in patch)next.builtin=structuredClone(patch.builtin)
  if('article' in patch)next.builtin=chooseBuiltin(next.builtin,patch.article)
  if(next.builtin?.kind==='fridge'){
    if(next.builtin.link==='fixed')delete next.bays[0].hinge
    else if(next.bays[0].hinge)next.bays[0].hinge.hand=next.builtin.hand
  }
  const base=patch.base??q.base
  if(isWall(type)&&base)throw Error('Un pensile non ha zoccolo.')
  if('n' in patch||'doors' in patch||'bays' in patch){
    const n=patch.n??q.bays[0].n,doors=patch.doors??q.bays[0].doors
    const count=patch.bays??q.bays.length
    if(!Number.isInteger(count)||count<1||count>6)throw Error('Scegli da 1 a 6 vani.')
    const size={...q,w:patch.w??q.w,t:patch.t??q.t,base,h:mode==='shell'?round((patch.h??shell.h)+base):patch.h??q.h}
    if(q.rows)throw Error('Modifica il numero dei vani in ciascuna fila in Progetto.')
    if(count!==q.bays.length)next.widths=resizeWidths(size,count)
    trimDepth(next,'dividerDepth',count-1)
    if(next.dividerT)next.dividerT=next.dividerT.slice(0,count-1)
    next.bays=Array.from({length:count},(_,i)=>{
      const b=next.bays[i]||{n,doors,levels:[]}
      if('n' in patch)resizeShelves(size,b,n)
      if('doors' in patch)b.doors=doors
      return b
    })
    if('n' in patch||'bays' in patch)retainBackCells(next)
    frontLinks(q,next)
  }
  if('handle' in patch&&patch.handle!=='none')delete next.recess
  const keys=['mat','handle','t','base','floorSides','baseDomino','baseToBottom','plinth','supports','hanging','fixed','bottomFit','topFit','gap','method','w']
  // Il colore del foglio non segue il cambio di materiale: è un altro foglio.
  if('mat' in patch&&patch.mat!==q.mat)delete next.sheetTint
  for(const key of keys)if(key in patch)next[key]=patch[key]
  if('mitresEnabled' in patch)next.mitres=patch.mitresEnabled?mitreOptions(next).map(o=>o.key):[]
  if(next.mitres?.length&&('base' in patch||'floorSides' in patch)){
    const available=new Set(mitreOptions(next).map(o=>o.key))
    next.mitres=next.mitres.filter(k=>available.has(k))
  }
  if('mat' in patch&&Object.hasOwn(mats,patch.mat))next.grain=mats[patch.mat][2]
  if('backMode' in patch)setBackMode(next,patch.backMode,patch.back)
  if('backInset' in patch)next.backInset=patch.backInset
  if('backEnd' in patch)next.backEnd=patch.backEnd
  if('back' in patch&&patch.backMode!=='none'){
    next.back=patch.back
    if(patch.back===0)setBackMode(next,'none')
  }
  if('groove' in patch)Object.assign(next.groove,patch.groove)
  if(mode==='shell'){
    next.h=round((patch.h??shell.h)+base)
    next.d=round((patch.d??shell.d)+frontOf(next))
  }else{
    next.h=patch.h??q.h;next.d=patch.d??q.d
  }
  if(q.name===moduleTypes[type].label+' · '+fmt(q.w))next.name=moduleTypes[type].label+' · '+fmt(next.w)
  if(next.builtin?.kind==='hood')next.builtin=readBuiltin(next)
  return {type,...(entry.joinId!==undefined?{joinId:entry.joinId}:{}),space:validOffset(patch.space??entry.space,6000),q:validate(next),...readPosition({...entry,...patch,q:next},isWall(type))}
}

export function arrange(kitchen){
  const frame=frameFor(kitchen,isWall),units=[],conflicts=[]
  for(const entry of frame.units){
    const {q,x,end,y,top,z,index}=entry,id=moduleCode(index)
    const effective=withPlinth(kitchen,entry,frame.units)
    if(effective!==q)validate(effective)
    const model=design(effective,{moduleY:y,joined:kitchen.sharedPanels?.joined,fleet:kitchen.fleet||q.fleet,woodMarks:woodMarks(kitchen.fastenerOverrides,'U'+(entry.joinId??index+1)+'-'),order:kitchen.order||kitchen.sharedPanels||kitchen.fastening||kitchen.fastenerOverrides?{}:undefined})
    for(const prev of units){
      if(Math.min(prev.z+prev.q.d,z+q.d)<=Math.max(prev.z,z)+.001)continue
      const dx=round(Math.min(prev.end,end)-Math.max(prev.x,x)),dy=round(Math.min(prev.top,top)-Math.max(prev.y,y))
      if(kitchen.sharedPanels)sharedContact(prev,{...entry,id},dx,dy)
      else if(dx>0&&dy>0)conflicts.push(prev.id+' e '+id+' si sovrappongono. Modifica lo spazio a sinistra o la quota di posa.')
    }
    units.push({...entry,id,model})
  }
  // Un piano più profondo delle basi sposta il riferimento dei pannelli comuni.
  const d=kitchen.sharedPanels?Math.max(frame.d,...frame.tops.map(a=>round(a.wall+a.d))):frame.d
  const shared=kitchen.sharedPanels?shareFrames({...frame,units,d},kitchen.sharedPanels):[]
  return {...frame,d,units,conflicts,shared}
}

function supportsOf(u,units,parts,d){
  const rests=parts.filter(o=>o.module!==u.index&&round(o.xyz[1]+o.size[1])===u.y&&o.xyz[0]<u.end&&o.xyz[0]+o.size[0]>u.x&&o.xyz[2]<u.z-d+u.q.d&&o.xyz[2]+o.size[2]>u.z-d)
  const bottom=u.shared?.B1
  const shared=bottom?units.filter(v=>v.shared?.C1===bottom&&v.x<u.end&&v.end>u.x):[]
  return {rests,shared}
}

// Propaga la variazione di quota dagli appoggi già in contatto.
// Se il volume poggia su più basi, segue l'appoggio rimasto più alto.
export function followStack(kitchen,before,index,reflow=false){
  const {units,model,view}=before
  const source=units[index],entry=kitchen.modules[index]
  const moved=!source.wall&&(entry.rise||0)!==source.y
  if(!moved&&(entry.q.h===source.q.h||!units.some(u=>u.rise)))return kitchen
  const delta=round(frameFor(kitchen,isWall).units[index].top-units[index].top)
  if(!delta&&!moved)return kitchen
  const topChange=new Map([[index,delta]]),rises=new Map()
  if(moved)rises.set(index,entry.rise||0)
  for(const u of [...units].sort((a,b)=>a.y-b.y)){
    if(u.index===index||!u.rise||u.wall)continue
    const {rests,shared}=supportsOf(u,units,model.parts,view.d)
    const changes=[...rests.map(o=>topChange.get(o.module)??0),...shared.map(v=>topChange.get(v.index)??0)]
    // Recupera anche una pila salvata con le casse compenetrate.
    // Solo sulla verticale esatta della base modificata, mai su un distacco.
    const base=units[index]
    if(!kitchen.sharedPanels&&!base.wall&&base.y<u.y&&u.y<base.top&&base.top<u.top&&
        base.x===u.x&&base.end===u.end&&base.z===u.z&&base.q.d===u.q.d)
      changes.push(round(base.top+delta-u.y))
    if(!changes.length)continue
    const shift=Math.max(...changes)
    if(!shift)continue
    rises.set(u.index,round(u.y+shift))
    topChange.set(u.index,shift)
  }
  if(!rises.size)return kitchen

  // Gli spazi sono relativi alla fila. Conserva le X anche quando un
  // modulo esce da una fila e gli altri rimangono alla quota originale.
  const ends=new Map()
  // Quando varia la quota di posa, la fila di destinazione non deve
  // diventare anche il nuovo riferimento orizzontale del pezzo mosso.
  const positions=modulePositions(moved&&!reflow?{...kitchen,modules:units}:kitchen,isWall)
  const modules=positions.map(u=>{
    const entry=kitchen.modules[u.index],rise=rises.get(u.index)
    const row=rise===undefined?u.line:rise+'-'+(u.side||'front')
    const end=ends.get(row),gap=round(u.x-(end??0))
    const shared=kitchen.sharedPanels&&end!==undefined
    if(gap<0&&!(shared&&gap===-u.q.t)||shared&&gap===0)
      throw Error('La nuova quota incontra altri moduli nella fila. Controlla la disposizione della composizione.')
    const space=shared&&gap===-u.q.t?0:gap
    ends.set(row,u.end)
    return rise!==undefined||space!==entry.space?{...entry,space,...(rise!==undefined?{rise}:{})}:entry
  })
  return {...kitchen,modules}
}

// I riferimenti delle singole casse restano locali per le tavole. Per taglio,
// vista 3D ed OBJ si introducono prefissi stabili entro la composizione corrente.
// Ogni fila ha un dorso di riferimento. Le quote interne restano locali.
export function assemble(kitchen){
  const scene=previewAssembly(kitchen)
  return {...scene,layout:plan(scene.model.parts,scene.stock)}
}

// Durante il trascinamento servono geometria, ferramenta e conflitti.
// Il piano di taglio dipende solo dalla composizione confermata.
export function previewAssembly(kitchen){
  let {units,w,h,d,conflicts,tops,bed,shared}=arrange(kitchen)
  const devices=[],fitIssues=[],fitNotes=[]
  for(const a of tops){
    w=Math.max(w,round(a.x+a.w));d=Math.max(d,round(a.wall+a.d));h=Math.max(h,round(a.y+a.t))
  }
  const parts=[],mountBoxes=[],byPart={},joints=[],tenons=[],issues=[],markIssues=[],conflictPins=[]
  const notches=[],holes=[],holesByPart={},hardwareIssues=[],hardwareWarnings=[],hinges=[],slides=[],drawers=[]
  for(const unit of units){
    const {model:m,q,id,x,y,index}=unit
    const shift=[x,y,round(unit.z+q.d-frontOf(q)-d)]
    const translate=v=>v.map((n,i)=>round(n+shift[i]))
    const label=s=>unit.shared?.[s]||id+'-'+s,offset=joints.length
    for(const a of m.devices||[])devices.push({...a,id:label('EL1'),depthOffset:shift[2],moduleX:x,module:index,xyz:translate(a.xyz),...(a.frontIds?{frontIds:a.frontIds.map(label)}:{})})
    for(const msg of m.fitIssues||[])fitIssues.push(id+' · '+msg)
    for(const msg of m.fitNotes||[])fitNotes.push(id+' · '+msg)
    for(const box of m.mountBoxes)mountBoxes.push({...box,id:label(box.id),xyz:translate(box.xyz)})
    for(const o of m.parts){
      const slots=o.notches?.map(n=>({...n,part:label(n.part),id:label(n.id),other:label(n.other),group:label(n.group)}))
      if(slots)notches.push(...slots)
      parts.push({...o,...(o.moveWith?{moveWith:label(o.moveWith)}:{}),...(o.routes?{routes:o.routes.map(r=>({...r,source:label(r.source),key:label(r.key)}))}:{}),...(o.mitres?{mitres:o.mitres.map(c=>({...c,other:c.other?label(c.other):''}))}:{}),...(o.sequence?{sequence:label(o.sequence)}:{}),...(o.cutouts?{cutouts:o.cutouts.map(c=>({...c,id:label(c.id)}))}:{}),...(o.support?{centerX:round(x+o.centerX)}:{}),...(slots?{notches:slots}:{}),xyz:translate(o.xyz),id:label(o.id),module:index,mat:o.mat||q.mat,channel:o.channel||m.groove,
        ...(o.drawer?{drawer:label(o.drawer)}:{}),...(o.pivot!=null?{pivot:round(o.pivot+x)}:{})})
      if(m.byPart[o.id])byPart[label(o.id)]=m.byPart[o.id].map(c=>({...c,id:label(c.id),part:label(c.part),joint:c.joint+offset,point:translate(c.point)}))
    }
    for(const bore of m.holes){
      const item={...bore,part:label(bore.part),id:label(bore.id),other:bore.kind==='threaded'?bore.other:label(bore.other),group:label(bore.group),point:translate(bore.point)}
      holes.push(item)
      ;(holesByPart[item.part]??=[]).push(item)
    }
    for(const b of m.drawers){
      const item={...b,y:round(b.y+y),axis:round(b.axis+y),from:round(b.from+y)}
      for(const key of ['code','face','left','right','back','inner','floor'])item[key]=label(b[key])
      if(b.coveredBy)item.coveredBy=label(b.coveredBy)
      drawers.push(item)
    }
    for(const a of m.hinges)hinges.push({...a,group:label(a.group),door:label(a.door),wall:label(a.wall),cup:translate(a.cup),mount:translate(a.mount)})
    for(const a of m.slides){
      const [sx,sy,sz]=translate([a.x,a.y,a.z])
      slides.push({...a,...(a.hidden?{hidden:{...a.hidden,hook:translate(a.hidden.hook),clips:a.hidden.clips.map(translate)}}:{}),group:label(a.group),drawer:label(a.drawer),board:label(a.board),wall:label(a.wall),x:sx,y:sy,z:sz})
    }
    for(const msg of m.hardwareIssues)hardwareIssues.push(id+' · '+msg)
    for(const msg of m.hardwareWarnings)hardwareWarnings.push(id+' · '+msg)
    for(const j of m.joints)joints.push({...j,edge:label(j.edge),face:label(j.face),peer:j.peer<0?-1:j.peer+offset})
    for(const t of m.tenons)tenons.push({...t,id:label(t.id),joint:t.joint+offset,point:translate(t.point),center:translate(t.center)})
    for(const msg of m.issues)issues.push(id+' · '+msg)
    for(const o of m.dominoConflicts||[])conflictPins.push({kind:o.kind,part:label(o.part),point:translate((o.b||o.a).point)})
    for(const o of m.markIssues||[]){
      const [edge,face]=o.ref.split('|')
      markIssues.push({...o,ref:'U'+(unit.joinId??index+1)+'-'+edge+'|U'+(unit.joinId??index+1)+'-'+face,edge:label(edge),face:label(face)})
    }
  }
  parts.push(...shared)
  if(kitchen.sharedPanels)checkShared(parts)
  const stock=stockOf(units[0].q)
  // La quota di posa è separata dall'altezza del mobile. Una fila di soli
  // pensili viene inquadrata a partire dal suo bordo inferiore.
  const originY=Math.min(...units.map(u=>u.y),...tops.map(a=>a.y))
  const view={...units[0].q,w,h:round(h-originY),d,base:0,name:kitchen.name}
  const model={devices,fitIssues,fitNotes,parts,mountBoxes,byPart,tenons,joints,notches,holes,holesByPart,hardwareIssues,hardwareWarnings,hinges,slides,drawers,inventory:inventory(joints),issues,...(markIssues.length?{markIssues}:{}),...(conflictPins.length?{conflictPins}:{}),D:d,rear:0,combined:true,originY}
  const blocked=units.filter(u=>u.model.detailIssue)
  if(blocked.length)model.detailIssue=blocked.map(u=>u.id+' · '+u.model.detailIssue).join(' / ')
  if(kitchen.sharedPanels)sharedJoints(units,model,kitchen.sharedPanels.joined)
  if(kitchen.order||kitchen.fastening||kitchen.fastenerOverrides){
    model.fastenerRefs=assemblyRefs(units)
    model.interfaces??=units.flatMap(({id,model:m})=>m.interfaces.map(pair=>pair.map(v=>id+'-'+v)))
    // Come nel mobile singolo: dove la serie agli estremi del livello di
    // serraggio cade sulla sede di un dettaglio (ruote, piedini), quel giunto
    // torna alle quote automatiche. Se non basta, l'interferenza si dice.
    const seats=parts.filter(o=>o.operations?.length),loose=[]
    let stuck=''
    if(seats.length)for(;;){
      try{checkOperations({connectors:planConnectors(kitchen,structuredClone(model),loose)},seats);break}
      catch(e){
        const pair=clampActive(kitchen)&&!kitchen.jointPattern&&e.fixing
        if(!pair||loose.length>7||loose.some(o=>o.join()===pair.join())){stuck=e.message;break}
        loose.push(pair)
      }
    }
    if(stuck)conflicts.push(stuck)
    model.connectors=planConnectors(kitchen,model,loose)
    for(const unit of units){
      if(kitchen.sharedPanels){
        unit.sharedTenons=model.joints.reduce((n,j)=>n+(j.sourceUnit===unit.id?j.marks.length:0),0)
        continue
      }
      const prefix=unit.id+'-'
      if(model.joints!==joints){
        const changes=new Map()
        for(const [i,j] of unit.model.joints.entries()){
          const row=model.joints.find(o=>o.edge===prefix+j.edge&&o.face===prefix+j.face)
          if(row?.marks!==j.marks)changes.set(i,row?.marks||[])
        }
        if(changes.size)Object.assign(unit.model,rebuildWood(unit.model,changes))
      }
      const local=s=>s.slice(prefix.length)
      const shift=[unit.x,unit.y,round(unit.z+unit.q.d-frontOf(unit.q)-d)]
      const groups=model.connectors.groups.filter(g=>g.members[0].startsWith(prefix)).map(g=>({
        ...g,members:g.members.map(local),holes:g.holes.map(h=>({...h,part:local(h.part),
          other:h.other.split(' + ').map(local).join(' + '),point:h.point.map((n,k)=>round(n-shift[k]))}))
      }))
      unit.model.connectors=connectorPlan(groups,[],kitchen.fleet)
      if(model.connectors.assembly)unit.model.connectors.assembly=model.connectors.assembly
        .filter(o=>o.edge.startsWith(prefix)).map(o=>({...o,edge:local(o.edge),face:local(o.face)}))
    }
  }
  if(shared.some(o=>o.operations?.length)){
    try{checkOperations(model,shared)}
    catch(e){
      model.detailIssue=[model.detailIssue,e.message].filter(Boolean).join(' / ')
      conflicts.push('Dettagli sospesi · '+e.message)
    }
  }
  const worktops=addWorktops(tops,units,model,d,conflicts)
  faceRear(model,units,d)
  annotateGrain(kitchen.matching,parts,stock,kitchen.fleet)
  const covers=addCover(kitchen.cover,units,model,conflicts)
  const excess=coverOverhang(view,covers)
  if(excess){model.coverExcess=excess;model.fitNotes.push(excess.text)}
  const levels=addLevel(kitchen.island,worktops[0],model,conflicts)
  conflicts.push(...pinConflicts(model))
  for(const o of model.parts)if(o.recess?.type==='lip')lipAccess(model,o,true)
  const seats=seating(kitchen.island,worktops[0],model)
  for(const u of units)if(u.rise){
    const {rests,shared}=supportsOf(u,units,parts,d)
    if(!rests.length&&!shared.length)model.fitIssues.push(u.id+' · Nessun appoggio alla quota impostata.')
    else model.fitNotes.push(u.id+' · Verifica appoggi, fissaggi e stabilità del volume sovrapposto.')
  }
  return {units,worktops,covers,levels,seats,bed,shared,common:[...shared,...worktops,...covers,...levels],conflicts,issues,stock,view,model}
}

function frontData(m,id){
  const o=m.parts.find(q=>q.id===id&&q.sequence)
  return o?{kind:o.kind,a:o.a,b:o.b,blank:o.blank,bandIssue:o.bandIssue,sequence:o.sequence}:{}
}
export function batchDrawings(result){
  if(result.model.sharedFrames)return drawingBook(result.view,result.model)
  const pages=[]
  let n=0
  for(const {q,model,id} of result.units){
    for(const page of drawingBook(q,model)){
      const label=s=>id+'-'+s
      const refer=r=>({...r,other:label(r.other)})
      pages.push({...page,index:page.index+n,panels:result.model.parts.length,
        project:id+' · '+q.name+'    /    '+result.view.name,piece:{...page.piece,id:label(page.piece.id),
          ...frontData(result.model,label(page.piece.id)),
          ...(page.piece.cutouts?{cutouts:page.piece.cutouts.map(c=>({...c,id:label(c.id)}))}:{}),
          ...(page.piece.notches?{notches:page.piece.notches.map(h=>({...refer(h),id:label(h.id),part:label(h.part),group:label(h.group)}))}:{})},
        ...(page.holes?{holes:page.holes.map(h=>({...h.kind==='threaded'?h:refer(h),id:label(h.id),part:label(h.part),group:label(h.group)}))}:{}),
        groups:page.groups.map(refer),lines:page.lines.map(refer)})
    }
    n+=model.parts.length
  }
  for(const o of result.common||result.worktops||[])pages.push(...drawingBook(result.view,result.model,o.id))
  return pages
}
export function kitchenRows(result){
  const {model,layout}=result
  const manual=model.connectors?.assembly
  const locks=!!model.connectors?.cuts.length
  const routed=model.parts.some(o=>o.routes?.length||o.groove&&o.channel?.depths)
  const details=model.parts.some(o=>o.operations)
  const band=model.parts.some(o=>o.blank||o.bandIssue),grips=model.parts.some(o=>o.recess||o.recessIssue)
  const sheets=new Map(),hasCuts=model.parts.some(o=>o.cutouts?.length),grain=model.parts.some(o=>o.sequence),painted=model.parts.some(o=>o.finishNote)
  for(const [i,s] of layout.sheets.entries())for(const c of s.items)sheets.set(c.id,[i+1,c])
  return [['Codice','Pezzo','A mm','B mm','Spessore mm','Materiale','Vena su A','Mortase','Faccia cava','Foglio','X mm','Y mm','Rotazione 90°','Fori ferramenta',...(model.notches.length?['Scassi passanti']:[]),...(hasCuts?['Scassi in pianta','Conferma dime']:[]),...(details?['Dettagli costruttivi']:[]),...(grain?['Gruppo vena']:[]),...(grips?[...gripHead,'Verifica presa']:[]),...(routed?['Fresature locali · da sinistra o dal basso']:[]),...(band?['A finito mm','B finito mm','Bordatura']:[]),...(manual?.length?['Fissaggi da fare in montaggio']:[]),...(locks?['Sedi di serraggio']:[]),...(painted?['Finitura a mano']:[])],
    ...model.parts.map(o=>{
      const [i,c]=sheets.get(o.id)||[]
      return [o.id,o.name,fmt(cutSize(o).a),fmt(cutSize(o).b),fmt(o.t),o.material,o.grain?'Sì':'Libera',model.byPart[o.id]?.length||0,o.groove?.face||'',
        i||'Fuori formato',c?fmt(c.x):'',c?fmt(c.y):'',c?(c.rotated?'Sì':'No'):'',(model.holesByPart[o.id]?.length||0)+edgeBores(o).length,...(model.notches.length?[o.notches?.length||0]:[]),...(hasCuts?[o.cutouts?.length||0,o.cutouts?.length?(o.cutouts.every(c=>c.checked)?'Sì':o.cutouts.some(c=>c.issue)?'Sospesa':'Da verificare'):'']:[]),...(details?[o.operations?.map(a=>a.title+' · '+a.note).join(' | ')||'']:[]),...(grain?[o.sequence||'']:[]),...(grips?[...gripCells(o.recess),o.recessIssue||o.recessNote||'']:[]),...(routed?[routesOf(o,o.channel).map(routeLabel).join(' | ')]:[]),...(band?[fmt(o.a),fmt(o.b),bandNote(o)]:[]),...(manual?.length?[manual.filter(a=>a.edge===o.id||a.face===o.id).map(a=>a.edge+' ↔ '+a.face+(a.note?' · '+a.note:'')).join(' / ')]:[]),...(locks?[model.connectors.byPart[o.id]?.length||0]:[]),...(painted?[o.finishNote||'']:[])]
    })]
}

// Composizione dimostrativa modificabile. Resta disponibile anche in una
// build senza Shop. Le dime vanno sempre confermate dall'utilizzatore.
export function equippedKitchen(articles=[]){
  const choose=(type,code)=>{
    const unit=documented(type)
    const article=articles.find(o=>o.code===code&&unit.q.builtin.kind===o.raw.categoria_incastro)
    return article?configure(unit,{article}):unit
  }
  const modules=[choose('sink','902.021.26'),choose('dishwasher','806.273.66'),choose('hob','105.594.60'),
    choose('tower','HBA574BS3'),choose('fridge','KIR81NSE0'),choose('hood','DHL555BL')]
  modules[5].space=1500
  const top={x:0,y:840,w:2200,d:620,t:38,wall:0,mat:'rovere',cuts:[]}
  top.cuts=[['sink',400,'902.021.26'],['tap',400,'105.073.05'],['hob',1800,'105.594.60']].map(
    ([kind,x,code])=>cutFor(kind,top,x,articles.find(o=>o.code===code&&kind===o.raw.categoria_incastro)))
  return {...newKitchen(),name:'Cucina con incassi',modules,level:1580,tops:[top]}
}

// Variante da confrontare con il montaggio iniziale: la cassa del frigo ha
// più luce, le basi aprono a filo e il foro cappa lascia più legno sul fronte.
// Le cerniere rimangono profili generici regolabili.
export function workshopKitchen(articles=[]){
  const file=equippedKitchen(articles),units=file.modules
  for(const {q} of units)q.gap=4
  const fridge=units[4].q,hood=units[5].q
  fridge.h+=4
  fridge.builtin.hand='dx';fridge.builtin.angle=90
  hood.d+=20;hood.builtin.front+=10
  for(const i of [0,2,4,5]){
    const q=units[i].q,b=q.bays[0],inset=i===0||i===2
    if(inset)b.fronts={...frontDefaults(),door:'inset'}
    if(i===4&&fridge.builtin.link!=='sliding')continue
    b.hinge={...hingeDefaults(),angle:90,...(i===4?{hand:'dx',count:4}:{}),
      spec:{...specDefaults('hinge'),mount:inset?'inset':'overlay',name:'Esempio generico · '+(inset?'a filo':'sovrapposta')}}
  }
  // Il foglio standard da 2500 × 1250 accoglie anche i due eventuali
  // frontali sovrapposti del frigo se la fibra segue l’altezza.
  file.matching={axis:'y',scope:'bay',ids:[]}
  file.room={...newRoom({w:3400,d:620,h:2300}),w:3900,
    items:[{name:'Isola di esempio',type:'island',x:730,y:0,z:1740,w:1380,h:890,d:700}]}
  return file
}
export function kitchenPurchases(result){
  const rows=result.model.devices.map(a=>[a.id,a.name,a.ref?.code||'—',a.ref?.price==null?'Da quotare':fmt(a.ref.price),a.ref?.id||''])
  return [['Posizione','Apparecchio','Articolo','CHF indicativi','ID Shop'],...rows]
}
