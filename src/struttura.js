import {reindexZones} from './zone-colore.js'
import {retainBackCells} from './assegnazioni.js'
import {round} from './misure.js'

// Un valore assente o zero segue lo spessore della scocca anche dopo
// un cambio di materiale. Un valore esplicito appartiene al singolo pezzo.
export const shelfT=(p,b,j)=>b.shelfT?.[j]||p.t
export const dividerT=(p,j,band=p)=>band.dividerT?.[j]||p.t
export function checkThickness(list,n,label,range){
  if(list===undefined)return
  if(!Array.isArray(list)||list.length>n)throw Error('Controlla gli spessori dei '+label+'.')
  for(const t of list)if(t!==0)range(t,4,50,'Spessore dei '+label)
}
export function setThickness(owner,key,index,value){
  const ts=[...(owner[key]||[])]
  while(ts.length<=index)ts.push(0)
  ts[index]=value
  while(ts.length&&ts.at(-1)===0)ts.pop()
  if(ts.length)owner[key]=ts
  else delete owner[key]
}
export function trimDepth(owner,key,n){
  if(!owner[key])return
  const list=owner[key].slice(0,n)
  while(list.length&&!list.at(-1))list.pop()
  if(list.length)owner[key]=list
  else delete owner[key]
}
export function netWidth(p,count,band=p){
  let w=p.w-2*p.t
  for(let j=0;j<count-1;j++)w-=dividerT(p,j,band)
  return Math.round(w*10)
}
export function spreadWidth(p,n,band=p){
  const total=netWidth(p,n,band)
  if(band.widths?.length){
    const rows=band.widths.map(v=>Math.round(v*10))
    return [...rows,total-rows.reduce((sum,v)=>sum+v,0)].map(v=>v/10)
  }
  return Array.from({length:n},(_,i)=>(Math.round(total*(i+1)/n)-Math.round(total*i/n))/10)
}
export function spreadHeight(p,b,n=b.n){
  if(b.levels.length===n)return b.levels.slice()
  const ts=Array.from({length:n},(_,k)=>Math.round(shelfT(p,b,k)*10))
  const free=Math.round((p.h-p.base-2*p.t)*10)-ts.reduce((a,t)=>a+t,0)
  let below=0
  return ts.map((t,i)=>{
    const level=b.levels[i]??(below+Math.round(free*(i+1)/(n+1)))/10
    below+=t
    return level
  })
}
export function bayFrame(p,i){
  if(p.rows){
    const {bands}=p.rows,levels=rowLevels(p)
    let start=0
    for(const [row,b] of bands.entries()){
      const column=i-start
      if(column>=b.count){start+=b.count;continue}
      const last=column===b.count-1,floor=row===0,ceiling=row===levels.length
      const bottomT=floor?p.t:shelfT(p,p.rows,row-1),topT=ceiling?p.t:shelfT(p,p.rows,row)
      return {row,column,start,first:!column,last,low:round(p.base+p.t+(floor?0:levels[row-1]+bottomT)),
        high:round(ceiling?p.h-p.t:p.base+p.t+levels[row]),bottomT,topT,floor,ceiling,
        leftT:column?dividerT(p,column-1,b):p.t,rightT:last?p.t:dividerT(p,column,b)}
    }
    throw Error('Vano fuori dalle file del mobile.')
  }
  const last=i===p.bays.length-1
  return {first:!i,last,leftT:i?dividerT(p,i-1):p.t,rightT:last?p.t:dividerT(p,i),
    low:round(p.base+p.t),high:round(p.h-p.t),floor:true,ceiling:true,bottomT:p.t,topT:p.t}
}
export const rowLevels=p=>spreadHeight(p,p.rows,p.rows.bands.length-1)
export function aboveShelf(p,id){
  const [x,y]=id.slice(1).split('.').map(Number)
  return p.rows?{bay:p.rows.bands.slice(0,y).reduce((n,b)=>n+b.count,0),space:0}:{bay:x-1,space:y}
}
export function bayTitle(p,i){
  if(!p.rows)return 'Vano '+(i+1)
  const {row,column}=bayFrame(p,i)
  return 'Fila '+(row+1)+' · vano '+(column+1)
}
export function checkRows(p,range){
  const r=p.rows
  const check=(ok,reason)=>{if(!ok)throw Error(reason)}
  check(!p.family&&!p.builtin&&p.fixed&&!p.widths?.length&&!p.dividerT,'I ripiani passanti richiedono una scocca con ripiani fissi e divisori per fila.')
  check(r&&Array.isArray(r.bands)&&r.bands.length>=1&&r.bands.length<=13,'Scegli fino a 12 ripiani passanti.')
  const n=r.bands.length-1
  check(Array.isArray(r.levels)&&(!r.levels.length||r.levels.length===n),'Controlla il numero di quote dei ripiani passanti.')
  checkThickness(r.shelfT,n,'ripiani passanti',range)
  if(r.loads!==undefined){
    check(Array.isArray(r.loads)&&r.loads.length<=n,'Controlla i carichi dei ripiani passanti.')
    for(const kg of r.loads)if(kg!==null)range(kg,0,1000,'Carico del ripiano',.1,'kg')
  }
  let count=0
  for(const [i,band] of r.bands.entries()){
    range(band?.count,1,6,'Vani sulla fila '+(i+1),1)
    checkThickness(band.dividerT,band.count-1,'divisori',range)
    check(Array.isArray(band.widths)&&(!band.widths.length||band.widths.length===band.count-1),'Controlla il numero di larghezze sulla fila '+(i+1)+'.')
    for(const x of band.widths)range(x,100,p.w,'Larghezza sulla fila '+(i+1))
    check(spreadWidth(p,band.count,band).every(w=>w>=100),'Fila '+(i+1)+' troppo stretta. Lascia almeno 100 mm per ogni vano.')
    count+=band.count
  }
  check(count===p.bays.length&&p.bays.every(b=>b?.n===0),'Controlla i vani di ciascuna fila. I ripiani devono essere passanti.')
  let prev=0
  for(const [i,y] of [...rowLevels(p),round(p.h-p.base-2*p.t)].entries()){
    range(y,0,4000,'Quota del ripiano passante')
    check(round(y-prev)>=40,'Fila '+(i+1)+' troppo bassa. Lascia almeno 40 mm di luce o ridistribuisci i ripiani.')
    prev=y+shelfT(p,r,i)
  }
}
export function copyRows(r){
  return {levels:r.levels.slice(),...(r.shelfDepth?{shelfDepth:r.shelfDepth.slice()}:{}),...(r.shelfT?{shelfT:r.shelfT.slice()}:{}),...(r.loads?{loads:r.loads.slice()}:{}),
    bands:r.bands.map(b=>({count:b.count,widths:b.widths.slice(),...(b.dividerDepth?{dividerDepth:b.dividerDepth.slice()}:{}),...(b.dividerT?{dividerT:b.dividerT.slice()}:{})}))}
}
export function localThickness(p,id,value){
  const [i,j]=id.slice(1).split('.').map(x=>Number(x)-1)
  if(id.startsWith('R'))return setThickness(p.rows||p.bays[i],'shelfT',j,value)
  const frame=bayFrame(p,i)
  if(frame.last)throw Error('Divisorio assente.')
  setThickness(p.rows?p.rows.bands[frame.row]:p,'dividerT',p.rows?frame.column:i,value)
}

// I divisori corti terminano sulle due facce dei piani adiacenti. I codici
// seguono il vano a sinistra del divisorio e il ripiano dal basso.
export function buildRows(p,ctx){
  const {top,bottom,left,right,link,horizontal,vertical,track,innerD,widths,openings}=ctx
  const floors=[bottom]
  for(const [j,level] of rowLevels(p).entries()){
    const y=round(p.base+p.t+level),t=shelfT(p,p.rows,j)
    const shelf=horizontal('R1.'+(j+1),'Ripiano passante '+(j+1),'shelf',p.t,y,-innerD,p.w-p.t*2,t,innerD-track)
    floors.push(shelf)
    link(shelf,'sx',left,'dx',y+t/2-left.xyz[1])
    link(shelf,'dx',right,'sx',y+t/2-right.xyz[1])
  }
  floors.push(top)
  let x=p.t
  const pairs=[]
  for(let i=0;i<p.bays.length;i++){
    const {row,column,low,high,first,last,rightT:t}=bayFrame(p,i)
    if(first)x=p.t
    const width=widths[i],height=round(high-low),to=round(x+width)
    const L=first?left:pairs.at(-1)[1]
    const R=last?right:vertical('D'+(i+1),'Divisorio '+(column+1)+' · fila '+(row+1),'divider',to,low,-innerD,t,height,innerD-track)
    if(!last){
      link(R,'alto',floors[row+1],'sotto',to+t/2-floors[row+1].xyz[0])
      link(R,'basso',floors[row],'sopra',to+t/2-floors[row].xyz[0])
    }
    pairs.push([L,R])
    openings.push({x,y:low,width,height,ys:[],row,column,left:L.id,right:R.id})
    x=round(to+t)
  }
  return pairs
}

const emptyBay=()=>({n:0,levels:[],doors:0})
const newBand=()=>({count:1,widths:[]})
export function startRows(p,n=2){
  if(!Number.isInteger(n)||n<0||n>12||p.family||p.builtin)throw Error('Scegli una scocca con 0–12 ripiani passanti.')
  p.rows={levels:[],bands:Array.from({length:n+1},newBand)}
  p.bays=Array.from({length:n+1},emptyBay)
  p.widths=[]
  p.fixed=true
  delete p.dividerT
  delete p.dividerDepth
  delete p.matching
  reindex(p,()=>null)
}
function reindex(p,index){
  reindexZones(p,index)
  const mapped=id=>{
    const match=/^(vano|A|D|SV|CF|CS|CD|CI|CB|CR)(\d+)(\.\d+)?$/.exec(id)
    if(!match)return id
    const [,prefix,k,tail]=match,next=index(+k-1)
    if(next==null||prefix==='D'&&bayFrame(p,next).last)return null
    return prefix+(next+1)+(tail||'')
  }
  if(p.fittings)p.fittings=p.fittings.flatMap(row=>{
    const target=mapped(row.target)
    return target?[{...row,target}]:[]
  })
  for(const key of ['finishes','paint'])if(p[key])p[key]=Object.fromEntries(Object.entries(p[key]).map(([id,v])=>[mapped(id),v]).filter(([id])=>id))
  if(p.paint&&!Object.keys(p.paint).length)delete p.paint
  if(p.matching?.ids)p.matching.ids=p.matching.ids.map(mapped).filter(Boolean)
}
export function resizeRows(p,n){
  if(!Number.isInteger(n)||n<0||n>12)throw Error('Scegli da 0 a 12 ripiani passanti.')
  const r=p.rows,old=r.bands.length-1
  if(n===old)return
  if(r.levels.length){
    const last=old?r.levels.at(-1)+shelfT(p,r,old-1)-p.t:-p.t
    r.levels=r.levels.slice(0,n)
    const room=p.h-p.base-2*p.t-last
    for(let i=1;i<=n-old;i++)r.levels.push(round(last+Math.round(room*10*i/(n-old+1))/10))
  }
  trimDepth(r,'shelfDepth',n)
  for(const key of ['shelfT','loads'])if(r[key])r[key]=r[key].slice(0,n)
  r.bands=r.bands.slice(0,n+1)
  while(r.bands.length<n+1)r.bands.push(newBand())
  const count=r.bands.reduce((v,b)=>v+b.count,0)
  p.bays=p.bays.slice(0,count)
  while(p.bays.length<count)p.bays.push(emptyBay())
  reindex(p,i=>i<p.bays.length?i:null)
  retainBackCells(p)
}
export function resizeBand(p,row,n){
  if(!Number.isInteger(n)||n<1||n>6)throw Error('Scegli da 1 a 6 vani nella fila.')
  const bands=p.rows.bands,b=bands[row],before=b.count,delta=n-before
  if(!delta)return
  const start=bands.slice(0,row).reduce((v,r)=>v+r.count,0)
  if(b.dividerT)b.dividerT=b.dividerT.slice(0,n-1)
  trimDepth(b,'dividerDepth',n-1)
  b.count=n
  if(b.widths.length){
    b.widths=b.widths.slice(0,n-1)
    const slots=n-b.widths.length
    const rest=netWidth(p,n,b)-Math.round(b.widths.reduce((a,v)=>a+v,0)*10)
    for(let i=1;i<slots;i++)b.widths.push((Math.round(i*rest/slots)-Math.round((i-1)*rest/slots))/10)
  }
  if(delta>0)p.bays.splice(start+before,0,...Array.from({length:delta},emptyBay))
  else p.bays.splice(start+n,-delta)
  reindex(p,i=>i>=start+before?i+delta:i>=start+n?null:i)
  retainBackCells(p)
}
export function moveBoard(p,id,value){
  const [i,j]=id.slice(1).split('.').map(x=>Number(x)-1)
  if(id.startsWith('R')){
    const b=p.rows||p.bays[i]
    b.levels=p.rows?rowLevels(p):spreadHeight(p,b)
    b.levels[j]=value
  }else{
    const frame=bayFrame(p,i),b=p.rows?p.rows.bands[frame.row]:p
    const widths=spreadWidth(p,p.rows?b.count:p.bays.length,b)
    const k=p.rows?frame.column:i
    widths[k+1]=round(widths[k+1]+widths[k]-value)
    widths[k]=value
    b.widths=widths.slice(0,-1)
  }
}
