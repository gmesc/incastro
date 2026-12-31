import {specDefaults,checkSpec} from './compatibilita.js'
import {readNum} from './quoteprofilo.js'
import {round,fmt} from './misure.js'

// Profilo geometrico generico. Le quote verticali di posa partono dal
// cielo esterno e le quote di arretramento dal piano della parete.
export const hangingDefaults=()=>({
  mode:'none',wood:'auto',cleatPoints:[],railPoints:[],gap:2,thickness:0,height:80,margin:8,
  plateHoles:[],cutW:0,cutH:0,cutSide:0,cutTop:0,railD:0,
  railDepth:10,railHeight:36,railTop:65,plateURear:24,plateV:45,platePitch:32,plateD:4,plateDepth:10,kitPrice:0
})
export const systems=[['none','Nessuna'],['cleat','French cleat in legno'],['rail','Binario metallico']]
export const woods=[['rovere','Rovere'],['betulla','Multistrato di betulla'],['noce','Noce']]
export const isHanging=p=>['cleat','rail'].includes(p.hanging?.mode)
const automaticWood=p=>woods.find(([v])=>v===p.mat)||woods.find(([v])=>v==='betulla')
export const cleatWood=p=>p.hanging.wood==='auto'?automaticWood(p)[0]:p.hanging.wood
const plateEdge=8,lip=12
export const hangerCenters=a=>a.plateHoles?.length?a.plateHoles:[[a.plateURear,a.plateV],[a.plateURear,round(a.plateV+a.platePitch)]]
export const railCost=a=>a.kitPrice||round((a.hangerSpec?.price||0)+(a.railSpec?.price||0))
function plateBounds(a){
  const points=hangerCenters(a),xs=points.map(v=>v[0]),ys=points.map(v=>v[1])
  return {near:Math.min(...xs),far:round(Math.max(...xs)+plateEdge),first:Math.min(...ys),last:Math.max(...ys)}
}
export function copyHanging(a){
  const b=hangingDefaults()
  for(const key of Object.keys(b))if(a[key]!==undefined)b[key]=Array.isArray(a[key])?a[key].map(pt=>[...pt]):a[key]
  for(const type of ['hanger','rail']){
    const key=type+'Spec'
    if(a[key])b[key]=Object.fromEntries(Object.keys(specDefaults(type)).map(k=>[k,a[key][k]]))
  }
  return b
}
export function setHanging(p,key,value){
  const a=p.hanging??=hangingDefaults()
  if(key==='railPoints'||key==='cleatPoints'){
    const raw=String(value).trim()
    a[key]=raw?raw.split(/[;\s]+/).map(pair=>pair.split('/').map(readNum)):[]
  }else a[key]=value
  if(key==='mode'&&isHanging(p)&&p.backMode!=='groove'){
    p.backMode='groove'
    delete p.smartBack
    p.back||=6
    if(p.groove.bit>p.back+p.groove.clearance)p.groove.bit=p.back
    if(p.groove.depth>=p.t)p.groove.depth=round(p.t/2)
  }
}
export function backOffset(p){
  const a=p.hanging
  if(!isHanging(p))return p.groove.offset
  const space=a.mode==='cleat'?(a.thickness||p.t):plateBounds(a).far
  return Math.max(p.groove.offset,round(space+a.gap))
}

function dimensions(p){
  const {hanging:a,t,w}=p
  const wood=a.mode==='cleat',thickness=wood?(a.thickness||t):0
  const margin=round(t+(wood?a.margin:3))
  const top=wood?round(t+a.height-thickness):a.railTop
  return {...a,wallPoints:a[a.mode+'Points']||[],thickness,top,margin,span:round(w-2*margin),recess:backOffset(p),lift:wood?round(thickness+2):10}
}

// Le quote del produttore restano distinte dai vincoli del singolo mobile.
export function checkWallProfile(a,type,range){
  checkSpec({spec:a[type+'Spec']},type,range)
  if(type==='rail'){
    range(a.railDepth,6,100,'Profondità binario',.01)
    range(a.railHeight,16,250,'Altezza binario',.01)
    range(a.railTop,10,1000,'Quota binario dall’alto',.01)
    range(a.railD,0,50,'Diametro fori sul binario',.01)
    checkPoints(a.railPoints,8,range,'binario')
    if(a.mode==='rail')for(const [i,[x,y]] of a.railPoints.entries()){
      if(y<=lip+a.railD/2||round(y+a.railD/2)>=a.railHeight||x<=a.railD/2)
        throw Error('Foro fuori dalla zona piana del binario. Controlla il diametro, il bordo e il labbro da 12 mm.')
      if(a.railPoints.slice(0,i).some(([u,v])=>Math.hypot(x-u,y-v)<=a.railD+1e-6))
        throw Error('I fori del binario si toccano. Controlla diametro e centri.')
    }
    return
  }
  range(a.plateURear,1,300,'Centro fori dal retro',.01)
  range(a.plateV,1,1000,'Primo foro dall’alto',.01)
  range(a.platePitch,1,300,'Interasse attaccaglia',.01)
  range(a.plateD,1,15,'Diametro preforo',.01)
  range(a.plateDepth,1,50,'Profondità preforo',.01)
  checkPoints(a.plateHoles,16,range,'attaccaglia')
  for(const [x,y] of a.plateHoles){
    range(x,1,300,'Centro dal retro',.01)
    range(y,1,4000,'Centro dal cielo',.01)
  }
  for(const k of ['cutW','cutH','cutSide','cutTop'])range(a[k],0,2000,'Quota scasso schiena',.01)
  if(Boolean(a.cutW)!==Boolean(a.cutH))throw Error('Indica larghezza e altezza dello scasso oppure azzera entrambe.')
  const points=hangerCenters(a)
  for(const [i,[x,y]] of points.entries())if(points.slice(0,i).some(([u,v])=>Math.hypot(x-u,y-v)<=a.plateD+1e-6))
    throw Error('I prefori dell’attaccaglia si toccano. Controlla diametro e centri.')
}
function checkPoints(list,max,range,label){
  if(!Array.isArray(list)||list.length>max)throw Error('Inserisci al massimo '+max+' punti per '+label+'.')
  for(const pair of list){
    if(!Array.isArray(pair)||pair.length!==2||!pair.every(Number.isFinite))
      throw Error('Usa coppie di quote X/Y separate da spazi per '+label+'.')
    for(const v of pair)range(v,.01,6000,'Quota punto '+label,.01)
  }
  if(new Set(list.map(pair=>pair.join('/'))).size!==list.length)throw Error('Punto di fissaggio ripetuto per '+label+'.')
}
export function checkHanging(p,range){
  const a=p.hanging
  if(a===undefined)return
  if(!a||typeof a!=='object'||Array.isArray(a)||!systems.some(([k])=>k===a.mode))
    throw Error('Sistema di sospensione non riconosciuto.')
  if(a.wood!=='auto'&&!woods.some(([k])=>k===a.wood))throw Error('Materiale dei listelli non riconosciuto.')
  checkPoints(a.cleatPoints,8,range,'listello')
  const profile={...hangingDefaults(),...a}
  for(const type of ['hanger','rail'])checkWallProfile(profile,type,range)
  range(a.gap,0,100,'Gioco dietro la schiena')
  range(a.thickness,0,80,'Spessore listello')
  range(a.height,10,400,'Altezza listello')
  range(a.margin,0,500,'Rientro laterale del listello')
  range(a.kitPrice,0,100000,'Prezzo kit',.01,'CHF')
  if(!isHanging(p))return
  if(p.base)throw Error('Disattiva la sospensione prima di aggiungere lo zoccolo.')
  if(p.backMode!=='groove'||!p.back)throw Error('La sospensione richiede la schiena in scanalatura. Disattivala per cambiare schiena.')
  const {thickness,top,span,lift}=dimensions(p)
  if(a.mode==='cleat'){
    if(thickness<4||a.height<=thickness)throw Error('Per il bisello a 45° serve un listello alto più del suo spessore e spesso almeno 4 mm.')
    if(span<40)throw Error('Listello a parete troppo corto. Riduci il rientro laterale.')
  }else{
    const {near,first,last}=plateBounds(a)
    if(round(near-a.plateD/2)<=a.railDepth+1)throw Error('Il binario ingombra i prefori. Aumenta la quota dei fori dal retro o riduci la profondità del binario.')
    if(round(Math.min(first,top)-plateEdge)<p.t||round(Math.max(last,top)+plateEdge)>p.h-p.t)
      throw Error('Attaccaglia fuori dal vano. Controlla la quota dall’alto e l’interasse.')
    if(!a.plateHoles?.length&&(top<first||top>last))throw Error('Il bordo superiore del binario deve trovarsi tra i due fori dell’attaccaglia.')
  }
  const wood=a.mode==='cleat',minY=wood?thickness:lip
  for(const [x,y] of a[a.mode+'Points']){
    if(round(x+(wood?0:a.railD||0)/2)>=span||y<=minY||y>=(wood?a.height:a.railHeight))
      throw Error('Centro fuori dalla zona piana di fissaggio. X tra 0 e '+fmt(span)+', Y tra '+fmt(minY)+' e '+fmt(wood?a.height:a.railHeight)+' mm, bordi esclusi.')
  }
  // Sollevando la cassa, il fondo deve poter passare sotto il pezzo a muro.
  if(round(top+(a.mode==='cleat'?a.height:a.railHeight)+lift)>round(p.h-p.t))
    throw Error('Spazio di aggancio insufficiente sopra il fondo. Riduci l’altezza dei listelli o l’ingombro del binario.')
}

// Il profilo a J e i due ganci sono volumi di ingombro, esclusi dalla
// distinta dei pannelli. Il foro appartiene sempre al fianco portante.
function metal(m){
  const {w,h,D,t,top,span,margin,railHeight:H,railDepth:d}=m
  const {first,last,far}=plateBounds(m),lo=Math.max(top,last)+plateEdge,hi=Math.min(top,first)-plateEdge
  const y=h-top,boxes=[]
  function box(id,kind,x,v,z,l,b,s){
    boxes.push({id,kind,xyz:[x,v,z-D].map(round),size:[l,b,s].map(round)})
  }
  box('BM1','rail',margin,y-H,0,span,H,1.5)
  boxes[0].wallPoints=m.wallPoints
  box('BM2','rail',margin,y-lip,1.5,span,2,d-1.5)
  box('BM3','rail',margin,y-lip+2,d-1.5,span,lip-2,1.5)
  for(const left of [true,false]){
    const xx=l=>left?t:w-t-l,id=left?'AS':'AD'
    box(id+'1','hook',xx(3),h-lo,d+1,3,lo-hi,far-d-1)
    box(id+'2','hook',xx(18),y,2,18,3,d-1)
    box(id+'3','hook',xx(18),y-8,2,18,8,d-4)
  }
  return boxes
}
export function suspension(p,D,add){
  if(!isHanging(p))return {mount:null,mountBoxes:[]}
  const {w,h,t}=p
  const mount={...dimensions(p),w,h,t,D,plateU:round(D-p.hanging.plateURear),centers:hangerCenters(p.hanging)}
  if(mount.mode==='rail')return {mount,mountBoxes:metal(mount)}
  const {margin,span,top,height:H,thickness:s}=mount
  // Le sagome grezze si sovrappongono di uno spessore, eliminato dai due biselli.
  add('L1','Listello pensile 45°','cleat',t,h-t-H,-D,w-2*t,H,s,'P').bevel='bottom'
  const wall=add('L2','Listello parete 45°','cleat',margin,h-top-H,-D,span,H,s,'P')
  wall.bevel='top'
  wall.wallPoints=mount.wallPoints
  return {mount,mountBoxes:[]}
}

export function hangingFields(p,{select,field,act},prefix=''){
  if(p.base)return ''
  const a=p.hanging||hangingDefaults(),key=prefix+'hanging.'
  const input=(k,label,unit)=>field(key+k,label,a[k],'',unit)
  let html='<div class="fits">'+select(key+'mode','Sospensione',a.mode,systems)+'</div>'
  const launch=act(prefix?'kHardware':'hardware','Attaccaglie e binari','edit','link','data-pensile="1" data-bay="0"')
  if(!isHanging(p))return html+launch+(p.backMode==='groove'?'':'<p class="note">Scegliendo un aggancio, la schiena passa in scanalatura.</p>')
  const m=dimensions(p)
  html+=a.mode==='cleat'?
    select(key+'wood','Listelli',a.wood,[['auto','Auto · '+automaticWood(p)[1]],...woods])+
    input('height','Altezza listelli')+input('thickness','Spessore listelli')+input('margin','Rientro laterale')+
    '<p class="note">0 usa lo spessore della cassa. L1 tra i fianchi, L2 arretrato da ciascun fianco. Biselli complementari a 45°.</p>':
    input('railTop','Binario dall’alto')+input('railHeight','Altezza binario')+input('railDepth','Profondità binario')+
    '<p class="note">Due attaccaglie interne · '+hangerCenters(a).length+' fori per fianco. Quote dal retro e dal bordo superiore esterno del pensile.</p>'+
    (a.plateHoles?.length?'<p class="note">Centri personalizzati nell’editor.</p>':
      input('plateURear','Fori dal retro')+input('plateV','Primo dall’alto')+input('platePitch','Interasse verticale'))+
    input('plateD','Ø preforo')+input('plateDepth','Profondità foro')+input('kitPrice','Kit completo','CHF')
  html+=launch+input('gap','Gioco schiena')+
    '<p class="note">Lembo effettivo '+fmt(m.recess)+' mm · lunghezza a muro '+fmt(m.span)+' mm · sollevamento previsto '+fmt(m.lift)+' mm.</p>'+
    '<label class="line" style="display:grid"><span>Centri a muro X/Y · mm</span>'+
    '<input type="text" autocomplete="off" data-field="'+key+a.mode+'Points" value="'+m.wallPoints.map(pt=>pt.map(fmt).join('/')).join(' ')+'"></label>'+
    '<p class="note">Facoltativi. Copia fino a 8 coppie X/Y separate da spazi. Guardando la parete, X da sinistra e Y in basso dal bordo alto '+(a.mode==='cleat'?'di L2, punta del bisello inclusa':'del binario')+'.</p>'+
    '<p class="note">Schema generico. Verifica portata, ancoraggi, fissaggio alla cassa e antisgancio prima della posa.</p>'
  if(!prefix)html+='<div class="adjust">'+act('seeRear','Vista posteriore','box','link')+act('mountPage','Tavola di posa','ruler','link')+'</div>'
  return html
}
