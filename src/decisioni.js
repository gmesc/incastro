import {frontDefaults} from './posa.js'
import {discardCorrections} from './cave.js'
import {resizeBays,resizeShelves,mats} from './mobile.js'
import {localDepth} from './interni.js'
import {setPlinth,setSupport,toggleHeight,setBaseHeight} from './rinforzi.js'
import {localThickness,moveBoard,resizeRows,resizeBand} from './struttura.js'
import {switchDomino} from './domino.js'
import {assignFronts} from './gruppi-frontali.js'
import {retainBackCells} from './assegnazioni.js'
import {slideDefaults,trackDefaults} from './scorrevoli.js'
import {changeFamily} from './progetti-ui.js'
import {chooseGrip} from './scelta-maniglie.js'
import {editBack,changeGroup} from './schiene-progetto.js'
import {dominoMode} from './schiena.js'
import {mitreOptions} from './coste.js'
import {isHanging} from './sospensioni.js'
import {openCase,isCradle} from './incasso.js'
import {isWall} from './cucina.js'
import {defaultIsland,footprint,modulePositions,resizeLinked,underTop} from './composizione.js'
import {round} from './misure.js'
import {changeRear} from './retro.js'

export const projectUnit=(file,index=0)=>file.modules?.[index]?.q??file
export function replaceUnit(file,index,q){
  if(!file.modules)return q
  file.modules[index].q=q
  return file
}
export const drawerBays=q=>q.bays.flatMap((b,i)=>b.drawers?[i]:[])
export const hasFaces=q=>!!q.sliding||q.bays.some(b=>b.doors||b.drawers)
export const wallUnit=(file,index)=>!!file.modules&&isWall(file.modules[index].type)
export const allowSmart=q=>!q.family&&!q.builtin&&!isHanging(q)
export const canChooseConcept=q=>!q.family&&!q.builtin

export const canLinkTop=file=>modulePositions(file,isWall).some(underTop)
export function connectTop(file,on){
  if(!on){
    const next=structuredClone(file)
    delete next.island
    return next
  }
  const bed=footprint(modulePositions(file,isWall)),top=file.tops?.[0],s=defaultIsland()
  if(top)Object.assign(s,{left:0,back:0,front:Math.max(0,round(top.d-bed.d)),right:Math.max(0,round(top.w-bed.w))})
  return resizeLinked(file,s,top?.t||36,top?.mat||'rovere',isWall)
}
export function changeIsland(file,key,value){
  const s=file.island,top=file.tops[0]
  if(key==='lock'){
    if(value)s.finishedHeight=round(footprint(modulePositions(file,isWall)).h+top.t)
    else delete s.finishedHeight
    return
  }
  // Gli scassi si quotano dal bordo sinistro e dal fronte. Con sbalzi
  // diversi restano allineati agli incassi della base.
  if(key==='left'||key==='front'){
    const axis=key==='left'?'x':'y'
    for(const c of top.cuts){
      c[axis]=round(c[axis]+value-s[key])
      c.checked=false
    }
  }
  s[key]=value
}

const titles={
  modules:'Composizione',tops:'Piano di lavoro',concept:'Struttura interna',sizes:'Misure esterne',
  material:'Materiale e spessore',stock:'Formato dei fogli',case:'Scocca',volume:'Facce e apertura',
  table:'Gambe e telaio',tabletop:'Piano e fissaggi',plinth:'Zoccolo e appoggi',cover:'Coprizoccolo',
  bands:'Ripiani passanti',columns:'Vani per fila',bays:'Vani verticali',shelves:'Ripiani per vano',
  smart:'Schiena',faces:'Tipo di frontali',sliding:'Ante scorrevoli',hardware:'Frontali e ferramenta',
  drawers:'Costruzione dei cassetti',handles:'Maniglie e prese',wall:'Sospensione',builtin:'Incasso',
  cutouts:'Fori e scassi del piano',joints:'Giunti DOMINO',clearance:'Interferenze',summary:'Riepilogo'
}
export const titleOf=key=>titles[key]
export function flowSteps(file,index,fresh,model){
  const q=projectUnit(file,index),steps=[]
  if(file.modules){
    steps.push('modules')
    if(file.island||file.tops?.length||canLinkTop(file))steps.push('tops')
  }
  if(fresh&&canChooseConcept(q))steps.push('concept')
  steps.push('sizes','material','stock')
  if(q.family==='volume')steps.push('volume')
  else if(q.family==='table')steps.push('table','tabletop')
  else{
    const wall=wallUnit(file,index)
    if(!openCase(q.builtin))steps.push('case')
    if(q.builtin)steps.push('builtin')
    if(!isHanging(q)&&!wall&&!file.modules?.[index].rise)steps.push('plinth')
    if(steps.at(-1)==='plinth'&&q.base&&file.modules)steps.push('cover')
    if(!q.builtin)steps.push(...(q.rows?['bands','columns']:['bays','shelves']))
    if(!openCase(q.builtin))steps.push('smart')
    if(!q.builtin){
      steps.push('faces',q.sliding?'sliding':'hardware')
      if(drawerBays(q).length)steps.push('drawers')
    }
    if(hasFaces(q)&&!isCradle(q.builtin))steps.push('handles')
    if((wall||!q.base&&!q.smartBack&&!q.rows&&!file.modules?.[index].rise)&&!q.family&&!q.builtin)steps.push('wall')
  }
  if(file.modules&&file.tops?.length)steps.push('cutouts')
  steps.push('joints')
  if(model?.issues?.length||q.corrections||model?.rearSuggestion)steps.push('clearance')
  steps.push('summary')
  return steps
}

function resizeColumn(q,i,n){
  const b=q.bays[i]
  if(n<b.n&&(b.zones||b.doors&&b.drawers)){
    const remove=Array.from({length:b.n-n},(_,j)=>n+j+1)
    assignFronts(b,remove,{front:'open'})
    if(b.zones?.some(z=>z.last>n))throw Error('Controlla i frontali dei ripiani da rimuovere.')
    if(q.fittings)q.fittings=q.fittings.filter(f=>f.target!=='vano'+(i+1)||!(f.kind==='guide'&&!b.drawers||f.kind==='hinge'&&!b.doors))
  }
  resizeShelves(q,b,n)
}
export function useSliding(q,on,stash){
  if(!!q.sliding===on)return
  const copy=structuredClone
  if(on){
    stash.bays=copy(q.bays)
    stash.fittings=copy(q.fittings)
    stash.matching=copy(q.matching)
    for(const b of q.bays){
      b.doors=0
      for(const k of ['drawers','zones','hand','hinge','sideHeights'])delete b[k]
    }
    if(q.fittings)q.fittings=q.fittings.filter(o=>!['hinge','guide'].includes(o.kind))
    delete q.matching
    q.sliding=stash.sliding||{...slideDefaults(),...trackDefaults()}
  }else{
    stash.sliding=q.sliding
    delete q.sliding
    if(stash.bays?.length===q.bays.length&&q.bays.every((b,i)=>b.n===stash.bays[i].n)){
      for(const [i,b] of q.bays.entries())for(const k of ['doors','drawers','zones','hand','hinge','fronts','sideHeights']){
        if(stash.bays[i][k]!==undefined)b[k]=copy(stash.bays[i][k])
      }
      if(stash.fittings)q.fittings=copy(stash.fittings)
      if(stash.matching)q.matching=copy(stash.matching)
    }
  }
  discardCorrections(q,'sliding')
}

// Un solo punto di scrittura sulla bozza. Il lettore del progetto convalida
// tutte le quote prima di passare al modello, anche per una composizione.
export function decide(q,field,value,locked=false){
  const [key,a,b]=field.split('.'),sub=field.slice(key.length+1)
  discardCorrections(q,field)
  switch(key){
    case 'keepHeight':if(value)q.keepHeight=true;else delete q.keepHeight;break
    case 'baseOn':setBaseHeight(q,toggleHeight(q,value),locked);break
    case 'base':setBaseHeight(q,value,locked);break
    case 'boardDepth':localDepth(q,sub,value);break
    case 'plinth':setPlinth(q,a,value);break
    case 'supports':setSupport(q,a,value);break
    case 'rows':resizeRows(q,value);break
    case 'band':resizeBand(q,+a,value);break
    case 'bays':resizeBays(q,value);break
    case 'shelves':resizeColumn(q,+a,value);break
    case 'thickness':localThickness(q,sub,value);break
    case 'board':moveBoard(q,sub,value);break
    case 'uniformWidth':(q.rows?q.rows.bands[+a]:q).widths=[];break
    case 'uniformHeight':(q.rows||q.bays[+a]).levels=[];break
    case 'shelfLoad':{
      const owner=q.rows||q.bays[+a]
      const row=owner.loads??=[]
      while(row.length<=+b)row.push(null)
      row[+b]=value
      while(row.at(-1)===null)row.pop()
      if(!row.length)delete owner.loads
      break
    }
    case 'box':q.bays[+a].drawers[b]=value;if(b==='height')delete q.bays[+a].sideHeights;break
    // Il colore del foglio appartiene al materiale di prima: un altro materiale è un altro foglio.
    case 'mat':if(value!==q.mat)delete q.sheetTint;q.mat=value;q.grain=mats[value][2];break
    case 'backMode':editBack(q,value);break
    case 'back':q.back=value;delete q.backEnd;break
    case 'smart':changeGroup(q,+a,sub.slice(a.length+1),value);break
    case 'rear':changeRear(q,sub,value);break
    case 'pose':
      if(value==='varied')break
      for(const b of q.bays)b.fronts={...(b.fronts||frontDefaults()),door:value,drawer:value}
      break
    case 'grip':chooseGrip(q,value);break
    case 'sliding':
      q.sliding={...trackDefaults(),...q.sliding,[a]:value}
      if(a==='count')q.sliding.active=value===1?0:1
      break
    case 'volume':case 'table':{
      const name=q.name
      changeFamily(q,field,value)
      q.name=name
      break
    }
    case 'mitre':q.mitres=value?[...new Set([...(q.mitres||[]),sub])]:(q.mitres||[]).filter(x=>x!==sub);break
    case 'domino':
      if(a==='machine')switchDomino(q.domino,value)
      else q.domino[a]=value
      break
    default:
      if(a)q[key][a]=value
      else q[key]=value
  }
  if(q.mitres?.length){
    const available=new Set(mitreOptions(q).map(o=>o.key))
    q.mitres=q.mitres.filter(k=>available.has(k))
  }
  if(q.smartBack&&['rows','bays','shelves','band'].includes(key))retainBackCells(q)
  if(!dominoMode(q.backMode))delete q.backEnd
}
