import {readKitchen,assemble,isWall,moduleCode,shellOf} from './cucina.js'
import {modulePositions} from './composizione.js'
import {plinthDefaults} from './rinforzi.js'
import {widthsOf,readProject,round} from './mobile.js'

export function neighbours(file,i){
  const units=modulePositions(file,isWall),a=units[i]
  return units.filter(b=>b.line===a.line&&b.index!==i&&
    (a.end===b.x||b.end===a.x)).map(b=>b.index)
}
const stable=x=>JSON.stringify(x,(_k,v)=>v&&!Array.isArray(v)&&typeof v==='object'?
  Object.fromEntries(Object.keys(v).sort().map(key=>[key,v[key]])):v)
const partsByBay=/^(A|R|SV|CF|CB|CS|CD|CI|CR)(\d+)(\.\d+)$/
const partAfter=(id,n)=>id.replace(partsByBay,(_,prefix,bay,suffix)=>prefix+(+bay+n)+suffix)
const mismatch=msg=>{throw Error('Fusione · '+msg)}
function checkPair(a,b){
  const p=a.q,q=b.q
  if(a.line!==b.line||a.end!==b.x||b.space!==0)mismatch('Scegli due moduli a contatto nella stessa fila.')
  if(p.rows||q.rows)mismatch('Le file a ripiani passanti restano in casse separate.')
  if(p.sliding||q.sliding)mismatch('Togli le piste prima di fondere le casse e imposta le scorrevoli sulla larghezza finale.')
  if(p.family||q.family||p.builtin||q.builtin||a.wall||b.wall)mismatch('Unisci due casse libere. Mantieni separati incassi, sospensioni, tavoli e volumi speciali.')
  if(a.out!==b.out||p.h!==q.h||p.base!==q.base||shellOf(p).d!==shellOf(q).d)
    mismatch('Uniforma profondità delle casse, distanza, altezza e zoccolo.')
  if(p.bays.length+q.bays.length>6)mismatch('Una cassa ammette fino a sei vani.')
  for(const z of [p,q]){
    if(z.mitres?.length||z.supports&&!['none','dividers'].includes(z.supports.mode)||z.fittings?.length||z.order&&Object.values(z.order).some(Boolean))
      mismatch('Verifica prima biselli, supporti personalizzati o articoli associati alle singole casse.')
    if(Object.keys(z.finishes||{}).some(id=>!partsByBay.test(id)))
      mismatch('Sono presenti finiture individuali della struttura. Uniformale prima di eliminare un fianco.')
    if(z.matching?.scope==='selection')mismatch('Sciogli il gruppo locale di venatura selettiva prima della fusione.')
  }
  const same=(x,y,label)=>{if(stable(x)!==stable(y))mismatch('Uniforma '+label+' nei due moduli.')}
  for(const [label,keys] of [
    ['spessore e finitura',['t','mat','grain','mdfTint']],['giunzioni',['method','count','margin','domino','fixed','topFit','bottomFit']],
    ['schiena e scanalature',['back','backMode','backInset','backEnd','groove']],['fuga dei frontali',['gap']],['carichi generali',['load']]
  ])same(keys.map(k=>p[k]),keys.map(k=>q[k]),label)
  if(p.base){
    const base=o=>[!!o.floorSides,o.baseDomino!==false,!!o.baseToBottom,o.plinth||plinthDefaults()]
    same(base(p),base(q),'assetto dello zoccolo')
  }
  const hasFront=o=>o.bays.some(b=>b.doors||b.drawers)
  if(hasFront(p)&&hasFront(q)){
    const front=o=>[o.handle||'none',o.recess,o.frontT||o.t,o.drawerFrontT||o.frontT||o.t]
    same(front(p),front(q),'maniglie e spessore dei frontali')
  }
  if(p.matching&&q.matching)same(p.matching,q.matching,'abbinamento della vena')
}
export function fuseModules(file,i,j){
  if(i===j||!file.modules[i]||!file.modules[j])mismatch('Seleziona una coppia di moduli.')
  const units=modulePositions(file,isWall),left=Math.min(i,j),right=Math.max(i,j)
  const a=units[left],b=units[right]
  checkPair(a,b)
  // Il retro è ruotato. Il primo vano locale deve restare alla destra
  // dell’osservatore che guarda il fronte della composizione.
  const [p,q]=a.side==='rear'?[b.q,a.q]:[a.q,b.q]
  const first=widthsOf(p),second=widthsOf(q),n=p.bays.length
  const share=Math.round(p.t*5)/10
  first[n-1]=round(first[n-1]+share)
  second[0]=round(second[0]+p.t-share)
  const combined={...structuredClone(p),name:(p.name+' + '+q.name).slice(0,72),w:round(p.w+q.w),
    d:Math.max(p.d,q.d),bays:structuredClone([...p.bays,...q.bays]),widths:[...first,...second].slice(0,-1)}
  if(p.dividerDepth||q.dividerDepth)combined.dividerDepth=[...Array.from({length:n-1},(_,i)=>p.dividerDepth?.[i]||0),0,...(q.dividerDepth||[])]
  if(p.dividerT||q.dividerT)combined.dividerT=[...Array.from({length:n-1},(_,i)=>p.dividerT?.[i]||0),0,...(q.dividerT||[])]
  if(!p.bays.some(z=>z.doors||z.drawers)){
    for(const k of ['handle','frontT','drawerFrontT','recess']){
      if(q[k]!==undefined)combined[k]=structuredClone(q[k])
      else delete combined[k]
    }
  }
  if(q.finishes)combined.finishes={...p.finishes,...Object.fromEntries(Object.entries(q.finishes).map(([id,v])=>[partAfter(id,n),v]))}
  if(!p.matching&&q.matching)combined.matching=structuredClone(q.matching)
  if(p.base)combined.supports={mode:'dividers',count:combined.bays.length-1,centers:[]}
  const next=structuredClone(file)
  next.modules[left]={...next.modules[left],type:'custom',q:readProject(combined)}
  next.modules.splice(right,1)
  if(next.matching?.ids?.length)next.matching.ids=next.matching.ids.map(id=>{
    const match=/^M(\d+)-(.+)$/.exec(id)
    if(!match)return id
    const k=+match[1]-1
    if(k===left||k===right)return moduleCode(left)+'-'+partAfter(match[2],(units[k].q===p)?0:n)
    return moduleCode(k-(k>right?1:0))+'-'+match[2]
  })
  const clean=readKitchen(next),result=assemble(clean),joined=result.units[left]
  if(joined.model.recessIssues?.length)mismatch(joined.model.recessIssues[0])
  if(joined.model.hardwareIssues.length)mismatch(joined.model.hardwareIssues[0])
  if(joined.model.issues.length)mismatch(joined.model.issues[0])
  return {file:clean,index:left,result,unit:joined}
}
