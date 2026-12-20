import {connectors,caps8,caps14} from './parco.js'

// Una sola origine per tirante, gusci, ancoraggio e serraggio. I gruppi
// contengono solo kit completi già collocati dal piano di lavorazione.
export function kitInfo(plan,g){
  const holes=g.holes.map(h=>plan.byPart[h.part].find(o=>o.id===h.id))
  const d=holes[0].d,flat=g.key==='fv',middle=g.key.startsWith('msv')
  const lr=g.key.endsWith('32'),cover=plan.covers[d]
  const sides=[[holes[0],holes[1]]]
  if(middle||flat)sides.push(holes.slice(-2))
  const wide=sides.filter(([,cam])=>cam.width===30.5).length
  return {id:g.id,key:g.key,name:connectors[g.key][0],members:g.members,d,sides,flat,middle,lr,
    anchor:flat?null:holes[2],wide,estimated:holes.some(h=>h.estimated),cover,
    cap:cover==='none'?'':(d===8?'KV-AK D15 · '+caps8[cover]:'SV-AK D14 · '+caps14[cover])}
}

export function kitInstructions(k){
  const {sides,anchor,flat,middle,lr,d,cap}=k
  const entry=sides.map(([pin])=>pin.id+' '+pin.part).join(' e ')
  const access=sides.map(([,h])=>h.id+' '+h.part+' ('+h.side+')').join(' e ')
  const origin=anchor&&anchor.id+' '+anchor.part
  const steps=[]
  if(flat)steps.push('Presenta il perno doppio SV-DB tra le due coste. Controlla la posizione dei semigusci e l’allineamento delle tavole.')
  else if(middle)steps.push('Attraversa il divisorio in '+origin+(lr?' sul passante Ø 5':' nell’asola passante')+'. Accoppia i due perni MSV dai lati opposti e verifica la sporgenza verso entrambi i ripiani.')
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
