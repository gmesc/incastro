import {dryFit} from './serraggio.js'
import {connectorWarning} from './connettori.js'
import {fmt,round} from './misure.js'
import {workshopRevision,toleranceDefaults,glueDefaults} from './opzioni.js'
import {cutDistance} from './piani.js'
import {isFront} from './venatura.js'
import {roomCheck,simulate,motionOptions} from './collisioni.js'

const levels={stop:0,check:1,good:2}
const lowest=items=>items.length?items.reduce((a,b)=>b.value<a.value?b:a):null
const span=(a,b,axis)=>Math.min(a.xyz[axis]+a.size[axis],b.xyz[axis]+b.size[axis])-Math.max(a.xyz[axis],b.xyz[axis])
function gaps(parts){
  const all=parts.filter(isFront),list=[]
  for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++){
    const a=all[i],b=all[j]
    if(span(a,b,2)<-.001)continue
    for(const axis of [0,1])if(span(a,b,1-axis)>0)list.push({value:round(-span(a,b,axis)),label:a.id+' / '+b.id,untrimmed:Number(!a.blank)+Number(!b.blank)})
  }
  return list
}
export function tolerances(ctx,c=toleranceDefaults()){
  const {model,units,file}=ctx,out=[]
  function test(label,nominal,loss,min,action,strict=false){
    const rest=round(nominal-loss),diff=round(rest-min)
    const state=rest<0||strict&&rest<=0?'stop':diff<0?'check':'good'
    out.push({state,label,nominal:round(nominal),loss:round(loss),rest,min,diff,action})
  }
  function checkMin(prefix,list,loss,limit,action,strict){
    const low=lowest(list)
    if(low)test(prefix+' · '+low.label,low.value,loss,limit,action,strict)
  }
  const cut=c.saw+c.runout
  const group=gaps(model.parts).map(g=>({...g,net:g.value-c.edge*g.untrimmed}))
  const low=group.reduce((a,b)=>!a||b.net<a.net?b:a,null)
  if(low)test('Fuga tra frontali · '+low.label,low.value,2*(cut+c.paint)+c.edge*low.untrimmed+c.square,c.travel,'Controlla la fuga e la squadra dei frontali.',true)
  function mortiseCheck(m,map,tag){
    const cuts=m.mortises.filter(o=>o.face&&!o.through).map(o=>({label:o.id+' su '+o.part,value:map.get(o.part).size[o.axis]-o.depth}))
    checkMin(tag+'Residuo DOMINO',cuts,c.stock+c.bore,0,'Riduci l’affondo o scegli un tassello compatibile.',true)
  }
  if(model.sharedFrames||model.connectors?.pockets.length){
    const parts=new Map(model.parts.map(o=>[o.id,o]))
    if(model.sharedFrames)mortiseCheck(model,parts,'')
    const locks=(model.connectors?.pockets||[]).filter(h=>!h.through&&!h.estimated)
    checkMin('Residuo sedi di serraggio',locks.map(h=>({label:h.id+' su '+h.part,value:parts.get(h.part).size[h.axis]-h.depth})),
      c.stock+c.bore,0,'Verifica lo spessore e la battuta del kit scelto sul provino.',true)
  }
  for(const {q,model:m,id} of units){
    const tag=id?id+' · ':''
    const all=m.parts.filter(isFront)
    if(all.length){
      const edge=c.paint+(all.some(o=>!o.blank)?c.edge:0)
      const inset=all.filter(q=>q.inset)
      if(inset.length){
        const measures=[]
        for(const o of inset){
          const bay=m.openings[o.bay]
          for(const v of [o.xyz[0]-bay.x,bay.x+bay.width-o.xyz[0]-o.size[0]])
            measures.push({label:o.id,value:v})
        }
        checkMin(tag+'Gioco laterale a filo',measures,cut+edge+c.stock+c.square,c.travel,'Controlla il lato cerniera e aumenta gli spazi a filo.',true)
      }
      if(all.some(o=>!o.inset))test(tag+'Fuga perimetrale di progetto',q.gap,cut+edge+c.square/2,c.travel,'Aumenta la fuga nel modulo prima di tagliare.',true)
    }
    if(m.groove){
      const g=m.groove
      test(tag+'Spessore schiena in cava',g.width-q.back,c.stock+c.router+2*c.paint,0,'Misura la schiena finita e prova la fresa su uno sfrido.',true)
      test(tag+'Gioco sul formato schiena',g.play,cut+2*c.router+c.square,0,'Verifica gioco sul formato e diagonali del telaio.',true)
      test(tag+'Presa minima in cava',g.depth-g.play,cut+c.router+c.square,0,'Controlla la presa sul lato opposto dopo lo spostamento della schiena.',true)
      test(tag+'Legno dietro la cava',q.t-g.depth,c.stock+c.router,0,'Riduci la profondità o aumenta lo spessore.',true)
    }
    const map=new Map(m.parts.map(o=>[o.id,o]))
    const bores=m.holes.filter(o=>o.depth>0).map(o=>({label:o.part+' · '+o.label,value:map.get(o.part).size[o.axis]-o.depth}))
    checkMin(tag+'Residuo foro cieco',bores,c.stock+c.bore,0,'Verifica battuta, punta e spessore del pannello reale.',true)
    if(!model.sharedFrames)mortiseCheck(m,map,tag)
    for(const item of m.drawers){
      const b=q.bays[item.bay].drawers
      const front=map.get(item.left),free=front.xyz[2]+m.innerD
      test(tag+'Retro cassetto '+item.code,free,cut+c.stock+c.bore,b.rear,'Controlla profondità del cassetto e arretramento guida.')
      test(tag+'Spazio guida per lato '+item.code,b.gap,c.stock+cut+c.bore,0,'Confronta il campo utile con la scheda del sistema di scorrimento.',true)
    }
    if(q.table?.top==='solid'){
      const {movement,travel}=q.table
      const label='Corsa utile dei fissaggi'
      if(movement&&travel)test(label,travel,movement,0,'Aumenta la corsa utile o rivedi il tipo di fissaggio del piano.')
      else out.push({label,state:'check',nominal:travel,loss:movement||0,rest:0,min:0,diff:0,
        action:'Dati incompleti. Indica movimento previsto e corsa utile in Struttura. Confronta i dati sullo stesso riferimento.'})
    }
    const n=m.niche,ref=q.builtin?.ref
    if(n&&ref)for(const key of ['w','h','d']){
      const suffix=key.toUpperCase(),min=ref['min'+suffix],max=ref['max'+suffix]
      if(min)test(tag+'Riserva sul minimo nicchia '+suffix,n[key]-min,cut+2*c.stock+c.square,0,'Aumenta la luce mantenendo i limiti della scheda.')
      if(max)test(tag+'Riserva sul massimo nicchia '+suffix,max-n[key],cut+2*c.stock+c.square,0,'Riduci la luce o predisponi un riempitivo verificato.')
    }
  }
  for(const o of model.parts)for(const [i,h] of (o.cutouts||[]).entries()){
    const rim=Math.min(h.x-h.w/2,o.size[0]-h.x-h.w/2,h.y-h.d/2,o.size[2]-h.y-h.d/2)
    test(o.id+' · Lembo '+h.id,rim,cut+c.router,c.web,'Sposta il centro e verifica il minimo specifico per il piano.')
    const limits=o.cutouts.slice(0,i).map(b=>({value:cutDistance(h,b),label:b.id+' / '+h.id}))
    checkMin('Ponte fra scassi',limits,2*c.router,c.web,'Distanzia le aperture o cambia la configurazione.')
  }
  if(file.room){
    const r=file.room,v=ctx.view,depth=r.z+v.d
    test('Riserva lato sinistro',r.x-Math.max(r.left*r.z/r.d,r.left*depth/r.d),cut+c.square,c.wall,'Sposta la composizione o prevedi una fascia da adattare.')
    test('Riserva lato destro',r.w+Math.min(r.right*r.z/r.d,r.right*depth/r.d)-r.x-v.w,cut+c.square,c.wall,'Verifica il fuori squadra sulla profondità totale.')
    test('Riserva a soffitto',r.h+Math.min(r.slope*r.x/r.w,r.slope*(r.x+v.w)/r.w)-r.y-v.h-(model.originY||0),cut+c.square,c.wall,'Controlla il punto più basso e lo spazio necessario per il montaggio.')
  }
  return out.sort((a,b)=>levels[a.state]-levels[b.state]||a.diff-b.diff)
}

export function glueFrames(ctx){
  const frame=(label,width,height,clamp)=>({label,width,height,nominal:round(Math.hypot(width,height)),...(clamp?{clamp}:{})})
  return ctx.units.filter(u=>u.q.builtin?.kind!=='dishwasher').flatMap(({id,q,model})=>{
    if(q.volume)return [frame('Volume in pianta',q.w,q.d)]
    if(!q.table)return [frame(id||'Cassa',q.w,q.h-q.base)]
    const legs=model.parts.filter(o=>o.role==='leg')
    const span=i=>round(Math.max(...legs.map(o=>o.xyz[i]+o.size[i]))-Math.min(...legs.map(o=>o.xyz[i])))
    const rows=[frame('Struttura in pianta',span(0),span(2))]
    if(q.table.top==='solid')rows.push(frame('Piano affiancato',q.w,q.d,q.d))
    return rows
  })
}
export function trialMeasurements(ctx,stored=ctx.file.glue){
  const measuredFor=workshopRevision(ctx.file)
  const source=stored?.measuredFor===measuredFor?stored:{}
  const data={...glueDefaults(),...source,measuredFor}
  data.frames=glueFrames(ctx).slice(1).map((_,i)=>({...{diag1:0,diag2:0},...source.frames?.[i]}))
  return data
}
// Prima di bloccare la geometria con la colla, prova anche ogni singola
// apertura con le altre chiuse. Il quadro dipende dal modello e dal
// rilievo, mentre le misure della prova possono cambiare ripetutamente.
export function glueMotion({file,model}){
  const count=motionOptions(model).length
  if(!count)return []
  const margin=(file.tolerances||toleranceDefaults()).travel
  return (count>1?[true,false]:[true]).map(individual=>{
    const {hits,steps}=simulate(model,{room:file.room,individual,margin})
    const strikes=hits.filter(o=>o.collision)
    const cases=(strikes.length?strikes:hits).slice(0,3).map(o=>o.a+' / '+o.b+' al '+fmt(100*(o.impact||o.first))+'%')
    return {label:individual?'Aperture singole':'Apertura simultanea',
      state:strikes.length?'stop':hits.length?'check':'good',
      info:hits.length?strikes.length+' urti · '+(hits.length-strikes.length)+' giochi ridotti. '+cases.join(' · ')+'. Apri Collisioni dinamiche.':
        'Nessun conflitto rilevato in '+steps+' posizioni con gioco '+fmt(margin)+' mm. Verifica sul mobile reale.'}
  })
}
export function glueReview(ctx,g=trialMeasurements(ctx),motion=glueMotion(ctx)){
  const {model:m,layout,file,units}=ctx,rows=[],c=file.tolerances||toleranceDefaults()
  const log=(state,label,info)=>rows.push({state,label,info})
  const warning=(test,name,text)=>log(test?'stop':'good',name,test?text:'Nessuna anomalia rilevata.')
  const faults=[...ctx.conflicts||[],...m.issues,...m.hardwareIssues,...m.fitIssues||[],...(m.connectors?.missing||[]).map(connectorWarning),...layout.unplaced.map(id=>'Fuori formato · '+id)]
  warning(faults.length,'Geometria, taglio e lavorazioni',faults.slice(0,5).join(' '))
  rows.push(...motion)
  const mating=m.tenons.filter(t=>{
    const j=m.joints[t.joint]
    if(!j)return true
    const pair=[j.edge,j.face].map(id=>m.byPart[id]?.find(q=>q.id===t.id))
    return !pair.every(q=>q&&q.d===t.d&&q.axis===t.axis&&q.point.every((n,k)=>Math.abs(n-t.point[k])<.001))||
      pair[0].sign!==-pair[1].sign||round(pair[0].depth+pair[1].depth+(pair[1].through?j.profile.proud||0:0))<t.length
  })
  warning(mating.length,'Coppie mortase e tasselli',mating.map(t=>t.id).join(', '))
  const checks=tolerances(ctx,c).filter(t=>t.state!=='good')
  log(checks.some(t=>t.state==='stop')?'stop':checks.length?'check':'good','Tolleranze',checks.length?checks.length+' quote a rischio · '+checks.slice(0,2).map(t=>t.label).join(' / '):'Entro i limiti impostati.')
  const unsigned=m.parts.flatMap(o=>(o.cutouts||[]).filter(c=>!c.checked).map(c=>o.id+' · '+c.id))
  if(unsigned.length)log('check','Dime non confermate',unsigned.join(', '))
  const conflicts=roomCheck(m,file.room)
  if(conflicts.length)log('stop','Rilievo del locale',conflicts.map(r=>r.a+' / '+r.name).slice(0,6).join(' · '))
  const frames=glueFrames(ctx)
  for(const [i,{label,nominal}] of frames.entries()){
    const t=i?g.frames?.[i-1]:g
    if(!t?.diag1||!t.diag2){log('check',label+' · Squadra','Misura le due diagonali dello stesso telaio a secco. Nominale '+fmt(nominal)+' mm.');continue}
    const diff=round(Math.abs(t.diag1-t.diag2)),delta=round(Math.max(Math.abs(t.diag1-nominal),Math.abs(t.diag2-nominal)))
    const allowed=round(c.square+2*(c.saw+c.stock+c.runout+c.edge+c.paint))
    log(diff>c.square?'stop':delta>allowed?'check':'good',label+' · Scarto diagonali',fmt(diff)+' mm · soglia '+fmt(c.square)+
      ' mm. Nominale '+fmt(nominal)+' mm · scarto massimo dal nominale '+fmt(delta)+' mm.'+(delta>allowed?' Verifica riferimenti e dimensioni del gruppo.':''))
  }
  if(!frames.length)log('check','Vano libero','Non c’è una cassa da assemblare. Verifica gli attacchi del frontale e i supporti esterni.')
  const span=Math.max(...frames.map(f=>f.clamp||f.width),0)
  if(span)log(!g.span||!g.clamps||!g.needed?'check':g.span<span||g.clamps<g.needed?'stop':'good',file.family?'Apertura di serraggio':'Serraggio in larghezza',
    'Larghezza massima '+fmt(span)+' mm senza protezioni · '+g.clamps+' morsetti su '+g.needed+' richiesti dal piano di prova.')
  if(!dryFit(file))log(!g.minutes||!g.available?'check':g.minutes>=g.available?'stop':'good','Tempo di montaggio',
    g.minutes&&g.available?'Margine sul tempo utile dichiarato '+fmt(g.available-g.minutes)+' min.':'Cronometra la prova. Ricava il tempo utile dalla scheda della colla alle condizioni reali.')
  const actions=['Ho provato il montaggio completo a secco e segnato versi, pezzi e ordine.',
    'Ho provato gli utensili su scarto, verificato battute e spessori reali.',
    'Ho disposto protezioni, morsetti e riscontri senza ostruire i giunti.',
    dryFit(file)?'Ho provato gli innesti e ogni kit su scarto, controllato le sedi e verificato l’accesso per il serraggio.':
    'Ho controllato superfici di incollaggio, colla e tempi sulla scheda tecnica.']
  for(const note of m.hardwareWarnings||[])actions.push('Ho verificato l’avviso sulla ferramenta. '+note)
  if(motion.length)actions.push('Ho verificato sul mobile le aperture e gli ingombri di maniglie, slitte e cerniere.')
  if(units.some(u=>u.q.backMode==='dominoInner'))actions.push('Ho provato gli innesti di S1 interna prima di chiudere i fianchi e i piani.')
  if(units.some(u=>u.model.mortises.some(h=>h.through)))actions.push('Ho verificato le uscite sul retro di S1, il rifilo o la sporgenza e la posizione di chiodini o viti lontano dalle mortase.')
  if(units.some(u=>u.model.groove))actions.push('La schiena entra nelle cave prima della chiusura dell’ultimo fianco.')
  if(m.parts.some(o=>o.mitres?.length))actions.push('Ho verificato punte lunghe, chiusura degli angoli a 45° e squadro a secco.')
  if(file.table?.top==='solid')actions.push('Ho controllato la corsa dei fissaggi trasversali e lasciato libero il movimento del piano.')
  if(file.volume?.lid)actions.push('Il coperchio resta rimovibile e ho provato il gioco e il ritegno.')
  if(m.tenons.length)actions.push('Ho verificato inserimento dei DOMINO e chiusura delle spalle senza forzare.')
  if(m.holes.length||m.devices?.length)actions.push('Ho verificato accesso alle viti, alle dime e agli impianti dopo la chiusura.')
  if(units.some(u=>u.q.builtin))actions.push('Ho verificato gli incassi con i componenti reali.')
  return {rows,actions,ready:rows.every(r=>r.state==='good')}
}
