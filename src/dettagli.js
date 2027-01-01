import {fmt,round} from './misure.js'
import {readWheel} from './ruote.js'
import {localRecess} from './prese.js'
import {readAnchor} from './posizione-prese.js'
import {bevelGrip,colors,plateThickness,plateOverlap} from './profilo-presa.js'
import {openerParams} from './aperture.js'
import {makeLip} from './gola.js'

export const groups=['Maniglie','Giunti a vista','Accessori']
export {colors}

const finish=['Fondello · con colore attiva il ritorno a 45°','none',Object.fromEntries(Object.entries(colors).map(([k,[v]])=>[k,v]))]
const length=['Larghezza',130,16,1500],height=['Altezza',36,8,500],diam=['Diametro',72,12,240]
const y=['Centro dal basso · 0 al centro',0,0,4000],x=['Centro da sinistra · 0 al centro',0,0,6000]
const shift=['Scostamento X',0,-600,600],side=['Costa','top',{top:'Superiore',bottom:'Inferiore',left:'Sinistra',right:'Destra'}]
const start=['Distanza dall’inizio · 0 al centro',0,0,6000]
const angle=['Angolo','tl',{tl:'Alto a sinistra',tr:'Alto a destra',bl:'Basso a sinistra',br:'Basso a destra',both:'Entrambi in alto, speculari',low:'Entrambi in basso, speculari'}]
const orient=['Direzione','h',{h:'Orizzontale',v:'Verticale'}]
const depth=['Profondità',10,1,46],bore=['Ø fissaggio',4,1,15]
const def=(label,value,min,max)=>[label,value,min,max]
const integrated=['Finitura integrata sul fondo','none',{...finish[2],none:'Naturale'}]
const pair={shift,y,finish},front={x,y,orient,finish},edge={side,start,finish}
const entries={}
function register(group,items){
  for(const [id,[name,target,params]] of Object.entries(items))entries[id]={id,group,name,target,params}
}
register(0,{
 circle:['Cerchio condiviso','pair',{diam,...pair}],
 slot:['Asola condivisa','pair',{length,height,...pair}],
 box:['Rettangolo condiviso','pair',{length,height,...pair}],
 diamond:['Rombo condiviso','pair',{length,height,...pair}],
 bone:['Due occhi condivisi','pair',{length,height,...pair}],
 corner:['Taglio diagonale','corner',{angle,base:def('Lato orizzontale',58,10,600),rise:def('Lato verticale',58,10,600),finish}],
 moon:['Mezzaluna sul bordo','face',{diam,...edge}],
 vee:['Tacca a V','face',{length,height,...edge}],
 notch:['Tacca rettangolare','face',{length,height,...edge}],
 lip:['Gola continua','face',{side,width:def('Estensione in costa',10,8,11)}],
 hole:['Foro circolare','face',{diam,x,y,finish}],
 pocket:['Asola a 45°','face',{length,height,depth,...front,finish:integrated}],
 tray:['Rettangolo a 45°','face',{length,height,depth,...front,finish:integrated}],
 ring:['Semianello','face',{diam,band:def('Larghezza arco',18,4,80),...front}],
 disc:['Disco con inserto','face',{diam,...front}],
 oneSlot:['Asola singola','face',{length,height,...front}],
 half:['Semicerchio','face',{diam,...front}],
 hook:['Presa laterale','face',{length,height,...edge}],
 knob:['Pomolo','face',{diam:def('Diametro',32,12,90),x,y,bore}],
 rod:['Tondino su distanziali','face',{length,height:def('Ø tondino',20,8,60),x,y,orient,bore}],
 bridge:['Ponte','face',{length,height:def('Sezione',16,8,50),x,y,orient,bore}],
 profile:['Profilo applicato','face',{length,side,start,bore}]
})
const insertion={depth:def('Profondità cava',7,1,40)}
const tongue={width:def('Larghezza tenone',72,12,800),projection:def('Sporgenza',0,0,100)}
const teeth={teeth:def('Suddivisioni',7,3,41)}
register(1,{
 groove:['Ripiano in cava','shelf',insertion],upright:['Divisorio in cava','divider',insertion],
 tail:['Coda di rondine scorrevole','inside',insertion],
 tenon:['Tenone passante','inside',tongue],wedge:['Tenone con cuneo','inside',{...tongue,projection:def('Sporgenza',26,16,80)}],
 butt:['Testa a vista','outer',{}],rebate:['Battuta','outer',insertion],
 miter:['Taglio a 45°','outer',{}],spline:['Chiave diagonale','outer',{band:def('Spessore chiave',4,2,10)}],
 finger:['Denti diritti','outer',teeth],dovetail:['Code di rondine','outer',teeth],
 lap:['Mezzo legno','inside',{}],
 peg:['Spine a vista','contact',{diam:def('Ø spina',8,3,20),spacing:def('Interasse',96,25,1200)}],
 rail:['Traverso tondo passante','bay',{diam:def('Ø traverso',30,8,75),y,offset:def('Centro dal fronte',65,15,1600)}]
})
const travel=def('Corsa',200,20,1600),thick=def('Spessore',16,6,36),step=def('Passo verticale',50,16,400),level=def('Posizione dal basso',2,1,5)
const cable={diam:def('Ø apertura',80,24,240),x,offset:def('Centro dal retro',90,12,1700)}
const shelf={thick,travel,clearance:def('Gioco laterale per guida',12,1,40)}
register(2,{
 casters:['Mobile su ruote','base',{diam:def('Ø ruota',60,25,200),total:def('Altezza gruppo',85,40,300),inset:def('Asse dai bordi',60,32,450),brakes:['Freni','front',{front:'Anteriori',all:'Quattro',none:'Nessuno'}],keep:['Mantieni','height',{height:'Altezza finita',body:'Altezza cassa'}],bore}],
 hidden:['Piano nascosto','bay',shelf],onDrawer:['Piano solidale al cassetto','drawer',{thick:def('Spessore',12,5,32)}],
 independent:['Piano indipendente sopra i cassetti','drawer',shelf],
 pantry:['Dispensa estraibile','bay',{...shelf,count:def('Ripiani',3,2,8)}],
 cable:['Passacavi con tappo a filo','horizontal',{...cable,width:def('Luce per cavo',18,6,64)}],
 exit:['Passacavi aperto sul retro','horizontal',cable],
 vent:['Asole di ventilazione','panel',{length:def('Lunghezza',100,12,900),height:def('Larghezza asola',10,3,60),count:def('File',6,1,24),cols:def('Colonne',1,1,6),pitch:def('Passo verticale',22,4,180),spacing:def('Passo orizzontale',125,12,1000),x,y}],
 pegs:['Pioli riposizionabili','panel',{diam:def('Diametro',16,6,60),step,spacing:def('Passo orizzontale',64,16,300),count:def('File',4,1,12),cols:def('Colonne',5,1,12),x,y}],
 dividers:['Divisori per cassetto','drawer',{thick:def('Spessore',8,4,25),count:def('Vani',4,2,15)}],
 hanger:['Asta regolabile','bay',{diam:def('Ø asta',24,10,55),step,level}],
 ceilingRail:['Asta sotto un piano','horizontal',{length,diam:def('Ø asta',25,10,55),x,
   offset:def('Centro dal fronte',200,20,1600),drop:def('Asse sotto il piano',90,35,300)}],
 sideShelves:['Ripiani laterali','bay',{length:def('Larghezza',220,100,1500),thick,depth:def('Profondità',220,80,900),
   edge:['Appoggio','right',{left:'Fianco sinistro',right:'Fianco destro',partitionLeft:'Separatore · lato sinistro',partitionRight:'Separatore · lato destro'}],start:def('Primo ripiano dal basso',120,85,3600),
   step:def('Passo verticale',298,40,1200),count:def('Ripiani',1,1,8),setback:def('Rientro dal fronte',60,25,1000)}],
 desk:['Scrittoio regolabile','bay',{thick,step,level}],
 opener:['Apertura a pressione','door',openerParams]
})
export const catalogueDetails=entries
export const originalHandles={bar:'bridge',knob:'knob',edge:'profile',slot:'oneSlot',pocket:'pocket',tray:'tray',round:'hole'}
export const editableParams=s=>Object.entries(entries[s.id].params).filter(([k])=>
  !s.original||k==='finish'&&['pocket','tray'].includes(s.original)||!['bore','finish'].includes(k)&&!(s.original==='bar'&&k==='height'))
export const initialDetail=(id,target)=>({id,target,...Object.fromEntries(Object.entries(entries[id].params).map(([k,a])=>[k,a[1]]))})
export function ensure(value,msg){if(!value)throw Error(msg)}
export function readDetails(list){
  ensure(Array.isArray(list)&&list.length<=64,'Sono ammessi al massimo 64 dettagli.')
  return list.map(s=>{
    ensure(s&&typeof s.id==='string'&&Object.hasOwn(entries,s.id)&&typeof s.target==='string'&&/^[A-Z0-9.]+(?:\|[A-Z0-9.]+)?$/.test(s.target)&&s.target.length<40,'Dettaglio o pezzo non riconosciuto.')
    const result={id:s.id,target:s.target}
    if(s.original!==undefined){
      ensure(typeof s.original==='string'&&Object.hasOwn(originalHandles,s.original)&&originalHandles[s.original]===s.id,'Profilo originale non valido.')
      result.original=s.original
    }
    // Una serie di mensole può conservare posti vuoti. Le quote sono
    // riferite alla prima mensola rimasta, a passi dal basso.
    if(s.id==='sideShelves'&&s.slots!==undefined){
      ensure(Array.isArray(s.slots)&&s.slots.length===s.count&&s.slots[0]===0&&
        s.slots.every((n,i)=>Number.isInteger(n)&&n<=7&&(!i||n>s.slots[i-1])),'Controlla le posizioni dei ripiani laterali.')
      if(s.slots.some((n,i)=>n!==i))result.slots=s.slots.slice()
    }
    if(s.id==='opener'&&s.price!==undefined){
      ensure(Number.isFinite(s.price)&&s.price>=0&&s.price<=1e6,'Prezzo del meccanismo non valido.')
      result.price=s.price
    }
    if(s.id==='casters'&&s.model!==undefined)Object.assign(result,readWheel(s))
    if(entries[s.id].group===0&&s.anchor!==undefined)result.anchor=readAnchor(s.anchor)
    for(const [key,[label,,min,max]] of Object.entries(entries[s.id].params)){
      const n=s[key]
      ensure(max===undefined?typeof n==='string'&&Object.hasOwn(min,n):Number.isFinite(n)&&n>=min&&n<=max&&
        (!['level','count','cols','teeth'].includes(key)||Number.isInteger(n)),label+' · '+(max===undefined?'scelta non valida.':'valori da '+min+' a '+max+'.'))
      result[key]=n
    }
    return result
  })
}
export function targets(m,s){
  const type=entries[s.id].target
  const list=m.parts.filter(o=>!o.detailPart&&!o.bevel&&o.role!=='rearDivider'&&o.role!=='rearShelf')
  const faces=list.filter(o=>['door','drawerFace'].includes(o.role)&&!o.drive)
  if(type==='pair'||type==='corner'&&['both','low'].includes(s.angle)){
    return faces.flatMap(a=>faces.filter(b=>a.role==='door'&&b.role==='door'&&!a.slide&&!b.slide&&b.xyz[0]>a.xyz[0]&&
      Math.abs(b.xyz[0]-a.xyz[0]-a.size[0])<=12&&b.xyz[0]>=a.xyz[0]+a.size[0]&&b.xyz[2]===a.xyz[2]&&b.xyz[1]===a.xyz[1]&&a.size[1]===b.size[1])
      .map(b=>[a.id+'|'+b.id,a.id+' + '+b.id]))
  }
  if(type==='bay')return (m.detailBays||[]).map(b=>[b.key,b.label])
  if(entries[s.id].group===1)return (m.detailLinks||[]).filter(l=>type==='contact'||type===l.role||type==='inside'&&l.role!=='outer')
    .map(l=>[l.edge+'|'+l.face,l.edge+' ↔ '+l.face])
  const match={base:o=>!m.detailFamily&&o.id==='B1',horizontal:o=>o.kind==='H'&&!o.drawer,drawer:o=>o.role==='drawerFace',panel:o=>!o.drawer||o.role==='drawerFace',door:o=>o.role==='door'&&!o.drive&&!o.slide,face:o=>faces.includes(o),corner:o=>faces.includes(o)}
  return list.filter(match[type]).map(o=>[o.id,o.id+' · '+o.name])
}

export const range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
export const rect=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]
export function arc(x,y,r,a=0,b=2*Math.PI,n=32){
  // Limite di discretizzazione della corda per i profili di officina.
  if(r>0)n=Math.max(n,4*Math.ceil((b-a)/(8*Math.acos(1-Math.min(.05/r,1)))))
  return range(n+(b-a<Math.PI*2?1:0),i=>[x+r*Math.cos(a+(b-a)*i/n),y+r*Math.sin(a+(b-a)*i/n)])
}
function capsule(w,h,r=Math.min(w,h)/2){
  return [[1,1],[-1,1],[-1,-1],[1,-1]].flatMap(([sx,sy],j)=>arc(sx*(w/2-r),sy*(h/2-r),r,j*Math.PI/2,(j+1)*Math.PI/2,10))
}
export const prism=(axis,lo,hi,loop,kind='remove',color='#92623d')=>({axis,lo,hi,loop,kind,color})
export const box=(x,y,z,w,h,d,kind,color)=>prism(2,z,z+d,rect(x,y,w,h),kind,color)
export function operation(o,s,note,solids=[],tool='router'){
  const group=entries[s.id].group
  const title=entries[s.id].name
  for(const a of solids){
    a.loop=a.loop.filter(([x,y],j,pts)=>{
      const [X,Y]=pts[(j+1)%pts.length]
      return Math.hypot(X-x,Y-y)>.000001
    })
    ensure(a.hi>a.lo&&a.loop.length>=3&&a.loop.flat().every(Number.isFinite),o.id+' · Sagoma fuori dal pannello.')
  }
  ;(o.operations??=[]).push({title,note,solids,tool,group,target:s.target,variant:s.id})
}
function clip(loop,k,limit,dir){
  return loop.flatMap((p,i)=>{
    const q=loop[(i+1)%loop.length],a=dir*(p[k]-limit),b=dir*(q[k]-limit)
    const out=a>=0?[p]:[]
    if(a*b<0)out.push(p.map((v,j)=>v+(q[j]-v)*a/(a-b)))
    return out
  })
}
const trimmed=(loop,[w,h])=>clip(clip(clip(clip(loop,0,0,1),0,w,-1),1,0,1),1,h,-1)
function outline(s){
  const {id,length:w,height:h,diam}=s,r=(diam||h)/2
  if(['circle','hole','disc'].includes(id))return arc(0,0,r)
  if(id==='diamond')return [[0,-h/2],[w/2,0],[0,h/2],[-w/2,0]]
  if(['half','moon','ring'].includes(id))return [...arc(0,0,r,Math.PI,2*Math.PI),...(id==='ring'?arc(0,0,r-s.band,Math.PI,2*Math.PI).reverse():[])]
  if(id==='bone'){
    ensure(w>=h*2,'Per i due occhi raddoppia almeno l’altezza.')
    const a=Math.asin(.48)
    return [...arc(w/2-r,0,r,-Math.PI+a,Math.PI-a),...arc(-w/2+r,0,r,a,2*Math.PI-a)]
  }
  if(id==='vee')return [[-w/2,0],[0,-h],[w/2,0]]
  if(id==='notch')return rect(-w/2,-h,w,h)
  if(id==='hook')return [[-h/2,0],...arc(0,-w+h/2,h/2,Math.PI,2*Math.PI),[h/2,0]]
  return capsule(w,h,['box','tray'].includes(id)?Math.min(5,w/2,h/2):undefined)
}
export function edgePoint(o,side,start){
  const [w,h]=o.size
  return ([u,v])=>side==='left'?[-v,(start||h/2)+u]:side==='right'?[w+v,(start||h/2)+u]:[(start||w/2)+u,side==='top'?h+v:-v]
}
export const shifted=(loop,x,y)=>loop.map(([u,v])=>[x+u,y+v])
export function bounds(loop){
  const xs=loop.map(a=>a[0]),ys=loop.map(a=>a[1])
  return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]
}
export function applied(s,o){
  const [w,h,t]=o.size,L=s.length||s.diam,D=s.height||s.diam||12,profile=s.id==='profile'
  ensure(s.id==='knob'||L>=2*D,'Allunga la maniglia rispetto alla sezione.')
  const vertical=profile?['left','right'].includes(s.side):s.orient==='v',axis=vertical?1:0
  const [x,y]=profile?edgePoint(o,s.side,s.start)([0,-D/2]):[s.x||w/2,s.y||h/2]
  const at=(u,v)=>[x+(vertical?v:u),y+(vertical?u:v)]
  const handle=(l,d,z,b)=>{const [X,Y]=at(-l/2,-d/2);return box(X,Y,z,vertical?d:l,vertical?l:d,b,'item','#41535b')}
  const p=at(-L/2,-D/2),q=at(L/2,D/2)
  ensure(p[0]>=0&&p[1]>=0&&q[0]<=w&&q[1]<=h&&s.bore<D,o.id+' · Maniglia o foro fuori dal frontale da '+fmt(w)+' × '+fmt(h)+' mm.')
  const centres=s.id==='knob'?[[x,y]]:[at(-L/2+D,0),at(L/2-D,0)]
  const cuts=centres.map(([a,b])=>prism(2,0,t,arc(a,b,s.bore/2)))
  if(profile)cuts.push(handle(L,D,t,16))
  else{
    for(const [a,b] of centres)cuts.push(prism(2,t,t+26,arc(a,b,D*.37),'item'))
    if(s.id==='knob')cuts.push(prism(2,t+26,t+36,arc(x,y,D/2),'item'))
    else if(s.id==='rod')cuts.push(prism(axis,(vertical?y:x)-L/2,(vertical?y:x)+L/2,arc(...vertical?[x,t+26+D/2]:[t+26+D/2,y],D/2),'item'))
    else cuts.push(handle(L,D,t+26,D))
  }
  operation(o,s,'Fissaggi indicativi Ø '+fmt(s.bore)+' · centri X/Y '+centres.map(p=>p.map(fmt).join('/')).join(' e ')+' · verifica dima e sporgenza.',cuts,'bench')
}
export function handleDetail(s,m){
  const [a,b]=s.target.split('|').map(id=>m.parts.find(o=>o.id===id))
  const pair=entries[s.id].target==='pair',corner=s.id==='corner'
  const gap=b?round(b.xyz[0]-a.xyz[0]-a.size[0]):0
  const W=s.diam||s.length
  if(pair)ensure(W/2>Math.abs(s.shift)+gap/2,'La sagoma non attraversa entrambe le ante. Riduci lo scostamento o aumenta la luce.')
  if(s.id==='ring')ensure(s.diam>2*s.band,'Il semianello richiede un diametro maggiore del doppio della fascia.')
  if(s.id==='hook')ensure(s.length>=s.height,'La presa laterale è più corta della sua apertura.')
  for(const o of [a,b].filter(Boolean)){
    const [w,h,t]=o.size
    ensure(!o.operations?.some(op=>op.group===0),'Esiste già una presa sul pezzo '+o.id+'.')
    delete o.handle
    if(s.id==='lip'){
      const side=s.side,orient=side==='bottom'?'bottom':side==='top'?'horizontal':'auto'
      ensure(orient!=='auto'||o.role==='door'&&side===(o.hand==='dx'?'left':'right'),'Per la gola verticale seleziona la costa libera dell’anta.')
      o.recess=makeLip({...s,orient},o)
      continue
    }
    if(s.original){
      if(['knob','bar','edge'].includes(s.original)){
        const edge=s.original==='edge',vertical=edge?['left','right'].includes(s.side):s.orient==='v'
        const [x,y]=edge?edgePoint(o,s.side,s.start)([0,-12]):[s.x||w/2,s.y||h/2]
        const d=s.diam||(edge?24:12),l=s.length||d
        ensure(Math.min(x,w-x)>=(vertical?d:l)/2-.001&&Math.min(y,h-y)>=(vertical?l:d)/2-.001,'La maniglia supera il bordo utile di '+o.id+'.')
        o.handle=s.original
        o.handlePose={x,y,d,l,vertical,side:s.side}
        operation(o,s,'Maniglia applicata di base · centro X/Y '+fmt(x)+' / '+fmt(y)+' · ingombro indicativo. Fissaggi da dima.',[],'bench')
      }else localRecess(m,o,s)
      continue
    }
    if(['knob','profile','bridge','rod'].includes(s.id)){applied(s,o);continue}
    const x=pair?(o===a?w+gap/2: -gap/2)+s.shift:s.x||w/2,y=s.y||h/2
    let loop,note
    if(corner){
      const high=['tl','tr','both'].includes(s.angle),right=b?o===a:s.angle.endsWith('r')
      loop=[[0,0],[s.base,0],[0,s.rise]].map(([u,v])=>[right?w-u:u,high?h-v:v])
      note='Vertice '+(high?'alto':'basso')+(right?' destro':' sinistro')+' · X '+fmt(s.base)+' · Y '+fmt(s.rise)+' · diagonale '+fmt(Math.hypot(s.base,s.rise))+' · '+fmt(Math.atan2(s.rise,s.base)*180/Math.PI)+'° rispetto alla base. Taglio a squadra nello spessore.'
    }else{
      const path=outline(s)
      loop=s.side?path.map(edgePoint(o,s.side,s.start)):shifted(s.orient==='v'?path.map(([u,v])=>[-v,u]):path,x,y)
      note=s.side?'Costa '+({left:'sinistra',right:'destra',top:'superiore',bottom:'inferiore'})[s.side]:'Centro X/Y '+[x,y].map(fmt).join('/')
      if(s.diam)note+=' · Ø '+fmt(s.diam)+(s.band?' · fascia '+fmt(s.band):'')
      if(pair){
        ensure(loop.every(p=>p[1]>=6&&p[1]<=h-6&&(o===a?p[0]>=6:p[0]<=w-6)),'Presa troppo vicina ai bordi esterni.')
        loop=trimmed(loop,o.size)
        note+=' · coppia '+a.id+' + '+b.id+' · fuga '+fmt(gap)+' · incavo '+fmt(W/2-gap/2+(o===a?-1:1)*s.shift)
      }
    }
    const margin=pair||corner||s.side?0:6
    ensure(loop.every(([u,v])=>u>=margin-.001&&v>=margin-.001&&u<=w-margin+.001&&v<=h-margin+.001),'La presa supera il bordo utile di '+o.id+'.')
    const integral=s.depth!=null,colored=s.finish!=='none',seat=colored&&!integral?plateThickness:0
    const depth=s.depth??(t-seat)
    ensure(!integral||t-depth>=4,o.id+' · Lascia 4 mm dietro la presa a 45° oppure scegli un’asola passante.')
    const bevel=integral||colored?bevelGrip(o,loop,depth):null
    const base=bevel?.rear||loop
    const parts=[prism(2,t-depth+(bevel?.under||0),t,loop)]
    if(bevel){
      const shape=prism(2,t-depth,t-depth+bevel.under,base)
      shape.taper=bevel.taper
      parts.push(shape)
      note+=' · ritorno a 45° di '+fmt(bevel.under)+' mm su '+(bevel.taper.axis?'Y':'X')
    }
    if(s.id==='disc')parts.push(prism(2,seat,t,shifted(arc(0,0,s.diam/2,0,Math.PI).map(([u,v])=>s.orient==='v'?[-v,u]:[u,v]),x,y),'item'))
    let rear=0,counter=''
    if(o.drawer&&!integral&&!colored){
      const inner=m.parts.find(p=>p.drawer===o.drawer&&p.role==='drawerInner')
      ensure(inner,'Controfrontale assente.')
      const offset=inner.xyz.map((v,i)=>v-o.xyz[i])
      const inside=trimmed(shifted(base,-offset[0],-offset[1]),inner.size)
      if(inside.length>=3){
        operation(inner,s,'Allinea il passaggio a '+o.id+(bevel?' sul contorno allargato.':'.'),[prism(2,0,inner.t,inside)])
        rear=offset[2];counter=inner.id
      }
    }
    if(colored){
      const [color,tint]=colors[s.finish]
      if(integral){
        const z=t-depth
        parts.push({...prism(2,z,z+.05,base,'item',tint),illustration:true})
        note+=' · finitura integrata '+color
      }else{
        // La fresata è eseguita da dietro. Il fondello resta nel volume
        // del frontale e appoggia sulla battuta, anche davanti a un ripiano.
        const [a,b,A,B]=bounds(base),u=Math.max(0,a-plateOverlap),v=Math.max(0,b-plateOverlap)
        const W=Math.min(w,A+plateOverlap)-u,H=Math.min(h,B+plateOverlap)-v
        const rabbet=rect(u,v,W,H)
        parts.push(prism(2,0,seat,rabbet),prism(2,0,seat,rabbet,'item',tint))
        note+=' · fondello '+color+' '+[W,H,seat].map(fmt).join(' × ')+' mm a filo sul retro di '+o.id+
          ' · battuta posteriore fino a '+plateOverlap+' mm · verifica gioco e fissaggio su campione'
      }
    }
    const [X,Y,U,V]=bounds(loop)
    if(!bevel&&m.parts.some(v=>v!==o&&v.id!==counter&&v.xyz[2]+v.size[2]<=o.xyz[2]&&v.xyz[2]+v.size[2]>o.xyz[2]-35&&
        v.xyz[0]<o.xyz[0]+U&&v.xyz[0]+v.size[0]>o.xyz[0]+X&&v.xyz[1]<o.xyz[1]+V&&v.xyz[1]+v.size[1]>o.xyz[1]+Y)){
      note+=' · verifica accesso dietro la presa entro 35 mm'
      ;(m.fitNotes??=[]).push(o.id+' · '+note)
    }
    const type=integral?'fondo a '+fmt(depth)+' mm':colored?'apertura con fondello':'passante'
    operation(o,s,note+' · luce '+fmt(U-X)+' × '+fmt(V-Y)+' · '+type,parts,corner&&!bevel?'tsc':'router')
    o.operations.at(-1).grip={depth,rear,counter,integral,seat,through:!bevel,under:bevel?.under||0,finish:s.finish}
  }
}
export {capsule}
