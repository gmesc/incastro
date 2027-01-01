import {frontLinks} from './riferimenti-pezzi.js'
import {assemblyFrontLinks} from './cucina.js'
import {syncProfileOrders} from './finiture.js'
import {design,readProject,round} from './mobile.js'
import {drawerLimit,replaceZone} from './scelta-spazi.js'
import {frontZones,zoneAt,spaceBounds,doorHand,setDoorHand} from './spazi.js'
import {drawerFields} from './frontali-cassetti.js'
import {frontDefaults,frontKeys,projection} from './posa.js'
import {frontPart} from './ferramenta.js'
import {chooseGrip} from './scelta-maniglie.js'

export const editableFronts=q=>!q.builtin&&!q.family&&!q.sliding
export const frontType=z=>z?.count?'drawers':z?.doors===2?'double':z?.doors?'single':'open'
export function doorCount(file){
  return file.modules.reduce((n,{q})=>n+(editableFronts(q)?q.bays.reduce((sum,b)=>
    sum+frontZones(b).reduce((s,z)=>s+(z.doors||0),0),0):0),0)
}

// Rimuove i soli battenti. Una pila di cassetti può occupare uno spazio
// diverso dello stesso vano, anche sopra il primo ripiano.
export function withoutDoors(file){
  const next=structuredClone(file)
  for(const [index,entry] of next.modules.entries()){
    const q=entry.q,old=file.modules[index].q
    if(!editableFronts(q)||!q.bays.some(b=>b.doors))continue
    for(const b of q.bays){
      if(!b.doors)continue
      if(b.zones){
        b.zones=b.zones.filter(z=>z.count)
        if(!b.zones.length)delete b.zones
      }
      b.doors=0
      delete b.hinge
      delete b.hand
    }
    const ids=frontLinks(old,q)
    assemblyFrontLinks(next,old,index,ids)
    q.d=round(old.d-projection(old)+projection(q))
    entry.q=syncProfileOrders(q)
  }
  return next
}

// Il nuovo fronte eredita la finitura di quello sostituito. Le finiture
// della cassa e degli altri vani restano indipendenti.
export function finishFronts(before,q){
  if(!before.finishes)return q
  const old=design(before).parts.filter(frontPart)
  const fallback=before.finishes.F1
  for(const part of design(q).parts.filter(frontPart)){
    if(q.finishes?.[part.id])continue
    const source=old.find(o=>o.bay===part.bay&&o.space===part.space)
    const finish=before.finishes[source?.id]||fallback
    if(finish)(q.finishes??={})[part.id]=structuredClone(finish)
  }
  return q
}

export function changeFront(original,i,j,field,value,shared=false,mode='outer'){
  const q=structuredClone(original),b=q.bays[i]
  if(!editableFronts(q)||!b||!Number.isInteger(j)||j<0||j>b.n)throw Error('Scegli un vano modificabile.')
  const z=zoneAt(b,j)
  if(field==='hand')setDoorHand(b,j,value)
  else if(field==='grip')chooseGrip(q,value)
  else if(field==='gap')q.gap=value
  else if(field==='sideH'&&z?.count){b.drawers.height=value;delete b.sideHeights}
  else if(b.fronts&&frontKeys.includes(field)&&field!=='shelfGap')b.fronts[field]=value
  else if(field==='thickness')q[z?.count?'drawerFrontT':'frontT']=value
  else if(field==='colour'){
    if(!/^#[a-f0-9]{6}$/i.test(value))throw Error('Colore non valido.')
    for(const part of design(q).parts.filter(o=>frontPart(o)&&o.bay===i&&o.space===(z?.first??j))){
      const f=part.mat||q.mat
      if(!['betulla','mdf'].includes(f))throw Error('Il colore è disponibile su betulla e MDF.')
      q.finishes??={}
      q.finishes[part.id]={...q.finishes[part.id],mat:f,grain:part.grain,tint:value}
    }
  }else if(field==='type'||field==='count'){
    const type=field==='count'?'drawers':value
    if(field==='type'&&type===frontType(z))return original
    const inset=shared||b.fronts?.[z?.count?'drawer':'door']==='inset'
    if(inset&&type!=='open'){
      b.fronts={...frontDefaults(),...b.fronts,[type==='drawers'?'drawer':'door']:'inset'}
    }
    const hand=doorHand(b,z)
    if(type==='drawers'){
      const count=field==='count'?value:1
      const max=drawerLimit(q,i,j)
      if(!max||!Number.isInteger(count)||count<1||count>max)
        throw Error('Spazio insufficiente per i cassetti. Verifica guide, altezze e giochi.')
      replaceZone(b,j,z?.count?drawerFields(z,count):{count,heights:[]})
    }else if(type==='single'||type==='double'){
      replaceZone(b,j,{doors:type==='single'?1:2})
      if(type==='single')setDoorHand(b,j,hand)
    }else if(type==='open')replaceZone(b,j,null)
    else throw Error('Frontale non riconosciuto.')
    frontLinks(original,q,i)
    if(!b.doors)delete b.hand
    if(q.recess?.scope==='door'&&type==='drawers'&&!q.bays.some(b=>b.doors))q.recess.scope='drawerFace'
    if(q.recess?.scope==='drawerFace'&&b.doors&&!q.bays.some(b=>b.drawers))q.recess.scope='door'
  }else throw Error('Impostazione del frontale non riconosciuta.')
  if(mode==='shell')q.d=round(original.d-projection(original)+projection(q))
  return finishFronts(original,readProject(q))
}

// Rettangoli in coordinate della scena, sulla bocca di ogni spazio. Non
// aggiungere solidi alla distinta e non intercettare clic dai lati o dal retro.
// `inside` vale per gli Interni: il vano si sceglie anche nei moduli con ante scorrevoli.
export function frontTargets({units,view},inside=false){
  const targets=[]
  for(const u of units){
    if(!(inside?!u.q.family&&!u.q.builtin:editableFronts(u.q))||u.side==='rear')continue
    const depth=u.z+u.q.d-projection(u.q)-view.d
    u.model.openings.forEach(({x,width,ys},bay)=>{
      for(let space=0;space<=u.q.bays[bay].n;space++){
        const {low,high}=spaceBounds(u.q,ys,space,space,bay)
        targets.push({module:u.index,bay,space,x:u.x+x,y:u.y+low,z:depth,w:width,h:high-low})
      }
    })
  }
  return targets
}

// Il vano intero, dal primo all'ultimo spazio: negli Interni gli spazi non si distinguono.
export function bayTarget(targets,module,bay){
  const list=targets.filter(t=>t.module===module&&t.bay===bay)
  if(!list.length)return
  const y=Math.min(...list.map(t=>t.y)),top=Math.max(...list.map(t=>t.y+t.h))
  return {...list[0],space:0,y,h:top-y}
}

export function frontAt(targets,{origin,direction},limit=Infinity){
  if(direction.z>=-.01)return
  let nearest
  for(const t of targets){
    const dist=(t.z-origin.z)/direction.z
    if(dist<0||dist>limit+.01)continue
    const x=origin.x+direction.x*dist,y=origin.y+direction.y*dist
    if(x<t.x||x>t.x+t.w||y<t.y||y>t.y+t.h)continue
    nearest=t
    limit=dist
  }
  return nearest
}
