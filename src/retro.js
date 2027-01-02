import {round,fmt} from './misure.js'
import {insetOf} from './schiena.js'
import {spreadWidth,spreadHeight,netWidth} from './struttura.js'
import {partMaps} from './finiture.js'

// Vani sul retro. Con la schiena interna arretrata lo spazio dietro S1 può
// diventare un vano aperto sul retro, nella stessa cassa: divisori dal fondo
// al cielo e ripiani fissi. Il campo è facoltativo: senza, lo spazio resta
// vuoto e il mobile è quello di prima.
//   p.rearSide={bays:[{n,levels}],widths:[]}
// I vani si contano da sinistra guardando il retro: il vano 1 tocca F2.
// La profondità dei pezzi non si salva: è il rientro della schiena.
export const rearMin=100
export const isRear=o=>o?.role==='rearDivider'||o?.role==='rearShelf'
export const rearGroups={rearDivider:'Divisori retro',rearShelf:'Ripiani retro'}
export const rearShelfId=(i,j)=>'RT'+(i+1)+'.'+(j+1)
export const rearDividerId=i=>'DT'+(i+1)
const shelfCode=/^RT([1-6])\.(\d{1,2})$/,code=/^(?:DT([1-6])|RT([1-6])\.(\d{1,2}))$/
// Anche con il prefisso del modulo di una composizione.
export const isRearId=id=>typeof id==='string'&&code.test(id.replace(/^(?:M|U)\d+-/,''))
export const newRear=()=>({bays:[{n:0,levels:[]}],widths:[]})
const inside=p=>round(p.h-p.base-2*p.t)
const hanging=p=>['cleat','rail'].includes(p.hanging?.mode)

// Millimetri liberi dietro S1, dal bordo posteriore della cassa alla faccia
// esterna della schiena. Zero quando la schiena non delimita uno spazio.
export const rearSpace=p=>p.backMode==='dominoInner'&&!p.smartBack&&p.back>0?insetOf(p):0
// Perché lo spazio non può ospitare vani; vuoto quando può. `wall` dice che il
// modulo è un pensile della composizione: lì la cassa è sospesa per il suo
// tipo, anche prima di scegliere il fissaggio a parete.
export function rearBlock(p,wall=false){
  if(p.family||p.builtin||hanging(p)||wall)return 'I vani sul retro richiedono una cassa con due fianchi, cielo e fondo, non sospesa e senza incasso.'
  if(p.smartBack||p.backMode!=='dominoInner'||!(p.back>0))return 'I vani sul retro richiedono la schiena «Interna con DOMINO».'
  if(rearSpace(p)<rearMin)return 'Per usare il retro servono almeno '+fmt(rearMin)+' mm dietro la schiena.'
  return ''
}
// Luci e quote si calcolano solo su ciò che il campo conserva (bays con n e
// levels, widths): sul retro divisori e ripiani hanno lo spessore della scocca.
// Una chiave in più scritta in un file non sposta i conti della convalida, e
// la lettura la toglie.
const net=(p,n)=>netWidth(p,n,{})
export const rearWidths=p=>spreadWidth(p,p.rearSide.bays.length,{widths:p.rearSide.widths})
export const rearLevels=(p,i)=>(({n,levels})=>spreadHeight(p,{n,levels}))(p.rearSide.bays[i])
export function rearCount(p){
  const bays=p.rearSide?.bays||[]
  return {bays:bays.length,dividers:Math.max(0,bays.length-1),shelves:bays.reduce((n,b)=>n+b.n,0)}
}
// Un avviso dei giunti che nomina un pezzo del retro. Finché resta, il motore
// non propone file parziali: i tasselli di tutto il mobile restano in sospeso.
// Codici dei pezzi che il campo genera, nell'ordine dei vani.
export function rearIds(p){
  const bays=p?.rearSide?.bays||[]
  return bays.flatMap((b,i)=>[...(i<bays.length-1?[rearDividerId(i)]:[]),...Array.from({length:b.n},(_,j)=>rearShelfId(i,j))])
}
export const rearIssue=m=>(m?.issues||[]).find(t=>/(?:^|[\s(])(?:DT[1-6]|RT[1-6]\.\d{1,2})(?=[\s.,)]|$)/.test(t))||''
const some=(n,one,many)=>n+' '+(n===1?one:many)
export function rearCaption(p){
  const c=rearCount(p)
  return some(c.bays,'vano','vani')+', '+(c.shelves?some(c.shelves,'ripiano','ripiani'):'nessun ripiano')
}

export function checkRear(p,range){
  const R=p.rearSide
  const check=(ok,text)=>{if(!ok)throw Error(text)}
  check(R&&typeof R==='object'&&!Array.isArray(R)&&Array.isArray(R.bays)&&R.bays.length>=1&&R.bays.length<=6,'Vani sul retro · sono ammessi da 1 a 6 vani.')
  const why=rearBlock(p)
  check(!why,why)
  const n=R.bays.length
  check(Array.isArray(R.widths)&&(!R.widths.length||R.widths.length===n-1),'Controlla il numero di luci dei vani sul retro.')
  for(const [i,w] of R.widths.entries())range(w,100,p.w,'Luce del vano retro '+(i+1))
  check(net(p,n)>=n*1000&&rearWidths(p).every(w=>w>=100),'Vani sul retro troppo stretti. Lascia almeno 100 mm per vano: riduci le altre luci, togli un divisorio o allarga il mobile.')
  for(const [i,b] of R.bays.entries()){
    check(b&&typeof b==='object'&&!Array.isArray(b),'Formato del vano sul retro non riconosciuto.')
    range(b.n,0,12,'Ripiani sul retro',1)
    check(Array.isArray(b.levels)&&b.levels.length<=b.n,'Controlla le altezze dei ripiani sul retro.')
    let prev=0
    for(const y of [...rearLevels(p,i),inside(p)]){
      range(y,0,4000,'Quota del ripiano sul retro')
      check(round(y-prev)>=40,'Vano retro '+(i+1)+' troppo basso. Lascia almeno 40 mm di luce, riduci i ripiani o distribuiscili in modo uniforme.')
      prev=y+p.t
    }
  }
}
export const readRear=R=>({bays:R.bays.map(b=>({n:b.n,levels:b.levels.slice()})),widths:R.widths.slice()})

// Geometria dei vani, da usare dopo la validazione. `left` e `right` sono i
// montanti verso F1 e verso F2: chi guarda il retro li vede scambiati.
export function rearLayout(p){
  if(!p.rearSide)return []
  const widths=rearWidths(p),last=widths.length-1
  let edge=round(p.w-p.t)
  return widths.map((width,index)=>{
    const x=round(edge-width),bay={index,x,width,ys:rearLevels(p,index),
      left:index===last?'F1':rearDividerId(index),right:index?rearDividerId(index-1):'F2'}
    edge=round(x-p.t)
    return bay
  })
}
// Costruzione dentro il disegno della scocca, dopo gli interni frontali. I
// giunti nuovi si accodano: quelli frontali restano dove sono.
export function buildRear(p,{vertical,horizontal,link,top,bottom,left,right,D}){
  if(!p.rearSide)return null
  const zone=rearSpace(p),t=p.t,y0=round(p.base+t),H=inside(p),bays=rearLayout(p)
  let wall=right
  for(const bay of bays){
    const {index:i,x,width}=bay,last=i===bays.length-1
    const next=last?left:vertical(rearDividerId(i),'Divisorio retro '+(i+1),'rearDivider',round(x-t),y0,-D,t,H,zone)
    if(!last){
      next.rearBay=i
      link(next,'alto',top,'sotto',next.xyz[0]+t/2-top.xyz[0])
      link(next,'basso',bottom,'sopra',next.xyz[0]+t/2-bottom.xyz[0])
    }
    bay.ys.forEach((level,j)=>{
      const y=round(y0+level)
      const shelf=horizontal(rearShelfId(i,j),'Ripiano retro '+(i+1)+'.'+(j+1),'rearShelf',x,y,-D,width,t,zone)
      shelf.rearBay=i
      link(shelf,'sx',next,'dx',y+t/2-next.xyz[1])
      link(shelf,'dx',wall,'sx',y+t/2-wall.xyz[1])
    })
    Object.assign(bay,{y:y0,height:H,z:-D,depth:zone})
    wall=next
  }
  return bays
}

// Le luci esplicite partono dal vano 1; l'ultimo vano prende il resto.
function resizeRearBays(p,n){
  const R=p.rearSide
  if(!Number.isInteger(n)||n<1||n>6)throw Error('Scegli da 1 a 6 vani sul retro.')
  if(n===R.bays.length)return
  if(R.widths.length){
    const keep=R.widths.slice(0,n-1),slots=n-keep.length
    const rest=net(p,n)-Math.round(keep.reduce((s,w)=>s+w,0)*10)
    for(let i=1;i<slots;i++)keep.push((Math.round(i*rest/slots)-Math.round((i-1)*rest/slots))/10)
    R.widths=keep
  }
  forget(p,id=>{const m=code.exec(id);return !!m&&(m[1]?+m[1]>n-1:+m[2]>n)})
  R.bays=R.bays.slice(0,n)
  while(R.bays.length<n)R.bays.push({n:0,levels:[]})
}
function resizeRearShelves(p,i,n){
  const b=p.rearSide.bays[i]
  if(!b)throw Error('Scegli un vano sul retro.')
  if(!Number.isInteger(n)||n<0||n>12)throw Error('Scegli da 0 a 12 ripiani.')
  if(n===b.n)return
  if(b.levels.length){
    const keep=rearLevels(p,i).slice(0,n),more=n-keep.length
    const last=keep.length?keep.at(-1):-p.t
    for(let k=1;k<=more;k++)keep.push(round(last+Math.round((inside(p)-last)*10*k/(more+1))/10))
    b.levels=keep
  }
  forget(p,id=>{const m=shelfCode.exec(id);return !!m&&+m[1]===i+1&&+m[2]>n})
  b.n=n
}
// Un pezzo che sparisce porta via il proprio materiale, il colore dato a mano,
// i dettagli applicati e le scelte per giunto. Una mappa che resta vuota per
// questo esce dal progetto: tornato vuoto il retro, il file è quello di prima.
function forget(p,gone){
  for(const key of partMaps){
    const map=p[key]
    if(!map)continue
    let cut=false
    for(const id of Object.keys(map))if(gone(id)){delete map[id];cut=true}
    if(cut&&!Object.keys(map).length)delete p[key]
  }
  if(p.details){
    p.details=p.details.filter(d=>!String(d.target).split('|').some(gone))
    if(!p.details.length)delete p.details
  }
  if(p.fastenerOverrides){
    for(const ref of Object.keys(p.fastenerOverrides))if(ref.split('|').some(gone))delete p.fastenerOverrides[ref]
    if(!Object.keys(p.fastenerOverrides).length)delete p.fastenerOverrides
  }
}
// Toglie i vani sul retro, con il materiale e i dettagli dei pezzi tolti.
export function dropRear(p){
  if(!p.rearSide)return
  delete p.rearSide
  forget(p,id=>code.test(id))
}
// In una composizione le scelte per giunto stanno nel file, con il modulo
// davanti (U1-RT1.1|U1-F2): escono quelle che nominano un pezzo del retro che
// il suo modulo non ha più. Sul mobile singolo ci pensa forget().
export function dropRearChoices(file){
  const map=file?.fastenerOverrides
  if(!map||!file.modules)return
  const kept=new Map(file.modules.map((a,i)=>['U'+(a.joinId??i+1),new Set(rearIds(a.q))]))
  let cut=false
  for(const key of Object.keys(map))if(key.split(/[|+]/).some(ref=>{
    const m=/^(U\d+)-(.+)$/.exec(ref)
    return !!m&&code.test(m[2])&&kept.has(m[1])&&!kept.get(m[1]).has(m[2])
  })){delete map[key];cut=true}
  if(cut&&!Object.keys(map).length)delete file.fastenerOverrides
}
const removed=c=>{
  const pieces=[c.dividers&&some(c.dividers,'divisorio','divisori'),c.shelves&&some(c.shelves,'ripiano','ripiani')].filter(Boolean).join(' e ')
  return 'Vani sul retro rimossi'+(pieces?': '+pieces:'')+'. Annulla ripristina.'
}
// Prima di confermare una bozza: se la schiena non lascia più lo spazio, i
// vani sul retro escono nella stessa conferma. `before` è il progetto di
// partenza. Restituisce la frase da mostrare, vuota se non è cambiato nulla.
// «Torna vuoto» non passa di qui: lì lo spazio resta valido e non c'è nulla da dire.
// Parla solo di ciò che toglie davvero: una bozza già senza vani sul retro (un
// modulo rigenerato, due moduli scambiati di posto) non ha nulla da annunciare.
export function settleRear(before,after,wall=false){
  const why=after?.rearSide?rearBlock(after,wall):''
  if(!why)return ''
  const count=rearCount(after)
  dropRear(after)
  return before?.rearSide?removed(count)+' '+why:''
}
// Unico punto di scrittura del campo. Chiave e valore arrivano dal percorso.
export function changeRear(p,key,value){
  const [name,a]=key.split('.')
  if(name==='on'){
    if(!value){dropRear(p);return}
    const why=rearBlock(p)
    if(why)throw Error(why)
    p.rearSide??=newRear()
    return
  }
  const R=p.rearSide
  if(!R)throw Error('Lo spazio dietro la schiena è vuoto. Attivalo in Scocca › Schiena.')
  switch(name){
    case 'bays':resizeRearBays(p,value);break
    case 'shelves':resizeRearShelves(p,+a,value);break
    case 'width':{
      const i=+a,widths=rearWidths(p)
      if(!(i>=0&&i<widths.length-1))throw Error('L’ultimo vano sul retro prende la luce che resta.')
      widths[i+1]=round(widths[i+1]+widths[i]-value)
      widths[i]=value
      R.widths=widths.slice(0,-1)
      break
    }
    case 'board':{
      const m=shelfCode.exec(key.slice(6)),b=m&&R.bays[+m[1]-1]
      if(!b||+m[2]>b.n)throw Error('Ripiano sul retro non trovato.')
      b.levels=rearLevels(p,+m[1]-1)
      b.levels[+m[2]-1]=value
      break
    }
    case 'uniformWidth':R.widths=[];break
    case 'uniformHeight':if(R.bays[+a])R.bays[+a].levels=[];break
    default:throw Error('Comando dei vani sul retro non riconosciuto.')
  }
}

// Fasi di montaggio: i pezzi del retro si presentano dal retro, a schiena
// già in posizione e prima di chiudere fianchi, fondo e cielo.
// `name` dà il codice con cui un pezzo si legge nell'insieme: in una
// composizione porta il modulo, e un fianco in comune ha il nome del montante.
export function rearSteps(p,m,name=id=>id){
  const steps=[],bays=m.rearBays||[]
  const S=name('S1'),wall=name('F2'),own=/(^|-)F2$/.test(wall)
  for(const bay of bays){
    const i=bay.index,ids=bay.ys.map((_,j)=>rearShelfId(i,j))
    if(ids.length)steps.push({ids,dir:[0,0,-1],title:'Ripiani sul retro · vano retro '+(i+1),
      text:'Dietro '+S+', tra '+name(bay.right)+' e '+name(bay.left)+' guardando il retro. Luce '+fmt(bay.width)+' mm, profondità '+fmt(bay.depth)+' mm. Quote dalla faccia superiore di '+name('B1')+' al lato inferiore dei ripiani. '+
        ids.map((id,j)=>name(id)+' a '+fmt(bay.ys[j])+' mm').join(' · ')+'. I ripiani appoggiano a '+S+' senza tasselli.'})
    // Un montante in comune non ha un lato esterno: la quota parte dalla faccia che guarda il divisorio.
    if(i<bays.length-1)steps.push({ids:[rearDividerId(i)],dir:[0,0,-1],title:'Divisorio retro '+(i+1),
      text:'Dietro '+S+', dal fondo al cielo. La faccia verso '+wall+' è a '+(own?fmt(round(p.w-bay.x))+' mm dal lato esterno di '+wall:
        fmt(round(p.w-p.t-bay.x))+' mm dalla faccia di '+wall+' che guarda il divisorio')+'. Lascia libere le coste alta e bassa.'})
  }
  return steps
}

// Secchiello, «Interno del vano»: un punto sulla faccia posteriore di una
// schiena, o più indietro, non guarda dentro nessun vano frontale. Vale con i
// vani sul retro e con lo spazio vuoto: lì si colora per faccia o per pezzo.
export const behindBack=(m,[x,y,z])=>m.parts.some(o=>o.role==='back'&&!o.drawer&&z<=o.xyz[2]+.5&&
  x>=o.xyz[0]-1&&x<=o.xyz[0]+o.size[0]+1&&y>=o.xyz[1]-1&&y<=o.xyz[1]+o.size[1]+1)
export const behindNote='Dietro la schiena «Interno del vano» non colora nulla: qui usa «Faccia» o «Pezzo intero».'

// Sul modello ruotato: il vano del retro che il raggio attraversa sul piano
// posteriore della cassa. Risponde solo a chi guarda da dietro.
export function rearHit(m,ray){
  const bays=m?.rearBays
  if(!bays?.length||!(ray.direction.z>.4))return null
  const k=(bays[0].z-ray.origin.z)/ray.direction.z
  const x=ray.origin.x+ray.direction.x*k,y=ray.origin.y+ray.direction.y*k
  const bay=bays.find(b=>x>=b.x&&x<=b.x+b.width&&y>=b.y&&y<=b.y+b.height)
  return bay?{rear:bay.index}:null
}
// Bocca del vano sul piano posteriore, per il contorno sotto il puntatore.
export function rearCorners(m,i){
  const b=m?.rearBays?.[i]
  return b?[[b.x,b.y+b.height,b.z],[b.x+b.width,b.y+b.height,b.z],[b.x+b.width,b.y,b.z],[b.x,b.y,b.z]]:[]
}
