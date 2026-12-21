import {shelfT,bayFrame} from './struttura.js'
import {coverFields,checkCovers} from './frontali-cassetti.js'
import {copyZones,checkZones,frontZones,frontBounds,doorHand,spaceName} from './spazi.js'
import {meetsMitre,overlap,meetsChannel} from './interferenze.js'
import {insertRows} from './inserti.js'
import {checkSpec,specDefaults,checkCompatibility,checkNote} from './compatibilita.js'
import {fmt,round} from './misure.js'
import {openingDepth} from './schiene-smart.js'
import {innerT,rearT,floorD,insideFloor,rise,boxOptions,checkBox} from './cassa-cassetto.js'
import {frontThickness,frontDefaults,frontPlan,checkFronts} from './posa.js'
export {frontThickness,hasFront} from './posa.js'

// Profili dimensionali di esempio in mm, privi di vincoli di marca.
// I fori di una guida sono coppie [distanza dal fronte, scarto sull'asse Y].
// Con una lista vuota la quantità genera centri automatici solidali alla guida.
export const hingeDefaults=()=>({
  hand:'sx',count:2,low:90,high:90,centers:[],angle:95,
  cup:35,cupDepth:12,rim:4,fixHoles:[],plateHoles:[],fixPitch:45,fixOffset:9.5,fixD:2.5,fixDepth:8,
  plateSetback:37,platePitch:32,plateShift:0,plateD:2.5,plateDepth:8,envelope:50
})
export function ensureHinge(b){
  b.hinge??={...hingeDefaults(),hand:doorHand(b)}
  delete b.hand
  return b.hinge
}
export const drawerDefaults=()=>({
  count:3,heights:[],depth:0,height:0,sideT:15,floorT:6,under:12,over:20,rear:10,
  gap:12.7,length:0,setback:0,railH:45,axis:40,travel:0,
  caseN:2,caseHoles:[],caseD:3,caseDepth:8,boxN:2,boxHoles:[],boxD:3,boxDepth:8
})
// Il profilo opzionale sostituisce solo i parametri specifici delle guide
// laterali. I riferimenti di ganci, passaggi e clip sono i pezzi CR e CB.
export const concealedDefaults=()=>({
  gap:6,rise:14,railH:20,railW:30,railOffset:2,axis:10,
  notchOffset:0,notchW:36,notchH:14,hookX:9,hookY:21,hookD:6,hookDepth:10,
  clipN:2,clipHoles:[],clipD:2.5,clipDepth:4
})
export const frontPart=o=>o.role==='door'||o.role==='drawerFace'
const known=(source,shape)=>Object.fromEntries(Object.keys(shape).map(k=>[k,structuredClone(source[k]??shape[k])]))
const specCopy=(o,type)=>({
  ...(o.spec?{spec:known(o.spec,specDefaults(type))}:{}),...(o.extraKg!==undefined?{extraKg:o.extraKg}:{})
})
export const copyHardware=b=>({
  ...copyZones(b),
  ...(b.fronts?{fronts:known(b.fronts,frontDefaults())}:{}),
  ...(b.hinge?{hinge:{...known(b.hinge,hingeDefaults()),...specCopy(b.hinge,'hinge')}}:{}),
  ...(b.drawers?{drawers:{...known(b.drawers,drawerDefaults()),...boxOptions(b.drawers),...coverFields(b.drawers),...specCopy(b.drawers,'guide'),
    ...(b.drawers.concealed?{concealed:known(b.drawers.concealed,concealedDefaults())}:{})}}:{})
})
function check(ok,text){if(!ok)throw Error(text)}
function checkPattern(list,range,negative=false,clip=false){
  check(Array.isArray(list)&&list.length<=16,'Sono ammessi al massimo 16 centri per schema di foratura.')
  for(const pair of list){
    check(Array.isArray(pair)&&pair.length===2,'Indica posizione e scarto verticale di ciascun foro.')
    range(pair[0],negative?-500:0,1800,'Posizione orizzontale del foro',.01)
    range(pair[1],clip?0:-500,clip?1800:500,clip?'Distanza della clip dal fronte del fondo':'Scarto dall’asse',.01)
  }
}
export function checkHardware(b,range){
  checkFronts(b,range)
  checkZones(b,range)
  const h=b.hinge,r=b.drawers
  if(h!==undefined){
    check(h&&typeof h==='object'&&!Array.isArray(h)&&['sx','dx'].includes(h.hand),'Controlla il profilo delle cerniere.')
    checkSpec(h,'hinge',range)
    range(h.count,1,10,'Cerniere per anta',1)
    range(h.angle,1,175,'Apertura in gradi',1)
    for(const [key,lo,hi,label] of [
      ['low',0,4000,'Centro dal basso'],['high',0,4000,'Centro dall’alto'],
      ['cup',5,80,'Diametro tazza'],['rim',0,200,'Margine tazza'],
      ['cupDepth',.1,60,'Profondità tazza'],['fixPitch',0,300,'Interasse viti tazza'],
      ['fixOffset',-150,150,'Scarto viti tazza'],['fixD',0,30,'Diametro viti tazza'],
      ['fixDepth',.1,60,'Profondità viti tazza'],['plateSetback',0,1000,'Basetta dal fronte'],
      ['platePitch',0,500,'Interasse basetta'],['plateShift',-200,200,'Scarto verticale basetta'],
      ['plateD',0,30,'Diametro basetta'],['plateDepth',.1,60,'Profondità basetta'],
      ['envelope',1,300,'Ingombro verticale cerniera']])range(h[key],lo,hi,label,.01)
    check(Array.isArray(h.centers)&&(!h.centers.length||h.centers.length===h.count),'Scrivi un centro dal basso per ogni cerniera o lascia vuoto per la ripartizione automatica.')
    for(const key of ['fixHoles','plateHoles'])checkPattern(h[key],range,true)
    for(const y of h.centers)range(y,0,4000,'Centro cerniera',.01)
  }
  if(r!==undefined){
    check(r&&typeof r==='object'&&!Array.isArray(r),'Controlla il profilo dei cassetti.')
    check(b.n||!b.doors,'Con cassetti e ante nello stesso vano serve almeno un ripiano di separazione.')
    checkCovers(r)
    checkSpec(r,'guide',range)
    checkBox(r,range)
    range(r.count,1,8,'Cassetti per spazio',1)
    for(const [key,lo,hi,label] of [
      ['depth',0,1800,'Profondità cassetto'],['height',0,4000,'Altezza sponde'],
      ['sideT',4,50,'Spessore sponde'],['floorT',2,50,'Spessore fondo cassetto'],
      ['under',0,500,'Gioco inferiore'],['over',0,500,'Gioco superiore'],['rear',0,1000,'Gioco posteriore'],
      ['gap',.1,100,'Gioco laterale guida'],['length',0,1800,'Lunghezza guida'],['setback',0,500,'Arretramento guida'],
      ['railH',1,250,'Altezza guida'],['axis',0,4000,'Asse guida dal basso'],['travel',0,2000,'Corsa guida'],
      ['caseD',0,30,'Diametro sul mobile'],['caseDepth',.1,60,'Profondità sul mobile'],
      ['boxD',0,30,'Diametro sulla sponda'],['boxDepth',.1,60,'Profondità sulla sponda']])range(r[key],lo,hi,label,.01)
    check(Array.isArray(r.heights)&&r.heights.length<r.count,'Specifica le altezze dal basso lasciando almeno l’ultimo frontale automatico.')
    for(const v of r.heights)range(v,1,4000,'Altezza del frontale',.1)
    for(const key of ['case','box']){
      checkPattern(r[key+'Holes'],range)
      if(r[key+'N']!==undefined)range(r[key+'N'],0,16,'Fori per binario',1)
    }
    if(r.concealed!==undefined){
      const c=r.concealed
      check(c&&typeof c==='object'&&!Array.isArray(c),'Controlla il profilo della guida a scomparsa.')
      for(const [key,lo,hi,label] of [
        ['gap',.1,100,'Gioco laterale'],['rise',.1,250,'Rialzo del fondo'],
        ['railW',1,250,'Larghezza binario'],['railH',1,250,'Altezza binario'],
        ['railOffset',0,250,'Rientro binario'],['axis',0,250,'Asse sotto il fondo'],
        ['notchOffset',0,500,'Rientro scasso'],['notchW',.1,500,'Larghezza scasso'],['notchH',.1,500,'Altezza scasso'],
        ['hookX',0,500,'Centro gancio dal lato'],['hookY',0,500,'Centro gancio dal basso'],
        ['hookD',0,30,'Diametro gancio'],['hookDepth',.1,60,'Profondità gancio'],
        ['clipD',0,30,'Diametro clip'],['clipDepth',.1,60,'Profondità clip']])range(c[key],lo,hi,label,.01)
      range(c.clipN,0,16,'Prefori per clip',1)
      checkPattern(c.clipHoles,range,false,true)
    }
  }
}

// Il profilo di guide e cerniere è comune al vano. Le luci e le altezze
// dei frontali si calcolano invece su ciascuno spazio assegnato.
export function bayLayout(p,i,width,levels,innerD){
  const b=p.bays[i],f=frontPlan(p,b),stack=[],leaves=[]
  for(const z of frontZones(b)){
    const {low,high,from,end}=frontBounds(p,levels,z,f,i)
    const label='Vano '+(i+1)+(b.zones?' · '+spaceName(z.first,b.n):'')+' · '
    // Dieci codici per piano. Una modifica sotto non rinumera i pezzi sopra.
    const offset=b.zones?10*z.first:0
    if(z.doors){
      check(end>from,label+'Fughe troppo ampie per l’altezza dell’anta.')
      leaves.push({first:z.first,last:z.last,offset,doors:z.doors,hand:doorHand(b,z),y:from,height:round(end-from)})
    }else{
      const r={...b.drawers,count:z.count,heights:z.heights,covers:z.covers}
      const boxes=drawerStack(p,r,width,openingDepth(p,i,z.first,innerD),f,low,high,from,end,msg=>label+msg)
      const code=k=>(i+1)+'.'+(offset+k+1)
      boxes.forEach((box,k)=>stack.push({...box,bay:i,space:z.first,code:code(k),
        ...(box.ownerIndex!=null?{coveredBy:'CF'+code(box.ownerIndex)}:{})}))
    }
  }
  return {stack,leaves}
}

export function drawerStack(p,r,width,innerD,f,y0,stop,low,end,fail){
  const stack=[]
  checkCovers(r)
  // Una serie conserva le stesse casse e guide. Dietro al frontale
  // comune si lascia la fuga di progetto per evitare lo sfregamento.
  const clearance=r.covers?.length?(f.drawer?f.between:p.gap):0
  innerD=round(innerD+f.drawerZ-clearance)
  const boxW=round(width-2*(r.concealed||r).gap),boxD=r.depth||round(innerD-r.rear)
  check(boxW>2*r.sideT,fail('Luce insufficiente per sponde e guide. Riduci giochi o spessori.'))
  check(floorD(r,boxD)>0&&round(boxD+r.rear)<=innerD,fail('Controlla la profondità del cassetto. Sono disponibili '+fmt(innerD)+' mm compreso il gioco posteriore.'))
  const between=f.drawer?f.between:p.gap
  const n=r.count,remaining=round(end-low-(n-1)*between-r.heights.reduce((a,b)=>a+b,0))
  const step=remaining/(n-r.heights.length)
  let from=low
  for(let k=0;k<n;k++){
    const j=k-r.heights.length
    const faceH=k===n-1?round(end-from):r.heights[k]??round((Math.round((j+1)*step*10)-Math.round(j*step*10))/10)
    const y=round(Math.max(from,y0)+r.under)
    const room=round(Math.min(stop,from+faceH)-y-r.over-(insideFloor(r)?0:r.floorT))
    const sideH=r.height||room
    check(sideH>=10&&sideH<=room,fail('Spazio insufficiente per il cassetto '+(k+1)+'. Riduci numero, altezze o giochi, oppure aumenta la luce tra i ripiani.'))
    if(insideFloor(r))check(round(rise(r)+r.floorT)<sideH,fail('Il fondo rialzato raggiunge la sommità delle sponde del cassetto '+(k+1)+'.'))
    stack.push({index:k,from,faceH,y,sideH,boxW,boxD,frontZ:f.drawerZ})
    from=round(from+faceH+between)
  }
  for(const [first,last] of r.covers||[]){
    const owner=stack[first],top=stack[last]
    owner.coverCount=last-first+1
    owner.innerGap=clearance
    owner.faceH=round(top.from+top.faceH-owner.from)
    for(let i=first+1;i<=last;i++){
      const item=stack[i]
      item.ownerIndex=first
      item.faceH=0
      item.frontZ=round(f.drawerZ-clearance)
    }
  }
  return stack
}

export function addDrawers(p,layout,x,start,stop,add){
  for(const drawer of layout.stack){
    const {bay,code,from,faceH,y,sideH,boxW,boxD}=drawer
    const r=p.bays[bay].drawers,{sideT:t,floorT:f,concealed:c}=r
    const left=x+(c||r).gap,base=insideFloor(r)?y:y+f
    const piece=(id,name,role,...a)=>{
      a[2]=round(a[2]+drawer.frontZ)
      const part=add(id+code,name+' '+code,'drawer'+role,...a)
      if(role==='Face'&&drawer.frontZ)part.inset=true
      if(insideFloor(r)&&['Inner','Side'].includes(role))part.raised={rise:rise(r),t:f}
      part.drawer=code
      part.space=drawer.space
      part.bay=bay
      return part.id
    }
    if(!drawer.coveredBy)drawer.face=piece('CF',drawer.coverCount?'Frontale alto':'Frontale','Face',start,from,0,stop-start,faceH,frontThickness(p,'drawer'),'P')
    drawer.floor=insideFloor(r)?piece('CB',rise(r)?'Fondo rialzato':'Fondo interno','Bottom',left+t,y+rise(r),-boxD+rearT(r),boxW-2*t,f,floorD(r,boxD),'H'):
      piece('CB','Fondo cassetto','Bottom',left,y,-boxD,boxW,f,boxD,'H')
    drawer.left=piece('CS','Sponda sinistra','Side',left,base,-boxD,t,sideH,boxD,'T')
    drawer.right=piece('CD','Sponda destra','Side',left+boxW-t,base,-boxD,t,sideH,boxD,'T')
    drawer.inner=piece('CI',drawer.coveredBy?'Fronte cassetto interno':'Controfrontale','Inner',left+t,base,-innerT(r),boxW-2*t,sideH,innerT(r),'P')
    // Il controfrontale è il pezzo da afferrare e l'identificativo del
    // movimento indipendente. Non viene creato un secondo pannello CF.
    if(drawer.coveredBy)drawer.face=drawer.inner
    drawer.back=piece('CR','Retro cassetto','Back',left+t,base,-boxD,boxW-2*t,sideH,rearT(r),'P')
  }
}

// Sistema locale delle tavole. Il fronte e il basso rimangono riferimenti
// fisici comuni fra i versi, anche se sulla carta cambia il lato dello zero.
export const faceLabel={sx:'sinistra',dx:'destra',inside:'interna',rear:'posteriore',under:'inferiore',upper:'superiore',innerFace:'interna del frontale'}
export function drillFace(piece,side){
  const door=side==='inside',rear=side==='rear'||side==='innerFace',horizontal=side==='under'||side==='upper'
  return {w:piece.size[door||rear||horizontal?0:2],h:piece.size[horizontal?2:1],
    reverse:door?piece.hand==='sx':side!=='dx'&&side!=='upper',fromV:horizontal?'fronte del fondo':'basso'}
}
// Contorno del retro nel riferimento fisico del mobile, percorso antiorario.
// Scassi a filo o rientrati. Anche il disegno usa questi vertici.
// S1 può avere vena verticale. Il perimetro della schiena usa sempre
// larghezza e altezza in opera, mentre A e B seguono la vena.
export function backContours(piece){
  if(piece.role!=='back')return {outer:backOutline(piece),inner:[]}
  const [w,h]=piece.size,outer=[[0,0],[w,0]],inner=[]
  const [left,right]=piece.notches
  const {u:x,v:y,w:l,h:b}=left,X=right.u,Y=round(y+b)
  if(Y===h){
    if(x)outer.push([w,h],[round(X+l),h])
    outer.push([round(X+l),y],[X,y],[X,h],[round(x+l),h],[round(x+l),y],[x,y])
    if(x)outer.push([x,h],[0,h])
  }else if(!x){
    outer.push([w,y],[X,y],[X,Y],[w,Y],[w,h],[0,h],[0,Y],[l,Y],[l,y],[0,y])
  }else{
    outer.push([w,h],[0,h])
    for(const u of [x,X])inner.push([[u,y],[u,Y],[round(u+l),Y],[round(u+l),y]])
  }
  return {outer,inner}
}
export function backOutline(piece){
  const {a:w,b:h}=piece,points=[]
  let last=0
  for(const n of [...(piece.notches||[])].sort((a,b)=>a.u-b.u)){
    if(n.u>last)points.push([last,0],[n.u,0])
    last=round(n.u+n.w)
    points.push([n.u,n.h],[last,n.h])
  }
  if(last<w)points.push([last,0],[w,0])
  return [...points,[w,h],[0,h]]
}
export function holeCoords(part,hole){
  const {point,axis}=hole
  if(['under','rear','upper','innerFace'].includes(hole.side)){
    const [x,y,z]=part.xyz
    return {u:round(point[0]-x),v:round(axis===1?z+part.size[2]-point[2]:point[1]-y),from:hole.kind==='threaded'?'Bordo sinistro del pezzo':'Lato sinistro del cassetto'}
  }
  const u=axis===2?(part.hand==='dx'?part.xyz[0]+part.size[0]-point[0]:point[0]-part.xyz[0]):part.xyz[2]+part.size[2]-point[2]
  return {u:round(u),v:round(point[1]-part.xyz[1]),from:axis===2?'Costa cerniere '+faceLabel[part.hand]:'Fronte'}
}
export function hingeAxes(h,height){
  if(h.centers.length)return h.centers.slice()
  if(h.count===1)return [h.low]
  return Array.from({length:h.count},(_,i)=>round(h.low+(height-h.low-h.high)*i/(h.count-1)))
}
export function hingePoints(h,key){
  if(h[key+'Holes'].length)return h[key+'Holes']
  const pitch=h[key+'Pitch'],x=key==='fix'?h.fixOffset:0
  return (pitch?[-pitch/2,pitch/2]:[0]).map(y=>[x,y])
}
export function guideCenters(profile,key,length){
  const manual=profile[key+'Holes'],n=profile[key+'N']??2
  if(manual.length)return manual
  if(key==='clip'){
    const min=profile.railOffset+profile.railW+profile.clipD/2+2
    const limit=length/2-profile.clipD/2-2
    const first=Math.max(min,Math.min(44,limit-(n-1)*(profile.clipD+2)))
    const pitch=Math.max(profile.clipD+1,Math.min(20,(limit-first)/Math.max(1,n-1)))
    return Array.from({length:n},(_,i)=>[Math.round((first+i*pitch)*100)/100,14])
  }
  const margin=Math.min(32,length*.22)
  return Array.from({length:n},(_,i)=>[Math.round(100*(profile.setback+(n===1?length/2:margin+i*(length-2*margin)/(n-1))))/100,0])
}

// La disponibilità di un numero di cassetti e le verifiche di officina
// devono concordare anche sui profili di guida personalizzati.
export function guideClearance(r,{boxD,boxW,sideH,frontZ},innerD){
  const c=r.concealed,issues=[],length=r.length||round(boxD-r.setback)
  const innerW=round(boxW-2*r.sideT)
  const end=round(r.setback+length)
  const clipCenters=c?guideCenters(c,'clip',innerW):[]
  if(c){
    // Il corpo del binario passa sotto CB e attraversa CR. La staffa
    // sul montante può prolungarsi fino al fronte del mobile.
    if(length<=0||end<boxD||end>round(innerD+frontZ)||r.setback>=boxD-rearT(r))
      issues.push('La guida deve raggiungere il retro del cassetto e rientrare nel vano. Controlla profondità, lunghezza e arretramento.')
    if(round(c.railH-c.rise)>r.under||c.axis>c.railH)
      issues.push('Spazio sotto il fondo insufficiente per il binario o asse esterno alla guida. Controlla rialzo e gioco sotto.')
    if(round(2*(c.notchW+c.notchOffset))>=innerW||c.notchH>=sideH)
      issues.push('Scassi troppo grandi. Deve restare legno tra i due scassi e sopra di essi.')
    if(c.notchOffset>c.railOffset||round(c.notchW+c.notchOffset)<round(c.railW+c.railOffset)||c.notchH<c.rise)
      issues.push('Lo scasso sul retro non lascia passare il binario. Controlla rientro, larghezza e altezza.')
    if(c.hookD&&round(c.hookX+c.hookD/2)>=innerW/2)issues.push('Il gancio deve rimanere nella propria metà del retro.')
    if(c.hookD&&round(c.hookY+c.hookD/2)>=sideH)issues.push('Il gancio raggiunge il bordo superiore del retro. Aumenta l’altezza della sponda.')
    if(c.clipD)for(const [at,v] of clipCenters){
      if(round(at+c.clipD/2)>=innerW/2)issues.push('Una clip supera la metà del fondo. Controlla i centri.')
      if(at+c.clipD/2>=c.railOffset&&at-c.clipD/2<=c.railOffset+c.railW&&innerT(r)+v+c.clipD/2>=r.setback)
        issues.push('Un preforo della clip incontra il binario sotto il fondo.')
    }
  }else{
    if(length<=0||end>Math.min(boxD,round(innerD+frontZ)))
      issues.push('Guida e arretramento devono rientrare nella sponda da '+fmt(boxD)+' mm.')
    if(round(r.axis-r.railH/2)<0||round(r.axis+r.railH/2)>round((insideFloor(r)?0:r.floorT)+sideH))
      issues.push('La guida supera l’altezza del cassetto. Modifica asse o altezza della guida.')
  }
  return {issues,length,end,clipCenters}
}

export function planHardware(p,m,walls,drawers){
  const pieces=new Map(m.parts.map(o=>[o.id,o])),holes=[],holesByPart={},hinges=[],slides=[],notches=[]
  const faults=new Set(),warnings=new Set()
  const issue=(id,msg)=>faults.add(id+' · '+msg)
  const drill=(piece,side,point,d,depth,kind,label,group,other,bay,extra={})=>{
    if(!d)return
    const axis=['under','upper'].includes(side)?1:['inside','rear','innerFace'].includes(side)?2:0,sign=side==='dx'||side==='upper'?-1:1
    const hole={id:'H'+(holes.length+1),part:piece.id,axis,sign,side,point:point.map(round),d,width:d,depth,kind,label,group,other,bay,round:true,...extra}
    Object.assign(hole,holeCoords(piece,hole))
    const {u,v}=hole
    const ref=piece.id+' · '+group+' '+label.toLowerCase()
    if(depth>=piece.t)issue(ref,'Profondità '+fmt(depth)+' mm su spessore '+fmt(piece.t)+' mm. Il foro deve restare cieco.')
    else if(round(piece.t-depth)<2)warnings.add(piece.id+' · Residuo di soli '+fmt(piece.t-depth)+' mm dietro il foro. Controlla la profondità effettiva della punta.')
    const {w:width,h:height}=drillFace(piece,side)
    const envelope=a=>a.body?{...a,d:Math.max(a.body,a.flare||0),width:Math.max(a.body,a.flare||0)}:a
    const check=envelope(hole),r=check.d/2
    if(round(Math.min(u,v,width-u,height-v)-r)<=0)issue(ref,'Foro sul bordo o fuori pannello. Controlla centro e diametro.')
    if(meetsMitre(piece,check))issue(ref,'Il foro raggiunge la costa a 45°. Allontana il centro dallo spigolo.')
    if(meetsChannel(piece,check,m.groove))issue(ref,piece.routes?'Interferenza con una sede fresata sul pannello.':'Interferenza con la scanalatura della schiena.')
    if(axis===1)for(const cut of piece.cutouts||[]){
      const dx=Math.abs(u-cut.x)-cut.w/2+cut.r,dz=Math.abs(v-cut.y)-cut.d/2+cut.r
      if(Math.hypot(Math.max(0,dx),Math.max(0,dz))<=r+cut.r)issue(ref,'Interferenza con lo scasso '+cut.id+'.')
    }
    for(const c of m.byPart[piece.id]||[])if(overlap(check,c))issue(ref,'Interferenza possibile con la mortasa DOMINO G'+(c.joint+1)+'.')
    const previous=holesByPart[piece.id]??=[]
    for(const c of previous){
      if(overlap(check,envelope(c)))issue(ref,'I fori si incontrano con '+c.group+' ('+c.label.toLowerCase()+'). Sfalsa i centri o riduci la profondità.')
      else if(c.side!==side&&Math.hypot(u-c.u,v-c.v)<r+envelope(c).d/2&&round(piece.t-depth-c.depth)<2)
        warnings.add(piece.id+' · Meno di 2 mm residui tra fori contrapposti. Verifica l’affondo e la lunghezza delle viti.')
    }
    holes.push(hole)
    previous.push(hole)
    return hole
  }
  // Vista dal fronte. A sinistra del vano si lavora la faccia destra
  // del montante e la faccia sinistra della sponda, e viceversa.
  const wallInfo=(i,left)=>{
    const wall=p.rows?pieces.get(m.openings[i][left?'left':'right']):walls[i+(left?0:1)],side=left?'dx':'sx',x=round(wall.xyz[0]+(left?wall.size[0]:0))
    return {wall,side,x,dir:left?1:-1}
  }
  if(m.mount?.mode==='rail')for(const left of [true,false]){
    const i=left?0:p.bays.length-1,{wall,side,x}=wallInfo(i,left),a=m.mount
    const group=left?'AS':'AD'
    for(const [rear,fromTop] of a.centers)
      drill(wall,side,[x,p.h-fromTop,rear-m.D],a.plateD,a.plateDepth,'hanger','Attaccaglia',group,'Binario',i)
    if(a.cutW){
      const back=pieces.get('S1'),[w,h]=back.size
      const u=left?a.cutSide:round(w-a.cutSide-a.cutW),v=round(h-a.cutTop-a.cutH)
      if(round(2*(a.cutSide+a.cutW))>=w||v<=0)
        issue('S1','Scassi delle attaccaglie sovrapposti o fuori dalla schiena. Verifica le quote sul grezzo.')
      else{
        const bite=m.groove.depth-m.groove.play/2
        if(a.cutSide+a.cutW<=bite||a.cutTop+a.cutH<=bite)issue('S1','Scasso interamente nella presa della scanalatura.')
        else if(a.cutSide<bite||a.cutTop<bite)warnings.add('S1 · Gli scassi interrompono parte della presa in cava. Verifica appoggi e fissaggio della schiena.')
        notches.push({id:'S1-'+group,kind:'notch',mount:true,part:'S1',other:wall.id,group,bay:i,side:'rear',hand:left?'sx':'dx',
          u,v,w:a.cutW,h:a.cutH,depth:back.t,from:'Lato sinistro della schiena visto di fronte',label:'Scasso attaccaglia'})
      }
    }
  }
  for(const door of m.parts.filter(o=>o.role==='door')){
    if(door.slide)continue
    const i=door.bay,b=p.bays[i],h=b.hinge,z=door.xyz[2]
    const left=door.hand==='sx',{wall,side,x,dir}=wallInfo(i,left)
    const edge=round(door.xyz[0]+(left?0:door.size[0]))
    door.pivot=edge
    door.angle=door.drive?door.angle:h?.angle??90
    if(!h)continue
    const cupX=round(edge+dir*(h.rim+h.cup/2))
    const frame=bayFrame(p,i)
    const plateFront=door.inset?h.spec?.plateFront||12:12
    const plateU=round(h.plateSetback-z+(door.inset?h.spec?.insetShift||0:0))
    const fix=hingePoints(h,'fix'),plate=hingePoints(h,'plate')
    const axes=hingeAxes(h,door.size[1])
    for(const [k,at] of axes.entries()){
      const y=round(door.xyz[1]+at),mountY=round(y+h.plateShift)
      const group=door.id+'-'+(k+1)
      const bandLow=Math.min(y,mountY)-h.envelope/2,bandHigh=Math.max(y,mountY)+h.envelope/2
      if(k&&at<=axes[k-1])issue(group,'I centri devono crescere dal basso verso l’alto.')
      if(k&&at-axes[k-1]<h.envelope+Math.abs(h.plateShift))issue(group,'Ingombri verticali delle cerniere sovrapposti. Allontana i centri.')
      if(bandLow<frame.low||bandHigh>frame.high)issue(group,p.rows?'La cerniera invade il piano adiacente. Sposta il centro.':'La cerniera invade il fondo o il cielo. Sposta il centro.')
      if(m.openings[i].ys.some((level,j)=>bandLow<frame.low+shelfT(p,b,j)+level&&bandHigh>frame.low+level))
        issue(group,'La cerniera incontra un ripiano. Sposta il centro o il ripiano.')
      if(plateU>=m.innerD||plateU<0)issue(group,'La basetta oltrepassa la profondità utile del vano.')
      if(door.inset&&round(plateU-plateFront)< -z)issue(group,'La basetta invade lo spazio dell’anta a filo. Verifica l’arretramento e il profilo.')
      const mount=[x,mountY,-plateU],cup=[cupX,y,z]
      hinges.push({group,bay:i,door:door.id,wall:wall.id,hand:door.hand,cup,mount,plateFront,d:h.cup,dir,pitch:h.platePitch,overlay:round(dir*(x-edge))})
      drill(door,'inside',cup,h.cup,h.cupDepth,'cup','Tazza',group,wall.id,i)
      for(const [du,dv] of fix)drill(door,'inside',[cupX+dir*du,y+dv,z],h.fixD,h.fixDepth,'fix','Vite tazza',group,wall.id,i)
      for(const [du,dv] of plate){
        const at=mountY+dv
        if(door.inset&&h.plateD&&plateU+du-h.plateD/2 < -z)issue(group,'Il preforo della basetta ricade nello spessore dell’anta interna.')
        if(h.plateD&&(at-h.plateD/2<=frame.low||at+h.plateD/2>=frame.high||
          m.openings[i].ys.some((v,j)=>at+h.plateD/2>=frame.low+v&&at-h.plateD/2<=frame.low+shelfT(p,b,j)+v)))
          issue(group,'Un foro della basetta cade dietro un ripiano, il fondo o il cielo.')
        drill(wall,side,[x,at,-plateU-du],h.plateD,h.plateDepth,'plate','Basetta',group,door.id,i)
      }
    }
  }
  // Per le guide a scomparsa cerca uno schema unico per tutto il vano.
  // Le quote di catalogo inserite dall'utente non si spostano mai.
  const byBay=new Map()
  function fixedPattern(r,i,length){
    const points=guideCenters(r,'case',length),c=r.concealed,d=r.caseD
    if(!c||r.caseHoles.length||!d)return {points}
    const fixtures=[]
    for(const left of [true,false]){
      const {wall,x,dir}=wallInfo(i,left)
      for(const box of drawers.filter(b=>b.bay===i)){
        const y=round(box.y+c.rise-c.axis)
        for(const cut of m.byPart[wall.id]||[]){
          const candidate={axis:0,point:[x,y,cut.point[2]],sign:-dir,depth:r.caseDepth,d:d+2,width:d+2}
          if(overlap(candidate,cut))fixtures.push({candidate,cut,z:box.frontZ})
        }
      }
    }
    if(!fixtures.length)return {points}
    const chosen=[]
    let adjusted=false
    for(const [index,[at]] of points.entries()){
      const min=Math.max(r.setback+d/2+1,(chosen.at(-1)?.[0]??-Infinity)+d+1)
      const max=Math.min(r.setback+length-d/2-1,(points[index+1]?.[0]??Infinity)-d-1)
      const clear=u=>u>=min&&u<=max&&fixtures.every(({candidate,cut,z})=>{
        candidate.point[2]=z-u
        return !overlap(candidate,cut)
      })
      let u=at
      if(!clear(at)){
        for(let delta=1;delta<=32;delta++){
          if(clear(at-delta)){u=at-delta;break}
          if(clear(at+delta)){u=at+delta;break}
        }
      }
      chosen.push([round(u),0])
      if(at!==u)adjusted=true
    }
    return {points:chosen,adjusted}
  }
  for(const box of drawers){
    const {bay:i,code,boxD,frontZ}=box,r=p.bays[i].drawers
    const c=r.concealed,guide=c||r
    const {issues,length,end,clipCenters}=guideClearance(r,box,openingDepth(p,i,box.space,m.innerD))
    const y=round(box.y+(c?c.rise-c.axis:r.axis))
    const travel=r.travel||round(Math.max(0,length)*.82)
    const series=i+'/'+length
    if(!byBay.has(series))byBay.set(series,fixedPattern(r,i,length))
    const {points:caseCenters,adjusted}=byBay.get(series)
    Object.assign(box,{length,travel,axis:y,caseCenters,caseAdjusted:!!adjusted})
    const ref='Cassetto '+code,back=pieces.get(box.back),floor=pieces.get(box.floor)
    for(const text of issues)issue(ref,text)
    if(travel>length)warnings.add(ref+' · Corsa oltre la lunghezza della guida. Verifica la sovraestrazione sul modello scelto.')
    if(length<=0)continue
    for(const left of [true,false]){
      const {wall,side,x,dir}=wallInfo(i,left),sponda=pieces.get(left?box.left:box.right)
      const hand=left?'sx':'dx',group='G'+code+(left?'S':'D'),X=round(x+dir*guide.gap)
      const slide={group,bay:i,drawer:code,wall:wall.id,board:sponda.id,hand,dir,x,y,z:round(frontZ-r.setback),gap:guide.gap,height:guide.railH,length,travel}
      slides.push(slide)
      if(c){
        const edge=round(X+dir*r.sideT)
        const u=left?c.notchOffset:round(back.a-c.notchOffset-c.notchW)
        notches.push({id:'S'+(notches.length+1),kind:'notch',part:back.id,other:wall.id,group,bay:i,side:'rear',hand,
          u,v:0,w:c.notchW,h:c.notchH,depth:back.t,from:'Lato sinistro del cassetto',label:'Scasso passante'})
        const hook=[round(edge+dir*c.hookX),round(box.y+c.hookY),round(frontZ-boxD)]
        const clips=clipCenters.map(([at,v])=>[round(edge+dir*at),floor.xyz[1],round(frontZ-innerT(r)-v)])
        slide.hidden={...c,sideT:r.sideT,depth:boxD,hook,clips:c.clipD?clips:[]}
        drill(back,'rear',hook,c.hookD,c.hookDepth,'hook','Gancio',group,wall.id,i)
        for(const point of clips)drill(floor,'under',point,c.clipD,c.clipDepth,'clip','Clip',group,wall.id,i)
      }
      for(const fixed of c?[true]:[true,false]){
        const prefix=fixed?'case':'box',piece=fixed?wall:sponda
        const d=r[prefix+'D'],dep=r[prefix+'Depth']
        if(!d)continue
        for(const [at,dy] of fixed?caseCenters:guideCenters(r,prefix,length)){
          const off=c?dy-c.axis+guide.railH/2:dy
          if(round(at-d/2)<r.setback||round(at+d/2)>end||round(Math.abs(off)+d/2)>guide.railH/2)
            issue(ref,'Il foro a '+fmt(at)+' mm su '+piece.id+' esce dalla guida. Verifica lunghezza, arretramento e scarti.')
          drill(piece,fixed?side:hand,[fixed?x:X,y+dy,frontZ-at],d,dep,prefix,fixed?'Guida fissa':'Guida mobile',group,fixed?(c?back.id:sponda.id):wall.id,i)
        }
      }
    }
  }
  insertRows(p,pieces,drill,issue,warnings)
  for(const n of notches)for(const h of holesByPart[n.part]||[]){
    const distance=Math.hypot(Math.max(0,n.u-h.u,h.u-n.u-n.w),Math.max(0,h.v-n.h))
    if(distance<=h.d/2+1e-6)issue(n.part,'Il foro del gancio tocca lo scasso '+n.group+'. Sposta il centro o riduci lo scasso.')
  }
  const compatibility=checkCompatibility(p,m,drawers)
  for(const q of compatibility){
    if(q.placement&&q.state==='warn')faults.add(checkNote(q)+' Cambia posa o profilo della ferramenta.')
    else if(q.state==='warn'||q.placement&&q.state==='unknown')warnings.add(checkNote(q))
  }
  if(!faults.size)for(const n of notches){
    const part=pieces.get(n.part)
    ;(part.notches??=[]).push(n)
  }
  // Il blocco è atomico: niente gruppi parziali, OBJ o quote di foratura
  // se anche un solo fissaggio non è realizzabile sul modello corrente.
  const hardwareIssues=[...faults],hardwareWarnings=[...warnings]
  return {drawers,hinges,slides,compatibility,hardwareIssues,hardwareWarnings,
    notches:faults.size?[]:notches,holes:faults.size?[]:holes,holesByPart:faults.size?{}:holesByPart}
}

export function hardwareRows(m){
  if(m.hardwareIssues.length)throw Error('Forature sospese. '+m.hardwareIssues[0])
  const cuts=m.notches?.length||m.holes.some(o=>o.kind==='threaded')
  const flared=m.holes.some(o=>o.flare)
  return [['Pannello','Faccia','Gruppo','Lavorazione','Abbinato a','Zero U','U mm',cuts?'V mm':'Dal basso mm','Ø mm','Profondità mm',
    ...(flared?['Ø svasatura 90° mm','Supporto dichiarato']:[]),
    ...(cuts?['Zero V','Larghezza scasso mm','Altezza scasso mm','Codice']:['Codice foro'])],
    ...[...m.holes,...(m.notches||[])].map(h=>[h.part,faceLabel[h.side],h.group,h.label,h.other,h.from,
      fmt(h.u),fmt(h.v),h.d?fmt(h.d):'',fmt(h.depth),
      ...(flared?[h.flare?fmt(h.flare):'',({hard:'Duro',soft:'Tenero',custom:'Su campione'})[h.wood]||'']:[]),
      ...(cuts?[h.side==='under'||h.side==='upper'?'Fronte del fondo':'Basso',h.w?fmt(h.w):'',h.h?fmt(h.h):'']:[]),h.id])]
}
export const hardwareWork=m=>[...m.holes,...m.notches]
export const allPockets=(m,id)=>[...(m.byPart[id]||[]),...(m.holesByPart?.[id]||[]),...(m.connectors?.byPart?.[id]||[])]


export function panelFeatures(m,id){
  const work=allPockets(m,id),part=m.parts.find(o=>o.id===id)
  if(!part?.notches)return work
  const [x,y,z]=part.xyz
  return [...work,...part.notches.map(n=>({...n,axis:2,sign:1,point:[x+n.u+n.w/2,y+n.v+n.h/2,z]}))]
}
