import {round,fmt} from './misure.js'
import {bayFrame,bayTitle,spreadHeight,spreadWidth} from './struttura.js'
import {spaceBounds,spaceName} from './spazi.js'
import {addRoute,routeDepth} from './cave.js'

export const smartGroups=p=>p.smartBack?.groups??(p.smartBack?[{...p.smartBack,kind:p.smartBack.manual?'manual':'domino',
  t:p.back,inset:p.backInset||0}]:[])
export const groupFor=(p,key)=>smartGroups(p).find(g=>!g.cells||g.cells.includes(key))
export const setback=g=>g.kind==='groove'?round(g.groove.offset+g.t+g.groove.clearance+g.groove.relief):round(g.inset+g.t)
export const maxSetback=p=>Math.max(0,...smartGroups(p).map(setback))
const faces=['dx','sx','sopra','sotto']
export function setSmart(p,groups){
  if(!groups.length){
    delete p.smartBack
    p.back=0;p.backMode='applied'
    delete p.backInset
    return
  }
  p.smartBack={groups}
  p.backMode='dominoInner'
  p.back=groups[0].t
  p.backInset=groups[0].inset||0
  delete p.backEnd
}

// Chiave geometrica colonna.fila a partire da sinistra e dal basso.
// Con ripiani passanti un cambio di larghezza o di numero di vani nella
// fila inferiore non deve spostare la selezione di quelle superiori.
export const cellKey=(p,i,j=0)=>{
  const f=bayFrame(p,i)
  return p.rows?(f.column+1)+'.'+(f.row+1):(i+1)+'.'+(j+1)
}
export function openingDepth(p,i,j,minimum){
  if(!p.smartBack)return minimum
  const g=groupFor(p,cellKey(p,i,j))
  return round(minimum+maxSetback(p)-(g?setback(g):0))
}
export function backCells(p){
  const widths=p.rows?p.rows.bands.flatMap(b=>spreadWidth(p,b.count,b)):spreadWidth(p,p.bays.length)
  let x=p.t
  return p.bays.flatMap((b,i)=>{
    const f=bayFrame(p,i),levels=spreadHeight(p,b),right=round(x+widths[i])
    const cells=Array.from({length:b.n+1},(_,j)=>{
      const {low:y,high}=spaceBounds(p,levels,j,j,i)
      const shelf=k=>'R'+(p.rows?1:i+1)+'.'+k,level=p.rows?f.row:j
      return {i,j,key:cellKey(p,i,j),lane:p.rows?f.row:i,step:p.rows?f.column:j,
        label:bayTitle(p,i)+(b.n?' · '+spaceName(j,b.n):''),x,y,right,high,
        edges:[f.first?'F1':'D'+i,f.last?'F2':'D'+(i+1),level?shelf(level):'B1',
          level===(p.rows?p.rows.bands.length-1:b.n)?'C1':shelf(level+1)]}
    })
    x=f.last?p.t:round(right+f.rightT)
    return cells
  })
}
export function readSmart(p,range){
  if(p.backMode!=='dominoInner'||!p.back||p.family||p.builtin)throw Error('La schiena smart richiede una scocca con schiena interna.')
  if(!p.fixed&&p.bays.some(b=>b.n))throw Error('Per fissare le schiene ai ripiani scegli ripiani fissi.')
  const cells=backCells(p),valid=new Set(cells.map(c=>c.key)),used=new Set()
  const checkCells=s=>{
    if(s.cells===undefined){
      if((p.smartBack.groups?.length||1)>1)throw Error('Assegna gli spazi a ciascun gruppo di schiene.')
      return {}
    }
    if(!Array.isArray(s.cells)||!s.cells.length||s.cells.length>valid.size||s.cells.some(k=>!valid.has(k)))
      throw Error('Scegli uno o più spazi esistenti per la schiena smart.')
    for(const key of s.cells){
      if(used.has(key))throw Error('Uno spazio è assegnato a più gruppi di schiene.')
      used.add(key)
    }
    return {cells:s.cells.slice()}
  }
  const groups=smartGroups(p)
  if(!Array.isArray(groups)||!groups.length||groups.length>cells.length)throw Error('Controlla i gruppi della schiena smart.')
  const result=groups.map((s,i)=>{
    if(!s||!['cells','auto'].includes(s.layout)||!['domino','groove','manual'].includes(s.kind))
      throw Error('Controlla la composizione della schiena smart.')
    const row={layout:s.layout,kind:s.kind,t:s.t,...checkCells(s)}
    range(s.t,1,50,'Spessore della schiena del gruppo '+(i+1))
    if(s.kind==='groove'){
      const g=s.groove
      if(!g)throw Error('Specifica le quote della scanalatura.')
      for(const [key,min,max,title] of [['depth',1,40,'Profondità della cava'],['offset',1,500,'Lembo posteriore'],['play',0,15,'Gioco sul formato'],
        ['clearance',0,5,'Gioco sullo spessore'],['bit',.1,50,'Diametro fresa'],['relief',0,100,'Distacco dei ripiani']])range(g[key],min,max,title,.01)
      if(g.depth<=g.play||g.bit>s.t+g.clearance)throw Error('Verifica il gioco sul formato e il diametro della fresa per la schiena '+(i+1)+'.')
      row.groove=Object.fromEntries(['depth','offset','play','clearance','bit','relief'].map(k=>[k,g[k]]))
    }else{
      range(s.inset,0,1800,'Rientro della schiena')
      row.inset=s.inset
    }
    return row
  })
  if(p.smartBack.groups)return {groups:result}
  return {layout:result[0].layout,...checkLegacy(result[0]),...(p.smartBack.manual?{manual:true}:{})}
}
const checkLegacy=g=>g.cells?{cells:g.cells}:{}
export function stockForBack(p,id='S1',t=p.back){
  const s=p.stock
  const first=p.finishes?.S1,f=p.finishes?.[id]??(first?.offer?.t===t?first:null),board=f?.offer||s
  const w=round(board.w-2*s.trim),h=round(board.h-2*s.trim)
  const kerf=s.saw==='dewalt'?s.dewalt:s.tsc
  return {w,h,kerf,grain:f?.grain??p.grain}
}
function fit(stock,w,h){
  const clear=v=>Math.abs(v)<1e-7||v>=stock.kerf-1e-7
  const fits=(a,b)=>clear(stock.w-a)&&clear(stock.h-b)
  const a=Math.max(w,h),b=Math.min(w,h)
  return a>0&&b>0&&(fits(a,b)||!stock.grain&&fits(b,a))
}
function rectangle(cells){
  const a=cells[0],b=cells.at(-1)
  return {x:a.x,y:a.y,w:round(b.right-a.x),h:round(b.high-a.y),
    edges:[a.edges[0],b.edges[1],a.edges[2],b.edges[3]],cells:cells.map(c=>c.key)}
}
function format(p,group,id,rect){
  const {x,y,w,h,edges}=rect
  const g=group.groove
  const depths=edges.map((edge,i)=>g?routeDepth(p,id,edge,faces[i],g.depth):0)
  const [l,r,b,t]=depths.map(d=>round(d-(g?g.play/2:0)))
  if(g&&depths.some(d=>d<=g.play))throw Error(id+' · La profondità della cava deve superare il gioco sul formato.')
  return {x:round(x-l),y:round(y-b),w:round(w+l+r),h:round(h+b+t),depths}
}
function planPanels(p,cells,group,first){
  const chosen=new Set(group.cells??cells.map(c=>c.key))
  const separate=group.layout==='cells'
  const lanes=[]
  for(const c of cells)(lanes[c.lane]??=[]).push(c)
  const panels=[]
  // Una parete interna si può accorciare soltanto per tutta la sua luce.
  // Unisco file/colonne intere, oppure celle consecutive fra gli stessi
  // due appoggi. Mai una tacca implicita in un ripiano o un montante.
  const fits=selection=>{
    const id='S'+(first+panels.length),stock=stockForBack(p,id,group.t)
    const {w,h}=format(p,group,id,rectangle(selection))
    return fit(stock,w,h)
  }
  for(let k=0;k<lanes.length;){
    const row=lanes[k]
    let group=[]
    if(!separate&&row.every(c=>chosen.has(c.key))&&fits(row)){
      group=row.slice()
      while(++k<lanes.length&&lanes[k].every(c=>chosen.has(c.key))&&fits([...group,...lanes[k]]))group.push(...lanes[k])
      panels.push(rectangle(group))
      continue
    }
    for(const c of row){
      const take=chosen.has(c.key)
      if(group.length&&(!take||separate||!fits([...group,c]))){
        panels.push(rectangle(group))
        group=[]
      }
      if(take)group.push(c)
    }
    if(group.length)panels.push(rectangle(group))
    k++
  }
  return panels
}

export function planSmart(p){
  const cells=backCells(p),issues=[],panels=[]
  const groups=smartGroups(p)
  for(const [index,group] of groups.entries()){
    for(const rect of planPanels(p,cells,group,panels.length+1)){
      const id='S'+(panels.length+1),stock=stockForBack(p,id,group.t)
      const size=format(p,group,id,rect)
      if(!fit(stock,size.w,size.h)){
        const name=cells.find(c=>c.key===rect.cells[0]).label
        issues.push(id+' · '+name+' · '+fmt(size.w)+' × '+fmt(size.h)+' mm oltre il formato utile '+fmt(stock.w)+' × '+fmt(stock.h)+
          ' mm. Manca un appoggio per la giunta. Aggiungi un ripiano fisso, un divisorio o scegli un foglio più grande.')
      }
      panels.push({...rect,...size,id,index,kind:group.kind,t:group.t,stock,opening:rect})
    }
  }
  const area=round(panels.reduce((v,r)=>v+r.w*r.h,0)),full=round((p.w-2*p.t)*(p.h-p.base-2*p.t))
  return {panels,issues,area,full,covered:panels.reduce((v,r)=>v+r.cells.length,0),total:cells.length}
}
export function buildSmart(p,parts,connections,D,add){
  const smart=planSmart(p),links=[],groups=smartGroups(p)
  const members=parts.filter(o=>o.role==='shelf'||o.role==='divider')
  const short=new Map(),byId=new Map(parts.map(o=>[o.id,o]))
  for(const panel of smart.panels){
    const {x,y,w,h,id,t,index,edges,opening}=panel,group=groups[index],g=group.groove
    const z=round(-D+(g?g.offset+g.clearance/2:group.inset))
    const label={groove:'in scanalatura',domino:'con DOMINO',manual:'interna'}[group.kind]
    const back=add(id,'Schiena '+id+' '+label,'back',x,y,z,w,h,t,w>h?'P':'F')
    back.backGroup=index
    back.backKind=group.kind
    if(group.kind==='domino')for(const edge of edges)links.push([id,edge])
    for(const o of members){
      const r=opening
      if(o.xyz[0]<r.x-.001||o.xyz[1]<r.y-.001||o.xyz[0]+o.size[0]>r.x+r.w+.001||o.xyz[1]+o.size[1]>r.y+r.h+.001)continue
      short.set(o.id,setback(group))
      if(group.kind==='domino')links.push([o.id,id])
    }
  }
  for(const o of members){
    const at=round(-D+(short.get(o.id)||0))
    o.size[2]=o.b=round(o.size[2]+o.xyz[2]-at)
    o.xyz[2]=at
  }
  for(const {x,y,w,h,t,id,index,edges,depths} of smart.panels){
    const g=groups[index].groove
    if(!g)continue
    edges.forEach((edge,k)=>{
      const o=byId.get(edge),axis=k<2?1:0
      const from=Math.max(0,(k<2?y:x)-o.xyz[axis])
      const to=Math.min(o.size[axis],(k<2?y+h:x+w)-o.xyz[axis])
      addRoute(o,id,'back',faces[k],g.offset,round(g.clearance+t),depths[k],from,to-from,g.bit)
    })
  }
  for(const j of connections)j.length=Math.min(byId.get(j.edge).size[2],byId.get(j.face).size[2])
  smart.links=links
  return smart
}
export function smartCaption(m){
  const s=m.smart
  return s.panels.length+(s.panels.length===1?' pannello':' pannelli')+' · '+s.covered+' spazi su '+s.total+' · '+fmt(s.area/1e6)+' m²'
}
