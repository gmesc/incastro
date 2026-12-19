import {massOf,gravity,shelfLoad} from './misure.js'
import {design,stockOf,fmt} from './mobile.js'
import {plan} from './tagli.js'

// Trave semplicemente appoggiata, flessione elastica iniziale.
// Forze in N, lunghezze in mm, E in MPa (N/mm²). Il peso proprio è
// distribuito anche nel caso di un carico esterno concentrato al centro.
export function flexion(part,load){
  const {a:L,b:B,t}=part
  const I=B*t**3/12, mass=massOf(part,load)
  const factor=gravity*L**3/(load.E*I)
  const self=5*mass*factor/384
  const live=load.kg*factor*(load.mode==='center'?1/48:5/384)
  return {self,live,mass,sag:self+live}
}
export function shelfCheck(p,m){
  const bySize=new Map()
  for(const o of m.parts.filter(o=>o.role==='shelf')){
    const load=shelfLoad(p,o.id),key=[o.a,o.b,o.t,load.kg].join('/')
    if(!bySize.has(key)){
      const calc=flexion(o,load)
      bySize.set(key,{...calc,kg:load.kg,ids:[],part:o,high:calc.sag>p.load.limit,
        thicker:flexion({...o,t:o.t+3},load).sag})
    }
    bySize.get(key).ids.push(o.id)
  }
  return [...bySize.values()].sort((a,b)=>b.sag-a.sag)
}
export function variants(p){
  const rows=[]
  for(const bottomFit of ['between','cover'])for(const topFit of ['between','cover']){
    const q={...p,bottomFit,topFit}
    const m=design(q),layout=plan(m.parts,stockOf(q))
    const side=m.parts.find(o=>o.id==='F1').a
    const cuts=layout.sheets.reduce((s,o)=>s+o.cuts.length,0)
    rows.push({topFit,bottomFit,side,cuts,unplaced:layout.unplaced,sheets:layout.sheets.length,
      current:topFit===p.topFit&&bottomFit===p.bottomFit})
  }
  return rows
}
export function observations(p,m,layout,rows){
  const notes=[]
  const add=(head,body,tab='',alert=false)=>notes.push({head,body,tab,alert})
  if(layout.unplaced.length)add('Piano incompleto',layout.unplaced.join(', ')+' fuori formato. Verifica il formato utile e il verso della vena.','cut',true)
  if(m.issues.length)add('Giunti da rivedere',m.issues.join(' '),'joint',true)
  for(const msg of m.alerts)add('Profilo DOMINO manuale',msg,'joint',true)
  if(rows.some(x=>x.high))add('Freccia oltre l’obiettivo','Accorcia la luce con un divisorio o confronta uno spessore maggiore. Controlla i dati del pannello effettivo prima di scegliere.','model',true)
  const g=m.groove
  if(g){
    const thin=g.depth>p.t/2||g.offset<g.depth
    add('Materiale attorno alla scanalatura','Restano '+fmt(p.t-g.depth)+' mm sotto la cava e '+fmt(g.offset)+' mm sul retro. '+(thin?'La cava supera metà spessore o il lembo è più stretto della profondità. Valuta una cava meno profonda o più arretrata dal bordo. ':'')+'Controlla la tenuta del lembo con un campione.','groove',thin)
    if(g.clearance===0||g.play===0||g.play>g.depth/2)
      add('Accoppiamento della schiena','Verifica tolleranze e presa sui quattro lati. Lo spostamento completo della schiena verso un lato lascia '+fmt(g.depth-g.play)+' mm di presa sul lato opposto.','groove',true)
    if(m.joints.length){
      const last=Math.max(...m.mortises.filter(o=>m.parts.some(a=>a.id===o.part&&a.groove)).map(o=>-o.point[2]+o.width/2))
      add('DOMINO e scanalature','Il bordo dell’asola più arretrata dista '+fmt(m.D-g.offset-g.width-last)+' mm dall’inizio della cava. Controlla il lembo residuo su un campione.','joint')
    }
  }
  if(!p.back)add('Corpo aperto','Valuta una schiena fissata o una controventatura per limitare lo sbandamento laterale.','groove',true)
  else add('Squadratura','Confronta le diagonali del corpo. '+(g?'La sola schiena flottante non garantisce il controventamento. Definisci come mantenere in squadra il mobile.':'Progetta il fissaggio della schiena per contribuire alla rigidezza laterale.'))
  if(p.base)add('Appoggio sullo zoccolo','Lo zoccolo rientra di 20 mm ai lati. '+(p.bottomFit==='between'?'Verifica il trasferimento dei carichi dai fianchi, soprattutto se non appoggiano direttamente sul telaio.':'Verifica come il fondo distribuisce i carichi dai fianchi al telaio.')+' Prevedi appoggi sotto i carichi principali.','model')
  if(p.bays.some(b=>b.doors))add('Ante e ferramenta','Controlla gli ingombri delle cerniere sui ripiani e sui divisori, la fuga e il peso delle ante. La distinta non include la ferramenta.','model')
  add('Stabilità e fissaggi','Verifica il rischio di ribaltamento e prevedi fissaggi adeguati al supporto. Un pensile richiede una verifica specifica di parete, ferramenta e carico.')
  return notes
}
