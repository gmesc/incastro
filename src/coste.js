import {axesOf,axisOf} from './giunti-pannelli.js'
import {round,fmt} from './misure.js'

const face=(id,axis,sign,label,role)=>({id,axis,sign,label,role})
export const edgeKey=(a,b)=>[a,b].sort().join(':')
const joint=(a,b,prefix='')=>({a,b,key:edgeKey(a.id,b.id),label:prefix+a.label+' · '+b.label})
const pairs=faces=>faces.flatMap((a,i)=>faces.slice(i+1).filter(b=>a.axis!==b.axis).map(b=>joint(a,b)))
const left=face('F1',0,-1,'Sinistra','side'),right=face('F2',0,1,'Destra','side')
const top=face('C1',1,1,'Cielo','top'),bottom=face('B1',1,-1,'Fondo','bottom')
const front=face('V1',2,1,'Fronte','wall'),back=face('V2',2,-1,'Retro','wall')

export function volumeFaces(p){
  const {faces,opening,lid}=p.volume
  const closed=faces===6
  return [...(!lid&&(closed||faces===5&&opening==='bottom')?[top]:[]),
    ...(closed||faces===5&&opening==='top'?[bottom]:[]),left,right,front,back]
}
export const legNames=['anteriore sinistra','anteriore destra','posteriore sinistra','posteriore destra']
export function legFaces(p,i){
  const box=p.table.legs==='scatola',base='G'+(i+1)+'.'
  const walls=[face(base+1,0,-1,'Sinistra','leg'),face(base+2,0,1,'Destra','leg'),
    face(base+3,2,1,'Fronte','leg'),face(base+4,2,-1,'Retro','leg')]
  return box?walls:[walls[i%2===0?1:0],walls[i<2?2:3]]
}
const freeEdges=[['sx',0,-1,'Sinistra'],['dx',0,1,'Destra'],['fronte',2,1,'Fronte'],['retro',2,-1,'Retro']]
function rim(label,id,count){
  return freeEdges.map(([key,axis,sign,side])=>({key:id+':'+key,free:true,label:label+' · '+side,axis,sign,
    ids:axis===2?[id+(sign>0?1:count)]:Array.from({length:count},(_,i)=>id+(i+1))}))
}
export function mitreOptions(p){
  if(p.family==='volume')return [...pairs(volumeFaces(p)),...(p.volume.lid?rim('Coperchio','CO',1):[])]
  if(p.family==='table'){
    const edges=['scatola','elle'].includes(p.table.legs)?legNames.flatMap((name,i)=>
      pairs(legFaces(p,i)).map(o=>({...o,label:'Gamba '+(i+1)+' · '+o.label,group:name}))):[]
    return [...edges,...rim('Piano','P',p.table.top==='solid'?p.table.boards:1)]
  }
  // I fianchi a terra attraversano il piano del fondo. Non sono due teste.
  const caps=[...(p.builtin?[]:[top]),...(p.base&&p.floorSides||p.builtin?[]:[bottom])]
  const body=caps.flatMap(a=>[joint(a,left),joint(a,right)])
  if(p.base&&!p.floorSides&&!p.builtin&&p.plinth?.rails!==1){
    const plinth=[face('Z1',2,1,'Fronte','base'),face('Z2',2,-1,'Retro','base'),
      face('Z3',0,-1,'Sinistra','base'),face('Z4',0,1,'Destra','base')]
    body.push(...pairs(plinth))
  }
  return body
}

function vertices(p){
  const faces=volumeFaces(p)
  const on=axis=>faces.filter(a=>a.axis===axis)
  return on(0).flatMap(a=>on(1).flatMap(b=>on(2).map(c=>[a,b,c])))
}
// Su un vertice comune, due tagli passanti a 45° ne richiedono un terzo.
// Con un solo taglio la faccia ortogonale deve coprire entrambe le teste
// oppure essere compresa fra entrambe. Cerca prima l'ordine tradizionale.
export function completeCorners(p,keys){
  const selected=new Set(keys)
  if(p.family==='volume'){
    const corners=vertices(p).map(s=>pairs(s).map(o=>o.key))
    let changed=true
    while(changed){
      changed=false
      for(const list of corners)if(list.filter(k=>selected.has(k)).length===2){
        list.forEach(k=>selected.add(k))
        changed=true
      }
    }
  }
  return [...selected]
}
export function volumeOrder(p){
  const faces=volumeFaces(p)
  if(!p.mitres?.length)return faces
  const set=new Set(p.mitres)
  const rules=[]
  for(const vertex of vertices(p)){
    const joins=pairs(vertex).filter(o=>set.has(o.key))
    if(joins.length===2)throw Error('Al vertice fra '+vertex.map(o=>o.label).join(', ')+' completa i tre spigoli a 45° o mantienine uno solo.')
    if(joins.length===1){
      const [{a,b}]=joins
      rules.push([a,b,vertex.find(o=>o!==a&&o!==b)])
    }
  }
  const sort=(chosen,left)=>{
    if(!left.length)return chosen
    for(const f of left){
      if(rules.some(([a,b,c])=>c===f&&chosen.includes(a)!==chosen.includes(b)))continue
      const order=sort([...chosen,f],left.filter(o=>o!==f))
      if(order)return order
    }
  }
  const order=sort([],faces)
  if(!order)throw Error('Gli spigoli scelti richiedono tagli interrotti. Seleziona una fascia continua oppure tutte le coste.')
  return order
}
export function validateEdges(p){
  const memo={}
  if(p.mitresBefore!==undefined){
    const keys=p.mitresBefore
    const possible=new Set(mitreOptions({...p,base:1,floorSides:false,plinth:undefined}).map(o=>o.key).filter(k=>/^(Z|B)/.test(k)))
    if(p.family||p.builtin||!Array.isArray(keys)||keys.length>6||!keys.every(k=>possible.delete(k)))throw Error('Spigoli dell’appoggio precedente non validi.')
    if(keys.length)memo.mitresBefore=[...keys]
  }
  if(p.mitres===undefined)return memo
  if(!Array.isArray(p.mitres)||p.mitres.length>24)throw Error('Elenco delle coste a 45° non valido.')
  const valid=new Set(mitreOptions(p).map(o=>o.key))
  for(const k of p.mitres)if(!valid.delete(k))throw Error('Spigolo non disponibile o duplicato per il taglio a 45°.')
  if(p.family==='volume')volumeOrder(p)
  if(p.family==='table'&&p.mitres.some(k=>k.startsWith('P:'))){
    const t=p.table.topT
    if(p.table.inset<t||p.table.top==='solid'&&Math.floor(p.d/p.table.boards)<=t)
      throw Error('Aumenta lo sbalzo e la larghezza delle tavole per liberare la costa inclinata del piano.')
  }
  return {...memo,mitres:[...p.mitres]}
}

export const edgeName=(axis,sign)=>[['sinistra','destra'],['basso','alto'],['retro','fronte']][axis][Number(sign>0)]
function addCut(o,axis,sign,outer,other){
  const cut={axis,sign,outer,other,edge:edgeName(axis,sign),longFace:edgeName(axisOf(o),outer)}
  ;(o.mitres??=[]).push(cut)
}
function extend(o,target,mate){
  const {axis,sign}=mate
  const delta=round(sign>0?target.xyz[axis]+target.t-o.xyz[axis]-o.size[axis]:o.xyz[axis]-target.xyz[axis])
  if(delta!==0&&delta!==o.t)throw Error('Spessore incompatibile con lo spigolo '+o.id+' ↔ '+target.id+'.')
  if(sign<0)o.xyz[axis]=round(o.xyz[axis]-delta)
  o.size[axis]=round(o.size[axis]+delta)
  const [a,b]=axesOf(o)
  o.a=o.size[a];o.b=o.size[b]
  if(o.groove)o.groove.length=o.a
}
// I pezzi rimangono riferiti alla punta lunga. Solo le connessioni diritte
// sopravvissute vengono consegnate al calcolo DOMINO.
export function applyMitres(p,parts,connections,links){
  if(!p.mitres?.length)return {connections,links}
  const selected=new Set(p.mitres),byId=new Map(parts.map(o=>[o.id,o]))
  for(const cut of mitreOptions(p)){
    if(!selected.has(cut.key))continue
    if(cut.free){
      for(const id of cut.ids)addCut(byId.get(id),cut.axis,cut.sign,1,'')
      continue
    }
    const {a,b}=cut,first=byId.get(a.id),second=byId.get(b.id)
    extend(first,second,b);extend(second,first,a)
    addCut(first,b.axis,b.sign,a.sign,b.id)
    addCut(second,a.axis,a.sign,b.sign,a.id)
  }
  const remaining=connections.filter(c=>!selected.has(edgeKey(c.edge,c.face)))
  for(const c of remaining){
    const a=byId.get(c.edge),b=byId.get(c.face),axis=axisOf(a)
    c.lo=round(a.xyz[axis]-b.xyz[axis]);c.hi=round(c.lo+a.t);c.at=round(c.lo+a.t/2)
  }
  return {connections:remaining,links:links.filter(([a,b])=>!selected.has(edgeKey(a,b)))}
}
export function mitreLabel(o){
  return (o.mitres||[]).map(c=>'45° '+c.edge+(c.other?' ↔ '+c.other:'')+' · punta lunga '+c.longFace).join(' / ')
}
export function shortSide(o,axis){
  return round(o.size[axis]-(o.mitres||[]).filter(c=>c.axis===axis).length*o.t)
}
export function cutDescription(o){
  if(!o.mitres?.length)return ''
  const [a,b]=axesOf(o)
  return mitreLabel(o)+' · punte lunghe '+fmt(o.a)+' × '+fmt(o.b)+' mm · corte '+fmt(shortSide(o,a))+' × '+fmt(shortSide(o,b))+' mm'
}
export function mitreInstruction(parts){
  const edges=parts.flatMap(o=>(o.mitres||[]).filter(c=>!c.other||o.id<c.other).map(c=>o.id+(c.other?' ↔ '+c.other:' '+c.edge)))
  if(!edges.length)return ''
  return 'Coste a 45° · '+edges.join(', ')+'. Controlla le punte lunghe, prova gli accoppiamenti a secco e verifica la squadra. Sugli spigoli inclinati sono escluse le mortase diritte. Definisci i rinforzi prima dell’incollaggio.'
}

// Sezione esatta del grezzo contro i semipiani delle coste. Serve anche
// sulle singole porzioni residue dopo la sottrazione di gole e mortase.
export function clipBevels(o,f,c,[x,y,X,Y]){
  let loop=[[x,y],[X,y],[X,Y],[x,Y]]
  for(const cut of o.mitres||[]){
    const k=axisOf(o),axis=cut.axis
    const sign=o.turned&&axis!==1?-cut.sign:cut.sign
    const outer=o.turned&&k!==1?-cut.outer:cut.outer
    const level=(a,dir)=>o.xyz[a]+(dir>0?o.size[a]:0)
    const at=(q,a)=>a===f.axis?c:q[a===f.u?0:1]
    const distance=q=>sign*(at(q,axis)-level(axis,sign))-outer*(at(q,k)-level(k,outer))
    const clipped=[]
    for(const [i,a] of loop.entries()){
      const b=loop[(i+1)%loop.length],s=distance(a),t=distance(b)
      if(s<=1e-7)clipped.push(a)
      if(s>1e-7&&t< -1e-7||s< -1e-7&&t>1e-7)clipped.push(a.map((v,j)=>v+(b[j]-v)*s/(s-t)))
    }
    loop=clipped
  }
  return loop
}
export function sectionBevels(part,patches,outline,f,c){
  if(!part.mitres?.length)return {}
  return {contour:clipBevels(part,f,c,outline),polygons:patches.map(r=>clipBevels(part,f,c,r)).filter(loop=>loop.length>2)}
}
