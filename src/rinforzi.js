import {dividerT} from './struttura.js'
import {fmt,round} from './misure.js'
import {depth,widthsOf,floorSides} from './mobile.js'
import {readNum} from './quoteprofilo.js'

export const supportModes=[['none','Nessuno'],['uniform','Equidistanti'],['dividers','Sotto i divisori'],['manual','Manuali']]
const limit=24
export const supportDefaults=()=>({mode:'none',count:1,centers:[]})

export const plinthDefaults=()=>({mode:'inset',front:40,rear:20,left:20,right:20,rails:2,short:'all'})
// Lascia che il chiamante applichi la quota. Nei moduli la variazione
// dipende dall'altezza scelta come riferimento (cassa o ingombro).
export function toggleHeight(p,on){
  if(!on){
    if(p.base)(p.plinth??=plinthDefaults()).lastHeight=p.base
    return 0
  }
  const h=p.base||p.plinth?.lastHeight||80
  if(p.plinth)delete p.plinth.lastHeight
  return h
}
// Il pannello superiore resta fermo solo quando è esplicitato un vincolo.
export function setBaseHeight(q,value,locked=false){
  if(!locked&&!q.keepHeight&&q.builtin?.kind!=='dishwasher')q.h=round(q.h+value-q.base)
  q.base=value
}
export function baseReference(q,toggle){
  return toggle('keepHeight','Blocca altezza totale',!!q.keepHeight)+
    '<p class="note">'+(q.keepHeight?'Totale fisso · '+fmt(q.h)+' mm. Lo zoccolo cambia la luce interna.':
      'Cassa fissa · '+fmt(q.h-q.base)+' mm. Lo zoccolo sposta tutto il mobile.')+'</p>'
}
export const shortModes=[['all','Tra tutte le traverse'],['alternate','Alternati'],['front','Solo fila anteriore'],['rear','Solo fila posteriore']]
export function plinthDimensions(p,D=depth(p)){
  const q=p.plinth||plinthDefaults(),flush=q.mode==='flush',floor=floorSides(p)
  const h=q.rails===1
  const front=flush||h&&floor?0:q.front,rear=h&&floor?0:flush?q.flushRear??0:q.rear
  const left=floor?p.t:flush?0:q.left,right=floor?p.t:flush?0:q.right
  const width=round(p.w-left-right),length=round(D-front-rear-(h?0:2*p.t))
  const start=round(left+(floor?0:p.t)),stop=round(p.w-right-(floor?0:p.t))
  return {D,front,rear,left,right,width,length,start,stop,rails:q.rails,short:q.short,floor}
}
export function checkPlinth(p,range){
  if(p.plinth!==undefined){
    const q=p.plinth
    if(p.family||!q||typeof q!=='object'||Array.isArray(q)||!['inset','flush'].includes(q.mode)||!shortModes.some(([k])=>k===q.short))
      throw Error('Configurazione dello zoccolo non valida.')
    for(const k of ['front','rear','left','right'])range(q[k],0,k==='front'||k==='rear'?1800:6000,'Rientro dello zoccolo')
    if(q.flushRear!==undefined)range(q.flushRear,0,1800,'Rientro della traversa posteriore')
    // Facoltativo: la quota della traversa posteriore prima dell'arretramento per i fianchi a terra.
    if(q.rearBefore!==undefined){
      const m=q.rearBefore
      if(!m||typeof m!=='object'||!['rear','flushRear'].includes(m.field))throw Error('Configurazione dello zoccolo non valida.')
      range(m.to,0,1800,'Rientro della traversa posteriore')
      if(m.from!==undefined)range(m.from,0,1800,'Rientro della traversa posteriore')
    }
    if(q.floorJoint!==undefined&&!['sides','bottom'].includes(q.floorJoint))throw Error('Scegli una posa valida per le traverse dello zoccolo.')
    range(q.rails,1,6,'Traverse dello zoccolo',1)
    if(q.lastHeight!==undefined)range(q.lastHeight,25,400,'Ultima altezza dello zoccolo')
  }
  if(!p.base)return
  const {start,stop,length,floor,rails}=plinthDimensions(p)
  if(stop-start<40)throw Error('Rientri laterali eccessivi. Lascia almeno 40 mm tra i lati dello zoccolo.')
  if(length<(rails===1?p.t+40:floor&&rails===2?0:40))
    throw Error('Il mobile è troppo poco profondo per lo zoccolo arretrato. Riduci i rientri o aumenta la profondità.')
  if(rails>2&&round(length-(rails-2)*p.t)<40*(rails-1))
    throw Error('Spazio insufficiente fra le traverse. Lascia almeno 40 mm tra due traverse consecutive.')
}
// Profondità dal filo anteriore della cassa. Z3 e Z4 restano interi,
// così gli spigoli esterni e le eventuali giunzioni a 45° non cambiano.
export function railLayout(p,D=depth(p)){
  const {front,rear,rails,short}=plinthDimensions(p,D)
  if(rails===1)return {positions:[round((D+front-rear-p.t)/2)],spans:[],rowsFor:()=>[]}
  const positions=Array.from({length:rails},(_,i)=>round(front+i*(D-front-rear-p.t)/(rails-1)))
  const spans=positions.slice(1).map((end,k)=>({k,end,length:round(end-positions[k]-p.t)}))
  const rowsFor=i=>short==='front'?[spans[0]]:short==='rear'?[spans.at(-1)]:
    short==='alternate'?[spans[i%spans.length]]:spans
  return {positions,spans,rowsFor}
}
export function plinthSummary(p){
  if(!p.base)return 'Senza zoccolo.'
  const {front,rear,left,right,rails,floor}=plinthDimensions(p)
  const flush=p.plinth?.mode==='flush'
  const side=floor?'Fianchi a terra.'+(p.plinth?.floorJoint==='bottom'&&p.baseDomino!==false?' Traverse sotto B1. Scegli il fissaggio in Giunti 3D.':''):
    flush?'Lati a filo della cassa.':'Rientri laterali di '+sb(left)+' a sinistra e '+sb(right)+' a destra.'
  function sb(v){return fmt(v)+' mm'}
  if(rails===1)return 'Zoccolo a H. Altezza '+sb(p.base)+'. Traversa centrale Z1 parallela al fronte, asse a '+sb(round(railLayout(p).positions[0]+p.t/2))+' dal fronte della cassa. '+side
  // A filo non ci sono rientri da leggere: conta solo la traversa posteriore, se arretrata.
  const insets=flush?'Traversa frontale a filo '+(floor?'dei fianchi':'della cassa')+', posteriore '+(rear?'arretrata di '+sb(rear):'a filo del retro')+'.':
    'Rientri dal corpo di '+sb(front)+' sul fronte e '+sb(rear)+' sul retro.'
  return 'Altezza '+sb(p.base)+'. '+insets+' '+side+
    (rails>2?' '+rails+' traverse inclusi Z1 e Z2. Bordi anteriori dal fronte della cassa in mm · '+railLayout(p).positions.map(fmt).join(' · ')+'.':'')
}
export function setPlinth(p,key,value){
  const q=p.plinth??=plinthDefaults()
  if(key==='rails'&&Number(value)===1&&p.mitres)p.mitres=p.mitres.filter(k=>!/^Z/.test(k))
  // Una quota scelta a mano sostituisce quella tenuta in memoria per il ritorno allo zoccolo.
  if(key===q.rearBefore?.field)delete q.rearBefore
  if(Object.hasOwn(q,key)||key==='flushRear'||key==='floorJoint')q[key]=['mode','short','floorJoint'].includes(key)?value:readNum(String(value))
}

// Distanze assolute dal lato esterno sinistro. Con i fianchi a terra
// le spalle hanno la funzione geometrica di Z3 e Z4.
function dividerCenters(p){
  let x=p.t
  const band=p.rows?.bands[0]
  return widthsOf(p).slice(0,band?band.count-1:-1).map((w,i)=>{
    const t=dividerT(p,i,band)
    x=round(x+w+t)
    return round(x-t/2)
  })
}
export function supportCenters(p){
  const s=p.supports
  if(!p.base||p.plinth?.rails===1||!s||s.mode==='none')return []
  if(s.mode==='dividers')return dividerCenters(p)
  if(s.mode==='manual')return [...s.centers]
  const {start:left,stop}=plinthDimensions(p),gap=(stop-left-s.count*p.t)/(s.count+1)
  return Array.from({length:s.count},(_,i)=>round(left+p.t/2+i*p.t+(i+1)*gap))
}

// Campo utile degli assi dei traversi di rinforzo, dal lato esterno sinistro.
export function supportRange(p){
  const {start,stop}=plinthDimensions(p)
  return {min:round(start+p.t/2),max:round(stop-p.t/2),room:round(stop-start)}
}
function positionsError(p,centers){
  const {min,max,room}=supportRange(p)
  if(round(room-centers.length*p.t)<0)
    return 'Spazio insufficiente nello zoccolo. Riduci il numero di traversi di rinforzo o aumenta la larghezza.'
  for(const [i,x] of centers.entries()){
    if(x<min||x>max)return 'Centro Z'+(5+i)+' fuori dallo zoccolo. Usa quote tra '+fmt(min)+' e '+fmt(max)+' mm da sinistra.'
    if(i&&round(x-centers[i-1])<p.t)return 'I traversi di rinforzo devono avere centri crescenti, distanti almeno '+fmt(p.t)+' mm.'
  }
}
// Cambiando appoggio il campo utile si sposta: i centri scelti a mano lo
// seguono, nello stesso ordine e senza sovrapporsi.
export function fitSupports(p){
  const s=p.supports
  if(!p.base||p.plinth?.rails===1||s?.mode!=='manual'||!positionsError(p,s.centers))return
  const {min,max,room}=supportRange(p),n=s.centers.length
  if(round(room-n*p.t)<0){s.mode='none';s.modeBefore='manual';return {removed:true}}
  const centers=[...s.centers].sort((a,b)=>a-b)
  for(let i=0;i<n;i++)centers[i]=round(Math.min(Math.max(centers[i],i?centers[i-1]+p.t:min),max-(n-1-i)*p.t))
  s.centers=centers
  return {min,max}
}
// I traversi tolti da fitSupports tornano se i centri conservati valgono di nuovo.
export function restoreSupports(p){
  const s=p.supports
  if(s?.mode!=='none'||s.modeBefore!=='manual'||!p.base||p.plinth?.rails===1||!s.centers.length||positionsError(p,s.centers))return false
  s.mode='manual'
  delete s.modeBefore
  return true
}
export function checkSupports(p,range){
  const s=p.supports
  if(s===undefined)return
  if(!s||typeof s!=='object'||Array.isArray(s)||!supportModes.some(([key])=>key===s.mode))
    throw Error('Modalità dei traversi di rinforzo non valida.')
  // Facoltativo: i traversi manuali tolti al ritorno sullo zoccolo, da ripristinare con i fianchi a terra.
  if(s.modeBefore!==undefined&&s.modeBefore!=='manual')throw Error('Modalità dei traversi di rinforzo non valida.')
  range(s.count,1,limit,'Numero di traversi di rinforzo',1)
  if(!Array.isArray(s.centers)||s.centers.length>limit||s.mode==='manual'&&!s.centers.length)
    throw Error('Inserisci da 1 a '+limit+' centri dei traversi di rinforzo separati da spazi.')
  for(const x of s.centers)range(x,0,6000,'Centro del traverso di rinforzo da sinistra',.001)
  const centers=supportCenters(p)
  if(!centers.length)return
  if(plinthDimensions(p).length<40)throw Error('Per i traversi di rinforzo servono almeno 40 mm liberi tra Z1 e Z2. Aumenta la profondità o togli i traversi.')
  const problem=positionsError(p,centers)
  if(problem)throw Error(problem)
}

// Agisce sulla bozza modificabile. Il normale validate del progetto
// controlla anche le quote dopo modifiche di larghezza, spessore e vani.
export function setSupport(p,key,value){
  const s=p.supports??=supportDefaults()
  // Una scelta fatta a mano sostituisce il ricordo dei traversi tolti.
  delete s.modeBefore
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

export function addPlinth(p,D,add){
  if(!p.base)return
  const {left,front,rear,width,length,floor}=plinthDimensions(p,D)
  const {t,base}=p
  const {positions,rowsFor}=railLayout(p,D)
  const {start,stop}=plinthDimensions(p,D)
  if(positions.length===1){
    add('Z1','Traversa centrale a H','base',start,0,-positions[0]-t,stop-start,base,t,'P')
    if(!floor){
      add('Z3','Zoccolo sinistro','base',left,0,-D+rear,t,base,length,'T')
      add('Z4','Zoccolo destro','base',left+width-t,0,-D+rear,t,base,length,'T')
    }
    return
  }
  add('Z1','Traversa frontale','base',left,0,-front-t,width,base,t,'P')
  add('Z2','Traversa posteriore','base',left,0,-D+rear,width,base,t,'P')
  if(!floor){
    add('Z3','Zoccolo sinistro','base',left,0,-D+rear+t,t,base,length,'T')
    add('Z4','Zoccolo destro','base',left+width-t,0,-D+rear+t,t,base,length,'T')
  }
  positions.slice(1,-1).forEach((z,k)=>{
    const rail=add('ZL'+(k+1),'Traversa interna '+(k+1),'base',start,0,-z-t,stop-start,base,t,'P')
    rail.innerRail=true
  })
  for(const [i,x] of supportCenters(p).entries())for(const row of rowsFor(i)){
    const suffix=positions.length>2?'.'+(row.k+1):''
    const piece=add('Z'+(5+i)+suffix,'Traverso di rinforzo '+(i+1)+suffix,'base',x-t/2,0,-row.end,t,base,row.length,'T')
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
  const {start,stop}=plinthDimensions(p)
  let area=0
  for(const row of railLayout(p).spans){
    let from=start
    for(const member of members.filter(o=>o.xyz[2]===-row.end)){
      spans.push(member.xyz[0]-from)
      from=member.xyz[0]+member.t
      area+=member.t*member.size[2]
    }
    spans.push(stop-from)
  }
  return {count:members.length,area:round(area),maxGap:round(Math.max(...spans)),
    aligned:aligned.map(o=>o.id),other:dividers.filter(o=>!aligned.includes(o)).map(o=>o.id)}
}

// Vista dall'alto, fronte in basso. Le frecce indicano gli assi dei
// divisori e permettono un riscontro anche con centri manuali.
export function plinthScheme(p,centers=supportCenters(p)){
  const {w,t}=p,{D,floor,left:inset,rear,front,width,length}=plinthDimensions(p)
  const sx=256/w,sy=50/D,x=u=>round(4+sx*u)
  const rect=(u,v,a,b,fill='#dfc5a1')=>'<rect x="'+x(u)+'" y="'+round(11+v*sy)+'" width="'+round(a*sx)+'" height="'+round(b*sy)+'" fill="'+fill+'"/>'
  const dividers=dividerCenters(p),{positions,rowsFor}=railLayout(p)
  return '<svg width="100%" viewBox="0 0 264 78" role="img" aria-label="Pianta dello zoccolo. Supporti in verde, fronte in basso.">'+
    rect(0,0,w,D,'#f6f5ef')+'<g stroke="#786346" stroke-width=".5">'+
    (positions.length===1?rect(inset+(floor?0:t),D-positions[0]-t,width-(floor?0:2*t),t,'#ad7c43')+
      (floor?'':rect(inset,rear,t,length)+rect(inset+width-t,rear,t,length)):
      rect(inset,rear,width,t)+rect(inset,D-front-t,width,t)+
      (floor?'':rect(inset,rear+t,t,length)+rect(inset+width-t,rear+t,t,length)))+
    (floor?rect(0,0,t,D)+rect(w-t,0,t,D):'')+
    positions.slice(1,-1).map(z=>rect(inset+(floor?0:t),D-z-t,width-(floor?0:2*t),t,'#ad7c43')).join('')+
    centers.flatMap((u,i)=>rowsFor(i).map(r=>rect(u-t/2,D-r.end,t,r.length,'#176546'))).join('')+'</g>'+
    dividers.map(u=>'<path d="M'+x(u)+' 9l-3 -5h6Z" fill="#53595a"/>').join('')+
    '<text x="132" y="74" text-anchor="middle" font-size="10" fill="#53595a">Fronte'+(dividers.length?' · ▼ asse divisorio':'')+'</text></svg>'
}

export const railFixings=[['sides','Ai fianchi'],['bottom','Sotto il fondo']]
export const railCount=q=>q.plinth?.rails===1?'1 traversa centrale':(q.plinth?.rails||2)+' traverse'
export function plinthFields(p,{select,field},prefix=''){
  if(!p.base)return ''
  const q=p.plinth||plinthDefaults(),key=prefix+'plinth.'
  const h=q.rails===1
  return select(key+'rails','Numero di traverse',q.rails,[[1,'1 centrale · H'],...[2,3,4,5,6].map(n=>[n,n+' traverse'])])+
    (floorSides(p)&&p.method==='domino'&&p.baseDomino!==false?select(key+'floorJoint','Fissaggio delle traverse',q.floorJoint||'sides',railFixings):'')+
    (h&&floorSides(p)?plinthScheme(p):select(key+'mode','Posa',q.mode,[['inset','Rientrante'],['flush','A filo']])+
    (q.mode==='inset'?field(key+'front','Rientro dal fronte',q.front)+field(key+'rear','Rientro dal retro',q.rear)+
      (floorSides(p)?'':field(key+'left','Rientro a sinistra',q.left)+field(key+'right','Rientro a destra',q.right)):h?'':field(key+'flushRear','Rientro dal retro',q.flushRear??0)))+
    '<p class="note">'+(h?plinthSummary(p):'Quote dal bordo della cassa. La traversa posteriore Z2 può rientrare anche con il fronte a filo.')+'</p>'
}

export function supportFields(p,{select,field},prefix=''){
  if(!p.base)return ''
  if(p.plinth?.rails===1)return '<p class="note">La traversa centrale collega i due lati. I traversi di rinforzo sono esclusi.</p>'
  const s=p.supports||supportDefaults(),key=prefix+'supports.'
  let html='<div class="fits">'+select(key+'mode','Traversi di rinforzo',s.mode,supportModes)+'</div>'
  if(s.mode==='none')return html
  if(p.plinth?.rails>2)html+=select(prefix+'plinth.short','Distribuzione',p.plinth.short,shortModes)
  if(s.mode==='uniform')html+=field(key+'count','Numero assi',s.count,'','pz')
  const centers=supportCenters(p)
  if(!centers.length)return html+'<p class="note">Nessun divisorio. Aggiungi un vano o scegli traversi equidistanti.</p>'
  if(s.mode==='manual')html+='<label class="line" style="display:grid"><span>Centri da sinistra · mm</span>'+
    '<input type="text" autocomplete="off" data-field="'+key+'centers" value="'+centers.map(fmt).join(' ')+'"></label>'+
    '<p class="note">Misura dal lato esterno sinistro. Separa le quote crescenti con spazi.</p>'
  const {rowsFor}=railLayout(p),rows=centers.flatMap((_,i)=>rowsFor(i))
  const label=rows.length===1?'1 traverso di rinforzo':rows.length+' traversi di rinforzo'
  const lengths=[...new Set(rows.map(r=>fmt(r.length)))].join(' / ')
  html+=plinthScheme(p,centers)+'<p class="note">'+label+' · '+lengths+' × '+fmt(p.base)+' × '+fmt(p.t)+' mm.'
  if(s.mode!=='manual')html+=' Centri da sinistra in mm · '+centers.map(fmt).join(' · ')+'.'
  return html+'</p>'
}
