import {round} from './misure.js'
import {bayFrame} from './struttura.js'
import {openerGap} from './aperture.js'
import {doorHand} from './spazi.js'

// Z = 0 è il bordo anteriore della struttura. Un frontale sovrapposto
// termina a Z = s, uno interno termina a Z = 0. La luce è tra i montanti.
export const hasFront=p=>!!p.sliding||p.bays.some(b=>b.doors||b.drawers)
export const frontThickness=(p,key='door')=>hasFront(p)?(key==='drawer'&&p.drawerFrontT||p.frontT||p.t):0
export const inset=(b,key)=>b.fronts?.[key]==='inset'
export const projection=p=>Math.max(
  ...p.bays.map((b,i)=>b.doors&&!inset(b,'door')?round(frontThickness(p)+openerGap(p,i)):0),
  p.bays.some(b=>b.drawers&&!inset(b,'drawer'))?frontThickness(p,'drawer'):0)
export const poseName=fit=>fit==='inset'?'A filo':fit==='overlay'?'Sovrapposta':'Da verificare'
export const frontDefaults=()=>({door:'overlay',drawer:'overlay',hingeGap:0,sideGap:0,topGap:0,bottomGap:0,between:0,shelfGap:2})
export const frontKeys=Object.keys(frontDefaults()).slice(2)
export function checkFronts(b,range){
  if(b.fronts===undefined)return
  const f=b.fronts
  if(!f||typeof f!=='object'||Array.isArray(f)||!['door','drawer'].every(key=>['inset','overlay'].includes(f[key])))
    throw Error('Posa dei frontali non valida.')
  for(const k of frontKeys)range(f[k],0,k==='shelfGap'?150:50,k==='shelfGap'?'Spazio dietro le ante':'Fuga dei frontali interni',.1)
}
export function frontPlan(p,b){
  const f=b.fronts||frontDefaults(),t=frontThickness(p)
  const door=!!b.doors&&inset(b,'door'),drawer=!!b.drawers&&inset(b,'drawer')
  const gap=k=>f[k]||p.gap,play=b.doors?openerGap(p,p.bays.indexOf(b)):0
  return {door,drawer,doorZ:door?-t:play,drawerZ:drawer?-frontThickness(p,'drawer'):0,
    shelfInset:door?round(t+Math.max(f.shelfGap,play)):0,hinge:gap('hingeGap'),side:gap('sideGap'),
    top:gap('topGap'),bottom:gap('bottomGap'),between:gap('between')}
}
export function frontSpan(p,i,x,width,style,doors=p.bays[i].doors,hand=doorHand(p.bays[i])){
  const b=p.bays[i],f=frontPlan(p,b)
  if(!f[style]){
    const frame=bayFrame(p,i)
    return {start:frame.first?p.gap:round(x-frame.leftT/2+p.gap/2),
      stop:frame.last?round(p.w-p.gap):round(x+width+frame.rightT/2-p.gap/2),gap:p.gap}
  }
  const door=style==='door',pair=doors===2,right=hand==='dx'
  const leftGap=door&&(pair||!right)?f.hinge:f.side
  const rightGap=door&&(pair||right)?f.hinge:f.side
  return {start:round(x+leftGap),stop:round(x+width-rightGap),gap:f.between}
}
export function frontSummary(p){
  if(p.sliding)return 'Scorrevoli interne · '+p.sliding.count+' ante'
  const list=[]
  for(const [i,b] of p.bays.entries()){
    const f=frontPlan(p,b)
    if(!b.doors&&!b.drawers)continue
    const labels=[]
    if(b.doors)labels.push('ante '+(f.door?'a filo':'sovrapposte'))
    if(b.drawers)labels.push('frontali cassetti '+(f.drawer?'a filo':'sovrapposti'))
    list.push('Vano '+(i+1)+' · '+labels.join(', '))
  }
  return p.bays.some(b=>b.doors&&inset(b,'door')||b.drawers&&inset(b,'drawer'))?list.join(' · '):'Frontali sovrapposti con fuga '+String(p.gap).replace('.',',')
}
