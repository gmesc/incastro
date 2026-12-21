import {handleOptions} from './maniglie.js'
import {recessTypes,recessDefaults,setRecess} from './prese.js'
import {round} from './misure.js'
import {hinged,handText} from './spazi.js'

const all=[...handleOptions,...Object.entries(recessTypes).map(([type,name])=>['recess-'+type,name])]
export const gripOptions=p=>p.builtin?handleOptions:all
export const gripChoice=p=>p.recess?'recess-'+p.recess.type:p.handle||'none'

// La presa è una lavorazione. Conserva anche quote e ambito personalizzati
// quando si cambia un'altra impostazione nello stesso editor.
export function chooseGrip(p,choice){
  if(choice===gripChoice(p)&&p.recess)return
  if(choice.startsWith('recess-')){
    setRecess(p,recessDefaults(choice.slice(7)))
  }else{
    setRecess(p,null)
    p.handle=choice
  }
}

export function gripSketchFront(o,x,y,scale){
  const r=o.recess
  if(!r||r.inner)return ''
  return '<rect x="'+x(o.xyz[0]+r.x-r.w/2)+'" y="'+y(o.xyz[1]+r.y+r.h/2)+'" width="'+round(scale*r.w)+
    '" height="'+round(scale*r.h)+'" rx="'+round(scale*r.r)+'" fill="'+(r.through?'#283e4a':'#855a36')+
    '" stroke="#553e2e" stroke-width=".6" vector-effect="non-scaling-stroke"><title>'+recessTypes[r.type]+'</title></rect>'
}

// Un tratto sul bordo indica il lato del fulcro anche senza fori o maniglia.
export function hingeEdge(o,x,y){
  if(!hinged(o))return ''
  const edge=x(o.hand==='dx'?o.xyz[0]+o.size[0]:o.xyz[0])
  return '<path d="M'+edge+' '+y(o.xyz[1]+o.size[1]*.26)+'V'+y(o.xyz[1]+o.size[1]*.74)+
    '" stroke="#036b97" stroke-width="2.2" vector-effect="non-scaling-stroke"><title>Cerniere a '+handText(o)+'</title></path>'
}
