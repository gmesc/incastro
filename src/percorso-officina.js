import {fmt} from './misure.js'
import {plinthSummary} from './rinforzi.js'
import {backCaption} from './ingombri.js'
import {esc} from './shop-dati.js'

// Le pagine di officina leggono il progetto. Ogni scelta costruttiva ha
// un solo campo, nel percorso: qui resta il rinvio.
export function pathFields(page,p,m,ui){
  if(p.family||p.builtin||p.details?.some(d=>d.id==='casters')&&page==='plinth')return ''
  const {section,act,field}=ui
  const link=(phase,step,title)=>act('pathStep',title,'edit','outline','data-fase="'+phase+'" data-passo="'+step+'"')
  const text=s=>'<p class="note">'+esc(s)+'</p>'
  switch(page){
    case 'plinth':return section('Appoggio a terra',text(p.base?plinthSummary(p):'Il mobile non ha uno zoccolo.')+link('ingombro','appoggio','Tipo e altezza')+
      (p.base?link('scocca','plinth',p.floorSides?'Traverse tra i fianchi':'Telaio dello zoccolo'):''))
    case 'joint':return section('Scelte del progetto',text((p.method==='none'?'Senza DOMINO':'DOMINO')+' · '+m.joints.length+' giunti · '+m.tenons.length+' tasselli')+
      link('giunti','joints','Tasselli e serraggio')+link('scocca','case','Cielo e fondo'))
    case 'groove':return section('Schiena',text(backCaption(p)+(p.back&&p.backMode==='groove'&&!p.smartBack?' · cava profonda '+fmt(p.groove.depth)+' mm, fresa Ø '+fmt(p.groove.bit)+' mm':''))+
      link('scocca','smart','Schiena e quote della cava'))
    case 'analysis':return section('Carico',text(fmt(p.load.kg)+' kg per ripiano · flessione massima ammessa '+fmt(p.load.limit)+' mm')+link('interni','carichi','Portata dei ripiani'))+
      section('Dati del pannello',field('load.E','Modulo elastico',p.load.E,'','MPa')+field('load.rho','Densità',p.load.rho,'','kg/m³'))
  }
  return ''
}
