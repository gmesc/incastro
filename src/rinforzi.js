import {fmt,round} from './misure.js'
import {depth,widthsOf,floorSides} from './mobile.js'
import {readNum} from './quoteprofilo.js'

const modes=[['none','Nessuno'],['uniform','Equidistanti'],['dividers','Sotto i divisori'],['manual','Manuali']]
const limit=24
export const supportDefaults=()=>({mode:'none',count:1,centers:[]})

// Distanze assolute dal lato esterno sinistro. Le spalle a terra e i
// traversi Z3/Z4 hanno la stessa funzione geometrica ai due estremi.
const edge=p=>round(p.t+(floorSides(p)?0:20))
const length=(p,D)=>round(D-60-2*p.t)
function dividerCenters(p){
  let x=p.t
  return widthsOf(p).slice(0,-1).map(w=>{
    x=round(x+w+p.t)
    return round(x-p.t/2)
  })
}
export function supportCenters(p){
  const s=p.supports
  if(!p.base||!s||s.mode==='none')return []
  if(s.mode==='dividers')return dividerCenters(p)
  if(s.mode==='manual')return [...s.centers]
  const left=edge(p),gap=(p.w-2*left-s.count*p.t)/(s.count+1)
  return Array.from({length:s.count},(_,i)=>round(left+p.t/2+i*p.t+(i+1)*gap))
}

function positionsError(p,centers){
  const min=round(edge(p)+p.t/2),max=round(p.w-min)
  if(round(p.w-2*edge(p)-centers.length*p.t)<0)
    return 'Spazio insufficiente nello zoccolo. Riduci il numero di supporti o aumenta la larghezza.'
  for(const [i,x] of centers.entries()){
    if(x<min||x>max)return 'Centro Z'+(5+i)+' fuori dallo zoccolo. Usa quote tra '+fmt(min)+' e '+fmt(max)+' mm da sinistra.'
    if(i&&round(x-centers[i-1])<p.t)return 'I supporti devono avere centri crescenti, distanti almeno '+fmt(p.t)+' mm.'
  }
}
export function checkSupports(p,range){
  const s=p.supports
  if(s===undefined)return
  if(!s||typeof s!=='object'||Array.isArray(s)||!modes.some(([key])=>key===s.mode))
    throw Error('Modalità dei supporti dello zoccolo non valida.')
  range(s.count,1,limit,'Numero di supporti',1)
  if(!Array.isArray(s.centers)||s.centers.length>limit||s.mode==='manual'&&!s.centers.length)
    throw Error('Inserisci da 1 a '+limit+' centri dei supporti separati da spazi.')
  for(const x of s.centers)range(x,0,6000,'Centro del supporto da sinistra',.001)
  const centers=supportCenters(p)
  if(!centers.length)return
  if(length(p,depth(p))<40)throw Error('Per i supporti servono almeno 40 mm liberi tra Z1 e Z2. Aumenta la profondità o disattiva i supporti.')
  const problem=positionsError(p,centers)
  if(problem)throw Error(problem)
}

// Agisce sulla bozza modificabile. Il normale validate del progetto
// controlla anche le quote dopo modifiche di larghezza, spessore e vani.
export function setSupport(p,key,value){
  const s=p.supports??=supportDefaults()
  if(key==='mode'){
    if(value==='manual'&&(!s.centers.length||positionsError(p,s.centers))){
      const current=supportCenters(p)
      s.centers=current.length?current:[round(p.w/2)]
    }
    s.mode=value
  }else if(key==='count')s.count=readNum(String(value))
  else if(key==='centers'){
    const raw=String(value).trim()
    s.centers=raw?raw.split(/[\s;]+/).map(readNum):[]
  }
}

export function addSupports(p,D,add){
  for(const [i,x] of supportCenters(p).entries()){
    const piece=add('Z'+(5+i),'Supporto interno '+(i+1),'base',x-p.t/2,0,-D+20+p.t,
      p.t,p.base,length(p,D),'T')
    piece.support=true
    piece.centerX=x
  }
}

// Luce libera fra le facce dei traversi, nel tratto compreso tra Z1 e
// Z2. È una misura geometrica, indipendente dal calcolo sui ripiani.
export function supportStats(p,m){
  const members=m.parts.filter(o=>o.support)
  if(!members.length)return null
  const dividers=m.parts.filter(o=>o.role==='divider')
  const aligned=dividers.filter(wall=>members.some(o=>o.centerX===round(wall.xyz[0]+wall.t/2)))
  const spans=[]
  let from=edge(p),area=0
  for(const member of members){
    spans.push(member.xyz[0]-from)
    from=member.xyz[0]+member.t
    area+=member.t*member.size[2]
  }
  spans.push(p.w-edge(p)-from)
  return {count:members.length,area:round(area),maxGap:round(Math.max(...spans)),
    aligned:aligned.map(o=>o.id),other:dividers.filter(o=>!aligned.includes(o)).map(o=>o.id)}
}

// Vista dall'alto, fronte in basso. Le frecce indicano gli assi dei
// divisori e permettono un riscontro anche con centri manuali.
function scheme(p,centers){
  const {w,t}=p,D=depth(p),floor=floorSides(p),inset=floor?t:20
  const sx=256/w,sy=50/D,x=u=>round(4+sx*u)
  const rect=(u,v,a,b,fill='#dfc5a1')=>'<rect x="'+x(u)+'" y="'+round(11+v*sy)+'" width="'+round(a*sx)+'" height="'+round(b*sy)+'" fill="'+fill+'"/>'
  const dividers=dividerCenters(p)
  return '<svg width="100%" viewBox="0 0 264 78" role="img" aria-label="Pianta dello zoccolo. Supporti in verde, fronte in basso.">'+
    rect(0,0,w,D,'#f6f5ef')+'<g stroke="#786346" stroke-width=".5">'+
    rect(inset,20,w-2*inset,t)+rect(inset,D-40-t,w-2*inset,t)+
    (floor?rect(0,0,t,D)+rect(w-t,0,t,D):rect(20,20+t,t,length(p,D))+rect(w-20-t,20+t,t,length(p,D)))+
    centers.map(u=>rect(u-t/2,20+t,t,length(p,D),'#176546')).join('')+'</g>'+
    dividers.map(u=>'<path d="M'+x(u)+' 9l-3 -5h6Z" fill="#53595a"/>').join('')+
    '<text x="132" y="74" text-anchor="middle" font-size="10" fill="#53595a">Fronte'+(dividers.length?' · ▼ asse divisorio':'')+'</text></svg>'
}

export function supportFields(p,{select,field},prefix=''){
  if(!p.base)return ''
  const s=p.supports||supportDefaults(),key=prefix+'supports.'
  let html='<div class="fits">'+select(key+'mode','Supporti',s.mode,modes)+'</div>'
  if(s.mode==='none')return html
  if(s.mode==='uniform')html+=field(key+'count','Numero supporti',s.count,'','pz')
  const centers=supportCenters(p)
  if(!centers.length)return html+'<p class="note">Nessun divisorio. Aggiungi un vano o scegli supporti equidistanti.</p>'
  if(s.mode==='manual')html+='<label class="line" style="display:grid"><span>Centri da sinistra · mm</span>'+
    '<input type="text" autocomplete="off" data-field="'+key+'centers" value="'+centers.map(fmt).join(' ')+'"></label>'+
    '<p class="note">Misura dal lato esterno sinistro. Separa le quote crescenti con spazi.</p>'
  const label=centers.length===1?'1 supporto':centers.length+' supporti'
  html+=scheme(p,centers)+'<p class="note">'+label+' tra Z1 e Z2 · '+[length(p,depth(p)),p.base,p.t].map(fmt).join(' × ')+' mm.'
  if(s.mode!=='manual')html+=' Centri da sinistra in mm · '+centers.map(fmt).join(' · ')+'.'
  return html+'</p>'
}
