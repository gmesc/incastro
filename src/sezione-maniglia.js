import {fmt} from './misure.js'
import {colors,plateThickness} from './profilo-presa.js'
import {gripSketch} from './tavola-prese.js'
import {esc} from './shop-dati.js'

// Sezione locale di un solo bordo. A sinistra c'è il vuoto per le dita,
// a destra il frontale. Un controfrontale continua la luce sul retro.
export function gripGuide(o){
  if(!o)return ''
  if(o.recess)return gripSketch(o)
  const g=o.operations?.find(v=>v.grip)?.grip
  if(!g)return ''
  const {depth,under,integral,through,rear,counter,finish}=g
  const label=through?'Passante':('Ritorno a 45° · '+fmt(under)+' mm')
  const note=integral?'Residuo '+fmt(o.t-depth)+' mm':counter?'Luce allineata su '+counter:'Spessore '+fmt(o.t)+' mm'
  const plate=!through&&!integral
  const bottom=plate?o.t-plateThickness:integral?depth:o.t-rear,base=22,k=Math.min(5,79/(o.t-rear))
  const edge=134,inner=edge+k*under,back=base+k*o.t,last=base+k*bottom
  const pts=[[edge,base],[edge,base+k*(depth-under)],[inner,base+k*depth]]
  if(integral)pts.push([54,last],[54,back])
  if(plate)pts.push([inner+10,last],[inner+10,back])
  pts.push([222,back],[222,base])
  const color=colors[finish]?.[1]||'#7c6140'
  const path=pts.map(q=>q.join(',')).join(' ')
  const stamp=through?'Luce libera':(integral?'Fondo ':'Fondello 2 mm · ')+(finish==='none'?'naturale':colors[finish][0])
  return '<svg class="grip-return" viewBox="0 0 360 128" role="img" aria-label="'+esc([o.id,label,note,stamp].join(' · '))+'">'+
    '<text x="10" y="14" class="mark">'+esc(o.id)+' · sezione del bordo</text>'+
    '<text x="350" y="14" text-anchor="end">'+esc(label)+'</text>'+
    '<polygon class="timber" points="'+path+'"/>'+
    (counter?'<rect x="'+inner+'" y="'+back+'" width="'+(222-inner)+'" height="'+(-rear*k)+'" class="timber"/>':'')+
    (through?'':plate?'<rect x="54" y="'+last+'" width="'+(inner+10-54)+'" height="'+(back-last)+'" fill="'+color+'"/>':
      '<path d="M54 '+last+'H'+inner+'" fill="none" stroke="'+color+'" stroke-width="3"/>')+
    '<path d="M85 28 V'+(base+depth*k-5)+'H'+(inner-9)+'l-5 -4m5 4l-5 4" class="arrow"/>'+
    (through?'':'<path d="M'+edge+' '+(base+(depth-under)*k)+'l'+under*k+' '+under*k+'" class="edge"/>')+
    '<text x="10" y="118">'+esc(stamp)+'</text><text x="350" y="118" text-anchor="end">'+esc(note)+'</text></svg>'
}
