import {round,fmt} from './misure.js'

// Tutte le sedi sono memorizzate nel riferimento del singolo pannello,
// prima dell'eventuale rotazione in una composizione. Start segue X o Y,
// offset parte dal retro. Il segno indica la normale uscente della faccia.
export const channelFaces={dx:[0,1],sx:[0,-1],sopra:[1,1],sotto:[1,-1]}
export const routeKey=(source,id,face)=>source+'-'+id+'-'+face
export const routeDepth=(q,source,id,face,depth)=>q.corrections?.depths?.[routeKey(source,id,face)]??depth
// Una correzione appartiene alla geometria che l'ha generata. I tre editor
// passano gli stessi nomi di campo. L'apertura, le maniglie e gli altri
// parametri indipendenti dalla lavorazione lasciano intatta la scelta.
const related=new Set(['t','w','h','d','base','baseOn','hasBase','floorSides','topFit','bottomFit','baseToBottom',
  'baseDomino','plinth','thickness','boardDepth','board','groove','back','backMode','backInset','domino','method','stock',
  'gap','frontT','mitre','mitresEnabled','fixed','uniformWidth','uniformHeight','n','bays','rows','band','shelves'])
export const trackFields=['system','count','strip','play','depth','railW','lowCut','highCut']
export function discardCorrections(q,field){
  const c=q.corrections
  if(!c)return
  const [key,name]=field.split('.')
  if(key==='sliding'){
    if(name&&!trackFields.includes(name))return
    // La regolazione della pista lascia al suo posto la schiena corretta.
    for(const k of Object.keys(c.depths||{}))if(/^G[IS]/.test(k))delete c.depths[k]
    for(const k of Object.keys(c.joints||{}))if(/^Z[134]-B/.test(k))delete c.joints[k]
    if(c.depths&&!Object.keys(c.depths).length)delete c.depths
    if(c.joints&&!Object.keys(c.joints).length)delete c.joints
    if(c.depths||c.joints)return
  }else if(!related.has(key)||field==='domino.wood'||field==='domino.locating')return
  delete q.corrections
}
export function routesOf(part,groove){
  const list=part.routes||[]
  if(!part.groove)return list
  const g=part.channel||groove
  if(!g)return list
  const {face,length}=part.groove
  return [{...g,start:0,face,length,type:'back',source:'S1',key:routeKey('S1',part.id,face)},...list]
}
export function routeBox(part,r,world=true){
  const [axis,normal]=channelFaces[r.face],run=1-axis
  const lo=[0,0,r.offset],hi=[...part.size]
  if(normal>0)lo[axis]=round(hi[axis]-r.depth)
  else hi[axis]=r.depth
  hi[2]=round(lo[2]+r.width)
  lo[run]=r.start
  hi[run]=round(r.start+r.length)
  for(let k=0;k<3;k++){
    if(world&&part.turned&&k!==1)[lo[k],hi[k]]=[part.size[k]-hi[k],part.size[k]-lo[k]]
    const shift=world?part.xyz[k]:-part.size[k]/2
    lo[k]=round(lo[k]+shift);hi[k]=round(hi[k]+shift)
  }
  return {lo,hi,axis,run}
}
export function addRoute(o,source,type,face,offset,width,depth,start,length,bit){
  const r={source,type,face,offset:round(offset),width:round(width),depth,start:round(start),length:round(length),
    key:routeKey(source,o.id,face),...(bit?{bit}:{})}
  const {lo,hi}=routeBox(o,r)
  if(!(length>0&&width>0&&depth>0&&depth<o.t)||lo.some((v,i)=>v<o.xyz[i]-.001||hi[i]>o.xyz[i]+o.size[i]+.001))
    throw Error(o.id+' · La sede di '+source+' oltrepassa il pannello. Controlla profondità e posizione.')
  ;(o.routes??=[]).push(r)
  return r
}
export function routeIssues(parts,groove){
  const issues=[]
  for(const piece of parts.filter(o=>o.routes)){
    const all=routesOf(piece,groove).map(r=>({...routeBox(piece,r),r}))
    for(const [i,a] of all.entries())for(const b of all.slice(i+1)){
      if(a.lo.every((v,k)=>v<b.hi[k]-.001&&a.hi[k]>b.lo[k]+.001)||
        a.r.face!==b.r.face&&a.lo.every((v,k)=>v<=b.hi[k]+.001&&a.hi[k]>=b.lo[k]-.001)){
        issues.push(piece.id+' · Si incontrano le sedi di '+a.r.source+' e '+b.r.source+'. Rivedi rientri e profondità.')
      }
    }
  }
  return issues
}
export function backSeats(g){
  if(!g.depths)return 'Con la schiena centrata, la presa teorica è '+fmt(g.depth-g.play/2)+' mm per lato.'
  return 'Prese nei quattro pezzi con il gioco ripartito · '+['F1','F2','B1','C1'].map((id,i)=>id+' · '+fmt(g.depths[i]-g.play/2)+' mm').join(' / ')+'.'
}
export function routeLabel(r){
  return (r.type==='track'?'Pista ':'Schiena ')+r.source+' · '+r.face+' · da '+fmt(r.start)+' a '+fmt(r.start+r.length)+
    ' mm · dal retro '+fmt(r.offset)+' mm · larghezza '+fmt(r.width)+' mm · profondità '+fmt(r.depth)+' mm'
}
export function readCorrections(p){
  const v=p.corrections,copy={}
  if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Controlla le correzioni delle lavorazioni.')
  for(const name of ['depths','joints']){
    if(v[name]===undefined)continue
    const set=v[name]
    if(!set||typeof set!=='object'||Array.isArray(set)||Object.keys(set).length>500)throw Error('Troppe correzioni locali.')
    copy[name]={}
    for(const [k,a] of Object.entries(set)){
      if(name==='depths'){
        if(!/^(S|GI|GS)\d{1,3}-[RDFCB]\d{1,3}(\.\d{1,2})?-(sx|dx|sopra|sotto)$/.test(k)||!Number.isFinite(a)||a<1||a>40)
          throw Error('Controlla le profondità locali delle cave.')
        copy[name][k]=a
      }else{
        if(!/^[A-Z]{1,2}\d{1,3}(\.\d{1,2})?-[A-Z]{1,2}\d{1,3}(\.\d{1,2})?$/.test(k)||!a||typeof a.size!=='string'||!/^\d{1,2}x\d{2,3}$/.test(a.size)||
          ![a.at,a.edge,a.face].every(n=>Number.isFinite(n)&&n>0&&n<=70))throw Error('Controlla la correzione del giunto DOMINO.')
        copy[name][k]={size:a.size,at:a.at,edge:a.edge,face:a.face}
      }
    }
  }
  return copy
}
