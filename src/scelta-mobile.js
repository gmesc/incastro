import {clearBackGroups} from './assegnazioni.js'
import {editBack,changeGroup} from './schiene-progetto.js'
import {setSmart} from './schiene-smart.js'
import {plinthDefaults} from './rinforzi.js'
import {templates,newProject,fromTemplate,dominoExample,hardwareExample,concealedExample,insetExample,readProject,design,mats} from './mobile.js'
import {reindexZones} from './zone-colore.js'
import {predefinito,storico,partMaps} from './finiture.js'
import {legTypes} from './famiglie.js'
import {volumes,createFamily} from './progetti-ui.js'
import {moduleTypes,generateModule,kitchenExample,equippedKitchen,readKitchen,assemble} from './cucina.js'
import {patterns,makePattern} from './modelli-modulari.js'
import {startRows,resizeBand,bayFrame} from './struttura.js'
import {mixedExample} from './scelta-spazi.js'
import {sideboardExample,frontExample,backComparison} from './esempi-schiena.js'
import {drawerDefaults,hingeDefaults} from './ferramenta.js'
import {toggleHeight} from './rinforzi.js'
import {isHanging} from './sospensioni.js'
import {mitreOptions} from './coste.js'
import {openCase} from './incasso.js'

export function wardrobe(current,width=1500,start=predefinito){
  const q=fromTemplate(3,current,start.t,start.mat)
  Object.assign(q,{name:'Armadio a ripiani passanti',w:width,h:2250,d:610,base:80,back:0,backMode:'applied'})
  startRows(q,2)
  q.rows.levels=[410,1710]
  resizeBand(q,0,3)
  resizeBand(q,2,2)
  return q
}
// Casi dimostrativi completi, con quote dichiarate nei file di esempio.
// Una schiena a DOMINO creata da zero parte invece senza spessore.
// Il materiale è quello storico dei file: dal catalogo passano per `asDefault`.
const documented=k=>newProject(k,{},storico)
export function mixedWardrobe(){
  const q=wardrobe(documented(),1200,storico)
  q.name='Armadio con schiena mista'
  editBack(q,'mixed')
  changeGroup(q,0,'t',19)
  changeGroup(q,1,'groove.offset',18)
  return readProject(q)
}
export function openBookcase(){
  const q=documented()
  Object.assign(q,{name:'Libreria con schiene alternate',w:1580,h:1760,d:350,base:85,plinth:{...plinthDefaults(),rails:1},
    baseToBottom:true,dividerT:[24,22],fixed:true})
  q.bays=Array.from({length:3},()=>({n:2,levels:[],doors:0}))
  q.bays[0].shelfT=[24,18]
  setSmart(q,[{kind:'domino',t:19,layout:'cells',inset:0,cells:['1.1','3.1','2.3']},
    {kind:'groove',t:6,layout:'cells',groove:{...q.groove,offset:19},cells:['2.2','1.3']}])
  return readProject(q)
}
export function largeWardrobe(){
  const q=wardrobe(documented(),2100,storico)
  q.name='Armadio con giunte sui ripiani'
  q.rows.levels=[410,1590]
  q.back=6;q.backMode='groove'
  editBack(q,'smart')
  return readProject(q)
}
export const projects=file=>file.modules?.map(m=>m.q)??[file]
// Un esempio aperto dal catalogo nasce nel materiale predefinito, come ogni
// mobile nuovo. Se con il nuovo spessore le sue quote non reggono, resta
// l'esempio com'è nel file. Piani di lavoro, schiene e spessori assegnati ai
// singoli pezzi sono scelte dell'esempio e non cambiano.
export function asDefault(file){
  try{
    const next=structuredClone(file)
    for(const q of projects(next))Object.assign(q,{t:predefinito.t,mat:predefinito.mat,grain:mats[predefinito.mat][2]})
    if(next.modules)readKitchen(next);else readProject(next)
    return next
  }catch{
    return file
  }
}
export function catalogueItems(){
  const items=[]
  const add=(family,section,id,name,create,hint='')=>items.push({family,section,id,name,create,hint})
  for(const [i,[name,note]] of volumes.entries())add('volume','Volumi','vol-'+i,name,p=>createFamily(p,'volume',i),note)
  for(const [i,[name]] of templates.entries())add('cabinet','Mobili','case-'+i,name,p=>fromTemplate(i,p))
  add('cabinet','Mobili','wardrobe','Armadio a ripiani passanti',p=>wardrobe(p,1200),'Tre file con un vano centrale a tutta larghezza.')
  for(const [k,label] of Object.entries(legTypes))add('table','Tavoli','table-'+k,label,p=>createFamily(p,'table',k))
  for(const [k,r] of Object.entries(moduleTypes))add('kitchen','Moduli singoli','unit-'+k,r.label,()=>generateModule(k).q)
  for(const {id,category,name,detail} of patterns){
    const family=category==='Tavoli'?'table':['Cucine','Isole'].includes(category)?'kitchen':'cabinet'
    add(family,'Design modulari','mod-'+id,name,p=>makePattern(id,p),detail)
  }
  for(const [id,name,create] of [
    ['wardrobe-mixed','Armadio con schiena mista',mixedWardrobe],['bookcase','Libreria con schiene alternate',openBookcase],
    ['wardrobe-large','Armadio con giunte sui ripiani',largeWardrobe],
    ['front','Madia con frontale alto',frontExample],['sideboard','Madia con S1 interna',sideboardExample],
    ['hardware','Madia con ante e cassetti',hardwareExample],['hidden','Guide a scomparsa',concealedExample],
    ['flush','Madia a filo',insetExample],['mixed','Madia a spazi misti',mixedExample],
    ['domino','Libreria DOMINO',dominoExample],['of','Libreria OF 1400',p=>({...fromTemplate(0,p),name:'Libreria OF 1400',backMode:'groove',bottomFit:'cover'})],
    ['comparison','Quattro schiene DOMINO',backComparison]
  ])add('cabinet','Esempi',id,name,p=>asDefault(create(p)))
  add('kitchen','Composizioni','line','Cucina di cinque moduli',()=>asDefault(kitchenExample()))
  add('kitchen','Composizioni','equipped','Cucina con incassi',()=>asDefault(equippedKitchen()))
  return items
}
const extendible=(q,file)=>!q.family&&!isHanging(q)&&!openCase(q.builtin)&&(q.base||!file.modules)
const variable=q=>!q.family&&!q.builtin&&!q.sliding
export const canExtend=file=>projects(file).some(q=>extendible(q,file))
export const extended=file=>canExtend(file)&&projects(file).every(q=>!extendible(q,file)||!!q.floorSides)
export const canVary=file=>projects(file).some(variable)
export function extendSides(file,value){
  const next=structuredClone(file)
  for(const q of projects(next)){
    if(!extendible(q,file))continue
    if(value&&!q.base)q.base=toggleHeight(q,true)
    q.floorSides=value
    if(q.mitres)q.mitres=q.mitres.filter(id=>mitreOptions(q).some(m=>m.key===id))
  }
  return next
}
function clearFronts(b){
  for(const key of ['zones','hinge','hand','drawers'])delete b[key]
  b.doors=0
}
function unassign(q){
  if(q.fittings)q.fittings=q.fittings.filter(r=>!r.byProfile||!['guide','hinge'].includes(r.kind))
  delete q.matching
}
// Una combinazione interviene sui frontali. Numero di ripiani, vani,
// quote e materiale rimangono quelli del modello scelto.
export function variant(file,choice){
  const next=structuredClone(file)
  let index=0
  for(const q of projects(next)){
    if(!variable(q))continue
    unassign(q)
    for(const [i,b] of q.bays.entries()){
      clearFronts(b)
      const n=(choice+4-index++%4)%4
      const frame=bayFrame(q,i),room=frame.high-frame.low
      if(n===0||room<130)continue
      if(n===1&&room>=180){
        const first=b.levels[0]||room/(b.n+1)
        b.drawers={...drawerDefaults(),count:Math.min(3,Math.max(1,Math.floor((first-25)/150)))}
        if(!b.n||room-first<280)continue
      }
      b.doors=n===3?2:1
      b.hinge={...hingeDefaults(),hand:frame.last?'dx':'sx',angle:88}
      if(b.n>0&&!b.drawers&&b.n%2&&choice%2===0&&room/(b.n+1)>240){
        b.zones=Array.from({length:b.n+1},(_,j)=>({first:j,last:j,doors:b.doors}))
      }
    }
  }
  if(next.modules)delete next.matching
  return next
}
export function shuffled(file,last=-1){
  const before=JSON.stringify(projects(file).map(q=>q.bays))
  const first=Math.floor(Math.random()*4)
  for(let i=0;i<4;i++){
    const choice=(first+i)%4
    if(last===choice)continue
    const candidate=variant(file,choice)
    if(JSON.stringify(projects(candidate).map(q=>q.bays))===before)continue
    try{
      const file=candidate.modules?readKitchen(candidate):readProject(candidate)
      const m=file.modules?assemble(file).model:design(file)
      if(!m.hardwareIssues.length&&!m.recessIssues?.length)return {file,choice}
    }catch(error){if(error instanceof TypeError)throw error}
  }
  throw Error('Nessun’altra combinazione compatibile. Regola i frontali in Progetto.')
}
// È una scelta di partenza, disponibile prima della prima conferma.
// In seguito si possono cambiare quantità, posizioni e spessori all'interno
// dello stesso schema costruttivo.
export function convertLayout(file,horizontal){
  const q=structuredClone(file)
  if(!!q.rows===horizontal)return q
  if(q.family||q.builtin)throw Error('Il modello selezionato richiede la propria struttura.')
  unassign(q)
  if(q.smartBack)clearBackGroups(q)
  delete q.corrections
  reindexZones(q,()=>null)
  for(const key of partMaps)if(q[key])for(const id of Object.keys(q[key]))if(/^(?:A|C[FDISBR]|D|R|LS|S(?!1$))\d/.test(id))delete q[key][id]
  if(q.paint&&!Object.keys(q.paint).length)delete q.paint
  if(horizontal){
    const count=q.bays.length,n=Math.max(...q.bays.map(b=>b.n))
    startRows(q,n)
    for(let i=0;i<=n;i++)resizeBand(q,i,count)
  }else{
    const n=q.rows.bands.length-1,count=Math.max(...q.rows.bands.map(b=>b.count))
    delete q.rows
    q.bays=Array.from({length:count},()=>({doors:0,n,levels:[]}))
    q.widths=[]
  }
  return q
}
