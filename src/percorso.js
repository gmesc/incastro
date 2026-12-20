import {fmt} from './misure.js'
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
    const sizes=[...new Set(pegs.map(t=>t.d+' × '+t.length))]
    const fits=[...new Set(joints.map(i=>m.joints[i].edge+' ↔ '+m.joints[i].face))]
    const note=[pegs.length?pegs.length+' DOMINO · '+sizes.join(' / '):'',holes.length?holes.length+' fori da controllare':''].filter(Boolean).join(' · ')
    steps.push({unit,title,text,ids,joints,dir,note,fits,...extra})
    ids.forEach(k=>seen.add(k))
  }
  const up=[0,1,0],right=[1,0,0],front=[0,0,1],back=[0,0,-1]
  for(const {q,model:local,id,index} of units){
    const parts=m.combined?m.parts.filter(p=>p.module===index):m.parts
    const take=(test,title,note,dir)=>add(id,parts.filter(test),title,note,dir)
    const role=key=>o=>o.role===key
    const name=o=>o.id.replace(/^M\d+-/,'')
    take(role('base'),'Prepara lo zoccolo','Verifica appoggio, arretramento, traverse e assi dei rinforzi.',[0,-1,0])
    take(role('bottom'),'Posiziona il fondo',q.floorSides?'Il fondo entra tra i fianchi a quota '+fmt(q.base)+' mm.':'Rispetta la faccia interna e il riferimento frontale.',[0,-1,0])
    take(o=>name(o)==='F1','Fianco di riferimento','Verifica il verso della cava e prova gli accoppiamenti del fondo.',[-1,0,0])
    for(let i=0;i<q.bays.length;i++){
      if(q.fixed)take(o=>o.role==='shelf'&&name(o).startsWith('R'+(i+1)+'.'),'Ripiani fissi · vano '+(i+1),'Controlla quote e riferimenti sul lato già posato. Lascia accesso al successivo divisorio.',right)
      take(o=>name(o)==='D'+(i+1),'Divisorio '+(i+1),'Allinea le due facce. Prova insieme ripiani e fondo prima di serrare.',up)
    }
    take(o=>o.role==='brace'||o.role==='support','Appoggi e traverse','Controlla ingombri, squadro e aperture per impianti e apparecchi.',up)
    if(q.topFit==='between')take(role('top'),'Cielo interno','Verifica l’allineamento con il fondo e l’appoggio sui divisori.',up)
    if(local.groove)take(role('back'),'Inserisci la schiena in cava','Prima di chiudere la cassa prova la presa su tutti i lati e misura le diagonali.',right)
    take(o=>name(o)==='F2','Chiudi il secondo fianco','Prova simultaneamente tutti gli incastri. Verifica la chiusura senza forzare.',right)
    take(role('top'),'Appoggia il cielo','Controlla i centri sui due fianchi e verifica il filo esterno.',up)
    take(role('back'),'Schiena applicata','Misura le diagonali prima di fissare il retro.',back)
    take(role('cleat'),'Listelli di sospensione','Verifica orientamento, spazio di aggancio e riscontri. Gli ancoraggi richiedono una verifica separata.',back)
    if(local.mount?.mode==='rail')add(id,[],'Attaccaglie e binario','Controlla le quote sui fianchi e sulla parete con la tavola del pensile. Verifica i fissaggi per il supporto reale.',back,{purpose:'rail'})
    if(!q.fixed)take(role('shelf'),'Ripiani mobili','Verifica il gioco sui reggipiani e la battuta anteriore.',front)
    if(local.devices?.length)add(id,[],'Prova dell’incasso','Confronta nicchia, accesso agli impianti e dima con '+local.devices[0].name+'.',front,{purpose:'device',module:index})
    for(const d of local.drawers){
      const code=(id?id+'-':'')+d.code
      take(o=>o.drawer===code&&o.role!=='drawerFace','Cassa cassetto '+d.code,'Controlla fondo, ganci e guide. Verifica la corsa prima di fissare il frontale.',front)
      take(o=>o.drawer===code,'Frontale '+d.code,'Allinea il frontale e misura le fughe.',front)
    }
    for(const o of parts.filter(role('door')))add(id,[o],o.name,o.drive?'Verifica slitte e attacchi del frontale sulla dima originale.':'Verifica lato cerniere, apertura, giochi e corrispondenza delle basette.',front)
    take(o=>!seen.has(o.id),'Altri componenti','Controlla i pezzi accessori nelle tavole.',front)
  }
  for(const o of m.parts)if(!seen.has(o.id))add('',[o],o.name,'Posa di prova. Controlla la battuta e lo spazio per gli scassi.',up,{purpose:'top'})
  add('',[],'Prova finale','Controlla la squadra, verifica tutte le aperture e completa la lista prima di incollare.',[0,0,0],{purpose:'end'})
  return steps
}
export function stepState(steps,index){
  const completed=steps.slice(0,index)
  return {prior:new Set(completed.flatMap(s=>s.ids)),installed:new Set(steps.slice(0,index+1).map(s=>s.module).filter(v=>v!=null)),
    tops:new Set(steps.slice(0,index+1).filter(s=>s.purpose==='top').flatMap(s=>s.ids)),step:steps[index]}
}
