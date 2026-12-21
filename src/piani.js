import {mats} from './finiture.js'
import {mm,productRef,readRef,insideCut,deviceNames} from './incasso.js'
import {round,fmt} from './misure.js'
import {projection} from './posa.js'

const ensure=(ok,text)=>{if(!ok)throw Error(text)}
const dec=n=>Math.round(n*10)/10
const near=(a,b)=>Math.abs(a-b)<.001
export const workTypes=['sink','tap','hob','custom','circle']
export const cutLabels={...deviceNames,custom:'Apertura libera',circle:'Foro passante / passacavi'}
export function worktopFor(units,active=0){
  const seed=units[active],bay=seed?.y===0&&seed.top<1350?seed:units.find(u=>!u.y&&u.top<1350)
  const {top:y=840,x=0,end=600,q}=bay||{}
  const unit=bay||seed
  const shell=q?q.d-projection(q):unit?.q.d||560
  return {x,y,w:round(end-x),d:round(shell+60),t:38,wall:0,mat:unit?.q.mat||'rovere',cuts:[]}
}
export function extendTop(top,units){
  const span=units.filter(u=>u.y===0&&near(top.y,u.top))
  if(!span.length)return {...top}
  const x=Math.min(...span.map(u=>u.x))
  return {...top,x,w:round(Math.max(...span.map(u=>u.end))-x),cuts:top.cuts.map(c=>({...c,x:round(c.x+top.x-x),checked:c.checked&&x===top.x&&round(Math.max(...span.map(u=>u.end))-x)===top.w}))}
}
export function cutFor(kind,top,x=top.w/2,article){
  const [w,d,r]=({sink:[440,380,10],tap:[35,35,17.5],hob:[560,490,5],circle:[60,60,30],custom:[200,100,0]})[kind]
  const cut={kind,x:dec(x),y:dec(kind==='tap'?top.d-65:top.d/2+(kind==='hob'?30:0)),w,d,r,checked:false}
  return article?applyTemplate(cut,article):cut
}
export function cutCenter(top,unit){
  const x=unit.x+unit.q.w/2-top.x
  return x>0&&x<top.w?round(x):top.w/2
}
export const circularCut=c=>c.kind==='tap'||c.kind==='circle'
export function cutForUnit(kind,top,unit,linked,article){
  const c=cutFor(kind,top,cutCenter(top,unit),article)
  if(linked&&kind!=='tap')c.y=round(top.wall+top.d-(unit.z||0)-unit.q.d/2+(kind==='hob'?30:0))
  const sink=kind==='tap'&&top.cuts.find(q=>q.kind==='sink'&&q.x===c.x)
  if(sink){
    const start=sink.y+sink.d/2
    if(top.d-start>c.d)c.y=round((start+top.d)/2)
    else c.x=Math.min(top.w-c.w/2-15,sink.x+sink.w/2+c.w/2+32)
  }
  return c
}
export function modifyCut(c,key,value){
  c[key]=value
  if(key==='w'&&circularCut(c)){c.d=value;c.r=value/2}
  if(key!=='checked')c.checked=false
}
export function applyTemplate(source,item){
  const cut={...source,checked:false}
  delete cut.ref
  if(!item)return cut
  ensure(cut.kind===item.raw.categoria_incastro,'Articolo per una lavorazione diversa.')
  return refTemplate(cut,productRef(item))
}
export function refTemplate(source,ref){
  const cut={...source,checked:false,ref:structuredClone(ref)}
  if(cut.kind==='tap'){
    if(ref.diameter){cut.w=cut.d=ref.diameter;cut.r=ref.diameter/2}
  }else{
    if(ref.cutW&&ref.cutD){cut.w=ref.cutW;cut.d=ref.cutD}
    if(ref.radius!=null)cut.r=ref.radius
  }
  return cut
}
// Distanza minima fra i rettangoli interni aumentati dei raggi. Vale anche
// fra cerchi e sagome con angoli raggiati (nessun falso incrocio agli angoli).
export function cutDistance(a,b){
  const x=Math.abs(a.x-b.x)-(a.w+b.w)/2+a.r+b.r
  const y=Math.abs(a.y-b.y)-(a.d+b.d)/2+a.r+b.r
  return round(Math.hypot(Math.max(x,0),Math.max(y,0))+Math.min(0,Math.max(x,y))-a.r-b.r)
}
export function webOf(o,c){
  return round(Math.min(c.x-c.w/2,c.y-c.d/2,o.w-c.x-c.w/2,o.d-c.y-c.d/2))
}
export function readTops(list){
  ensure(Array.isArray(list)&&list.length<=24,'Sono ammessi fino a 24 tratti di piano.')
  return list.map((a,i)=>{
    const tag='Piano '+(i+1)+' · '
    ensure(a&&Object.hasOwn(mats,a.mat)&&typeof a.mat==='string'&&Array.isArray(a.cuts)&&a.cuts.length<=32,tag+'Controlla materiale ed elenco scassi.')
    const {mat}=a
    const top={x:mm(a.x,0,60000,tag+'Origine X'),y:mm(a.y,0,5000,tag+'Quota inferiore'),w:mm(a.w,80,12000,tag+'Lunghezza'),
      d:mm(a.d,80,3000,tag+'Profondità'),t:mm(a.t,4,150,tag+'Spessore'),wall:mm(a.wall,0,5000,tag+'Distanza dal muro'),mat,cuts:[]}
    for(const c of a.cuts){
      const msg=tag+'Scasso '+(top.cuts.length+1)
      ensure(c&&workTypes.includes(c.kind)&&typeof c.checked==='boolean',msg+' non riconosciuto.')
      const {kind,checked}=c
      const cut={kind,x:mm(c.x,0,top.w,msg+' · X'),y:mm(c.y,0,top.d,msg+' · Dal fronte'),
        w:mm(c.w,1,top.w,msg+' · Larghezza'),d:mm(c.d,1,top.d,msg+' · Profondità'),r:mm(c.r,0,1500,msg+' · Raggio'),checked}
      if(c.ref)cut.ref=readRef(c.ref)
      if(['circle','tap'].includes(kind))ensure(cut.w===cut.d&&cut.w===cut.r*2,msg+' · Diametro incoerente.')
      ensure(insideCut({size:[top.w,top.t,top.d]},cut),msg+' fuori dal grezzo o raggio eccessivo.')
      for(const prev of top.cuts)ensure(cutDistance(cut,prev)>0,msg+' a contatto o sovrapposto a un altro scasso.')
      top.cuts.push(cut)
    }
    return top
  })
}
const extent=(o,j)=>o.xyz[j]+o.size[j]
const overlap=(o,q)=>o.xyz.every((v,i)=>Math.min(extent(q,i),extent(o,i))-Math.max(v,q.xyz[i])>.001)

export function supportFor(a,c,units){
  const x=round(a.x+c.x),z=round((a.wall||0)+a.d-c.y)
  return units.find(u=>near(u.top,a.y)&&x>=u.x&&x<u.end&&(u.z===undefined||z>=u.z&&z<=u.z+u.q.d))
}
export function addWorktops(tops,units,model,D,conflicts){
  const {parts,devices,fitNotes,fitIssues}=model
  const additions=[],placed=new Set()
  for(const [i,a] of tops.entries()){
    const id='PT'+(i+1),o={id,role:'worktop',kind:'H',name:'Piano di lavoro '+(i+1),a:a.w,b:a.d,t:a.t,mat:a.mat,grain:mats[a.mat][2],
      material:mats[a.mat][0],xyz:[a.x,a.y,round(a.wall-D)],size:[a.w,a.t,a.d],cutouts:[]}
    const intersected=parts.filter(q=>overlap(o,q))
    if(intersected.length)conflicts.push(id+' attraversa '+intersected.map(q=>q.id).join(', ')+'. Verifica quota e lunghezza del piano.')
    const supports=units.filter(u=>near(u.top,a.y)&&u.end>a.x&&u.x<a.x+a.w&&(u.z||0)<a.wall+a.d&&(u.z||0)+u.q.d>a.wall&&u.q.builtin?.kind!=='dishwasher')
    if(!supports.length)fitNotes.push(id+' · Nessun appoggio riconosciuto alla quota inferiore.')
    if(supports.some(u=>a.d+a.wall<round((u.z||0)+u.q.d)||a.wall>(u.z||0)))fitNotes.push(id+' · Il piano arretra rispetto ai frontali di almeno un modulo.')
    for(const [j,c] of a.cuts.entries()){
      const tag=id+'-S'+(j+1),label=cutLabels[c.kind]
      const cx=round(a.x+c.x),cz=round(extent(o,2)-c.y),ty=round(a.y+a.t)
      const under=supportFor(a,c,units)
      const target=under?.q.builtin?.kind===c.kind?under:null
      const expected=target?.q.builtin.ref
      const ref=c.ref||expected,r=ref||{}
      const row={...c,id:tag,label,...(ref?{ref}:{})}
      const issue=msg=>{
        fitIssues.push(tag+' · '+msg)
        row.issue??=msg
        row.checked=false
      }
      const note=msg=>fitNotes.push(tag+' · '+msg)
      o.cutouts.push(row)
      if(intersected.length)issue('Il piano attraversa parti della composizione.')
      if(expected&&c.ref&&expected.id!==c.ref.id)issue('La scheda della base '+under.id+' è diversa da quella dello scasso. Allinea i riferimenti. Acquisti calcolati sulla dima del piano.')
      if(under)placed.add(under.id+'-'+c.kind)
      if(!target&&['hob','sink'].includes(c.kind))note('Manca una base dedicata sotto il centro. Verifica ingombri, traverse e accesso agli impianti.')
      if(expected&&!c.ref)note('Riferimento ereditato dalla base '+under.id+'. Conferma le quote dello scasso sulla dima.')
      if(!c.checked)note('Dima '+label.toLowerCase()+' da confermare prima del taglio.')
      if(r.minBase&&(!under||under.q.w<r.minBase))issue('Richiesta una base da almeno '+fmt(r.minBase)+' mm.')
      if(r.minT>a.t||r.maxT<a.t)issue('Spessore piano incompatibile con l’articolo.')
      if(r.cutW&&c.w!==r.cutW||r.cutD&&c.d!==r.cutD||r.diameter&&r.diameter!==c.w||r.radius!=null&&c.r!==r.radius)
        issue('Quote diverse dalla scheda del prodotto. Verifica la variante o scegli la dima personalizzata.')
      if((r.w&&c.w>r.w||r.d&&c.d>r.d)&&c.kind!=='tap')issue('Lo scasso supera il bordo del prodotto.')
      if(r.onSink)note('Il lavello ha un foro Ø '+fmt(r.onSink)+' mm. Per il montaggio sul lavello non forare il piano.')
      const margins=[webOf(a,c),...a.cuts.slice(0,j).map(q=>cutDistance(q,c))]
      if(Math.min(...margins)<a.t)note('Ponte residuo '+fmt(Math.min(...margins))+' mm, inferiore allo spessore del piano. Controlla il limite del fornitore.')
      const isTap=c.kind==='tap',drop=isTap?85:Math.max(0,(r.h||(c.kind==='sink'?190:c.kind==='hob'?58:0))-a.t)
      if(drop){
        const box={xyz:[cx-c.w/2,a.y-drop,cz-c.d/2],size:[c.w,drop,c.d]}
        const hit=parts.filter(q=>overlap(box,q)&&cutDistance({x:q.xyz[0]+q.size[0]/2,y:extent(o,2)-q.xyz[2]-q.size[2]/2,w:q.size[0],d:q.size[2],r:0}, {...c,x:cx})<0)
        if(hit.length)issue('Inviluppo sotto piano in conflitto con '+hit.map(q=>q.id).join(', ')+'. Verifica la sezione effettiva.')
        const equipment=devices.filter(d=>!d.part&&overlap(d,box))
        if(equipment.length)issue('Ingombro sotto piano su '+equipment.map(d=>d.id).join(', ')+'. Controlla la sezione degli apparecchi.')
      }
      if(!['tap','sink','hob'].includes(c.kind))continue
      const w=isTap?c.w:r.w||c.w+20,d=isTap?c.d:r.d||c.d+20,h=r.h||(isTap?330:drop+a.t)
      if(webOf(a,{...c,w,d})<0)issue('Ingombro esterno oltre i bordi del piano.')
      const device={id:tag,kind:c.kind,name:r.name||label,ref,part:id,...(target?{baseId:target.id}:{}),xyz:[round(cx-w/2),isTap?ty:round(ty-h),round(cz-d/2)],size:[w,h,d],
        cut:[c.w,c.d,c.r],reach:isTap?r.d||195:0}
      for(const other of devices.filter(v=>v.part===id)){
        if(Math.min(extent(other,0),extent(device,0))>Math.max(other.xyz[0],device.xyz[0])&&Math.min(extent(other,2),extent(device,2))>Math.max(other.xyz[2],device.xyz[2])){
          issue('Le cornici o le basi si sovrappongono con '+other.id+'.')
          const prev=o.cutouts.find(r=>r.id===other.id)
          if(prev){prev.issue??='La cornice si sovrappone a '+tag+'.';prev.checked=false}
        }
      }
      devices.push(device)
    }
    additions.push(o);parts.push(o)
  }
  for(const u of units){
    const kind=u.q.builtin?.kind
    if((kind==='sink'||kind==='hob')&&!placed.has(u.id+'-'+kind))fitNotes.push(u.id+' · Aggiungi il piano e lo scasso per '+deviceNames[kind].toLowerCase()+'.')
  }
  for(const a of devices.filter(v=>v.kind==='hood')){
    const limit=a.ref?.electric
    for(const hob of devices.filter(v=>v.kind==='hob'&&extent(v,0)>a.xyz[0]&&extent(a,0)>v.xyz[0])){
      const span=round(a.xyz[1]-extent(hob,1))
      if(limit&&span<limit)fitIssues.push(a.id+' · Distanza dal piano di cottura '+fmt(span)+' mm. Scheda per elettrico '+fmt(limit)+' mm. Controlla entrambi gli apparecchi.')
      else fitNotes.push(a.id+' · Distanza dal piano di cottura '+fmt(span)+' mm. Verifica i minimi prescritti per le due varianti.')
    }
  }
  return additions
}

export function cutoutRows(model){
  return [['Pannello','Codice','Tipo','Articolo','Centro da sinistra mm','Centro dal fronte mm','Larghezza mm','Profondità mm','Raggio mm','Passante mm','Dima'],
    ...model.parts.flatMap(o=>(o.cutouts||[]).map(c=>[o.id,c.id,c.label,c.ref?.code||'',
      ...[c.x,c.y,c.w,c.d,c.r,o.t].map(fmt),c.issue?'Sospesa':c.checked?'Confermata':'Da verificare']))]
}
