import {plinthSummary} from './rinforzi.js'
import {massOf,gravity,shelfLoad} from './misure.js'
import {design,stockOf,fmt,floorSides} from './mobile.js'
import {isCradle,isApplianceDoor} from './incasso.js'
import {plan} from './tagli.js'
import {familyCaption,movementText} from './famiglie.js'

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
  for(const o of m.parts.filter(o=>o.role==='shelf'||o.role==='rearShelf')){
    const load=shelfLoad(p,o.id),key=[o.a,o.b,o.t,load.kg,o.rho||load.rho].join('/')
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
  if(p.family||p.builtin?.kind==='dishwasher')return []
  const rows=[],floor=floorSides(p)
  for(const bottomFit of floor?[p.bottomFit]:['between','cover'])for(const topFit of isCradle(p.builtin)?['between']:['between','cover']){
    const q={...p,bottomFit,topFit}
    const m=design(q),layout=plan(m.parts,stockOf(q))
    const side=m.parts.find(o=>o.id==='F1').a
    const cuts=layout.sheets.reduce((s,o)=>s+o.cuts.length,0)
    rows.push({topFit,bottomFit,floorSides:floor,side,cuts,unplaced:layout.unplaced,sheets:layout.sheets.length,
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
  const cuts=m.parts.reduce((n,o)=>n+(o.mitres?.length||0),0)
  if(cuts)add('Coste a 45°',cuts+' tagli inclinati. Verifica le punte lunghe e la chiusura degli angoli con una prova a secco.','model')
  if(p.family){
    if(p.table){
      add('Fissaggio del piano',movementText(p),'model',p.table.top==='solid'&&(!p.table.movement||p.table.travel<p.table.movement))
      add('Sottostruttura',familyCaption(p)+'. Controlla controventamento, appoggi e luce libera sotto le fasce.','model')
    }else{
      add('Involucro',familyCaption(p)+'. Prova la squadratura confrontando le diagonali sulle facce opposte.','model')
      if(p.volume.lid)add('Coperchio','Appoggiato e rimovibile. Prevedi il ritegno e il gioco necessari prima di tagliare.','model')
    }
    return notes
  }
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
  for(const msg of m.fitIssues||[])add('Incasso da rivedere',msg,'model',true)
  for(const msg of m.fitNotes||[])add('Incasso',msg)
  if(p.builtin?.kind==='dishwasher')return notes
  if(isCradle(p.builtin))add('Base aperta','Verifica il collegamento delle traverse e il controventamento senza ostruire il passaggio degli impianti.','model',true)
  else if(!p.back)add('Corpo aperto','Valuta una schiena fissata o una controventatura per limitare lo sbandamento laterale.','groove',true)
  else add('Squadratura','Confronta le diagonali del corpo. '+(g?'La sola schiena flottante non garantisce il controventamento. Definisci come mantenere in squadra il mobile.':'Progetta il fissaggio della schiena per contribuire alla rigidezza laterale.'))
  if(floorSides(p))add('Fianchi a terra','Verifica la planarità del pavimento e il contatto lungo il piede dei fianchi. Controlla l’allineamento delle traverse frontale e posteriore sotto il fondo.'+(g?' Le cave passanti dei fianchi proseguono fino al pavimento.':''),'model')
  else if(p.base)add('Appoggio sullo zoccolo',plinthSummary(p)+' '+(p.bottomFit==='between'?'Verifica il trasferimento dei carichi dai fianchi, soprattutto se non appoggiano direttamente sul telaio.':'Verifica come il fondo distribuisce i carichi dai fianchi al telaio.')+' Prevedi appoggi sotto i carichi principali.','model')
  if(m.parts.some(o=>o.support))add('Traversi di rinforzo dello zoccolo','Verifica l’appoggio fra pavimento e fondo B1 sotto le zone caricate, oltre al fissaggio fra i traversi di rinforzo e le traverse. La portata del fondo e la ripartizione delle forze tra gli appoggi richiedono una verifica separata.','model')
  else if(p.base&&p.plinth?.rails!==1&&p.supports?.mode==='dividers')add('Traversi di rinforzo dello zoccolo','Il mobile non ha divisori e lo zoccolo resta senza traversi di rinforzo. Scegli traversi equidistanti o indica le posizioni in base ai carichi previsti.','model')
  if(m.hardwareIssues.length){
    add('Forature sospese',m.hardwareIssues.slice(0,3).join(' '),'model',true)
    if(m.hardwareSpots?.length)notes.at(-1).locate=true
  }
  for(const text of m.hardwareWarnings.slice(0,3))add('Verifica ferramenta',text,'model',true)
  if(m.compatibility?.some(q=>q.state==='unknown'))add('Limiti da compilare','In Frontali e posa → Compatibilità verifica i dati mancanti del produttore, la portata e il peso previsto.','model')
  if(!isApplianceDoor(p.builtin)&&p.bays.some(b=>b.doors))add('Ante e ferramenta',(m.hinges.length?m.hinges.length+' cerniere con basetta. ':'')+
    (p.bays.some(b=>b.doors&&!b.hinge)?'Ci sono ante senza forature configurate. ':'')+
    'Verifica la compatibilità con sormonto, fuga, massa delle ante e apertura. Confronta le quote con la scheda del produttore.','model')
  if(m.drawers.length){
    const mass=m.drawers.map(d=>m.parts.filter(o=>o.drawer===d.code).reduce((s,o)=>s+massOf(o,p.load),0))
    add('Cassetti e stabilità',m.drawers.length+' coppie di guide. Il cassetto più pesante, vuoto e senza ferramenta, pesa circa '+
      fmt(Math.round(Math.max(...mass)*10)/10)+' kg. Verifica la portata con il contenuto previsto, i fissaggi del fondo e la stabilità a cassetti estratti.','model')
  }
  if(m.mount)add('Sospensione a parete','Nessuna portata calcolata per gli agganci o la parete. Verifica il sistema antisgancio e i fissaggi alla cassa e alla parete in funzione del supporto, del peso del mobile e dei carichi previsti.','model',true)
  else add('Stabilità e fissaggi','Verifica il rischio di ribaltamento e prevedi fissaggi adeguati al supporto. Un pensile richiede una verifica specifica di parete, ferramenta e carico.')
  return notes
}
