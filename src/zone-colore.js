import {round} from './misure.js'

// Nel documento una zona segue il numero di vano. Solo nel modello ha una
// posizione in mm, così le quote in distinta e la vista 3D usano lo stesso bordo.
export const localTone=c=>!!c&&typeof c==='object'
export const groundTone=c=>localTone(c)?c.base:c||''
export const tonesOf=paint=>[...new Set(Object.values(paint||{}).flatMap(c=>
  localTone(c)?[c.base,...c.zones.map(z=>z.hex)]:[c]).filter(Boolean))]
export const hasZoneFace=a=>!!a&&Object.values(a).some(localTone)
export const hasZones=paint=>!!paint&&Object.values(paint).some(hasZoneFace)
const byBay=(a,b)=>a.bay-b.bay
export function paintZone(tone,bay,hex){
  const base=groundTone(tone),zones=(tone?.zones||[]).filter(z=>z.bay!==bay)
  if(hex!==base)zones.push({bay,hex})
  return zones.length?{base,zones:zones.sort(byBay)}:base
}
export function reindexZones(q,index){
  if(!hasZones(q.paint))return
  const paint=structuredClone(q.paint)
  for(const [id,a] of Object.entries(paint)){
    for(const [k,c] of Object.entries(a))if(localTone(c)){
      c.zones=c.zones.map(z=>({...z,bay:index(z.bay)})).filter(z=>z.bay!=null).sort(byBay)
      if(!c.zones.length){
        if(c.base)a[k]=c.base
        else delete a[k]
      }
    }
    if(!Object.keys(a).length)delete paint[id]
  }
  if(Object.keys(paint).length)q.paint=paint
  else delete q.paint
}
// Assi letti dal lato del mobile: da sinistra, dal basso, dal fronte.
export const planeAxes=k=>[0,1,2].filter(j=>j!==k)
function areaIn(o,k,face,p,m,bay){
  const b=m?.openings?.[bay]
  if(!b||k==null)return null
  const y=b.y??p.base+p.t,lo=[b.x,y,-m.innerD],hi=[b.x+b.width,y+(b.height??m.H),0]
  const end=j=>o.xyz[j]+o.size[j]
  if(o.role==='back'){
    if(face!=='hi')return null
  }else if(face==='hi'?end(k)<lo[k]-.6||end(k)>=hi[k]:o.xyz[k]<=lo[k]||o.xyz[k]>hi[k]+.6)return null
  const ranges=planeAxes(k).map(j=>{
    const a=Math.max(o.xyz[j],lo[j]),b=Math.min(end(j),hi[j])
    return j===2?[end(j)-b,end(j)-a]:[a-o.xyz[j],b-o.xyz[j]]
  })
  const [[u0,u1],[v0,v1]]=ranges
  return u1>u0&&v1>v0?[u0,v0,u1,v1].map(round):null
}
export function resolveZones(a,o,k,p,m){
  if(!hasZoneFace(a))return a
  const out={...a}
  for(const [face,c] of Object.entries(a))if(localTone(c)){
    const zones=c.zones.flatMap(({bay,hex})=>{
      const rect=areaIn(o,k,face,p,m,bay)
      return rect?[{bay,hex,rect}]:[]
    })
    if(zones.length)out[face]={base:c.base,zones}
    else if(c.base)out[face]=c.base
    else delete out[face]
  }
  return out
}
export function toneAt(c,o,k,point){
  if(!localTone(c))return c
  const [x,y]=planeAxes(k).map(j=>{
    const v=point[j]-o.xyz[j]
    return (j===2)!==(!!o.turned&&j!==1)?o.size[j]-v:v
  })
  return c.zones.find(({rect:[a,b,d,e]})=>x>=a&&x<=d&&y>=b&&y<=e)?.hex??c.base
}
