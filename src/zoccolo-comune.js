import {round,fmt} from './misure.js'
import {plinthDefaults,plinthDimensions} from './rinforzi.js'
import {prism,rect} from './dettagli.js'
import {checkOperations} from './sedi-dettagli.js'

const grounded=a=>!a.wall&&!a.y&&a.q.base>0
const floor=a=>grounded(a)&&a.q.floorSides
const sameLine=(a,b)=>a.z===b.z&&a.q.d===b.q.d&&a.side===b.side
export const coverAlign={frame:'Segui il telaio',flush:'A filo della cassa'}
export const coverSplit={single:'Unico con scassi',split:'Diviso tra i fianchi'}
// Scelte più ampie del solo fronte: con i fianchi a terra restano in memoria.
export const coverWide=['sides','all']

// Perché la fascia tra i fianchi a terra non si può posare: quale modulo e che cosa fare.
export function floorRowIssue(bases){
  const row=bases.slice().sort((a,b)=>a.x-b.x),first=row[0],mm=v=>fmt(v)+' mm'
  for(const [i,b] of row.entries()){
    const why=b.q.builtin?.kind==='dishwasher'?' è un vano lavastoviglie senza fianchi: la fascia tra i fianchi a terra non può attraversarlo. Togli il coprizoccolo o riporta le basi sullo zoccolo.':
      !floor(b)?' poggia ancora sullo zoccolo. Porta a terra i fianchi di tutte le basi o riportale tutte sullo zoccolo.':
      b.side==='rear'?' è nella fila posteriore: la fascia tra i fianchi a terra vale per una sola fila. Togli il coprizoccolo o riporta le basi sullo zoccolo.':
      !sameLine(first,b)?' non è allineato a '+first.id+'. Usa la stessa profondità e la stessa distanza dal retro.':
      b.q.base!==first.q.base?' ha l’appoggio alto '+mm(b.q.base)+', '+first.id+' '+mm(first.q.base)+'. Usa la stessa altezza.':
      b.q.plinth?.rails===1?' ha una sola traversa centrale. Per il coprizoccolo serve la traversa frontale: scegli 2 traverse.':
      i&&b.x>row[i-1].end?' è staccato da '+row[i-1].id+' di '+mm(round(b.x-row[i-1].end))+'. Accosta le basi.':''
    if(why)return 'Coprizoccolo tra i fianchi a terra · '+b.id+why
  }
}
// Sotto i 10 mm il piede rimasto sotto la fascia si spezzerebbe: lo scasso scende a terra.
export function seatSize(c,H,depth){
  const rise=c.clear>=10&&c.seat!=='ground'?c.clear:0
  return {depth,rise,height:round(H-rise)}
}
// Misura dello scasso prima di posare la fascia, dalle sole scelte. Come nel
// modello, decide la traversa frontale più avanzata fra le basi della fila.
export function seatPreview(c,bases){
  const front=c.align==='flush'?c.t:Math.min(...bases.map(q=>Math.max(c.t,plinthDimensions(q).front)))
  return seatSize(c,bases[0].base,front)
}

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
// solo il volume necessario ai fianchi interni.
export function floorCover(c,bases,model,conflicts,panel){
  const pieces=[],cut=[],walls=new Set()
  const row=bases.slice().sort((a,b)=>a.x-b.x)
  const issue=floorRowIssue(bases)
  if(issue)throw Error(issue)
  for(const b of row)for(const id of ['F1','F2'])walls.add(b.shared?.[id]||b.id+'-'+id)
  const sides=model.parts.filter(o=>walls.has(o.id)).sort((a,b)=>a.xyz[0]-b.xyz[0])
  if(sides.length<2)throw Error('Coprizoccolo tra i fianchi a terra · non trovo i due fianchi esterni. Controlla i fianchi di '+row[0].id+' e '+row.at(-1).id+'.')
  const H=row[0].q.base,h=round(H-c.clear),t=c.t
  const end=(o,j)=>round(o.xyz[j]+o.size[j])
  const z=Math.max(...model.parts.filter(o=>row.some(b=>o.id===b.id+'-Z1')).map(o=>end(o,2)))
  const depth=round(end(sides[0],2)-z)
  if(!Number.isFinite(z)||depth<t||sides.some(o=>end(o,2)!==end(sides[0],2)))throw Error('Coprizoccolo tra i fianchi a terra · i fianchi non hanno il fronte allineato o la traversa frontale Z1 è troppo avanti. Allinea le basi e arretra Z1 di almeno '+fmt(t)+' mm.')
  const seat=seatSize(c,H,depth)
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
        note:(seat.rise?'Bordo anteriore, a '+fmt(seat.rise)+' mm da terra':'Angolo anteriore a terra')+' · profondità '+fmt(depth)+' mm · altezza '+fmt(seat.height)+' mm · passante nello spessore.',
        solids:[prism(0,0,o.t,rect(round(o.size[2]-depth),seat.rise,depth,seat.height))]}
      o.operations=[...(o.operations||[]),op]
      cut.push(o)
      const u=row.find(b=>b.index===o.module)
      const local=u?.model.parts.find(p=>o.id===u.id+'-'+p.id)
      if(local)local.operations=o.operations
    }
    checkOperations(model,cut)
    span(sides[0],sides.at(-1))
  }
  model.fitNotes.push('Coprizoccolo · '+(pieces.length===1?'1 fascia frontale':pieces.length+' fasce frontali')+' · '+(cut.length===1?'1 scasso':cut.length+' scassi')+(cut.length?' da '+fmt(depth)+' × '+fmt(seat.height)+' mm'+(seat.rise?' a '+fmt(seat.rise)+' mm da terra':''):'')+'.')
  return pieces
}
