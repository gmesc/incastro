import {checkInteriors,fitInteriors,copyInteriors} from './interni.js'
import {retainBackCells} from './assegnazioni.js'
import {readCorrections,routeIssues,routeDepth,addRoute} from './cave.js'
import {readSmart,buildSmart,maxSetback} from './schiene-smart.js'
import {slidePlan,checkSliding,readSliding,addSliding} from './scorrevoli.js'
import {bayFrame,trimDepth} from './struttura.js'
import {readDetails} from './dettagli.js'
import {prepareDetails,finishDetails} from './dettagli-progetto-piano.js'
import {checkRecess,readRecess,planRecesses} from './prese.js'
import {checkHandle} from './maniglie.js'
// Tutte le coordinate sono in mm. Origine sul pavimento, a sinistra,
// sul fronte del corpo. X verso destra, Y verso l'alto, Z verso chi guarda.
import {shelfCovered} from './spazi.js'
import {netWidth,spreadWidth,spreadHeight,dividerT,shelfT,checkThickness,copyRows,checkRows,buildRows} from './struttura.js'
import {applyBands} from './bordi.js'
import {planConnectors} from './connettori.js'
import {clampActive} from './regola-serraggio.js'
import {woodMarks} from './giunti-locali.js'
import {cscDefaults,validateBench} from './parco.js'
import {readOptions} from './opzioni.js'
import {annotateGrain,readMatching} from './venatura.js'
import {readBuiltin,makeBuiltin,openCase} from './incasso.js'
import {backLinks,backName,dominoMode,insetOf} from './schiena.js'
import {round,fmt} from './misure.js'
import {checkSupports,addPlinth,supportDefaults,checkPlinth,plinthDefaults} from './rinforzi.js'
import {checkHanging,copyHanging,cleatWood,backOffset,suspension} from './sospensioni.js'
import {specDefaults} from './compatibilita.js'
import {frontPlan,frontSpan,frontDefaults,projection,doorSizes,checkMeeting} from './posa.js'
import {frontThickness,checkHardware,copyHardware,bayLayout,addDrawers,planHardware,hingeDefaults,drawerDefaults,concealedDefaults} from './ferramenta.js'
export {round,fmt} from './misure.js'
import {defaultDomino,checkDomino,planDomino,toolDefaults,switchDomino} from './domino.js'
import {applyMitres} from './coste.js'
import {familyData,makeFamily,tableDefaults,legTypes} from './famiglie.js'
import {plinthLinks} from './giunti-pannelli.js'
import {exampleRates,checkRates} from './profilo.js'
import {reindexZones} from './zone-colore.js'
import {mats,readFinishes,finishPart,syncProfileOrders,livePaint,predefinito,storico} from './finiture.js'
import {checkRear,readRear,buildRear} from './retro.js'
export {mats} from './finiture.js'
export const templates=[
  ['Libreria modulare',1160,1040,306,60,[2,1,2],[0,0,0]],
  ['Madia',1600,760,440,80,[1,1,1],[1,0,1]],
  ['Pensile',800,720,340,0,[1],[2]],
  ['Colonna',580,1980,550,70,[4],[1]],
  ['Scaffale aperto',900,1540,320,0,[4],[0]]
]
const workshop=()=>({
  estimate:exampleRates(),domino:defaultDomino(),
  topFit:'between',bottomFit:'between',floorSides:false,baseDomino:true,baseToBottom:false,backMode:'applied',
  groove:{offset:12,depth:8,clearance:.3,play:1,bit:6,relief:1},
  load:{kg:20,E:6000,rho:650,limit:2,mode:'uniform'}
})
// `start` è il materiale di partenza: il predefinito per i mobili nuovi,
// lo storico per gli esempi documentati da file.
export function newProject(k=0,shop={},start=predefinito){
  const [name,w,h,d,base,counts,doors]=templates[k]
  return {v:1,name,w,h,d,t:start.t,base,back:k===4?0:6,mat:start.mat,grain:mats[start.mat][2],...workshop(),
    gap:2, fixed:true, widths:[], bays:counts.map((n,i)=>({n,doors:doors[i],levels:[]})),
    count:2,margin:50, method:'domino',stock:{w:2500,h:1250,tsc:1.8,dewalt:2.8,trim:5,saw:'tsc',...cscDefaults(),...shop}}
}
// Conserva il profilo del laboratorio quando si parte da un altro modello.
// Se il formato di esempio coincide con lo spessore B scambia anche i costi.
export function fromTemplate(k,current,thickness=predefinito.t,mat=predefinito.mat){
  const q=newProject(k,current.stock,{t:thickness,mat}),e=current.estimate
  for(const name of ['tools','process','fleet','benches'])if(current[name])q[name]=structuredClone(current[name])
  if(current.groove.bit<=6+q.groove.clearance)q.groove.bit=current.groove.bit
  const {step,pitch,fit,reference,...options}=current.domino
  Object.assign(q.domino,{step,pitch,fit,reference})
  for(const k of Object.keys(toolDefaults()))q.domino[k]=options[k]
  for(const k of ['depthMode','locating'])if(options[k]!==undefined)q.domino[k]=options[k]
  switchDomino(q.domino,q.domino.machine)
  for(const key of Object.keys(q.estimate))if(typeof e[key]==='number')q.estimate[key]=e[key]
  if(current.t!==q.t&&e.altT===q.t){
    q.estimate.bodyPrice=e.altPrice
    q.estimate.altPrice=e.bodyPrice
    q.estimate.altT=current.t
  }
  return q
}
function familyBase(current,family,start=predefinito){
  const p=fromTemplate(4,current,start.t,start.mat)
  Object.assign(p,{family,bays:[{n:0,doors:0,levels:[]}],back:0,base:0,mitres:[]})
  return p
}
export function volumeProject(current,faces=5,opening='top',lid=false,start){
  const p=familyBase(current,'volume',start)
  return Object.assign(p,{name:faces===4||faces===5&&opening==='bottom'?'Piedistallo':lid||faces===5?'Contenitore':'Volume chiuso',
    w:500,h:faces===4||opening==='bottom'?750:400,d:400,volume:{faces,opening,lid}})
}
export function tableProject(current,legs='elle',start){
  const p=familyBase(current,'table',start)
  return Object.assign(p,{name:'Tavolo · '+legTypes[legs],w:1600,h:750,d:850,table:{...tableDefaults(),legs}})
}
// Stesso esempio per l'applicazione e per la coppia di file JSON/OBJ.
// Gli esempi documentati da file tengono il materiale storico: è il
// catalogo a portarli al predefinito quando si aprono da lì.
export function dominoExample(current){
  const p=current?fromTemplate(0,current,19,storico.mat):newProject(0,{},storico)
  Object.assign(p,{name:'Libreria DOMINO',d:360,t:19,backMode:'groove',bottomFit:'cover'})
  p.bays=[[40,5],[null,25],[10,36]].map(loads=>({n:2,doors:0,levels:[],loads}))
  p.domino.fit='play'
  return p
}
export function hardwareExample(current){
  const p=current?fromTemplate(1,current,19,storico.mat):newProject(1,{},storico)
  Object.assign(p,{name:'Madia con cassetti e ante',w:1500,h:840,d:510,t:19,base:80,backMode:'groove',bottomFit:'cover',
    widths:[530],bays:[{n:0,doors:0,levels:[],drawers:{...drawerDefaults(),depth:450,length:450,heights:[290,240],
      caseN:3,boxN:3,caseHoles:[[37,0],[197,0],[389,0]],boxHoles:[[32,0],[192,0],[384,0]]}},
      {n:1,doors:2,levels:[],hinge:hingeDefaults()}]})
  return p
}
export function concealedExample(current){
  const p=hardwareExample(current)
  Object.assign(p,{name:'Cassettiera con guide a scomparsa',w:600,widths:[],bays:[p.bays[0]]})
  const r=p.bays[0].drawers
  r.concealed=concealedDefaults()
  return p
}
export function insetExample(current){
  const p=hardwareExample(current),[left,right]=p.bays
  p.name='Madia a filo'
  p.d=530
  left.fronts={...frontDefaults(),drawer:'inset',sideGap:2.5,between:3}
  Object.assign(left.drawers,{concealed:concealedDefaults(),caseHoles:[],
    spec:{...specDefaults('guide'),name:'Guida a scomparsa · a filo',mount:'inset'}})
  right.fronts={...frontDefaults(),door:'inset',hingeGap:3,between:2.5}
  right.hinge.spec={...specDefaults('hinge'),name:'Cerniera per anta interna · a filo',mount:'inset'}
  return p
}
export const stockOf=p=>p.stock.saw==='compact'?
  {...p.stock,saw:'mixed',bench:'csc',kerf:p.stock.tsc,benchMax:p.estimate.benchMax,fence:p.stock.cscFence,cross:p.stock.cscCross}:
  p.stock.saw==='mixed'?
  {...p.stock,kerf:p.stock.tsc,benchMax:p.estimate.benchMax,fence:p.estimate.fence,cross:p.estimate.cross}:
  {...p.stock,kerf:p.stock[p.stock.saw]}
export const rearOf=p=>p.backMode==='groove'||p.backMode==='dominoInner'?0:p.back
export const depth=p=>round(p.d-rearOf(p)-projection(p))
export const innerDepth=p=>p.smartBack?round(depth(p)-maxSetback(p)):channel(p)?.innerD??(p.backMode==='dominoInner'?round(depth(p)-p.back-insetOf(p)):depth(p))
// Il fondo intero non può attraversare i fianchi prolungati. Conserva
// la scelta di montaggio per il ritorno allo zoccolo indipendente.
export const floorSides=p=>p.base>0&&p.floorSides===true
export const bottomMount=p=>floorSides(p)?'between':p.bottomFit
export const inside=p=>round(p.h-p.base-2*p.t)
// I progetti scritti dalla prima versione hanno sempre la schiena applicata
// (oppure assente) e i piani compresi tra i fianchi. Non cambiare le quote.
export function readProject(value){
  if(value?.v===2)value={...value,v:1}
  if(!value||value.v!==1)throw Error('Progetto non riconosciuto.')
  // Conserva numero, margini e tassello 5 × 30 dei file anteriori
  // al dimensionamento automatico, senza ricalibrare il progetto in apertura.
  const proposal={...workshop(),domino:defaultDomino('manual'),widths:[],...value}
  if(proposal.domino&&typeof proposal.domino==='object'&&!Array.isArray(proposal.domino))
    proposal.domino={reference:'center',...toolDefaults(),...proposal.domino}
  if(proposal.estimate&&typeof proposal.estimate==='object'&&!Array.isArray(proposal.estimate))
    proposal.estimate={...exampleRates(),...proposal.estimate}
  if(proposal.stock)proposal.stock={...cscDefaults(),...proposal.stock}
  const src=validate(proposal)
  const copy=(source,shape)=>Object.fromEntries(Object.keys(shape).map(k=>[k,source[k]]))
  const shape=newProject(),p=copy(src,shape)
  p.bays=src.bays.map(b=>({...copy(b,shape.bays[0]),...copyHardware(b),...copyInteriors(b),...(b.loads?{loads:[...b.loads]}:{}),
    ...(b.shelfT?{shelfT:[...b.shelfT]}:{})}))
  if(src.keepHeight)p.keepHeight=true
  if(src.dividerDepth)p.dividerDepth=src.dividerDepth.slice()
  if(src.dividerT)p.dividerT=[...src.dividerT]
  if(src.rows)p.rows=copyRows(src.rows)
  if(src.smartBack)p.smartBack=readSmart(src,range)
  if(src.corrections)p.corrections=readCorrections(src)
  if(src.plinth)p.plinth=copy(src.plinth,plinthDefaults())
  if(src.plinth?.floorJoint!==undefined&&src.plinth.floorJoint!=='sides')p.plinth.floorJoint=src.plinth.floorJoint
  if(src.plinth?.flushRear!==undefined)p.plinth.flushRear=src.plinth.flushRear
  if(src.plinth?.rearBefore)p.plinth.rearBefore=(({field,to,from})=>({field,to,...(from===undefined?{}:{from})}))(src.plinth.rearBefore)
  if(!p.base&&src.plinth?.lastHeight)p.plinth.lastHeight=src.plinth.lastHeight
  if(src.supports)p.supports={...copy(src.supports,supportDefaults()),centers:[...src.supports.centers]}
  if(src.supports?.modeBefore!==undefined&&src.supports.mode==='none')p.supports.modeBefore=src.supports.modeBefore
  if(src.hanging)p.hanging=copyHanging(src.hanging)
  Object.assign(p,readFinishes(src),readOptions(src),familyData(src,range))
  if(src.builtin)p.builtin=readBuiltin(src)
  if(src.matching)p.matching=readMatching(src.matching)
  if(src.handle!==undefined)p.handle=src.handle
  if(src.details!==undefined)p.details=readDetails(src.details)
  if(src.recess!==undefined)p.recess=readRecess(src.recess)
  if(src.sliding!==undefined)p.sliding=readSliding(src.sliding)
  if(src.frontT!==undefined)p.frontT=src.frontT
  if(src.drawerFrontT!==undefined)p.drawerFrontT=src.drawerFrontT
  if(src.backInset!==undefined)p.backInset=src.backInset
  if(src.backEnd!==undefined)p.backEnd=src.backEnd
  if(src.rearSide!==undefined)p.rearSide=readRear(src.rearSide)
  for(const field of ['stock','groove','load','estimate','domino'])p[field]=copy(src[field],shape[field])
  return prunePaint(p)
}
export function channel(p){
  if(p.backMode!=='groove'||!p.back)return null
  const g=p.groove,offset=backOffset(p), width=round(p.back+g.clearance)
  const depths=[['F1','dx'],['F2','sx'],['B1','sopra'],['C1','sotto']].map(([id,face])=>routeDepth(p,'S1',id,face,g.depth))
  const [l,r,b,t]=depths,local=depths.some(v=>v!==g.depth)
  return {...g,offset,width,...(local?{depths}:{}),backW:round(p.w-2*p.t+l+r-g.play),backH:round(inside(p)+b+t-g.play),
    innerD:round(depth(p)-offset-width-g.relief)}
}
// Luci nette in decimi interi durante il calcolo. In modalità uniforme
// si arrotondano le posizioni cumulative per evitare di perdere materiale.
export function widthsOf(p){
  return p.rows?p.rows.bands.flatMap(b=>spreadWidth(p,b.count,b)):spreadWidth(p,p.bays.length)
}
export const levelsOf=(p,b)=>spreadHeight(p,b)

// Le larghezze esplicite partono da sinistra, l'ultimo vano è libero.
// In caso di conflitto la validazione scarta la modifica intera.
export function resizeWidths(p,count){
  if(!p.widths?.length)return []
  const keep=p.widths.slice(0,count-1)
  const slots=count-keep.length
  const rest=netWidth(p,count)-Math.round(keep.reduce((s,w)=>s+w,0)*10)
  for(let i=1;i<slots;i++)keep.push((Math.round(i*rest/slots)-Math.round((i-1)*rest/slots))/10)
  return keep
}
export function resizeBays(p,n,copy){
  if(!Number.isInteger(n)||n<1||n>6||p.rows)throw Error('Scegli da 1 a 6 vani verticali.')
  if(n===p.bays.length)return
  trimDepth(p,'dividerDepth',n-1)
  if(p.dividerT)p.dividerT=p.dividerT.slice(0,n-1)
  p.widths=resizeWidths(p,n)
  p.bays=p.bays.slice(0,n)
  reindexZones(p,i=>i<n?i:null)
  while(p.bays.length<n)p.bays.push(structuredClone(copy||{n:0,levels:[],doors:0}))
  if(p.fittings)p.fittings=p.fittings.filter(f=>!/^vano\d+$/.test(f.target)||+f.target.slice(4)<=n)
  retainBackCells(p)
}
export function resizeShelves(p,b,n){
  if(!Number.isInteger(n)||n<0||n>12)throw Error('Scegli da 0 a 12 ripiani.')
  if(n===b.n)return
  if(b.partitions?.some(s=>s.space>n))throw Error('Rimuovi prima il separatore nello spazio da eliminare.')
  if(b.levels.length){
    const keep=levelsOf(p,b).slice(0,n),more=n-keep.length
    const last=keep.length?keep.at(-1)+shelfT(p,b,keep.length-1)-p.t:-p.t
    for(let i=1;i<=more;i++)keep.push(round(last+Math.round((inside(p)-last)*10*i/(more+1))/10))
    b.levels=keep
  }
  if(b.loads){
    b.loads=b.loads.slice(0,n)
    if(!b.loads.some(v=>v!=null))delete b.loads
  }
  trimDepth(b,'shelfDepth',n)
  if(b.shelfT){
    b.shelfT=b.shelfT.slice(0,n)
    if(!b.shelfT.length)delete b.shelfT
  }
  b.n=n
  if(p.bays?.includes(b))retainBackCells(p)
}
function check(cond,text){if(!cond)throw new Error(text)}
const range=(v,min,max,label,step=.1,unit='mm')=>check(Number.isFinite(v)&&v>=min&&v<=max&&Math.abs(v/step-Math.round(v/step))<1e-6,label+' da '+fmt(min)+' a '+fmt(max)+(step===1?'':' '+unit+', passo '+fmt(step))+'.')
export function validate(p){
  const custom=validateFields(p)
  if(custom)designBody(p,p,true,true)
  return prunePaint(syncProfileOrders(p))
}
// Solo i progetti con vernice a mano: i codici dei pezzi vengono dal modello,
// tenuto in memoria per gli ultimi progetti uguali nel resto. Con i dettagli
// sospesi il modello è incompleto e la vernice non si tocca.
const partIds=new Map()
function prunePaint(p){
  if(!p.paint)return p
  const key=JSON.stringify({...p,paint:undefined})
  let ids=partIds.get(key)
  if(!ids){
    try{
      const m=design(p)
      if(m.detailIssue)return p
      ids=new Set(m.parts.map(o=>o.id))
    }catch{return p}
    if(partIds.size>31)partIds.delete(partIds.keys().next().value)
    partIds.set(key,ids)
  }
  return livePaint(p,ids)
}
function validateFields(p){
  check(p?.v===1&&typeof p.name==='string'&&p.name.trim()&&p.name.length<=72&&typeof p.mat==='string'&&Object.hasOwn(mats,p.mat)&&
    ['domino','none'].includes(p.method)&&typeof p.grain==='boolean'&&typeof p.fixed==='boolean'&&p.stock&&['tsc','dewalt','mixed','compact'].includes(p.stock.saw),'Formato di progetto non riconosciuto.')
  readFinishes(p);readOptions(p);checkHandle(p);checkRecess(p)
  if(p.details!==undefined)readDetails(p.details)
  range(p.w,200,6000,'Larghezza')
  range(p.h,200,4000,'Altezza')
  range(p.d,100,1800,'Profondità')
  range(p.t,8,50,'Spessore')
  if(p.drawerFrontT!==undefined&&p.drawerFrontT!==0)range(p.drawerFrontT,4,50,'Spessore frontali cassetti')
  if(p.frontT!==undefined)range(p.frontT,0,50,'Spessore frontali')
  if(p.frontT)check(p.frontT>=4,'Spessore frontali da 4 a 50 mm, oppure 0 come il corpo.')
  range(p.back,0,50,'Schiena')
  if(p.backInset!==undefined)range(p.backInset,0,1800,'Rientro della schiena')
  if(p.backEnd!==undefined)check(['flush','proud'].includes(p.backEnd),'Scegli la finitura delle estremità dei DOMINO sul retro.')
  range(p.base,0,400,'Zoccolo')
  check(p.keepHeight===undefined||typeof p.keepHeight==='boolean','Controlla il blocco dell’altezza totale.')
  check(p.baseToBottom===undefined||typeof p.baseToBottom==='boolean','Impostazione dei fissaggi al fondo non valida.')
  check(p.baseDomino===undefined||typeof p.baseDomino==='boolean','Impostazione dei giunti dello zoccolo non valida.')
  check(p.floorSides===undefined||typeof p.floorSides==='boolean','Impostazione dei fianchi a terra non valida.')
  range(p.gap,1,10,'Fuga')
  checkDomino(p.domino,range)
  range(p.count,2,12,'Tasselli per giunto',1)
  range(p.margin,30,300,'Distanza dal bordo')
  check(['between','cover'].includes(p.bottomFit)&&['between','cover'].includes(p.topFit),'Montaggio dei fianchi non valido.')
  check((['applied','groove'].includes(p.backMode)||dominoMode(p.backMode))&&p.groove&&p.load,'Controlla le lavorazioni del progetto.')
  if(dominoMode(p.backMode)){
    check(!p.family&&!openCase(p.builtin),'La schiena S1 con DOMINO richiede due fianchi, cielo e fondo.')
    check(p.back>0,'Indica lo spessore della schiena S1.')
    if(!p.smartBack)check(innerDepth(p)>=80,'Lascia almeno 80 mm davanti a S1. Riduci lo spessore o il rientro della schiena.')
  }
  const g=p.groove
  range(g.offset,1,500,'Lembo posteriore')
  range(g.depth,1,40,'Profondità della scanalatura')
  range(g.bit,.1,50,'Diametro della fresa',.01)
  range(g.clearance,0,5,'Gioco sullo spessore',.01)
  range(g.play,0,15,'Gioco sul formato')
  range(g.relief,0,100,'Distacco dei ripiani')
  range(p.load.kg,0,1000,'Carico in kg',.1,'kg')
  range(p.load.E,1,100000,'Modulo elastico',1)
  range(p.load.rho,1,5000,'Densità',1)
  range(p.load.limit,.1,100,'Freccia desiderata')
  check(['uniform','center'].includes(p.load.mode),'Distribuzione del carico non riconosciuta.')
  checkRates(p.estimate)
  const s=p.stock
  validateBench(s)
  range(s.w,100,8000,'Lunghezza foglio')
  range(s.h,100,4000,'Larghezza foglio')
  range(s.trim,0,100,'Rifilo')
  range(s.tsc,.1,10,'Solco TSC',.01)
  range(s.dewalt,.1,10,'Solco DWE',.01)
  check(Math.min(s.w,s.h)>2*s.trim,'Il rifilo supera le dimensioni del foglio.')
  check(Array.isArray(p.bays)&&p.bays.length>=1&&p.bays.length<=(p.rows?78:6),'Sono ammessi da 1 a 6 vani per fila.')
  if(p.rows!==undefined)checkRows(p,range)
  for(const b of p.bays){
    check(b&&typeof b==='object'&&!Array.isArray(b),'Formato del vano non riconosciuto.')
    range(b.n,0,12,'Ripiani',1)
    checkThickness(b.shelfT,b.n,'ripiani',range)
    range(b.doors,0,2,'Ante',1)
    checkHardware(b,range)
    if(b.loads!==undefined){
      check(Array.isArray(b.loads)&&b.loads.length<=b.n,'Controlla i carichi dei singoli ripiani.')
      for(const kg of b.loads)if(kg!==null)range(kg,0,1000,'Carico del ripiano',.1,'kg')
    }
    check(Array.isArray(b.levels)&&b.levels.length<=b.n,'Controlla le altezze dei ripiani.')
  }
  familyData(p,range)
  if(p.builtin!==undefined)readBuiltin(p)
  if(p.matching!==undefined)readMatching(p.matching)
  checkHanging(p,range)
  check(depth(p)>=80,'Lascia almeno 80 mm di profondità al corpo.')
  if(p.backMode==='groove'){
    check(p.back>0,'Indica lo spessore della schiena da inserire.')
    const c=channel(p)
    if(c.depths)check(c.depths.every(d=>d<p.t&&d>c.play),'Le profondità locali devono essere inferiori allo spessore e superiori al gioco sul formato.')
    check(c.depth<p.t,'La scanalatura attraverserebbe il pannello. Riduci la profondità della cava.')
    check(c.play<c.depth,'Il gioco sul formato deve essere minore della profondità di presa su un lato.')
    check(c.innerD>=80,'Restano meno di 80 mm per i ripiani. Aumenta la profondità o riduci gli arretramenti.')
    check(c.bit<=c.width,'La fresa è più larga del canale. Inserisci un diametro minore prima di restringere la cava.')
  }
  checkThickness(p.dividerT,p.bays.length-1,'divisori',range)
  check(p.rows||netWidth(p,p.bays.length)>=p.bays.length*1000,'Vani troppo stretti. Aumenta la larghezza o togli un divisorio.')
  if(p.widths!==undefined){
    check(Array.isArray(p.widths)&&(!p.widths.length||p.widths.length===p.bays.length-1),'Controlla il numero di larghezze dei vani.')
    for(const [i,width] of p.widths.entries())range(width,100,p.w,'Larghezza del vano '+(i+1))
    check(widthsOf(p).at(-1)>=100,'Lascia almeno 100 mm per l’ultimo vano. Riduci le altre larghezze o allarga il mobile.')
  }
  if(p.corrections!==undefined)readCorrections(p)
  if(p.smartBack!==undefined){
    readSmart(p,range)
    check(innerDepth(p)>=80,'Lascia almeno 80 mm di profondità utile davanti alle schiene.')
  }
  checkSliding(p,innerDepth(p))
  checkPlinth(p,range)
  checkSupports(p,range)
  if(p.rearSide!==undefined)checkRear(p,range)
  check(!p.base||p.base>=25,'Altezza zoccolo minima di progetto 25 mm. Inserisci 0 per toglierlo.')
  const widths=widthsOf(p)
  let x=p.t
  p.bays.forEach((b,i)=>{
    let prev=0
    for(const [j,y] of [...levelsOf(p,b),inside(p)].entries()){
      range(y,0,4000,'Quota del ripiano')
      check(round(y-prev)>=40,'Vano '+(i+1)+' troppo basso. Lascia almeno 40 mm di luce, riduci i ripiani o ripristina le quote uniformi.')
      prev=y+shelfT(p,b,j)
    }
    checkMeeting(p,i,range)
    const width=widths[i],innerD=innerDepth(p),f=frontPlan(p,b),frame=bayFrame(p,i)
    const layout=bayLayout(p,i,width,levelsOf(p,b),innerD)
    if(f.door&&layout.leaves.some(z=>z.first<z.last))check(round(innerD-f.shelfInset)>=40,'Vano '+(i+1)+' · Il ripiano arretrato richiede almeno 40 mm utili.')
    for(const {doors,hand} of [...layout.leaves,...(b.drawers?[{doors:0}]:[])]){
      const face=doors?null:frontSpan(p,i,x,width,'drawer')
      const valid=face?face.stop>face.start:doorSizes(p,i,x,width,doors,hand).every(d=>d.w>0)
      check(valid,'Vano '+(i+1)+' · Controlla la larghezza delle ante e le fughe del frontale.')
    }
    x=frame.last?p.t:round(x+width+frame.rightT)
  })
  return checkInteriors(p,range)
}

function shopModel(file,model,edges,loose){
  if(!file.order&&!file.fastening&&!file.fastenerOverrides)return model
  model.interfaces=[...edges.connections.map(c=>[c.edge,c.face]),...edges.links]
  model.connectors=planConnectors(file,model,loose)
  return model
}
export function design(p,shop=p){
  const custom=validateFields(p)
  if(!p.details?.length)return designBody(p,shop,custom)
  // Il livello di serraggio mette i connettori alle quote dei tasselli
  // estremi. Se lì c'è la sede di un dettaglio, su quel giunto tornano le
  // quote automatiche, come senza livello: il dettaglio resta al suo posto.
  const loose=[]
  for(;;){
    try{return designBody(p,shop,custom,false,loose)}
    catch(e){
      const pair=clampActive(shop)&&!shop.jointPattern&&e.fixing
      if(!pair||loose.length>7||loose.some(o=>o.join()===pair.join()))break
      loose.push(pair)
    }
  }
  try{return designBody(p,shop,custom)}
  catch(e){
    const m=designBody({...p,details:undefined},shop,custom)
    m.detailIssue=e.message
    if(e.openerSpot)m.openerSpot=e.openerSpot
    m.issues.push('Dettagli sospesi · '+e.message)
    return m
  }
}
function designBody(p,shop,custom,checkOnly=false,loose=null){
  const detailBays=[]
  const {w,h,t,base,back,bays}=p, D=depth(p),H=inside(p),n=bays.length,parts=[],connections=[],openings=[],drawers=[]
  const groove=channel(p),innerD=innerDepth(p),rear=rearOf(p)
  const over=p.topFit==='cover',under=bottomMount(p)==='cover',toFloor=floorSides(p)
  // a e b sono le misure di taglio. La prima segue la fibra.
  function add(id,name,role,x,y,z,sx,sy,sz,kind){
    const [a,b,th]=kind==='V'?[sy,sz,sx]:kind==='T'?[sz,sy,sx]:kind==='H'?[sx,sz,sy]:kind==='F'?[sy,sx,sz]:[sx,sy,sz]
    const part={id,name,role,kind,a:round(a),b:round(b),t:round(th),material:mats[p.mat][0],grain:p.grain,
      xyz:[x,y,z].map(round),size:[sx,sy,sz].map(round)}
    if(role==='cleat'){
      part.mat=cleatWood(p)
      part.material=mats[part.mat][0]
      part.grain=part.mat===p.mat?p.grain:true
    }
    parts.push(part)
    return part
  }
  if(p.family){
    const {links,tableHardware}=makeFamily(p,add)
    const edges=applyMitres(p,parts,[],links)
    for(const part of parts){
      if(part.solid){
        part.mat=p.table.wood||'rovere'
        part.material=mats[part.mat][0]
        part.grain=true
      }
      finishPart(p,part)
      if(part.solid&&!/massello/i.test(part.material))part.material+=' · massello'
    }
    const m={parts,openings:[],mount:null,mountBoxes:[],D,H,innerD,groove,rear,
      ...planDomino(p,parts,[],null,D,edges.links),...(tableHardware?{tableHardware}:{})}
    applyBands(parts,shop.fleet)
    const info=prepareDetails(p,parts,edges,[])
    return finishDetails(p,shopModel(shop,{...m,...info,...planHardware(p,m,[],[])},edges,loose),add)
  }
  const vertical=(...args)=>add(...args,'V'),horizontal=(...args)=>add(...args,'H')
  // Una coppia è sempre descritta dal pezzo di costa al pezzo di faccia.
  const link=(edge,end,face,side,at)=>connections.push({edge:edge.id,end,face:face.id,side,at:round(at),lo:round(at-edge.t/2),hi:round(at+edge.t/2),length:Math.min(edge.size[2],face.size[2])})
  const sy=toFloor?0:base+(under?t:0),sh=h-sy-(over?t:0)
  const left=vertical('F1','Fianco sinistro','side',0,sy,-D,t,sh,D)
  const right=vertical('F2','Fianco destro','side',w-t,sy,-D,t,sh,D)
  const top=horizontal('C1','Cielo','top',over?0:t,h-t,-D,over?w:w-2*t,t,D)
  const bottom=horizontal('B1','Fondo','bottom',under?0:t,base,-D,under?w:w-2*t,t,D)
  if(groove){
    for(const [item,face] of [[left,'dx'],[right,'sx'],[top,'sotto'],[bottom,'sopra']]){
      // In una struttura integrata il fianco sostiene anche la traversa
      // posteriore. Ferma la cava al fondo, prima delle sedi nello zoccolo.
      if(shop.joined&&toFloor&&item.kind==='V'){
        addRoute(item,'S1','back',face,groove.offset,groove.width,routeDepth(p,'S1',item.id,face,groove.depth),base,round(item.a-base),groove.bit)
        continue
      }
      item.groove={face,length:item.a}
      if(groove.depths)item.channel={...groove,depth:routeDepth(p,'S1',item.id,face,groove.depth)}
    }
  }
  for(const panel of [top,bottom]){
    if(panel===top?over:under){
      for(const side of [left,right])link(side,panel===top?'alto':'basso',panel,panel===top?'sotto':'sopra',side.xyz[0]+t/2)
    }else{
      const at=panel.xyz[1]-sy+t/2
      link(panel,'sx',left,'dx',at)
      link(panel,'dx',right,'sx',at)
    }
  }
  const track=p.sliding?slidePlan(p).reserved:0
  const walls=[left],widths=widthsOf(p)
  const rows=p.rows?buildRows(p,{top,bottom,left,right,link,horizontal,vertical,track,innerD,widths,openings}):null
  for(let i=1;!rows&&i<n;i++){
    const x=round(walls[i-1].xyz[0]+walls[i-1].t+widths[i-1]),th=dividerT(p,i-1)
    const wall=vertical('D'+i,'Divisorio '+i,'divider',x,base+t,-innerD,th,H,innerD-track)
    walls.push(wall)
    link(wall,'alto',top,'sotto',x+th/2-top.xyz[0])
    link(wall,'basso',bottom,'sopra',x+th/2-bottom.xyz[0])
  }
  walls.push(right)
  bays.forEach((bay,i)=>{
    const [L,R]=rows?rows[i]:[walls[i],walls[i+1]]
    const x=round(L.xyz[0]+L.t),width=round(R.xyz[0]-x),ys=levelsOf(p,bay)
    const plan=frontPlan(p,bay),drawer=frontSpan(p,i,x,width,'drawer')
    if(!rows)openings.push({x,width,ys})
    const play=p.fixed?0:1
    ys.forEach((level,j)=>{
      const y=round(base+t+level),th=shelfT(p,bay,j)
      const setback=track||(shelfCovered(bay,j)?plan.shelfInset:0)
      const shelf=horizontal('R'+(i+1)+'.'+(j+1),'Ripiano '+(i+1)+'.'+(j+1),'shelf',x+play,y,-innerD,width-play*2,th,innerD-setback)
      if(p.fixed){
        link(shelf,'sx',L,'dx',y+th/2-L.xyz[1])
        link(shelf,'dx',R,'sx',y+th/2-R.xyz[1])
      }
    })
    const fr=bayFrame(p,i)
    const floors=[fr.low,...ys.map((v,j)=>round(base+t+v+shelfT(p,bay,j)))]
    const ceilings=[...ys.map(v=>round(base+t+v)),fr.high]
    floors.forEach((lo,j)=>detailBays.push({key:'V'+(i+1)+'.'+(j+1),label:'Vano '+(i+1)+' · spazio '+(j+1)+' dal basso',x,width,lo,hi:ceilings[j],left:L.id,right:R.id,depth:innerD-track}))
    const fit=bayLayout(p,i,width,ys,innerD)
    addDrawers(p,fit,x,drawer.start,drawer.stop,add)
    drawers.push(...fit.stack)
    for(const z of fit.leaves){
      for(const [j,leaf] of doorSizes(p,i,x,width,z.doors,z.hand).entries()){
        const code=(i+1)+'.'+(z.offset+j+1)
        const door=add('A'+code,'Anta '+code,'door',leaf.x,z.y,plan.doorZ,leaf.w,z.height,frontThickness(p),'F')
        if(plan.door)door.inset=true
        door.bay=i
        door.space=z.first
        door.hand=z.doors===1?z.hand:j?'dx':'sx'
      }
    }
  })
  const smart=p.smartBack?buildSmart(p,parts,connections,D,add):null
  if(groove){
    const {backW,backH,offset,clearance}=groove
    add('S1','Schiena in scanalatura','back',groove.depths?t-groove.depths[0]+groove.play/2:(w-backW)/2,base+(groove.depths?t-groove.depths[2]+groove.play/2:(h-base-backH)/2),-D+offset+clearance/2,backW,backH,back,backW>backH?'P':'F')
  }else if(back&&!smart){
    const inner=p.backMode==='dominoInner',x=inner?t:0,y=base+x,bw=round(w-2*x),bh=round(h-y-x)
    const name=backName(p)
    add('S1','Schiena '+name[0].toLowerCase()+name.slice(1),'back',x,y,-D-rear+insetOf(p),bw,bh,back,bw>bh?'P':'F')
  }
  if(custom)fitInteriors(p,{parts,openings,connections,track,innerD,vertical,link})
  const rearBays=buildRear(p,{vertical,horizontal,link,top,bottom,left,right,D})
  if(checkOnly)return
  const slide=addSliding(p,add,openings,{top,bottom})
  const wheels=p.details?.some(a=>a.id==='casters')
  if(!wheels)addPlinth(p,D,add)
  const built=makeBuiltin(p,{parts,connections,add,link,left,right,top,bottom,D,innerD})
  const mount=suspension(p,D,add)
  const edges=applyMitres(p,parts,connections,[...(wheels?[]:plinthLinks(p,parts)),...(smart?.links||backLinks(p))])
  // Includi i listelli prima di assegnare i materiali. La massa per il
  // dimensionamento DOMINO e quella per l’analisi usano la stessa densità.
  for(const part of parts){
    if(p.handle&&p.handle!=='none'&&['door','drawerFace'].includes(part.role))part.handle=p.handle
    finishPart(p,part,{openings,H,innerD})
  }
  annotateGrain(p.matching,parts,stockOf(p),shop.fleet)
  const info=prepareDetails(p,parts,edges,detailBays)
  const m={...info,parts,openings,...built,...slide,...mount,...(smart?{smart}:{}),...planDomino(p,parts,edges.connections,groove,D,edges.links,[...(smart?.issues||[]),...routeIssues(parts,groove)],shop.woodMarks||woodMarks(shop.fastenerOverrides)),D,H,innerD,groove,rear}
  if(rearBays)m.rearBays=rearBays
  const result={...m,...planHardware(p,m,walls,drawers)}
  if(p.builtin?.kind==='hood'){
    const reason=result.openingConflict||result.fitIssues[0]||result.hardwareIssues[0]
    if(reason)for(const o of parts)for(const c of o.cutouts||[]){c.checked=false;c.issue=reason}
  }
  return finishDetails(p,planRecesses(p,shopModel(shop,result,edges,loose)),add,shop===p?undefined:shop.moduleY)
}
