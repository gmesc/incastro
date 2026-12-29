import {shaped,ledge,return45,colors,returns,coatRecess} from './profilo-presa.js'
import {makeLip,lipAccess,lipProfile} from './gola.js'
import {round,fmt} from './misure.js'
import {mm} from './incasso.js'

// Esempi di utensili, quote di disegno e riferimenti distinti. Né percorso
// utensile né numero di passate si ricavano dalla geometria del pezzo finito.
export const cutters={
  bevel:{title:'Sottosquadro 45°',size:'Profilo di progetto · utensile da verificare'},
  rim:{title:'Festool 491010',size:'Ø 19,1 · R 3 · gambo 8',
    url:'https://www.festool.it/accessori/fresare/fresa/fresa-a-raggio-concavo/491010---hw-s8-d19%2C1r3-kl'},
  slot:{title:'Festool 491087',size:'Ø 12 · tagliente 40 · gambo 12',
    url:'https://www.festool.it/accessori/fresare/fresa/fresa-per-scanalature/491087---hw-s12-d1240'},
  edge:{title:'Festool 491140',size:'Ø 22 · R 2,5 e 6 · tagliente 16 · gambo 8',
    url:'https://www.festool.it/accessori/fresare/fresa/fresa-per-impugnature/491140---hw-s8-d2216r2%2C5-plus-6'}
}
export const recessTypes={slot:'Asola passante',round:'Foro passante',pocket:'Asola con ritorno a 45°',tray:'Rettangolo con ritorno a 45°',lip:'Gola continua sul bordo'}
export const recessDefaults=(type='pocket')=>type==='lip'?{type,width:10,orient:'auto',scope:'all'}:({
  type,length:type==='round'?42:type==='tray'?168:136,width:type==='round'?42:type==='tray'?48:36,
  depth:12,edge:type==='round'||type==='slot'?68:48,shift:0,orient:'auto',scope:'all'
})
export {shaped}
export function readRecess(s){
  if(!s||typeof s.type!=='string'||!Object.hasOwn(recessTypes,s.type)||!(s.type==='lip'?['auto','horizontal','bottom']:['auto','horizontal','vertical']).includes(s.orient)||!['all','door','drawerFace'].includes(s.scope))
    throw Error('Controlla la forma e i frontali della presa fresata.')
  const {type,orient,scope}=s
  if(type==='lip')return {type,orient,scope,width:mm(s.width,8,11,'Estensione dalla costa')}
  const width=mm(s.width,24,150,'Luce di presa')
  const length=type==='round'?width:mm(s.length,width,1200,'Lunghezza della presa')
  if(shaped(s)&&s.finish!==undefined&&(!Object.hasOwn(colors,s.finish)||typeof s.finish!=='string'))throw Error('Scegli una finitura del fondo.')
  return {type,orient,scope,width,length,...(shaped(s)&&s.finish&&s.finish!=='none'?{finish:s.finish}:{}),depth:mm(s.depth,10,15.9,'Profondità della presa'),
    edge:mm(s.edge,15,1600,'Centro dal bordo libero'),shift:mm(s.shift,-2000,2000,'Scostamento dal centro')}
}
export function setRecess(q,s){
  if(!s){delete q.recess;return}
  q.handle='none'
  q.recess=readRecess(s)
}
export function checkRecess(p){
  if(p.recess===undefined)return
  if(p.family||p.handle&&p.handle!=='none')throw Error('Scegli una maniglia applicata oppure una presa fresata sul frontale.')
  readRecess(p.recess)
}
const toolIds=r=>r.type==='lip'?['edge']:r.through?['slot','rim']:['bevel','rim']
export const toolsOf=r=>toolIds(r).map(k=>cutters[k])
// Un tempo per utensile e per pezzo, comprensivo di tutte le passate.
// Il piano non stabilisce traiettorie né regolazioni della macchina.
export function gripJobs(r){
  return toolIds(r).map(key=>{
    const bit=cutters[key]
    const caption=key==='edge'?'Gola R2,5 / R6':key==='slot'?'Luce passante':key==='bevel'?'Ritorno a 45°':'Raccordo R3'
    const action=key==='rim'?(r.ease&&r.exit?'Imbocco e uscita':r.exit?'Uscita':'Imbocco'):key==='edge'?'Costa '+r.side:'Dal fronte'
    const check=r.under?'Il vano si allarga dietro il labbro di '+fmt(r.under)+' mm per lato. Verifica utensile, accesso e tenuta del labbro sul campione.':
      key==='edge'?'Confronta la sezione con la fresa reale e verifica il sottosquadro e l’accesso delle dita sul campione.':
      'Verifica profilo, guida e ingombri sul campione prima di lavorare il pezzo.'
    return {setup:'Presa · '+caption+' · '+bit.title,action,check}
  })
}
export const gripLabel=r=>r.type==='lip'?'Gola · costa '+r.side:r.inner?'Passaggio controfrontale':recessTypes[r.type]
export const gripNote=r=>r.type==='lip'?gripLabel(r)+' · lunghezza '+fmt(r.axis?r.w:r.h)+' · dalla costa '+fmt(r.width)+' · profondità 16 mm · R2,5 / R6':gripLabel(r)+' · '+[r.w,r.h].map(fmt).join(' × ')+' · '+(r.through?'passante':'prof. '+fmt(r.depth)+' mm')+
  ' · centro '+fmt(r.x)+' / '+fmt(r.y)+' mm'+(r.ease?' · imbocco R'+fmt(r.ease):r.exit?' · uscita R'+fmt(r.exit):'')+(r.under?' · sottosquadro '+fmt(r.under)+' mm per lato · fondo '+(r.finish?colors[r.finish][0]:'naturale'):r.bottom?' · fondo R'+fmt(r.bottom):'')
export const gripHead=['Presa fresata','Centro da sinistra mm','Centro dal basso mm','Luce o gola X mm','Luce o gola Y mm','Raggio pianta mm','Profondità mm','Passante','Raggio imbocco mm','Raggio uscita mm','Raggio interno mm','Utensili di riferimento','Ritorno a 45° per lato mm','Fondo della presa']
export const gripCells=r=>r?[gripLabel(r),...(r.type==='lip'?['','',fmt(r.w),fmt(r.h),'',fmt(r.depth)]:[r.x,r.y,r.w,r.h,r.r,r.depth].map(fmt)),r.through?'Sì':'No',fmt(r.ease),fmt(r.exit),fmt(r.bottom),toolsOf(r).map(q=>q.title).join(' + '),r.under?fmt(r.under):'',r.under?(r.finish?colors[r.finish][0]:'Naturale'):'']:gripHead.map(()=>'')
function validateCut(o,r,m){
  const [w,h]=o.size
  const rim=returns(r)
  const margin=round(Math.min(r.x-r.w/2,w-r.x-r.w/2,r.y-r.h/2,h-r.y-r.h/2)-rim)
  if(r.type!=='lip'&&margin<6)throw Error(o.id+' · La presa lascia meno di 6 mm al bordo. Spostala o riducila.')
  if(o.slide&&r.type!=='lip'){
    const clearance=Math.min(r.y-r.h/2,h-r.y-r.h/2)-r.ease
    if(clearance<m.sliding.a.lip)throw Error(o.id+' · Allontana la presa dai listelli delle guide.')
  }
  if(r.through&&o.t<r.ease+r.exit+1)throw Error(o.id+' · Pannello troppo sottile per raccordare entrambi i lati.')
  if(!r.through&&r.type!=='lip'&&round(o.t-r.depth)<4)throw Error(o.id+' · La presa lascerebbe meno di 4 mm di fondo. Riduci la profondità, aumenta lo spessore del frontale o scegli un’asola passante.')
  for(const h of [...m.holesByPart?.[o.id]||[],...m.byPart?.[o.id]||[],...m.connectors?.byPart?.[o.id]||[]]){
    const d=Math.max(h.d||0,h.width||0,h.flare||0)/2+2+rim
    const intersects=[0,1].every(j=>{
      const center=(j?r.y:r.x)+o.xyz[j],half=(j?r.h:r.w)/2
      const p=h.point[j],end=p+(h.axis===j?h.depth*h.sign:0)
      return Math.min(p,end)<center+half+d&&Math.max(p,end)>center-half-d
    })
    if(intersects)throw Error(o.id+' · Presa vicina alla lavorazione '+h.id+'. Sposta il centro o modifica la ferramenta.')
  }
}
function makeCut(s,o){
  if(s.type==='lip')return makeLip(s,o)
  const door=o.role==='door',[w,h]=o.size
  const vertical=s.orient==='vertical'||s.orient==='auto'&&door
  const x=round(door?(o.hand==='dx'?s.edge:w-s.edge):w/2+s.shift)
  const y=round(door?h/2+s.shift:h-s.edge)
  const through=!shaped(s),r=s.type==='tray'?Math.min(12,s.width/2):s.width/2
  return {type:s.type,w:vertical?s.width:s.length,h:vertical?s.length:s.width,x,y,r,
    depth:through?o.t:s.depth,ease:3,exit:through&&!o.drawer?3:0,bottom:0,through,
    ...(!through?{under:return45,...(s.finish?{finish:s.finish}:{})}:{})}
}
// Il controfrontale ha coordinate proprie e non può lasciare un gradino
// davanti alle dita. Un pezzo che interferisce sospende la coppia completa.
function checkAccess(m,door,r){
  if(!r.through||door.role!=='door')return
  const x=door.xyz[0]+r.x,y=door.xyz[1]+r.y,z=door.xyz[2]
  // Ricerca sul retro della luce a porta chiusa. La distanza è una
  // finestra di ispezione, non una prescrizione per la mano.
  const behind=m.parts.filter(o=>o!==door&&z>=o.xyz[2]+o.size[2]&&z-o.xyz[2]-o.size[2]<35&&
    o.xyz[0]<x+r.w/2&&o.xyz[0]+o.size[0]>x-r.w/2&&o.xyz[1]<y+r.h/2&&o.xyz[1]+o.size[1]>y-r.h/2)
  if(!behind.length)return
  const note=door.id+' · '+behind.map(o=>o.id).join(', ')+' entro 35 mm dietro l’apertura. Prova lo spazio per le dita o sposta il centro.'
  door.recessNote=note
  m.fitNotes??=[]
  m.fitNotes.push(note)
}
function assignRecess(m,o,r){
  if(o.drive)throw Error(o.id+' · Verifica gli attacchi del frontale da incasso. Presa esclusa.')
  validateCut(o,r,m)
  if(r.through&&o.drawer){
    const inner=m.parts.find(a=>a.role==='drawerInner'&&a.drawer===o.drawer)
    if(!inner)throw Error(o.id+' · Mancano le quote del controfrontale.')
    const match={...r,x:round(o.xyz[0]+r.x-inner.xyz[0]),y:round(o.xyz[1]+r.y-inner.xyz[1]),inner:true,depth:inner.t,ease:0,exit:3}
    validateCut(inner,match,m)
    inner.recess=match
  }
  o.recess=r
  coatRecess(o,r)
  if(r.type==='lip')lipAccess(m,o)
  else checkAccess(m,o,r)
}
export function localRecess(m,o,s){
  const roundHole=s.original==='round'
  const params=readRecess({...recessDefaults(s.original),orient:s.orient==='v'?'vertical':'horizontal',
    length:s.length||s.diam,width:roundHole?s.diam:s.height,depth:s.depth??12,finish:s.finish})
  assignRecess(m,o,{...makeCut(params,o),x:s.x||o.size[0]/2,y:s.y||o.size[1]/2})
}
export function planRecesses(p,m){
  if(!p.recess)return m
  const s=readRecess(p.recess)
  m.recessIssues=[]
  for(const o of m.parts){
    if(!['door','drawerFace'].includes(o.role)||s.scope!=='all'&&s.scope!==o.role)continue
    if(p.details?.some(d=>d.target.split('|').includes(o.id)&&!['vent','pegs','onDrawer','dividers','independent'].includes(d.id)))continue
    try{
      assignRecess(m,o,makeCut(s,o))
    }catch(e){
      o.recessIssue=e.message
      m.recessIssues.push(e.message)
      m.fitIssues??=[]
      m.fitIssues.push('Presa sospesa · '+e.message)
    }
  }
  return m
}

// Profilo comune a tavole, anteprime e maglia 3D. Ogni coppia descrive
// l'incremento radiale rispetto alla luce utile e la profondità dal fronte.
export function cutProfile(r,n=8){
  if(r.type==='lip')return lipProfile(r,2*n)
  const rows=[]
  const at=(d,z)=>{
    if(!rows.length||Math.abs(z-rows.at(-1)[1])>.00001)rows.push([d,z])
  }
  const arc=callback=>{for(let i=0;i<=n;i++)callback(Math.sin(i*Math.PI/2/n),Math.cos(i*Math.PI/2/n))}
  if(r.ease)arc((s,c)=>at(r.ease*(1-s),r.ease*(1-c)))
  else at(0,0)
  if(r.under){
    // L'apertura si allarga sotto il bordo. Un raccordo che stringe
    // verso il fondo darebbe solo una cavità senza appiglio.
    at(0,ledge)
    at(r.under,ledge+r.under)
    at(r.under,r.depth)
  }
  else if(r.exit)arc((s,c)=>at(r.exit*(1-c),r.depth-r.exit*(1-s)))
  else at(0,r.depth)
  return rows
}
