import {round} from './misure.js'
import {readOrder} from './parco.js'
import {contactRef,structuralPair,editablePair,hasLocal,dominoContacts,noDomino,asRow} from './giunti-locali.js'

export const fasteningModes=[
  ['mixed','M6 + eccentrici Ø15'],['mixedD8','M6 + KV/MSV D8'],
  ['cam34','Solo eccentrici Ø15'],['d8','Solo KV/MSV D8'],
  ['domino','Solo DOMINO'],['manual','Scelta manuale']
]
export const dominoBase=p=>p?.fastening==='domino'
export const automatic=p=>!!p?.fastening&&p.fastening!=='manual'&&!dominoBase(p)
export const dryFit=p=>dominoBase(p)||automatic(p)||hasLocal(p)

// Solo su scelta esplicita, senza riscrivere i progetti alla lettura.
// Le quantità manuali restano salvate per le altre modalità.
export function setFastening(file,value){
  file.fastening=value
  if(dominoBase(file)){
    for(const {q} of file.modules||[{q:file}]){
      if(q.method==='none'&&q.builtin?.kind!=='dishwasher')q.method='domino'
    }
  }
  return file
}
export const connectorOrder=file=>readOrder(dominoBase(file)?{}:file?.order||{})
const festool=p=>p.fastening==='d8'||p.fastening==='mixedD8'
const bolts=p=>p.fastening==='mixed'||p.fastening==='mixedD8'
export const fasteningHelp=p=>dominoBase(p)?
  'Tasselli in legno a secco. Aggiungi i fissaggi in Giunti 3D. Le scelte locali restano attive e le quantità manuali sono sospese.':
  (hasLocal(p)?'Le scelte nel 3D hanno precedenza. ':'')+(!automatic(p)?'Scegli i singoli punti in Giunti 3D o le quantità in Ottimizza per macchina.':
  (bolts(p)?'M6 con barilotto dove c’è accesso. Negli altri punti usa ':'')+
  (festool(p)?'KV sugli angoli e MSV sui lati opposti allineati. DF 500, fresa Ø8 e dima BS-KV D15. Pannelli da 18 a 28 mm.':
    (bolts(p)?'eccentrici':'Eccentrici')+' Ø15 con tirante, centro a 34 mm dalla costa e asse a 9,5 mm dalla faccia.')+
  ' Montaggio a secco. Verifica accessi e dime su un campione.')
export const mechanical=k=>k==='m6'||k==='cam34'
export const fasteningText=plan=>{
  const labels={m6:'M6 con barilotto',cam34:'eccentrici Ø15',kv:'KV D8',msv:'MSV D8',kv32:'KV-LR32',msv32:'MSV-LR32',ev:'SV D14 angolo',fv:'SV D14 piano'}
  const totals=Object.entries(labels).flatMap(([key,label])=>{
    const n=plan?.groups.filter(g=>g.key===key).length
    return n?[n+' × '+label]:[]
  })
  const n=plan?.dominoOnly?.length
  if(n)totals.push(n+(n===1?' giunto':' giunti')+' solo DOMINO')
  return totals.join(' · ')
}
export const dryNote='Montaggio senza colla. I DOMINO in legno allineano i pezzi. Controlla il serraggio, lo squadro e la stabilità sul mobile reale.'
const end=(o,k)=>round(o.xyz[k]+o.size[k])

// Ingombro di approccio lungo l'asse della vite o della chiave. Il
// montaggio avviene al banco prima di montare ante e cassetti.
function accessible(parts,part,point,axis,sign,length,radius){
  const limit=point[axis]+sign*length
  return !parts.some(o=>o!==part&&!o.drawer&&!['door','drawerFace'].includes(o.role)&&
    point.every((x,k)=>k===axis?Math.min(end(o,k),Math.max(x,limit))-Math.max(o.xyz[k],Math.min(x,limit))>.001:
      x+radius>o.xyz[k]+.001&&x-radius<end(o,k)-.001))
}

// Due dime distinte. L'eccentrico è quotato dalla faccia di accesso,
// il barilotto centrato a metà spessore. Il tirante entra dalla costa.
function candidates(pair,parts,key,position,access,pocket){
  const {a,b,c}=pair,{axis,cross,run,sign}=c
  const screw=key==='m6'
  const center=screw?round(50-b.t-4):34
  const height=screw?a.t/2:9.5
  const depth=screw?round(height+7):13.7
  const p=[...c.anchor]
  p[run]=round(p[run]+position*(run===2?-1:1))
  const side=access<0?end(a,cross):a.xyz[cross]
  p[cross]=round(side+access*height)
  const lock=[...p]
  lock[cross]=side
  lock[axis]=round(p[axis]-sign*center)
  if(!accessible(parts,a,lock,cross,-access,75,10))return
  const entry=[...p]
  if(screw){
    entry[axis]=round(p[axis]+sign*b.t)
    if(!accessible(parts,b,entry,axis,sign,130,12))return
  }
  const drill=(o,point,k,s,d,t,job,through=false)=>({
    ...pocket(o,point,k,s,run,d,t,job,{roundHole:true,through}),tool:'drill'
  })
  // Il foro in costa termina all'interno della sede trasversale.
  const bore=drill(a,p,axis,-sign,screw?6.6:8,center,screw?'Passaggio vite M6':'Passaggio tirante')
  const recess=drill(a,lock,cross,access,screw?10:15,depth,screw?'Barilotto M6 centrato':'Eccentrico · 34 +0,5/−0,3')
  const anchor=screw?{...drill(b,entry,axis,-sign,6.6,b.t,'Vite M6 · svaso Ø12 a 90°',true),flare:12}:
    drill(b,entry,axis,sign,5,11.5,'Preforo tirante')
  return [bore,recess,anchor]
}

function *centers(length,margin,fraction=.5){
  if(length<2*margin)return
  const middle=round(Math.max(margin,Math.min(length-margin,length*fraction)))
  for(let delta=0;delta<=Math.max(middle,length-middle)-margin;delta+=5){
    if(middle-delta>=margin)yield round(middle-delta)
    if(delta&&middle+delta<=length-margin)yield round(middle+delta)
  }
  yield margin
  yield round(length-margin)
}

// Anche due montanti che si incontrano ai lati di un ripiano passante
// condividono una sola asola MSV. La luce utile è la loro intersezione.
function opposite(pair,waiting){
  const {a,b,c}=pair
  if(c.sign!==1)return
  for(const otherPair of waiting){
    const {a:other,b:face,c:q}=otherPair
    if(face!==b||q.sign!==-1||q.cross!==c.cross||other.t!==a.t||other.xyz[c.cross]!==a.xyz[c.cross])continue
    const k=c.run,lo=Math.max(a.xyz[k],b.xyz[k],other.xyz[k]),hi=Math.min(end(a,k),end(b,k),end(other,k))
    if(hi<=lo)continue
    const anchor=[...c.anchor]
    anchor[k]=k===2?hi:lo
    return {match:{...pair,other,c:{...c,anchor,length:round(hi-lo)}},otherPair}
  }
}

// Un solo riferimento per ogni contatto. Le due facce di un MSV
// hanno ciascuna un riferimento ma producono un unico kit passante.
export function fastenerPairs(m,across){
  const pairs=new Map(),twins=new Map(),opposites={}
  for(const pair of across)if(editablePair(pair)){
    const ref=contactRef(m,pair.a.id,pair.b.id)
    pairs.set(ref,{...pair,ref})
  }
  for(const pair of pairs.values()){
    const both=opposite(pair,pairs.values())
    if(!both||twins.has(both.otherPair.ref))continue
    const a=pair.ref,b=both.otherPair.ref
    twins.set(a,both.match)
    twins.set(b,both.match)
    opposites[a]=b
    opposites[b]=a
  }
  return {pairs,twins,opposites}
}

export function fastenerPlanner(file,m,across,groups,missing,pocket,candidate,valid,add){
  const {pairs,twins,opposites}=fastenerPairs(m,across)
  const forced=file.fastenerOverrides||{}
  const waiting=new Set(pairs.keys()),dominoOnly=[]
  const wood=dominoBase(file)||Object.values(forced).includes('domino')?dominoContacts(m):null
  const blocked=m.issues[0]||m.hardwareIssues[0]
  const thickness=o=>o.t>=18&&o.t<=28
  function place(pair,key,at=null,fraction=.5,near=false){
    const {a,b,c,other}=pair
    const kv=key==='kv'||key==='msv'
    if(blocked)return blocked
    if(kv&&(!thickness(a)||!thickness(b)||other&&!thickness(other)))return 'KV/MSV D8 richiede pannelli da 18 a 28 mm.'
    if(key==='m6'&&(a.t<18||a.t>28||b.t<16||b.t>28))return 'Per M6 servono 18–28 mm su '+a.id+' e 16–28 mm su '+b.id+'.'
    if(key==='cam34'&&(a.t<16||b.t<14))return 'Per l’eccentrico servono almeno 16 mm su '+a.id+' e 14 mm su '+b.id+'.'
    const preferred=c.cross===0?(/(^|-)F2$/.test(a.id)?1:-1):c.cross===1?(a.role==='bottom'?-1:1):1
    const margin=kv?37:a.role==='base'&&b.role==='base'?12:35
    if(c.length<2*margin)return 'Contatto troppo corto per il margine di '+margin+' mm a ogni estremità.'
    if(at!==null&&(at<margin||at>c.length-margin))return 'Fuori dal tratto utile. Mantieni almeno '+margin+' mm dalle estremità.'
    let room=false
    let positions=at===null?centers(c.length,margin,fraction):[at]
    if(near&&at===null){
      const pegs=m.tenons.filter(t=>{
        const j=m.joints[t.joint]
        return j.face===b.id&&(j.edge===a.id||j.edge===other?.id)
      }).map(t=>(t.point[c.run]-c.anchor[c.run])*(c.run===2?-1:1))
      if(!pegs.length)return 'Nessun DOMINO da affiancare su questo giunto.'
      const score=x=>Math.abs(x-c.length*fraction)*.15+Math.min(...pegs.map(p=>Math.abs(x-p)))
      positions=[...positions].sort((a,b)=>score(a)-score(b))
    }
    for(const pos of positions){
      for(const access of [preferred,-preferred]){
        const holes=kv?candidate(pair,key,pos,0,access):candidates(pair,m.parts,key,pos,access,pocket)
        if(!holes?.length)continue
        if(kv&&[a,other].some((o,i)=>{
          if(!o)return false
          const h=holes[i?4:1]
          return !accessible(m.parts,o,h.point,h.axis,-h.sign,75,10)
        }))continue
        room=true
        if(!holes.every(valid))continue
        add(key,holes)
        return ''
      }
    }
    if(!room)return key==='m6'?'Accesso insufficiente per la testa della vite o per il barilotto.':'Accesso insufficiente per il serraggio.'
    return 'Spazio insufficiente fra le sedi, i bordi o le altre lavorazioni.'
  }
  const fail=(pair,key,reason)=>missing.push({key,n:1,ref:pair.ref,reason:pair.a.id+' ↔ '+pair.b.id+' · '+reason,detail:reason})
  function keepDomino(pair){
    const pegs=wood.get(pair.ref)
    if(pegs)dominoOnly.push(pegs.joint)
    else fail(pair,'domino',noDomino)
  }
  // Una richiesta esplicita non viene sostituita da un altro sistema.
  // Se la geometria cambia segnaliamo il punto da rivedere.
  const jobs=[]
  for(const [ref,value] of Object.entries(forced)){
    const key=Array.isArray(value)?value[0].key:value
    const pair=pairs.get(ref)
    if(!pair){
      missing.push({key,n:1,ref,orphan:true,reason:'Scelta 3D senza giunto corrispondente. Controlla i pannelli modificati.'})
      continue
    }
    if(!waiting.delete(ref))continue
    // Escludi questo lato sia dai kit manuali sia da quelli automatici.
    // Un eventuale lato opposto rimane libero di ricevere il proprio kit.
    if(key==='domino'){
      keepDomino(pair)
      continue
    }
    const mate=opposites[ref],shared=twins.get(ref)
    const row=asRow(value)
    for(const [index,entry] of row.entries()){
      const {key}=entry
      let at=entry.at
      if(key==='msv'){
        const nth=row.slice(0,index).filter(o=>o.key==='msv').length
        const mirror=asRow(forced[mate]).filter(o=>o.key==='msv')[nth]
        const shift=p=>Math.abs(shared.c.anchor[p.c.run]-p.c.anchor[p.c.run])
        if(!shared||!mirror||at===null&&mirror.at!==null||at!==null&&(mirror.at===null||
            round(at-shift(pair))!==round(mirror.at-shift(pairs.get(mate))))){
          fail(pair,key,'Servono due elementi allineati e la stessa quota sul passante.')
          continue
        }
        if(!waiting.has(mate))continue
        if(at!==null)at=round(at-shift(pair))
      }
      jobs.push({pair,key,at,index,near:row[0].layout==='near'||forced[mate]?.[0]?.layout==='near'&&key==='msv',fraction:(index+1)/(row.length+1),through:key==='msv'?shared:null})
    }
  }
  // Prima le quote vincolate. Le sedi automatiche cercano spazio fra quelle fisse.
  jobs.sort((a,b)=>Number(a.at===null)-Number(b.at===null))
  for(const {pair,key,at,index,fraction,through,near} of jobs){
    const reason=place(through||pair,key,at,fraction,near)
    if(reason)fail(pair,key,'Fissaggio '+(index+1)+' · '+reason)
  }
  // Le quantità manuali sono supplementari e non devono aggiungere una
  // seconda ferramenta a un giunto scelto esplicitamente nel modello.
  function reserved({a,b,other}){
    return !!forced[contactRef(m,a.id,b.id)]||!!(other&&forced[contactRef(m,other.id,b.id)])
  }
  function finish(){
    if(dominoBase(file)){
      for(const ref of waiting)keepDomino(pairs.get(ref))
      return
    }
    if(!automatic(file))return
    for(const ref of waiting)if(!structuralPair(pairs.get(ref)))waiting.delete(ref)
    for(const group of groups){
      const [edge,face,other]=group.members
      waiting.delete(contactRef(m,edge,face))
      if(other)waiting.delete(contactRef(m,other,face))
    }
    if(bolts(file))for(const ref of waiting)if(!place(pairs.get(ref),'m6'))waiting.delete(ref)
    if(festool(file))for(const ref of waiting){
      const mate=opposites[ref]
      if(waiting.has(mate)&&pairs.get(ref).c.sign===1&&!place(twins.get(ref),'msv')){
        waiting.delete(ref)
        waiting.delete(mate)
      }
    }
    const key=festool(file)?'kv':'cam34'
    for(const ref of waiting){
      const pair=pairs.get(ref),reason=place(pair,key)
      if(reason)fail(pair,key,reason)
    }
  }
  return {finish,reserved,opposites,dominoOnly}
}
