import {fmt,round,floorSides,bottomMount} from './mobile.js'
import {routeBox,routesOf} from './cave.js'
import {isRear} from './retro.js'
import {reaction,shelfLoad} from './misure.js'
import {supportStats,plinthDimensions} from './rinforzi.js'

// Reazioni sui montanti dovute solo ai ripiani semplicemente appoggiati.
// Il carico puntuale è al centro, come nel calcolo di flessione. Niente
// ripartizione ipotetica sulla schiena o stima della tenuta dei fissaggi.
// Unione delle aperture sulla zona d’appoggio. Una cava arrestata
// toglie soltanto il tratto che raggiunge il piano di contatto.
function contact(a,b,g){
  const x0=Math.max(a.xyz[0],b.xyz[0]),x1=Math.min(a.xyz[0]+a.size[0],b.xyz[0]+b.size[0])
  const z0=Math.max(a.xyz[2],b.xyz[2]),z1=Math.min(a.xyz[2]+a.size[2],b.xyz[2]+b.size[2])
  if(x1<=x0||z1<=z0)return 0
  const y=a.xyz[1],area=(x1-x0)*(z1-z0)
  const cuts=[]
  for(const part of a===b?[a]:[a,b])for(const r of routesOf(part,g)){
    const {lo,hi}=routeBox(part,r)
    if(lo[1]>y+.001||hi[1]<y-.001)continue
    const x=Math.max(x0,lo[0]),end=Math.min(x1,hi[0]),z=Math.max(z0,lo[2]),stop=Math.min(z1,hi[2])
    if(x<end&&z<stop)cuts.push({x,end,z,stop})
  }
  if(!cuts.length)return area
  const edges=[...new Set(cuts.flatMap(c=>[c.x,c.end]))].sort((a,b)=>a-b)
  cuts.sort((a,b)=>a.z-b.z)
  let lost=0
  for(const [i,right] of edges.entries()){
    if(!i)continue
    let last=z0
    for(const c of cuts)if(c.x<right&&c.end>=right&&c.stop>last){
      lost+=(right-edges[i-1])*(c.stop-Math.max(last,c.z))
      last=c.stop
    }
  }
  return Math.max(0,area-lost)
}
export function loadPath(p,m){
  const base=m.parts.filter(a=>a.role==='base')
  const bottom=m.parts.find(r=>r.role==='bottom')
  const walls=m.parts.filter(a=>a.role==='side'||a.role==='divider').sort((a,b)=>a.xyz[0]-b.xyz[0])
  const seats=walls.map(a=>{
    if(a.role==='side'&&floorSides(p)){
      // Sul pavimento si perde solo la sezione della cava passante del
      // fianco. Il fondo rialzato non interseca più questo piano.
      const area=round(contact(a,a,m.groove))
      return {id:a.id,area,type:'floor',force:0,shelves:0}
    }
    if(p.rows&&a.role==='divider'&&a.xyz[1]>bottom.xyz[1]+bottom.t+.001){
      const shelf=m.parts.find(o=>o.role==='shelf'&&Math.abs(o.xyz[1]+o.t-a.xyz[1])<.001)
      return {id:a.id,area:round(contact(a,shelf,null)),type:'shelf',on:shelf.id,force:0,shelves:0}
    }
    const onBottom=a.role==='divider'||bottomMount(p)==='cover'
    const supports=onBottom?[bottom]:base
    const area=round(supports.reduce((s,b)=>s+contact(a,b,m.groove),0))
    const type=onBottom?'bottom':m.mount?'mounted':!base.length?'external':area>0?'plinth':'none'
    return {id:a.id,area:type==='external'||type==='mounted'?null:area,type,force:0,shelves:0}
  })
  let total=0
  for(const shelf of m.parts.filter(a=>a.role==='shelf')){
    const i=Number(shelf.id.slice(1).split('.')[0])-1
    const force=2*reaction(shelf,shelfLoad(p,shelf.id))
    total+=force
    const pair=p.rows?[seats[0],seats.at(-1)]:[seats[i],seats[i+1]]
    for(const wall of pair){wall.shelves++;wall.force+=force/2}
  }
  const rear=m.parts.filter(isRear).map(o=>o.id)
  return {seats,...(rear.length?{rear}:{}),missing:seats.filter(o=>o.type==='none').length,total,braces:supportStats(p,m),mount:m.mount?.mode}
}

const seatName={floor:'Sul pavimento',bottom:'Sul fondo B1',shelf:'Sul ripiano passante',plinth:'Sullo zoccolo',none:'Senza appoggio diretto',external:'Supporto esterno da definire',mounted:'Mobile sospeso'}
export function supportNotes(p,path){
  if(p.builtin?.kind==='dishwasher')return 'Vano privo di cassa. Verifica separatamente i sostegni del piano adiacenti alla lavastoviglie.'
  const notes=[]
  if(path.rear?.length)notes.push('Questo prospetto considera solo gli appoggi anteriori. Sul retro restano esclusi dal calcolo delle reazioni i pezzi '+path.rear.join(', ')+'.')
  if(p.rows)notes.push('Il calcolo considera ogni ripiano passante appoggiato ai fianchi. Verifica separatamente i carichi concentrati trasmessi dai divisori corti e la stabilità del mobile.')
  if(path.mount){
    notes.push('Mobile sospeso su '+(path.mount==='cleat'?'listelli a 45°':'binario metallico')+'. Le reazioni dei ripiani non determinano la portata degli agganci o della parete. Verifica i fissaggi e il sistema antisgancio.')
  }else if(floorSides(p)){
    notes.push('I fianchi poggiano sul pavimento. Il fondo B1 si trova tra i fianchi a '+fmt(p.base)+' mm da terra.'+
      (path.seats.length>2?' Verifica il sostegno sotto i divisori.':''))
  }else if(path.missing){
    const {left,right}=plinthDimensions(p)
    notes.push('Lo zoccolo rientra di '+fmt(left)+' mm a sinistra e '+fmt(right)+' mm a destra. Manca un appoggio diretto per almeno un fianco. Verifica il trasferimento dei carichi attraverso le giunzioni. Valuta i fianchi fino al pavimento, un fondo intero o appoggi sotto i fianchi.')
  }else if(bottomMount(p)==='cover'){
    notes.push('I fianchi poggiano sulla faccia del fondo. '+(p.base?'Controlla lo sbalzo del fondo rispetto allo zoccolo e il sostegno sotto i divisori.':'Verifica su cosa poggia il fondo o come viene sospeso il mobile.'))
  }else if(p.base){
    notes.push('Il contatto con lo zoccolo è parziale. Verifica l’area effettiva di appoggio e la pressione locale.')
  }else notes.push('I fianchi arrivano al bordo inferiore. L’appoggio esterno o la sospensione vanno definiti in funzione dell’installazione.')
  const braces=path.braces
  if(braces){
    notes.push((braces.count===1?'Un supporto interno':braces.count+' supporti interni')+' sotto B1. '+
      'Luce libera massima nello zoccolo '+fmt(braces.maxGap)+' mm. Area di contatto nominale dei soli supporti con B1 '+fmt(braces.area)+' mm².'+
      (braces.aligned.length?' Assi allineati con '+braces.aligned.join(', ')+'.':'')+
      (braces.other.length?' Senza supporto in asse · '+braces.other.join(', ')+'.':''))
  }
  notes.push(['sink','hob'].includes(p.builtin?.kind)?'In alto le traverse collegano i fianchi. Verifica gli appoggi del piano.':p.topFit==='cover'?'Il cielo poggia sulle teste dei fianchi. Controlla gli appoggi e la stabilità laterale.':'Il cielo si collega alle facce interne dei fianchi. Verifica i giunti e gli eventuali divisori che lo sostengono.')
  return notes.join(' ')
}
export function supportTable(p,path,{multi,cell,table}){
  if(!path.seats.length)return '<h3>Appoggi</h3><p>'+supportNotes(p,path)+'</p>'
  return '<h3>Come si scaricano i ripiani</h3><p>'+supportNotes(p,path)+'</p>'+
    '<p>Carico simmetrico più peso proprio, metà per estremità. Le forze sommano i soli ripiani su ogni montante. Le aree indicano il contatto geometrico alla base del montante, escluse le cave. Nessuna verifica di portata.</p>'+
    table(['Montante','Ripiani','Reazione totale','Alla base','Area di contatto'],multi(path.seats,o=>'<tr>'+cell('<b>'+o.id+'</b>')+
      cell(o.shelves)+cell(fmt(Math.round(o.force*10)/10)+' N')+cell('<span class="'+(o.type==='none'?'above':'')+'">'+seatName[o.type]+'</span>')+
      cell(o.area==null?(o.type==='mounted'?'—':'Da definire'):fmt(o.area)+' mm²')+'</tr>'))
}
