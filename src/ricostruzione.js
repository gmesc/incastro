import {newProject,design,widthsOf,levelsOf,round} from './mobile.js'
import {plinthDefaults} from './rinforzi.js'

const deci=x=>Math.round(x*10)/10
const same=(x,y)=>Math.abs(x-y)<=.012
const equal=(a,b)=>a.length===b.length&&a.every((x,i)=>same(x,b[i]))
const fits=(o,r,z)=>equal(o.size,r.size)&&equal(o.xyz,[r.lo[0],r.lo[1],r.lo[2]-z])
function check(ok,reason){
  if(!ok)throw Error(reason||'La geometria non coincide con una scocca parametrica di Incastro.')
}
const by=k=>(a,b)=>a.lo[k]-b.lo[k]

function rebuildBase(p,sides,flat,front,D){
  const atFloor=o=>same(o.lo[1],0)&&same(o.hi[1],p.base)
  const rails=flat.filter(atFloor).sort((a,b)=>b.hi[2]-a.hi[2])
  if(rails.length===1){
    const sidesH=sides.filter(atFloor)
    check(p.floorSides?!sidesH.length:sidesH.length===2,'Per lo zoccolo a H servono due appoggi laterali.')
    const first=sidesH[0],last=sidesH[1]
    p.plinth={...plinthDefaults(),rails:1,...(p.floorSides?{}:{
      front:deci(front-first.hi[2]),rear:deci(first.lo[2]-front+D),
      left:deci(first.lo[0]),right:deci(p.w-last.hi[0])
    })}
    return
  }
  check(rails.length>=2&&rails.length<=6,'Per ricostruire lo zoccolo servono da due a sei fasce lunghe.')
  const first=rails[0],last=rails.at(-1)
  const z=plinthDefaults()
  z.rails=rails.length
  z.front=deci(front-first.hi[2])
  z.rear=deci(last.lo[2]-front+D)
  if(!p.floorSides){
    z.left=deci(first.lo[0])
    z.right=deci(p.w-first.hi[0])
  }
  if(!z.front&&!z.rear&&(p.floorSides||!z.left&&!z.right))z.mode='flush'
  // Ogni asse può contenere un pezzo per fila. Il riscontro finale
  // verifica anche le posizioni dei tratti alternati e le spalle laterali.
  const feet=sides.filter(atFloor)
  const members=p.floorSides?feet:feet.slice(1,-1)
  if(members.length){
    const centers=[...new Set(members.map(o=>round((o.lo[0]+o.hi[0])/2)))]
    p.supports={mode:'manual',count:centers.length,centers}
    if(members.length!==centers.length*(rails.length-1))
      z.short=members.every(o=>same(o.hi[2],first.lo[2]))?'front':
        members.every(o=>same(o.lo[2],last.hi[2]))?'rear':'alternate'
  }
  const defaults=plinthDefaults()
  if(Object.keys(z).some(k=>z[k]!==defaults[k]))p.plinth=z
}

// Proponi un progetto solo se è possibile rigenerare tutti i pezzi. Gli
// identificatori vengono assegnati per posizione, senza leggere i nomi OBJ.
// Il verso della vena, la ferramenta e l'utensile non sono proprietà della mesh.
export function reconstruct(panels,size,source=newProject()){
  try{
    check(panels.length>=4,'Per ricostruire il mobile servono almeno due fianchi, cielo e fondo.')
    const [w,h,d]=size.map(deci)
    const sides=panels.filter(r=>r.axis===0).sort(by(0))
    const horizontals=panels.filter(r=>r.axis===1).sort(by(1))
    const flat=panels.filter(r=>r.axis===2)
    const bottom=horizontals[0],top=horizontals.at(-1)
    const uprights=sides.filter(o=>o.hi[1]>(bottom?.lo[1]||0)+.012)
    const left=uprights[0],right=uprights.at(-1)
    check(left&&right!==left&&top&&bottom!==top&&same(left.lo[0],0)&&same(right.hi[0],w),
      'Controlla fronte e verticale. Servono due fianchi esterni con cielo e fondo orizzontali.')
    const base=deci(bottom.lo[1]),t=deci(left.t),front=left.hi[2],D=left.size[2]
    const topFit=same(top.lo[0],0)?'cover':'between'
    const bottomFit=same(bottom.lo[0],0)?'cover':'between'
    // Un fondo rialzato con entrambi i fianchi a quota zero identifica lo
    // zoccolo integrato. Il confronto finale verifica anche i due traversi.
    const floorSides=base>0&&bottomFit==='between'&&same(left.lo[1],0)&&same(right.lo[1],0)
    const body=panels.filter(r=>r.hi[1]>base+.012)
    const dividers=uprights.slice(1,-1)
    const walls=[left,...dividers,right]
    const doors=flat.filter(r=>body.includes(r)&&same(r.lo[2],front))
    const backs=flat.filter(r=>body.includes(r)&&!doors.includes(r))
    check(backs.length<=1,'Più pannelli sul retro o davanti. Verifica il verso del fronte e le ante.')
    const back=deci(backs[0]?.t||0)
    const gap=doors.length?deci(doors[0].lo[1]-base):2
    const caps=[left,right,top,bottom]
    const grooves=caps.map(r=>r.features.find(o=>o.type==='groove'))
    const grooved=grooves.some(Boolean)
    check(panels.every(o=>o.features.length===(grooved&&caps.includes(o)?1:0)),
      'Fori, asole o scavi fuori dalla scocca standard. Usa la distinta dei grezzi e conserva il modello originale.')
    const groove={...source.groove}
    if(grooved){
      check(back&&grooves.every(Boolean),'Servono quattro cave e una schiena inserita per ricostruire la scanalatura.')
      const g=grooves[0]
      Object.assign(groove,{offset:deci(g.offset),depth:deci(g.depth),clearance:Math.round((g.width-back)*100)/100,
        play:deci(w-2*t+2*g.depth-backs[0].size[0])})
      const inside=dividers[0]||horizontals[1]!==top&&horizontals[1]
      if(inside)groove.relief=deci(D-g.offset-g.width-inside.size[2])
      check(groove.bit<=g.width+.001,'La fresa impostata è più larga della cava rilevata. Aggiorna il diametro in Fresatura.')
    }
    const bays=[],widths=[],plays=[]
    const shelves=horizontals.slice(1,-1)
    for(let i=1;i<walls.length;i++){
      const start=walls[i-1].hi[0],end=walls[i].lo[0]
      const inBay=r=>(r.lo[0]+r.hi[0])/2>start&&(r.lo[0]+r.hi[0])/2<end
      const rows=shelves.filter(inBay)
      for(const r of rows)plays.push(r.lo[0]-start,end-r.hi[0])
      widths.push(deci(end-start))
      bays.push({n:rows.length,doors:doors.filter(inBay).length,levels:rows.map(r=>deci(r.lo[1]-base-t))})
    }
    const fixed=plays.every(v=>same(v,0))
    check(fixed||plays.every(v=>same(v,1)),
      'Giochi dei ripiani diversi dai due schemi disponibili, 0 o 1 mm per lato.')
    const p={...structuredClone(source),name:'Mobile importato',w,h,d,t,topFit,bottomFit,base,floorSides,back,
      backMode:grooved?'groove':'applied',groove,method:'none',fixed,gap,bays,widths:[]}
    if(!equal(widths,widthsOf(p)))p.widths=widths.slice(0,-1)
    for(const b of bays)if(equal(b.levels,levelsOf(p,{...b,levels:[]})))b.levels=[]
    // Ricava soltanto le quote osservabili. Il modello non dice se il
    // progettista intendesse ridistribuire i supporti cambiando larghezza.
    delete p.plinth
    delete p.handle;delete p.recess;delete p.sliding
    delete p.supports
    delete p.hanging
    if(base)rebuildBase(p,sides,flat,front,D)
    const m=design(p),free=new Set(panels),labels=new Map()
    check(m.parts.length===panels.length,'Il numero di pannelli differisce da quello del modello ricostruito.')
    let error=0
    for(const o of m.parts){
      const r=panels.find(x=>free.has(x)&&fits(o,x,front))
      check(r,'Il pezzo '+o.id+' non coincide con la geometria importata. Controlla orientamento, spessori e giochi.')
      if(o.groove){
        const g=r.features[0],side={sx:-1,dx:1,sopra:1,sotto:-1}[o.groove.face]
        check(g?.type==='groove'&&g.axis===r.axis&&g.sign===side&&g.cross===2&&
          same(g.width,m.groove.width)&&same(g.depth,m.groove.depth)&&same(g.offset,m.groove.offset),
          'Le sezioni delle quattro cave non coincidono tra loro.')
      }
      for(let k=0;k<3;k++)error=Math.max(error,Math.abs(o.size[k]-r.size[k]),Math.abs(o.xyz[k]-r.lo[k]+(k===2?front:0)))
      labels.set(r,{id:o.id,name:o.name,role:o.role,a:o.a,b:o.b,t:o.t,order:labels.size})
      free.delete(r)
    }
    check(!free.size)
    return {project:p,labels,error:round(error)}
  }catch(e){return {reason:e.message}}
}
