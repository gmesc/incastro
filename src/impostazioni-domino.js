import {fmt,round} from './misure.js'

export const depthChoices=[
  ['balanced','Equilibrati quando possibile'],
  ['shallow','Riduci l’affondo in faccia']
]
export const locatingChoices=[
  ['stops','Battute integrate e tacche'],
  ['support','Battute, accessorio DF 500 e tacche'],
  ['marks','Solo tacche centrali']
]

// Festool DOMINO, manuale 2016, §§ 1.4.2, 1.4.5–1.4.8, 4.9 e 6.1.
const df500={
  height:[5,30],presets:[16,20,22,25,28,36,40],base:10,
  pins:{37:'nottolino 37'},width:13,
  cutters:{4:'D 4-NL 11',5:'D 5-NL 20',6:'D 6-NL 28',8:'D 8-NL 28',10:'D 10-NL 28'}
}
const df700={
  height:[10,50],presets:[10,15,20,25,30,40],base:15,
  pins:{20:'perno 3',37:'perno 2',50:'perno 1'},width:13.5,
  cutters:{8:'D 8-NL 50',10:'D 10-NL 70',12:'D 12-NL 70',14:'D 14-NL 70'}
}
const opposite={sinistra:'destra',basso:'alto',fronte:'retro'}
const origin={sinistra:'da sinistra',destra:'da destra',basso:'dal basso',alto:'dall’alto',fronte:'dal fronte',retro:'dal retro'}

export function stopsFor(cfg,d){
  if(cfg.machine==='xl')return Array.from({length:d===8?8:12},(_,i)=>15+5*i)
  return d===4?[10]:d===5?[12,15,20]:[12,15,20,25,28]
}

export function depthPair(cfg,d,length,maxFace){
  const depths=stopsFor(cfg,d)
  const face=depths.filter(v=>v<=maxFace&&v<=length/2&&depths.includes(length-v))
  const faceDepth=cfg.depthMode==='shallow'?face[0]:face.at(-1)
  if(faceDepth!=null)return {faceDepth,edgeDepth:length-faceDepth}
}

function fence(row,piece,machine){
  const [min,max]=machine.height
  const [primary,reverse]=[row.at,round(piece.t-row.at)]
  const faces=[
    {height:primary,side:row.from},
    {height:reverse,side:opposite[row.from]}
  ].filter(o=>o.height>=min&&o.height<=max)
  for(const option of faces){
    option.mark=machine===df700?option.height:2*option.height
    option.preset=machine.presets.includes(option.mark)
  }
  faces.sort((a,b)=>Number(b.preset)-Number(a.preset)||a.height-b.height)
  const selected=faces[0]
  if(!selected)return 'Serve una dima · asse '+fmt(row.at)+' '+origin[row.from]
  const {height,side,mark,preset}=selected
  const adjustment=preset?'slitta '+fmt(mark)+' mm'+(machine===df500?' (spessore)':''):'scala '+fmt(height)+' mm'
  return '90° · pianetto sulla faccia '+side+' · '+adjustment
}

function faceGuide(row,machine){
  const lower=round(row.at-machine.base),upper=round(row.at+machine.base)
  if(lower<0&&upper>row.crossSpan)return '0° · traccia asse '+fmt(row.at)+' '+origin[row.from]+' · serve una dima'
  const place=lower>=0?lower:upper
  return '0° · suola contro regolo a '+fmt(place)+' mm '+origin[row.from]+' · asse '+(lower>=0?'+':'−')+machine.base+' mm dal regolo'
}

function locator(row,c,machine,preference){
  if(row.face)return 'tacca centrale inferiore'
  const pins=preference==='support'&&machine===df500?{...machine.pins,20:'battuta supplementare 20'}:machine.pins
  if(preference!=='marks'){
    const near=pins[c.z],far=pins[round(row.span-c.z)]
    if(near)return near+' su '+row.start.toLowerCase()
    if(far)return far+' su '+row.end.toLowerCase()
  }
  return machine===df500?'tacca centrale della finestrella':'tacca centrale del pianetto'
}

export function machineSetup(row,piece,preference){
  const xl=row.machine==='xl',machine=xl?df700:df500
  const fit=c=>{
    const play=round(c.width-row.d-machine.width)
    if(play===0)return 'Pos. 1 · stretta'
    if(play===(xl?3:6))return 'Pos. 2 · +'+play
    if(!xl&&play===10)return 'Pos. 3 · +10'
    return 'Apertura da verificare'
  }
  const settings=row.centers.map(c=>({position:locator(row,c,machine,preference),fit:fit(c)}))
  const firstFit=settings[0].fit
  const fitText=settings.every(o=>o.fit===firstFit)?firstFit:firstFit+' → '+settings.at(-1).fit
  const marks=[]
  const byPosition=new Map()
  for(const [i,s] of settings.entries()){
    if(!byPosition.has(s.position))byPosition.set(s.position,[])
    byPosition.get(s.position).push((row.first??1)+i)
  }
  for(const [position,centers] of byPosition)marks.push(
    byPosition.size===1?position:centers.join(', ')+' '+position)
  return {
    tool:machine.cutters[row.d]+' · '+(xl?'DF 700 XL':'DF 500'),
    plunge:row.through?'Passante · regola su provino con appoggio sacrificale':
      'Tacca '+fmt(row.stop)+' mm'+(row.stop!==row.depth?' · scavo '+fmt(row.depth)+' mm':''),
    support:row.face?faceGuide(row,machine):fence(row,piece,machine),
    marks:marks.join(' / '),
    fit:fitText,
    centers:settings
  }
}
