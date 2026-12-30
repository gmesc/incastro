import {edging} from './bordi.js'
import {round,fmt} from './misure.js'
import {hasFastening,fasteningText,dryNote,connectorOrder} from './serraggio.js'
import {fleetDefaults,rails,connectors,caps8,caps14} from './parco.js'

export {edging}

// Confezioni e formati sono distinti dalle dimensioni delle mortase.
const beech={'4x20':495661,'5x30':494938,'6x40':494939,'8x40':494940,'8x50':494941,'10x50':494942,
  '8x80':498212,'8x100':498213,'10x80':498214,'10x100':498215,'12x100':498216,'12x140':498217,'14x100':498218,'14x140':498219}
const sipo={'5x30':494869,'6x40':494870,'8x40':494871,'8x50':494872,'10x50':494873}
export const woodCodes={beech,sipo}
export const rodCodes={beech:{8:498866,10:498687,12:498688,14:498689},sipo:{8:498690,10:498691,12:498692,14:498693}}

export function lrCandidates(holes,part,f){
  const result=new Set()
  if(!f.lr32||!f.router||!['side','divider'].includes(part.role))return result
  const rail=rails.find(r=>r.name===f.rail32)
  if(part.a>rail.length)return result
  // Solo coppie o file già quotate sulla stessa faccia e sullo stesso asse.
  // Una punta diversa non autorizza a cambiare il foro di una ferramenta.
  const rows=new Map()
  for(const h of holes){
    if(h.axis!==0||!h.round||h.d!==5||!Number.isFinite(h.u+h.v)||h.u>110||h.u<0)continue
    const k=[h.side,h.u,h.depth,round((h.v%32+32)%32)].join('/')
    if(!rows.has(k))rows.set(k,[])
    rows.get(k).push(h)
  }
  for(const row of rows.values())if(new Set(row.map(h=>h.v)).size>1)for(const h of row)result.add(h)
  return result
}
export function connectorNote(q,plan){
  if(hasFastening(plan)){
    const totals=fasteningText(plan)
    const note=plan.glued?.length?'Prova a secco prima dell’incollaggio. Incolla solo i DOMINO indicati nella guida e controlla i serraggi meccanici.':dryNote
    return note+(totals?' '+totals+'.':'')+(plan.groups.length?' Vedi i riferimenti K nelle tavole.':'')+
      (plan.missing.length?' Serraggio incompleto.':'')
  }
  if(!q)return ''
  const kits=Object.entries(connectors).filter(([k])=>q[k]).map(([k,[title]])=>q[k]+' × '+title)
  return kits.length?'Connettori supplementari · '+kits.join(', ')+'. Prepara la dima e verifica posizioni, spessori e accesso al serraggio prima della prova. Vedi i riferimenti K nelle tavole.'+(plan?.missing.length?' Assegnazione incompleta. Verifica il piano di lavorazione.':''):''
}
export const supplyHeaders=['Materiale','Quantità','Unità','Riferimento']
// La distinta comprende anche i pezzi ancora da collocare sul foglio.
export function materials(file,model,warn=[],sand=file?.process?.sand!==false){
  const f={...fleetDefaults(),...file?.fleet}
  const bandLength=model.parts.reduce((sum,part)=>sum+(edging(part,f)?.length||0),0)
  const out=[]
  const add=(name,n,unit,detail)=>{if(n)out.push([name,fmt(n),unit,String(detail)])}
  for(const item of model.inventory||[]){
    const exotic=item.wood==='sipo'
    const wood=item.wood||'beech',rod=rodCodes[wood][item.d]
    const ref=rod&&f.rods?null:woodCodes[wood][item.key]
    add('DOMINO '+(exotic?'Sipo':'faggio')+' '+item.d+' × '+item.length,item.n,'pz',
      ref?'Art. '+ref:'Da asta '+item.d+' × 750 · art. '+rod+' · '+fmt(round(item.n*item.length/1000))+' m netti, aggiungi tagli e scarti')
  }
  const bonded=new Set(model.connectors?.glued)
  const adhesive=hasFastening(file)?model.tenons.filter(t=>bonded.has(t.joint)).length:model.tenons.length
  if(adhesive){
    if(f.glue==='Nessuno')warn.push('Tasselli DOMINO senza adesivo · verifica il sistema di fissaggio.')
    add('Adesivo per tasselli',f.glue==='Nessuno'?0:adhesive,'giunti singoli',f.glue+' · dosaggio da verificare')
  }
  const count=key=>model.connectors?.groups.filter(g=>g.key===key).length||0
  add('Vite M6 × 50',count('m6'),'pz','Testa svasata Ø12 a 90° · verifica su provino')
  add('Barilotto M6 Ø10 × 14',count('m6'),'pz','Centrato · verifica con la vite scelta')
  // Uno stesso inserto può ricevere tiranti diversi e viceversa. Si
  // ordinano solo le sedi realizzabili, una riga per codice di articolo.
  const housings=new Map(),bolts=new Map()
  for(const {cam} of model.connectors?.groups||[])if(cam){
    for(const [list,code] of [[housings,cam.housing],[bolts,cam.bolt]]){
      if(!list.has(code))list.set(code,{cam,n:0})
      list.get(code).n++
    }
  }
  for(const {cam,n} of housings.values())add('Eccentrico Ø'+cam.diameter,n,'pz',
    (cam.housing?'Häfele Minifix '+cam.housing+' · ':'')+'Asse '+fmt(cam.axis)+' mm · profondità '+fmt(cam.depth)+' mm')
  for(const {cam,n} of bolts.values())add('Tirante per eccentrico',n,'pz',
    (cam.bolt?'Häfele S100 '+cam.bolt+' · filetto '+cam.thread+' mm · ':'')+
    'Centro '+cam.center+' mm · passaggio Ø'+cam.bore+' · preforo Ø5 × '+fmt(cam.pilot))
  const q=connectorOrder(file)
  if(hasFastening(file))for(const key of ['kv','msv','kv32','msv32'])q[key]=count(key)
  const d8=q.kv+q.kv32+2*(q.msv+q.msv32),d14=q.ev+2*q.fv
  for(const key of ['kv','kv32','msv','msv32'])add(connectors[key][0],q[key],'kit','Art. '+connectors[key][1])
  add('Gusci sintetici D8',d8,'pz','Inclusi nei set D8 · non riordinare')
  add('Ancoraggi trasversali D8',d8,'pz','Inclusi nei set D8')
  if(f.cap8!=='none')add('Copertura KV-AK D15',d8,'pz',caps8[f.cap8])
  add('Tassello complementare 8 × 36',q.extra8,'pz','Faggio · art. 203175')
  add('Perno SV-AB D14',q.ev,'pz','Angolo')
  add('Ancoraggio a espansione SV-SA D14',q.ev,'pz','Angolo')
  add('Perno doppio SV-DB D14',q.fv,'pz','In piano')
  add('Ancoraggio trasversale SV-QA D14',d14,'pz','Angolo e in piano')
  add('Ampliamento SV-V D14',q.wide14,'pz','Verifica il materiale')
  if(f.cap14!=='none')add('Copertura SV-AK D14',d14,'pz',caps14[f.cap14])
  add('Tassello complementare 14 × 75',q.extra14,'pz','Faggio · art. 201499')
  if(q.wide14>d14)warn.push('Più ampliamenti SV-V che ancoraggi D14.')
  add('Bordo '+fmt(f.bandHeight)+' × '+fmt(f.bandThickness),round(bandLength/1000),'m','Sviluppo netto senza scarti')
  if(bandLength)add('Adesivo per bordi',round(bandLength/1000),'m di costa','Sistema KA 65 · verifica consumo')
  add('Abrasivo '+f.grit,sand?model.parts.length:0,'pannelli','Stima superfici da lavorare, non dischi')
  return out
}
