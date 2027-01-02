import {contact,measure,references} from './giunti-pannelli.js'
import {faceGap,overlap,meetsChannel,meetsMitre} from './interferenze.js'
import {connectors} from './parco.js'
import {fmt,round} from './misure.js'
import {automatic,hasFastening,fastenerPlanner,connectorOrder} from './serraggio.js'

import {applyLayouts,inheritLayouts} from './schemi-giunti.js'
import {clampLayouts,clampActive} from './regola-serraggio.js'

// Gli assi di ogni coppia coincidono
// nel sistema del mobile. Le coordinate di officina sono locali al pezzo finito.
const faces=[['sinistra','destra'],['inferiore','superiore'],['retro','fronte']]
const end=(o,k)=>round(o.xyz[k]+o.size[k])
const direction=k=>k===2?-1:1
const accessSign=(a,k)=>{
  if(k===1)return a.role==='bottom'?-1:1
  if(k===0)return a.id.replace(/^M\d+-/,'')==='F2'?1:-1
  return -1
}
const bounds=(h,k)=>{
  const v=h.point[k],step=h.depth*h.sign
  if(k===h.axis)return [v+Math.min(0,step),v+Math.max(0,step)]
  const r=Math.max(h.flare||0,h.run===k?h.width:h.d)/2
  return [v-r,v+r]
}
function validCut(o,h,m,occupied,note){
  // La verifica booleana resta quella delle lavorazioni. Su richiesta
  // si descrive anche la prima sede della prova respinta.
  const reject=(label,actual,required,other)=>{
    if(note)Object.assign(note,{label,part:o.id,point:[...h.point],job:h.job,
      ...(Number.isFinite(actual)?{actual:round(actual),required}:{}),
      ...(other?{near:[...other.point],obstacle:other.id||other.job,...(other.joint!=null&&!other.kit?{row:other.joint,peg:other.index}:{})}:{})})
    return false
  }
  for(let k=0;k<3;k++){
    const [lo,hi]=bounds(h,k)
    const remain=Math.min(lo-o.xyz[k],end(o,k)-hi)
    if(lo<o.xyz[k]-.001||hi>end(o,k)+.001)return reject('Sede fuori pannello',remain,0)
    if(k!==h.axis&&remain<2-.001)return reject('Margine al bordo',remain,2)
    if(k===h.axis&&!h.through&&!h.jig&&o.size[k]-h.depth<2-.001)return reject('Legno dietro la sede',o.size[k]-h.depth,2)
  }
  if(meetsMitre(o,h))return reject('Incontro con la costa a 45°')
  if(meetsChannel(o,h,o.channel||m.groove))return reject('Incontro con un canale o una fresata')
  for(const c of o.cutouts||[]){
    const [x,X]=bounds(h,0),[z,Z]=bounds(h,2)
    const u=o.xyz[0]+c.x,v=end(o,2)-c.y
    if(x<=u+c.w/2&&X>=u-c.w/2&&z<=v+c.d/2&&Z>=v-c.d/2)return reject('Scasso '+c.id)
  }
  if(o.notches?.length)return reject('Pannello con scassi posteriori')
  for(const other of occupied.get(o.id)||[]){
    if(h.tool==='lr32'&&other.tool==='lr32'&&h.u===other.u&&h.side===other.side&&round(Math.abs(h.v-other.v))%32!==0)return false
    const diameter=Math.max(other.d,other.flare||0,other.body||0)
    // Mantieni una riserva fra scavi di kit differenti e lavorazioni esistenti.
    const probe=h.flare?{...h,d:h.flare}:h
    if(overlap(probe,{...other,d:diameter+4,width:Math.max(diameter,other.width||0)+4})){
      if(!note)return false
      const gap=faceGap(probe,{...other,d:diameter,width:Math.max(diameter,other.width||0)})
      return reject('Distanza fra le sedi',gap,2,other)
    }
  }
  return true
}

function pocket(o,point,axis,sign,run,d,depth,job,options={}){
  const {jig='',through=false,roundHole=false,clip=false}=options
  const width=roundHole?d:d===8?21:clip?30.5:27.5
  const coords=[[2,1],[0,2],[0,1]][axis]
  const [u,v]=coords.map(k=>measure(o,k,point))
  const along=roundHole?'':run===coords[0]?'U':'V'
  const side=faces[axis][Number(sign<0)]
  return {part:o.id,point:point.map(round),axis,sign,run,d,width,depth,job,round:roundHole,through,jig,side,along,
    tool:roundHole?(d===5?'lr32':'drill'):d===8?'domino':'xl',u,v,coords,span:coords.map(k=>o.size[k]),
    ref:coords.map(k=>references[k]).join(' / '),depthText:jig||(through?'Passante · ':'')+fmt(depth)}
}

// D8, istruzioni Festool 707754. La BS-KV stabilisce l'arresto del foro
// da 15. Per gli ingombri riserviamo prudentemente tutto lo spessore.
// D14, manuale DOMINO cap. 4. Gli SV-V richiedono l'asola trasversale larga.
function pin(a,c,at,small,clip,sideSign){
  const {axis,sign,cross,run}=c
  const inward=-sign,d=small?8:14,access=sideSign??accessSign(a,cross)
  const x=small?Math.max(10,round(a.t/2)):round(a.t/2)
  const side=access<0?end(a,cross):a.xyz[cross]
  const point=[...at]
  point[cross]=round(side+access*x)
  const lock=[...point]
  lock[cross]=side
  lock[axis]=round(point[axis]+inward*(small?19:40))
  const bore=pocket(a,point,axis,inward,run,d,small?28:50,'Tirante in costa')
  const transverse=small?
    pocket(a,lock,cross,access,run,15,a.t,'Serraggio',{roundHole:true,jig:'Battuta BS-KV D15'}):
    pocket(a,lock,cross,access,run,14,5*Math.ceil((x+(clip?12:10))/5),clip?'Trasversale SV-V':'Trasversale SV-QA',{clip})
  return [bore,transverse]
}
function candidate(pair,key,position,clips,sideSign){
  const {a,b,c,other}=pair,{axis,sign,run}=c
  const small=key!=='fv'&&key!=='ev'
  const p=[...c.anchor]
  p[run]=round(p[run]+direction(run)*position)
  const holes=pin(a,c,p,small,clips>0,sideSign)
  const start=holes[0].point
  if(key==='fv'){
    holes.push(...pin(b,{...c,sign:-sign},p,false,clips>1))
  }else{
    const lr=key.endsWith('32'),central=key.startsWith('msv')
    if(lr&&central)holes.push(pocket(b,start,axis,sign,run,5,b.t,'LR 32 · divisorio',{roundHole:true,through:true}))
    else if(lr)holes.push(pocket(b,start,axis,sign,run,5,b.t,'LR 32 · fianco',{roundHole:true,jig:'Battuta LR 32 da verificare'}))
    else holes.push(pocket(b,start,axis,sign,run,small?8:14,central?b.t:small?15:25,central?'Divisorio':'Ancoraggio',{through:central}))
    if(central){
      const opposite=[...start]
      opposite[axis]=round(opposite[axis]+sign*b.t)
      const mates=pin(other,{...c,sign:-sign},opposite,true,false,sideSign)
      if(mates[0].point[c.cross]!==start[c.cross])return []
      holes.push(...mates)
    }
  }
  return holes
}

function joints(m,parts){
  const across=[],flat=[]
  for(const [edge,face] of m.interfaces||[]){
    const a=parts.get(edge),b=parts.get(face)
    if(!a||!b||a.bevel||b.bevel)continue
    const c=contact(a,b)
    if(c)across.push({a,b,c})
  }
  const middle=[]
  for(const pair of across){
    const {a,b,c}=pair
    if(b.role!=='divider'||a.role!=='shelf'||c.sign!==1)continue
    const match=across.find(r=>r.b===b&&r.c.sign===-1&&r.a.role==='shelf'&&r.a.xyz[1]===a.xyz[1]&&r.a.t===a.t)
    if(!match)continue
    const other=match.a,high=Math.min(end(a,2),end(other,2),end(b,2)),low=Math.max(a.xyz[2],b.xyz[2],other.xyz[2])
    middle.push({...pair,other,c:{...c,anchor:[c.anchor[0],c.anchor[1],high],length:round(high-low)}})
  }
  const boards=m.parts.filter(o=>o.role==='tabletop'&&o.solid)
  for(const a of boards)for(const b of boards){
    if(a===b||a.module!==b.module||end(b,2)!==a.xyz[2]||a.t!==b.t||a.xyz[1]!==b.xyz[1])continue
    const x=Math.max(a.xyz[0],b.xyz[0]),length=Math.min(end(a,0),end(b,0))-x
    if(length>0)flat.push({a,b,c:{axis:2,cross:1,run:0,sign:-1,length,anchor:[x,a.xyz[1],a.xyz[2]]}})
  }
  return {across,middle,flat}
}
function *positions(pair,key,margin){
  const {a,b,c}=pair
  if(key.endsWith('32')){
    // Quote reali del fianco, anche con ripiani arretrati. La quota in
    // altezza deve coincidere con il ripiano, mai spostarlo per farlo entrare.
    if(c.axis!==0||c.run!==2||!['side','divider'].includes(b.role)||!['shelf','top','bottom'].includes(a.role))return
    const delta=round(end(b,2)-c.anchor[2])
    for(const z of new Set([37,b.size[2]-37])){
      const pos=round(z-delta)
      if(pos>=37&&pos<=c.length-37)yield pos
    }
    return
  }
  const limit=Math.max(key==='ev'||key==='fv'?50:37,margin||0)
  for(let pos=limit;pos<=c.length/2+.001;pos+=5){
    yield pos
    if(c.length>2*pos+.001)yield round(c.length-pos)
  }
}
// Il limite prudenziale dei fori con battuta serve solo per le interferenze.
// Nel solido separiamo il fondo cieco dalla faccia opposta e, sul serraggio,
// oltrepassiamo l'asola del tirante. Le stime non entrano nelle quote di officina.
export function connectorPlan(groups,missing,fleet){
  const cuts=groups.flatMap(g=>g.holes),byPart={},pockets=[]
  for(const group of groups)for(const h of group.holes){
    let model=h
    if(h.jig){
      const cam=h.d===15
      const pin=cam&&group.holes.find(v=>v.part===h.part&&v!==h)
      const min=cam?round(Math.abs(pin.point[h.axis]-h.point[h.axis])+pin.d/2):.5
      const measured=round(fleet?.[cam?'camDepth':'lrDepth']||0)
      // Margine numerico per separare le superfici dopo il passaggio a Float32.
      const estimated=measured<round(min+.05)||measured>round(h.depth-.05)
      const depth=estimated?(cam?round(min+1):2*h.d):measured
      model={...h,depth,estimated,invalidDepth:estimated&&measured!==0}
    }
    pockets.push(model)
    ;(byPart[h.part]??=[]).push(model)
  }
  const covers={8:fleet?.cap8||'none',14:fleet?.cap14||'none'}
  return {groups,cuts,missing,pockets,byPart,covers}
}
export function connectorNotice(plan){
  if(plan?.pockets.some(h=>h.invalidDepth))return 'Una profondità D8 non è compatibile con lo spessore o con l’asola. Il fondo nel 3D e nell’OBJ è indicativo. Controlla le misure in Connettori D8.'
  if(plan?.pockets.some(h=>h.estimated))return '3D e OBJ · Profondità indicativa per i fori ciechi D8 con battuta non misurata. Inserisci le misure del provino in Ottimizza per macchina → Connettori D8.'
  return ''
}
export const modelNote=h=>h.estimated?(h.invalidDepth?'Misura incompatibile · ':'')+'fondo indicativo, verifica la battuta':h.jig?'fondo misurato '+fmt(h.depth)+' mm':''
export function planConnectors(file,m,loose=null){
  // La sequenza personalizzata, finché è scelta, prevale sul livello.
  const rule=clampActive(file)&&!file.jointPattern
  if(rule||file.jointPattern&&automatic(file)){
    const base=planHardware(file,m)
    const clamping=rule?clampLayouts(file,m,base,joints(m,new Map(m.parts.map(o=>[o.id,o]))).across,loose):null
    const inherited=clamping?.inherited||inheritLayouts(file,m,base)
    const fastenerOverrides={...file.fastenerOverrides,...inherited}
    const result=planRows({...file,fastenerOverrides,inheritedRefs:inherited},m)
    for(const ref of Object.keys(result.patternSkipped||{})){
      delete inherited[ref]
      if(clamping?.refs[ref])clamping.refs[ref].choice='one'
    }
    // Solo le serie di fissaggi: i giunti lasciati ai tasselli stanno in clamping.
    result.inherited=Object.fromEntries(Object.entries(inherited).filter(([,row])=>Array.isArray(row)))
    if(clamping)result.clamping={level:clamping.level,refs:clamping.refs,...(clamping.open?{open:clamping.open}:{}),...(clamping.bare?{bare:clamping.bare}:{})}
    result.fastenerOverrides=file.fastenerOverrides
    return result
  }
  return planRows(file,m)
}
function planRows(file,m){
  if(Object.values(file.fastenerOverrides||{}).some(v=>v[0]?.layout&&v[0].layout!=='near'))
    return applyLayouts(file,m,planHardware,validCut,joints(m,new Map(m.parts.map(o=>[o.id,o]))).across)
  return planHardware(file,m)
}
function planHardware(file,m){
  const q=connectorOrder(file),requested=Object.keys(connectors).filter(k=>q[k])
  const groups=[],missing=[]
  if(!requested.length&&!hasFastening(file)&&!file.fastening)return connectorPlan(groups,missing,file.fleet)
  const parts=new Map(m.parts.map(o=>[o.id,o]))
  const {across,middle,flat}=joints(m,parts)
  const occupied=new Map(m.parts.map(o=>[o.id,[...m.byPart[o.id]||[],...m.holesByPart[o.id]||[]]]))
  function add(key,holes,cam){
    const id='K'+(groups.length+1),members=[...new Set(holes.map(h=>h.part))]
    for(const [i,h] of holes.entries()){
      Object.assign(h,{key,kit:id,id:id+'.'+(i+1),other:members.filter(v=>v!==h.part).join(' + ')})
      occupied.get(h.part).push(h)
    }
    groups.push({id,key,members,holes,...(cam?{cam}:{})})
  }
  const local=file.fastening||file.fastenerOverrides?fastenerPlanner(file,m,across,groups,missing,pocket,candidate,
    (h,note)=>validCut(parts.get(h.part),h,m,occupied,note),add):null
  let clips=q.wide14
  // Prima i vincoli di fila e i passanti. Alterna le coppie, poi torna
  // sulla stessa costa a partire dall'estremità opposta.
  for(const key of ['msv32','kv32','msv','kv','fv','ev']){
    if(!q[key])continue
    const small=!['ev','fv'].includes(key)
    const valid=o=>small?o.t>=18&&o.t<=28:o.t>=30
    const choices=key==='fv'?flat:key.startsWith('msv')?middle:across
    const tracks=choices.filter(pair=>valid(pair.a)&&valid(pair.b)&&!local?.reserved(pair)).map(pair=>({pair,points:positions(pair,key,file.margin),count:0}))
    let todo=q[key],active=tracks.length
    if(m.hardwareIssues.length||m.issues.length)active=0
    while(todo&&active){
      for(const track of tracks){
        if(!todo)break
        if(track.done)continue
        const {pair,points}=track
        const needed=key==='fv'&&!track.count?2:1
        if(todo<needed){track.done=true;active--;continue}
        const trial=[]
        for(const at of points){
          const holes=candidate(pair,key,at,clips-trial.length*2)
          if(!holes.length||holes.some(h=>!validCut(parts.get(h.part),h,m,occupied)))continue
          if(trial.some(t=>Math.abs(t.at-at)<80))continue
          trial.push({at,holes})
          if(trial.length===needed)break
        }
        if(trial.length<needed){track.done=true;active--;continue}
        for(const {holes} of trial){
          add(key,holes)
          if(!small)clips=Math.max(0,clips-(key==='fv'?2:1))
          track.count++;todo--
        }
      }
    }
    if(todo){
      const reason=m.issues[0]||m.hardwareIssues[0]||(key==='fv'?'Servono almeno due kit per giunto tra tavole accostate da almeno 30 mm.':
        key==='ev'?'Servono due pannelli da almeno 30 mm e spazio libero per le due asole.':
        (key.startsWith('msv')?'Servono ripiani fissi allineati ai due lati del divisorio. ':'')+
        'Controlla spessori da 18 a 28 mm, distanze e interferenze.'+(key.endsWith('32')?' Verifica passo 32, file a 37 mm e margine dei tasselli in legno.':''))
      missing.push({key,n:todo,reason})
    }
  }
  local?.finish()
  // Una quota manuale dei tasselli che non entra più: vale la regola, ma si vede.
  for(const o of m.markIssues||[]){
    const [edge,face]=o.edge?[o.edge,o.face]:o.ref.split('|')
    const stale={stale:true,reason:edge+' ↔ '+face+' · Quota manuale non più valida. '+o.reason,detail:'Quota manuale non più valida. '+o.reason}
    const orphan=missing.find(v=>v.orphan&&v.ref===o.ref)
    if(orphan)Object.assign(orphan,stale)
    else missing.push({key:'domino',n:1,ref:o.ref,...stale})
  }
  const plan=connectorPlan(groups,missing,file.fleet)
  if(local)plan.opposites=local.opposites
  if(local?.assembly.length)plan.assembly=local.assembly
  if(local?.glued.length)plan.glued=local.glued
  if(local?.dominoOnly.length)plan.dominoOnly=local.dominoOnly
  if(file.fastening)plan.fastening=file.fastening
  if(file.fastenerOverrides)plan.fastenerOverrides={...file.fastenerOverrides}
  return plan
}

export const cutTitles=['Kit','Sistema','Pezzo','Lato','Operazione','Zero U / V','U mm','V mm','Ø mm','Apertura mm','Prof. mm / arresto','Abbinato a']
export const connectorRows=plan=>plan.cuts.map(h=>[h.id,h.system||connectors[h.key][0],h.part,h.side,h.job,h.ref,fmt(h.u),fmt(h.v),fmt(h.d),h.round?'—':fmt(h.width)+' '+h.along,h.depthText,h.other])
export const assemblyTask=o=>o.edge+' ↔ '+o.face+' · '+(o.note||'Definire e verificare il fissaggio prima della chiusura.')
export const connectorExport=plan=>[...connectorRows(plan),
  ...(plan.assembly||[]).map(o=>['IN MONTAGGIO','Fissaggio manuale',o.edge,'',assemblyTask(o),'','','','','','',o.face]),
  ...plan.missing.map(o=>['INCOMPLETO',connectorWarning(o)])]
export const connectorLabel=key=>key==='glued'?'DOMINO incollati':key==='assembly'?'Intervento in montaggio':key==='domino'?'Solo DOMINO':key==='cam34'?'Eccentrico e tirante':connectors[key][0]
export const connectorWarning=({key,n,reason,system})=>(system||connectorLabel(key))+' · '+(key==='domino'?'':n+' senza posizione. ')+reason
export const connectorText=h=>h.id+' · '+h.job+' · '+h.side+' · U '+fmt(h.u)+' / V '+fmt(h.v)+' mm ('+h.ref+') · Ø '+fmt(h.d)+(h.round?'':' × '+fmt(h.width)+' lungo '+h.along)+' · '+(h.jig||'prof. '+h.depthText+' mm')

