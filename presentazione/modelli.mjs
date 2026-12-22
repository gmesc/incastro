// Genera le scene con gli stessi dati che si possono riaprire in Incastro.
import {newProject,readProject,design,stockOf} from '../src/mobile.js'
import {makePattern} from '../src/modelli-modulari.js'
import {readKitchen,assemble,isWall} from '../src/cucina.js'
import {defaultIsland,resizeLinked} from '../src/composizione.js'
import {assignSpace} from '../src/scelta-spazi.js'
import {setRecess,recessDefaults} from '../src/prese.js'
import {hingeDefaults} from '../src/ferramenta.js'
import {specDefaults} from '../src/compatibilita.js'
import {frontDefaults} from '../src/posa.js'
import {setSmart} from '../src/schiene-smart.js'
import {plinthDefaults} from '../src/rinforzi.js'
import {setFinish} from '../src/finiture.js'
import {plan} from '../src/tagli.js'
import {evaluate} from '../src/assistente.js'
import {simulate} from '../src/collisioni.js'

const verde='#44654e'
const aFilo=()=>({...frontDefaults(),door:'inset',drawer:'inset',shelfGap:3,between:3})
function vano(levels, hand, index=0){
  const b={n:levels.length,levels,doors:0,fronts:aFilo()}
  if(hand){
    b.doors=1
    b.hinge={...hingeDefaults(),hand,angle:90,plateHoles:[[-12,-16],[-12,16],[12,-16],[12,16]],
      spec:{...specDefaults('hinge'),name:'Cerniera interna di esempio',mount:'inset'}}
    b.zones=[{first:index,last:index,doors:1}]
  }
  return b
}
function frontali(q,tint){
  setRecess(q,{...recessDefaults('slot'),length:155,width:38,edge:68})
  const ids=design(q).parts.filter(o=>o.role==='door'||o.role==='drawerFace').map(o=>o.id)
  return readProject(setFinish(q,ids,{mat:'mdf',grain:false,tint}))
}

export function selva(){
  let p=newProject()
  Object.assign(p,{
    name:'Selva 300 · Libreria',w:3000,h:1800,d:400,t:25,frontT:19,base:90,
    mat:'betulla',back:0,gap:3,plinth:{...plinthDefaults(),mode:'flush'},baseToBottom:true,
    stock:{...p.stock,w:3050,h:1525},widths:[536,520,718,532],
    bays:[vano([740,1160],'sx'),vano([375,805,1210],'sx',2),vano([540,1160]),
      vano([375,805],'dx',2),vano([740,1160],'dx')]
  })
  p=assignSpace(p,2,0,'drawers',2)
  Object.assign(p.bays[2].drawers,{length:300,depth:320,
    spec:{...specDefaults('guide'),name:'Guida laterale di esempio',mount:'inset'}})
  setSmart(p,[{kind:'groove',layout:'auto',t:6,groove:{...p.groove,offset:28},
    cells:['1.1','2.3','3.1','4.3','5.1']}])
  return frontali(p,verde)
}

function madia(){
  const p=newProject()
  Object.assign(p,{name:'Argilla · Madia',w:1860,h:805,d:465,t:25,frontT:19,base:120,
    mat:'betulla',back:6,gap:3,bays:[vano([],'sx'),vano([290]),vano([],'dx')]})
  return frontali(p,'#ac573e')
}
export function isola(){
  const f=makePattern('bordo')
  f.name='Isola Riva · Lavello e due posti'
  // Stesso multistrato a vista dello zoccolo anche sui quattro coprizoccoli.
  Object.assign(f.cover,{mat:'betulla',tint:''})
  const [cassetti,vasca,aperto]=f.modules
  cassetti.q.w=724;vasca.q.w=900
  vasca.space=aperto.space=0
  Object.assign(aperto.q,{name:'Ripiani a giorno',w:488,bays:[{n:2,doors:0,levels:[232,460]}]})
  delete aperto.q.finishes
  delete aperto.q.recess
  for(const e of [cassetti,vasca]){
    e.q.name=e===vasca?'Sottolavello 900':'Tre cassetti'
    setRecess(e.q,{...recessDefaults('slot'),length:146,width:36,edge:60})
    const ids=design(e.q).parts.filter(x=>x.role==='drawerFace'||x.role==='door').map(x=>x.id)
    e.q=readProject(setFinish(e.q,ids,{mat:'mdf',tint:e===cassetti?'#718675':'#415d50',grain:false}))
  }
  // Il vano tecnico rimane aperto per gli impianti. Una seconda fila sottile,
  // rivolta verso le sedute, separa i libri di cucina dalla base del lavello.
  const retro=structuredClone(aperto)
  retro.side='rear'
  Object.assign(retro.q,{name:'Nicchie sul retro',w:2112,d:180,bays:[
    {n:1,doors:0,levels:[365]},{n:2,doors:0,levels:[246,490]},{n:1,doors:0,levels:[365]}]})
  f.modules.push(retro)
  f.jointGap=12
  const schema={...defaultIsland(),front:25,left:24,right:24,back:360,finishedHeight:900,pitch:860,knee:320,seat:645}
  const k=resizeLinked(f,schema,36,'betulla',isWall)
  const x=cassetti.q.w+vasca.q.w/2+schema.left
  const [sink,tap]=k.tops[0].cuts
  Object.assign(sink,{x,y:284,w:640,d:380,r:22})
  Object.assign(tap,{x,y:534})
  const file=readKitchen(k)
  const {view:p,model:m,layout:taglio,conflicts,seats}=assemble(file)
  if(seats?.count!==2||seats.clearance<schema.knee)throw Error('Controllare i due posti sul retro.')
  const issues=[...m.issues,...m.hardwareIssues,...m.fitIssues,...conflicts,...taglio.unplaced]
  if(issues.length)throw Error(file.name+' · '+issues.join(' / '))
  return {file,p,m,taglio,seats}
}
function colonna(){
  const p=newProject()
  Object.assign(p,{name:'Nido · Colonna',mat:'betulla',t:25,w:650,d:395,h:2120,base:30,
    plinth:{...plinthDefaults(),rails:1},frontT:19,bays:[vano([730,1150,1500],'dx')]})
  return frontali(p,'#ad884b')
}

function piega(latoB=false){
  let p=newProject()
  Object.assign(p,{name:'Piega '+(latoB?'B':'A')+' · Libreria angolare',
    mat:'betulla',t:25,w:latoB?1075:1790,d:360,h:latoB?1390:1800,base:35,back:0,gap:3,frontT:19,
    plinth:{...plinthDefaults(),mode:'inset',front:20,rear:20,left:20,right:20},
    widths:latoB?[555]:[433,749],
    bays:latoB?[vano([602,953],'sx'),vano([422,807],'dx')]:
      [vano([422,807,1258],'sx'),vano([473,1077]),vano([602,953,1258],'dx')]})
  if(!latoB){
    p=assignSpace(p,1,0,'drawers',2)
    Object.assign(p.bays[1].drawers,{length:250,depth:280,
      spec:{...specDefaults('guide'),name:'Guida laterale di esempio',mount:'inset'}})
  }
  // Nella nicchia centrale il muro resta visibile fra i due ripiani.
  const cells=latoB?['1.1','1.2','1.3','2.1','2.3']:
    ['1.1','1.2','1.4','2.1','2.3','3.1','3.2','3.3','3.4']
  setSmart(p,[{kind:'groove',layout:'auto',t:6,groove:{...p.groove,offset:28},cells}])
  p=frontali(p,'#365768')
  const tinta=(ids,tint)=>{p=setFinish(p,ids,{mat:'mdf',tint,grain:false})}
  const parti=design(p).parts
  tinta(parti.filter(o=>o.role==='door'&&o.bay===(latoB?1:0)).map(o=>o.id),'#6a827d')
  if(!latoB){
    const cassetti=parti.filter(o=>o.role==='drawerFace')
    tinta([cassetti[0].id],'#a65438')
    tinta([cassetti[1].id],'#ce815a')
  }
  return readProject(p)
}

// Unione a filo dei montanti, con il fianco del ritorno accostato per 25 mm.
// La pianta lascia libero un vano tecnico cieco tra le due schiene nell'angolo.
export function modelli(){
  const dati=[selva,madia,isola,colonna,piega,()=>piega(true)].map((make,index)=>{
    if(make===isola)return isola()
    const p=make(),m=design(p)
    const taglio=plan(m.parts,stockOf(p))
    const issues=[...m.issues,...m.hardwareIssues,...(m.recessIssues||[]),...taglio.unplaced]
    if(issues.length)throw Error(p.name+' · '+issues.join(' / '))
    if(index===0||index>=4){
      const {hits}=simulate(m,{steps:180})
      if(hits.some(hit=>hit.collision))throw Error('Controlla le aperture di '+p.name)
      const items=taglio.sheets.flatMap(sheet=>sheet.items)
      const placed=new Set(items.map(o=>o.id))
      if(items.length!==m.parts.length||placed.size!==items.length||m.parts.some(o=>!placed.has(o.id)))
        throw Error('Piano di taglio incompleto.')
    }
    if(index)return {p,m,taglio}
    const {cost,minutes,reason,prices,cuts,mortises,bores}=evaluate({q:p},new Map())
    if(!Number.isFinite(cost)||reason)throw Error(reason||'Stima incompleta')
    const stima={cost,minutes,prices,cuts,mortises,bores,rate:p.estimate.rate}
    return {p,m,taglio,stima}
  })
  const b=dati.pop(),a=dati.at(-1)
  const z=a.p.t-b.p.w
  a.angolo={nome:'Piega',tipo:'Libreria a L',w:a.p.w+b.p.d,h:a.p.h,d:a.p.d-z,
    a:[0,0,z,0],b:[a.p.w,0,-b.p.w,-Math.PI/2]}
  a.ritorno=b
  return dati
}
