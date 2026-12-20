import {round,fmt,massOf,reaction,shelfLoad} from './misure.js'

// DF 500 Q. Foro stretto 13 + Ø. Quote di progetto dei fondi ciechi.
// Per la fresa speciale da 4 la corsa selezionata differisce dallo scavo.
// Niente estrapolazione di resistenze dall'area o dal volume del tassello.
const series=[[4,20],[5,30],[6,40],[8,40],[8,50],[10,50]]
export const catalog=series.map(([d,length])=>({
  key:d+'x'+length,label:d+' × '+length,d,length,width:13+d
}))
export const diameters=[...new Set(catalog.map(o=>o.d))]
export const toolDefaults=()=>Object.fromEntries(diameters.map(d=>['bit'+d,true]))
export const defaultDomino=(mode='auto')=>({mode,size:'5x30',reference:'center',fit:'tight',pitch:260,step:30,...toolDefaults()})

export function checkDomino(d,range){
  if(!d||!['auto','manual'].includes(d.mode)||!catalog.some(o=>o.key===d.size)||!['tight','play','wide'].includes(d.fit)||!['center','low','high'].includes(d.reference))
    throw Error('Profilo DOMINO non riconosciuto.')
  if(!diameters.every(size=>typeof d['bit'+size]==='boolean'))throw Error('Frese DOMINO non valide.')
  range(d.pitch,50,600,'Interasse obiettivo',1)
  range(d.step,1,500,'Fascia di carico',.1,'kg')
}

// Solo accoppiamenti a battute standard che sommano alla lunghezza.
// Regole dell'officina, esplicite anche nell'interfaccia. Si sceglie
// l'affondo più equilibrato che lascia 3 mm pieni dietro la faccia.
export const playOf=cfg=>cfg.fit==='wide'?10:cfg.fit==='play'?6:0
export function edgeReference(p){
  if(p.domino.reference==='center')return 'a metà spessore, '+fmt(p.t/2)+' mm'
  return 'a 10 mm '+(p.domino.reference==='low'?'dal basso sui piani e da sinistra sui montanti':'dall’alto sui piani e da destra sui montanti')
}
export function profiles(t,reference='center'){
  const fromLow=reference==='center'?t/2:reference==='low'?10:round(t-10)
  return catalog.flatMap(o=>{
    const {length,d}=o
    const cheek=round(Math.min(fromLow,t-fromLow)-d/2)
    if(3*d>t||cheek<d)return []
    const faceDepth=length===40&&t<23?15:length/2
    const edgeDepth=length-faceDepth
    const skin=round(t-faceDepth)
    if(skin<3)return []
    return [{...o,edgeDepth,faceDepth,skin,cheek,fromLow,
      edgeStop:d===4?20:edgeDepth,faceStop:d===4?20:faceDepth}]
  })
}
export const availableProfiles=p=>profiles(p.t,p.domino.reference).filter(o=>p.domino['bit'+o.d])
export function inventory(joints){
  const count=new Map()
  for(const j of joints)count.set(j.profile.key,(count.get(j.profile.key)||0)+j.marks.length)
  return catalog.flatMap(o=>count.has(o.key)?[{...o,n:count.get(o.key)}]:[])
}
export function markLabels(j){
  const edge=j.marks.map(fmt).join(' · ')
  return j.setback?['C '+edge,'F '+j.marks.map(v=>fmt(v+j.setback)).join(' · ')]:[edge]
}
export const inventoryText=list=>list.map(q=>q.n+' da '+q.label).join(' · ')

function proposal(p,parts,connections,groove,D,auto){
  const cfg=p.domino,possible=availableProfiles(p)
  const empty=(msg,suggestedMargin=null)=>({joints:[],issues:[msg],suggestedMargin})
  if(!possible.length&&profiles(p.t).length&&!profiles(p.t,cfg.reference).length)
    return empty('L’asse decentrato lascia troppo poco legno in costa. Verifica il riferimento centrato o aumenta lo spessore.')
  if(!possible.length&&profiles(p.t).length)return empty('Nessuna delle frese selezionate è compatibile con '+fmt(p.t)+' mm. Controlla i diametri disponibili o cambia lo spessore.')
  if(!possible.length)return empty('Nessun profilo previsto con pannelli da '+fmt(p.t)+' mm. Servono almeno 13 mm per rispettare il criterio di 3 mm residui. Valuta un altro sistema di giunzione.')
  const selected=possible.find(o=>o.key===cfg.size)
  if(!auto&&!selected&&profiles(p.t,cfg.reference).some(o=>o.key===cfg.size))return empty('La fresa necessaria per il tassello scelto non è tra quelle disponibili. Cambia formato o controlla la dotazione.')
  if(!auto&&!selected)return empty('Il '+catalog.find(o=>o.key===cfg.size).label+' non rispetta i limiti di spessore e affondo su '+fmt(p.t)+' mm. Prova il dimensionamento automatico.')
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
    const setback=shelf?round(-a.xyz[2]-a.size[2]):0
    const usable=groove?Math.min(c.length,round(D-groove.offset-groove.width-setback)):c.length
    const byLoad=shelf?1+Math.ceil(total/cfg.step):2
    const pitchMin=Math.max(40,profile.width+relief+2*profile.d)
    return {...c,setback,at:round(c.lo+profile.fromLow),profile,usable,force,kg,mass,total,light,byLoad,pitchMin,relief}
  })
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
// maggiore dell'asola è sempre Z. 'axis' e 'sign' definiscono l'asse
// e il verso di penetrazione a partire da 'point'.
const directions={sx:[0,-1],dx:[0,1],basso:[1,-1],alto:[1,1]}
function solids(parts,joints){
  const tenons=[],mortises=[],byPart={}
  for(const [index,j] of joints.entries()){
    const edge=parts.get(j.edge),[axis,sign]=directions[j.end]
    const {length,d,width,edgeDepth,faceDepth,edgeStop,faceStop}=j.profile
    for(const [k,z] of j.marks.entries()){
      const point=edge.xyz.map((lo,n)=>n===2?round(-z-j.setback):round(lo+(n===axis?edge.size[n]*(1+sign)/2:j.profile.fromLow)))
      const base={id:'J'+(index+1)+'_'+(k+1),joint:index,index:k,axis,point,d}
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
export function planDomino(p,panels,connections,groove,D){
  const parts=new Map(panels.map(a=>[a.id,a]))
  const off={joints:[],issues:[]}
  const auto=p.method==='none'?off:checkOpenings(parts,proposal(p,parts,connections,groove,D,true))
  const plan=p.method==='none'||p.domino.mode==='auto'?auto:checkOpenings(parts,proposal(p,parts,connections,groove,D,false))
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
  return {...plan,auto,alerts,inventory:inventory(joints),...solids(parts,joints)}
}
