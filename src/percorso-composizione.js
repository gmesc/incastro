import {fmt,round} from './misure.js'
import {esc} from './shop-dati.js'
import {icon} from './icons.js'
import {grid,note,extra,group,number,select,input,cmd,kv,formatCount} from './scelte-ui.js'
import {moduleCode,moduleTypes,isWall,shellOf,frontOf,configure,followStack,generateModule,assemblyFrontLinks,readKitchen} from './cucina.js'
import {modulePositions,underTop,defaultCover} from './composizione.js'
import {neighbours} from './fusione.js'
import {supportedWall} from './struttura-comune.js'
import {setFastening} from './serraggio.js'
import {camSetting,setCam} from './eccentrici.js'
import {chooseBuiltin} from './incasso.js'
import {decide,connectTop,changeIsland} from './decisioni.js'
import {editCut} from './fori-piano.js'
import {isHanging,setHanging,systems,woods} from './sospensioni.js'
import {changeFront,editableFronts} from './frontali-composizione.js'
import {spaceChoices} from './scelta-spazi.js'
import {zoneAt} from './spazi.js'
import {bayTitle} from './struttura.js'
import {frontPart} from './ferramenta.js'
import {colourOf,mats} from './finiture.js'
import {frontPlan,continuousDoors} from './posa.js'
import {doorPair} from './battuta.js'

const copy=structuredClone
const mm=v=>fmt(v)+' mm'
const dims=q=>[q.w,q.h,q.d].map(fmt).join(' × ')+' mm'
const act=(key,label,symbol='',attr='')=>'<button type="button" class="decisionCmd" data-act="'+key+'" '+attr+'>'+(symbol?icon(symbol,16):'')+esc(label)+'</button>'
const row=(...list)=>'<div class="puActions">'+list.filter(Boolean).join('')+'</div>'
export const typeName=entry=>moduleTypes[entry.type].label
export const unitTitle=(file,i)=>moduleCode(i)+' · '+(file.modules[i].q.name||typeName(file.modules[i]))
export const lockedHeight=(file,unit)=>!!file.island?.finishedHeight&&underTop(unit)
export const isWallUnit=(file,index)=>!!file.modules&&isWall(file.modules[index].type)
export const raised=(file,index)=>!!file.modules?.[index].rise
export const measureMode=q=>q.family||q.keepHeight||q.builtin?.kind==='dishwasher'?'outer':'shell'

// Un solo punto di scrittura per anteprima e conferma. Riceve una copia del
// progetto e ne restituisce la versione modificata. Per una composizione gli
// appoggi seguono la nuova altezza nella stessa operazione.
// Con i pannelli in comune queste scelte devono restare uguali: si scrivono
// insieme su tutte le casse, altrimenti ogni passo intermedio è rifiutato.
const commonKeys=/^(shell\.d|d|t|mat|grain|topFit|bottomFit|base|baseOn|floorSides|keepHeight|plinth\..+)$/
const baseKeys=/^(base|baseOn|floorSides|keepHeight|plinth\..+)$/
export function sharedTargets(file,index,key){
  const now=file.modules[index].q
  if(!file.sharedPanels||!commonKeys.test(key)||now.family||now.builtin)return [index]
  return file.modules.flatMap((a,i)=>i===index||!a.q.family&&!a.q.builtin&&(!baseKeys.test(key)||!!a.q.base===!!now.base&&!a.rise)?[i]:[])
}
// Nel riferimento Cassa la sporgenza dei frontali si aggiunge fuori: la cassa resta ferma.
export function keepShell(q,before,mode){
  if(mode!=='shell'||q.family)return
  q.d=round(before.d-frontOf(before)+frontOf(q))
}
// Gli spazi sono relativi alla fila: questa funzione li ricalcola perché ogni
// modulo indicato in `wanted` (indice → X) stia dove deve, gli altri come sono.
function placeRows(file,wanted){
  const last=new Map(),natural=modulePositions(file,isWall)
  for(const u of natural){
    const prev=last.get(u.line),shared=!!file.sharedPanels&&!!prev,x=wanted.get(u.index)
    let end=round(prev?prev.x+prev.q.w:0),place=round(end+u.space-(shared&&u.space===0?u.q.t:0))
    if(x!==undefined&&x!==place){
      const gap=round(x-end)
      if(shared&&gap===-u.q.t)file.modules[u.index].space=0
      else if(gap<0||shared&&gap===0){
        const clash=natural.find(v=>v.index!==u.index&&v.line===u.line&&v.index<u.index&&(wanted.get(v.index)??v.x)<x+u.q.w&&round((wanted.get(v.index)??v.x)+v.q.w)>x)||prev
        throw Error(moduleCode(clash.index)+' e '+moduleCode(u.index)+' si scontrano nella stessa fila. Cambia l’ordine dei moduli in Tipologia o libera lo spazio.')
      }else file.modules[u.index].space=gap
      place=x
    }
    last.set(u.line,{...u,x:place})
  }
  return file
}
const restingOn=(units,index)=>units.filter(v=>v.index!==index&&!v.wall&&v.y&&Math.abs(v.y-units[index].top)<=units[index].q.t&&v.x<units[index].end&&v.end>units[index].x)
// Un modulo che cambia fila (sospeso, a terra, sopra un altro) non sposta gli
// altri. Se il suo posto è occupato va in coda, altrimenti il cambio è rifiutato.
export function changeRow(file,old,index,x=old[index].x){
  const now=modulePositions(file,isWall),u=now[index]
  if(u.line===old[index].line)return file
  const others=new Map(old.filter(v=>v.index!==index).map(v=>[v.index,v.x]))
  const before=now.filter(v=>v.line===u.line&&v.index<index).map(v=>round(others.get(v.index)+v.q.w))
  let failure
  for(const place of [x,...(before.length?[Math.max(...before)]:[])]){
    const trial=copy(file)
    try{placeRows(trial,new Map([...others,[index,place]]));file.modules=trial.modules;return file}
    catch(e){failure||=e}
  }
  // A terra, senza pile da tenere allineate, il modulo si inserisce nella fila.
  if(!u.wall&&!u.y&&!now.some(v=>v.y&&!v.wall)){file.modules[index].space=0;return file}
  throw failure
}
// Con i pannelli in comune quota e posizione di chi sta sopra dipendono da
// spessore, altezza e larghezza delle basi: si ricalcolano insieme.
function restack(file,ctx,free=-1){
  const old=modulePositions(ctx.file,isWall),wanted=new Map()
  if(old.length!==file.modules.length)return file
  for(const u of [...old].sort((a,b)=>a.y-b.y)){
    if(!u.y||u.wall||u.index===free)continue
    const bases=old.filter(v=>v.index!==u.index&&!v.wall&&v.side===u.side&&round(v.top-v.q.t)===u.y&&v.x<u.end&&v.end>u.x)
    if(!bases.length)continue
    const seat=(list,v)=>round(list[v.index].top-list[v.index].q.t),now=modulePositions(file,isWall)
    const shift=round(Math.max(...bases.map(v=>seat(now,v)-seat(old,v))))
    if(shift)file.modules[u.index].rise=round(u.y+shift)
    const base=bases.find(v=>v.x===u.x)||bases[0]
    wanted.set(u.index,round((wanted.get(base.index)??now[base.index].x)+u.x-base.x))
  }
  return wanted.size?placeRows(file,wanted):file
}
// Moduli esattamente uno sopra l'altro: con i pannelli in comune hanno la stessa larghezza.
function pileOf(file,index){
  const units=modulePositions(file,isWall),pile=new Set([index]),same=(a,b)=>!a.wall&&!b.wall&&a.side===b.side&&a.x===b.x&&a.end===b.end
  for(let grown=true;grown;){
    grown=false
    for(const i of [...pile])for(const v of units){
      const u=units[i]
      if(pile.has(v.index)||!same(u,v)||round(u.top-u.q.t)!==v.y&&round(v.top-v.q.t)!==u.y)continue
      pile.add(v.index);grown=true
    }
  }
  return [...pile]
}
// Le finiture dei pannelli di scocca seguono la cassa, quelle dei frontali no.
function followFinish(q,before){
  for(const [id,a] of Object.entries(q.finishes||{})){
    if(/^(A|CF)\d/.test(id)||a.offer||a.mat!==before.mat)continue
    if(a.mat!==q.mat){a.mat=q.mat;a.grain=q.grain;if(!['betulla','mdf'].includes(a.mat))a.tint=''}
    else if(a.grain===before.grain)a.grain=q.grain
  }
}
// Sospendere o riportare a terra un modulo della composizione.
export function hangUnit(file,index,change){
  const old=modulePositions(file,isWall),entry=file.modules[index],was=old[index].wall
  change(entry)
  const now=isWall(entry.type)||isHanging(entry.q)
  if(now===was)return file
  if(now){
    if(file.sharedPanels)throw Error('Con i pannelli in comune il modulo resta appoggiato. Per sospenderlo serve una cassa separata.')
    const above=restingOn(old,index)
    if(above.length)throw Error(above.map(v=>moduleCode(v.index)).join(', ')+' poggia su '+moduleCode(index)+'. Spostalo prima di sospendere la base.')
    for(const k of ['rise','out','side'])delete entry[k]
  }
  return changeRow(file,old,index)
}
export function editFile(file,index,key,value,{ctx,cut,articles,bay=0,space=0,mode}={}){
  const [name,a,b]=key.split('.'),whole=!!file.modules
  const q=whole?file.modules[index].q:file
  if(name==='common'){
    if(a==='fastening')setFastening(file,value)
    else if(camSetting(a))setCam(file,a,value)
    else file[a]=value
    return file
  }
  if(!whole){if(name==='hanging')setHanging(q,a,value);else decide(q,key,value);return file}
  switch(name){
    case 'module':{
      const entry=file.modules[index]
      if(a==='type'){
        const old=modulePositions(file,isWall)
        const next={...entry,...generateModule(value,q),space:entry.space}
        if(isWall(value)||next.q.builtin)delete next.side
        if(isWall(value))delete next.out
        if(isWall(value)||next.q.base)delete next.rise
        file.modules[index]=next
        assemblyFrontLinks(file,q,index)
        const now=isWall(value)||isHanging(next.q)
        if(now&&!old[index].wall&&restingOn(old,index).length)throw Error('Un altro modulo poggia su '+moduleCode(index)+'. Spostalo prima di cambiare tipo.')
        changeRow(file,old,index)
        return loosen(now?file:follow(file,ctx,index,true),ctx)
      }
      if(a==='side'){
        const old=modulePositions(file,isWall)
        entry.side=value
        return loosen(changeRow(file,old,index),ctx)
      }
      entry[a]=value
      return loosen(a==='rise'?followStack(file,ctx,index):a==='space'&&file.sharedPanels?restack(file,ctx,index):file,ctx)
    }
    case 'linkTop':{
      const next=connectTop(file,value)
      if(!value&&!ctx.file.tops?.length)delete next.tops
      return next
    }
    case 'island':changeIsland(file,a,value);return file
    case 'cover':
      file.cover??=defaultCover('none')
      file.cover[a]=value
      // Una scelta esplicita sostituisce quella tenuta in memoria per il ritorno allo zoccolo.
      if(a==='mode')delete file.cover.wide
      return file
    case 'top':{
      const top=file.tops[+a]
      top[b]=value
      for(const c of top.cuts)c.checked=false
      return file
    }
    case 'chooseTop':case 'chooseCut':case 'kindCut':case 'productCut':case 'cut':
      editCut({file,ctx,index,cut,articles},key,value)
      return file
  }
  const width=key==='w'||key==='shell.w'
  const targets=width&&file.sharedPanels?pileOf(file,index):sharedTargets(file,index,key)
  if(targets.length>1){
    for(const i of targets){
      const part=file.modules[i],old=copy(part.q)
      if(name==='shell')file.modules[i]=configure(part,{[a]:value},'shell')
      else{decide(part.q,key,value,lockedHeight(file,ctx.units[i]));if(key!=='d'&&!width)keepShell(part.q,old,mode)}
      if(key==='mat'||key==='grain')followFinish(file.modules[i].q,old)
      assemblyFrontLinks(file,old,i)
    }
    return loosen(restack(file,ctx),ctx)
  }
  const before=copy(q),entry=file.modules[index]
  if(name==='shell')file.modules[index]=configure(entry,{[a]:value},'shell')
  else if(name==='hanging')hangUnit(file,index,part=>setHanging(part.q,a,value))
  else if(name==='device')q.builtin=chooseBuiltin(q.builtin,articles().find(o=>o.id===value))
  else if(name==='front')entry.q=changeFront(q,bay,space,a,value,!!file.sharedPanels,measureMode(q))
  else{
    decide(q,key,value,lockedHeight(file,ctx.units[index]))
    if(!['w','h','d'].includes(key))keepShell(q,before,mode)
  }
  const next=file.modules[index].q,label=typeName(entry)+' · '
  if(next.w!==before.w&&next.name===label+fmt(before.w))next.name=label+fmt(next.w)
  return settle(file,before,index,ctx)
}
const follow=(file,ctx,index,reflow)=>file.sharedPanels?restack(file,ctx):followStack(file,ctx,index,reflow)
// Dopo un comando che riscrive l'unità: riferimenti ai pezzi e appoggi.
export function settle(file,before,index,ctx){
  assemblyFrontLinks(file,before,index)
  const now=file.modules[index].q
  return loosen(isHanging(now)&&!isHanging(before)?file:follow(file,ctx,index,isHanging(before)&&!isHanging(now)),ctx)
}
// Se una base si sposta sotto il piano, la dima già verificata non vale più.
function loosen(file,ctx){
  if(!file.tops?.some(t=>t.cuts.some(c=>c.checked)))return file
  const now=modulePositions(file,isWall)
  const moved=now.length!==ctx.units.length||now.some((u,i)=>underTop(u)&&(u.end-u.x!==ctx.units[i].end-ctx.units[i].x||
    round(u.x-now[0].x)!==round(ctx.units[i].x-ctx.units[0].x)||u.type!==ctx.units[i].type))
  if(moved)for(const t of file.tops)for(const c of t.cuts)c.checked=false
  return file
}
// Riferimenti per posizione (vena) e per modulo (serraggi) dopo un riordino.
// `order` dà, per ogni nuova posizione, quella di partenza.
function renumber(file,order,gone){
  if(file.matching)file.matching.ids=file.matching.ids.flatMap(id=>{
    const found=/^M(\d+)-(.+)$/.exec(id)
    if(!found)return [id]
    const i=order.indexOf(found[1]-1)
    return i<0?[]:[moduleCode(i)+'-'+found[2]]
  })
  if(gone!==undefined&&file.fastenerOverrides){
    const mark=new RegExp('(^|[|+])U'+gone+'-')
    for(const key of Object.keys(file.fastenerOverrides))if(mark.test(key))delete file.fastenerOverrides[key]
    if(!Object.keys(file.fastenerOverrides).length)delete file.fastenerOverrides
  }
  for(const t of file.tops||[])for(const c of t.cuts)c.checked=false
}

// I comandi sull'elenco dei moduli. L'indice restituito resta sul modulo toccato.
export function arrangeModules(file,index,key,value){
  const list=file.modules,i=+value,order=list.map((_,n)=>n)
  if(['duplicateModule','addModule'].includes(key)&&list.length>=24)throw Error('Una composizione contiene fino a 24 moduli.')
  switch(key){
    case 'addModule':list.push(generateModule(value,list[0].q));return {index:list.length-1,order:[...order,-1]}
    case 'duplicateModule':{
      const next={...copy(list[i]),space:0}
      delete next.joinId
      list.splice(i+1,0,next);order.splice(i+1,0,-1)
      renumber(file,order)
      return {index:i+1,order}
    }
    case 'removeModule':{
      if(list.length<2)throw Error('La composizione deve contenere almeno un modulo.')
      const gone=list[i].joinId??i+1
      list.splice(i,1);order.splice(i,1)
      renumber(file,order,gone)
      return {index:Math.max(0,Math.min(index-(i<index?1:0),list.length-1)),order}
    }
    case 'moveModule':{
      const j=index+i
      if(!list[j])return {index,order}
      ;[list[index],list[j]]=[list[j],list[index]]
      ;[order[index],order[j]]=[order[j],order[index]]
      renumber(file,order)
      return {index:j,order}
    }
  }
  return {index,order}
}
export function placeUnit(file,index,where,ctx){
  const next=copy(file),entry=next.modules[index],old=modulePositions(file,isWall)
  if(where==='floor'){delete entry.rise;changeRow(next,old,index)}
  else{
    const prev=old[index-1]
    if(!prev||prev.wall)throw Error('Serve prima un modulo di appoggio. Sposta questo modulo dopo la sua base.')
    const rise=file.sharedPanels?round(prev.top-prev.q.t):prev.top
    Object.assign(entry,{side:prev.side||'front',rise,out:prev.out||0,space:0})
    placeRows(next,new Map(old.map(v=>[v.index,v.index===index?prev.x:v.x])))
  }
  return followStack(readKitchen(next),ctx,index,true)
}

export function moduleList({file,index,addType}){
  const full=file.modules.length>=24
  return '<ol class="puModules">'+file.modules.map((entry,i)=>{
    const on=i===index
    return '<li><button type="button" class="puModule" data-do="pickModule" data-value="'+i+'" aria-pressed="'+on+'"><b>'+moduleCode(i)+'</b><span>'+esc(entry.q.name||typeName(entry))+
      '<small>'+dims(entry.q)+(entry.side==='rear'?' · retro':'')+(isWall(entry.type)?' · pensile':entry.rise?' · a '+mm(entry.rise):'')+'</small></span></button>'+
      (on?row(cmd('moveModule','Sposta prima','data-value="-1"'+(i?'':' disabled'),'back'),cmd('moveModule','Sposta dopo','data-value="1"'+(i<file.modules.length-1?'':' disabled'),'next'),
        cmd('duplicateModule','Duplica','data-value="'+i+'"'+(full?' disabled':''),'layers'),cmd('removeModule','Rimuovi','data-value="'+i+'"'+(file.modules.length===1?' disabled':''),'close')):'')+'</li>'
  }).join('')+'</ol>'+
  note('L’ordine va da sinistra a destra, per ogni fila. Il modulo scelto resta attivo in tutte le fasi.')+
  group('Aggiungi',grid(select('addType','Tipo di modulo',addType,Object.entries(moduleTypes).map(([k,o])=>[k,o.label])))+
    row(cmd('addModule','Aggiungi modulo',full?'disabled':'','plus'),act('kPatterns','Prendi da un modello','layers')))+
  extra('Scambio con il mobile singolo',note('Il mobile singolo e la composizione hanno file e cronologie distinti.')+
    row(act('kInclude','Aggiungi il mobile singolo aperto','plus'),act('kIsolate','Apri '+moduleCode(index)+' come mobile singolo','box'),act('kReplace','Sostituisci '+moduleCode(index)+' con il mobile singolo','reset')))
}
export function moduleType({file,index}){
  const entry=file.modules[index]
  return grid(select('module.type','Tipo di modulo',entry.type,Object.entries(moduleTypes).map(([k,o])=>[k,o.label])),1)+
    note('Cambiando tipo il modulo '+moduleCode(index)+' riparte da misure, interni e frontali del nuovo tipo. Materiale e posizione restano; se passa in una fila dove il posto è occupato, va in coda. Annulla ripristina tutto.')
}
export function unitSizes({file,q,m,index,ctx,mode}){
  const locked=lockedHeight(file,ctx.units[index]),shell=mode==='shell',s=shellOf(q),v=shell?s:q
  const k=shell?'shell.':'',widths=moduleTypes[file.modules[index].type].widths||[]
  return (q.family?'':grid(select('measure','Misure riferite a',mode,[['shell','Cassa'],['outer','Ingombro totale']]),1))+
    grid(number(k+'w','Larghezza',v.w)+number(k+'h','Altezza',v.h,'mm','',locked)+number(k+'d','Profondità',v.d),3)+
    (widths.length?'<div class="puWidths" role="group" aria-label="Larghezze frequenti">'+widths.map(w=>'<button type="button" class="decisionCmd" data-do="width" data-value="'+w+'" aria-pressed="'+(w===q.w)+'">'+w+'</button>').join('')+'</div>':'')+
    (q.family?'':kv([[shell?'Ingombro del modulo':'Cassa',dims(shell?q:s)]]))+
    note(locked?'L’altezza segue la quota finita del piano PT1. Si cambia in Scocca › Piano di lavoro.':shell?'Cassa con schiena, senza zoccolo e sporgenza dei frontali.':'Ingombro con schiena, zoccolo e frontali. Piano di lavoro escluso.')
}
export function unitPosition({file,q,index,ctx}){
  const a=file.modules[index],u=ctx.units[index],code=moduleCode(index),wall=u.wall,shared=!!file.sharedPanels
  const rear=file.modules.some(o=>o.side==='rear'),prev=ctx.units[index-1]
  const above=wall?[]:ctx.units.filter(v=>v.index!==index&&!v.wall&&v.y&&Math.abs(v.y-u.top)<=u.q.t&&v.x<u.end&&v.end>u.x).map(v=>v.id)
  return grid(number('module.space','Spazio a sinistra',a.space)+
      (wall?number('common.level','Quota dei pensili da terra',file.level):
        (q.builtin?'':select('module.side','Fila',a.side||'front',[['front','Anteriore'],['rear','Posteriore, girato']]))+
        number('module.out','Distanza dal retro',a.out||0)+
        (q.base?'':number('module.rise','Quota da terra',a.rise||0))))+
    (!wall&&!q.base?row(a.rise?cmd('floorModule','Porta a terra','','down'):'',prev&&!prev.wall?cmd('stackModule','Appoggia sopra '+prev.id,'','layers'):''):'')+
    (rear&&!wall?grid(number('common.jointGap','Intercapedine fra le file',file.jointGap||0)):'')+
    kv([[code+' da sinistra',mm(u.x)],[wall?'Bordo inferiore':'Da terra',mm(u.y)],['Quota superiore',mm(u.top)]])+
    note(wall?'La quota vale per tutti i pensili.':q.base?'Per appoggiare questo modulo sopra un altro scegli prima Nessuno in Appoggio a terra.':
      'I moduli alla stessa quota si accostano da sinistra. Quelli in appoggio seguono la base sottostante.')+
    (above.length?note(above.join(', ')+' poggia su '+code+': segue la sua altezza, non gli spostamenti in pianta. Dopo aver cambiato spazio, fila o larghezza controllane la posizione.'):'')+
    (shared?note('Pannelli condivisi: con spazio 0 i moduli della stessa fila hanno un fianco in comune.'):'')
}
export function sharing({file,index,ctx}){
  const one=file.modules.length===1,near=!one&&neighbours(file,index).length
  const supports=ctx.units.filter(u=>supportedWall(ctx.units,u))
  return note(file.sharedPanels?'I moduli a contatto condividono fianchi e ripiani. Ogni pannello comune si conta una volta.':
      'Ogni modulo ha la propria cassa. Puoi mettere in comune i pannelli a contatto oppure unire due moduli in una cassa sola.')+
    row(file.sharedPanels||one?'':act('kUnify','Condividi i pannelli a contatto','layers'),
      near?act('kJoin','Unisci '+moduleCode(index)+' al modulo vicino','joint'):'',
      ...supports.map(u=>act('kIntegrate','Integra '+u.id+' senza sospensione','joint','data-unit="'+u.index+'"')))
}
// Colore e fughe del frontale scelto. Valgono per il solo vano indicato.
export const hasFrontDetails=q=>editableFronts(q)&&q.bays.some(b=>zoneAt(b,0)||b.zones?.length)
// La cappa è un pensile, ma la scelta guidata del fissaggio non accetta incassi.
export const hoodWall=({q})=>grid(select('hanging.mode','Sospensione',q.hanging?.mode||'none',systems),1)+
  (q.hanging?.mode==='rail'?row(act('kHardware','Quote e centri a muro','edit','data-bay="0" data-pensile="1"')):'')
export const cleatFields=({q})=>{
  const a=q.hanging,k='hanging.'
  return grid(select(k+'wood','Legno dei listelli',a.wood,[['auto','Come la cassa'],...woods])+number(k+'height','Altezza dei listelli',a.height)+
      number(k+'thickness','Spessore · 0 come la cassa',a.thickness)+number(k+'margin','Rientro laterale',a.margin)+number(k+'gap','Gioco della schiena',a.gap))+
    grid(input(k+'cleatPoints','Centri a muro X/Y',a.cleatPoints.map(p=>p.map(fmt).join('/')).join(' ')),1)+
    note('Centri facoltativi, fino a 8 coppie separate da spazi, per esempio 100/40 500/40. Guardando la parete: X da sinistra, Y in basso dal bordo alto del listello a muro.')
}
export function frontDetails({file,q,m,bay,space}){
  const b=q.bays[bay],j=Math.min(Math.max(0,space),b.n),z=zoneAt(b,j)
  const where=grid((q.bays.length>1?select('pickBay','Vano',bay,q.bays.map((_,i)=>[i,bayTitle(q,i)])):'')+
    (b.n?select('pickSpace','Spazio',j,spaceChoices(q,bay,false)):''))
  const leaf=m.parts.find(o=>frontPart(o)&&o.bay===bay&&o.space===(z?.first??j))
  const pair=doorPair(q,bay),meeting=pair?row(act('kMeeting',pair.across?'Ante e divisore '+pair.id:'Larghezza e fuga delle ante','ruler','data-bay="'+bay+'"')):''
  if(!z||!leaf)return where+note('Questo spazio è aperto. Scegli un’anta o i cassetti in Frontale per spazio.')
  const fit=frontPlan(q,b),flush=z.count?fit.drawer:fit.door,linked=!!(b.meeting||q.bays[bay-1]?.meeting)
  const colour=['betulla','mdf'].includes(leaf.mat||q.mat)?'<label class="decisionField puColour"><span>Colore del frontale</span><input type="color" data-decision="front.colour" data-as="string" value="'+colourOf(leaf,q)+'"></label>':''
  const gap=(k,label,v)=>number('front.'+k,label,v)
  return where+(colour||note('Il colore si sceglie sui frontali in betulla o MDF.'))+
    (flush?group('Fughe del vano',grid(gap('topGap','Sopra',fit.top)+gap('bottomGap','Sotto',fit.bottom)+(z.doors?gap('hingeGap','Lato cerniere',fit.hinge):'')+
      (linked||z.doors===2?'':gap('sideGap',z.count?'Ai lati':'Lato libero',fit.side))+
      (z.doors===2&&!continuousDoors(b,2)||z.count>1?gap('between','Tra i frontali',fit.between):''))+
      note('Con 0 vale la fuga del modulo, '+mm(q.gap)+'.')):'')+meeting
}
export const sharingValue=(file,ctx)=>file.sharedPanels?formatCount(ctx.shared?.length||0,'pannello comune','pannelli comuni'):'Casse separate'
export const placeValue=(u)=>u.wall?'Pensile a '+mm(u.y):(u.side==='rear'?'Fila posteriore':'Fila anteriore')+' · da sinistra '+mm(u.x)+(u.y?' · da terra '+mm(u.y):'')
export const canHang=(file,index,q)=>isWallUnit(file,index)||isHanging(q)
