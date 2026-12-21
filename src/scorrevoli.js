import {addRoute,routeDepth} from './cave.js'
import {round,fmt} from './misure.js'
import {mm} from './incasso.js'
import {handleParts} from './maniglie.js'

// Ante interne, pattini e listelli di guida. I listelli sono pezzi fisici
// continui. La luce utile è la massima apertura contigua, non la corsa.
export const slideSystems=[['strips','Listelli applicati'],['rail','Binari incassati'],['wood','Piste nel legno']]
export const trackDefaults=()=>({system:'strips',lowCut:5,highCut:9,railW:12})
export const slideDefaults=()=>({count:2,overlap:28,strip:8,play:2,depth:5,lip:10,low:2,high:4,stop:4,active:1,way:-1})
export function readSliding(a){
  if(!a||![1,2,3].includes(a.count)||!Number.isInteger(a.active)||a.active<0||a.active>=a.count||![-1,1].includes(a.way))throw Error('Controlla numero di ante, anta mobile e verso della corsa.')
  const {count,active,way}=a
  const route={}
  if(a.system!==undefined){
    const r={...trackDefaults(),...a}
    if(!slideSystems.some(([id])=>id===r.system))throw Error('Scegli il sistema per le ante scorrevoli.')
    Object.assign(route,{system:a.system,lowCut:mm(r.lowCut,1,40,'Fresatura sul fondo'),highCut:mm(r.highCut,1,40,'Fresatura sul cielo'),
      railW:mm(r.railW,2,100,'Larghezza della sede del binario')})
  }
  return {count,active,way,...route,overlap:mm(a.overlap,0,240,'Sormonto'),strip:mm(a.strip,4,40,'Spessore listelli'),
    play:mm(a.play,.2,25,'Gioco in profondità'),depth:mm(a.depth,0,250,'Arretramento guida'),lip:mm(a.lip,5,80,'Altezza delle guide'),
    low:mm(a.low,.2,30,'Luce inferiore'),high:mm(a.high,.2,30,'Luce superiore'),stop:mm(a.stop,0,90,'Distanza tra ante e fermi')}
}
export function slidePlan(p){
  const a=readSliding(p.sliding),n=a.count,t=p.frontT||p.t
  const tracks=n===1?1:2,pitch=round(t+a.play+a.strip),width=round(p.w-2*p.t-2*p.gap)
  const routed=!!a.system&&a.system!=='strips',wood=a.system==='wood'
  const reserved=round(a.depth+(routed?-a.strip:a.strip)+tracks*pitch+Math.max(2,p.gap))
  const slots=Array.from({length:tracks},(_,i)=>{
    const slotW=a.system==='rail'?a.railW:round(t+a.play)
    const at=round(a.depth+i*pitch+(t+a.play-slotW)/2)
    const low=routed?routeDepth(p,'GI'+(i+1),'B1','sopra',a.lowCut):0
    const high=routed?routeDepth(p,'GS'+(i+1),'C1','sotto',a.highCut):0
    return {at,w:slotW,low,high}
  })
  const leaf=round(n===1?width/2:(width+(n-1)*a.overlap)/n)
  const step=round(n===1?leaf:leaf-a.overlap),high=round(p.h-p.base-2*p.t-a.high-a.low)
  const set=Array.from({length:n},(_,i)=>{
    const left=n===1?a.way>0:i===0,front=i===1
    const x=round(p.t+p.gap+(n===1?(left?0:step):i===n-1?width-leaf:i*step))
    const lane=!front&&n>1?1:0,slot=slots[lane]
    const z=round(-a.depth-(routed?0:a.strip)-a.play/2-t-lane*pitch)
    const direction=n===1?a.way:i===0?1:i===n-1?-1:a.way
    return {x,z,front,left,active:i===a.active,direction,y:round(p.base+p.t+a.low-(wood?slot.low:0)),height:round(high+(wood?slot.low+slot.high:0))}
  })
  const free=round(width-leaf)
  for(const [i,v] of set.entries()){
    let travel=Math.min(step,v.direction===1?p.t+p.gap+free-v.x:v.x-p.t-p.gap)
    for(const q of set){
      const delta=(q.x-v.x)*v.direction
      if(delta<=0||q.front!==v.front)continue
      travel=Math.min(travel,delta-leaf-a.stop)
    }
    v.travel=round(Math.max(0,travel));v.index=i
  }
  return {a,t,pitch,tracks,width,reserved,leaf,step,high:set[a.active].height,set,slots,routed,wood}
}
export function trackAssembly(plan){
  if(!plan.routed)return 'Allinea i listelli inferiori e superiori. Lascia smontabile il fermo esterno per inserire le ante.'
  const description=plan.wood?'Piste nel legno. Prova l’inserimento prima di chiudere il cielo.':'Binari incassati. Controlla le sedi e gli spessori sul profilo effettivo.'
  return description+' Profondità delle cave sul fondo e sul cielo · '+plan.slots.map((o,i)=>'pista '+(i+1)+' · '+fmt(o.low)+' / '+fmt(o.high)+' mm').join(', ')+'.'
}
export function checkSliding(p,available){
  if(p.sliding===undefined)return
  if(p.builtin||p.family||p.bays.some(b=>b.drawers||b.doors||b.zones?.length))
    throw Error('Le scorrevoli richiedono una cassa libera. Rimuovi prima ante a battente e cassetti, oppure usa il modello Madia scorrevole.')
  const plan=slidePlan(p),{a,reserved,leaf,step,high,set}=plan
  if(plan.routed)for(const slot of plan.slots){
    if(slot.low>=p.t||slot.high>=p.t||slot.w>=plan.pitch||slot.at<=0||slot.at+slot.w>reserved)
      throw Error('Controlla le sedi delle piste. Devono restare separate e non attraversare il fondo o il cielo.')
    if(plan.wood&&(slot.low<=a.low||slot.high<=a.high))throw Error('Ogni pista nel legno deve trattenere l’anta oltre il gioco impostato.')
  }
  if(leaf<100||step<80||high<100||!plan.routed&&(a.lip<=Math.max(a.low,a.high)||high<=2*a.lip)||set.some(o=>o.travel<1))
    throw Error('Controlla le luci delle ante, il sormonto, i fermi e la presa dei listelli di guida.')
  if(available-reserved<80)throw Error('Restano meno di 80 mm per ripiani e setti dietro le piste. Aumenta la profondità.')
  if(a.overlap>=leaf/2&&a.count===3)throw Error('Riduci il sormonto per separare le ante sullo stesso binario.')
  if(p.handle&&p.handle!=='none')slidingDoors(p,plan)
}
export function addSliding(p,add,openings,caps){
  if(!p.sliding)return {}
  const plan=slidePlan(p),{a,pitch,tracks}=plan
  const y=p.base+p.t,span=p.w-2*p.t
  if(plan.routed)for(const [i,slot] of plan.slots.entries()){
    for(const [piece,prefix,face,d] of [[caps.bottom,'GI','sopra',slot.low],[caps.top,'GS','sotto',slot.high]]){
      addRoute(piece,prefix+(i+1),'track',face,piece.size[2]-slot.at-slot.w,slot.w,d,p.t-piece.xyz[0],span)
    }
  }
  else for(let i=0;i<=tracks;i++){
    const z=-a.depth-i*pitch-a.strip
    for(const [r,Y] of [y,p.h-p.t-a.lip].entries()){
      const o=add((r?'GS':'GI')+(i+1),'Guida '+(r?'superiore':'inferiore')+' '+(i+1),'track',p.t,Y,z,span,a.lip,a.strip,'P')
      o.track=true
    }
  }
  const doors=slidingDoors(p,plan,add)
  const active=doors[a.active],areas=slidingGaps(openings,doors,1)
  const text=a.count+' '+(a.count===1?'anta':'ante')+' · '+tracks+(tracks===1?' pista':' piste')+
    ' · corsa '+active.id+' di '+fmt(active.slide.travel)+' mm · luci massime a fine corsa '+areas.map(fmt).join(' / ')+' mm.'
  const hint=plan.wood?'Piste nel legno. Controlla l’inserimento dell’anta prima della chiusura del mobile.':
    plan.routed?'Binari incassati. Verifica la sezione e il gioco effettivo sulla scheda del profilo. Il binario è escluso dalla distinta dei pannelli.':'Listelli e pattini di studio.'
  return {sliding:{...plan,areas,text},fitNotes:[text,hint+' Verifica giochi, portata, fine corsa, antisgancio e montaggio delle guide prima di tagliare.'],fitIssues:[]}
}
function draftDoor(id,name,role,x,y,z,w,h,t){
  return {id,role,xyz:[x,y,z].map(round),size:[w,h,t].map(round)}
}
function slidingDoors(p,plan,add=draftDoor){
  const {a,t,set,leaf,high,tracks}=plan,y=p.base+p.t
  const doors=set.map(v=>{
    const id='A1.'+(v.index+1)
    const o=add(id,'Anta scorrevole '+(v.index+1),'door',v.x,v.y,v.z,leaf,v.height,t,'F')
    o.hand=v.left?'dx':'sx'
    o.bay=Math.min(v.index,p.bays.length-1);o.inset=true
    if(p.handle&&p.handle!=='none')o.handle=p.handle
    o.slide={direction:v.direction,travel:v.travel,active:v.active,track:v.front?1:tracks}
    return o
  })
  // Ferma il pannello prima che la presa posteriore incontri il fronte.
  // Un ingombro anche a riposo rende la configurazione incompatibile.
  if(tracks===2){
    const front=doors[1]
    for(const door of doors.filter(o=>o!==front)){
      const sign=door.slide.direction
      for(const h of handleParts(door)){
        if(h.xyz[2]+h.size[2]<=front.xyz[2]-.001)continue
        const space=round(sign===1?front.xyz[0]-h.xyz[0]-h.size[0]:h.xyz[0]-front.xyz[0]-leaf)
        if(space<=a.stop)throw Error('La maniglia posteriore invade il sormonto. Usa una presa fresata o riduci il sormonto.')
        door.slide.travel=Math.min(door.slide.travel,round(space-a.stop))
        if(front.slide.direction===-sign)front.slide.travel=Math.min(front.slide.travel,round(space-a.stop))
      }
    }
  }
  for(const [i,o] of doors.entries())plan.set[i].travel=o.slide.travel
  return doors
}
export function slidingGaps(openings,doors,fraction){
  const panels=doors.map(o=>{
    const x=o.xyz[0]+(o.slide.active?fraction*o.slide.direction*o.slide.travel:0)
    return [x,x+o.size[0]]
  }).sort((a,b)=>a[0]-b[0])
  return openings.map(o=>{
    let from=o.x,max=0
    const end=o.x+o.width
    for(const [a,b] of panels){
      if(a>=end)break
      if(b<=from)continue
      max=Math.max(max,a-from);from=Math.max(b,from)
    }
    return round(Math.max(max,end-from))
  })
}
