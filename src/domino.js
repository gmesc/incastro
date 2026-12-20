import {jointConflicts} from './interferenze.js'
import {round,fmt,massOf,reaction,shelfLoad} from './misure.js'
import {panelRows} from './giunti-pannelli.js'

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
  range(d.pitch,50,600,'Interasse obiettivo',1)
  range(d.step,1,500,'Fascia di carico',.1,'kg')
}

// Solo accoppiamenti a battute standard che sommano alla lunghezza.
// Regole dell'officina, esplicite anche nell'interfaccia. Si sceglie
// l'affondo più equilibrato che lascia 3 mm pieni dietro la faccia.
export const playOf=cfg=>cfg.fit==='wide'?10:cfg.fit==='play'?(cfg.machine==='xl'?3:6):0
export function edgeReference(p){
  if(p.domino.reference==='center')return 'a metà spessore, '+fmt(p.t/2)+' mm'
  return 'a 10 mm '+(p.domino.reference==='low'?'dal basso sui piani e da sinistra sui montanti':'dall’alto sui piani e da destra sui montanti')
}
export function profiles(t,reference='center',cfg={}){
  const fromLow=reference==='center'?t/2:reference==='low'?10:round(t-10)
  return sizesFor(cfg).flatMap(o=>{
    const {length,d}=o,xl=cfg.machine==='xl'
    if(cfg.wood==='sipo'&&d===4)return []
    if(xl&&(fromLow<10||fromLow>50))return []
    const cheek=round(Math.min(fromLow,t-fromLow)-d/2)
    if(3*d>t||cheek<d)return []
    const faceDepth=xl?Math.min(length/2,Math.floor((t-3)/5)*5):length===40&&t<23?15:length/2
    const edgeDepth=length-faceDepth
    const skin=round(t-faceDepth)
    if(skin<3||xl&&(faceDepth<15||edgeDepth>70||d===8&&edgeDepth>50))return []
    return [{...o,...(xl?{machine:'xl'}:{}),...(cfg.wood==='sipo'?{wood:'sipo',label:o.label+' Sipo'}:{}),edgeDepth,faceDepth,skin,cheek,fromLow,
      edgeStop:d===4?20:edgeDepth,faceStop:d===4?20:faceDepth}]
  })
}
export const availableProfiles=p=>profiles(p.t,p.domino.reference,p.domino).filter(o=>p.domino[(p.domino.machine==='xl'?'xl':'bit')+o.d])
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
    const a=parts.get(c.edge),shelf=a.role==='shelf'
    const load=shelf?shelfLoad(p,a.id):null,kg=load?.kg??null
    const mass=shelf?massOf(a,load):null
    const total=shelf?kg+mass:null
    const force=shelf?reaction(a,load):null
    // Il 4 × 20 resta riservato agli spessori che richiedono il formato
    // sottile. Sotto mezza fascia si scende di un formato ove possibile.
    const light=shelf&&total<cfg.step/2&&possible.length>=2&&possible.at(-2).d>=5
    const profile=auto?possible.at(light?-2:-1):selected
    if(cfg.machine==='xl'&&a.size[['sx','dx'].includes(c.end)?0:1]<2*profile.edgeDepth+3)return null
    const setback=shelf?round(-a.xyz[2]-a.size[2]):0
    const usable=groove?Math.min(c.length,round(D-groove.offset-groove.width-setback)):c.length
    const byLoad=shelf?1+Math.ceil(total/cfg.step):2
    const pitchMin=Math.max(40,profile.width+relief+2*profile.d)
    return {...c,setback,at:round(c.lo+profile.fromLow),profile,usable,force,kg,mass,total,light,byLoad,pitchMin,relief}
  })
  if(rows.includes(null))return empty('DF 700 XL · Spazio insufficiente per gli affondi sulle coste opposte.')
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
    const shared=Math.max(j.setback,other?.setback||0)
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
function solids(parts,joints){
  const tenons=[],mortises=[],byPart={}
  for(const [index,j] of joints.entries()){
    const edge=parts.get(j.edge),[axis,sign]=j.anchor?[j.axis,j.sign]:directions[j.end]
    const {length,d,width,edgeDepth,faceDepth,edgeStop,faceStop}=j.profile
    for(const [k,z] of j.marks.entries()){
      const point=j.anchor?j.anchor.map((v,n)=>round(v+(n===j.run?z*(n===2?-1:1):0))):
        edge.xyz.map((lo,n)=>n===2?round(-z-j.setback):round(lo+(n===axis?edge.size[n]*(1+sign)/2:j.profile.fromLow)))
      const base={id:'J'+(index+1)+'_'+(k+1),joint:index,index:k,axis,point,d,...(j.profile.machine?{machine:j.profile.machine}:{}),...(j.anchor?{run:j.run}:{})}
      const center=point.map((v,n)=>n===axis?round(v+sign*(faceDepth-edgeDepth)/2):v)
      tenons.push({...base,center,width,length,sign})
      for(const face of [false,true]){
        const part=face?j.face:j.edge
        const pocket={...base,part,face,side:face?j.side:j.end,sign:face?sign:-sign,
          width:width+(face&&k?j.relief:0),depth:face?faceDepth:edgeDepth,stop:face?faceStop:edgeStop}
        mortises.push(pocket)
        ;(byPart[part]??=[]).push(pocket)
      }
    }
  }
  return {tenons,mortises,byPart}
}

// Su fondo e cielo lo scasso passante attraversa tutto lo spessore.
// Una mortasa sulla faccia proietta una capsula in pianta. Una mortasa
// in costa proietta il rettangolo percorso dalla fresa.
export function intersectsOpening(piece,cut,h){
  let x=h.point[0]-piece.xyz[0],front=piece.xyz[2]+piece.size[2]-h.point[2]
  const curved=h.axis===1,r=curved?h.d/2:0
  const w=curved?0:h.depth/2,d=h.width/2-r
  if(!curved)x+=h.sign*w
  const dx=Math.abs(x-cut.x)-w-(cut.w/2-cut.r)
  const dz=Math.abs(front-cut.y)-d-(cut.d/2-cut.r)
  return Math.hypot(Math.max(0,dx),Math.max(0,dz))<=r+cut.r+1e-6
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
export function planDomino(p,panels,connections,groove,D,pairs=[]){
  const parts=new Map(panels.map(a=>[a.id,a]))
  const off={joints:[],issues:[]}
  const disabled=p.method==='none'||!connections.length&&!pairs.length
  const auto=disabled?off:checkOpenings(parts,proposal(p,parts,connections,groove,D,true))
  const plan=disabled||p.domino.mode==='auto'?auto:checkOpenings(parts,proposal(p,parts,connections,groove,D,false))
  const {joints}=plan
  const alerts=[]
  if(joints.length&&plan!==auto){
    if(auto.issues.length)alerts.push('La proposta automatica non entra nello spazio disponibile. '+auto.issues[0])
    else{
      const changed=joints.filter((j,i)=>j.marks.length<auto.joints[i].marks.length||
        j.profile.d<auto.joints[i].profile.d||j.profile.length<auto.joints[i].profile.length)
      if(changed.length)alerts.push('Su '+changed.length+' giunti la scelta manuale riduce misura o numero rispetto alla proposta. Verifica i carichi e le prove sul materiale.')
    }
  }
  if(p.method==='domino'&&pairs.length){
    const add=(q,isAuto)=>{
      if(q.issues.length)return
      const extra=panelRows(p,parts,pairs,availableProfiles(p),isAuto,playOf(p.domino))
      q.joints.push(...extra.rows)
      if(q===plan)alerts.push(...extra.alerts)
    }
    add(auto,true)
    if(plan!==auto)add(plan,false)
  }
  const output=solids(parts,joints)
  if(joints.length&&(pairs.length||p.mitres?.length||p.domino.machine==='xl')){
    const issues=jointConflicts(parts,output.byPart,groove)
    if(issues.length){
      const rejected={joints:[],issues}
      return {...rejected,auto:plan===auto?rejected:auto,alerts,inventory:[],...solids(parts,[])}
    }
  }
  return {...plan,auto,alerts,inventory:inventory(joints),...output}
}
