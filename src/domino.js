import {jointConflicts,conflictDetails,clearRearChannel,overlap,routeClashes} from './interferenze.js'
import {round,fmt,massOf,reaction,shelfLoad} from './misure.js'
import {panelRows,contact} from './giunti-pannelli.js'
import {dominoMode,isBackJoint} from './schiena.js'
import {depthChoices,locatingChoices,depthPair,stopsFor} from './impostazioni-domino.js'

export {stopsFor}

// DF 500 Q. Foro stretto 13 + Ø. Quote di progetto dei fondi ciechi.
// Per la fresa speciale da 4 la corsa selezionata differisce dallo scavo.
// Niente estrapolazione di resistenze dall'area o dal volume del tassello.
const series=[[4,20],[5,30],[6,40],[8,40],[8,50],[10,50]]
export const catalog=series.map(([d,length])=>({
  key:d+'x'+length,label:d+' × '+length,d,length,width:13+d
}))
export const diameters=[...new Set(catalog.map(o=>o.d))]
export const xlDiameters=[8,10,12,14]
export const xlCatalog=[[8,40],[8,50],[8,80],[8,100],[10,50],[10,80],[10,100],[12,100],[12,140],[14,100],[14,140]]
  .map(([d,length])=>({key:d+'x'+length,label:d+' × '+length,d,length,width:13.5+d}))
export const sizesFor=d=>d.machine==='xl'?xlCatalog:catalog
export const machineFor=d=>d.machine==='xl'?'DF 700 XL':'DF 500'
export const toolDefaults=()=>({machine:'domino',wood:'beech',
  ...Object.fromEntries(diameters.map(d=>['bit'+d,true])),
  ...Object.fromEntries(xlDiameters.map(d=>['xl'+d,true]))})
export function switchDomino(d,machine){
  d.machine=machine
  if(machine==='xl'&&d.fit==='wide')d.fit='play'
  if(!sizesFor(d).some(o=>o.key===d.size))d.size=machine==='xl'?'8x40':'5x30'
}
export const defaultDomino=(mode='auto')=>({mode,size:'5x30',reference:'center',fit:'tight',pitch:260,step:30,...toolDefaults()})

export function checkDomino(d,range){
  if(!d||!['auto','manual'].includes(d.mode)||!sizesFor(d).some(o=>o.key===d.size)||!['domino','xl'].includes(d.machine===undefined?'domino':d.machine)||!['beech','sipo'].includes(d.wood===undefined?'beech':d.wood)||d.machine==='xl'&&d.fit==='wide'||!['tight','play','wide'].includes(d.fit)||!['center','low','high'].includes(d.reference))
    throw Error('Profilo DOMINO non riconosciuto.')
  if(!diameters.every(size=>typeof d['bit'+size]==='boolean')||!xlDiameters.every(size=>d['xl'+size]===undefined||typeof d['xl'+size]==='boolean'))throw Error('Frese DOMINO non valide.')
  if((d.depthMode!==undefined&&!depthChoices.some(([k])=>k===d.depthMode))||
    (d.locating!==undefined&&!locatingChoices.some(([k])=>k===d.locating)))throw Error('Preferenza di lavorazione DOMINO non valida.')
  range(d.pitch,50,600,'Interasse obiettivo',1)
  range(d.step,1,500,'Fascia di carico',.1,'kg')
}

// La coppia di battute somma alla lunghezza nominale del tassello.
export const playOf=cfg=>cfg.fit==='wide'?10:cfg.fit==='play'?(cfg.machine==='xl'?3:6):0
export function edgeReference(p){
  if(p.domino.reference==='center')return 'a metà spessore, '+fmt(p.t/2)+' mm'+
    (p.backMode==='dominoInner'&&p.t!==p.back?' sulla scocca e '+fmt(p.back/2)+' mm su S1':'')
  return 'a 10 mm '+(p.domino.reference==='low'?'dal basso sui piani e da sinistra sui montanti':'dall’alto sui piani e da destra sui montanti')
}
// L'asse è riferito alla costa. Il legno residuo sul fondo cieco si
// calcola invece sullo spessore del pezzo forato in faccia, anche per S1.
function edgeProfiles(t,reference,cfg){
  const fromLow=reference==='center'?t/2:reference==='low'?10:round(t-10)
  return sizesFor(cfg).flatMap(o=>{
    const {length,d}=o,xl=cfg.machine==='xl'
    if(cfg.wood==='sipo'&&d===4)return []
    if(xl&&(fromLow<10||fromLow>50))return []
    const cheek=round(Math.min(fromLow,t-fromLow)-d/2)
    if(3*d>t||cheek<d)return []
    return [{...o,...(xl?{machine:'xl'}:{}),...(cfg.wood==='sipo'?{wood:'sipo',label:o.label+' Sipo'}:{}),cheek,fromLow}]
  })
}
export function profiles(t,reference='center',cfg={},faceT=t){
  return edgeProfiles(t,reference,cfg).flatMap(o=>{
    const {length,d}=o
    if(3*d>faceT)return []
    const pair=depthPair(cfg,d,length,round(faceT-3))
    if(!pair)return []
    const {edgeDepth,faceDepth}=pair
    const skin=round(faceT-faceDepth)
    return [{...o,edgeDepth,faceDepth,skin,edgeStop:d===4?20:edgeDepth,faceStop:d===4?20:faceDepth}]
  })
}
const enabled=(cfg,o)=>cfg[(cfg.machine==='xl'?'xl':'bit')+o.d]
// Un foglio venduto «da 18» misura spesso qualche decimo in meno. Sotto i
// 18 mm reali il 6 non rispetta 3 · Ø ≤ spessore e la scelta automatica
// scende al 4 × 20 senza altri segnali: va detto fra le cose da verificare.
// Il tassello nominato è il più grande che a 18 mm entrerebbe con le frese e l'asse del progetto:
// il 6, oppure il 5 se il 6 manca o l'asse è decentrato. Se era già il 4 × 20 non cambia nulla.
export function thinStock(p,m){
  if(!(p.t>17&&p.t<18&&p.domino.mode==='auto'&&m.joints?.some(j=>j.profile?.key==='4x20')))return ''
  const d=Math.max(0,...availableProfiles({...p,t:18}).map(o=>o.d))
  return d>4?'Con meno di 18 mm reali il DOMINO da '+d+' non entra: i giunti passano al 4 × 20. Misura il foglio prima di fresare.':''
}
export const availableProfiles=(p,edgeT=p.t,faceT=edgeT)=>profiles(edgeT,p.domino.reference,p.domino,faceT).filter(o=>enabled(p.domino,o))

export function correctedProfile(p,edgeT,faceT,setting){
  const {size,at,edge,face}=setting,cfg=p.domino,xl=cfg.machine==='xl'
  const o=availableProfiles({...p,domino:{...cfg,reference:'center'}},edgeT,faceT).find(o=>o.key===size)
  if(!o||at<(xl?10:5)||at>(xl?50:30)||o.d===4&&at!==edgeT/2)return
  const cheek=round(Math.min(at,edgeT-at)-o.d/2),skin=round(faceT-face)
  const stops=stopsFor(cfg,o.d)
  if(!stops.includes(edge)||!stops.includes(face)||edge+face!==o.length||edge<face||skin<3||cheek<o.d)return
  return {...o,custom:true,fromLow:at,cheek,skin,edgeDepth:edge,faceDepth:face,edgeStop:o.d===4?20:edge,faceStop:o.d===4?20:face}
}
// Solo la faccia esterna di S1 può essere passante. Prima si cerca un
// profilo cieco. Altrimenti si mantiene il vincolo sulla costa della cassa
// e si minimizza l'eccedenza con gli affondi disponibili su quella costa.
// Lo spessore attraversato non è una battuta da impostare sulla fresatrice.
export function backPass(p){
  if(p.backMode!=='dominoOuter'||!(p.back>0)||availableProfiles(p,p.t,p.back).length)return null
  const proposals=[]
  for(const o of edgeProfiles(p.t,p.domino.reference,p.domino)){
    if(!enabled(p.domino,o))continue
    const stops=stopsFor(p.domino,o.d)
    const edgeDepth=stops.filter(v=>v>=o.length/2&&v<=o.length-p.back&&!(o.machine==='xl'&&o.d===8&&v>50)).at(-1)
    if(!edgeDepth)continue
    const excess=round(o.length-edgeDepth-p.back)
    proposals.push({...o,through:true,excess,edgeDepth,edgeStop:o.d===4?20:edgeDepth,faceDepth:p.back,faceStop:null,skin:0,
      proud:p.backEnd==='proud'?excess:0})
  }
  return proposals.sort((a,b)=>a.excess-b.excess||b.d-a.d||a.length-b.length)[0]||null
}
export function inventory(joints){
  const count=new Map()
  for(const j of joints){
    const p=j.profile,key=[p.machine,p.wood,p.key].join('/')
    if(!count.has(key)){
      const item=sizesFor(p).find(o=>o.key===p.key)
      count.set(key,{...item,...(p.machine?{machine:p.machine}:{}),...(p.wood?{wood:p.wood,label:p.label}:{}),n:0})
    }
    count.get(key).n+=j.marks.length
  }
  return [...count.values()].sort((a,b)=>a.d-b.d||a.length-b.length)
}
export function markLabels(j){
  const edge=j.marks.map(v=>fmt(v+(j.edgeOffset||0))).join(' · ')
  return j.setback?['C '+edge,'F '+j.marks.map(v=>fmt(v+(j.faceOffset??j.setback))).join(' · ')]:[edge]
}
export const inventoryText=list=>list.map(q=>q.n+' da '+q.label).join(' · ')

function proposal(p,parts,connections,groove,D,auto){
  const cfg=p.domino,possible=availableProfiles(p)
  const empty=(msg,suggestedMargin=null)=>({joints:[],issues:[msg],suggestedMargin})
  if(!possible.length&&cfg.machine==='xl')return empty('DF 700 XL · Nessun profilo compatibile. Controlla le frese, l’asse e lo spessore oppure scegli la DF 500.')
  if(!possible.length&&profiles(p.t).length&&!profiles(p.t,cfg.reference,cfg).length)
    return empty('L’asse decentrato lascia troppo poco legno in costa. Verifica il riferimento centrato o aumenta lo spessore.')
  if(!possible.length&&profiles(p.t).length)return empty('Nessuna delle frese selezionate è compatibile con '+fmt(p.t)+' mm. Controlla i diametri disponibili o cambia lo spessore.')
  if(!possible.length)return empty('Nessun profilo previsto con pannelli da '+fmt(p.t)+' mm. Servono almeno 13 mm per rispettare il criterio di 3 mm residui. Valuta un altro sistema di giunzione.')
  const selected=possible.find(o=>o.key===cfg.size)
  if(!auto&&!selected&&profiles(p.t,cfg.reference,cfg).some(o=>o.key===cfg.size))return empty('La fresa necessaria per il tassello scelto non è tra quelle disponibili. Cambia formato o controlla la dotazione.')
  if(!auto&&!selected)return empty('Il '+sizesFor(cfg).find(o=>o.key===cfg.size).label+' non rispetta i limiti di spessore e affondo su '+fmt(p.t)+' mm. Prova il dimensionamento automatico.')
  const relief=playOf(cfg)
  const rows=connections.map(c=>{
    const a=parts.get(c.edge),face=parts.get(c.face),shelf=a.role==='shelf'||a.role==='rearShelf'
    const local=a.t===p.t&&face.t===p.t?possible:availableProfiles(p,a.t,face.t)
    const load=shelf?shelfLoad(p,a.id):null,kg=load?.kg??null
    const mass=shelf?massOf(a,load):null
    const total=shelf?kg+mass:null
    const force=shelf?reaction(a,load):null
    // Il 4 × 20 resta riservato agli spessori che richiedono il formato
    // sottile. Sotto mezza fascia si scende di un formato ove possibile.
    const light=shelf&&total<cfg.step/2&&local.length>=2&&local.at(-2).d>=5
    const profile=auto?local.at(light?-2:-1):local.find(o=>o.key===cfg.size)
    if(!profile)return {error:c.edge+' ↔ '+c.face+' · Nessun DOMINO compatibile con '+fmt(a.t)+' mm in costa e '+fmt(face.t)+' mm in faccia. Controlla spessori, riferimento e frese.'}
    if((cfg.machine==='xl'||cfg.depthMode==='shallow')&&a.size[['sx','dx'].includes(c.end)?0:1]<2*profile.edgeDepth+3)return null
    // Le distanze dei centri partono dal primo punto di contatto reale.
    // Una faccia corta può iniziare dietro la costa del pannello accostato.
    const fromEdge=round(-a.xyz[2]-a.size[2]),fromFace=round(-face.xyz[2]-face.size[2])
    const setback=Math.max(fromEdge,fromFace)
    const offsets=fromFace?{edgeOffset:round(setback-fromEdge),faceOffset:round(setback-fromFace)}:{}
    const usable=groove?Math.min(c.length,round(D-groove.offset-groove.width-setback)):c.length
    const byLoad=shelf?1+Math.ceil(total/cfg.step):2
    const pitchMin=Math.max(40,profile.width+relief+2*profile.d)
    return {...c,setback,...offsets,at:round(c.lo+profile.fromLow),profile,usable,force,kg,mass,total,light,byLoad,pitchMin,relief}
  })
  const error=rows.find(r=>r?.error)
  if(error)return empty(error.error)
  if(rows.includes(null))return empty(machineFor(cfg)+' · Spazio insufficiente per gli affondi sulle coste opposte.')
  for(const [i,j] of rows.entries()){
    // Controllo di entrambe le facce. La luce minima fra ripiani
    // garantisce che ogni fila abbia al massimo una controparte.
    const peer=rows.findIndex(b=>b.face===j.face&&b.side!==j.side&&
      round(Math.abs(b.at-j.at))<Math.max(15,2.5*Math.max(b.profile.d,j.profile.d)))
    const other=rows[peer]
    const shift=other?Math.max(j.pitchMin,other.pitchMin):0
    const offset=!!other&&peer<i
    // Riserva anche due diametri netti davanti e dietro l'asola
    // più larga, compreso il gioco sulla fila di ritorno.
    const safeMargin=row=>row?Math.max(30,(row.profile.width+relief)/2+2*row.profile.d):0
    const minimum=Math.max(safeMargin(j),safeMargin(other))
    const border=Math.max(p.margin,minimum)
    // Una cava quotata al centesimo può lasciare un limite tra due
    // decimi. Arrotondare sempre verso il fronte per rispettare il margine.
    // Le file sui lati del divisorio si sfalsano in coordinate comuni,
    // anche quando un solo ripiano è arretrato dietro un'anta interna.
    // Le sedi anteriori in B1 e C1 interessano anche le loro teste.
    // Il primo centro resta oltre il fondo della pista più arretrata.
    const floor=row=>{
      if(!row)return 0
      const o=parts.get(row.edge)
      const slots=(o.routes||[]).filter(r=>r.type==='track')
      return slots.length?Math.max(row.setback,...slots.map(r=>round(-o.xyz[2]-r.offset+minimum-border))):row.setback
    }
    const shared=Math.max(floor(j),floor(other))
    const limit=other?Math.min(j.setback+j.usable,other.setback+other.usable):j.setback+j.usable
    const common=round(limit-shared)
    const span=Math.floor(round(common-2*border-shift)*10+.000001)/10
    const bySpan=Math.max(2,1+Math.ceil(span/cfg.pitch))
    const count=auto?Math.max(bySpan,j.byLoad,other?.byLoad||0):p.count
    const spacing=other?2*shift:j.pitchMin
    const required=round(2*border+shift+(count-1)*spacing)
    if(required>common){
      const margin=Math.floor(round(common-shift-(count-1)*spacing)*5+.000001)/10
      const action=margin>=minimum?'Un margine di '+fmt(margin)+' mm o meno può liberare spazio. ':
        (other?'Valuta di sfalsare i ripiani in altezza. ':'')
      return empty(j.edge+' su '+j.face+' richiede '+fmt(required)+' mm per '+count+
        ' centri'+(other?' per fila, con file opposte':'')+'. Disponibili '+fmt(common)+' mm. '+
        action+'Rivedi profondità, appoggi e carico. Nessuna fila parziale.',margin>=minimum?margin:null)
    }
    const start=shared-j.setback+border+(offset?shift:0)
    const marks=Array.from({length:count},(_,k)=>round(start+Math.round(k*span*10/(count-1))/10))
    const centers=offset?[...marks,...other.marks.map(v=>round(v+other.setback-j.setback))].sort((a,b)=>a-b):marks
    if(centers.some((v,k)=>k&&round(v-centers[k-1])<Math.max(shift,j.pitchMin)))
      return empty('Centri troppo vicini su '+j.face+'. Controlla quota dei ripiani e profondità.')
    const peakPitch=Math.max(...marks.slice(1).map((z,k)=>round(z-marks[k])))
    const rearGap=round(j.usable-marks.at(-1)-(j.profile.width+relief)/2)
    const frontGap=round(marks[0]-j.profile.width/2)
    Object.assign(j,{marks,border,paired:!!other,offset,shift,bySpan,peakPitch,frontGap,rearGap,
      perTenon:j.force===null?null:j.force/count,peer})
  }
  return {joints:rows,issues:[]}
}

// Due mortase condividono il centro sul piano di contatto. L'asse
// maggiore dell'asola è run, di norma Z. 'axis' e 'sign' definiscono l'asse
// e il verso di penetrazione a partire da 'point'.
const directions={sx:[0,-1],dx:[0,1],basso:[1,-1],alto:[1,1]}
export function solids(parts,joints){
  const tenons=[],mortises=[],byPart={}
  for(const [index,j] of joints.entries()){
    const edge=parts.get(j.edge),[axis,sign]=j.anchor?[j.axis,j.sign]:directions[j.end]
    const {length,d,width,edgeDepth,faceDepth,edgeStop,faceStop}=j.profile
    for(const [k,z] of j.marks.entries()){
      const point=j.anchor?j.anchor.map((v,n)=>round(v+(n===j.run?z*(n===2?-1:1):0))):
        edge.xyz.map((lo,n)=>n===2?round(-z-j.setback):round(lo+(n===axis?edge.size[n]*(1+sign)/2:j.profile.fromLow)))
      const base={id:'J'+(index+1)+'_'+(k+1),joint:index,index:k,axis,point,d,...(j.profile.machine?{machine:j.profile.machine}:{}),...(j.anchor?{run:j.run}:{})}
      const installed=round(edgeDepth+faceDepth+(j.profile.proud||0))
      const center=point.map((v,n)=>n===axis?round(v+sign*(installed/2-edgeDepth)):v)
      tenons.push({...base,center,width,length:installed,sign,...(j.profile.through?{stockLength:length}:{})})
      for(const face of [false,true]){
        const part=face?j.face:j.edge
        const pocket={...base,part,face,side:face?j.side:j.end,sign:face?sign:-sign,...(face&&j.profile.through?{through:true}:{}),
          width:width+(face&&k?j.relief:0),depth:face?faceDepth:edgeDepth,stop:face?faceStop:edgeStop}
        mortises.push(pocket)
        ;(byPart[part]??=[]).push(pocket)
      }
    }
  }
  return {tenons,mortises,byPart}
}

// Solo le file automatiche della schiena vengono riposizionate. I fori
// della cassa e i riferimenti dell'utente restano fermi. Manteniamo i
// margini esterni e il passo minimo, provando prima verso il centro.
function staggerBack(parts,rows){
  const {byPart}=solids(parts,rows.filter(j=>!isBackJoint(j)))
  for(const j of rows.filter(isBackJoint)){
    const {mortises}=solids(parts,[j]),marks=[]
    for(const [i,center] of j.marks.entries()){
      const pair=mortises.slice(2*i,2*i+2)
      const min=i?marks[i-1]+j.pitchMin:j.border
      const max=j.length-j.border-(j.marks.length-1-i)*j.pitchMin
      const free=v=>{
        if(v<min-.001||v>max+.001)return false
        return pair.every(h=>{
          const point=h.point.slice()
          point[j.run]=round(point[j.run]+v-center)
          const candidate={...h,point,width:h.width+2}
          return !(byPart[h.part]||[]).some(prior=>overlap(candidate,prior))
        })
      }
      let at=center
      if(!free(center)){
        const dir=center<j.length/2?1:-1
        for(let k=1;k<=2*j.pitchMin;k++){
          if(free(center+dir*k)){at=round(center+dir*k);break}
          if(free(center-dir*k)){at=round(center-dir*k);break}
        }
      }
      marks.push(at)
    }
    if(marks.some((v,i)=>v!==j.marks[i])&&marks.every((v,i)=>!i||v-marks[i-1]>=j.pitchMin-.001)){
      j.staggered=true
      j.marks=marks
      j.border=marks[0]
      j.frontGap=round(marks[0]-j.profile.width/2)
      j.rearGap=round(j.length-marks.at(-1)-(j.profile.width+j.relief)/2)
      j.peakPitch=Math.max(...marks.slice(1).map((v,i)=>round(v-marks[i])))
    }
    for(const h of solids(parts,[j]).mortises)(byPart[h.part]??=[]).push(h)
  }
}

// Su fondo e cielo lo scasso passante attraversa tutto lo spessore.
// Una mortasa sulla faccia proietta una capsula in pianta. Una mortasa
// in costa proietta il rettangolo percorso dalla fresa.
export function intersectsOpening(piece,cut,h){
  let x=h.point[0]-piece.xyz[0],front=piece.xyz[2]+piece.size[2]-h.point[2]
  const curved=h.axis===1,r=curved?h.d/2:0
  const extent=axis=>h.axis===axis?h.depth/2:((h.run??2)===axis?h.width:h.d)/2-r
  const w=extent(0),d=extent(2)
  if(h.axis===0)x+=h.sign*w
  if(h.axis===2)front-=h.sign*d
  const dx=Math.abs(x-cut.x)-w-(cut.w/2-cut.r)
  const dz=Math.abs(front-cut.y)-d-(cut.d/2-cut.r)
  return Math.hypot(Math.max(0,dx),Math.max(0,dz))<=r+cut.r+1e-6
}
// Quote scelte a mano lungo il contatto, dall'inizio del giunto. Il centro
// resta a due diametri dalle estremità: niente asola fuori dal legno.
export const markLimits=(j,length)=>{
  const edge=round((j.profile.width+(j.relief||0))/2+2*j.profile.d)
  return [edge,round(length-edge)]
}
// Davanti alla cava della schiena il contatto è più lungo del tratto utile:
// l'ultimo centro si ferma lì, come nella regola. offset = quota di contatto
// da cui partono i centri della fila.
export const markRange=(j,length,offset=0)=>markLimits(j,j.usable<j.length?Math.min(length,round(offset+j.usable)):length)
// Una quota che non entra più, o che porta la mortasa contro un'altra
// lavorazione, non viene applicata: vale la regola e il giunto è segnalato.
function applyMarks(parts,joints,marks,groove){
  const issues=[],moved=new Map(),known=new Set()
  const busy=()=>conflictDetails(parts,solids(parts,joints).byPart,groove)
  for(const [i,j] of joints.entries()){
    const ref=j.edge+'|'+j.face,wanted=marks[ref]
    if(!wanted)continue
    known.add(ref)
    const c=contact(parts.get(j.edge),parts.get(j.face)),first=solids(parts,[j]).tenons[0]
    if(!c||(first.run??2)!==c.run){issues.push({ref,reason:'Il contatto è cambiato.'});continue}
    const offset=round((first.point[c.run]-c.anchor[c.run])*(c.run===2?-1:1)-j.marks[0])
    const [low,high]=markRange(j,c.length,offset)
    if(wanted[0]<low-.001||wanted.at(-1)>high+.001){issues.push({ref,reason:'Il centro deve stare fra '+fmt(low)+' e '+fmt(high)+' mm.'});continue}
    if(wanted.some((v,k)=>k&&round(v-wanted[k-1])<j.pitchMin)){issues.push({ref,reason:'Fra due tasselli servono almeno '+fmt(j.pitchMin)+' mm.'});continue}
    const list=wanted.map(v=>round(v-offset))
    moved.set(i,{...j})
    Object.assign(j,{marks:list,manual:true,ruleCount:j.marks.length,border:list[0],frontGap:round(list[0]-j.profile.width/2),
      rearGap:round((j.usable??j.length)-list.at(-1)-(j.profile.width+(list.length>1?j.relief:0))/2),
      peakPitch:Math.max(0,...list.slice(1).map((v,k)=>round(v-list[k]))),perTenon:j.force==null?null:j.force/list.length})
  }
  for(const ref of Object.keys(marks))if(!known.has(ref))issues.push({ref,reason:'Qui non ci sono più tasselli.'})
  if(moved.size){
    const after=busy()
    for(const [i,original] of moved){
      const hit=after.find(o=>o.a.joint===i||o.b?.joint===i)
      if(!hit)continue
      const peg=(hit.a.joint===i?hit.a:hit.b).index,name='Il tassello '+(peg+1)
      issues.push({ref:original.edge+'|'+original.face,peg,reason:hit.kind==='mortise'?name+' incontra la mortasa di un altro giunto su '+hit.part+' · ancora '+fmt(hit.overlap)+' mm.':
        hit.kind==='route'?name+' incontra la cava su '+hit.part+'.':name+' raggiunge la costa a 45° su '+hit.part+'.'})
      joints[i]=original
      moved.delete(i)
    }
  }
  return {moved:moved.size>0,issues}
}
function checkOpenings(parts,plan){
  if(!plan.joints.length)return plan
  const windows=[...parts.values()].filter(o=>o.cutouts?.length)
  if(!windows.length)return plan
  const {byPart}=solids(parts,plan.joints)
  for(const piece of windows)for(const c of piece.cutouts)
    for(const h of byPart[piece.id]||[])if(intersectsOpening(piece,c,h)){
      const conflict=piece.id+' · Lo scasso '+c.id+' intercetta la mortasa DOMINO G'+(h.joint+1)+'. Rivedi posizione, larghezza dello scasso o giunzione.'
      return {joints:[],issues:[conflict],openingConflict:conflict}
    }
  return plan
}
export function planDomino(p,panels,connections,groove,D,pairs=[],smartIssues=[],marks=null){
  const parts=new Map(panels.map(a=>[a.id,a]))
  const off={joints:[],issues:[]}
  const body=p.method==='domino'
  if(!body){
    connections=[]
    pairs=dominoMode(p.backMode)?pairs.filter(([edge,face])=>isBackJoint({edge,face})):[]
  }
  const disabled=!connections.length&&!pairs.length&&!smartIssues.length
  const pass=backPass(p)
  function prepare(isAuto){
    if(smartIssues.length)return {joints:[],issues:smartIssues}
    if(pass?.excess&&!p.backEnd)return {joints:[],issues:['S1 passante · scegli se rifilare i tasselli a filo o lasciarli sporgere di '+fmt(pass.excess)+' mm sul retro.']}
    const q=body?proposal(p,parts,connections,groove,D,isAuto):{joints:[],issues:[]}
    if(q.issues.length)return q
    if(pairs.length){
      const profilesFor=(a,b)=>{
        const user=p.corrections?.joints?.[a.id+'-'+b.id]
        if(user)return [correctedProfile(p,a.t,b.t,user)].filter(Boolean)
        return pass&&b.id==='S1'?[pass]:availableProfiles(p,a.t,b.t)
      }
      const extra=panelRows(p,parts,pairs,profilesFor,isAuto,playOf(p.domino))
      for(const [a,b] of pairs)if(p.corrections?.joints?.[a+'-'+b]&&!extra.rows.some(j=>j.edge===a&&j.face===b))
        return {joints:[],issues:[a+' ↔ '+b+' · La correzione salvata non è compatibile con gli spessori, le battute o le frese in uso. Ricalcola il giunto.']}
      if(p.smartBack){
        if(extra.rows.filter(isBackJoint).length!==pairs.filter(([edge,face])=>isBackJoint({edge,face})).length)
          return {joints:[],issues:extra.alerts.length?extra.alerts:['Verifica le giunzioni della schiena smart.']}
      }else if(dominoMode(p.backMode)&&extra.rows.filter(isBackJoint).length!==4){
        const reason=extra.alerts.find(s=>s.includes('S1'))
        return {joints:[],issues:[(reason||'Schiena S1 incompleta.')+' Controlla i quattro lati di S1, gli spessori e le frese. Nessuna fila parziale.']}
      }
      q.joints.push(...extra.rows)
      if(p.smartBack||p.backMode==='dominoInner')staggerBack(parts,q.joints)
      if(extra.alerts.length)q.alerts=extra.alerts
    }
    const manual=marks&&Object.keys(marks).length&&q.joints.length?applyMarks(parts,q.joints,marks,groove):null
    const plan=checkOpenings(parts,q)
    if(manual?.issues.length)plan.markIssues=manual.issues
    if(plan.joints.length&&(manual?.moved||pairs.length||p.mitres?.length||p.domino.machine==='xl'||p.domino.depthMode==='shallow'||panels.some(o=>o.routes))){
      const draft=solids(parts,plan.joints),{byPart}=draft
      const clashes=routeClashes(parts,byPart,plan.joints,groove)
      const dominoConflicts=conflictDetails(parts,byPart,groove)
      const issues=jointConflicts(parts,byPart,groove)
      if(issues.length){
        // La tracciatura resta sospesa per tavole e distinte. Il piano in
        // bozza serve solo a mostrare il conflitto e a provare una correzione.
        const kept={dominoConflicts,dominoDraft:{joints:plan.joints,...draft},...(plan.markIssues?{markIssues:plan.markIssues}:{})}
        const rearSuggestion=clearRearChannel(parts,byPart,plan.joints,groove)
        if(rearSuggestion){
          const note='Prova un rientro di Z2 di '+fmt(rearSuggestion)+' mm dal retro e riverifica i giunti.'
          return {joints:[],clashes,issues:issues.map(t=>t.includes('scanalatura')?t.split('Rivedi')[0]+note:t),rearSuggestion,...kept}
        }
        return {joints:[],issues,...(clashes.length?{clashes}:{}),...kept}
      }
    }
    return plan
  }
  const auto=disabled?off:prepare(true)
  const plan=disabled||!body||p.domino.mode==='auto'?auto:prepare(false)
  const {joints}=plan
  const alerts=[...(plan.alerts||[])]
  // Le quote a mano fissano anche il numero: se carico o misure crescono,
  // la regola ne chiederebbe di più. La quota resta, ma si deve vedere.
  const fewer=joints.filter(j=>j.manual&&j.marks.length<j.ruleCount)
  if(fewer.length)alerts.push((fewer.length===1?fewer[0].edge+' ↔ '+fewer[0].face+' · le quote manuali lasciano '+fewer[0].marks.length+(fewer[0].marks.length===1?' tassello':' tasselli')+' dove interasse e Fascia di carico ne chiedono '+fewer[0].ruleCount:
    'Su '+fewer.length+' giunti le quote manuali lasciano meno tasselli di quelli chiesti da interasse e Fascia di carico')+'. Aggiungi tasselli o torna alla regola del progetto.')
  if(joints.length&&plan!==auto){
    if(auto.issues.length)alerts.push('La proposta automatica non entra nello spazio disponibile. '+auto.issues[0])
    else{
      const suggestions=new Map(auto.joints.map(j=>[j.edge+'|'+j.face,j]))
      const changed=joints.filter(j=>{
        const ref=suggestions.get(j.edge+'|'+j.face)
        return ref&&(j.marks.length<ref.marks.length||j.profile.d<ref.profile.d||j.profile.length<ref.profile.length)
      })
      if(changed.length)alerts.push('Su '+changed.length+' giunti la scelta manuale riduce misura o numero rispetto alla proposta. Verifica i carichi e le prove sul materiale.')
    }
  }
  const output=solids(parts,joints)
  return {...plan,auto,alerts,inventory:inventory(joints),...output}
}
