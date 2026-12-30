import {round} from './misure.js'

// X da sinistra, Y dal basso, Z dal fronte. La riga è orientata lungo
// la linea di contatto, distinta dall'asse di penetrazione della fresa.
export const references=['da sinistra','dal basso','dal fronte']
export const axisOf=piece=>({H:1,V:0,T:0,P:2,F:2})[piece.kind]
export const axesOf=piece=>({H:[0,2,1],V:[1,2,0],T:[2,1,0],P:[0,1,2],F:[1,0,2]})[piece.kind]
export const measure=(piece,axis,point)=>round(axis===2?piece.xyz[2]+piece.size[2]-point[2]:point[axis]-piece.xyz[axis])
export const startOf=j=>references[j.run??2]
const names=[['sx','dx'],['basso','alto'],['retro','fronte']]
const faces=[['sx','dx'],['sotto','sopra'],['retro','fronte']]

export function plinthLinks(p,parts){
  if(!p.base||p.baseDomino===false)return []
  // Con le sponde a terra, la costa superiore della traversa può
  // entrare direttamente sotto B1. Non forare anche le due teste.
  const bottom=p.floorSides&&p.plinth?.floorJoint==='bottom'
  if(bottom){
    if(!parts.some(o=>o.id==='B1'))throw Error('Per fissare lo zoccolo dal basso serve il fondo B1.')
    for(const o of parts)if(['Z1','Z2'].includes(o.id))o.bottomRail=true
  }
  if(p.plinth?.rails===1){
    if(bottom)return [['Z1','B1']]
    const pairs=[['Z1',p.floorSides?'F1':'Z3'],['Z1',p.floorSides?'F2':'Z4']]
    if(!p.floorSides&&p.baseToBottom&&parts.some(o=>o.id==='B1'))pairs.push(['Z1','B1'])
    return pairs
  }
  const inner=parts.filter(o=>o.innerRail)
  const rails=parts.filter(o=>['Z1','Z2'].includes(o.id)||o.innerRail)
  const pairs=parts.filter(o=>o.role==='base'&&o.kind==='T').flatMap(o=>
    rails.filter(r=>!r.innerRail&&!o.support||contact(o,r)).map(r=>[o.id,r.id]))
  for(const rail of inner)pairs.push([rail.id,p.floorSides?'F1':'Z3'],[rail.id,p.floorSides?'F2':'Z4'])
  if(bottom){
    for(const id of ['Z1','Z2'])pairs.push([id,'B1'])
  }else if(p.floorSides){
    for(const id of ['Z1','Z2'])pairs.push([id,'F1'],[id,'F2'])
  }else if(p.baseToBottom&&parts.some(o=>o.id==='B1')){
    for(const id of ['Z1','Z2'])pairs.push([id,'B1'])
  }
  return pairs
}

export function contact(a,b){
  const axis=axisOf(b),cross=axisOf(a),run=3-axis-cross
  if(axis===cross)return
  const max=(o,k)=>round(o.xyz[k]+o.size[k])
  const sign=max(a,axis)===b.xyz[axis]?1:a.xyz[axis]===max(b,axis)?-1:0
  if(!sign||a.xyz[cross]<b.xyz[cross]-.001||max(a,cross)>max(b,cross)+.001)return
  const low=Math.max(a.xyz[run],b.xyz[run]),high=Math.min(max(a,run),max(b,run))
  if(low>=high)return
  const anchor=[...a.xyz]
  anchor[axis]=sign>0?max(a,axis):a.xyz[axis]
  anchor[run]=run===2?high:low
  anchor[cross]=cross===2?max(a,cross):a.xyz[cross]
  return {axis,cross,run,sign,anchor,length:round(high-low),end:names[axis][+(sign>0)],side:faces[axis][+(sign<0)]}
}

// Sulle fasce basse si usa un centro singolo solo se ci sono due diametri
// liberi prima e dopo l'asola. Due affondi opposti non devono incrociarsi.
export function panelRows(p,parts,pairs,profilesFor,auto,relief){
  const rows=[],alerts=[]
  for(const [edge,face] of pairs){
    const a=parts.get(edge),b=parts.get(face)
    const c=a&&b&&contact(a,b)
    if(!c){alerts.push(edge+' e '+face+' · contatto non disponibile.');continue}
    const {axis,cross,run,length,anchor}=c
    const both=pairs.some(([id,f])=>id===edge&&f!==face&&axisOf(parts.get(f))===axis)
    // Su due coste adiacenti lo scavo su un lato entra nella fascia
    // utile per l'altro. Conserva spazio per entrambe le profondità.
    const corner=pairs.some(([id,f])=>id===edge&&axisOf(parts.get(f))!==axis)
    const guard=o=>Math.max(2*o.d,corner?o.edgeDepth+3:0)
    const opposite=b.innerRail&&a.support&&pairs.some(([id,f])=>f===face&&id!==edge&&parts.get(id).centerX===a.centerX)
    // Due fori ciechi contrapposti su una fascia sottile vanno separati
    // in altezza. Riserva una metà della faccia a ciascun traverso.
    const split=o=>opposite&&2*o.faceDepth+3>b.t
    const back=a.role==='back'||b.role==='back'
    const profiles=back||a.t===p.t&&b.t===p.t?profilesFor(a,b):[]
    const options=profiles.filter(o=>(auto||back||o.custom||o.key===p.domino.size)&&(o.skin>=3||o.through&&face==='S1')&&
      a.size[axis]>=(both?2:1)*o.edgeDepth+3&&length>=o.width+2*guard(o)+(split(o)?o.width+3:0))
    const profile=options.at(-1)
    if(!profile){
      alerts.push(edge+' ↔ '+face+' · spazio o spessore insufficiente per il DOMINO. Definisci un altro fissaggio.')
      continue
    }
    const pitchMin=Math.max(40,profile.width+relief+2*profile.d)
    const minimum=(profile.width+relief)/2+guard(profile)
    const narrow=split(profile)||length<2*minimum+pitchMin
    if(back&&narrow){
      alerts.push(edge+' ↔ '+face+' · spazio insufficiente per due centri sulla schiena.')
      continue
    }
    const border=narrow?length/2:Math.min(Math.max(minimum,p.margin),Math.floor((length-pitchMin)*5)/10)
    const span=round(length-2*border)
    const count=narrow?1:auto||back?Math.max(2,1+Math.ceil(span/p.domino.pitch)):p.count
    if(count>1&&span<(count-1)*pitchMin){
      alerts.push(edge+' ↔ '+face+' · i centri richiesti non entrano nella costa. Rivedi il numero di tasselli.')
      continue
    }
    const marks=Array.from({length:count},(_,k)=>round(border+(count===1?0:span*k/(count-1))))
    if(split(profile))marks[0]=round((length+c.sign*(profile.width+3))/2)
    const lo=measure(b,cross,anchor),at=round(lo+profile.fromLow)
    anchor[cross]+=profile.fromLow*(cross===2?-1:1)
    const edgeOffset=measure(a,run,anchor),faceOffset=measure(b,run,anchor)
    rows.push({...c,edge,face,lo,hi:round(lo+a.t),at,profile,marks,edgeOffset,faceOffset,
      family:a.role==='base'?'plinth':'panel',setback:round(faceOffset-edgeOffset),
      usable:length,force:null,kg:null,mass:null,total:null,light:false,byLoad:count,bySpan:count,
      pitchMin,relief,border:marks[0],paired:false,offset:false,shift:0,frontGap:round(marks[0]-profile.width/2),
      rearGap:round(length-marks.at(-1)-(profile.width+(count===1?0:relief))/2),peer:-1,perTenon:null,
      peakPitch:Math.max(0,...marks.slice(1).map((v,i)=>round(v-marks[i])))})
  }
  return {rows,alerts}
}
