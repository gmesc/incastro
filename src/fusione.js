import {readKitchen,assemble,isWall,moduleCode,shellOf} from './cucina.js'
import {modulePositions} from './composizione.js'
import {plinthDefaults} from './rinforzi.js'
import {widthsOf,readProject,round} from './mobile.js'
import {mats,faceKeys,faceLabel,colourName} from './finiture.js'
import {hurdle} from './struttura-comune.js'
import {hasZones} from './zone-colore.js'
import {jointChoices} from './giunti-locali.js'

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
const words={t:'spessore',mat:'materiale',grain:'vena',mdfTint:'tinta',sheetTint:'colore del foglio',method:'giunzione',count:'numero di tasselli',margin:'margine dei tasselli',domino:'tasselli DOMINO',
  fixed:'ripiani fissi',topFit:'cielo',bottomFit:'fondo',back:'spessore della schiena',backMode:'posa della schiena',backInset:'rientro della schiena',backEnd:'estremità della schiena',groove:'cava',gap:'fuga dei frontali'}
const names={shell:'spessore e materiale',back:'schiena e cava',load:'portata dei ripiani',plinth:'telaio dello zoccolo'}
// I gruppi di chiavi che «Uniforma» copia dal modulo di riferimento.
export const fuseGroups={
  shell:['spessore e finitura',['t','mat','grain','mdfTint','sheetTint']],tint:['colore del foglio',['mdfTint','sheetTint']],joints:['giunzioni',['method','count','margin','domino','fixed','topFit','bottomFit']],
  back:['schiena e scanalature',['back','backMode','backInset','backEnd','groove']],gap:['fuga dei frontali',['gap']],load:['carichi generali',['load']],
  plinth:['assetto dello zoccolo',['floorSides','baseDomino','baseToBottom','plinth']],fronts:['maniglie e spessore dei frontali',['handle','recess','frontT','drawerFrontT']],
  matching:['abbinamento della vena',['matching']]}
// Vernice a mano nella cassa unita. I due fianchi a contatto diventano il divisorio
// di giunzione, che ne tiene le facce rivolte ai vani; quelle che si toccavano
// spariscono. Cielo, fondo, schiena e zoccolo diventano un pezzo solo.
const ownPiece=id=>/^(F[12]|D\d+)$/.test(id)||partsByBay.test(id)
// Primo pezzo che diventa uno solo e porta sulla stessa faccia due colori diversi.
function paintClash(p,q){
  for(const [id,a] of Object.entries(q.paint||{})){
    const b=!ownPiece(id)&&p.paint?.[id]
    if(b&&faceKeys.some(k=>a[k]&&b[k]&&a[k]!==b[k]))return id
  }
  return ''
}
// `n` vani nella cassa di sinistra `p`; `names` sono i codici dei due moduli.
function fusePaint(p,q,n,[first,second]){
  const paint=structuredClone(p.paint||{}),right=paint.F2,left=q.paint?.F1,join='D'+n,spread=[],notes=[]
  const gone=(code,tone)=>notes.push('tolto da '+code+', faccia esterna · '+colourName(tone)+': i due fianchi a contatto diventano un divisorio')
  delete paint.F2
  if(right?.hi)gone(first+'-F2',right.hi)
  if(left?.lo)gone(second+'-F1',left.lo)
  const edges=[...new Set([right?.edge,left?.edge].filter(Boolean))],centre={}
  if(right?.lo)centre.lo=right.lo
  if(left?.hi)centre.hi=left.hi
  if(edges.length===1)centre.edge=edges[0]
  else if(edges.length)notes.push('tolto dalle coste di '+first+'-F2 e '+second+'-F1: avevano colori diversi e diventano un divisorio solo')
  if(Object.keys(centre).length)paint[join]=centre
  for(const id of Object.keys(paint))if(!ownPiece(id))for(const k of faceKeys)if(paint[id][k]&&!q.paint?.[id]?.[k])spread.push([id,k])
  for(const [id,a] of Object.entries(q.paint||{})){
    if(id==='F1')continue
    const divider=/^D(\d+)$/.exec(id)
    if(divider||ownPiece(id)){paint[divider?'D'+(+divider[1]+n):partAfter(id,n)]=a;continue}
    for(const k of faceKeys)if(a[k]){
      if(!p.paint?.[id]?.[k])spread.push([id,k])
      ;(paint[id]??={})[k]=a[k]
    }
  }
  return {paint,spread,notes}
}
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
  for(const {q:z,index} of [a,b]){
    const code=moduleCode(index)
    const detail=z.details?.find(d=>!/^V\d+\.\d+$/.test(d.target)&&!partsByBay.test(d.target))
    if(detail){
      const what=code+' · accessorio su '+detail.target+' senza destinazione certa'
      add(what+'. Rimuovilo prima di unire le casse.','detail','manual',what)
    }
    if(z.fastenerOverrides) add(code+' ha scelte per giunto interne al modulo. Verificale prima di unire.','local','manual',code+' · scelte interne al modulo')
    if(z.mitres?.length||z.mitresBefore?.length||z.supports&&!['none','dividers'].includes(z.supports.mode)||z.fittings?.length||z.order&&Object.values(z.order).some(Boolean))
      add('Verifica prima biselli, supporti personalizzati o articoli associati alle singole casse.','custom','manual','spigoli a 45°, supporti o articoli legati a una sola cassa')
    if(Object.keys(z.finishes||{}).some(id=>!partsByBay.test(id)))
      add('Sono presenti finiture individuali della struttura. Uniformale prima di eliminare un fianco.','finishes','manual','finiture diverse su singoli pannelli della scocca')
    if(z.matching?.scope==='selection')add('Sciogli il gruppo locale di venatura selettiva prima della fusione.','selection','manual','gruppo di vena su pezzi scelti da sciogliere')
  }
  const local=hasZones(p.paint)||hasZones(q.paint)
  if(local)add('Togli le zone «Solo il vano» prima di fondere le casse. I loro confini cambierebbero.','paint','manual','pittura delimitata sui vani')
  const clash=!local&&paintClash(p,q)
  if(clash)add('Il colore a mano di '+clash+' è diverso nei due moduli: nella cassa unita è un pezzo solo. Uniformalo o toglilo prima di unire.','paint','manual','colore a mano diverso su '+clash)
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
// Solo i contatti che conservano gli stessi pannelli esterni o un vano
// identificabile possono cambiare codice. Un fianco interno diventa un altro pezzo.
function transferChoices(file,left,right,rear,n){
  const prefix=i=>'U'+(file.modules[i].joinId??i+1)+'-'
  const first=prefix(rear?right:left),second=prefix(rear?left:right),dest=prefix(left)
  const changes=[],memo={}
  for(const [ref,value] of Object.entries(file.fastenerOverrides||{})){
    const parts=ref.split('|')
    if(!parts.some(x=>x.split('+').some(id=>id.startsWith(first)||id.startsWith(second)))){memo[ref]=value;continue}
    const stop=()=>mismatch('Il giunto '+ref+' non ha una destinazione certa. Rivedi la scelta locale prima di unire.')
    const start=parts[0].startsWith(first)?first:second
    if(!parts.every(id=>id.startsWith(start))||ref.includes('+'))stop()
    const ids=parts.map(id=>id.slice(start.length)),shift=start===first?0:n
    if(ids.includes(shift?'F1':'F2')||!ids.some(id=>/^(F[12]|D\d+)$/.test(id)||partsByBay.test(id)))stop()
    const to=ids.map(id=>dest+(/^D\d+$/.test(id)?'D'+(+id.slice(1)+shift):partAfter(id,shift))).join('|')
    if(Object.hasOwn(memo,to))stop()
    memo[to]=value
    changes.push({ref,to})
  }
  if(changes.length)file.fastenerOverrides=memo
  return changes
}
export function fuseModules(file,i,j){
  if(i===j||!file.modules[i]||!file.modules[j])mismatch('Seleziona una coppia di moduli.')
  const units=modulePositions(file,isWall),left=Math.min(i,j),right=Math.max(i,j)
  const a=units[left],b=units[right]
  if(a.q.rearSide||b.q.rearSide)mismatch('I vani sul retro non si possono conservare in una cassa sola.')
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
  const rear=a.side==='rear',coats=p.paint||q.paint?fusePaint(p,q,n,(rear?[right,left]:[left,right]).map(moduleCode)):null
  const transfers=[]
  if(p.details?.length||q.details?.length){
    combined.details=[]
    for(const [z,shift,i] of [[p,0,rear?right:left],[q,n,rear?left:right]])for(const detail of z.details||[]){
      const target=partAfter(detail.target,shift).replace(/^V(\d+)\./,(_,v)=>'V'+(+v+shift)+'.')
      combined.details.push({...structuredClone(detail),target})
      transfers.push(moduleCode(i)+' · accessorio su '+detail.target+' → '+target)
    }
  }
  if(coats){
    if(Object.keys(coats.paint).length)combined.paint=coats.paint
    else delete combined.paint
  }
  if(!p.matching&&q.matching)combined.matching=structuredClone(q.matching)
  if(p.base)combined.supports={mode:'dividers',count:combined.bays.length-1,centers:[]}
  const next=structuredClone(file)
  next.modules[left]={...next.modules[left],type:'custom',q:readProject(combined)}
  const moved=transferChoices(next,left,right,rear,n)
  next.modules.splice(right,1)
  if(next.matching?.ids?.length)next.matching.ids=next.matching.ids.map(id=>{
    const match=/^M(\d+)-(.+)$/.exec(id)
    if(!match)return id
    const k=+match[1]-1
    if(k===left||k===right)return moduleCode(left)+'-'+partAfter(match[2],(units[k].q===p)?0:n)
    return moduleCode(k-(k>right?1:0))+'-'+match[2]
  })
  const clean=readKitchen(next),result=assemble(clean),joined=result.units[left]
  if(joined.model.detailIssue)mismatch(joined.model.detailIssue)
  if(moved.length){
    const choices=new Map(jointChoices(clean,result.model).map(o=>[o.ref,o]))
    for(const {ref,to} of moved){
      const item=choices.get(to)
      if(item?.problem?.stale)mismatch('1 giunto da verificare. '+item.problem.reason)
      if(!item||item.problem||!item.custom)mismatch('Il giunto '+ref+' non si può trasferire su '+to+'. Verifica la scelta locale.')
      transfers.push('Giunto '+ref+' → '+to)
    }
  }
  if(joined.model.recessIssues?.length)mismatch(joined.model.recessIssues[0])
  if(joined.model.hardwareIssues.length)mismatch(joined.model.hardwareIssues[0])
  if(joined.model.issues.length)mismatch(joined.model.issues[0])
  return {file:clean,index:left,result,unit:joined,transfers,notes:coats?paintNotes(coats,joined):[]}
}
// Ciò che l'unione fa alla vernice, detto a chi conferma: facce tolte, pezzi
// che non esistono più e colori che ora valgono per tutto il pezzo unito.
function paintNotes({paint,spread,notes},joined){
  const kept=joined.q.paint||{},part=id=>joined.model.parts.find(o=>o.id===id)
  const lost=Object.keys(paint).filter(id=>!kept[id])
  return [...notes,...lost.map(id=>'tolto da '+id+': il pezzo non esiste nella cassa unita'),
    ...spread.filter(([id])=>kept[id]&&part(id)).map(([id,k])=>id+' · '+faceLabel(part(id),k)+' · '+colourName(kept[id][k])+': vale ora per tutta la faccia del pezzo unito')]
}
