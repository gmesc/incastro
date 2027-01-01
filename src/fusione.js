import {readKitchen,assemble,isWall,moduleCode,shellOf} from './cucina.js'
import {modulePositions} from './composizione.js'
import {plinthDefaults} from './rinforzi.js'
import {widthsOf,readProject,round} from './mobile.js'
import {mats,partMaps} from './finiture.js'
import {hurdle} from './struttura-comune.js'
import {dropUnitChoices} from './giunti-locali.js'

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
const words={t:'spessore',mat:'materiale',grain:'vena',mdfTint:'tinta',method:'giunzione',count:'numero di tasselli',margin:'margine dei tasselli',domino:'tasselli DOMINO',
  fixed:'ripiani fissi',topFit:'cielo',bottomFit:'fondo',back:'spessore della schiena',backMode:'posa della schiena',backInset:'rientro della schiena',backEnd:'estremità della schiena',groove:'cava',gap:'fuga dei frontali'}
const names={shell:'spessore e materiale',back:'schiena e cava',load:'portata dei ripiani',plinth:'telaio dello zoccolo'}
// I gruppi di chiavi che «Uniforma» copia dal modulo di riferimento.
export const fuseGroups={
  shell:['spessore e finitura',['t','mat','grain','mdfTint']],joints:['giunzioni',['method','count','margin','domino','fixed','topFit','bottomFit']],
  back:['schiena e scanalature',['back','backMode','backInset','backEnd','groove']],gap:['fuga dei frontali',['gap']],load:['carichi generali',['load']],
  plinth:['assetto dello zoccolo',['floorSides','baseDomino','baseToBottom','plinth']],fronts:['maniglie e spessore dei frontali',['handle','recess','frontT','drawerFrontT']],
  matching:['abbinamento della vena',['matching']]}
// Diagnosi di «Una cassa sola» per due moduli (posizioni da modulePositions,
// a sinistra e b a destra): tutti gli ostacoli, nell'ordine dei controlli.
export function reasons(a,b){
  const p=a.q,q=b.q,list=[]
  const add=(msg,...o)=>list.push({...hurdle(...o),msg})
  if(a.line!==b.line||a.end!==b.x||b.space!==0)add('Scegli due moduli a contatto nella stessa fila.','contact','no','non sono affiancati nella stessa fila')
  if(p.rows||q.rows)add('Le file a ripiani passanti restano in casse separate.','rows','no','ripiani passanti')
  if(p.sliding||q.sliding)add('Togli le piste prima di fondere le casse e imposta le scorrevoli sulla larghezza finale.','sliding','manual','ante scorrevoli: togli prima le piste')
  if(p.family||q.family||p.builtin||q.builtin||a.wall||b.wall)
    add('Unisci due casse libere. Mantieni separati incassi, sospensioni, tavoli e volumi speciali.','free','no',p.builtin||q.builtin?'incasso':a.wall||b.wall?'moduli sospesi':'tavolo o volume speciale')
  const uniform='Uniforma profondità delle casse, distanza, altezza e zoccolo.'
  if(a.out!==b.out)add(uniform,'out','fix','distanza dal retro',a.out||0,b.out||0)
  if(p.h!==q.h)add(uniform,'h','no','altezza',p.h,q.h)
  if(p.base!==q.base)add(uniform,'base',p.base&&q.base?'fix':'manual','zoccolo',p.base,q.base)
  if(shellOf(p).d!==shellOf(q).d)add(uniform,'shellD','fix','profondità della cassa',shellOf(p).d,shellOf(q).d)
  if(p.bays.length+q.bays.length>6)add('Una cassa ammette fino a sei vani.','bays','no','più di sei vani in tutto')
  for(const z of [p,q]){
    if(z.mitres?.length||z.supports&&!['none','dividers'].includes(z.supports.mode)||z.fittings?.length||z.order&&Object.values(z.order).some(Boolean))
      add('Verifica prima biselli, supporti personalizzati o articoli associati alle singole casse.','custom','manual','spigoli a 45°, supporti o articoli legati a una sola cassa')
    if(Object.keys(z.finishes||{}).some(id=>!partsByBay.test(id)))
      add('Sono presenti finiture individuali della struttura. Uniformale prima di eliminare un fianco.','finishes','manual','finiture diverse su singoli pannelli della scocca')
    if(z.matching?.scope==='selection')add('Sciogli il gruppo locale di venatura selettiva prima della fusione.','selection','manual','gruppo di vena su pezzi scelti da sciogliere')
  }
  const same=(id,x,y)=>{
    if(stable(x)===stable(y))return
    const [label,keys]=fuseGroups[id],off=keys.filter((k,i)=>stable([x[i]])!==stable([y[i]]))
    const plain=off.filter(k=>['t','back','gap','margin','count'].includes(k)&&typeof p[k]==='number'&&typeof q[k]==='number')
    const o=plain.length===1&&off.length===1?hurdle(id,'fix',words[plain[0]],p[plain[0]],q[plain[0]]):
      off.includes('mat')&&!off.includes('t')?hurdle(id,'fix','materiale',mats[p.mat][0],mats[q.mat][0]):
      off.length===1&&words[off[0]]?hurdle(id,'fix',words[off[0]]+' da uniformare'):hurdle(id,'fix',(names[id]||label)+' da uniformare'+(off.length>1&&off.every(k=>words[k])?' ('+off.map(k=>words[k]).join(', ')+')':''))
    list.push({...o,msg:'Uniforma '+label+' nei due moduli.'})
  }
  for(const id of ['shell','joints','back','gap','load'])same(id,fuseGroups[id][1].map(k=>p[k]),fuseGroups[id][1].map(k=>q[k]))
  if(p.base){
    // La quota ricordata per il ritorno allo zoccolo non è una differenza di assetto.
    const base=o=>[!!o.floorSides,o.baseDomino!==false,!!o.baseToBottom,{...(o.plinth||plinthDefaults()),rearBefore:undefined}]
    same('plinth',base(p),base(q))
  }
  const hasFront=o=>o.bays.some(b=>b.doors||b.drawers)
  if(hasFront(p)&&hasFront(q)){
    const front=o=>[o.handle||'none',o.recess,o.frontT||o.t,o.drawerFrontT||o.frontT||o.t]
    same('fronts',front(p),front(q))
  }
  if(p.matching&&q.matching)same('matching',[p.matching],[q.matching])
  return list
}
function checkPair(a,b){
  const first=reasons(a,b)[0]
  if(first)mismatch(first.msg)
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
  for(const key of partMaps)if(q[key])combined[key]={...p[key],...Object.fromEntries(Object.entries(q[key]).map(([id,v])=>[partAfter(id,n),v]))}
  if(!p.matching&&q.matching)combined.matching=structuredClone(q.matching)
  if(p.base)combined.supports={mode:'dividers',count:combined.bays.length-1,centers:[]}
  const next=structuredClone(file)
  next.modules[left]={...next.modules[left],type:'custom',q:readProject(combined)}
  // Il modulo assorbito non esiste più: le sue scelte per giunto non restano orfane.
  dropUnitChoices(next,next.modules[right].joinId??right+1)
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
