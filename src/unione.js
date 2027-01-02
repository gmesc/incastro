// Unire i moduli: diagnosi per coppia, adeguamento e anteprima ricalcolata.
// «Fianco in comune» è joinStructure, «Una cassa sola» è fuseModules.
import {readKitchen,assemble,isWall,moduleCode,shellOf} from './cucina.js'
import {modulePositions} from './composizione.js'
import {contacts,joinStructure,integrateUnit,supportedWall,hurdle,grainName} from './struttura-comune.js'
import {reasons,fuseModules,fuseGroups} from './fusione.js'
import {editFile} from './percorso-composizione.js'
import {setBaseHeight} from './rinforzi.js'
import {widthsOf,fmt} from './mobile.js'
import {mats} from './finiture.js'
import {projection,hasFront} from './posa.js'
import {backCaption} from './ingombri.js'

const copy=structuredClone
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
export const stateOf=list=>list.some(o=>o.kind==='no')?'no':list.some(o=>o.kind==='manual')?'manual':list.length?'fix':'ready'
export function stateText(list){
  const state=stateOf(list)
  if(state==='ready')return 'pronta'
  // Chi non è ammessa lo è per il primo motivo: gli altri non aggiungono nulla.
  return state==='no'?'non ammessa: '+list.find(o=>o.kind==='no').text:'manca: '+list.map(o=>o.text).join(', ')
}
export const pairName=c=>c.kind==='stack'?moduleCode(c.b)+' sopra '+moduleCode(c.a):moduleCode(c.a)+' | '+moduleCode(c.b)
const listed=codes=>codes.length>1?codes.slice(0,-1).join(', ')+' e '+codes.at(-1):codes[0]
// Vani sul retro. Con il fianco in comune i moduli restano distinti: divisori
// e ripiani dietro la schiena passano così come sono e i loro tasselli vanno
// sul montante comune. Una cassa sola invece ridisegna i vani: quelli sul
// retro di un modulo andrebbero persi o spostati, perciò lì si dice di no.
function rearHurdle(units,c){
  const who=[c.a,c.b].filter(i=>units[i]?.q.rearSide).map(moduleCode)
  return who.length?[hurdle('rearSide','no',who.join(' e ')+(who.length>1?' hanno':' ha')+' vani sul retro, che una cassa sola non conserva (tornano vuoti da Scocca › Schiena)')]:[]
}

// Una riga per ogni coppia a contatto, con lo stato delle due unioni.
// Dove la diagnosi non trova ostacoli una prova a secco dell'unione dice se
// riesce davvero: il risultato resta in memoria per gli ultimi progetti letti.
const known=new Map()
const said=e=>e.message.replace(/^Fusione · /,'').replace(/\.$/,'')
export function pairs(file){
  const key=JSON.stringify(file)
  if(known.has(key))return known.get(key)
  const units=modulePositions(file,isWall)
  const list=contacts(file).map(c=>{
    const upper=units[c.b]
    let fuse=c.kind==='side'?[...rearHurdle(units,c),...reasons(units[c.a],units[c.b])]:[hurdle('stack','no','sono uno sopra l’altro')]
    if(!fuse.length)try{fuseModules(file,c.a,c.b)}catch(e){fuse=[hurdle('build','manual',said(e))]}
    return {...c,share:c.obstacles,fuse,integrate:c.kind==='stack'&&upper.wall?supportedWall(units,upper):null}
  })
  if(list.length&&list.every(c=>!c.share.length))try{joinStructure(file)}catch(e){
    // L'ostacolo va alle coppie che il motivo nomina; se non ne nomina, a tutte.
    const named=new Set([...e.message.matchAll(/M(\d\d)/g)].map(m=>+m[1]-1)),o=hurdle('build','manual',said(e))
    const hit=n=>list.filter(c=>[c.a,c.b].filter(i=>named.has(i)).length>=n)
    const blamed=[hit(2),hit(1),list].find(l=>l.length)
    for(const c of blamed)c.share=[o]
  }
  if(known.size>7)known.delete(known.keys().next().value)
  known.set(key,list)
  return list
}
// Copia sul modulo `to` ciò che lo distingue dal riferimento `from`.
function adapt(file,from,to,keys,ctx){
  const ref=file.modules[from],entry=()=>file.modules[to]
  const edit=(key,value)=>editFile(file,to,key,value,{ctx,mode:'outer'})
  // Lo spessore cambia la sporgenza dei frontali: la profondità si allinea per ultima.
  for(const key of [...keys].sort((x,y)=>depth.includes(x)-depth.includes(y))){
    const q=entry().q
    switch(key){
      case 'out':if(ref.out)entry().out=ref.out;else delete entry().out;break
      case 'd':if(q.d!==ref.q.d)edit('d',ref.q.d);break
      case 't':if(q.t!==ref.q.t)edit('t',ref.q.t);break
      case 'mat':if(q.mat!==ref.q.mat)edit('mat',ref.q.mat);break
      case 'shellD':if(shellOf(q).d!==shellOf(ref.q).d)edit('shell.d',shellOf(ref.q).d);break
      case 'grain':if(q.grain!==ref.q.grain)edit('grain',ref.q.grain);break
      case 'base':setBaseHeight(q,ref.q.base,true);break
      default:{
        if(key==='shell'){adapt(file,from,to,['t','mat'],ctx)}
        const now=entry().q
        for(const k of [...fuseGroups[key][1],...(key==='back'?['smartBack']:[])]){
          if(ref.q[k]===undefined)delete now[k]
          else now[k]=copy(ref.q[k])
        }
      }
    }
  }
}
const depth=['d','shellD']
const fixKeys=list=>list.filter(o=>o.kind==='fix').map(o=>o.key)
function uniformed(file,ref,targets,keys,ctx){
  const next=copy(file)
  let at=ref
  try{
    for(const i of targets){at=i;adapt(next,ref,i,keys,ctx)}
    return readKitchen(next)
  }catch(e){throw Error('Uniformare '+moduleCode(at)+' a '+moduleCode(ref)+' non riesce: '+e.message)}
}
const troubles=r=>[...r.units.flatMap(u=>[...u.model.issues,...u.model.hardwareIssues||[],...u.model.fitIssues||[],...u.model.recessIssues||[]].map(t=>u.id+' · '+t)),...r.conflicts]
function fresh(before,after,ref){
  const known=new Set(troubles(before)),found=troubles(after).find(t=>!known.has(t))
  if(found)throw Error('Uniformando a '+ref+' nasce un problema: '+found)
}

// Che cosa cambia modulo per modulo, letto dai due progetti ricalcolati.
const fit=(v,out)=>v==='cover'?out+' i fianchi':'tra i fianchi'
const facts=[['larghezza',u=>u.q.w],['altezza',u=>u.q.h],['profondità',u=>u.q.d],['spessore',u=>u.q.t],['materiale',u=>mats[u.q.mat][0]],['vena',u=>grainName(u.q)],
  ['luci dei vani',u=>u.q.family||u.q.rows?null:widthsOf(u.q).map(fmt).join(' / ')+' mm'],['cielo',u=>u.q.family?null:fit(u.q.topFit,'sopra')],['fondo',u=>u.q.family?null:fit(u.q.floorSides?'between':u.q.bottomFit,'sotto')],
  ['frontali',u=>hasFront(u.q)&&!u.q.sliding?(projection(u.q)?'davanti ai fianchi':'a filo tra i fianchi'):null],['schiena',u=>u.q.family?null:backCaption(u.q)],['cava dal retro',u=>u.q.groove?.offset],
  ['zoccolo',u=>u.q.base],['fuga dei frontali',u=>u.q.gap],['sospensione',u=>u.wall?'a parete':'tolta, modulo in appoggio'],['quota da terra',u=>u.y],['da sinistra',u=>u.x],['distanza dal retro',u=>u.out||0]]
const groups=[['tinta dell’MDF',['mdfTint']],['colore del foglio',['sheetTint']],['schiena e cava',fuseGroups.back[1]],['giunzioni',fuseGroups.joints[1].filter(k=>!k.endsWith('Fit'))],['portata dei ripiani',['load']],['telaio dello zoccolo',fuseGroups.plinth[1]],['maniglie e spessore dei frontali',fuseGroups.fronts[1]]]
function unitChanges(a,b){
  const lines=[]
  for(const [label,get] of facts){
    const x=get(a),y=get(b)
    if(x==null||y==null||x===y)continue
    lines.push(typeof y==='number'?label+' '+fmt(x)+' → '+fmt(y)+' mm':label+': '+(label==='sospensione'?y:x+' → '+y))
  }
  for(const [label,keys] of groups)if(!same(keys.map(k=>a.q[k]),keys.map(k=>b.q[k]))&&!lines.some(t=>t.startsWith(label.split(' ')[0])))lines.push(label+': come l’altro modulo')
  return lines
}
function unitLines(before,after){
  const old=modulePositions(before,isWall),now=modulePositions(after,isWall)
  return old.map((u,i)=>({id:moduleCode(i),lines:unitChanges(u,now[i])})).filter(o=>o.lines.length)
}
// I piani di lavoro seguono i moduli: anche il loro taglio va dichiarato.
const topFacts=[['larghezza','w'],['profondità','d'],['spessore','t'],['da sinistra','x'],['quota da terra','y'],['distanza dal retro','wall']]
function topLines(before,after){
  const old=before.tops||[],now=after.tops||[],list=[]
  for(let i=0;i<Math.max(old.length,now.length);i++){
    const a=old[i],b=now[i],id='Piano di lavoro PT'+(i+1)
    if(!a||!b)list.push({id,lines:[a?'tolto':'aggiunto']})
    else{
      const lines=topFacts.filter(([,k])=>a[k]!==b[k]).map(([label,k])=>label+' '+fmt(a[k]||0)+' → '+fmt(b[k]||0)+' mm')
      if(!same(a.cuts||[],b.cuts||[]))lines.push('scassi e fori da ricontrollare')
      if(lines.length)list.push({id,lines})
    }
  }
  return list
}
export const changes=(before,after)=>[...unitLines(before,after),...topLines(before,after)]
// I gruppi di moduli collegati dai contatti, con ciò che in ciascuno va uniformato.
export function shareGroups(file){
  const list=contacts(file),sets=[]
  for(const c of list){
    const found=sets.filter(s=>s.has(c.a)||s.has(c.b)),one=new Set([c.a,c.b,...found.flatMap(s=>[...s])])
    sets.splice(0,sets.length,...sets.filter(s=>!found.includes(s)),one)
  }
  return sets.map(s=>({modules:[...s].sort((a,b)=>a-b),keys:[...new Set(list.filter(c=>s.has(c.a)).flatMap(c=>fixKeys(c.obstacles)))]}))
    .sort((a,b)=>a.modules[0]-b.modules[0])
}

// Le scelte per giunto rimaste senza giunto solo per effetto dell'unione (i
// fianchi diventati montante) si tolgono nello stesso passaggio, e si dice
// quante. Quelle già orfane prima restano segnalate, come nel cambio di appoggio.
const orphans=m=>(m?.connectors?.missing||[]).filter(o=>o.orphan&&o.ref).map(o=>o.ref)
function dropOrphans(plan,ctx){
  const saved=plan.file.fastenerOverrides,old=new Set(orphans(ctx?.model))
  const refs=saved?orphans(plan.result.model).filter(r=>!old.has(r)&&r in saved):[]
  if(!refs.length)return plan
  const file=copy(plan.file)
  for(const r of refs)delete file.fastenerOverrides[r]
  if(!Object.keys(file.fastenerOverrides).length)delete file.fastenerOverrides
  const next=readKitchen(file)
  return {...plan,file:next,result:assemble(next),notes:[...plan.notes,refs.length===1?'Tolta 1 scelta per singolo giunto: con il fianco in comune quel giunto non esiste più.':
    'Tolte '+refs.length+' scelte per singolo giunto: con il fianco in comune quei giunti non esistono più.']}
}
// «Fianco in comune» su tutti i contatti. Con `ref` i moduli collegati a quello
// di riferimento prendono prima le sue misure dove un contatto lo chiede. Più
// gruppi separati da uniformare vogliono un riferimento ciascuno: `ref` è allora un elenco.
export function sharePlan(file,ctx,{adjust=true,ref=-1}={}){
  const list=contacts(file)
  if(file.sharedPanels)throw Error('I moduli a contatto hanno già il fianco in comune.')
  if(!list.length)throw Error('Nessun modulo si tocca. Avvicina due moduli e porta a zero lo spazio tra loro.')
  let start=file
  const used=[]
  for(const group of shareGroups(file)){
    const from=[ref].flat().find(i=>group.modules.includes(i))
    if(from===undefined||!group.keys.length)continue
    start=uniformed(start,from,group.modules.filter(i=>i!==from),group.keys,ctx)
    used.push(from)
  }
  const refs=listed(used.map(moduleCode))
  const left=contacts(start).filter(c=>c.obstacles.length)
  if(left.length)throw Error(left.map(c=>pairName(c)+' '+stateText(c.obstacles)).join('. ')+'. Il fianco in comune vale per tutti i contatti insieme.')
  let plan
  try{plan=joinStructure(start,adjust)}
  catch(e){throw Error((start===file?'Il':'Anche uniformando a '+refs+', il')+' fianco in comune non riesce: '+e.message)}
  if(start!==file)fresh(ctx,plan.result,refs)
  plan=dropOrphans(plan,ctx)
  const codes=[...new Set(list.flatMap(c=>[c.a,c.b]))].sort((a,b)=>a-b).map(moduleCode)
  return {...plan,changes:changes(file,plan.file),
    message:'Fianco in comune fra '+listed(codes)+'. Annulla per separarli.'}
}
// «Una cassa sola» per due moduli affiancati. Con `ref` l'altro modulo prende
// prima ciò che lo distingue dal riferimento.
export function fusePlan(file,ctx,i,j,{ref=-1}={}){
  const a=Math.min(i,j),b=Math.max(i,j),pair={a,b,kind:'side'}
  const check=f=>{const units=modulePositions(f,isWall);return units[a]&&units[b]&&a!==b?[...rearHurdle(units,pair),...reasons(units[a],units[b])]:[hurdle('contact','no','scegli due moduli')]}
  const first=check(file),keys=fixKeys(first)
  let start=file
  if(ref>=0&&keys.length)start=uniformed(file,ref,[ref===a?b:a],keys,ctx)
  const left=check(start)
  if(left.length)throw Error(pairName(pair)+' '+stateText(left)+'.')
  let plan
  try{plan=fuseModules(start,a,b)}
  catch(e){
    const changes=unitLines(file,start).map(o=>o.id+' '+o.lines.join(', ')+'. ').join('')
    throw Error(changes+pairName(pair)+' in una cassa sola non riesce: '+e.message.replace(/^Fusione · /,''))
  }
  const q=plan.unit.q,lines=['nome «'+q.name+'»','misure '+[q.w,q.h,q.d].map(fmt).join(' × ')+' mm',
    q.bays.length+' vani, luci '+widthsOf(q).map(fmt).join(' / ')+' mm','un divisorio al posto dei due fianchi a contatto',...plan.transfers]
  const moved=file.modules.map((_,k)=>k).filter(k=>k>b).map(k=>moduleCode(k)+' diventa '+moduleCode(k-1))
  return {...plan,changes:[...unitLines(file,start),{id:moduleCode(a)+' + '+moduleCode(b)+' → '+moduleCode(a),lines},...(moved.length?[{id:'Numerazione',lines:moved}]:[]),...(plan.notes?.length?[{id:'Colore a mano',lines:plan.notes}]:[]),...topLines(file,plan.file)],
    message:moduleCode(a)+' e '+moduleCode(b)+' uniti in una cassa sola. Annulla per ripristinarli.'}
}
export function integratePlan(file,index){
  const next=integrateUnit(file,index)
  return {file:next,result:assemble(next),changes:changes(file,next),message:moduleCode(index)+' integrato senza sospensione. Annulla per ripristinarlo.'}
}
