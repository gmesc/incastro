// Ripiani e cassa dei cassetti negli altri vani: i comandi che stanno sotto i
// campi del singolo vano, nel percorso unico. La logica è in interni-multipli.js.
import {cmd} from './scelte-ui.js'
import {otherBays,boxBays} from './interni-multipli.js'
import {drawerBays} from './decisioni.js'

const group=(label,buttons)=>'<div class="puSpread" role="group" aria-label="'+label+'"><span>'+label+'</span>'+buttons+'</div>'
// Sotto «Numero di ripiani»: gli stessi ripiani in tutti gli altri vani, o nei soli vani larghi uguali.
export function shelfSpread({q,bay}){
  const all=otherBays(q,bay,'all'),same=otherBays(q,bay,'same')
  if(!all.length)return ''
  return group('Stessi ripiani, numero e quote, anche in',cmd('shelvesMany','Tutti gli altri vani · '+all.length,'data-value="all"','layers')+
    (same.length&&same.length<all.length?cmd('shelvesMany','Vani larghi uguali · '+same.length,'data-value="same"','layers'):''))
}
// Il vano mostrato in «Costruzione dei cassetti»: quello in uso, se ha i cassetti, altrimenti il primo che li ha.
export const boxBay=(q,bay)=>drawerBays(q).includes(bay)?bay:drawerBays(q)[0]
export function boxSpread({q,bay}){
  const from=boxBay(q,bay),list=boxBays(q,from)
  return list.length?group('Stessa cassa negli altri vani',cmd('boxesMany','Stesse quote in tutti i vani con cassetti · '+(list.length+1),'','layers')):''
}
