import {round,fmt} from './misure.js'
import {plinthDefaults,plinthDimensions} from './rinforzi.js'
import {prism,rect} from './dettagli.js'
import {checkOperations} from './sedi-dettagli.js'

const grounded=a=>!a.wall&&!a.y&&a.q.base>0
const floor=a=>grounded(a)&&a.q.floorSides
const sameLine=(a,b)=>a.z===b.z&&a.q.d===b.q.d&&a.side===b.side
export const coverAlign={frame:'Segui il telaio',flush:'A filo della cassa'}
export const coverSplit={single:'Unico con scassi',split:'Diviso tra le sponde'}

// Le quote salvate restano quelle del telaio nudo. Derivare ogni volta
// la battuta evita che lo spessore si accumuli dopo un cambio di materiale.
export function withPlinth(file,a,units){
  const {q}=a,c=file.cover
  if(!grounded(a)||q.builtin?.kind==='dishwasher')return q
  const bases=units.filter(grounded),floorRow=bases.some(floor)
  const covering=c&&c.mode!=='none',flush=covering&&c.align==='flush'
  const common=file.sharedPanels?.joined&&!q.floorSides
  if(!common&&!flush&&!(covering&&floorRow))return q
  const original=q.plinth||plinthDefaults()
  const {front,rear,left,right}=plinthDimensions(q)
  const z={...original,front,rear,left,right,mode:'inset'}
  if(flush){
    z.front=c.t
    if(!floorRow&&c.mode==='all')z.rear=c.t
    if(!floorRow&&c.mode!=='front'){
      if(!bases.some(b=>b.x<a.x))z.left=c.t
      if(!bases.some(b=>b.end>a.end))z.right=c.t
    }
  }else if(covering&&floorRow)z.front=Math.max(c.t,front)
  if(common)for(const b of bases){
    if(a===b||!sameLine(a,b)||b.q.floorSides)continue
    if(b.end===round(a.x+q.t))z.left=0
    if(a.end===round(b.x+q.t))z.right=0
  }
  return {...q,plinth:z}
}

// Le estremità esterne restano integre. La fascia passante sottrae
// solo il volume necessario alle sponde interne fino al pavimento.
export function floorCover(c,bases,model,conflicts,panel){
  const pieces=[],cut=[],walls=new Set()
  const row=bases.slice().sort((a,b)=>a.x-b.x)
  for(const [i,b] of row.entries()){
    if(!floor(b)||b.side==='rear'||!sameLine(row[0],b)||b.q.base!==row[0].q.base||b.q.plinth?.rails===1||
       i&&b.x>row[i-1].end)throw Error('Per la fascia tra le sponde allinea le basi contigue, porta tutti i fianchi a terra e usa lo stesso zoccolo con traversa frontale.')
    for(const id of ['F1','F2'])walls.add(b.shared?.[id]||b.id+'-'+id)
  }
  const sides=model.parts.filter(o=>walls.has(o.id)).sort((a,b)=>a.xyz[0]-b.xyz[0])
  if(sides.length<2)throw Error('Verifica i fianchi di appoggio del coprizoccolo.')
  const H=row[0].q.base,h=round(H-c.clear),t=c.t
  const end=(o,j)=>round(o.xyz[j]+o.size[j])
  const z=Math.max(...model.parts.filter(o=>row.some(b=>o.id===b.id+'-Z1')).map(o=>end(o,2)))
  const depth=round(end(sides[0],2)-z)
  if(!Number.isFinite(z)||depth<t||sides.some(o=>end(o,2)!==end(sides[0],2)))throw Error('Allinea il fronte delle sponde e controlla la traversa Z1.')
  function span(a,b){
    const x=end(a,0),w=round(b.xyz[0]-x)
    if(w<=0)return
    const n=pieces.length+1
    const o=panel('CZ'+n,'Coprizoccolo frontale '+n,'base','P',c.mat,[x,c.clear,z],[w,h,t],c.tint)
    const crossing=model.parts.find(p=>!cut.includes(p)&&o.xyz.every((v,k)=>v<end(p,k)-.001&&p.xyz[k]<end(o,k)-.001))
    if(crossing)conflicts.push(o.id+' interferisce con '+crossing.id+'. Controlla il rientro del telaio.')
    pieces.push(o)
    model.parts.push(o)
  }
  if(c.split==='split'){
    for(let i=1;i<sides.length;i++)span(sides[i-1],sides[i])
  }else{
    for(const o of sides.slice(1,-1)){
      const op={id:'plinthSeat',title:'Scasso coprizoccolo',group:'base',tool:'router',
        note:'Angolo anteriore a terra · profondità '+fmt(depth)+' mm · altezza '+fmt(H)+' mm · passante nello spessore.',
        solids:[prism(0,0,o.t,rect(round(o.size[2]-depth),0,depth,H))]}
      o.operations=[...(o.operations||[]),op]
      cut.push(o)
      const u=row.find(b=>b.index===o.module)
      const local=u?.model.parts.find(p=>o.id===u.id+'-'+p.id)
      if(local)local.operations=o.operations
    }
    checkOperations(model,cut)
    span(sides[0],sides.at(-1))
  }
  model.fitNotes.push('Coprizoccolo · '+(pieces.length===1?'1 fascia frontale':pieces.length+' fasce frontali')+' · '+(cut.length===1?'1 scasso':cut.length+' scassi')+(cut.length?' da '+fmt(depth)+' × '+fmt(H)+' mm':'')+'.')
  return pieces
}
