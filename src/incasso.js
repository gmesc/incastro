import {fmt,round} from './misure.js'
import {clean} from './shop-dati.js'

// Le quote di progetto sono modificabili. I limiti di catalogo provengono
// esclusivamente dalla variante scelta e restano separati dall'ingombro.
export const builtins={
  fridge:{label:'Colonna frigo',widths:[550,600,750],w:600,h:1811,d:580,z:120,n:0,doors:1},
  oven:{label:'Base forno',widths:[600,900],w:600,h:720,d:560,z:120,n:0,doors:0},
  tower:{label:'Colonna forno',widths:[600,900],w:600,h:2040,d:580,z:120,n:0,doors:0},
  dishwasher:{label:'Vano lavastoviglie',widths:[450,600],w:600,h:720,d:560,z:120,n:0,doors:1},
  sink:{label:'Base lavello',widths:[500,600,800,900,1000,1200],w:800,h:720,d:560,z:120,n:0,doors:2},
  hob:{label:'Base cottura',widths:[600,800,900,1000,1200],w:800,h:720,d:560,z:120,n:0,doors:2},
  hood:{label:'Pensile cappa',widths:[600,800,900],w:600,h:720,d:390,z:0,n:0,doors:2}
}
export const deviceNames={fridge:'Frigorifero',dishwasher:'Lavastoviglie',oven:'Forno',hood:'Cappa',sink:'Lavello',hob:'Piano cottura',tap:'Rubinetto'}
export const isCradle=b=>b?.kind==='sink'||b?.kind==='hob'
export const openCase=b=>isCradle(b)||b?.kind==='dishwasher'
export const isApplianceDoor=b=>b?.kind==='fridge'||b?.kind==='dishwasher'
export const linkNames={fixed:'Porta fissa',sliding:'A traino'}
export function builtinDefaults(type){
  const kind=type==='tower'?'oven':type
  if(!Object.hasOwn(builtins,type))throw Error('Tipo di incasso non riconosciuto.')
  const data={
    fridge:{w:558,h:1772,d:545,link:'fixed',doors:1,split:640,hand:'sx',travel:38,angle:95},
    dishwasher:{w:598,h:820,d:550,link:'sliding',travel:70,angle:90},
    oven:{w:594,h:595,d:548,opening:590,lift:type==='tower'?704:94},
    hood:{w:530,h:255,d:380,cutW:500,cutD:350,r:5,front:20,vent:150,ventX:0,ventY:208,checked:false},
    sink:{brace:42},hob:{brace:30}
  }
  return {kind,...data[kind]}
}
const limits={minW:'larghezza_min_mm',maxW:'larghezza_max_mm',minH:'altezza_min_mm',maxH:'altezza_max_mm',
  minD:'profondita_min_mm',minBase:'base_min_mm',minT:'spessore_min_mm',maxT:'spessore_max_mm'}
export function productRef(item){
  const {id,maker,name,cost,code,raw}=item,f=raw.incasso||{},q=raw.lavorazioni_montaggio||{}
  const ref={id,name:clean(name,120),maker:clean(maker),code:clean(code),price:cost??null}
  for(const [k,v] of Object.entries(limits))if(Number.isFinite(f[v]))ref[k]=f[v]
  if(Object.hasOwn(linkNames,f.frontale))ref.link=f.frontale
  if(Number.isFinite(f.porte))ref.doors=f.porte
  const dims=raw.dimensioni||{}
  for(const [k,v] of Object.entries({w:dims.larghezza_mm,h:dims.altezza_mm,d:dims.profondita_mm,cutW:q.taglio_larghezza_mm,cutD:q.taglio_profondita_mm,
    radius:q.raggio_mm,diameter:q.foro_diametro_mm,onSink:q.foro_su_lavello_mm,base:f.base_mm,gas:raw.specifiche_tecniche?.distanza_min_gas_mm,electric:raw.specifiche_tecniche?.distanza_min_elettrico_mm})){
    if(Number.isFinite(v))ref[k]=v
  }
  return readRef(ref)
}
function need(test,message='Controlla le quote dell’incasso.'){if(!test)throw Error(message)}
export function mm(x,lo=0,hi=6000,label='Quota'){
  need(Number.isFinite(x)&&x>=lo&&x<=hi&&Math.abs(x*1000-Math.round(x*1000))<.00001,label+' da '+fmt(lo)+' a '+fmt(hi)+' mm.')
  return x
}
export function readRef(source){
  const r={}
  for(const [k,n] of Object.entries({id:124,name:120,maker:80,code:80})){
    const s=source?.[k]
    need(typeof s==='string'&&s===clean(s,n)&&(!['id','name'].includes(k)||s.length))
    r[k]=s
  }
  need(/^[\w.][\w.+:/-]*$/.test(r.id))
  r.price=source.price===null?null:mm(source.price,0,1000000,'Prezzo CHF')
  for(const k of [...Object.keys(limits),'w','h','d','cutW','cutD','radius','diameter','onSink','base','gas','electric']){
    if(source[k]!=null)r[k]=mm(source[k],k==='radius'?0:.1,12000)
  }
  if(source.link!=null){need(['fixed','sliding'].includes(source.link));r.link=source.link}
  if(source.doors!=null){need([1,2].includes(source.doors));r.doors=source.doors}
  return r
}
export function chooseBuiltin(old,item){
  const b={...old}
  delete b.ref
  if(b.kind==='hood'){b.checked=false;delete b.checkedFor}
  if(!item)return b
  need(item.raw.categoria_incastro===b.kind,'Articolo per un incasso diverso.')
  const ref=productRef(item)
  b.ref=ref
  if(!isCradle(b)){
    for(const key of ['w','h','d','link','doors','cutW','cutD'])if(key in b&&key in ref)b[key]=ref[key]
    if(b.kind==='oven'&&ref.minH)b.opening=Math.min(ref.maxH||ref.minH,Math.max(ref.minH,old.opening))
  }
  return b
}
// Una conferma vale soltanto per quella dima su quel grezzo.
export function hoodRevision(p){
  const b=p.builtin
  return JSON.stringify([p.w,p.h,p.d,p.t,p.back,p.backMode,p.topFit,p.bottomFit,p.groove?.offset,p.groove?.clearance,
    p.hanging?.recess,b.ref?.id,b.w,b.h,b.d,b.cutW,b.cutD,b.front,b.r,b.vent,b.ventX,b.ventY,
    ...(p.backMode==='dominoInner'?[p.backInset??0]:[])])
}
export function readBuiltin(p){
  const b=p.builtin
  need(b&&typeof b.kind==='string'&&Object.hasOwn(builtins,b.kind)&&b.kind!=='tower','Incasso non valido.')
  const out=builtinDefaults(b.kind)
  for(const key of Object.keys(out)){
    if(key==='kind')continue
    if(key==='link')need(['sliding','fixed'].includes(b[key]))
    else if(key==='hand')need(['sx','dx'].includes(b[key]))
    else if(key==='doors')need([1,2].includes(b[key]))
    else if(key==='checked')need(typeof b[key]==='boolean')
    else if(key==='angle')mm(b[key],5,b.kind==='fridge'?135:95,'Angolo')
    else if(key==='ventX')mm(b[key],-3000,3000)
    else mm(b[key],['front','vent','ventY','travel','r','lift'].includes(key)?0:1,key==='travel'?300:6000)
    out[key]=b[key]
  }
  if(b.ref)out.ref=readRef(b.ref)
  if(out.kind==='hood'&&out.checked){
    const key=hoodRevision(p)
    if(b.checkedFor!==undefined&&b.checkedFor!==key)out.checked=false
    else out.checkedFor=key
  }
  const [bay]=p.bays
  need(p.bays.length===1&&!bay.n&&!bay.drawers,'Un modulo da incasso richiede un vano libero senza ripiani o cassetti aggiuntivi.')
  if(isApplianceDoor(b)){
    need(bay.doors===1&&bay.fronts?.door!=='inset','Per l’elettrodomestico serve un frontale sovrapposto. Usa la divisione dedicata per il frigo combinato.')
    need(!bay.hinge||b.kind==='fridge'&&b.link==='sliding','I frontali solidali usano la ferramenta dell’apparecchio. Rimuovi le cerniere della cassa.')
    if(b.doors===2)mm(b.split,70,p.h-p.base-70,'Divisione dal bordo inferiore della cassa')
  }
  if(b.kind==='oven'){
    need(bay.doors===0,'Lascia libero il vano del forno.')
    const room=p.h-p.base-2*p.t
    need(b.lift+b.opening<=room&&(!b.lift||b.lift>=p.t+20)&&(!round(room-b.lift-b.opening)||room-b.lift-b.opening>=p.t),
      'Controlla nicchia e rialzo del forno. Lascia lo spessore degli appoggi sopra e sotto, oppure usa direttamente fondo e cielo.')
  }
  if(b.kind==='dishwasher')need(!p.back&&!p.hanging&&!p.floorSides&&!p.supports?.count,'Il vano lavastoviglie è privo di cassa e di zoccolo strutturale.')
  if(isCradle(b)){
    need(!p.back&&p.topFit==='between','La base aperta richiede retro libero e traverse fra i fianchi.')
    mm(b.brace,15,(p.d-(p.frontT||p.t)-80)/2,'Profondità delle traverse')
  }
  return out
}

// Quote locali degli scassi in pianta, sempre dal bordo sinistro e dal fronte
// del grezzo (mai dal bordo del modulo). Il centro è quello della dima.
export function insideCut(piece,cut){
  return cut.w>0&&cut.d>0&&cut.r>=0&&2*cut.r<=Math.min(cut.w,cut.d)+.00001&&
    cut.x>cut.w/2&&cut.y>cut.d/2&&cut.x+cut.w/2<piece.size[0]&&cut.y+cut.d/2<piece.size[2]
}
export function fittedCut(piece,cut){
  if(!insideCut(piece,cut))return false
  ;(piece.cutouts??=[]).push(cut)
  return true
}
export function checkFit(b,{w,h,d}){
  const r=b.ref||{},issues=[]
  const labels={W:'Larghezza',H:'Altezza',D:'Profondità'}
  for(const [key,v] of Object.entries({W:w,H:h,D:d})){
    const min=r['min'+key],max=r['max'+key]
    if(min&&v<min||max&&v>max)issues.push(labels[key]+' della nicchia '+fmt(v)+' mm. '+(v<min?'Minimo '+fmt(min):'Massimo '+fmt(max))+' mm.')
    if(key in labels&&b[key.toLowerCase()]!==r[key.toLowerCase()]&&r[key.toLowerCase()])issues.push('Ingombro modificato rispetto alla scheda · '+labels[key].toLowerCase()+' '+fmt(r[key.toLowerCase()])+' mm.')
  }
  if(r.link&&b.link!==r.link)issues.push('Il prodotto selezionato prevede il sistema «'+linkNames[r.link]+'».')
  if(r.doors&&b.doors!==r.doors)issues.push('Il riferimento prevede '+r.doors+' frontali.')
  return issues
}

// Costruzione prima del calcolo di giunti e fresature. Gli elementi acquistati
// sono ingombri separati e non entrano nei fogli né nel conteggio del legno.
export function makeBuiltin(p,{parts,connections,add,link,left,right,top,bottom,D,innerD}){
  if(!p.builtin)return {}
  const b=readBuiltin(p)
  const {w,h,t,base,gap}=p,kind=b.kind,ref=b.ref
  const devices=[],fitIssues=[],fitNotes=[],faces=parts.filter(o=>o.role==='door')
  const remove=o=>{
    parts.splice(parts.indexOf(o),1)
    for(let i=connections.length-1;i>=0;i--)if([connections[i].edge,connections[i].face].includes(o.id))connections.splice(i,1)
  }
  const device=(xyz,size,extra={})=>{
    devices.push({id:'EL1',kind,name:ref?.name||deviceNames[kind],ref,xyz:xyz.map(round),size:size.map(round),...extra})
  }
  const span=round(w-2*t)
  const shelf=(id,label,y)=>{
    const o=add(id,label,'support',t,y,-innerD,span,t,innerD,'H')
    for(const side of [left,right])link(o,side===left?'sx':'dx',side,side===left?'dx':'sx',y+t/2-side.xyz[1])
  }
  const hard=message=>fitIssues.push(message)
  const shell={w:span,h:round(h-base-2*t),d:innerD}
  if(isCradle(b)){
    remove(top)
    // Lesene di irrigidimento lasciate separate dai giunti di serie. Una
    // fila standard DOMINO non sta di norma in una traversa da 42 mm.
    add('TR1','Traversa anteriore','brace',t,h-t,-b.brace,span,t,b.brace,'H')
    add('TR2','Traversa posteriore','brace',t,h-t,-D,span,t,b.brace,'H')
    fitNotes.push('Definisci i fissaggi delle traverse corte. Verifica tubazioni e distacco da parete e piano.')
    if(ref?.minBase>w)hard('Larghezza minima base '+fmt(ref.minBase)+' mm.')
    return {devices,fitIssues,fitNotes,niche:shell}
  }
  if(kind==='dishwasher'){
    for(const o of [...parts])if(o.role!=='door')remove(o)
    Object.assign(shell,{w,h,d:D})
    fitNotes.push('Vano libero tra i moduli. Prevedi appoggi del piano e verifica la corsa rispetto allo zoccolo.')
  }
  if(kind==='oven'){
    const y=base+t+b.lift,upper=y+b.opening
    if(b.lift)shelf('AP1','Appoggio forno',y-t)
    if(round(upper)<round(h-t))shelf('AP2','Chiusura sopra forno',upper)
    shell.h=b.opening
    if(b.w>w||b.h>h-base||b.d>innerD)hard('Controlla ingombro del frontale forno e profondità utile.')
    device([(w-b.w)/2,y,-b.d],[b.w,b.h,b.d],{opening:b.opening,bodyW:Math.min(b.w,span),faceT:Math.min(22,b.d/5)})
    fitNotes.push('Il frontale può sormontare la nicchia. Controlla ventilazione e distanze dagli elementi contigui.')
  }
  if(isApplianceDoor(b)){
    if(b.w>shell.w||b.h>shell.h||b.d>shell.d)hard('L’ingombro dell’apparecchio supera lo spazio utile.')
    const dishwasher=kind==='dishwasher',y=dishwasher?0:base+t
    const first=faces[0]
    if(b.doors===2){
      const low=round(b.split-1.5*gap),high=round(first.size[1]-low-gap)
      first.a=first.size[1]=low
      first.name='Frontale frigo inferiore'
      const second=add('A1.2','Frontale frigo superiore','door',first.xyz[0],first.xyz[1]+low+gap,0,first.size[0],high,first.t,'F')
      second.bay=0
      faces.push(second)
      if(b.split>=b.h)hard('La divisione dei frontali è fuori dall’ingombro dell’apparecchio.')
    }
    for(const f of faces){
      f.hand=b.hand||'sx'
      f.drive={type:dishwasher?'drop':'swing',link:b.link,travel:b.link==='sliding'?b.travel:0}
      f.angle=b.angle
    }
    device([(w-b.w)/2,y,-b.d],[b.w,b.h,b.d],{frontIds:faces.map(o=>o.id),link:b.link,travel:b.travel,hand:b.hand})
    fitNotes.push('Cinematismo indicativo. Per le staffe proprietarie verifica la dima, le fughe e il peso massimo del frontale.')
    if(b.kind==='fridge')fitNotes.push('Verifica l’afflusso e lo scarico dell’aria, la sezione di ventilazione e l’eventuale griglia nello zoccolo.')
  }
  if(kind==='hood'){
    const cx=w/2,cy=b.front+b.cutD/2
    const cut=(o,id,x,v,cw,cd,r,label)=>{
      const row={id,kind:'hood',...(b.ref?{ref:b.ref}:{}),x:round(x-o.xyz[0]),y:v,w:cw,d:cd,r,label,checked:b.checked}
      if(v+cd/2>=innerD&&innerD<D)hard(o.id+' · Lo scasso '+id+' interferisce con la zona della schiena. Apertura sospesa.')
      else if(!fittedCut(o,row))hard(o.id+' · Lo scasso cappa '+id+' non è interno al pannello o il raggio è troppo grande. Apertura sospesa.')
    }
    cut(bottom,'CA1',cx,cy,b.cutW,b.cutD,b.r,'Incasso cappa')
    if(b.vent)cut(top,'CA2',cx+b.ventX,b.ventY,b.vent,b.vent,b.vent/2,'Uscita condotto')
    if(b.w>w||b.h>shell.h||b.cutW>span||b.cutD>innerD||b.d>D)hard('Controlla corpo cappa, passaggio tra i fianchi e ingombro della cornice.')
    if(b.vent&&b.vent>Math.min(b.cutW,b.cutD))hard('Il diametro del condotto supera la sezione di incasso della cappa.')
    if(b.ref?.base&&b.ref.base!==w)hard('La scheda indica un pensile da '+fmt(b.ref.base)+' mm.')
    if(!b.checked)fitNotes.push('Scassi cappa provvisori. Verifica con la dima reale corpo, raggi, mandata e asse del condotto.')
    const frontCenter=Math.max(b.d/2,Math.min(D-b.d/2,cy))
    device([(w-b.w)/2,base,-frontCenter-b.d/2],[b.w,b.h,b.d],{core:[cx,b.cutW,cy,b.cutD],duct:[cx+b.ventX,b.ventY,b.vent,h-base]})
  }
  fitIssues.push(...checkFit(b,shell))
  if(!ref?.minW||!ref.minH||!ref.minD)fitNotes.push('Nicchia senza tutte le quote del produttore. Conferma la variante prima della lavorazione.')
  return {devices,fitIssues,fitNotes,niche:shell}
}
