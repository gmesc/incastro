import {axisOf} from './giunti-pannelli.js'

// Capsula estrusa. Il segmento lungo la fila ha lunghezza zero nei fori tondi.
const run=(h,i)=>i===(h.run??2)&&!h.round?(h.width-h.d)/2:0
const lo=(h,i)=>h.point[i]+(i===h.axis?Math.min(0,h.sign*h.depth):-h.d/2-run(h,i))
const hi=(h,i)=>h.point[i]+(i===h.axis?Math.max(0,h.sign*h.depth):h.d/2+run(h,i))
export function overlap(a,b){
  if(a.axis===b.axis){
    const k=a.axis
    if(Math.max(lo(a,k),lo(b,k))>Math.min(hi(a,k),hi(b,k))+1e-6)return false
    const gap=i=>Math.max(0,Math.abs(a.point[i]-b.point[i])-run(a,i)-run(b,i))
    return Math.hypot(gap((k+1)%3),gap((k+2)%3))<=(a.d+b.d)/2+1e-6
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
export function meetsChannel(part,h,g){
  if(!part.groove||!g)return false
  const k=axisOf(part),start=part.xyz[2]+g.offset
  if(lo(h,2)>start+g.width+1e-6||hi(h,2)<start-1e-6)return false
  return ['dx','sopra'].includes(part.groove.face)?
    hi(h,k)>=part.xyz[k]+part.size[k]-g.depth-1e-6:lo(h,k)<=part.xyz[k]+g.depth+1e-6
}
export function jointConflicts(parts,byPart,groove=null){
  const issues=[]
  for(const [id,rows] of Object.entries(byPart)){
    const part=parts.get(id)
    for(const [i,h] of rows.entries()){
      if(h.run!=null&&meetsChannel(part,h,groove)){
        issues.push(id+' · La mortasa G'+(h.joint+1)+' incontra la scanalatura. Rivedi gli arretramenti o disattiva il fissaggio al fondo.')
        break
      }
      if(meetsMitre(part,h)){
        issues.push(id+' · La mortasa G'+(h.joint+1)+' raggiunge una costa a 45°. Rivedi asse e margine.')
        break
      }
      const previous=rows.find((g,j)=>j<i&&g.joint!==h.joint&&overlap(g,h))
      if(previous){
        issues.push(id+' · Possibile interferenza tra le mortase G'+(previous.joint+1)+' e G'+(h.joint+1)+'. Rivedi spessore e disposizione.')
        break
      }
    }
  }
  return issues
}
