// Tutte le coordinate sono in mm. Origine sul pavimento, a sinistra,
// sul fronte del corpo. X verso destra, Y verso l'alto, Z verso chi guarda.
import {applyBands} from './bordi.js'
import {planConnectors} from './connettori.js'
import {cscDefaults,validateBench} from './parco.js'
import {readOptions} from './opzioni.js'
import {annotateGrain,readMatching} from './venatura.js'
import {readBuiltin,makeBuiltin} from './incasso.js'
import {round,fmt} from './misure.js'
import {checkSupports,addSupports,supportDefaults} from './rinforzi.js'
import {checkHanging,copyHanging,cleatWood,backOffset,suspension} from './sospensioni.js'
import {specDefaults} from './compatibilita.js'
import {frontPlan,frontSpan,frontDefaults,projection} from './posa.js'
import {frontThickness,checkHardware,copyHardware,bayLayout,addDrawers,planHardware,hingeDefaults,drawerDefaults,concealedDefaults} from './ferramenta.js'
export {round,fmt} from './misure.js'
import {defaultDomino,checkDomino,planDomino,toolDefaults,switchDomino} from './domino.js'
import {applyMitres} from './coste.js'
import {familyData,makeFamily,tableDefaults,legTypes} from './famiglie.js'
import {plinthLinks} from './giunti-pannelli.js'
import {exampleRates,checkRates} from './profilo.js'
import {mats,readFinishes,finishPart} from './finiture.js'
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
export function newProject(k=0,shop={}){
  const [name,w,h,d,base,counts,doors]=templates[k]
  return {v:1,name,w,h,d,t:20,base,back:k===4?0:6,mat:'rovere',grain:true,...workshop(),
    gap:2, fixed:true, widths:[], bays:counts.map((n,i)=>({n,doors:doors[i],levels:[]})),
    count:2,margin:50, method:'domino',stock:{w:2500,h:1250,tsc:1.8,dewalt:2.8,trim:5,saw:'tsc',...cscDefaults(),...shop}}
}
// Conserva il profilo del laboratorio quando si parte da un altro modello.
// Se il formato di esempio coincide con lo spessore B scambia anche i costi.
export function fromTemplate(k,current,thickness=20){
  const q=newProject(k,current.stock),e=current.estimate
  q.t=thickness
  for(const name of ['tools','process','fleet','benches'])if(current[name])q[name]=structuredClone(current[name])
  if(current.groove.bit<=6+q.groove.clearance)q.groove.bit=current.groove.bit
  const {step,pitch,fit,reference,...options}=current.domino
  Object.assign(q.domino,{step,pitch,fit,reference})
  for(const k of Object.keys(toolDefaults()))q.domino[k]=options[k]
  switchDomino(q.domino,q.domino.machine)
  for(const key of Object.keys(q.estimate))if(typeof e[key]==='number')q.estimate[key]=e[key]
  if(current.t!==q.t&&e.altT===q.t){
    q.estimate.bodyPrice=e.altPrice
    q.estimate.altPrice=e.bodyPrice
    q.estimate.altT=current.t
  }
  return q
}
function familyBase(current,family){
  const p=fromTemplate(4,current,20)
  Object.assign(p,{family,bays:[{n:0,doors:0,levels:[]}],back:0,base:0,mitres:[]})
  return p
}
export function volumeProject(current,faces=5,opening='top',lid=false){
  const p=familyBase(current,'volume')
  return Object.assign(p,{name:faces===4||faces===5&&opening==='bottom'?'Piedistallo':lid||faces===5?'Contenitore':'Volume chiuso',
    w:500,h:faces===4||opening==='bottom'?750:400,d:400,volume:{faces,opening,lid}})
}
export function tableProject(current,legs='elle'){
  const p=familyBase(current,'table')
  return Object.assign(p,{name:'Tavolo · '+legTypes[legs],w:1600,h:750,d:850,table:{...tableDefaults(),legs}})
}
// Stesso esempio per l'applicazione e per la coppia di file JSON/OBJ.
export function dominoExample(current){
  const p=current?fromTemplate(0,current,19):newProject()
  Object.assign(p,{name:'Libreria DOMINO',d:360,t:19,backMode:'groove',bottomFit:'cover'})
  p.bays=[[40,5],[null,25],[10,36]].map(loads=>({n:2,doors:0,levels:[],loads}))
  p.domino.fit='play'
  return p
}
export function hardwareExample(current){
  const p=current?fromTemplate(1,current,19):newProject(1)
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
export const rearOf=p=>p.backMode==='groove'?0:p.back
export const depth=p=>round(p.d-rearOf(p)-projection(p))
// Il fondo intero non può attraversare i fianchi prolungati. Conserva
// la scelta di montaggio per il ritorno allo zoccolo indipendente.
export const floorSides=p=>p.base>0&&p.floorSides===true
export const bottomMount=p=>floorSides(p)?'between':p.bottomFit
export const inside=p=>round(p.h-p.base-2*p.t)
// I progetti scritti dalla prima versione hanno sempre la schiena applicata
// (oppure assente) e i piani compresi tra i fianchi. Non cambiare le quote.
export function readProject(value){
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
  p.bays=src.bays.map(b=>({...copy(b,shape.bays[0]),...copyHardware(b),...(b.loads?{loads:[...b.loads]}:{})}))
  if(src.supports)p.supports={...copy(src.supports,supportDefaults()),centers:[...src.supports.centers]}
  if(src.hanging)p.hanging=copyHanging(src.hanging)
  Object.assign(p,readFinishes(src),readOptions(src),familyData(src,range))
  if(src.builtin)p.builtin=readBuiltin(src)
  if(src.matching)p.matching=readMatching(src.matching)
  if(src.frontT!==undefined)p.frontT=src.frontT
  for(const field of ['stock','groove','load','estimate','domino'])p[field]=copy(src[field],shape[field])
  return p
}
export function channel(p){
  if(p.backMode!=='groove'||!p.back)return null
  const g=p.groove,offset=backOffset(p), width=round(p.back+g.clearance)
  const extra=round(2*g.depth-g.play)
  return {...g,offset,width,backW:round(p.w-2*p.t+extra),backH:round(inside(p)+extra),
    innerD:round(depth(p)-offset-width-g.relief)}
}
// Luci nette in decimi interi durante il calcolo. In modalità uniforme
// si arrotondano le posizioni cumulative per evitare di perdere materiale.
export function widthsOf(p){
  const n=p.bays.length, available=Math.round((p.w-(n+1)*p.t)*10)
  if(p.widths?.length){
    const fixed=p.widths.map(v=>Math.round(v*10))
    const last=available-fixed.reduce((sum,v)=>sum+v,0)
    return [...fixed,last].map(v=>v/10)
  }
  return Array.from({length:n},(_,i)=>(Math.round(available*(i+1)/n)-Math.round(available*i/n))/10)
}
export const levelsOf=(p,b)=>Array.from({length:b.n},(_,i)=>b.levels[i]??round(Math.round((inside(p)+p.t)*(i+1)*10/(b.n+1))/10-p.t))
function check(cond,text){if(!cond)throw new Error(text)}
const range=(v,min,max,label,step=.1,unit='mm')=>check(Number.isFinite(v)&&v>=min&&v<=max&&Math.abs(v/step-Math.round(v/step))<1e-6,label+' da '+fmt(min)+' a '+fmt(max)+(step===1?'':' '+unit+', passo '+fmt(step))+'.')
export function validate(p){
  check(p?.v===1&&typeof p.name==='string'&&p.name.trim()&&p.name.length<=72&&typeof p.mat==='string'&&Object.hasOwn(mats,p.mat)&&
    ['domino','none'].includes(p.method)&&typeof p.grain==='boolean'&&typeof p.fixed==='boolean'&&p.stock&&['tsc','dewalt','mixed','compact'].includes(p.stock.saw),'Formato di progetto non riconosciuto.')
  readFinishes(p);readOptions(p)
  range(p.w,200,6000,'Larghezza')
  range(p.h,200,4000,'Altezza')
  range(p.d,100,1800,'Profondità')
  range(p.t,8,50,'Spessore')
  if(p.frontT!==undefined)range(p.frontT,0,50,'Spessore frontali')
  if(p.frontT)check(p.frontT>=4,'Spessore frontali da 4 a 50 mm, oppure 0 come il corpo.')
  range(p.back,0,40,'Schiena')
  range(p.base,0,400,'Zoccolo')
  check(p.baseToBottom===undefined||typeof p.baseToBottom==='boolean','Impostazione dei fissaggi al fondo non valida.')
  check(p.baseDomino===undefined||typeof p.baseDomino==='boolean','Impostazione dei giunti dello zoccolo non valida.')
  check(p.floorSides===undefined||typeof p.floorSides==='boolean','Impostazione dei fianchi a pavimento non valida.')
  range(p.gap,1,10,'Fuga')
  checkDomino(p.domino,range)
  range(p.count,2,12,'Tasselli per giunto',1)
  range(p.margin,30,300,'Distanza dal bordo')
  check(['between','cover'].includes(p.bottomFit)&&['between','cover'].includes(p.topFit),'Montaggio dei fianchi non valido.')
  check(['applied','groove'].includes(p.backMode)&&p.groove&&p.load,'Controlla le lavorazioni del progetto.')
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
  check(Array.isArray(p.bays)&&p.bays.length>=1&&p.bays.length<=6,'Sono ammessi da 1 a 6 vani.')
  for(const b of p.bays){
    check(b&&typeof b==='object'&&!Array.isArray(b),'Formato del vano non riconosciuto.')
    range(b.n,0,12,'Ripiani',1)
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
    check(c.depth<p.t,'La scanalatura attraverserebbe il pannello. Riduci la profondità della cava.')
    check(c.play<c.depth,'Il gioco sul formato deve essere minore della profondità di presa su un lato.')
    check(c.innerD>=80,'Restano meno di 80 mm per i ripiani. Aumenta la profondità o riduci gli arretramenti.')
    check(c.bit<=c.width,'La fresa è più larga del canale. Inserisci un diametro minore prima di restringere la cava.')
  }
  check(round(p.w-(p.bays.length+1)*p.t)>=p.bays.length*100,'Vani troppo stretti. Aumenta la larghezza o togli un divisorio.')
  if(p.widths!==undefined){
    check(Array.isArray(p.widths)&&(!p.widths.length||p.widths.length===p.bays.length-1),'Controlla il numero di larghezze dei vani.')
    for(const [i,width] of p.widths.entries())range(width,100,p.w,'Larghezza del vano '+(i+1))
    check(widthsOf(p).at(-1)>=100,'Lascia almeno 100 mm per l’ultimo vano. Riduci le altre larghezze o allarga il mobile.')
  }
  checkSupports(p,range)
  // Z1 e Z2 devono restare separati. I 40 mm minimi di lunghezza
  // dei traversi sono necessari solo se si tagliano anche Z3 e Z4.
  check(!p.base||round(depth(p)-60-2*p.t)>=(floorSides(p)?0:40),'Il mobile è troppo poco profondo per lo zoccolo arretrato.')
  check(!p.base||p.base>=25,'Altezza zoccolo minima di progetto 25 mm. Inserisci 0 per toglierlo.')
  p.bays.forEach((b,i)=>{
    let prev=-p.t
    for(const y of [...levelsOf(p,b),inside(p)]){
      range(y,0,4000,'Quota del ripiano')
      check(round(y-prev-p.t)>=40,'Vano '+(i+1)+' troppo basso. Lascia almeno 40 mm di luce, riduci i ripiani o ripristina le quote uniformi.')
      prev=y
    }
    const width=widthsOf(p)[i],innerD=channel(p)?.innerD??depth(p),f=frontPlan(p,b)
    if(b.drawers||b.doors)bayLayout(p,i,width,levelsOf(p,b),innerD)
    if(f.door&&b.n>(b.drawers?1:0))check(round(innerD-f.shelfInset)>=40,'Vano '+(i+1)+' · Il ripiano arretrato richiede almeno 40 mm utili.')
    for(const key of ['door','drawer'])if(f[key]){
      const {start,stop,gap}=frontSpan(p,i,0,width,key)
      check(round(stop-start-(key==='door'&&b.doors===2?gap:0))>0,'Vano '+(i+1)+' · Fughe troppo ampie per la larghezza del frontale.')
    }
  })
  return p
}

function shopModel(file,model,edges){
  if(!file.order)return model
  model.interfaces=[...edges.connections.map(c=>[c.edge,c.face]),...edges.links]
  model.connectors=planConnectors(file,model)
  return model
}
export function design(p,shop=p){
  validate(p)
  const {w,h,t,base,back,bays}=p, D=depth(p),H=inside(p),n=bays.length,parts=[],connections=[],openings=[],drawers=[]
  const groove=channel(p),innerD=groove?.innerD??D,rear=rearOf(p)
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
    return shopModel(shop,{...m,...planHardware(p,m,[],[])},edges)
  }
  const vertical=(...args)=>add(...args,'V'),horizontal=(...args)=>add(...args,'H')
  // Una coppia è sempre descritta dal pezzo di costa al pezzo di faccia.
  const link=(edge,end,face,side,at)=>connections.push({edge:edge.id,end,face:face.id,side,at:round(at),lo:round(at-t/2),hi:round(at+t/2),length:Math.min(edge.size[2],face.size[2])})
  const sy=toFloor?0:base+(under?t:0),sh=h-sy-(over?t:0)
  const left=vertical('F1','Fianco sinistro','side',0,sy,-D,t,sh,D)
  const right=vertical('F2','Fianco destro','side',w-t,sy,-D,t,sh,D)
  const top=horizontal('C1','Cielo','top',over?0:t,h-t,-D,over?w:w-2*t,t,D)
  const bottom=horizontal('B1','Fondo','bottom',under?0:t,base,-D,under?w:w-2*t,t,D)
  if(groove){
    for(const [item,face] of [[left,'dx'],[right,'sx'],[top,'sotto'],[bottom,'sopra']])
      item.groove={face,length:item.a}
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
  const walls=[left],widths=widthsOf(p)
  for(let i=1;i<n;i++){
    const x=round(walls[i-1].xyz[0]+t+widths[i-1])
    const wall=vertical('D'+i,'Divisorio '+i,'divider',x,base+t,-innerD,t,H,innerD)
    walls.push(wall)
    link(wall,'alto',top,'sotto',x+t/2-top.xyz[0])
    link(wall,'basso',bottom,'sopra',x+t/2-bottom.xyz[0])
  }
  walls.push(right)
  bays.forEach((bay,i)=>{
    const L=walls[i],R=walls[i+1],x=round(L.xyz[0]+t),width=round(R.xyz[0]-x),ys=levelsOf(p,bay)
    const plan=frontPlan(p,bay),face=frontSpan(p,i,x,width,'door'),drawer=frontSpan(p,i,x,width,'drawer')
    openings.push({x,width,ys})
    const play=p.fixed?0:1
    ys.forEach((level,j)=>{
      const y=round(base+t+level)
      const setback=bay.drawers&&j===0?0:plan.shelfInset
      const shelf=horizontal('R'+(i+1)+'.'+(j+1),'Ripiano '+(i+1)+'.'+(j+1),'shelf',x+play,y,-innerD,width-play*2,t,innerD-setback)
      if(p.fixed){
        link(shelf,'sx',L,'dx',y+t/2-L.xyz[1])
        link(shelf,'dx',R,'sx',y+t/2-R.xyz[1])
      }
    })
    const fit=bayLayout(p,i,width,ys,innerD)
    addDrawers(p,fit,x,drawer.start,drawer.stop,add)
    drawers.push(...fit.stack)
    if(bay.doors){
      const doorW=round((face.stop-face.start-(bay.doors-1)*face.gap)/bay.doors)
      for(let j=0;j<bay.doors;j++){
        const door=add('A'+(i+1)+'.'+(j+1),'Anta '+(i+1)+'.'+(j+1),'door',face.start+j*(doorW+face.gap),fit.doorBase,plan.doorZ,doorW,fit.doorHeight,frontThickness(p),'F')
        if(plan.door)door.inset=true
        door.bay=i
        door.hand=bay.doors===1?bay.hinge?.hand||'sx':j?'dx':'sx'
      }
    }
  })
  if(groove){
    const {backW,backH,offset,clearance}=groove
    add('S1','Schiena in scanalatura','back',(w-backW)/2,base+(h-base-backH)/2,-D+offset+clearance/2,backW,backH,back,backW>backH?'P':'F')
  }else if(back)add('S1','Schiena applicata','back',0,base,-D-back,w,h-base,back,w>round(h-base)?'P':'F')
  if(base){
    const inset=toFloor?t:20
    for(const [id,name,z] of [['Z1','Zoccolo frontale',-40-t],['Z2','Zoccolo posteriore',-D+20]])
      add(id,name,'base',inset,0,z,w-2*inset,base,t,'P')
    if(!toFloor)for(const [id,name,x] of [['Z3','Zoccolo sinistro',20],['Z4','Zoccolo destro',w-20-t]])
      // La vena dei due traversi è longitudinale in profondità.
      {const a=vertical(id,name,'base',x,0,-D+20+t,t,base,D-60-2*t)
       a.kind='T';[a.a,a.b]=[a.b,a.a]}
    addSupports(p,D,add)
  }
  const built=makeBuiltin(p,{parts,connections,add,link,left,right,top,bottom,D,innerD})
  const mount=suspension(p,D,add)
  const edges=applyMitres(p,parts,connections,plinthLinks(p,parts))
  // Includi i listelli prima di assegnare i materiali. La massa per il
  // dimensionamento DOMINO e quella per l’analisi usano la stessa densità.
  for(const part of parts)finishPart(p,part)
  annotateGrain(p.matching,parts,stockOf(p),shop.fleet)
  const m={parts,openings,...built,...mount,...planDomino(p,parts,edges.connections,groove,D,edges.links),D,H,innerD,groove,rear}
  const result={...m,...planHardware(p,m,walls,drawers)}
  if(p.builtin?.kind==='hood'){
    const reason=result.openingConflict||result.fitIssues[0]||result.hardwareIssues[0]
    if(reason)for(const o of parts)for(const c of o.cutouts||[]){c.checked=false;c.issue=reason}
  }
  return shopModel(shop,result,edges)
}
