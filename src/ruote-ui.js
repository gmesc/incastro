import {wheelModels,wheelOptions,wheelCode} from './ruote.js'
import {esc} from './shop-dati.js'
import {button,pick,num,grid,notice} from './strumenti-ui.js'
import {fmt} from './misure.js'

function drawing(r,fixed,brake){
  const k=146/r.total,cx=fixed?112:126,cy=154-r.diam*k/2,R=154-cy,m=cx-(fixed?0:r.offset*k),w=r.plate.width*k
  return '<svg viewBox="-35 0 260 166" aria-label="Ruota industriale · vista laterale" role="img">'+
    '<ellipse cx="'+cx+'" cy="155" rx="'+R*.85+'" ry="4" fill="#192835" opacity=".14"/>'+
    '<rect x="'+(m-w/2)+'" y="8" width="'+w+'" height="7" rx="1" fill="#485761"/>'+
    (fixed?'':'<rect x="'+(m-29)+'" y="15" width="58" height="10" rx="4" fill="#768797"/>')+
    [[R,r.color],[R*.72,'#bfc9ce'],[R*.6,'#566370'],[R*.48,'#a5b0b8']].map(([d,c])=>'<circle cx="'+cx+'" cy="'+cy+'" r="'+d+'" fill="'+c+'"/>').join('')+
    '<path d="M'+(m-25)+' '+(fixed?15:23)+'h50L'+(cx+14)+' '+cy+'q-14 28 -28 0Z" fill="#8b9ba8" stroke="#536474" stroke-width="1"/>'+
    '<circle cx="'+cx+'" cy="'+cy+'" r="9" fill="#455563"/><circle cx="'+cx+'" cy="'+cy+'" r="5" fill="#dbe0e6"/>'+
    (brake?'<rect x="'+cx+'" y="'+(cy-R*.56)+'" width="'+(R+15)+'" height="7" rx="2" fill="#414f5d"/>':'')+'</svg>'
}
export function wheelFields(s){
  const r=wheelModels[s.model]
  const selector=pick('model','Libreria ruote · portata nominale per singola ruota',s.model||'custom',wheelOptions)
  const compare='<details><summary>Confronta i 10 modelli industriali</summary>'+
    '<div class="ix-table"><table><thead><tr>'+['Serie','Rivestimento','Ø × fascia','Altezza','Piastra','kg / ruota',''].map(v=>'<th scope="col">'+v+'</th>').join('')+'</tr></thead><tbody>'+
    Object.values(wheelModels).map(a=>'<tr>'+[a.code,a.material,a.diam+' × '+a.tread,a.total,a.plate.width+' × '+a.plate.depth,a.load].map(v=>'<td>'+esc(v)+'</td>').join('')+
      '<td>'+button('pickWheel',s.model===a.key?'Scelta':'Scegli','link','data-key="'+a.key+'" aria-label="Scegli '+esc(a.code)+'"')+'</td></tr>').join('')+
    '</tbody></table></div></details>'
  const keep=pick('keep','Mantieni',s.keep,[['height','Altezza finita'],['body','Altezza cassa']])
  const brakes=[['none','Nessuno'],['front','Anteriori'],['all','Quattro']]
  if(!r)return selector+compare+grid(num('diam','Ø ruota',s.diam)+num('total','Altezza gruppo',s.total)+num('inset','Asse dai bordi',s.inset)+
    pick('brakes','Freni',s.brakes,brakes)+keep+num('bore','Ø preforo',s.bore),3)
  const p=r.plate,mixed=s.mount==='mixed',fixed=s.mount==='fixed'
  const code=mixed?'2 × '+wheelCode(r,true)+' + 2 × '+wheelCode(r,false):'4 × '+wheelCode(r,!fixed)
  const description='<div class="wh-card">'+drawing(r,fixed,s.brakes!=='none')+
    '<div><b>'+code+'</b><p>'+r.material+' · Ø '+r.diam+' × '+r.tread+' mm · altezza '+r.total+' mm</p>'+
    '<p>Piastra '+p.width+' × '+p.depth+' · interassi '+p.pitch+' × '+p.min+(p.min===p.max?'':'–'+p.max)+' · fori Ø '+p.hole+' mm</p>'+
    (fixed?'':'<p>Disassamento '+r.offset+' mm · raggio fino al battistrada '+fmt(r.offset+r.diam/2)+' mm</p>')+
    '<p>'+r.load+' kg per ruota a catalogo. Verifica anche fondo, fissaggi, carico e stabilità del mobile.</p></div></div>'
  const fields=pick('mount','Supporti',s.mount,[['swivel','4 girevoli'],['mixed','2 girevoli + 2 fisse'],['fixed','4 fisse']])+
    num('inset','Centro piastra dai bordi',s.inset)+keep+
    (fixed?'':pick('brakes','Freni indicativi',s.brakes,mixed?brakes.slice(0,2):brakes))+
    (p.min===p.max?'':num('cross','Interasse Z · 75–80',s.cross))+
    pick('drill','Fondo del mobile',s.drill,[['mark','Segna solo i centri'],['through','Fori passanti'],['pilot','Prefori ciechi']])+
    (s.drill==='mark'?'':num('bore','Ø nel pannello',s.bore))
  return selector+description+compare+grid(fields,3)+notice('Conferma gli interassi sulla piastra e verifica spazio di rotazione e freno. Il codice si riferisce alla versione base. La forcella e il pedale sono schematici.')
}
