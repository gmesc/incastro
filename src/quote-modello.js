import {round,fmt} from './misure.js'
import {boardSlot,localDepth,changePartition} from './interni.js'
import {widthControl,changeWidth} from './battuta.js'
import {sideHeight} from './spazi.js'
import {localThickness,moveBoard,rowLevels,shelfT} from './struttura.js'
import {discardCorrections} from './cave.js'
import {setBaseHeight} from './rinforzi.js'
import {projection} from './posa.js'
import {mitreOptions} from './coste.js'
import {underTop} from './composizione.js'
import {design} from './mobile.js'
import {readKitchen,previewAssembly,followStack} from './cucina.js'

export const singleUnit=(q,model)=>({q,model,index:0,id:'',x:0,y:0})
export const worldId=(u,id)=>u.shared?.[id]||(u.id?u.id+'-'+id:id)
const tenth=x=>Math.round(x*10)/10
const card=(key,label,value,axis,limits,more={})=>({key,label,value:round(value),axis,min:limits[0],max:limits[1],...more})
export const directionTitle={depth:'Profondità',level:'Quota dal fondo',thick:'Spessore',left:'Luce a sinistra',
  rise:'Quota da terra',side:'Altezza sponde',boxDepth:'Profondità cassetto',w:'Larghezza',h:'Altezza totale',d:'Profondità totale',base:'Altezza zoccolo',back:'Spessore schiena',
  doorWidth:'Larghezza anta',frontT:'Spessore ante',drawerFrontT:'Spessore frontali',t:'Spessore cassa'}
const mm=v=>fmt(v)+' mm'
const allDepth=o=>o.maxDepth??o.size[2]
const board=o=>o.role==='shelf'||o.role==='divider'
const sameBay=(p,i)=>o=>o.role==='shelf'&&(p.rows||o.id.startsWith('R'+(i+1)+'.'))
const atFront=o=>round(-o.xyz[2]-o.size[2])
const recess=o=>atFront(o)?'Rientro '+mm(atFront(o)):'A filo della cassa'

// Ogni freccia ha un parametro di progetto. I limiti geometrici sono
// suggerimenti per il gesto. Il validatore controlla anche ante, guide e giunti.
export function dimensions(u,id,{locked=false,mode='shell',supports=[]}={}){
  const {q:p,model:m}=u,o=m.parts.find(o=>o.id===id)
  if(!o)return []
  const list=[],add=(...args)=>list.push({...card(...args),id})
  if(board(o)&&!p.builtin){
    const {owner,index:k,key,bay:i}=boardSlot(p,id),shelf=o.role==='shelf'
    const siblings=shelf?m.parts.filter(sameBay(p,i)).map(o=>o.id):[]
    const max=allDepth(o)
    add('depth','Profondità',o.size[2],2,[40,max],{
      groupMax:siblings.length?Math.min(...m.parts.filter(sameBay(p,i)).map(allDepth)):max,
      auto:!!owner[key]?.[k],reset:'Segui il vano',group:siblings.length>1?siblings:null,
      scope:p.rows?'Tutti i passanti':'Tutti i ripiani del vano '+(i+1),
      note:recess(o),snaps:m.parts.filter(board).map(o=>o.size[2])
    })
    if(shelf){
      const ys=p.rows?rowLevels(p):m.openings[i].ys
      const min=k?ys[k-1]+shelfT(p,owner,k-1)+40:40
      const limit=(ys[k+1]??m.H)-o.t-40
      add('level','Dal fondo',ys[k],1,[round(min),round(limit)],{note:'Da sopra il fondo a sotto il ripiano',
        snaps:m.parts.filter(a=>a.role==='shelf'&&a!==o).map(a=>round(a.xyz[1]-p.t-p.base))})
    }else{
      const width=m.openings[i].width,both=round(width+m.openings[i+1].width)
      add('left','A sinistra',width,0,[100,round(both-100)],{note:'Luce a destra · '+mm(both-width),snaps:[tenth(both/2)]})
    }
    const explicit=owner[shelf?'shelfT':'dividerT']?.[k]
    add('thick','Spessore',o.t,shelf?1:0,[4,50],{auto:!!explicit,reset:'Come la cassa',snaps:[p.t],note:'Spessore cassa · '+mm(p.t)})
  }else if(o.role==='partition'){
    const s=p.bays[o.bay].partitions.find(s=>s.space===o.space)
    const {width,x}=m.openings[o.bay],left=round(o.xyz[0]-x),limit=width-o.t
    add('depth','Profondità',o.size[2],2,[40,allDepth(o)],{auto:!!s.depth,reset:'Automatico',note:recess(o)})
    add('left','A sinistra',left,0,[20,round(limit-20)],{auto:!!s.left,reset:'Centra',snaps:[tenth(limit/2)],note:'Luce a destra · '+mm(limit-left)})
    add('thick','Spessore',o.t,0,[4,50],{auto:!!s.t,reset:'Come la cassa',snaps:[p.t],note:'Spessore cassa · '+mm(p.t)})
  }else if(o.drawer&&!p.builtin){
    const d=m.drawers.find(d=>d.code===o.drawer)
    if(!d)return []
    const b=p.bays[d.bay],r=b.drawers,sides=m.drawers.filter(a=>a.bay===d.bay)
    const local=b.sideHeights?.some(h=>h.space===d.space&&h.index===d.index)
    const ids=d=>[d.left,d.right,d.back,d.inner]
    add('side','Altezza sponde',d.sideH,1,[10,d.maxSide],{groupMax:Math.min(...sides.map(a=>a.maxSide)),target:o.role==='drawerSide'?id:d.right,ids:ids(d),
      group:sides.length>1?sides.flatMap(ids):null,scope:'Tutti i cassetti del vano '+(d.bay+1),
      auto:!!(local||sides.length===1&&r.height),reset:sides.length>1?'Segui il vano':'Automatica',snaps:sides.map(a=>a.sideH),
      note:'Frontale invariato · max '+mm(d.maxSide)})
    add('boxDepth','Profondità',d.boxD,2,[10,Math.min(...sides.map(a=>a.maxDepth))],{target:d.right,ids:sides.flatMap(ids),
      auto:!!r.depth,reset:'Automatica',note:'Tutti i cassetti del vano '+(d.bay+1)})
    if(o.role==='drawerFace')add('drawerFrontT','Frontale',o.t,2,[4,50],{shellDepth:!!u.id&&mode==='shell',note:'Tutti i frontali dei cassetti',auto:!!p.drawerFrontT,reset:'Come le ante'})
  }else if(o.role==='door'&&!p.builtin&&!p.sliding){
    const width=widthControl(p,o,m.parts)
    if(width)add('doorWidth','Larghezza',o.size[0],0,[width.min,width.max],width)
    add('frontT','Spessore',o.t,2,[4,50],{shellDepth:!!u.id&&mode==='shell',note:'Tutte le ante del mobile',auto:!!p.frontT,reset:'Come la cassa'})
  }else if(o.role==='back'&&!p.smartBack&&!p.builtin){
    add('back','Spessore',p.back,2,[.1,50],{note:'Sul retro della cassa'})
  }else if(['base','side','top','bottom','tabletop','wall','lid','leg'].includes(o.role)){
    const shell=u.id&&mode==='shell'
    const sizes={
      w:['Larghezza',p.w,0,[200,6000]],
      h:['Altezza',p.h-(shell?p.base:0),1,[200-(shell?p.base:0),4000-(shell?p.base:0)]],
      d:['Profondità',p.d-(shell?projection(p):0),2,[100-(shell?projection(p):0),1800-(shell?projection(p):0)]]
    }
    const lock=locked||(u.id?mode==='outer':p.keepHeight)
    if(o.role==='base'&&!p.builtin&&!p.details?.some(d=>d.id==='casters')){
      add('base','Zoccolo',p.base,1,[25,400],{note:lock?'Altezza totale fissa · '+mm(p.h):'Cassa fissa · '+mm(p.h-p.base),lock:!!lock})
    }
    const order=o.role==='base'?[]:o.role==='side'||o.role==='leg'?['h','d','w']:['w','d','h']
    for(const k of order){
      if(k==='h'&&locked)continue
      const name=k==='w'?'Larghezza':k==='h'?'Altezza':'Profondità'
      add(k,...sizes[k],{shell:!!shell,note:name+(shell?' della cassa':' totale')+(u.id?' · '+u.id:'')})
    }
    if(!p.family&&!p.builtin&&['side','top','bottom'].includes(o.role)){
      const ids=m.parts.filter(o=>['side','top','bottom','base','divider','shelf','partition','rearDivider','rearShelf'].includes(o.role)&&o.t===p.t).map(o=>o.id)
      add('t','Spessore',p.t,o.role==='side'?0:1,[8,50],{ids,shellDepth:!!shell,note:'Spessore cassa · restano le eccezioni locali'})
    }
    if(u.id&&!u.wall&&!locked&&!p.base&&!p.builtin&&order.length){
      add('rise','Da terra',u.y,1,[0,5000],{note:'Dal pavimento alla base di '+u.id,snaps:[0,...supports]})
    }
  }
  return list
}

function checked(d,value,all,reset){
  const max=all&&d.groupMax||d.max
  if(!reset&&(!Number.isFinite(value)||value<d.min-.0001||value>max+.0001))throw Error('Inserisci da '+fmt(d.min)+' a '+mm(max)+'.')
  if(!reset&&Math.abs(value-tenth(value))>.0001)throw Error('Usa un solo decimale in millimetri.')
  return reset?0:value
}
export function editDimension(u,d,value,all=false,reset=false){
  const {model:m}=u,q=structuredClone(u.q)
  const o=m.parts.find(a=>a.id===d.id)
  if(!o)throw Error('Seleziona un pannello del modello.')
  const v=checked(d,value,all,reset)
  discardCorrections(q,board(o)||o.role==='partition'?'board':d.key)
  if(o.role==='partition'){
    const key={thick:'t',left:'left',depth:'depth'}[d.key]
    changePartition(q,o.bay,o.space,{[key]:v})
  }else switch(d.key){
    case 'doorWidth':changeWidth(q,o,v);break
    case 'depth':for(const id of all&&d.group?d.group:[o.id])localDepth(q,id,v);break
    case 'level':case 'left':moveBoard(q,o.id,v);break
    case 'thick':localThickness(q,o.id,v);break
    case 'side':{
      const item=m.drawers.find(a=>a.code===o.drawer),b=q.bays[item.bay]
      // Con una sola cassa il valore resta accessibile anche nell'editor di posa.
      sideHeight(b,item.space,item.index,v,all||!d.group)
      break
    }
    case 'boxDepth':q.bays[o.bay].drawers.depth=v;break
    case 'base':
      setBaseHeight(q,v,d.lock)
      if(!d.lock&&u.id)q.h=round(u.q.h-u.q.base+v)
      if(q.mitres){const valid=new Set(mitreOptions(q).map(o=>o.key));q.mitres=q.mitres.filter(k=>valid.has(k))}
      break
    case 't':
      q.t=v
      if(d.shellDepth)q.d=round(u.q.d-projection(u.q)+projection(q))
      break
    case 'frontT':case 'drawerFrontT':
      if(v)q[d.key]=v;else delete q[d.key]
      if(d.shellDepth)q.d=round(u.q.d-projection(u.q)+projection(q))
      break
    case 'w':case 'h':case 'd':case 'back':q[d.key]=round(v+(d.shell?(d.key==='h'?q.base:d.key==='d'?projection(q):0):0));break
    default:throw Error('Quota non disponibile.')
  }
  return q
}

export function editContext(source,index=0,mode='shell'){
  const unit=source.units[index],locked=!!source.file.island?.finishedHeight&&underTop(unit)
  const supports=unit.id?source.units.filter(x=>x!==unit&&x.y<unit.y&&x.x<unit.end&&x.end>unit.x&&
    x.z<unit.z+unit.q.d&&x.z+x.q.d>unit.z).map(x=>round(x.top-(source.file.sharedPanels?unit.q.t:0))):[]
  return {source,unit,options:{locked,mode,supports}}
}
export function trialDimension(context,d,value,all=false,reset=false){
  if(d.key!=='rise')return dimensionDraft(context,editDimension(context.unit,d,value,all,reset))
  const {source,unit}=context
  const next=structuredClone(source.file)
  next.modules[unit.index].rise=checked(d,value,false,false)
  return assemblyDraft(source,unit.index,next)
}
export function dimensionDraft({source,unit},q){
  if(!unit.id)return {unit:singleUnit(q,design(q)),file:q}
  const index=unit.index,next=structuredClone(source.file)
  next.modules[index].q=q
  return assemblyDraft(source,index,next)
}
export function assemblyDraft(source,index,next){
  return fileDraft(source,index,followStack(next,source,index))
}
// Il file contiene già le quote dei moduli in appoggio.
export function fileDraft(source,index,next){
  const file=readKitchen(next)
  const result=previewAssembly(file)
  const conflict=result.conflicts.find(s=>!source.conflicts.includes(s))
  if(conflict)throw Error(conflict)
  return {file,result,unit:result.units[index]}
}
export function liftNote(context,draft){
  const {source,unit}=context
  const delta=round(draft.unit.q.h-unit.q.h)
  const lifted=draft.result?.units.filter(u=>u.index!==unit.index&&u.y!==source.units[u.index].y)
  const rise=lifted?.length?round(lifted[0].y-source.units[lifted[0].index].y):0
  return lifted?.length?lifted.map(u=>u.id).join(', ')+' · '+(rise>0?'+':'')+mm(rise):
    delta?'Altezza totale · '+mm(draft.unit.q.h):''
}

// Le estremità sono punti fisici in coordinate della scena, compresi
// la rotazione dei moduli posteriori e il movimento delle sponde.
export function dimensionSpan(u,m,d){
  const id=worldId(u,d.target||d.id),o=m.parts.find(o=>o.id===id)
  if(!o)return
  const axis=d.axis,reverse=o.turned&&axis!==1,sign=reverse?-1:1
  const [x,y,z]=o.xyz,[w,h,depth]=o.size
  const start=[x+w/2,y+h/2,z+(o.turned?0:depth)]
  start[axis]=o.xyz[axis]+(reverse?o.size[axis]:0)
  if(axis===2){
    start[0]=x+w/2
    if(o.role==='shelf')start[1]=y+h
    if(o.role==='divider'||o.role==='partition')start[0]=x+w
  }
  if(d.key==='level'||d.key==='left')start[axis]-=sign*d.value
  if(d.key==='rise')start[1]=0
  if(d.key==='w')start[0]=u.x+(reverse?u.q.w:0)
  if(d.key==='h')start[1]=u.y+(d.shell?u.q.base:0)
  if(d.key==='d'){
    const local=u.model.parts.find(a=>a.id===d.id)
    const front=(reverse?z+depth:z)-sign*local.xyz[2]
    start[2]=front-sign*(u.q.d-projection(u.q))
  }
  const end=start.slice()
  end[axis]+=d.value*sign
  if(d.key==='doorWidth'&&d.right)return {start:end,end:start,id,o,axis}
  if(d.key==='boxDepth'){
    const front=o.xyz[axis]+(reverse?0:o.size[axis])
    start[axis]=front;end[axis]=front-sign*d.value
  }
  return {start,end,id,o,axis}
}
