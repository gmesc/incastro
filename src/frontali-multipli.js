// Frontali su più spazi con una sola conferma. Logica pura: il file non
// prende campi nuovi, la scelta vive nell'interfaccia e il risultato si
// scrive negli stessi campi di «Frontale per spazio».
// Nell'app il vano è la colonna fra due divisori, lo spazio è la luce fra due
// ripiani dentro il vano. Ante e cassetti stanno nello spazio: l'unità di
// scelta è la terna modulo, vano, spazio.
import {design,readProject,innerDepth} from './mobile.js'
import {readKitchen,assemble,moduleCode} from './cucina.js'
import {projectUnit} from './decisioni.js'
import {placeHardware} from './scelta-ferramenta.js'
import {frontLinks,frontChanges} from './riferimenti-pezzi.js'
import {checkNote} from './compatibilita.js'
import {drawerLimit} from './scelta-spazi.js'
import {selectionState} from './gruppi-frontali.js'
import {finishFronts,editableFronts} from './frontali-composizione.js'
import {keepShell,settle,measureMode} from './percorso-composizione.js'
import {openingDepth} from './schiene-smart.js'
import {spaceBounds,spaceName,zoneAt,doorHand} from './spazi.js'
import {bayTitle} from './struttura.js'
import {frontDefaults,projection} from './posa.js'
import {round,fmt} from './misure.js'

export const spotKey=o=>o.unit+'.'+o.bay+'.'+o.space
export const frontWords={open:'Aperto',single:'Anta singola',double:'Anta doppia',drawers:'Cassetti'}
// Perché un modulo non prende frontali per spazio: la frase continua «M03 …».
export const lockReason=q=>q.sliding?'ha le ante scorrevoli':q.builtin?'è un modulo a incasso':q.family?'non ha frontali per spazio':''

// Tutti gli spazi del progetto in prospetto: millimetri da sinistra e da terra,
// `z` sulla bocca del vano per il contorno nel modello. `rear` segna la fila
// posteriore, girata; `lock` il modulo intero che non prende frontali per spazio.
export function spaceTargets(ctx){
  const list=[]
  for(const u of ctx.units){
    const rear=u.side==='rear',lock=lockReason(u.q)
    if(lock){list.push({unit:u.index,lock,rear,x:u.x,y:u.y,w:u.q.w,h:round(u.top-u.y)});continue}
    const z=ctx.combined?u.z+u.q.d-projection(u.q)-ctx.view.d:0,deep=innerDepth(u.q)
    u.model.openings.forEach(({x,width,ys},bay)=>{
      for(let space=0;space<=u.q.bays[bay].n;space++){
        const {low,high}=spaceBounds(u.q,ys,space,space,bay)
        list.push({unit:u.index,bay,space,key:spotKey({unit:u.index,bay,space}),rear,x:round(u.x+x),y:round(u.y+low),z,w:width,h:round(high-low),
          depth:openingDepth(u.q,bay,space,deep)})
      }
    })
  }
  return list
}
// La cassa di ogni modulo in prospetto, dal fondo al cielo: fa da sfondo alle caselle degli spazi.
export const unitBoxes=ctx=>ctx.units.map(u=>({unit:u.index,id:u.id,rear:u.side==='rear',lock:lockReason(u.q),
  x:u.x,y:round(u.y+(u.q.base||0)),w:u.q.w,h:round(u.top-u.y-(u.q.base||0))}))
// Stessa luce, stessa altezza e stessa profondità utile dello spazio di partenza, al millimetro:
// meno di mezzo millimetro di scarto, così il decimo di resto di una divisione non separa due spazi uguali.
const alike=(a,b)=>['w','h','depth'].every(k=>Math.abs(a[k]-b[k])<.5)
export function sameAs(targets,ref){
  const mine=targets.find(t=>!t.lock&&t.key===spotKey(ref))
  return mine?targets.filter(t=>!t.lock&&alike(t,mine)):[]
}
// Gli spazi di una scelta: questo vano, gli uguali a questo, tutto il mobile
// (o il modulo), tutta la composizione, quelli spuntati sul disegno.
export function scopeTargets(targets,scope,ref,picked=new Set()){
  const free=targets.filter(t=>!t.lock)
  switch(scope){
    case 'same':return sameAs(free,ref)
    case 'unit':return free.filter(t=>t.unit===ref.unit)
    case 'all':return free
    case 'pick':return free.filter(t=>picked.has(t.key))
  }
  return free.filter(t=>t.unit===ref.unit&&t.bay===ref.bay)
}
// «M02 · Vano 1 · tra i ripiani 1 e 2». Nei ripiani passanti il vano ha uno spazio solo.
export function spotName(file,o){
  const q=projectUnit(file,o.unit),n=q.bays[o.bay]?.n||0,space=spaceName(o.space,n)
  return (file.modules?moduleCode(o.unit)+' · ':'')+bayTitle(q,o.bay)+(n?' · '+space[0].toLowerCase()+space.slice(1):'')
}
const grouped=targets=>{
  const units=new Map()
  for(const t of targets){
    if(!units.has(t.unit))units.set(t.unit,new Map())
    const bays=units.get(t.unit)
    if(!bays.has(t.bay))bays.set(t.bay,{bay:t.bay,spaces:[]})
    if(!bays.get(t.bay).spaces.includes(t.space))bays.get(t.bay).spaces.push(t.space)
  }
  return [...units].map(([unit,bays])=>({unit,groups:[...bays.values()]}))
}
// Che cosa c'è ora negli spazi scelti: un valore solo quando è uguale per tutti.
// `count` è il numero di cassetti delle pile già presenti, `varied` dice che non è lo stesso ovunque.
export function manyState(file,targets){
  const counts=new Set()
  const rows=grouped(targets).flatMap(({unit,groups})=>{
    const q=projectUnit(file,unit)
    if(!editableFronts(q))return []
    return groups.filter(g=>q.bays[g.bay]).map(g=>{
      const b=q.bays[g.bay],spaces=g.spaces.filter(j=>j<=b.n)
      for(const j of spaces)if(zoneAt(b,j)?.count)counts.add(zoneAt(b,j).count)
      return selectionState(b,spaces)
    })
  })
  const same=list=>list.length&&list.every(v=>v!=null&&v===list[0])?list[0]:null
  const joined=rows.filter(s=>s.adjacent)
  return {front:same(rows.map(s=>s.front)),count:counts.size===1?[...counts][0]:null,varied:counts.size>1,hand:same(rows.map(s=>s.hand)),covers:null,
    adjacent:joined.length>0,layout:same(joined.map(s=>s.layout)),runs:rows.flatMap(s=>s.runs)}
}
// «Come ora»: chi ha già guide o cerniere le tiene. Un vano che non ne ha prende
// quelle del vano di partenza, o del primo vano che le ha: stesse guide e stessa
// cassa, stesse cerniere, e la stessa riga d'acquisto dello Shop.
export function donorOf(file,ref,type){
  const has=b=>type==='guide'?!!b.drawers:!!b.hinge
  const units=file.modules?file.modules.map(a=>a.q):[file],first=(list,i)=>[...(list[i]?[i]:[]),...list.map((_,k)=>k).filter(k=>k!==i)]
  for(const unit of first(units,ref.unit)){
    const q=units[unit]
    if(!editableFronts(q))continue
    for(const bay of first(q.bays,unit===ref.unit?ref.bay:-1))if(has(q.bays[bay]))
      return {unit,bay,source:q.bays[bay],row:q.fittings?.find(f=>f.byProfile===true&&f.kind===type&&f.target==='vano'+(bay+1))}
  }
  return null
}
// Numero di cassetti, quote dei frontali e mano dell'anta restano del vano che riceve.
// Senza una posa scelta vale quella per cui la ferramenta è fatta, come quando si sceglie un profilo.
function inherit(q,bay,donor,type,pose){
  const next=structuredClone(q),b=next.bays[bay],target='vano'+(bay+1)
  if(type==='guide'){
    const {count,heights,covers}=b.drawers
    b.drawers={...structuredClone(donor.source.drawers),count,heights,...(covers?{covers}:{})}
    if(!covers)delete b.drawers.covers
  }else{
    b.hinge={...structuredClone(donor.source.hinge),centers:[],hand:doorHand(b)}
    delete b.hand
  }
  const mount=(type==='guide'?b.drawers:b.hinge).spec?.mount
  if(mount&&!pose)(b.fronts??=frontDefaults())[type==='guide'?'drawer':'door']=mount
  if(donor.row&&!next.fittings?.some(f=>f.target===target&&f.id===donor.row.id))(next.fittings??=[]).push({...structuredClone(donor.row),target})
  return readProject(next)
}
const issuesOf=m=>[...(m.hardwareIssues||[]),...(m.recessIssues||[]),...(m.fitIssues||[])]
// Ciò che ferma uno spazio: le forature sospese e, come in «Questo vano», i limiti che la ferramenta in gioco dichiara
// (larghezza, portata, spessori, gioco, corsa). Un limite superato si riconosce dal vano e dal limite, non dalla misura,
// che cambia con il numero di cassetti: quello che c'era già non è colpa di questa applicazione.
const troubles=(m,type)=>[...issuesOf(m).map(text=>({key:text,text})),
  ...(type?(m.compatibility||[]).filter(c=>c.state==='warn'&&c.type===type&&!c.placement).map(c=>({key:[c.bay,c.type,c.title,c.limit].join('|'),text:checkNote(c)})):[])]
// Finiture, colori dati a mano e dettagli seguono i frontali rinumerati ed escono con quelli sostituiti,
// come quando il frontale si cambia da un solo spazio: un colore rimasto senza pezzo non torna fuori più tardi.
function relink(was,now,bay){
  if(now===was||!frontChanges(was,now,bay).size)return now
  const next=structuredClone(now)
  frontLinks(was,next,bay)
  return readProject(next)
}
// Un pannello in comune chiede casse uguali: i frontali nuovi partono a filo.
function flush(q){
  const next=structuredClone(q)
  for(const b of next.bays){
    b.fronts={...frontDefaults(),...b.fronts}
    if(!b.drawers)b.fronts.drawer='inset'
    if(!b.doors)b.fronts.door='inset'
  }
  return next
}

// Applica lo stesso frontale a tutti gli spazi indicati e dice, spazio per
// spazio, com'è andata: `ok`, oppure `skip` con il motivo. Uno spazio che non
// può riceverlo non ferma gli altri: il mobile si prova intero, poi vano per
// vano, poi spazio per spazio. Il file di ingresso non viene toccato.
// `opts` sono quelle di `placeHardware`; in più `inherit` con `ref` per «Come ora» della ferramenta
// e `keepCount` per «Come ora» dei cassetti: le pile che ci sono restano, le nuove prendono il numero del vano di partenza.
// `env.ctx` è il contesto del file di partenza, `env.mode(i)` il riferimento delle misure del modulo.
export function applyFronts(file,targets,opts,env={}){
  if(!targets.length)throw Error('Seleziona almeno uno spazio.')
  if(!Object.hasOwn(frontWords,opts.front))throw Error('Scegli il tipo di frontale.')
  const {ctx,mode=i=>measureMode(projectUnit(file,i))}=env
  const whole=!!file.modules,drawers=opts.front==='drawers',doors=opts.front==='single'||opts.front==='double'
  const type=drawers?'guide':doors?'hinge':'',like=type?donorOf(file,opts.ref||targets[0],type):null,donor=opts.inherit?like:null
  const keep=drawers&&!!opts.keepCount,count=keep?like?.source.drawers.count||1:opts.count||1
  const other=!!(opts.article||opts.profile||opts.pose)
  const out=new Map(),say=(unit,bay,space,state,why='')=>out.set(spotKey({unit,bay,space}),{unit,bay,space,state,...(why?{why}:{})})
  let draft=file
  // Nella composizione ogni modulo cambiato entra da solo: così uno rifiutato non trascina gli altri.
  const changes=[]
  function join(from,c){
    const trial=structuredClone(from)
    trial.modules[c.unit].q=structuredClone(c.q)
    return readKitchen(ctx?settle(trial,c.before,c.unit,ctx):trial)
  }
  for(const {unit,groups} of grouped(targets)){
    const before=projectUnit(file,unit),name=whole?moduleCode(unit)+' ':'Il mobile '
    const mark=(bay,space,state,why)=>say(unit,bay,space,state,why)
    if(!before?.bays||!editableFronts(before)){
      for(const g of groups)for(const j of g.spaces)mark(g.bay,j,'skip',before?.bays?name+lockReason(before)+'.':'Modulo non trovato.')
      continue
    }
    const real=groups.map(g=>{
      const b=before.bays[g.bay],spaces=g.spaces.filter(j=>b&&Number.isInteger(j)&&j>=0&&j<=b.n)
      for(const j of g.spaces)if(!spaces.includes(j))mark(g.bay,j,'skip','Questo spazio non c’è più.')
      // Cassetti e separatore verticale non convivono nello stesso spazio.
      const free=spaces.filter(j=>{
        if(drawers&&b.partitions?.some(s=>s.space===j)){
          mark(g.bay,j,'skip','C’è un separatore verticale: toglilo in Interni › Separatori dentro il vano.')
          return false
        }
        const accessory=before.details?.find(d=>d.target==='V'+(g.bay+1)+'.'+(j+1))
        if(accessory&&drawers&&!zoneAt(b,j)?.count){
          mark(g.bay,j,'skip','Accessorio in '+accessory.target+' · verifica l’ingombro prima di aggiungere cassetti.')
          return false
        }
        return true
      })
      return {bay:g.bay,spaces:free.sort((a,b)=>a-b)}
    }).filter(g=>g.spaces.length)
    const start=whole&&file.sharedPanels?flush(before):before
    // Gli avvisi già presenti non sono colpa di questa applicazione.
    const known=new Set(troubles(ctx?.units?.[unit]?.q===before?ctx.units[unit].model:design(before),type).map(t=>t.key))
    const own=b=>drawers?!!b.drawers:!!b.doors
    function attempt(q,list,known){
      let next=q
      const placed=[]
      try{
        for(const g of list){
          const was=next,b=next.bays[g.bay],given=donor&&!own(b)
          // «Come ora»: una pila che c'è già resta com'è, con il suo numero di cassetti.
          const have=keep?g.spaces.filter(j=>zoneAt(b,j)?.count):[],fresh=g.spaces.filter(j=>!have.includes(j))
          if(fresh.length)next=placeHardware(next,g.bay,fresh,{...opts,count})
          if(have.length&&other)next=placeHardware(next,g.bay,have,{...opts,count,keepFronts:true})
          if(given&&fresh.length)next=inherit(next,g.bay,donor,type,opts.pose)
          next=relink(was,next,g.bay)
          placed.push({bay:g.bay,spaces:fresh})
        }
      }catch(e){return {why:e.message}}
      // La pila entra in altezza ma non lascia posto alla guida: si dice di quale spazio.
      if(drawers&&!opts.keepFronts){
        const tight=placed.flatMap(g=>g.spaces.flatMap(space=>{
          const max=drawerLimit(next,g.bay,space),asked=zoneAt(next.bays[g.bay],space)?.count||0
          return max<asked?[{bay:g.bay,space,max,asked}]:[]
        }))
        if(tight.some(o=>!o.max)){
          // Nemmeno un cassetto: se è la guida a non stare in profondità (lunghezza o arretramento) il motivo è quello del modello, non la luce.
          let m={}
          try{m=design(next)}catch{}
          for(const o of tight){
            const here=s=>s.bay===o.bay&&s.space===o.space,spot=o.max?null:m.hardwareSpots?.find(s=>s.reason==='guide'&&['r.length','r.setback'].includes(s.field)&&here(s))
            if(spot)o.why='La guida da '+fmt(m.drawers.find(here)?.length??0)+' mm non sta in profondità. '+spot.msg
          }
        }
        if(tight.length)return {tight}
      }
      const found=troubles(design(next),type),fresh=found.find(t=>!known.has(t.key))
      return fresh?{why:fresh.text}:{q:next,known:new Set(found.map(t=>t.key))}
    }
    const limitWhy=o=>o.max?(o.max===1?'Entra al massimo 1 cassetto':'Entrano al massimo '+o.max+' cassetti')+': '+(keep?'il vano di partenza ne ha ':'ne hai chiesti ')+o.asked+'.':
      o.why||'Luce insufficiente per la guida e i giochi del cassetto.'
    function reason(q,bay,space,raw){
      if(!drawers||opts.keepFronts)return raw
      let max
      try{max=drawerLimit(q,bay,space)}catch{return raw}
      return max<count?limitWhy({max,asked:count}):raw
    }
    function place(q,list,known){
      if(!list.length)return {q,known}
      const r=attempt(q,list,known)
      if(r.tight){
        for(const o of r.tight)mark(o.bay,o.space,'skip',limitWhy(o))
        return place(q,list.map(g=>({bay:g.bay,spaces:g.spaces.filter(j=>!r.tight.some(o=>o.bay===g.bay&&o.space===j))})).filter(g=>g.spaces.length),known)
      }
      if(r.q){
        for(const g of list)for(const j of g.spaces)mark(g.bay,j,'ok')
        return r
      }
      const [g]=list
      // Un'anta unica su più spazi non si divide: o entra intera, o il vano resta com'è.
      const parts=list.length>1?list.map(g=>[g]):g.spaces.length>1&&!(doors&&opts.layout!=='separate')?g.spaces.map(j=>[{bay:g.bay,spaces:[j]}]):null
      if(!parts){
        for(const j of g.spaces)mark(g.bay,j,'skip',reason(q,g.bay,j,r.why))
        return {q,known}
      }
      for(const part of parts)({q,known}=place(q,part,known))
      return {q,known}
    }
    const {q}=place(start,real,known)
    if(q===start)continue
    if(!whole){draft=q;continue}
    // Il modulo entra nella composizione con le finiture ereditate e la cassa ferma.
    const next=finishFronts(before,q)
    keepShell(next,before,mode(unit))
    changes.push({unit,before,q:next,refuse:why=>{for(const g of real)for(const j of g.spaces)if(out.get(spotKey({unit,bay:g.bay,space:j}))?.state==='ok')mark(g.bay,j,'skip',why)}})
  }
  if(changes.length){
    // La composizione si prova montata, come alla conferma. Se non regge, i moduli entrano uno alla volta e chi viene rifiutato resta com'era, con il motivo.
    try{
      draft=changes.reduce(join,file)
      assemble(draft)
    }catch{
      draft=file
      for(const c of changes){
        try{
          const trial=join(draft,c)
          assemble(trial)
          draft=trial
        }catch(e){c.refuse(e.message)}
      }
    }
  }
  const rows=targets.map(t=>out.get(spotKey(t))).filter((o,i,list)=>o&&list.indexOf(o)===i)
  const done=rows.filter(o=>o.state==='ok'),depth=[]
  for(const i of new Set(done.map(o=>o.unit))){
    const before=projectUnit(file,i),after=projectUnit(draft,i)
    if(before.smartBack||after.smartBack)continue
    const a=innerDepth(before),b=innerDepth(after)
    if(a===b)continue
    const count=after.bays.length,back=after.backMode==='dominoInner'&&after.backInset
    depth.push((whole?moduleCode(i)+' · ':'')+'Profondità interna '+fmt(a)+' → '+fmt(b)+' mm '+(count===1?'nel vano':'in tutti i '+count+' vani')+'.'+
      (back?' Il rientro resta a '+fmt(back)+' mm.':''))
  }
  return {file:draft,out:rows,done,skipped:rows.filter(o=>o.state==='skip'),depthNote:depth.join(' ')}
}
