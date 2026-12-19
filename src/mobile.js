// Tutte le coordinate sono in mm. Origine sul pavimento, a sinistra,
// sul fronte del corpo. X verso destra, Y verso l'alto, Z verso chi guarda.
import {round,fmt} from './misure.js'
export {round,fmt} from './misure.js'
import {defaultDomino,checkDomino,planDomino,toolDefaults} from './domino.js'
import {exampleRates,checkRates} from './profilo.js'
export const mats={
  rovere:['Rovere naturale','#dcb47e',true],
  betulla:['Multistrato di betulla','#f0d8ac',true],
  noce:['Noce americano','#98623f',true],
  bianco:['Nobilitato bianco','#f5f3ee',false],
  mdf:['MDF grezzo','#bf9567',false]
}
export const templates=[
  ['Libreria modulare',1160,1040,306,60,[2,1,2],[0,0,0]],
  ['Madia',1600,760,440,80,[1,1,1],[1,0,1]],
  ['Pensile',800,720,340,0,[1],[2]],
  ['Colonna',580,1980,550,70,[4],[1]],
  ['Scaffale aperto',900,1540,320,0,[4],[0]]
]
const workshop=()=>({
  estimate:exampleRates(),domino:defaultDomino(),
  topFit:'between',bottomFit:'between',backMode:'applied',
  groove:{offset:12,depth:8,clearance:.3,play:1,bit:6,relief:1},
  load:{kg:20,E:6000,rho:650,limit:2,mode:'uniform'}
})
export function newProject(k=0,shop={}){
  const [name,w,h,d,base,counts,doors]=templates[k]
  return {v:1,name,w,h,d,t:20,base,back:k===4?0:6,mat:'rovere',grain:true,...workshop(),
    gap:2, fixed:true, widths:[], bays:counts.map((n,i)=>({n,doors:doors[i],levels:[]})),
    count:2,margin:50, method:'domino',stock:{w:2500,h:1250,tsc:1.8,dewalt:2.8,trim:5,saw:'tsc',...shop}}
}
// Conserva il profilo del laboratorio quando si parte da un altro modello.
// Se il formato di esempio coincide con lo spessore B scambia anche i costi.
export function fromTemplate(k,current,thickness=20){
  const q=newProject(k,current.stock),e=current.estimate
  q.t=thickness
  const {step,pitch,fit,reference,...options}=current.domino
  Object.assign(q.domino,{step,pitch,fit,reference})
  for(const k of Object.keys(toolDefaults()))q.domino[k]=options[k]
  for(const key of Object.keys(q.estimate))if(typeof e[key]==='number')q.estimate[key]=e[key]
  if(current.t!==q.t&&e.altT===q.t){
    q.estimate.bodyPrice=e.altPrice
    q.estimate.altPrice=e.bodyPrice
    q.estimate.altT=current.t
  }
  return q
}
// Stesso esempio per l'applicazione e per la coppia di file JSON/OBJ.
export function dominoExample(current){
  const p=current?fromTemplate(0,current,19):newProject()
  Object.assign(p,{name:'Libreria DOMINO',d:360,t:19,backMode:'groove',bottomFit:'cover'})
  p.bays=[[40,5],[null,25],[10,36]].map(loads=>({n:2,doors:0,levels:[],loads}))
  p.domino.fit='play'
  return p
}
export const stockOf=p=>p.stock.saw==='mixed'?
  {...p.stock,kerf:p.stock.tsc,benchMax:p.estimate.benchMax,fence:p.estimate.fence,cross:p.estimate.cross}:
  {...p.stock,kerf:p.stock[p.stock.saw]}
export const rearOf=p=>p.backMode==='groove'?0:p.back
export const depth=p=>round(p.d-rearOf(p)-(p.bays.some(b=>b.doors)?p.t:0))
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
  const src=validate(proposal)
  const copy=(source,shape)=>Object.fromEntries(Object.keys(shape).map(k=>[k,source[k]]))
  const shape=newProject(),p=copy(src,shape)
  p.bays=src.bays.map(b=>({...copy(b,shape.bays[0]),...(b.loads?{loads:[...b.loads]}:{})}))
  for(const field of ['stock','groove','load','estimate','domino'])p[field]=copy(src[field],shape[field])
  return p
}
export function channel(p){
  if(p.backMode!=='groove'||!p.back)return null
  const g=p.groove, width=round(p.back+g.clearance)
  const extra=round(2*g.depth-g.play)
  return {...g,width,backW:round(p.w-2*p.t+extra),backH:round(inside(p)+extra),
    innerD:round(depth(p)-g.offset-width-g.relief)}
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
export function validate(p){
  const range=(v,min,max,label,step=.1,unit='mm')=>check(Number.isFinite(v)&&v>=min&&v<=max&&Math.abs(v/step-Math.round(v/step))<1e-6,label+' da '+fmt(min)+' a '+fmt(max)+(step===1?'':' '+unit+', passo '+fmt(step))+'.')
  check(p?.v===1&&typeof p.name==='string'&&p.name.trim()&&p.name.length<=72&&typeof p.mat==='string'&&Object.hasOwn(mats,p.mat)&&
    ['domino','none'].includes(p.method)&&typeof p.grain==='boolean'&&typeof p.fixed==='boolean'&&p.stock&&['tsc','dewalt','mixed'].includes(p.stock.saw),'Formato di progetto non riconosciuto.')
  range(p.w,200,6000,'Larghezza')
  range(p.h,200,4000,'Altezza')
  range(p.d,100,1800,'Profondità')
  range(p.t,8,50,'Spessore')
  range(p.back,0,40,'Schiena')
  range(p.base,0,400,'Zoccolo')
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
    if(b.loads!==undefined){
      check(Array.isArray(b.loads)&&b.loads.length<=b.n,'Controlla i carichi dei singoli ripiani.')
      for(const kg of b.loads)if(kg!==null)range(kg,0,1000,'Carico del ripiano',.1,'kg')
    }
    check(Array.isArray(b.levels)&&b.levels.length<=b.n,'Controlla le altezze dei ripiani.')
  }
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
  check(!p.base||round(depth(p)-60-2*p.t)>=40,'Il mobile è troppo poco profondo per lo zoccolo arretrato.')
  check(!p.base||p.base>=25,'Altezza zoccolo minima di progetto 25 mm. Inserisci 0 per toglierlo.')
  p.bays.forEach((b,i)=>{
    let prev=-p.t
    for(const y of [...levelsOf(p,b),inside(p)]){
      range(y,0,4000,'Quota del ripiano')
      check(round(y-prev-p.t)>=40,'Vano '+(i+1)+' troppo basso. Lascia almeno 40 mm di luce, riduci i ripiani o ripristina le quote uniformi.')
      prev=y
    }
  })
  return p
}

export function design(p){
  validate(p)
  const {w,h,t,base,back,gap,bays}=p, D=depth(p),H=inside(p),n=bays.length,parts=[],connections=[],openings=[]
  const groove=channel(p),innerD=groove?.innerD??D,rear=rearOf(p)
  const over=p.topFit==='cover',under=p.bottomFit==='cover'
  // a e b sono le misure di taglio. La prima segue la fibra.
  function add(id,name,role,x,y,z,sx,sy,sz,kind){
    const [a,b,th]=kind==='V'?[sy,sz,sx]:kind==='H'?[sx,sz,sy]:kind==='F'?[sy,sx,sz]:[sx,sy,sz]
    const part={id,name,role,kind,a:round(a),b:round(b),t:round(th),material:mats[p.mat][0],grain:p.grain,
      xyz:[x,y,z].map(round),size:[sx,sy,sz].map(round)}
    parts.push(part)
    return part
  }
  const vertical=(...args)=>add(...args,'V'),horizontal=(...args)=>add(...args,'H')
  // Una coppia è sempre descritta dal pezzo di costa al pezzo di faccia.
  const link=(edge,end,face,side,at)=>connections.push({edge:edge.id,end,face:face.id,side,at:round(at),lo:round(at-t/2),hi:round(at+t/2),length:Math.min(edge.size[2],face.size[2])})
  const sy=base+(under?t:0),sh=h-sy-(over?t:0)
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
    openings.push({x,width,ys})
    const play=p.fixed?0:1
    ys.forEach((level,j)=>{
      const y=round(base+t+level)
      let shelf=horizontal('R'+(i+1)+'.'+(j+1),'Ripiano '+(i+1)+'.'+(j+1),'shelf',x+play,y,-innerD,width-play*2,t,innerD)
      if(p.fixed){
        link(shelf,'sx',L,'dx',y+t/2-L.xyz[1])
        link(shelf,'dx',R,'sx',y+t/2-R.xyz[1])
      }
    })
    if(bay.doors){
      const start=i===0?gap:x-t/2+gap/2
      const stop=i===n-1?w-gap:R.xyz[0]+t/2-gap/2
      const doorW=round((stop-start-(bay.doors-1)*gap)/bay.doors)
      for(let j=0;j<bay.doors;j++){
        add('A'+(i+1)+'.'+(j+1),'Anta '+(i+1)+'.'+(j+1),'door',start+j*(doorW+gap),base+gap,0,doorW,h-base-2*gap,t,'F')
      }
    }
  })
  if(groove){
    const {backW,backH,offset,clearance}=groove
    add('S1','Schiena in scanalatura','back',(w-backW)/2,base+(h-base-backH)/2,-D+offset+clearance/2,backW,backH,back,backW>backH?'P':'F')
  }else if(back)add('S1','Schiena applicata','back',0,base,-D-back,w,h-base,back,w>round(h-base)?'P':'F')
  if(base){
    for(const [id,name,z] of [['Z1','Zoccolo frontale',-40-t],['Z2','Zoccolo posteriore',-D+20]])
      add(id,name,'base',20,0,z,w-40,base,t,'P')
    for(const [id,name,x] of [['Z3','Zoccolo sinistro',20],['Z4','Zoccolo destro',w-20-t]])
      // La vena dei due traversi è longitudinale in profondità.
      {const a=vertical(id,name,'base',x,0,-D+20+t,t,base,D-60-2*t)
       a.kind='T';[a.a,a.b]=[a.b,a.a]}
  }
  return {parts,openings,...planDomino(p,parts,connections,groove,D),D,H,innerD,groove,rear}
}
