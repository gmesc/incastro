import {dryFit} from './serraggio.js'
import {trackAssembly} from './scorrevoli.js'
import {drawerAssembly} from './cassa-cassetto.js'
import {caseSteps,rowSteps} from './montaggio-schiena.js'
import {dominoMode} from './schiena.js'
import {plinthSummary} from './rinforzi.js'
import {readyKits,kitLabel,kitInstructions} from './kit-domino.js'
import {assemblyTask} from './connettori.js'
import {connectorNote} from './consumi.js'
import {familySteps} from './montaggio-famiglie.js'
import {mitreLabel} from './coste.js'
import {fmt} from './misure.js'
import {isRear,rearSteps} from './retro.js'
// Ordine di prova. Le direzioni servono a leggere gli accoppiamenti,
// senza imporre un percorso di inserimento a ferramenta proprietaria.
export function assemblyGuide(ctx){
  const {model:m,units}=ctx,steps=[],seen=new Set()
  function add(unit,items,title,text,dir,extra={}){
    const ids=items.filter(o=>!seen.has(o.id)).map(o=>o.id)
    if(!ids.length&&!extra.purpose)return
    const group=new Set(ids)
    const joints=m.joints.flatMap((j,i)=>group.has(j.edge)&&seen.has(j.face)||group.has(j.face)&&seen.has(j.edge)||group.has(j.face)&&group.has(j.edge)?[i]:[])
    const pegs=m.tenons.filter(t=>joints.includes(t.joint))
    const holes=ids.flatMap(id=>m.holesByPart[id]||[])
    const sizes=[...new Set(pegs.map(t=>t.d+' × '+(t.stockLength||t.length)))]
    const fits=joints.map(i=>'G'+(i+1)+' · '+m.joints[i].edge+' ↔ '+m.joints[i].face+' · '+m.joints[i].marks.length+' da '+m.joints[i].profile.label+
      (m.connectors?.glued?.includes(i)?' · DOMINO incollati':m.connectors?.dominoOnly?.includes(i)?' · Solo DOMINO':''))
    const kits=readyKits(m.connectors,ids,seen)
    for(const k of kits)fits.push(kitLabel(k))
    const note=[pegs.length?pegs.length+' DOMINO · '+sizes.join(' / '):'',holes.length?holes.length+' fori da controllare':''].filter(Boolean).join(' · ')
    const cuts=items.filter(o=>o.mitres?.length).map(o=>o.id+' · '+mitreLabel(o))
    if(cuts.length&&!text.includes('45°'))text+=' Verifica le coste a 45°. '+cuts.join('. ')+'.'
    const manual=(m.connectors?.assembly||[]).filter(o=>[o.edge,o.face].every(id=>group.has(id)||seen.has(id))&&[o.edge,o.face].some(id=>group.has(id)))
    if(joints.some(i=>m.connectors?.glued?.includes(i)))text+=' Prova a secco prima dell’incollaggio dei soli giunti indicati.'
    if(manual.length)text+=' Da fare in montaggio · '+manual.map(assemblyTask).join(' / ')
    const instructions=kits.map(k=>k.id+' · '+kitInstructions(k).join(' '))
    if(items.some(o=>o.turned))dir=dir.map((n,k)=>k===1?n:-n)
    if(items.some(o=>o.recess))text+=' Prova le prese raccordate su un campione e controlla le tavole prima della posa.'
    steps.push({unit,title,text,ids,joints,dir,note,fits,kits,instructions,...extra})
    ids.forEach(k=>seen.add(k))
  }
  const up=[0,1,0],right=[1,0,0],front=[0,0,1],back=[0,0,-1]
  const preassemble=o=>{
    const rails=m.parts.filter(t=>t.bottomRail&&t.module===o.module)
    if(rails.length)add('',rails,'Traverse sotto il fondo · '+o.id,
      'Sul banco prova le traverse sulla faccia inferiore di '+o.id+'. Verifica l’accesso, la profondità delle mortase e lo squadro. Presenta il gruppo tra i fianchi.',up)
  }
  if(m.sharedFrames){
    // Prova i livelli in ordine di quota. I passanti vanno accoppiati
    // con tutti i montanti coinvolti, una sola volta nell'insieme.
    // I pezzi dei vani sul retro entrano alla loro quota, con le fasi e i testi del modulo
    // sciolto: dopo la schiena interna, che parte alla stessa quota del divisorio, e prima
    // del cielo, che chiude le coste alte dei divisori.
    const rank=o=>o.kind==='H'?0:o.role==='back'?2:o.role==='rearDivider'?3:1
    const frame=m.parts.filter(o=>['side','divider','shelf','bottom','top','back'].includes(o.role)||isRear(o))
    const behind=new Map()
    for(const u of units){
      const label=id=>u.shared?.[id]||(u.id?u.id+'-':'')+id
      for(const s of rearSteps(u.q,u.model,label)){
        const step={...s,unit:u.id,ids:s.ids.map(label)}
        for(const id of step.ids)behind.set(id,step)
      }
    }
    for(const o of frame.sort((a,b)=>a.xyz[1]-b.xyz[1]||rank(a)-rank(b)||a.xyz[0]-b.xyz[0])){
      const mine=behind.get(o.id)
      if(mine){add(mine.unit,m.parts.filter(a=>mine.ids.includes(a.id)),mine.title,mine.text,mine.dir);continue}
      const rear=o.role==='back',horizontal=o.kind==='H'
      const text=rear?'Prova la schiena interna con i quattro appoggi prima di chiudere il fianco e il ripiano.':
        horizontal?'Verifica le file su entrambe le facce e presenta insieme i montanti. Inserisci le schiene prima di chiudere il livello.':
        'Verifica verso, innesti e accessi. Prova insieme i pezzi che condividono la stessa battuta prima di serrare.'
      add('',[o],o.id+' · '+o.name,text,rear?back:up)
      if(o.role==='bottom')preassemble(o)
    }
  }
  for(const {q,model:local,id,index} of units){
    const parts=m.combined?m.parts.filter(p=>p.module===index):m.parts
    const take=(test,title,note,dir)=>add(id,parts.filter(test),title,note,dir)
    const role=key=>o=>o.role===key
    const name=o=>o.id.replace(/^M\d+-/,'')
    if(q.family){
      for(const s of familySteps(q,local))add(id,parts.filter(o=>s.ids.includes(name(o))),s.title,s.text,s.dir)
      continue
    }
    if(m.sharedFrames){
      take(role('base'),'Traverse dello zoccolo','Prova le traverse tra i fianchi e verifica i fissaggi prima del coprizoccolo.',front)
    }else if(dominoMode(q.backMode)){
      for(const s of caseSteps(q,local))add(id,parts.filter(o=>s.ids.includes(name(o))),s.title,s.text,s.dir)
    }else{
      if(!q.floorSides){
        take(o=>name(o)==='Z1','Prepara lo zoccolo','Identifica il fronte. '+plinthSummary(q),front)
        take(o=>o.role==='base'&&(o.kind==='T'||o.innerRail),'Traversi dello zoccolo',q.plinth?.rails===1?'Accosta i lati alle estremità della traversa centrale.':'Allinea i lati e gli eventuali traversi di rinforzo alle sedi delle traverse.',back)
        take(o=>name(o)==='Z2','Chiudi lo zoccolo','Prova la traversa posteriore e verifica le diagonali del telaio.',back)
      }
      take(role('bottom'),'Posiziona il fondo',q.floorSides?'Il fondo entra tra i fianchi a quota '+fmt(q.base)+' mm.':
        local.joints.some(j=>j.family==='plinth'&&j.face==='B1')?'Verifica le mortase sotto B1 in corrispondenza dei DOMINO di '+(q.plinth?.rails===1?'Z1.':'Z1 e Z2.'):'Rispetta la faccia interna e il riferimento frontale.',[0,-1,0])
      if(parts.some(o=>o.bottomRail))preassemble(parts.find(role('bottom')))
      take(o=>name(o)==='F1','Fianco di riferimento','Verifica il verso della cava e prova gli accoppiamenti del fondo.',[-1,0,0])
      if(q.floorSides)take(role('base'),'Traverse tra i fianchi','Posa le traverse a partire dal fianco di riferimento e abbina i traversi di rinforzo prima di chiudere il secondo fianco. '+plinthSummary(q),right)
      if(q.rows){
        for(const step of rowSteps(q,local))take(o=>step.ids.includes(name(o)),step.title,step.text,step.dir)
      }else for(let i=0;i<q.bays.length;i++){
        if(q.fixed)take(o=>o.role==='shelf'&&name(o).startsWith('R'+(i+1)+'.'),'Ripiani fissi · vano '+(i+1),'Controlla quote e riferimenti sul lato già posato. Lascia accesso al successivo divisorio.',right)
        take(o=>name(o)==='D'+(i+1),'Divisorio '+(i+1),'Allinea le due facce. Prova insieme ripiani e fondo prima di serrare.',up)
      }
      take(o=>o.role==='brace'||o.role==='support','Appoggi e traverse','Controlla ingombri, squadro e aperture per impianti e apparecchi.',up)
      if(q.topFit==='between')take(role('top'),'Cielo interno','Verifica l’allineamento con il fondo e l’appoggio sui divisori.',up)
      if(local.groove)take(role('back'),'Inserisci la schiena in cava','Prima di chiudere la cassa prova la presa su tutti i lati e misura le diagonali.',right)
      take(o=>name(o)==='F2','Chiudi il secondo fianco','Prova simultaneamente tutti gli incastri. Verifica la chiusura senza forzare.',right)
      take(role('top'),'Appoggia il cielo','Controlla i centri sui due fianchi e verifica il filo esterno.',up)
      take(role('back'),'Schiena applicata','Misura le diagonali prima di fissare il retro.',back)
    }
    take(role('cleat'),'Listelli di sospensione','Verifica orientamento, spazio di aggancio e riscontri. Gli ancoraggi richiedono una verifica separata.',back)
    if(local.mount?.mode==='rail')add(id,[],'Attaccaglie e binario','Controlla le quote sui fianchi e sulla parete con la tavola del pensile. Verifica i fissaggi per il supporto reale.',back,{purpose:'rail'})
    if(!q.fixed)take(role('shelf'),'Ripiani mobili','Verifica il gioco sui reggipiani e la battuta anteriore.',front)
    if(local.devices?.length)add(id,[],'Prova dell’incasso','Confronta nicchia, accesso agli impianti e dima con '+local.devices[0].name+'.',front,{purpose:'device',module:index})
    const drawerCode=d=>(id?id+'-':'')+d.code
    for(const d of local.drawers){
      const code=drawerCode(d)
      take(o=>o.drawer===code&&o.role!=='drawerFace',(d.coveredBy?'Cassetto interno ':'Cassa cassetto ')+d.code,
        drawerAssembly(q.bays[d.bay].drawers)+' '+(d.coveredBy?'Verifica la presa sul fronte interno e la corsa sulle sue guide prima di montare '+(id?id+'-':'')+d.coveredBy+'.':
          'Controlla fondo, ganci e guide. Verifica la corsa prima di fissare il frontale.'),front)
      if(!d.coveredBy&&!d.coverCount)take(o=>o.drawer===code,'Frontale '+d.code,'Allinea il frontale e misura le fughe.',front)
    }
    for(const d of local.drawers.filter(b=>b.coverCount))take(o=>o.drawer===drawerCode(d),'Frontale alto '+d.code,
      'Fissalo al solo cassetto '+d.code+'. Verifica '+fmt(d.innerGap)+' mm di gioco davanti agli interni. Estrai prima il portante, poi ciascun interno. Richiudi in ordine inverso.',front)
    if(q.sliding&&!local.sliding.routed)take(o=>o.track,'Prepara le piste',trackAssembly(local.sliding),front)
    for(const o of parts.filter(role('door')).sort((a,b)=>(b.slide?.track||0)-(a.slide?.track||0)))add(id,[o],o.name,o.slide?(local.sliding.routed?trackAssembly(local.sliding)+' ':'')+'Posa sulla pista '+o.slide.track+'. Prova la corsa, poi blocca le guide e verifica l’antisgancio.':o.drive?'Verifica slitte e attacchi del frontale sulla dima originale.':'Verifica lato cerniere, apertura, giochi e corrispondenza delle basette.',front)
    take(o=>!seen.has(o.id),'Altri componenti','Controlla i pezzi accessori nelle tavole.',front)
  }
  const shared=m.parts.filter(o=>!seen.has(o.id))
  for(const o of shared.filter(o=>o.role==='base'))add('',[o],o.name,'Prova le clip sui telai. Verifica il pavimento, gli angoli e la corsa delle ante prima di fissare la fascia.',o.id==='CZ4'?back:o.kind==='T'?right:front)
  for(const o of shared.filter(o=>o.role==='worktop'))add('',[o],o.name,'Controlla appoggi, sbalzi, fissaggio e dime prima di posare il piano.',up,{purpose:'top'})
  for(const o of shared.filter(o=>o.role==='level').sort((a,b)=>a.xyz[1]-b.xyz[1]))add('',[o],o.name,'Prova il rialzo a secco sulla superficie finita e verifica la stabilità degli appoggi e i fissaggi.',up)
  for(const o of m.parts)if(!seen.has(o.id))add('',[o],o.name,'Posa di prova. Controlla la battuta e lo spazio per gli scassi.',up,{purpose:'top'})
  const onlyWood=m.connectors?.dominoOnly?.length&&!m.connectors.groups.length
  const final=m.connectors?.missing.length||dryFit(ctx.file)&&!m.connectors?.groups.length&&!onlyWood&&!m.connectors?.assembly?.length?'Serraggio incompleto. Risolvi i giunti senza posizione prima di lavorare.':
    onlyWood?'Prova gli innesti a secco. Non sono previsti serraggi meccanici. Verifica lo squadro e la stabilità dell’insieme.':
    m.connectors?.groups.length?'Controlla lo squadro, verifica le aperture e il serraggio di ogni kit. Lascia accessibili le viti delle unioni smontabili.':
    'Controlla la squadra, verifica tutte le aperture e completa la lista prima di incollare.'
  add('',[],'Prova finale',final+(m.connectors?.assembly?.length?' Verifica anche i fissaggi manuali concordati · '+m.connectors.assembly.length+'.':''),[0,0,0],{purpose:'end'})
  const extra=connectorNote(ctx.file?.order,m.connectors)
  if(steps.length&&extra)steps[0].text+=' '+extra
  return steps
}
export function stepState(steps,index){
  const completed=steps.slice(0,index)
  return {prior:new Set(completed.flatMap(s=>s.ids)),installed:new Set(steps.slice(0,index+1).map(s=>s.module).filter(v=>v!=null)),
    tops:new Set(steps.slice(0,index+1).filter(s=>s.purpose==='top').flatMap(s=>s.ids)),step:steps[index]}
}
