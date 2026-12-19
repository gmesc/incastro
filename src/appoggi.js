import {fmt,round} from './mobile.js'
import {reaction,shelfLoad} from './misure.js'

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
    const onBottom=a.role==='divider'||p.bottomFit==='cover'
    const supports=onBottom?[bottom]:base
    const area=round(supports.reduce((s,b)=>s+contact(a,b,m.groove),0))
    const type=onBottom?'bottom':!base.length?'external':area>0?'plinth':'none'
    return {id:a.id,area:type==='external'?null:area,type,force:0,shelves:0}
  })
  let total=0
  for(const shelf of m.parts.filter(a=>a.role==='shelf')){
    const i=Number(shelf.id.slice(1).split('.')[0])-1
    const force=2*reaction(shelf,shelfLoad(p,shelf.id))
    total+=force
    for(const wall of [seats[i],seats[i+1]]){wall.shelves++;wall.force+=force/2}
  }
  return {seats,missing:seats.filter(o=>o.type==='none').length,total}
}

const seatName={bottom:'Sul fondo B1',plinth:'Sullo zoccolo',none:'Senza appoggio diretto',external:'Supporto esterno da definire'}
export function supportNotes(p,path){
  const notes=[]
  if(path.missing){
    notes.push('Lo zoccolo è arretrato di 20 mm e non tocca il piede dei fianchi. Verifica il trasferimento dei carichi attraverso le giunzioni. Considera un fondo intero oppure appoggi sotto i fianchi.')
  }else if(p.bottomFit==='cover'){
    notes.push('I fianchi poggiano sulla faccia del fondo. '+(p.base?'Controlla lo sbalzo del fondo rispetto allo zoccolo e il sostegno sotto i divisori.':'Verifica su cosa poggia il fondo o come viene sospeso il mobile.'))
  }else if(p.base){
    notes.push('Il contatto con lo zoccolo è parziale. Verifica l’area effettiva di appoggio e la pressione locale.')
  }else notes.push('I fianchi arrivano al bordo inferiore. L’appoggio esterno o la sospensione vanno definiti in funzione dell’installazione.')
  notes.push(p.topFit==='cover'?'Il cielo poggia sulle teste dei fianchi. Controlla gli appoggi e la stabilità laterale.':'Il cielo si collega alle facce interne dei fianchi. Verifica i giunti e gli eventuali divisori che lo sostengono.')
  return notes.join(' ')
}
export function supportTable(p,path,{multi,cell,table}){
  return '<h3>Come si scaricano i ripiani</h3><p>'+supportNotes(p,path)+'</p>'+
    '<p>Carico simmetrico più peso proprio, metà per estremità. Le forze sommano i soli ripiani su ogni montante. Le aree indicano il contatto geometrico alla base del montante, escluse le cave. Nessuna verifica di portata.</p>'+
    table(['Montante','Ripiani','Reazione totale','Alla base','Area di contatto'],multi(path.seats,o=>'<tr>'+cell('<b>'+o.id+'</b>')+
      cell(o.shelves)+cell(fmt(Math.round(o.force*10)/10)+' N')+cell('<span class="'+(o.type==='none'?'above':'')+'">'+seatName[o.type]+'</span>')+
      cell(o.area==null?'Da definire':fmt(o.area)+' mm²')+'</tr>'))
}
