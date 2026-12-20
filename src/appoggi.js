import {fmt,round,floorSides,bottomMount} from './mobile.js'
import {reaction,shelfLoad} from './misure.js'
import {supportStats} from './rinforzi.js'

// Reazioni sui montanti dovute solo ai ripiani semplicemente appoggiati.
// Il carico puntuale è al centro, come nel calcolo di flessione. Niente
// ripartizione ipotetica sulla schiena o stima della tenuta dei fissaggi.
const common=(a,b,k)=>Math.max(0,Math.min(a.xyz[k]+a.size[k],b.xyz[k]+b.size[k])-Math.max(a.xyz[k],b.xyz[k]))
function contact(a,b,g){
  const area=common(a,b,0)*common(a,b,2)
  if(!g||!a.groove||area<=0)return area
  // Apertura della cava sul piede del fianco e sulla faccia del fondo.
  const start=a.xyz[2]+g.offset
  const at=b.groove?{xyz:[a.xyz[0],0,start],size:[a.t,0,g.width]}:{
    xyz:[a.xyz[0]+(a.groove.face==='dx'?a.t-g.depth:0),0,start],size:[g.depth,0,g.width]}
  return Math.max(0,area-common(at,b,0)*common(at,b,2))
}
export function loadPath(p,m){
  const base=m.parts.filter(a=>a.role==='base')
  const bottom=m.parts.find(r=>r.role==='bottom')
  const walls=m.parts.filter(a=>a.role==='side'||a.role==='divider').sort((a,b)=>a.xyz[0]-b.xyz[0])
  const seats=walls.map(a=>{
    if(a.role==='side'&&floorSides(p)){
      // Sul pavimento si perde solo la sezione della cava passante del
      // fianco. Il fondo rialzato non interseca più questo piano.
      const area=round(a.t*a.size[2]-(a.groove?m.groove.depth*m.groove.width:0))
      return {id:a.id,area,type:'floor',force:0,shelves:0}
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
    for(const wall of [seats[i],seats[i+1]]){wall.shelves++;wall.force+=force/2}
  }
  return {seats,missing:seats.filter(o=>o.type==='none').length,total,braces:supportStats(p,m),mount:m.mount?.mode}
}

const seatName={floor:'Sul pavimento',bottom:'Sul fondo B1',plinth:'Sullo zoccolo',none:'Senza appoggio diretto',external:'Supporto esterno da definire',mounted:'Mobile sospeso'}
export function supportNotes(p,path){
  if(p.builtin?.kind==='dishwasher')return 'Vano privo di cassa. Verifica separatamente i sostegni del piano adiacenti alla lavastoviglie.'
  const notes=[]
  if(path.mount){
    notes.push('Mobile sospeso su '+(path.mount==='cleat'?'listelli a 45°':'binario metallico')+'. Le reazioni dei ripiani non determinano la portata degli agganci o della parete. Verifica i fissaggi e il sistema antisgancio.')
  }else if(floorSides(p)){
    notes.push('I fianchi poggiano sul pavimento. Il fondo B1 si trova tra i fianchi a '+fmt(p.base)+' mm da terra.'+
      (path.seats.length>2?' I divisori scaricano sul fondo. Verifica il sostegno sotto i divisori.':''))
  }else if(path.missing){
    notes.push('Lo zoccolo è arretrato di 20 mm e non tocca il piede dei fianchi. Verifica il trasferimento dei carichi attraverso le giunzioni. Valuta i fianchi fino al pavimento, un fondo intero o appoggi sotto i fianchi.')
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
