import {fmt} from './misure.js'
import {connectors,caps8,caps14} from './parco.js'
import {mechanical} from './serraggio.js'

// Una sola origine per tirante, gusci, ancoraggio e serraggio. I gruppi
// contengono solo kit completi già collocati dal piano di lavorazione.
export function kitInfo(plan,g){
  const holes=g.holes.map(h=>plan.byPart[h.part].find(o=>o.id===h.id))
  const d=holes[0].d,flat=g.key==='fv',middle=g.key.startsWith('msv')
  const lr=g.key.endsWith('32'),cover=plan.covers[d]
  const sides=[[holes[0],holes[1]]]
  if(middle||flat)sides.push(holes.slice(-2))
  const wide=sides.filter(([,cam])=>cam.width===30.5).length
  return {id:g.id,key:g.key,name:holes[0].system||connectors[g.key][0],members:g.members,d,sides,flat,middle,lr,
    anchor:flat?null:holes[2],wide,estimated:holes.some(h=>h.estimated),cover,
    cap:mechanical(g.key)||cover==='none'?'':(d===8?'KV-AK D15 · '+caps8[cover]:'SV-AK D14 · '+caps14[cover])}
}

export function kitInstructions(k){
  const {sides,anchor,flat,middle,lr,d,cap}=k
  const entry=sides.map(([pin])=>pin.id+' '+pin.part).join(' e ')
  const access=sides.map(([,h])=>h.id+' '+h.part+' ('+h.side+')').join(' e ')
  const origin=anchor&&anchor.id+' '+anchor.part
  if(k.key==='cam34'){
    const [pin,cam]=sides[0],axis=Math.abs(pin.point[cam.axis]-cam.point[cam.axis])
    return [
      'Verifica sul provino la dima Ø'+cam.d+' e il tirante abbinato. Asse a '+fmt(axis)+' mm dalla faccia di accesso. Centro a '+fmt(pin.depth)+' mm dalla costa'+(cam.system?'. '+cam.job+' · '+anchor.job+'.':' (+0,5 / −0,3).'),
      'Avvita il tirante nel preforo '+origin+' Ø'+anchor.d+' profondo '+fmt(anchor.depth)+' mm. Inserisci l’eccentrico in '+access+' a '+fmt(cam.depth)+' mm, con il riferimento verso il foro in costa.',
      'Presenta i pezzi a secco, guida la testa in '+entry+' Ø'+pin.d+' e ruota l’eccentrico secondo la scheda del kit. Verifica la chiusura senza forzare.'
    ]
  }
  if(k.key==='m6')return [
    'Prova su scarto il barilotto centrato Ø10 × 14 e la vite M6 × 50 a testa svasata. Controlla filetto, lunghezza utile e svasatura.',
    'Inserisci il barilotto in '+access+' con il filetto allineato al passaggio '+entry+'.',
    'Accosta i pezzi a secco. Inserisci la vite dalla faccia '+anchor.side+' di '+origin+'. Verifica l’imbocco a mano e serra gradualmente dopo aver controllato lo squadro.'
  ]
  const steps=[]
  if(flat)steps.push('Presenta il perno doppio SV-DB tra le due coste. Controlla la posizione dei semigusci e l’allineamento delle tavole.')
  else if(middle)steps.push('Attraversa il divisorio in '+origin+(lr?' sul passante Ø 5':' nell’asola passante')+'. Accoppia i due perni MSV dai lati opposti e verifica la sporgenza verso entrambi i pannelli.')
  else if(lr)steps.push('Prepara il perno Euro nella fila LR 32 di '+origin+' (Ø 5). Verifica la battuta sul provino.')
  else if(d===14)steps.push('Porta a filo il fermo a espansione SV-SA in '+origin+'. Accoppia il tirante SV-AB e orienta lo svaso verso la vite di serraggio.')
  else steps.push('Posiziona il fermo a espansione KV in '+origin+'. Controlla l’orientamento del tirante e del guscio.')
  const clips=sides.filter(([,h])=>h.width===30.5).map(([,h])=>h.id)
  if(clips.length)steps.push('Applica gli ampliamenti SV-V ai fermi di '+clips.join(' e ')+', nelle sedi allargate.')
  steps.push('Orienta '+(d===14?'i fermi SV-QA':'i fermi D8')+' verso gli accessi '+access+'. Lascia libero il passaggio del tirante.')
  steps.push('Allinea le sedi '+entry+' e accosta i pezzi a secco. Controlla battute e squadro prima di serrare dagli accessi indicati.'+(cap?' Alla fine applica le coperture '+cap+'.':''))
  return steps
}
export const kitLabel=k=>k.id+' · '+k.name+' · '+k.members.join(' ↔ ')
export const kitCaution='Modelli indicativi per la prova a secco. Verifica le dime, gli accessi e il serraggio sulle istruzioni del kit. Solo per interni, senza funzione portante.'

// Istruzioni vicino alla fase in cui il giunto diventa completo, su
// entrambe le guide. Un MSV richiede tutti e tre i pannelli.
export function readyKits(plan,ids,prior){
  if(!plan?.groups.length||!ids.length)return []
  const now=new Set(ids)
  return plan.groups.filter(g=>g.members.some(id=>now.has(id))&&g.members.every(id=>now.has(id)||prior.has(id)))
    .map(g=>kitInfo(plan,g))
}
