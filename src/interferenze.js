import {routesOf,routeBox} from './cave.js'
import {axisOf} from './giunti-pannelli.js'

// Capsula estrusa. Il segmento lungo la fila ha lunghezza zero nei fori tondi.
const run=(h,i)=>i===(h.run??2)&&!h.round?(h.width-h.d)/2:0
const lo=(h,i)=>h.point[i]+(i===h.axis?Math.min(0,h.sign*h.depth):-h.d/2-run(h,i))
const hi=(h,i)=>h.point[i]+(i===h.axis?Math.max(0,h.sign*h.depth):h.d/2+run(h,i))
// Distanza dal contatto fra due lavorazioni parallele sul piano della faccia.
// Un valore negativo indica una sovrapposizione, zero indica tangenza.
export function faceGap(a,b){
  const k=a.axis
  if(k!==b.axis)return
  const gap=i=>Math.max(0,Math.abs(a.point[i]-b.point[i])-run(a,i)-run(b,i))
  return Math.hypot(gap((k+1)%3),gap((k+2)%3))-(a.d+b.d)/2
}
export function overlap(a,b){
  if(a.axis===b.axis){
    const k=a.axis
    if(Math.max(lo(a,k),lo(b,k))>Math.min(hi(a,k),hi(b,k))+1e-6)return false
    return faceGap(a,b)<=1e-6
  }
  // Assi ortogonali, controllo prudenziale sui volumi circoscritti.
  return a.point.every((_,k)=>Math.max(lo(a,k),lo(b,k))<=Math.min(hi(a,k),hi(b,k))+1e-6)
}

// Massimo della distanza firmata dal piano di taglio sulla capsula
// estrusa. È sufficiente il segno, perciò il normale non è normalizzato.
export function meetsMitre(piece,h){
  return piece.mitres?.some(({axis,sign,outer})=>{
    const k=axisOf(piece),n=[0,0,0]
    n[axis]=sign;n[k]=-outer
    const edge=(i,d)=>piece.xyz[i]+(d>0?piece.size[i]:0)
    const origin=sign*(h.point[axis]-edge(axis,sign))-outer*(h.point[k]-edge(k,outer))
    const feed=Math.max(0,n[h.axis]*h.sign*h.depth)
    const spread=Math.abs(n[h.run??2])*run(h,h.run??2)+h.d/2*Math.sqrt(2-n[h.axis]**2)
    return origin+feed+spread>=-1e-6
  })??false
}
function hitsRoute(part,h,r){
  const box=routeBox(part,r)
  return box.lo.every((v,k)=>hi(h,k)>=v-1e-6&&lo(h,k)<=box.hi[k]+1e-6)
}
export function meetsChannel(part,h,g){
  return routesOf(part,g).some(r=>hitsRoute(part,h,r))
}
// Una sola voce per coppia fila/cava, anche se si incontrano più asole.
// Conserviamo le quote per poter simulare ogni correzione sull'intero modello.
export function routeClashes(parts,byPart,joints,groove){
  const conflicts=new Map()
  for(const [id,pockets] of Object.entries(byPart)){
    const part=parts.get(id)
    for(const r of routesOf(part,groove))for(const h of pockets){
      if(!hitsRoute(part,h,r))continue
      const j=joints[h.joint],key=h.joint+'/'+r.key
      if(!conflicts.has(key))conflicts.set(key,{id,edge:j.edge,face:j.face,row:h.joint,route:r,profile:j.profile,partT:part.t,
        edgeT:parts.get(j.edge).t,faceT:parts.get(j.face).t,cross:j.cross,point:h.point,partFrom:part.xyz,partTo:part.size.map((v,k)=>part.xyz[k]+v),pocket:h})
    }
  }
  return [...conflicts.values()]
}
// Suggerimento geometrico solo per l'interferenza fra Z2 e la cava.
// Spostando Z2 cambiano anche i suoi traversi. Ricalcoliamo tutte le
// giunzioni all'applicazione, compresi gli altri eventuali conflitti.
export function clearRearChannel(parts,byPart,joints,groove){
  const rear=parts.get('Z2')
  if(!rear)return
  let proposal=0
  for(const [id,rows] of Object.entries(byPart)){
    const part=parts.get(id)
    for(const r of routesOf(part,groove)){
      if(r.type!=='back')continue
      for(const h of rows){
        if(joints[h.joint].edge!=='Z2'||!hitsRoute(part,h,r))continue
        const center=lo(h,2)-rear.xyz[2]
        proposal=Math.max(proposal,Math.ceil(r.offset+r.width+1-center-1e-6))
      }
    }
  }
  if(proposal)return proposal
}
// Quanto due lavorazioni entrano una nell'altra, in mm.
function bite(a,b){
  if(a.axis===b.axis)return Math.max(0,-faceGap(a,b))
  return Math.max(0,Math.min(...a.point.map((_,k)=>Math.min(hi(a,k),hi(b,k))-Math.max(lo(a,k),lo(b,k)))))
}
// Tutti i conflitti, con le lavorazioni coinvolte: servono a mostrarli nel
// modello e a provare uno spostamento. Il testo resta quello degli avvisi.
export function conflictDetails(parts,byPart,groove=null){
  const list=[]
  for(const [id,rows] of Object.entries(byPart)){
    const part=parts.get(id)
    for(const [i,h] of rows.entries()){
      if((h.run!=null||part.routes)&&meetsChannel(part,h,groove)){
        const r=routesOf(part,groove).find(r=>hitsRoute(part,h,r))
        list.push({kind:'route',part:id,a:h,route:r,text:id+' · La mortasa G'+(h.joint+1)+' incontra la '+(r.type==='track'?'pista '+r.source:'scanalatura'+(part.routes?' di '+r.source:''))+'. Rivedi posizione o profondità.'})
        continue
      }
      if(meetsMitre(part,h)){
        list.push({kind:'mitre',part:id,a:h,text:id+' · La mortasa G'+(h.joint+1)+' raggiunge una costa a 45°. Rivedi asse e margine.'})
        continue
      }
      for(const g of rows.slice(0,i))if(g.joint!==h.joint&&overlap(g,h))
        list.push({kind:'mortise',part:id,a:g,b:h,overlap:Math.round(bite(g,h)*10)/10,text:id+' · Possibile interferenza tra le mortase G'+(g.joint+1)+' e G'+(h.joint+1)+'. Rivedi spessore e disposizione.'})
    }
  }
  return list
}
// Un avviso per pezzo, come prima: chi stampa legge solo queste frasi.
export function jointConflicts(parts,byPart,groove=null){
  const seen=new Set()
  return conflictDetails(parts,byPart,groove).filter(o=>!seen.has(o.part)&&seen.add(o.part)).map(o=>o.text)
}
