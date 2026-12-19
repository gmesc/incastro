import {newProject,fromTemplate,design,readProject,stockOf,validate,mats,fmt,round} from './mobile.js'
import {plan} from './tagli.js'
import {inventory} from './domino.js'
import {drawingBook} from './tavole.js'

// Dimensioni nominali della cassa (L × H × P). H non include lo zoccolo.
// P comprende la schiena e non comprende il frontale. Sono punti di partenza
// dimensionali, senza ipotesi di compatibilità con ferramenta industriale.
export const recipes={
  base:{label:'Base',widths:[300,400,450,500,600,800,900,1200],w:600,h:720,d:560,z:120,n:1,doors:1},
  wall:{label:'Pensile',widths:[300,400,450,500,600,800,900],w:600,h:720,d:320,z:0,n:2,doors:1},
  tall:{label:'Colonna',widths:[400,450,500,600,800],w:600,h:2040,d:560,z:120,n:4,doors:1},
  base80:{label:'Base H 800',widths:[200,300,400,600,800],w:600,h:800,d:600,z:80,n:1,doors:1},
  wall80:{label:'Pensile H 800',widths:[300,400,600,800],w:600,h:800,d:370,z:0,n:2,doors:1},
  tall200:{label:'Colonna H 2000',widths:[400,600],w:600,h:2000,d:600,z:80,n:4,doors:1},
  tall220:{label:'Colonna H 2200',widths:[400,600],w:600,h:2200,d:600,z:80,n:5,doors:1},
  custom:{label:'Su misura',widths:[],w:900,h:900,d:400,z:0,n:2,doors:0}
}
export const isWall=type=>type==='wall'||type==='wall80'
export const frontOf=p=>p.bays.some(b=>b.doors)?p.t:0
export const shellOf=p=>({w:p.w,h:round(p.h-p.base),d:round(p.d-frontOf(p))})
export function generateModule(type,current=newProject()){
  if(!Object.hasOwn(recipes,type))throw Error('Scegli un modello di partenza.')
  const r=recipes[type]
  const q=fromTemplate(0,current,type==='custom'?current.t:18)
  Object.assign(q,{name:r.label+' · '+fmt(r.w),w:r.w,h:r.h+r.z,d:r.d+(r.doors?q.t:0),base:r.z,
    mat:current.mat,grain:current.grain,backMode:'groove',back:6,bottomFit:'cover',gap:current.gap,
    method:current.method,margin:current.margin,count:current.count,load:{...current.load},
    bays:[{n:r.n,doors:r.doors,levels:[]}]})
  if(q.t<=q.groove.depth)q.groove.depth=round(q.t/2)
  return {type,space:0,q:validate(q)}
}
export const newKitchen=p=>({format:'incastro-cucina',version:1,name:'La mia cucina',level:1440,modules:[generateModule('base',p)]})
export function kitchenExample(){
  const file=newKitchen()
  file.name='Cucina lineare'
  file.modules=[['base',600],['base',800],['tall',600],['wall',600],['wall',800]].map(([type,w])=>
    configure(generateModule(type),{w,doors:w>600?2:1}))
  return file
}
export const moduleCode=i=>'M'+String(i+1).padStart(2,'0')

function validOffset(n,max){
  if(!Number.isFinite(n)||n<0||n>max||Math.abs(n*10-Math.round(n*10))>1e-6)
    throw Error('Inserisci un valore da 0 a '+max+' mm, passo 0,1.')
  return n
}
export function readKitchen(data){
  if(!data||data.format!=='incastro-cucina'||data.version!==1||typeof data.name!=='string'||!data.name.trim()||data.name.length>72||
    !Array.isArray(data.modules)||!data.modules.length||data.modules.length>24)throw Error('Composizione non valida. Sono ammessi da 1 a 24 moduli.')
  const modules=data.modules.map(entry=>{
    if(!entry||typeof entry.type!=='string'||!Object.hasOwn(recipes,entry.type))throw Error('Tipo di modulo non valido.')
    const q=readProject(entry.q)
    if(isWall(entry.type)&&q.base)throw Error('Togli lo zoccolo prima di sospendere il modulo.')
    return {type:entry.type,space:validOffset(entry.space,6000),q}
  })
  return {format:'incastro-cucina',version:1,name:data.name.trim(),level:validOffset(data.level,5000),modules}
}

// Le misure personalizzate possono riferirsi alla cassa o all'ingombro.
// L'altra terna viene ricalcolata anche quando cambia il numero di ante.
export function configure(entry,patch,mode='shell'){
  const {q,type}=entry,next=structuredClone(q),shell=shellOf(q)
  const base=patch.base??q.base
  if(isWall(type)&&base)throw Error('Un pensile non ha zoccolo.')
  if('n' in patch||'doors' in patch||'bays' in patch){
    const n=patch.n??q.bays[0].n,doors=patch.doors??q.bays[0].doors
    const count=patch.bays??q.bays.length
    if(!Number.isInteger(count)||count<1||count>6)throw Error('Scegli da 1 a 6 vani.')
    if(count!==q.bays.length)next.widths=[]
    next.bays=Array.from({length:count},(_,i)=>{
      const b=next.bays[i]||{n,doors,levels:[]}
      if('n' in patch){b.n=n;b.levels=[];delete b.loads}
      if('doors' in patch)b.doors=doors
      return b
    })
  }
  const keys=['mat','t','backMode','back','base','fixed','bottomFit','topFit','gap','method','w']
  for(const key of keys)if(key in patch)next[key]=patch[key]
  if('mat' in patch&&Object.hasOwn(mats,patch.mat))next.grain=mats[patch.mat][2]
  if(patch.backMode==='none'||patch.back===0){next.back=0;next.backMode='applied'}
  else if(patch.backMode&&!next.back)next.back=6
  if('groove' in patch)Object.assign(next.groove,patch.groove)
  if(mode==='shell'){
    next.h=round((patch.h??shell.h)+base)
    next.d=round((patch.d??shell.d)+frontOf(next))
  }else{
    next.h=patch.h??q.h;next.d=patch.d??q.d
  }
  if(q.name===recipes[type].label+' · '+fmt(q.w))next.name=recipes[type].label+' · '+fmt(next.w)
  return {type,space:validOffset(patch.space??entry.space,6000),q:validate(next)}
}

export function arrange(kitchen){
  const cursor=[0,0],units=[],conflicts=[]
  let w=0,h=0,d=0
  for(const [i,entry] of kitchen.modules.entries()){
    const {q,type,space}=entry,wall=+isWall(type)
    const x=round(cursor[wall]+space),y=wall?kitchen.level:0,id=moduleCode(i)
    const end=round(x+q.w),top=round(y+q.h)
    const model=design(q)
    for(const prev of units){
      if(Math.min(prev.end,end)>Math.max(prev.x,x)&&Math.min(prev.top,top)>Math.max(prev.y,y))
        conflicts.push(prev.id+' e '+id+' si sovrappongono. Modifica lo spazio a sinistra o la quota dei pensili.')
    }
    units.push({...entry,id,index:i,model,x,y,end,top})
    cursor[wall]=end
    w=Math.max(w,end);h=Math.max(h,top);d=Math.max(d,q.d)
  }
  return {units,conflicts,w,h,d}
}

// I riferimenti delle singole casse restano locali per le tavole. Per taglio,
// vista 3D ed OBJ si introducono prefissi stabili entro la composizione corrente.
// I dorsi sono complanari. Le profondità diverse fanno avanzare i fronti.
export function assemble(kitchen){
  const {units,w,h,d,conflicts}=arrange(kitchen)
  const parts=[],byPart={},joints=[],tenons=[],issues=[]
  for(const unit of units){
    const {model:m,q,id,x,y,index}=unit
    const shift=[x,y,round(q.d-frontOf(q)-d)]
    const translate=v=>v.map((n,i)=>round(n+shift[i]))
    const label=s=>id+'-'+s,offset=joints.length
    for(const o of m.parts){
      parts.push({...o,xyz:translate(o.xyz),id:label(o.id),module:index,mat:q.mat,channel:m.groove})
      if(m.byPart[o.id])byPart[label(o.id)]=m.byPart[o.id].map(c=>({...c,id:label(c.id),part:label(c.part),joint:c.joint+offset,point:translate(c.point)}))
    }
    for(const j of m.joints)joints.push({...j,edge:label(j.edge),face:label(j.face),peer:j.peer<0?-1:j.peer+offset})
    for(const t of m.tenons)tenons.push({...t,id:label(t.id),joint:t.joint+offset,point:translate(t.point),center:translate(t.center)})
    for(const msg of m.issues)issues.push(id+' · '+msg)
  }
  const stock=stockOf(units[0].q)
  // La quota di posa è separata dall'altezza del mobile. Una fila di soli
  // pensili viene inquadrata a partire dal suo bordo inferiore.
  const originY=Math.min(...units.map(u=>u.y))
  const view={...units[0].q,w,h:round(h-originY),d,base:0,name:kitchen.name}
  const model={parts,byPart,tenons,joints,inventory:inventory(joints),issues,D:d,rear:0,combined:true,originY}
  return {units,conflicts,issues,stock,view,model,layout:plan(parts,stock)}
}

export function batchDrawings(result){
  const pages=[]
  let n=0
  for(const {q,model,id} of result.units){
    for(const page of drawingBook(q,model)){
      const label=s=>id+'-'+s
      const refer=r=>({...r,other:label(r.other)})
      pages.push({...page,index:page.index+n,panels:result.model.parts.length,
        project:id+' · '+q.name+'    /    '+result.view.name,piece:{...page.piece,id:label(page.piece.id)},
        groups:page.groups.map(refer),lines:page.lines.map(refer)})
    }
    n+=model.parts.length
  }
  return pages
}
export function kitchenRows(result){
  const {model,layout}=result
  const sheets=new Map()
  for(const [i,s] of layout.sheets.entries())for(const c of s.items)sheets.set(c.id,[i+1,c])
  return [['Codice','Pezzo','A mm','B mm','Spessore mm','Materiale','Vena su A','Mortase','Faccia cava','Foglio','X mm','Y mm','Rotazione 90°'],
    ...model.parts.map(o=>{
      const [i,c]=sheets.get(o.id)||[]
      return [o.id,o.name,fmt(o.a),fmt(o.b),fmt(o.t),o.material,o.grain?'Sì':'Libera',model.byPart[o.id]?.length||0,o.groove?.face||'',
        i||'Fuori formato',c?fmt(c.x):'',c?fmt(c.y):'',c?(c.rotated?'Sì':'No'):'']
    })]
}
