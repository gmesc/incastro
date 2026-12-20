import {movementText,jointTypes} from './famiglie.js'
import {mitreLabel} from './coste.js'

// Anche il fascicolo cartaceo e la guida 3D percorrono le stesse coppie.
// Una giunzione viene registrata solo quando sono presenti entrambi i pezzi.
export function familySteps(p,m){
  const steps=[],seen=new Set()
  function add(parts,title,text,dir){
    if(!parts.length)return
    const ids=parts.map(o=>o.id)
    const joints=m.joints.flatMap((j,i)=>[j.edge,j.face].some(k=>ids.includes(k))&&
      [j.edge,j.face].every(k=>ids.includes(k)||seen.has(k))?[i]:[])
    const bevels=parts.filter(o=>o.mitres?.length).map(o=>o.id+' · '+mitreLabel(o))
    if(bevels.length)text+=' Controlla le coste prima di serrare. '+bevels.join('. ')+'.'
    steps.push({ids,title,text,dir,joints})
    ids.forEach(k=>seen.add(k))
  }
  const take=role=>m.parts.filter(o=>o.role===role)
  const high=[0,1,0],front=[0,0,1],left=[-1,0,0],right=[1,0,0]
  if(p.family==='volume'){
    for(const [id,dir] of [['F1',left],['V2',[0,0,-1]],['F2',right],['V1',front]]){
      const piece=m.parts.find(o=>o.id===id)
      add([piece],piece.name+' · '+id,id==='F1'?'Orienta il fianco sinistro. Segna alto, fronte e faccia interna.':
        'Controlla le battute e le diagonali. Presenta le pareti insieme prima della chiusura.',dir)
    }
    add(take('bottom'),'Prova il fondo','Verifica l’accostamento di B1 sulle quattro pareti.',[0,-1,0])
    add(take('top'),'Chiudi il piano superiore','Prova C1 sui quattro spigoli e verifica la squadra.',high)
    add(take('lid'),'Appoggia il coperchio','Verifica il gioco e il sistema di arresto. CO1 deve restare rimovibile, senza incollaggio.',high)
  }else{
    const legs=[...take('foot'),...take('leg')]
    for(const n of new Set(legs.map(o=>o.leg))){
      const items=legs.filter(o=>o.leg===n)
      add(items,'Appoggio '+n,items.map(o=>o.id+' · '+o.name).join(', ')+'. Verifica planarità e squadro del gruppo.',n%2?left:right)
    }
    add(take('apron'),'Collega le fasce','Prova FT1 davanti e FT2 dietro fra gli appoggi. Verifica le diagonali e i punti di fissaggio.'+
      (p.table.brackets?' Prevedi le quattro squadre sulle estremità delle fasce.':'')+
      (p.table.feet?' Verifica l’altezza aggiunta dai piedini.':''),front)
    const v=p.table
    const detachable=m.connectors?.groups.some(g=>g.key==='fv')
    const joining=v.top==='solid'?'Ordina le tavole dal fronte al retro. '+
      (detachable?'Prova a secco le coste con i perni doppi SV-DB. Per mantenere smontabili queste giunzioni, evita la colla e verifica eventuali allineatori separati. ':
        'Prova le coste prima di incollare. '+jointTypes[v.joining]+(v.joining==='colla'?'. ':' · '+v.aligners+' per giunzione. ')):''
    add(take('tabletop'),'Fissa il piano',joining+movementText(p),high)
  }
  return steps
}
