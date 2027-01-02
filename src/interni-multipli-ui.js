// Ripiani, cassa dei cassetti e separatori su più vani: i comandi che stanno sotto i
// campi del singolo vano, nel percorso unico. La logica è in interni-multipli.js.
import {cmd} from './scelte-ui.js'
import {otherBays,boxBays,freeSpaces} from './interni-multipli.js'
import {drawerBays} from './decisioni.js'

// Un elemento tutto suo: quando il pannello si aggiorna sul posto la riga viene sostituita intera,
// e il pulsante appena premuto non diventa un altro comando mentre il clic è ancora in corso.
const group=(label,buttons)=>'<section class="puSpread" role="group" aria-label="'+label+'"><span>'+label+'</span>'+buttons+'</section>'
// Nelle composizioni (`combined`) i comandi toccano solo il modulo in uso, e lo dicono prima della conferma.
const inUnit=combined=>combined?' del modulo':''
// Sotto «Numero di ripiani»: gli stessi ripiani in tutti gli altri vani, o nei soli vani larghi uguali.
export function shelfSpread({q,bay,combined}){
  const all=otherBays(q,bay,'all'),same=otherBays(q,bay,'same')
  if(!all.length)return ''
  return group('Stessi ripiani, numero e quote, anche in',cmd('shelvesMany','Tutti gli altri vani'+inUnit(combined)+' · '+all.length,'data-value="all"','layers')+
    (same.length&&same.length<all.length?cmd('shelvesMany','Vani larghi uguali'+inUnit(combined)+' · '+same.length,'data-value="same"','layers'):''))
}
// Il vano mostrato in «Costruzione dei cassetti»: quello in uso, se ha i cassetti, altrimenti il primo che li ha.
export const boxBay=(q,bay)=>drawerBays(q).includes(bay)?bay:drawerBays(q)[0]
export function boxSpread({q,bay,combined}){
  const from=boxBay(q,bay),list=boxBays(q,from)
  return list.length?group('Stessa cassa negli altri vani',cmd('boxesMany','Stesse quote in tutti i vani con cassetti'+inUnit(combined)+' · '+(list.length+1),'','layers')):''
}
// Sotto i separatori del vano: uno in ogni spazio libero, del vano o di tutto il mobile.
export function partSpread({q,bay,combined}){
  const here=freeSpaces(q,bay).length,all=freeSpaces(q).length
  if(all<2)return ''
  return group('Un separatore in ogni spazio libero',(here>1?cmd('partsMany','Di questo vano · '+here,'data-value="bay"','plus'):'')+
    (all>here?cmd('partsMany','Di tutto il '+(combined?'modulo':'mobile')+' · '+all,'data-value="all"','plus'):''))
}
