// Coordinate di posa in millimetri. X cresce verso destra, Z dal retro al
// fronte. In scena si sottrae la profondità totale solo all'ultimo passaggio.
import {floorCover,coverAlign,coverSplit,coverWide} from './zoccolo-comune.js'
import {round,fmt} from './misure.js'
import {mm} from './incasso.js'
import {readTops} from './piani.js'
import {mats,validTint} from './finiture.js'
import {handleParts} from './maniglie.js'
import {isHanging} from './sospensioni.js'

export const edgeNames={back:'Retro',front:'Fronte',left:'Sinistra',right:'Destra'}
export const coverNames={none:'Nessun coprizoccolo',front:'Solo fronte',sides:'Fronte e risvolti',all:'Perimetro completo'}
export const levelNames={none:'Piano unico',rim:'Bordo rialzato',bar:'Bancone rialzato'}
export const defaultCover=(mode='front')=>({mode,t:12,clear:4,toe:0,toeH:0,mat:'mdf',tint:'#363737'})
export const defaultIsland=()=>({
  left:20,right:20,front:25,back:320,edge:'back',level:'none',
  offset:0,length:0,depth:430,extension:300,height:1080,thick:30,wallT:18,mat:'rovere',
  pitch:600,knee:300,seat:640
})
const has=(list,s,label)=>{
  if(typeof s!=='string'||!Object.hasOwn(list,s))throw Error('Controlla '+label+'.')
  return s
}
const plain=a=>a&&typeof a==='object'&&!Array.isArray(a)
export function readCover(c){
  if(!plain(c)||!validTint(c.tint))throw Error('Controlla il rivestimento dello zoccolo.')
  return {...(c.align!==undefined?{align:has(coverAlign,c.align,'la posa del coprizoccolo')}:{}),
    ...(c.split!==undefined?{split:has(coverSplit,c.split,'la divisione del coprizoccolo')}:{}),toe:mm(c.toe??0,0,500,'Rientro sotto lavastoviglie'),toeH:mm(c.toeH??0,0,400,'Altezza libera sotto lavastoviglie'),mode:has(coverNames,c.mode,'il perimetro dello zoccolo'),t:mm(c.t,3,40,'Spessore rivestimento'),
    clear:mm(c.clear,0,80,'Luce da terra'),mat:has(mats,c.mat,'il materiale del rivestimento'),tint:c.tint,
    ...(c.seat!==undefined?{seat:has({auto:1,ground:1},c.seat,'lo scasso del coprizoccolo')}:{}),
    ...(c.wide!==undefined?{wide:has(Object.fromEntries(coverWide.map(k=>[k,1])),c.wide,'il perimetro dello zoccolo')}:{})}
}
export function readIsland(s){
  if(!plain(s))throw Error('Controlla le sporgenze del piano.')
  const settings={edge:has(edgeNames,s.edge,'il lato di servizio'),level:has(levelNames,s.level,'il secondo livello'),mat:has(mats,s.mat,'il materiale del secondo livello')}
  if(s.finishedHeight!==undefined)settings.finishedHeight=mm(s.finishedHeight,204,1499.9,'Quota finita di PT1')
  for(const [key,min,max,name] of [
    ...Object.entries(edgeNames).map(([k,v])=>[k,0,2500,'Sporgenza · '+v]),
    ['offset',0,12000,'Inizio'],['length',0,12000,'Lunghezza'],['depth',60,2000,'Profondità bancone'],
    ['extension',0,1500,'Sporgenza del bancone'],['height',100,2500,'Quota finita del rialzo'],
    ['thick',8,150,'Spessore secondo piano'],['wallT',6,100,'Spessore parete'],
    ['pitch',250,1800,'Larghezza per posto'],['knee',50,1200,'Profondità libera richiesta'],['seat',200,1500,'Quota seduta']
  ])settings[key]=mm(s[key],min,max,name)
  return settings
}
export function readPosition(a,wall=false){
  const position={}
  if(a.side!=null&&a.side!=='front'&&a.side!=='rear')throw Error('Scegli una fila della composizione.')
  if(a.side==='rear'){
    if(wall||a.q.builtin||isHanging(a.q))throw Error('Disponi gli incassi e i pensili sulla fila frontale.')
    position.side='rear'
  }
  for(const [key,name] of [['rise','Quota da terra'],['out','Distanza dallo schienale comune']]){
    if(a[key]!==undefined){
      const n=mm(a[key],0,5000,name)
      if(n&&((wall||isHanging(a.q))||key==='rise'&&a.q.base))throw Error('Per sollevare un volume togli lo zoccolo. I pensili seguono la quota comune e la parete.')
      if(n)position[key]=n
    }
  }
  return position
}
export function composeOptions(data){
  const extra={}
  if(data.island!==undefined)extra.island=readIsland(data.island)
  if(data.cover!==undefined)extra.cover=readCover(data.cover)
  if(data.jointGap!==undefined)extra.jointGap=mm(data.jointGap,0,2000,'Intercapedine tra le file')
  return extra
}
export const freeBase=a=>!a.y&&a.top<1350&&!a.q.family&&!isHanging(a.q)
export const underTop=a=>!a.wall&&freeBase(a)
export const rear=a=>a.side==='rear'
const max=(items,k)=>Math.max(0,...items.map(k))
export function modulePositions(file,isWall){
  const cursor=new Map()
  const modules=file.modules.map((entry,i)=>{
    const {q,type,space}=entry,wall=isWall(type)||isHanging(q)
    const y=wall?file.level:entry.rise||0
    const line=[wall?'pensili':y,entry.side||'front'].join('-')
    const shared=file.sharedPanels&&cursor.has(line)&&space===0?q.t:0
    const x=round((cursor.get(line)||0)+space-shared),end=round(x+q.w),top=round(y+q.h)
    cursor.set(line,end)
    return {...entry,x,y,end,top,index:i,line,wall}
  })
  const backwards=modules.filter(rear),forwards=modules.filter(a=>!rear(a))
  const behind=max(backwards,a=>a.q.d+(a.out||0))
  const gap=backwards.length&&forwards.length?file.jointGap||0:0
  for(const a of modules)a.z=round(rear(a)?behind-a.q.d-(a.out||0):behind+gap+(a.out||0))
  return modules
}
export function footprint(units){
  const bases=units.filter(underTop)
  if(!bases.length)throw Error('Per collegare il piano serve almeno una base a terra alta meno di 1350 mm.')
  const x=Math.min(...bases.map(a=>a.x)),z=Math.min(...bases.map(a=>a.z))
  return {x,z,w:round(max(bases,a=>a.end)-x),d:round(max(bases,a=>a.z+a.q.d)-z),h:max(bases,a=>a.top)}
}
const extent=(a,j)=>round(a.xyz[j]+a.size[j])
const overlap=(a,b)=>a.xyz.every((v,j)=>Math.min(extent(a,j),extent(b,j))>Math.max(v,b.xyz[j])+.001)
const barExtent=(s,k)=>s?.level==='bar'&&s.edge===k?s.extension:0
// PT1 resta un piano ordinario per dime, distinta, taglio ed esportazione.
// I margini, invece delle vecchie dimensioni del grezzo, ne guidano la posa.
export function frameFor(file,isWall){
  const units=modulePositions(file,isWall),s=file.island,tops=[...(file.tops||[])]
  let dx=0,dz=0,bed
  if(s){
    const t=tops[0]||{mat:'rovere',t:38,cuts:[]}
    // La quota finita include il piano, q.h include già lo zoccolo. I soli
    // appoggi di PT1 diventano dipendenti. Non mutare il progetto in anteprima.
    if(s.finishedHeight!==undefined){
      const h=round(s.finishedHeight-t.t)
      if(h<200||h>=1350||Math.abs(h*10-Math.round(h*10))>1e-6)
        throw Error('Quota finita meno spessore piano deve dare una base da 200 a 1349,9 mm, al decimo.')
      for(const u of units.filter(underTop)){
        if(h===u.q.h)continue
        u.q={...u.q,h}
        u.top=h
      }
    }
    bed=footprint(units)
    dx=round(s.left+barExtent(s,'left'));dz=round(s.back+barExtent(s,'back'))
    tops[0]={...t,x:round(bed.x+barExtent(s,'left')),wall:round(bed.z+barExtent(s,'back')),y:bed.h,
      w:round(bed.w+s.left+s.right),d:round(bed.d+s.front+s.back)}
    for(const a of units){
      a.x=round(a.x+dx);a.end=round(a.end+dx);a.z=round(a.z+dz)
    }
    const first=tops[0],span=['left','right'].includes(s.edge)?first.d:first.w
    if(s.level!=='none'){
      const length=s.length||round(span-s.offset)
      if(length<80||round(length+s.offset)>span)throw Error('Inizio e lunghezza del rialzo devono rientrare nel lato da '+fmt(span)+' mm.')
      if(s.height<=round(first.y+first.t+(s.level==='bar'?s.thick:0)))throw Error('La quota finita deve lasciare spazio per il rialzo sopra il piano.')
      const cross=['left','right'].includes(s.edge)?first.w:first.d
      if(s.wallT>cross||s.level==='bar'&&(s.depth-s.extension<2*s.wallT||s.depth-s.extension>cross||length<=2*s.wallT))
        throw Error('Lascia sul piano un appoggio almeno pari a due spessori del fianco e contenuto nella profondità disponibile.')
    }
  }
  const w=max(units,a=>a.end),d=max(units,a=>a.z+a.q.d),h=max(units,a=>a.top)
  return {units,bed,tops:readTops(tops),w:round(Math.max(w,s?tops[0].x+tops[0].w+barExtent(s,'right'):0)),
    d:round(Math.max(d,s?tops[0].wall+tops[0].d+barExtent(s,'front'):0)),h:Math.max(h,s&&s.level!=='none'?s.height:0)}
}
// Le quote del foro appartengono al piano. Confronta gli appoggi nel suo
// riferimento, anche lungo Z e quando si sposta l'intera fila.
export function checkTopPositions(file,before,isWall){
  if(!before||!file.tops?.some(t=>t.cuts.some(c=>c.checked)))return file
  const old=frameFor(before,isWall),now=frameFor(file,isWall)
  function footprintOf(frame,i){
    const t=frame.tops[i]
    if(!t)return null
    return frame.units.filter(u=>underTop(u)&&u.x<t.x+t.w&&u.end>t.x&&u.z<t.wall+t.d&&u.z+u.q.d>t.wall)
      .map(u=>[u.index,u.type,u.side||'front',round(u.x-t.x),round(u.z-t.wall),u.top,u.q.w,u.q.d,u.q.t])
  }
  for(const [i,t] of file.tops.entries()){
    if(!t.cuts.some(c=>c.checked)||!old.tops[i])continue
    if(JSON.stringify(footprintOf(old,i))!==JSON.stringify(footprintOf(now,i)))
      for(const c of t.cuts)c.checked=false
  }
  return file
}

export function resizeLinked(file,s,t,mat,isWall){
  const next=structuredClone(file),old=next.island
  next.island=readIsland(s)
  const top=next.tops?.[0]||{cuts:[]}
  const bed=footprint(modulePositions(next,isWall))
  const dx=round(s.left-(old?.left??(bed.x-(top.x||0))))
  const dy=round(s.front-(old?.front??((top.d||bed.d)+(top.wall||0)-bed.z-bed.d)))
  next.tops=[{...top,t,mat,cuts:top.cuts.map(c=>({...c,x:round(c.x+dx),y:round(c.y+dy),checked:c.checked&&!dx&&!dy&&top.t===t&&top.mat===mat}))},...(next.tops||[]).slice(1)]
  const frame=frameFor(next,isWall)
  next.tops=frame.tops
  for(const unit of frame.units)next.modules[unit.index].q=unit.q
  const updated=next.tops[0]
  if(['x','wall','y','w','d'].some(k=>top[k]!==updated[k]))for(const c of updated.cuts)c.checked=false
  return next
}
function panel(id,name,role,kind,mat,xyz,size,tint=''){
  const [x,y,z]=size.map(round)
  const [a,b,t]=kind==='H'?[x,z,y]:kind==='T'?[z,y,x]:kind==='V'?[y,z,x]:[x,y,z]
  return {id,name,role,kind,mat,a,b,t,material:mats[mat][0]+(tint?' · '+tint.toUpperCase():''),grain:mats[mat][2],
    ...(tint?{tint}:{}),xyz:xyz.map(round),size:[x,y,z]}
}
function addPiece(o,model,conflicts,extra){
  const crossing=[...model.parts,...model.devices].filter(v=>{
    if(!overlap(v,o))return false
    return !v.toe||extent(o,1)>v.toeH+.001||o.xyz[2]<extent(v,2)-v.toe-.001
  })
  if(crossing.length)conflicts.push(o.id+' interferisce con '+crossing.map(v=>v.id).join(', ')+'. Controlla la posizione dei pezzi comuni.')
  extra.push(o);model.parts.push(o)
}
// Si parte dalle traverse già dimensionate. Con i fianchi a terra
// la fascia resta tra i due fianchi esterni e segue la battuta di Z1.
export function addCover(c,units,model,conflicts){
  const pieces=[]
  if(!c||c.mode==='none')return pieces
  const bases=units.filter(a=>!a.y&&!a.wall&&a.q.base>0)
  if(!bases.length)throw Error('Per il coprizoccolo imposta prima l’altezza dello zoccolo di una base.')
  const H=Math.min(...bases.map(a=>a.q.base)),h=round(H-c.clear),t=c.t
  if(h<10)throw Error('Riduci la luce da terra. Il coprizoccolo deve avere almeno 10 mm di altezza.')
  for(const a of model.devices.filter(o=>o.kind==='dishwasher')){
    if(c.toe&&c.toeH&&c.toe<a.size[2]&&c.toeH<a.size[1]){a.toe=c.toe;a.toeH=c.toeH}
  }
  if(bases.some(b=>b.q.floorSides))return floorCover(c,bases,model,conflicts,panel)
  const box=model.parts.filter(o=>(bases.some(b=>o.module===b.index)||o.id.startsWith('ZC'))&&o.xyz[1]<H&&o.role!=='door')
  if(!box.length)throw Error('Per il rivestimento è necessario almeno un telaio di appoggio.')
  const xmin=Math.min(...box.map(o=>o.xyz[0])),xmax=Math.max(...box.map(o=>extent(o,0)))
  const zmin=Math.min(...box.map(o=>o.xyz[2])),zmax=Math.max(...box.map(o=>extent(o,2)))
  const returns=c.mode!=='front',x=round(xmin-(returns?t:0)),w=round(xmax-xmin+(returns?2*t:0))
  const add=(n,name,kind,X,Z,W,D)=>addPiece(panel('CZ'+n,'Coprizoccolo '+name,'base',kind,c.mat,[X,c.clear,Z],[W,h,D],c.tint),model,conflicts,pieces)
  add(1,'frontale','P',x,zmax,w,t)
  if(returns){
    add(2,'sinistro','T',xmin-t,zmin,t,zmax-zmin)
    add(3,'destro','T',xmax,zmin,t,zmax-zmin)
  }
  if(c.mode==='all')add(4,'posteriore','P',x,zmin-t,w,t)
  if(bases.some(b=>b.q.base!==H))model.fitNotes.push('Coprizoccolo alto '+fmt(h)+' mm. Le basi più alte lasciano una fuga sopra il rivestimento.')
  if(bases.some(b=>b.q.floorSides||b.q.plinth?.mode==='flush'))model.fitNotes.push('Fascia esterna ai fianchi o al telaio a filo. Verifica gli ingombri laterali e il rientro dei piedi.')
  if(bases.some(b=>b.q.builtin?.kind==='dishwasher'))model.fitNotes.push('Coprizoccolo davanti alla lavastoviglie. Verifica la rientranza, la ventilazione e la corsa dello sportello sulla dima del fabbricante.')
  const far=bases.filter(b=>!rear(b)&&!box.some(o=>o.module===b.index&&extent(o,2)===zmax))
  if(far.length)model.fitNotes.push('Prevedi distanziali o clip dietro CZ1 in corrispondenza di '+far.map(b=>b.id).join(', ')+'.')
  return pieces
}

export function coverOverhang(view,parts){
  const left=round(Math.max(0,...parts.map(o=>-o.xyz[0])))
  const right=round(Math.max(0,...parts.map(o=>extent(o,0)-view.w)))
  const back=round(Math.max(0,...parts.map(o=>-o.xyz[2]-view.d)))
  const front=round(Math.max(0,...parts.map(o=>extent(o,2))))
  if(left||right||back||front){
    const w=round(view.w+left+right),d=round(view.d+front+back)
    const sides=Object.entries({left,right,back,front}).filter(([,n])=>n).map(([key,n])=>edgeNames[key]+' '+fmt(n)).join(', ')
    return {left,right,back,front,w,d,text:'Coprizoccolo oltre il limite dei moduli e dei piani. '+sides+' mm. Ingombro completo '+fmt(w)+' × '+fmt(d)+' mm in pianta.'}
  }
}

// Un solo riferimento per i quattro versi. U segue X o Z crescente,
// V parte dal bordo di PT1 e cresce verso il centro del piano.
function along(top,edge){
  const lateral=edge==='left'||edge==='right',flip=edge==='front'||edge==='right'
  const span=top.size[lateral?2:0],width=top.size[lateral?0:2]
  function rect(start,depth,length,cross){
    const at=flip?width-depth-cross:depth
    return lateral?[top.xyz[0]+at,top.xyz[2]+start,cross,length]:[top.xyz[0]+start,top.xyz[2]+at,length,cross]
  }
  function project(o){
    const u=lateral?2:0,v=2-u
    return {a:round(o.xyz[u]-top.xyz[u]),b:round(extent(o,u)-top.xyz[u]),v:round(flip?extent(top,v)-extent(o,v):o.xyz[v]-top.xyz[v])}
  }
  return {lateral,span,width,rect,project}
}
export function addLevel(s,top,model,conflicts){
  const extra=[]
  if(!s||s.level==='none')return extra
  const {lateral,span,rect}=along(top,s.edge)
  const u=s.offset,L=s.length||round(span-u),t=s.wallT,y=extent(top,1)
  const make=(n,name,kind,U,V,W,D,Y,H)=>{
    const [x,z,w,d]=rect(U,V,W,D)
    const part=panel('RL'+n,name,'level',kind,s.mat,[x,Y,z],[w,H,d])
    if(Y===y){
      for(const c of top.cutouts){
        const cut={xyz:[top.xyz[0]+c.x-c.w/2,y,extent(top,2)-c.y-c.d/2],size:[c.w,H,c.d]}
        if(overlap(cut,part)){
          c.checked=false;c.issue='Appoggio '+part.id+' in corrispondenza dello scasso.'
          model.fitIssues.push(c.id+' · '+c.issue)
        }
      }
    }
    addPiece(part,model,conflicts,extra)
  }
  if(s.level==='rim'){
    make(1,'Bordo rialzato · '+edgeNames[s.edge],lateral?'T':'P',u,0,L,t,y,s.height-y)
  }else{
    const run=s.depth-s.extension,height=s.height-s.thick-y
    make(1,'Piano bar', 'H',u,-s.extension,L,s.depth,s.height-s.thick,s.thick)
    // I due fianchi si appoggiano sul piano principale, la fascia verticale
    // corre fra i fianchi sul lato interno. Nessun elemento sospeso nel vuoto.
    for(const [i,k] of [u,u+L-t].entries())
      make(i+2,'Fianco bancone '+(i+1),lateral?'P':'T',k,0,t,run,y,height)
    make(4,'Traversa bancone',lateral?'T':'P',u+t,run-t,L-2*t,t,y,height)
    model.fitNotes.push('Bancone su due fianchi e traversa. Verifica freccia, ancoraggi, stabilità e sbalzo con materiale e carichi reali.')
  }
  return extra
}
function seatSpace(s,top,model){
  const {span,width,project,rect}=along(top,s.edge),bar=s.level==='bar',rim=s.level==='rim'
  const a=bar?s.offset:0,b=bar&&s.length?round(a+s.length):span
  const extension=bar?s.extension:0,under=bar?s.height-s.thick:top.xyz[1]
  const obstacles=[...model.parts,...model.devices,...model.parts.flatMap(handleParts)].filter(o=>o.xyz[1]<under&&extent(o,1)>0&&o!==top)
  const all=obstacles.map(project).filter(o=>o.b>a&&o.a<b)
  if(bar)all.push({a,b,v:0})
  if(rim)all.push({a:s.offset,b:s.length?s.offset+s.length:span,v:0})
  all.sort((u,v)=>u.a-v.a)
  const depthAt=(from,to)=>round(Math.max(0,Math.min(width+extension,...all.filter(o=>o.b>from&&o.a<to).map(o=>o.v+extension))))
  // Calcola i posti su ogni tratto continuo. Due spazi più stretti di
  // un posto non possono essere sommati se tra loro c'è un ostacolo.
  function capacity(extra,visit){
    if(round(width+extension+extra)<s.knee)return 0
    let cursor=a,total=0
    function place(end){
      const length=round(end-cursor)
      if(length<=0)return
      const count=Math.floor((length+.0001)/s.pitch)
      total+=count
      visit?.(cursor,length,count)
    }
    for(const o of all)if(round(o.v+extension+extra)<s.knee){
      place(Math.min(b,o.a));cursor=Math.max(cursor,o.b)
    }
    place(b)
    return total
  }
  return {a,b,bar,rim,rect,extension,under,depthAt,capacity,all,width}
}

// A parità di lunghezza il numero di posti può cambiare solo quando
// lo sbalzo libera l'ostacolo successivo. Cerca la prima soglia utile.
export function seatExtension(s,top,model,places){
  const {a,b,rim,under,capacity,all,width,extension}=seatSpace(s,top,model)
  if(rim||!Number.isInteger(places)||places<1||round(b-a)<round(places*s.pitch))throw Error('Per questi posti serve un lato più lungo.')
  if(under<=s.seat)throw Error('Prima di dimensionare lo sbalzo abbassa la quota della seduta.')
  if(capacity(0)>=places)return 0
  const limits=[...new Set([width,...all.map(o=>o.v)].map(v=>round(s.knee-v-extension)).filter(n=>n>0))].sort((a,b)=>a-b)
  let lo=0,hi=limits.length-1
  while(lo<hi){
    const mid=Math.floor((lo+hi)/2)
    if(capacity(limits[mid])>=places)hi=mid
    else lo=mid+1
  }
  if(!limits.length||capacity(limits[lo])<places)throw Error('Verifica la lunghezza libera sul lato scelto.')
  return limits[lo]
}

export function seating(s,top,model){
  if(!s)return
  const {a,b,bar,rim,rect,extension,under,depthAt,capacity,all,width}=seatSpace(s,top,model)
  const zones=[]
  capacity(0,(cursor,length,count)=>{
    const margin=(length-count*s.pitch)/2
    const boxes=Array.from({length:count},(_,i)=>rect(cursor+margin+i*s.pitch,-extension,s.pitch,s.knee).map(round))
    const clearance=depthAt(round(cursor+margin),round(cursor+length-margin))
    zones.push({start:cursor,length,count,boxes,clearance})
  })
  const gap=round(under-s.seat)
  const count=!rim&&gap>0?zones.reduce((n,z)=>n+z.count,0):0
  const clearance=count?Math.min(...zones.filter(z=>z.count).map(z=>z.clearance)):depthAt(a,b)
  // Minimo incremento geometrico per liberare l'intero lato, includendo
  // maniglie, fianchi e rivestimenti che oltrepassano la sagoma delle casse.
  const extra=round(Math.max(0,s.knee-width-extension,...all.map(o=>s.knee-o.v-extension)))
  const result={edge:s.edge,clearance,extra,zones,span:round(b-a),gap,count,under,pitch:s.pitch,knee:s.knee,seat:s.seat,bar}
  if(!rim&&gap<=0)model.fitIssues.push('La seduta raggiunge o supera l’intradosso del piano. Riduci la quota seduta.')
  if((bar||s[s.edge]>80)&&!count&&!rim)model.fitNotes.push('Nessun posto con il passo e la profondità indicati. Regola lo sbalzo o cambia lato.')
  if(Math.max(...Object.keys(edgeNames).map(k=>s[k]))>80)
    model.fitNotes.push('Le sporgenze del piano sono geometriche. Verifica gli appoggi, il fissaggio e il carico ammesso prima della realizzazione.')
  return result
}
export function seatLabel(seats){
  if(!seats)return ''
  return edgeNames[seats.edge]+' · '+seats.count+(seats.count===1?' posto':' posti')+' da '+fmt(seats.pitch)+' mm · rientro minimo '+fmt(seats.clearance)+' mm · sopra la seduta '+fmt(seats.gap)+' mm'
}
