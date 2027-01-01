// Unire i moduli: diagnosi per coppia, adeguamento e anteprima ricalcolata.
// «Fianco in comune» è joinStructure, «Una cassa sola» è fuseModules.
import {readKitchen,assemble,isWall,moduleCode,shellOf} from './cucina.js'
import {modulePositions} from './composizione.js'
import {contacts,joinStructure,integrateUnit,supportedWall,hurdle} from './struttura-comune.js'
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

// Una riga per ogni coppia a contatto, con lo stato delle due unioni.
export function pairs(file){
  const units=modulePositions(file,isWall)
  return contacts(file).map(c=>{
    const upper=units[c.b]
    return {...c,share:c.obstacles,fuse:c.kind==='side'?reasons(units[c.a],units[c.b]):[hurdle('stack','no','sono uno sopra l’altro')],
      integrate:c.kind==='stack'&&upper.wall?supportedWall(units,upper):null}
  })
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
  if(found)throw Error('Uniformando a '+moduleCode(ref)+' nasce un problema: '+found)
}

// Che cosa cambia modulo per modulo, letto dai due progetti ricalcolati.
const fit=(v,out)=>v==='cover'?out+' i fianchi':'tra i fianchi'
const facts=[['larghezza',u=>u.q.w],['altezza',u=>u.q.h],['profondità',u=>u.q.d],['spessore',u=>u.q.t],['materiale',u=>mats[u.q.mat][0]],
  ['luci dei vani',u=>u.q.family||u.q.rows?null:widthsOf(u.q).map(fmt).join(' / ')+' mm'],['cielo',u=>u.q.family?null:fit(u.q.topFit,'sopra')],['fondo',u=>u.q.family?null:fit(u.q.floorSides?'between':u.q.bottomFit,'sotto')],
  ['frontali',u=>hasFront(u.q)&&!u.q.sliding?(projection(u.q)?'davanti ai fianchi':'a filo tra i fianchi'):null],['schiena',u=>u.q.family?null:backCaption(u.q)],['cava dal retro',u=>u.q.groove?.offset],
  ['zoccolo',u=>u.q.base],['fuga dei frontali',u=>u.q.gap],['sospensione',u=>u.wall?'a parete':'tolta, modulo in appoggio'],['quota da terra',u=>u.y],['da sinistra',u=>u.x],['distanza dal retro',u=>u.out||0]]
const groups=[['schiena e cava',fuseGroups.back[1]],['giunzioni',fuseGroups.joints[1].filter(k=>!k.endsWith('Fit'))],['portata dei ripiani',['load']],['telaio dello zoccolo',fuseGroups.plinth[1]],['maniglie e spessore dei frontali',fuseGroups.fronts[1]]]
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
export function changes(before,after){
  const old=modulePositions(before,isWall),now=modulePositions(after,isWall)
  return old.map((u,i)=>({id:moduleCode(i),lines:unitChanges(u,now[i])})).filter(o=>o.lines.length)
}

// «Fianco in comune» su tutti i contatti. Con `ref` i moduli collegati a quello
// di riferimento prendono prima le sue misure dove un contatto lo chiede.
export function sharePlan(file,ctx,{adjust=true,ref=-1}={}){
  const list=contacts(file)
  if(file.sharedPanels)throw Error('I moduli a contatto hanno già il fianco in comune.')
  if(!list.length)throw Error('Nessun modulo si tocca. Avvicina due moduli e porta a zero lo spazio tra loro.')
  let start=file
  if(ref>=0){
    const linked=new Set([ref])
    for(let grown=true;grown;){
      grown=false
      for(const c of list)if(linked.has(c.a)!==linked.has(c.b)){linked.add(c.a);linked.add(c.b);grown=true}
    }
    const keys=[...new Set(list.filter(c=>linked.has(c.a)).flatMap(c=>fixKeys(c.obstacles)))]
    if(keys.length)start=uniformed(file,ref,[...linked].filter(i=>i!==ref),keys,ctx)
  }
  const left=contacts(start).filter(c=>c.obstacles.length)
  if(left.length)throw Error(left.map(c=>pairName(c)+' '+stateText(c.obstacles)).join('. ')+'. Il fianco in comune vale per tutti i contatti insieme.')
  let plan
  try{plan=joinStructure(start,adjust)}
  catch(e){throw Error((start===file?'Il':'Anche uniformando a '+moduleCode(ref)+', il')+' fianco in comune non riesce: '+e.message)}
  if(start!==file)fresh(ctx,plan.result,ref)
  const codes=[...new Set(list.flatMap(c=>[c.a,c.b]))].sort((a,b)=>a-b).map(moduleCode)
  return {...plan,changes:changes(file,plan.file),
    message:'Fianco in comune fra '+listed(codes)+'. Annulla per separarli.'}
}
// «Una cassa sola» per due moduli affiancati. Con `ref` l'altro modulo prende
// prima ciò che lo distingue dal riferimento.
export function fusePlan(file,ctx,i,j,{ref=-1}={}){
  const a=Math.min(i,j),b=Math.max(i,j),pair={a,b,kind:'side'}
  const check=f=>{const units=modulePositions(f,isWall);return units[a]&&units[b]&&a!==b?reasons(units[a],units[b]):[hurdle('contact','no','scegli due moduli')]}
  const first=check(file),keys=fixKeys(first)
  let start=file
  if(ref>=0&&keys.length)start=uniformed(file,ref,[ref===a?b:a],keys,ctx)
  const left=check(start)
  if(left.length)throw Error(pairName(pair)+' '+stateText(left)+'.')
  let plan
  try{plan=fuseModules(start,a,b)}
  catch(e){throw Error((start===file?'':'Anche uniformando a '+moduleCode(ref)+', ')+pairName(pair)+' in una cassa sola non riesce: '+e.message.replace(/^Fusione · /,''))}
  const q=plan.unit.q,lines=['nome «'+q.name+'»','misure '+[q.w,q.h,q.d].map(fmt).join(' × ')+' mm',
    q.bays.length+' vani, luci '+widthsOf(q).map(fmt).join(' / ')+' mm','un divisorio al posto dei due fianchi a contatto']
  const moved=file.modules.map((_,k)=>k).filter(k=>k>b).map(k=>moduleCode(k)+' diventa '+moduleCode(k-1))
  return {...plan,changes:[...changes(file,start),{id:moduleCode(a)+' + '+moduleCode(b)+' → '+moduleCode(a),lines},...(moved.length?[{id:'Numerazione',lines:moved}]:[])],
    message:moduleCode(a)+' e '+moduleCode(b)+' uniti in una cassa sola. Annulla per ripristinarli.'}
}
export function integratePlan(file,index){
  const next=integrateUnit(file,index)
  return {file:next,result:assemble(next),changes:changes(file,next),message:moduleCode(index)+' integrato senza sospensione. Annulla per ripristinarlo.'}
}
