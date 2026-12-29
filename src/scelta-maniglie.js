import {colors} from './profilo-presa.js'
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
  const op=o.operations?.find(d=>d.group===0&&['door','drawerFace'].includes(o.role))
  if(op&&!o.recess&&!['rod','bridge','knob','profile'].includes(op.variant)){
    const coat=colors[op.grip?.finish]?.[1]
    return op.solids.filter(v=>v.axis===2&&!v.taper&&(v.kind!=='item'||v.hi>=o.t)).map(v=>{
      const pts=v.loop.map(([a,b])=>round(x(o.xyz[0]+a))+','+round(y(o.xyz[1]+b))).join(' ')
      return '<polygon points="'+pts+'" fill="'+(v.kind==='item'?v.color:coat||(v.lo>0?'#976338':'#213e4e'))+'" stroke="#513f32" stroke-width=".6" vector-effect="non-scaling-stroke"><title>'+op.title+'</title></polygon>'
    }).join('')
  }
  const r=o.recess
  if(!r||r.inner)return ''
  return '<rect x="'+x(o.xyz[0]+r.x-r.w/2)+'" y="'+y(o.xyz[1]+r.y+r.h/2)+'" width="'+round(scale*r.w)+
    '" height="'+round(scale*r.h)+'" rx="'+round(scale*r.r)+'" fill="'+(r.through?'#283e4a':colors[r.finish||'none'][1]||'#855a36')+
    '" stroke="#553e2e" stroke-width=".6" vector-effect="non-scaling-stroke"><title>'+recessTypes[r.type]+'</title></rect>'
}

// Un tratto sul bordo indica il lato del fulcro anche senza fori o maniglia.
export function hingeEdge(o,x,y){
  if(!hinged(o))return ''
  const edge=x(o.hand==='dx'?o.xyz[0]+o.size[0]:o.xyz[0])
  return '<path d="M'+edge+' '+y(o.xyz[1]+o.size[1]*.26)+'V'+y(o.xyz[1]+o.size[1]*.74)+
    '" stroke="#036b97" stroke-width="2.2" vector-effect="non-scaling-stroke"><title>Cerniere a '+handText(o)+'</title></path>'
}
