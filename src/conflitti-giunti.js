import {jointChoices,chooseFastener,fixingTypes,woodOf} from './giunti-locali.js'
import {connectorShort} from './serraggio.js'
import {markRange} from './domino.js'
import {proposeBottomJoints} from './correzioni-giunti.js'
import {fmt,round} from './misure.js'

const mm=v=>fmt(v)+' mm'
// Con la tracciatura sospesa i tasselli esistono solo in bozza: servono a
// vedere il conflitto e a provare una correzione, mai a stampare.
export const solid=m=>m?.dominoDraft&&!m.joints.length?{...m,...m.dominoDraft}:m
// Quota di un punto lungo il contatto, dall'inizio del giunto.
export const quota=(q,point)=>round((point[q.c.run]-q.start[q.c.run])*q.direction)
export const woodQuotas=(model,q)=>q.domino?model.tenons.filter(t=>t.joint===q.domino.joint).map(t=>quota(q,t.point)).sort((a,b)=>a-b):[]
// Tratto ammesso per i centri dei tasselli, nelle quote del giunto q: lo
// stesso limite che applica il calcolo, cava della schiena compresa.
export function woodRange(model,q){
  const row=q.domino&&model.joints[q.domino.joint]
  if(!row)return null
  const now=woodQuotas(model,q),length=q.c.length,back=q.direction!==(q.c.run===2?-1:1)
  const offset=now.length?round((back?length-now.at(-1):now[0])-row.marks[0]):0
  const [low,high]=markRange(row,length,offset)
  return back?[round(length-high),round(length-low)]:[low,high]
}
const kitName=key=>key==='cam34'?'l’eccentrico':key==='m6'?'la vite M6':fixingTypes.includes(key)?'il '+connectorShort[key]:'il connettore'

function why(q){
  const t=q.problem,d=t.diagnosis
  if(t.stale||!d)return t.detail||t.reason
  const missing=Number.isFinite(d.actual)&&d.required>d.actual?' · mancano '+mm(round(d.required-d.actual)):''
  if(d.label==='Distanza fra le sedi')return kitName(t.key)+' non ha posto accanto '+
    (d.row!=null?'al tassello in legno a '+mm(quota(q,d.near)):'a un’altra lavorazione')+missing
  if(d.label==='Lunghezza del contatto')return 'contatto di '+mm(d.actual)+' troppo corto per '+kitName(t.key)+' · servono '+mm(d.required)
  return d.label+missing
}
// Dove cade la lavorazione sul pezzo, detto come lo si misura al banco.
function where(part,point){
  const flat=part.size.indexOf(Math.min(...part.size))
  const x=mm(round(point[0]-part.xyz[0]))+' da sinistra',z=mm(round(part.xyz[2]+part.size[2]-point[2]))+' dal fronte'
  return flat===2?x:flat===1?x+' e '+z:z
}

// Un elemento per conflitto. I giunti uguali condividono «same» e si
// contano in una riga sola; la vista nel modello li scorre uno a uno.
export function conflictItems({file,model,units}){
  const list=[],combined=!!file.modules
  const whole=solid(model),parts=new Map(whole.parts.map(o=>[o.id,o]))
  const label=(id,map=parts)=>((map.get(id)?.name||'')+' '+id).trim()
  // Le traverse dello zoccolo si chiamano per nome, non solo con la sigla.
  const owner=(id,map)=>(name=>/^Traversa /.test(name)?'della '+name[0].toLowerCase()+name.slice(1)+' '+id:/^Traverso /.test(name)?'del '+name[0].toLowerCase()+name.slice(1)+' '+id:'di '+id)(map.get(id)?.name||'')
  if(model.connectors)for(const q of jointChoices(file,whole)){
    const t=q.problem
    // Con la tracciatura sospesa ogni fissaggio ripete lo stesso avviso: la causa ha già la sua riga.
    if(!t||t.orphan||!t.stale&&model.issues?.some(s=>t.detail?.endsWith(s)))continue
    const d=t.diagnosis,a=parts.get(q.edge),b=parts.get(q.face)
    list.push({kind:t.stale?'stale':'kit',ref:q.ref,edge:q.edge,face:q.face,q,text:label(q.edge)+' ↔ '+label(q.face)+' · '+why(q),
      same:[t.stale?'stale':'kit',a.role,b.role,q.c.run,q.c.length,q.edgeT,q.faceT,t.key,t.system,d?.label,d?.actual,d?.required,d?'':t.detail].join('|')})
  }
  for(const u of units){
    const m=solid(u.model),own=new Map(m.parts.map(o=>[o.id,o]))
    const prefix=combined?'U'+(u.joinId??u.index+1)+'-':''
    for(const o of u.model.dominoConflicts||[]){
      const part=own.get(o.part),rowA=m.joints[o.a.joint],rowB=o.b&&m.joints[o.b.joint]
      // Si corregge la fila dello zoccolo o della schiena: quelle della scocca portano il carico.
      const pick=rowB&&(rowB.family||!rowA.family)?o.b:o.a,row=m.joints[pick.joint]
      const what=o.kind==='mortise'?'due mortase si incontrano a '+where(part,o.b.point):
        'la mortasa '+owner(row.edge,own)+' incontra '+(o.kind==='mitre'?'la costa a 45°':o.route.type==='track'?'la pista':'la cava della schiena')
      list.push({kind:o.kind,unit:u.index,ref:prefix+row.edge+'|'+prefix+row.face,edge:row.edge,face:row.face,conflict:o,
        text:(combined?u.id+' · ':'')+label(o.part,own)+' · '+what,
        same:[o.kind,u.index,part.role,o.overlap,own.get(rowA.edge)?.role,rowB&&own.get(rowB.edge)?.role,row.edge].join('|')})
    }
  }
  return list
}
export function groupConflicts(items){
  const groups=new Map()
  for(const [index,item] of items.entries()){
    if(!groups.has(item.same))groups.set(item.same,{...item,index,members:[]})
    groups.get(item.same).members.push(item)
  }
  return [...groups.values()]
}

// Che cosa mostrare nel modello: i pezzi del nodo, le file di tasselli
// coinvolte, l'ostacolo in arancio, il conflitto in rosso e la distanza.
export const tints={obstacle:'#e87419',clash:'#c8261a'}
// Il nodo da vicino, ma con abbastanza legno attorno per capire dove si è.
function around(start,run,direction,length,span=Math.max(300,length*2.4)){
  const from=[...start]
  from[run]-=direction*(span-length)/2
  return [from,run,direction,span]
}
export function spotOf(ctx,item){
  if(item.q){
    const model=solid(ctx.model),q=item.q,d=q.problem.diagnosis
    const ids=[q.edge,q.face]
    const rows=model.joints.flatMap((j,i)=>ids.includes(j.edge)&&ids.includes(j.face)||i===d?.row?[i]:[])
    const gap=d&&Number.isFinite(d.actual)?round(d.required-d.actual):0
    return {view:ctx.view,model,ids,rows,tint:new Map(d?.row!=null?[[d.obstacle,tints.obstacle]]:[]),
      from:d?.point||q.point,to:d?.near,label:gap>0?'mancano '+mm(gap):'',frame:around(q.start,q.c.run,q.direction,q.c.length)}
  }
  const u=ctx.units[item.unit],model=solid(u.model),{a,b,kind,overlap}=item.conflict
  const rows=[a.joint,...(b?[b.joint]:[])],run=(b||a).run??2
  const ids=[...new Set([item.conflict.part,...rows.flatMap(i=>[model.joints[i].edge,model.joints[i].face])])]
  return {view:u.q,model,ids,rows,tint:new Map(b?[[a.id,tints.obstacle],[b.id,tints.clash]]:[[a.id,tints.clash]]),
    from:(b||a).point,to:b?a.point:undefined,label:kind==='mortise'?'si sovrappongono di '+mm(overlap):kind==='route'?'incontra la cava':'incontra la costa a 45°',
    frame:around((b||a).point,run,1,0)}
}

// Proposte provate sul progetto intero, sui giunti uguali in un solo
// passaggio. Ognuna porta il file pronto e gli avvisi prima e dopo.
export function proposals(ctx,preview,item){
  const all=conflictItems(ctx),before=all.length
  const members=all.filter(o=>o.same===item.same&&o.q&&o.kind==='kit'),q=item.q
  const key=q?.problem.key,d=q?.problem.diagnosis
  if(!members.length||!['kv','cam34','m6'].includes(key)||!['Distanza fra le sedi','Lunghezza del contatto'].includes(d?.label))return []
  const refs=new Set(members.map(o=>o.ref)),out=[],n=members.length
  const scope=n>1?' · '+n+' giunti uguali':' · solo '+item.edge+' ↔ '+item.face
  const check=(file,extra)=>{
    const trial=preview(file),left=conflictItems(trial)
    if(left.some(o=>refs.has(o.ref))||trial.model.issues?.length>(ctx.model.issues?.length||0))return
    return {file,before,after:left.length,...extra}
  }
  const each=fn=>members.reduce((file,o)=>chooseFastener(file,o.q,fn(o.q)),ctx.file)
  const model=solid(ctx.model),row=model.joints[d.row]
  if(d.label==='Distanza fra le sedi'&&d.row!=null&&d.row===q.domino?.joint&&!q.inherited&&!(Array.isArray(q.custom)&&(q.custom.length>1||q.custom[0].layout))){
    const need=Math.ceil(round(d.required-d.actual))
    const moved=(o,shift,follow)=>{
      const [low,high]=woodRange(model,o)
      const e=o.problem.diagnosis,from=quota(o,e.near),list=woodQuotas(model,o).map(v=>v===from?round(v+shift):v).sort((a,b)=>a-b)
      if(list[0]<low||list.at(-1)>high||list.some((v,k)=>k&&v-list[k-1]<row.pitchMin))throw Error()
      return [{key,at:follow?round(e.at+shift/2):null,wood:list}]
    }
    // Il tassello si allontana dal connettore; se non basta, il connettore
    // lo segue di metà per restare lontano anche dal tassello vicino.
    const away=quota(q,d.near)>=d.at?1:-1
    search:for(const step of [need,need+2,need+4,need+8])for(const dir of [away,-away])for(const follow of [false,true]){
      try{
        const found=check(each(o=>moved(o,step*dir,follow)),{key:'move',label:'Sposta il tassello di '+mm(step)+' per far posto al connettore'+scope})
        if(found){out.push(found);break search}
      }catch{}
    }
  }
  if(d.label==='Distanza fra le sedi'&&q.domino)try{
    const found=check(each(()=>[{key,at:null,layout:'replace'}]),{key:'replace',label:'Sostituisci il tassello con il connettore'+scope,
      note:q.domino.count===1?'Su questi giunti non resta nessun tassello in legno.':''})
    if(found)out.push(found)
  }catch{}
  try{
    const trial=proposeBottomJoints(ctx,preview,key)
    if(trial?.refs.includes(q.ref))out.push({key:'bottom',file:trial.file,before,after:conflictItems(trial).length,
      label:'Fissa le traverse sotto il fondo · '+trial.count+' contatti',note:'Altezze, vani e coprizoccolo invariati.'})
  }catch{}
  return out
}
export {woodOf}
