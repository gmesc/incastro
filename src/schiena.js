import {fmt,round} from './misure.js'

// S1 è la schiena verticale. Il fondo orizzontale B1 fa parte della cassa.
// La quota del rientro arriva sempre alla faccia posteriore di S1.
export const backOptions=[
  ['none','Assente'],['applied','Applicata'],['dominoOuter','Esterna con DOMINO'],
  ['dominoInner','Interna con DOMINO'],['groove','In scanalatura']
]
export const dominoMode=mode=>mode==='dominoOuter'||mode==='dominoInner'
export const hasBackDomino=p=>p.smartBack?.groups?p.smartBack.groups.some(g=>g.kind==='domino'):
  dominoMode(p.backMode)&&!p.smartBack?.manual
export const insetOf=p=>p.backMode==='dominoInner'?p.backInset??0:0
export const isBackJoint=j=>[j.edge,j.face].some(id=>/(^|-)S\d+$/.test(id))
export function passNote(p,profile){
  if(!profile?.through)return ''
  const n=fmt(profile.excess)+' mm'
  const note=!profile.excess?'Estremità a filo.':p.backEnd==='proud'?'Sporgenza sul retro '+n+'.':
    p.backEnd==='flush'?'Rifilo a filo di S1 · '+n+' per tassello.':'Scegli tra rifilo a filo e sporgenza di '+n+'.'
  return 'S1 passante. '+note+' Prevedi chiodini o viti per tenere S1 aderente alla scocca. Definisci le posizioni evitando le mortase.'
}
export function passOptions(pass){
  return [['','Scegli la finitura'],['flush','A filo · rifilo '+fmt(pass.excess)+' mm'],['proud','Sporgenti · +'+fmt(pass.excess)+' mm']]
}
// Inviluppi delle sole estremità esterne. Il verso viene dal tassello
// trasformato nella composizione, compresi i moduli ruotati di 180°.
export function projectingPins(m){
  if(!m.joints?.some(j=>j.profile?.proud))return []
  const backs=new Map(m.parts.filter(o=>o.role==='back').map(o=>[o.id,o.module]))
  return m.tenons.flatMap(t=>{
    const j=m.joints[t.joint],extra=j.profile.proud
    if(!extra||!backs.has(j.face))return []
    const size=t.point.map((v,i)=>i===t.axis?extra:i===t.run?t.width:t.d)
    const xyz=t.point.map((v,i)=>round(i===t.axis?v+t.sign*j.profile.faceDepth+Math.min(0,t.sign*extra):v-size[i]/2))
    return [{id:t.id,role:'tenon',name:'DOMINO sporgente su '+j.face,ownerPanel:j.face,module:backs.get(j.face),xyz,size}]
  })
}
export function pinConflicts(model){
  const pins=projectingPins(model)
  if(!pins.length)return []
  const clashes=new Set()
  const report=(a,b)=>clashes.add([a,b].sort().join(' e '))
  const hits=(a,b)=>a.xyz.every((v,i)=>Math.min(v+a.size[i],b.xyz[i]+b.size[i])-Math.max(v,b.xyz[i])>.001)
  for(const [i,pin] of pins.entries()){
    for(const o of model.parts)if(o.module!==pin.module&&hits(pin,o))report(pin.ownerPanel,o.id)
    for(let j=0;j<i;j++)if(pins[j].module!==pin.module&&hits(pin,pins[j]))report(pin.ownerPanel,pins[j].ownerPanel)
  }
  return [...clashes].map(pair=>pair+' · Possibile interferenza dei DOMINO sporgenti. Aumenta il distacco tra le file o rifila a filo.')
}
export function backName(p){
  if(!p.back)return 'Assente'
  if(p.smartBack?.groups){
    const list=p.smartBack.groups,kinds=[...new Set(list.map(g=>({domino:'DOMINO',groove:'in cava',manual:'posa manuale'}[g.kind])))]
    return 'Smart · '+list.length+(list.length===1?' gruppo':' gruppi')+' · '+kinds.join(' e ')
  }
  if(p.smartBack)return 'Smart · '+(p.smartBack.layout==='cells'?'per spazio':'pannelli continui')+(p.smartBack.manual?'':' con DOMINO')
  if(p.backMode==='dominoInner')return 'Interna con DOMINO '+(insetOf(p)?'· rientro '+fmt(insetOf(p))+' mm':'a filo')
  return backOptions.find(([key])=>p.backMode===key)?.[1]||'Applicata'
}
export function backHint(mode){
  if(mode==='dominoInner')return 'S1 entra tra i due fianchi, il cielo e il fondo. Rientro dal bordo posteriore alla faccia esterna di S1. Con 0 mm è a filo. Mortase sulle quattro coste di S1.'
  if(mode==='dominoOuter')return 'S1 copre i due fianchi, il cielo e il fondo, escluso lo zoccolo. Mortase sulla faccia interna di S1 e sulle quattro coste posteriori.'
  if(mode==='groove')return 'Cava su fianchi, fondo e cielo. Il lembo si misura dal retro.'
  if(mode==='applied')return 'La schiena copre il retro della cassa. I giunti DOMINO della scocca non forano S1.'
  return 'Retro aperto. Controlla come irrigidire la scocca.'
}
export function setBackMode(p,mode,back){
  delete p.corrections
  if(mode==='none')p.back=0
  else if(dominoMode(mode)){
    if(!(back>0))throw Error('Indica lo spessore reale di S1 in millimetri.')
    p.back=back
  }else if(!p.back||dominoMode(p.backMode))p.back=6
  delete p.smartBack
  if(p.backMode!==mode){delete p.backInset;delete p.backEnd}
  p.backMode=mode==='none'?'applied':mode
}
export function backLinks(p){
  if(!dominoMode(p.backMode))return []
  return ['F1','F2','C1','B1'].map(id=>p.backMode==='dominoInner'?['S1',id]:[id,'S1'])
}
