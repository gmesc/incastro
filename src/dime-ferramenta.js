import {checkedProfile} from './catalogo.js'
import {hingePoints} from './ferramenta.js'
import {hangerCenters} from './sospensioni.js'
import {readNum,parsePattern} from './quoteprofilo.js'
import {fmt} from './misure.js'
import {specDefaults} from './compatibilita.js'

const hundredth=n=>Math.round(n*100)/100||0
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)
const span=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
function distance(a,b,n){
  if(!point(a)||!point(b)||span(a,b)<1e-8)throw Error('Indica due punti distinti del disegno.')
  if(!Number.isFinite(n)||n<=0)throw Error('Inserisci una distanza reale positiva in mm.')
  return span(a,b)
}
// Coordinate del documento (punti PDF o pixel della scansione), indipendenti
// dalla scala dello schermo. Se richiesto, il segmento orienta l’asse X.
export function calibrate(a,b,n,align=false){
  const d=distance(a,b,n)
  return {mm:n/d,angle:align?Math.atan2(b[1]-a[1],b[0]-a[0]):0,reference:[a,b]}
}
export function checkDistance(frame,a,b,n){
  const d=distance(a,b,n)
  if(!(frame.mm>0))throw Error('Calibra prima il disegno.')
  if(frame.reference?.every(q=>span(q,a)<1e-5||span(q,b)<1e-5))
    throw Error('Usa un’altra quota per il controllo indipendente.')
  const measured=d*frame.mm,delta=measured-n
  return {measured:hundredth(measured),delta:hundredth(delta),percent:hundredth(delta/n*100)}
}
export function mmAt({mm,origin,angle=0,reverse=false,down=false},p){
  if(!point(origin)||!point(p)||!(mm>0&&Number.isFinite(mm)))throw Error('Imposta la scala e l’origine della dima.')
  const [x,y]=[p[0]-origin[0],p[1]-origin[1]],c=Math.cos(angle),s=Math.sin(angle)
  return [hundredth((c*x+s*y)*mm*(reverse?-1:1)),hundredth((c*y-s*x)*mm*(down?1:-1))]
}
export function pointAt({mm,origin,angle=0,reverse=false,down=false},[u,v]){
  const x=u*(reverse?-1:1)/mm,y=v*(down?1:-1)/mm,c=Math.cos(angle),s=Math.sin(angle)
  return [origin[0]+c*x-s*y,origin[1]+s*x+c*y]
}

const templates={
  cup:['Tazza sull’anta','Bordo dell’anta, lato cerniera','Verso l’interno dell’anta','Verso il cielo','h.'],
  fix:['Viti della tazza','Centro tazza','Verso l’interno dell’anta','Verso il cielo','h.fix'],
  plate:['Basetta sul fianco','Asse della basetta','Verso il retro','Verso il cielo','h.plate'],
  case:['Guida sul fianco','Retro frontale, asse guida','Verso il retro','Verso il cielo','r.case'],
  box:['Guida sulla sponda','Retro frontale, asse guida','Verso il retro','Verso il cielo','r.box'],
  clip:['Clip sotto il fondo','Angolo anteriore del fondo','Verso il centro','Verso il retro','c.clip'],
  hook:['Gancio sul retro','Angolo inferiore del retro','Verso il centro','Verso l’alto','c.hook'],
  notch:['Scasso sul retro','Angolo inferiore del retro','Verso il centro','Verso l’alto','c.notch'],
  hanger:['Attaccaglia sul fianco','Angolo posteriore del cielo','Verso il fronte','Verso il basso','a.plate'],
  backcut:['Scasso sulla schiena','Angolo superiore di S1','Verso il centro','Verso il basso','a.cut'],
  rail:['Fori sul binario','Angolo in alto a sinistra','Verso destra','Verso il basso','a.rail']
}
export const templateTitle=k=>templates[k][0]
export const templatesFor=p=>p.type==='hinge'?['fix','cup','plate']:p.type==='hanger'?['hanger','backcut']:
  p.type==='rail'?['rail']:p.hidden?['case','clip','hook','notch']:['case','box']
export function jigFor(profile,key){
  if(!templatesFor(profile).includes(key))throw Error('Questa dima non appartiene al prodotto selezionato.')
  const [title,origin,u,v,prefix]=templates[key],down=prefix.startsWith('a.')
  const values=profile.values,num=k=>readNum(values[prefix+k])
  const descriptor={key,title,origin,u,v,prefix,down,points:[],auto:false}
  if(key==='cup'){
    const diameter=num('cup'),center=hundredth(num('rim')+diameter/2)
    return {...descriptor,diameter,depth:num('cupDepth'),points:[[center,0]],rim:num('rim')}
  }
  if(key==='notch'||key==='backcut'){
    const notch=key==='notch'
    return {...descriptor,cut:{x:num(notch?'Offset':'Side'),y:notch?0:num('Top'),w:num('W'),h:num('H')}}
  }
  const diameter=num('D'),depth=key==='rail'?null:num('Depth')
  const raw=key==='hook'?[[num('X'),num('Y')]]:parsePattern(values[prefix+'Holes'])
  const auto=!raw.length&&key!=='rail'
  const source=Object.fromEntries(Object.entries(values).filter(([k])=>k.startsWith(prefix)).map(([k,s])=>
    [k.slice(2),k.endsWith('Holes')?raw:readNum(s)]))
  const points=!auto?raw:key==='fix'||key==='plate'?hingePoints(source,key):key==='hanger'?hangerCenters(source):[]
  return {...descriptor,diameter,depth,points,auto,quantity:points.length||readNum(values[prefix+'N']??'0'),
    cup:key==='fix'?readNum(values['h.cup']):null}
}

// La misura orizzontale appartiene all’articolo. La quota verticale
// della singola cerniera resta una scelta di posa nel progetto.
export function cupFrom(center,rim){
  if(!point(center)||!point(rim))throw Error('Indica il centro e un punto della circonferenza della tazza.')
  const diameter=hundredth(2*span(center,rim))
  if(!diameter||center[0]<diameter/2)throw Error('La tazza deve stare dentro l’anta. Controlla il bordo e la direzione X.')
  return {center:center[0],diameter}
}
export function cutFrom(key,a,b){
  if(!['notch','backcut'].includes(key)||!point(a)||!point(b))throw Error('Indica due angoli opposti dello scasso.')
  const x=Math.min(a[0],b[0]),y=Math.min(a[1],b[1])
  const w=hundredth(Math.abs(a[0]-b[0])),h=hundredth(Math.abs(a[1]-b[1]))
  if(key==='notch'&&y!==0)throw Error('Lo scasso del retro parte dal bordo inferiore, con Y a 0.')
  if(x<0||y<0||!w||!h)throw Error('Scasso fuori dal pannello o privo di dimensioni. Controlla origine e versi.')
  return {x,y,w,h}
}
export function distinctHoles(profile){
  for(const [key,value] of Object.entries(profile.values))if(key.endsWith('Holes')){
    const pts=parsePattern(value)
    if(new Set(pts.map(p=>p.join('/'))).size!==pts.length)throw Error('Centro ripetuto. Ogni foro deve avere una posizione distinta.')
  }
  return profile
}

export function editJig(profile,key,{points,diameter,depth,cut,center}){
  const jig=jigFor(profile,key),next=structuredClone(profile),values=next.values
  const put=(suffix,n)=>{
    if(!Number.isFinite(n))throw Error('Completa le quote in mm.')
    values[jig.prefix+suffix]=fmt(n)
  }
  if(key==='cup'){
    if(center<diameter/2)throw Error('La tazza supera il bordo dell’anta. Controlla la quota del centro e il diametro.')
    put('cup',diameter)
    put('rim',hundredth(center-diameter/2))
    if(depth!=null)put('cupDepth',depth)
  }else if(jig.cut){
    if(!cut)throw Error('Indica la posizione e le dimensioni dello scasso.')
    if(key==='notch'&&cut.y!==0)throw Error('Parti dal bordo inferiore del retro.')
    put(key==='notch'?'Offset':'Side',cut.x)
    if(key==='backcut')put('Top',cut.y)
    put('W',cut.w);put('H',cut.h)
  }else{
    if(points){
      if(!points.every(point))throw Error('Completa le coordinate dei centri in mm.')
      if(key==='hook'){
        if(points.length!==1)throw Error('Indica un solo gancio, il secondo sarà specchiato.')
        put('X',points[0][0]);put('Y',points[0][1])
      }else values[jig.prefix+'Holes']=points.map(p=>p.map(fmt).join('/')).join('  ')
    }
    if(diameter!=null)put('D',diameter)
    if(depth!=null&&jig.depth!=null)put('Depth',depth)
  }
  return distinctHoles(checkedProfile(next))
}

export function dimensionKey(p,k){
  if(Object.hasOwn(p.values,k))return k
  const [prefix,name,...extra]=k.split('.')
  if(extra.length||!['spec',p.type].includes(prefix)||!name)return ''
  return typeof specDefaults(p.type)[name]==='number'&&name!=='price'?p.type+'.'+name:''
}
export function importDimensions(profile,fields){
  const next=structuredClone(profile),v=next.values
  const used=new Set()
  for(const [key,text] of Object.entries(fields)){
    const k=dimensionKey(profile,key)
    if(!k||used.has(k))throw Error('Scegli una sola proposta per ciascuna quota di questo articolo.')
    used.add(k)
    if(Object.hasOwn(v,k))v[k]=text.trim()
    else next.spec[k.split('.')[1]]=readNum(text)
  }
  for(const key of ['h.fix','h.plate','a.plate']){
    if(!['Pitch',...(key==='a.plate'?['URear','V']:[])].some(k=>used.has(key+k)))continue
    if(used.has(key+'Holes'))throw Error('Scegli la serie di centri oppure l’interasse.')
    v[key+'Holes']=''
  }
  return distinctHoles(checkedProfile(next))
}
