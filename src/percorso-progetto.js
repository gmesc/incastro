import {passNote} from './schiena.js'
import {roomCheck} from './collisioni.js'
import {mm} from './ingombri.js'
import {frontZones,zoneName} from './spazi.js'
import {connectorWarning} from './connettori.js'

const count=(n,one,many)=>n+' '+(n===1?one:many)
const text=(...items)=>items.filter(Boolean).join(' · ')

export function frontSummary(b){
  const zones=frontZones(b)
  const above=zones.reduce((n,z)=>n+z.last-z.first+1,0)<b.n+1
  const labels=zones.map(z=>{
    if(z.covers){
      const internal=z.covers.reduce((n,[a,b])=>n+b-a,0)
      return zoneName(z)+' · '+count(internal,'interno','interni')
    }
    if(z.last>z.first)return z.doors===2?'Coppia unica':'Anta unica'
    return zoneName(z)
  })
  if(zones.length>1&&zones.every(z=>z.first===z.last&&z.doors&&z.doors===zones[0].doors))
    labels.splice(0,labels.length,zones.length+(zones[0].doors===1?' ante separate':' coppie separate'))
  if(above)labels.push('Aperto')
  return labels.join(' + ')
}

// Qui si raccolgono gli esiti già calcolati. Nessuna spunta di approvazione
// e nessun cambio di progetto per il solo fatto di avere visitato una sezione.
export function designReview(ctx){
  const {model:m,layout,units,conflicts}=ctx
  const checks=[]
  const add=(label,issues)=>{
    const messages=[...new Set((issues||[]).filter(Boolean))]
    if(messages.length)checks.push({label,messages})
  }
  const local=(name)=>units.flatMap(({id,model})=>(model[name]||[]).map(s=>(id?id+' · ':'')+s))
  add('Interferenze',conflicts)
  if(ctx.file.room)add('Rilievo del locale',roomCheck(m,ctx.file.room).map(hit=>hit.a+' · '+hit.name+' · interferenza '+mm(Math.abs(hit.space))))
  add('Incassi e appoggi',m.fitIssues)
  add('Ferramenta',m.hardwareIssues)
  add('Profili da controllare',units.flatMap(({id,q})=>(q.fittings||[]).filter(f=>f.provisional).map(f=>
    text(id,f.name,'Quote di esempio da verificare in Shop → Editor ferramenta. Seleziona di nuovo l’articolo dopo il controllo.'))))
  add('Prese',local('recessIssues'))
  const through=units.flatMap(({q,id,model})=>{
    const pass=model.joints.find(j=>j.profile.through)?.profile
    return pass?[(id?id+' · ':'')+passNote(q,pass)+(pass.proud?' Profondità con tasselli '+mm(q.d+pass.proud)+'. Verifica lo spazio dietro al mobile.':'')]:[]
  })
  add('Fissaggio schiena',through)
  add('Giunti',m.issues)
  add('Kit DOMINO',m.connectors?.missing.map(connectorWarning))
  if(layout.unplaced.length)add('Fuori formato',[layout.unplaced.join(', ')])
  const cuts=m.parts.flatMap(o=>(o.cutouts||[]).filter(c=>!c.checked).map(c=>c.id||o.id))
  if(cuts.length)add('Dime da verificare',[cuts.join(', ')])
  add('Avvisi di progetto',[...local('alerts'),...(m.hardwareWarnings||[]),...(m.fitNotes||[])])
  return checks
}
