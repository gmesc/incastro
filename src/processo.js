import {dryFit} from './serraggio.js'
import {connectors,fleetDefaults,bladeFor,rails,mitreOptionsFor} from './parco.js'
import {assemblyTask,connectorText,connectorWarning,connectorLabel} from './connettori.js'
import {cutSize} from './bordi.js'
import {materials,lrCandidates} from './consumi.js'
import {shortSide} from './coste.js'
import {movementText} from './famiglie.js'
import {round,fmt} from './misure.js'
import {faceLabel} from './ferramenta.js'
import {transverse} from './tagli.js'
import {gripJobs,gripNote} from './prese.js'
import {processDefaults} from './opzioni.js'

export const machineNames={
  csc:'Festool CSC SYS 50',ks60:'Festool KAPEX KS 60 E',xl:'Festool DOMINO XL DF 700',
  lr32:'Festool OF 1400 + LR 32',ka:'Festool CONTURO KA 65',mfk:'Festool MFK 700 KA',pending:'Da assegnare',
  bench:'Controllo manuale',tsc:'Festool TSC 55 KEB',dewalt:'DeWalt DWE 7492',mitre:'Festool KS 120 REB',
  bevel:'Taglio inclinato',plane:'Festool EHL 65 EQ',router:'Festool OF 1400 EBQ',jig:'Festool PSC 420 EB',drill:'Foratura manuale',
  domino:'Festool DOMINO DF 500',sand:'Festool ETS 125 REQ',fit:'Montaggio a secco'
}
const keyOf=r=>[r.x,r.y,r.w,r.h].map(round).join('/')
const sz=(...list)=>list.map(fmt).join(' × ')
const sectionOf=r=>sz(r.w,r.h)+' da X '+fmt(r.x)+' Y '+fmt(r.y)
export const headline=c=>machineNames[c.tool]+' · '+c.setup
const tableTool=(stock,c)=>(c.saw||stock.saw)==='dewalt'
function limits(stock,e,c,t){
  const a=[]
  if(c.saw==='csc'){
    if(t>48||Math.max(c.section.w,c.section.h)>stock.benchMax||
      (transverse(c.axis,c.section)?c.length>stock.cross:c.size>stock.fence))a.push('Sezione fuori dai limiti del banco CSC SYS 50.')
  }else if(tableTool(stock,c)){
    if(t>77)a.push('Spessore oltre il limite nominale a 90°.')
    if(Math.max(c.section.w,c.section.h)>e.benchMax)a.push('Sezione oltre il limite di movimentazione impostato per il banco.')
    if(transverse(c.axis,c.section)){
      if(!e.cross||c.length>e.cross)a.push('Corsa trasversale del banco assente o insufficiente. Verifica la configurazione.')
    }else if(c.size>e.fence)a.push('Quota oltre la guida parallela impostata.')
  }else{
    if(t>55)a.push('Spessore oltre la profondità nominale della TSC.')
    if(!e.rail||c.length>e.rail)a.push(e.rail?'Corsa utile TSC insufficiente.':'Imposta la corsa utile del binario TSC.')
  }
  return a
}
// Un taglio dipende dalla passata che crea la sua sezione. Due sezioni già
// separate possono cambiare ordine. Non si riassegna la sega se varia il solco.
export function mitreSummary(opt,report){
  const {assigned,candidates,tooWide,tooThick,kerfs}=report
  const missing=[!opt.mitreMax&&'larghezza utile',!opt.mitreDepth&&'spessore utile',!opt.ksKerf&&'solco misurato'].filter(Boolean)
  const reasons=[]
  if(tooWide)reasons.push(tooWide+' oltre la larghezza utile')
  if(tooThick)reasons.push(tooThick+' oltre lo spessore utile')
  if(kerfs.length)reasons.push('solco del piano '+[...new Set(kerfs)].map(fmt).join(' / ')+' mm, diverso dai '+fmt(opt.ksKerf)+' mm della troncatrice')
  const message=!opt.mitre?'Proposta disattivata.':
    missing.length?'Per abilitare la proposta indica '+missing.join(', ')+'.':
    !candidates?'Nessun taglio trasversale compatibile su pezzi già sezionati. Sono esclusi i tagli iniziali e le sequenze a vena continua.':
    assigned+' di '+candidates+' tagli trasversali assegnati.'+(reasons.length?' Esclusioni · '+reasons.join(' · ')+'.':'')
  return {...report,missing,message}
}

export function buildOperations(ctx,opt=processDefaults()){
  const {model:m,stock:s,layout}=ctx,e=ctx.units[0].q.estimate
  const f={...fleetDefaults(),...ctx.file?.fleet}
  const ks=mitreOptionsFor(f,opt)
  const rail=rails.find(r=>r.name===f.rail)
  let lrCount=0
  const mitre={assigned:0,candidates:0,tooWide:0,tooThick:0,kerfs:[]}
  const ops=[],before=new Map(),sheetOf=new Map(),warn=[]
  const missing=new Set()
  if(rail&&e.rail>rail.length)warn.push('Corsa TSC oltre la lunghezza del binario selezionato.')
  if(f.mfk&&!f.ka)warn.push('Rifilo MFK sospeso · seleziona anche la bordatura KA 65.')
  if(opt.mitre&&!f[f.ks])warn.push('Troncatrice disattivata nella dotazione.')
  function task(tool,setup,detail,part,time,dependencies=[],notes=[],origin={}){
    const blade=bladeFor(f,tool)
    if(blade){
      detail+=' · lama '+blade.tooth+' #'+blade.code
      const cut=tool==='tsc'?s.tsc:tool==='csc'?s.csc:ks.ksKerf
      if(blade.kerf!==cut)notes.push('Solco impostato diverso dalla larghezza nominale della lama. Verifica la misura prima del taglio.')
      if(['alu','abrasive'].includes(blade.use))notes.push('Lama speciale · verifica la compatibilità con il materiale.')
    }
    if(tool==='tsc'&&rail)detail+=' · '+rail.name
    if(f[tool]===false||tool==='lr32'&&!f.router){
      const message=machineNames[tool]+' non disponibile.'
      missing.add(message);notes.push(message);tool='pending'
    }
    const id='P'+String(ops.length+1).padStart(4,'0')
    const deps=[...new Set(dependencies.filter(Boolean))]
    ops.push({id,tool,setup,detail,part,time:round(time),deps,notes,...origin})
    return id
  }
  const initial=task('bench','Verifiche preliminari','Controlla versione, materiali, spessori, dime, solco su scarto, appoggi, protezioni e aspirazione.','Progetto',e.setup)
  if(m.detailIssue)task('pending','Dettagli sospesi',m.detailIssue,'Progetto',0,[initial],[m.detailIssue])
  if(layout.unplaced.length)warn.push('Senza collocazione · '+layout.unplaced.join(', '))
  const pending=m.parts.flatMap(o=>(o.cutouts||[]).filter(c=>!c.checked||c.issue).map(c=>c.id))
  if(pending.length)warn.push('Scassi provvisori. Conferma dime e controlli di posa prima del taglio · '+pending.join(', '))
  warn.push(...ctx.conflicts||[],...m.hardwareIssues,...m.issues,...m.fitIssues||[],...m.hardwareWarnings||[])
  for(const [i,sheet] of layout.sheets.entries()){
    const code='F'+(i+1),trim=s.trim,raw=s.saw==='mixed'?'tsc':s.saw,kerf=s.kerf
    const root={x:trim,y:trim,w:round(sheet.w-2*trim),h:round(sheet.h-2*trim)}
    const spec=sz(sheet.w,sheet.h,sheet.t)+' mm · '+sheet.material
    let start=task('bench','Controllo fogli',spec+' · marca faccia a vista, origine e verso della fibra.',code,.5,[initial])
    if(trim){
      const notes=limits(s,e,{section:{w:sheet.w,h:sheet.h},axis:'x',length:sheet.h,size:trim},sheet.t)
      if(raw==='tsc'&&e.rail>=sheet.h&&e.rail<sheet.w)notes.push('Binario più corto del lato lungo.')
      start=task(raw,'Rifilo '+fmt(trim)+' mm','Quattro lati · '+spec+' · rettangolo utile '+sz(root.w,root.h),code,4*e[raw],[start],notes)
    }
    const origins=new Map([[keyOf(root),start]])
    for(const [j,c] of sheet.cuts.entries()){
      const parent=origins.get(keyOf(c.section))
      if(!parent)throw Error(code+' · Dipendenza non trovata per la sezione '+sectionOf(c.section)+'.')
      origins.delete(keyOf(c.section))
      const {x,y,w,h}=c.section,k=c.kerf??kerf,vertical=c.axis==='x',cross=transverse(c.axis,c.section)
      const secondary=cross&&parent!==start&&vertical&&w>h&&!c.sequence
      let onMitre=false
      if(secondary){
        mitre.candidates++
        if(c.length>ks.mitreMax)mitre.tooWide++
        else if(sheet.t>ks.mitreDepth)mitre.tooThick++
        else if(ks.ksKerf!==k)mitre.kerfs.push(k)
        else if(ks.mitre){onMitre=true;mitre.assigned++}
      }
      const tool=onMitre?f.ks:c.saw||s.saw
      const label=(cross?'Trasversale ':'Longitudinale ')+fmt(c.size)+' mm · lama '+fmt(k)
      const desc='Taglio '+(j+1)+' · '+sectionOf(c.section)+' · asse '+c.axis.toUpperCase()+' · corsa '+fmt(c.length)+(c.sequence?' · vena '+c.sequence:'')
      const notes=onMitre?['Verifica appoggio, serraggio e capacità effettiva della troncatrice.']:limits(s,e,c,sheet.t)
      const id=task(tool,label,desc,code,onMitre?ks.mitreTime:e[tool],[parent],notes,{sheet:i,cut:j})
      const a=vertical?{x,y,w:c.size,h}:{x,y,w,h:c.size}
      const b=vertical?{x:x+c.size+k,y,w:w-c.size-k,h}:{x,y:y+c.size+k,w,h:h-c.size-k}
      origins.set(keyOf(a),id)
      if(Math.min(b.w,b.h)>.0001)origins.set(keyOf(b),id)
    }
    for(const o of sheet.items){
      const parent=origins.get(keyOf(o))
      if(!parent)throw Error('Taglio senza origine · '+o.id)
      before.set(o.id,parent);sheetOf.set(o.id,code)
    }
  }
  const locks=new Map()
  for(const h of m.connectors?.cuts||[]){
    if(!locks.has(h.part))locks.set(h.part,[])
    locks.get(h.part).push(h)
  }
  const complete=[],ready=new Map()
  for(const o of m.parts){
    if(!before.has(o.id))continue
    const code=o.id
    let last=task('bench','Identificazione',sheetOf.get(o.id)+' · '+o.name+' · '+sz(cutSize(o).a,cutSize(o).b,o.t)+(o.sequence?' · gruppo '+o.sequence+' · conserva il verso del foglio.':''),code,.2,[before.get(code)])
    if(opt.plane&&o.mat!=='mdf'&&o.mat!=='bianco'&&!o.layers&&o.t<=65&&o.mat!=='betulla')
      last=task('plane','Solo se previsto sovrametallo','Preparazione coste di massello. Conserva le misure finite e i riferimenti di giunzione.',code,opt.planeTime,[last],['Verifica il grezzo. Non asportare dal pezzo già a misura.'])
    // Tutti i centri sono riferiti agli spigoli finiti, dopo la bordatura.
    if(o.bandIssue)warn.push(code+' · '+o.bandIssue)
    if(o.blank){
      const edge=o.blank
      last=task('ka','Bordatura · '+fmt(edge.thickness)+' mm',edge.label+' · finito '+sz(o.a,o.b,o.t),code,edge.length/1000*f.bandTime,[last],
        ['Verifica le misure finite prima di tracciare fori e mortase.'])
      if(f.mfk)last=task('mfk','Rifilo del bordo',edge.label,code,edge.length/1000*f.flushTime,[last])
      else last=task('bench','Verifica del rifilo','Rifila a misura prima delle altre lavorazioni.',code,0,[last],['Rifilo manuale da programmare.'])
    }
    for(const cut of o.mitres||[]){
      last=task('bevel','Costa a 45° · '+cut.edge,
        'Punta lunga '+cut.longFace+' · '+fmt(o.size[cut.axis])+' mm · misura interna '+fmt(shortSide(o,cut.axis))+' mm'+
        (cut.other?' · accoppia con '+cut.other:'.'),code,e.tsc,[last],
        ['Scegli una macchina idonea e verifica inclinazione, profondità, appoggi e campione. Tempo stimato come una passata della sega a immersione.'])
    }
    const groove=o.channel||m.groove
    if(o.groove&&groove){
      const g=groove
      last=task('router','Cava Ø '+fmt(g.bit)+' · prof. '+fmt(g.depth)+' · offset '+fmt(g.offset),o.groove.face+
        ' · larghezza '+fmt(g.width)+' · sviluppo '+fmt(o.groove.length)+' · prova l’inserimento su scarto.',code,e.channel,[last])
    }
    for(const r of o.routes||[]){
      last=task('router',(r.type==='track'?'Pista ':'Cava ')+r.source+' · '+r.face+' · prof. '+fmt(r.depth),
        (o.kind==='V'?'Dal basso ':'Da sinistra ')+fmt(r.start)+' – '+fmt(r.start+r.length)+' · dal retro '+fmt(r.offset)+
        ' · larghezza '+fmt(r.width)+(r.bit?' · fresa Ø '+fmt(r.bit):'')+' · verifica gli arresti su scarto.',code,e.channel,[last])
    }
    for(const op of o.operations||[]){
      last=task(op.tool,op.title,op.note+' · vedi tavola '+code,code,op.tool==='tsc'?e.tsc:op.tool==='bench'?0:opt.gripTime??processDefaults().gripTime,[last],['Tempo indicativo per gruppo. Verifica quote, accessibilità, utensile e componenti sul campione.'])
    }
    if(o.recessIssue){
      last=task('pending','Presa sospesa',o.recessIssue,code,0,[last],[o.recessIssue])
    }else if(o.recess){
      for(const job of gripJobs(o.recess)){
        const notes=[job.check]
        if(o.recessNote)notes.push(o.recessNote)
        last=task('router',job.setup,job.action+' · '+gripNote(o.recess)+' · vedi tavola '+code,code,
          opt.gripTime??processDefaults().gripTime,[last],notes)
      }
    }
    if(o.bevel)last=task('tsc','Smusso del listello','Controllo del verso e sezione a 45° in tavola. Verifica supporto della guida e profondità utile.',code,e.tsc,[last],['Verifica la configurazione per il taglio inclinato.'])
    const sets=new Map()
    const candidates=lrCandidates(m.holesByPart[o.id]||[],o,f)
    lrCount+=candidates.size
    for(const hole of [...m.byPart[o.id]||[],...m.holesByPart[o.id]||[]]){
      const dom=hole.joint!=null
      const setup=dom?'Fresa Ø '+fmt(hole.d)+(hole.through?' · S1 passante · verifica il lato di uscita':' · battuta '+fmt(hole.stop))+' · apertura '+fmt(hole.width):
        'Punta Ø '+fmt(hole.d)+' · prof. '+fmt(hole.depth)
      const work=dom?(hole.machine==='xl'?'xl':'domino'):candidates.has(hole)?'lr32':'drill'
      const k=work+'/'+setup+'/'+hole.side+(work==='lr32'?'/'+hole.u:'' )
      if(!sets.has(k))sets.set(k,{tool:work,setup:work==='lr32'?setup+' · asse '+fmt(hole.u)+' · '+f.rail32:setup,side:hole.side,holes:[]})
      sets.get(k).holes.push(hole)
    }
    for(const {tool,setup,side,holes} of sets.values()){
      const label=holes.map(a=>a.kind==='threaded'?a.id+' / '+a.group+' · '+a.label+' '+a.other:a.id).join(', ')
      const face=faceLabel[side]||({sotto:'inferiore',sopra:'superiore',basso:'bassa',alto:'alta'})[side]||side
      last=task(tool,setup,'Faccia '+face+' · '+(holes.length===1?'1 centro':holes.length+' centri')+' · '+label+' · vedi tavola '+code,code,
        holes.length*(tool==='domino'?e.mortise:tool==='xl'?f.xlTime:tool==='lr32'?f.lrTime:opt.drill),[last],
        tool==='lr32'?['Conferma battuta, origine della fila e corsa utile sul binario.']:[])
      for(const h of holes)if(h.flare){
        last=task('drill','Svasatura 90° · Ø '+fmt(h.flare),
          'Faccia '+face+' · '+h.id+' / '+h.group+' · '+h.label+' '+h.other+' · su preforo Ø '+fmt(h.d)+
          ' · '+(({hard:'legno duro',soft:'legno tenero',custom:'valore da prova'})[h.wood]||'supporto da verificare')+' · vedi tavola '+code,
          code,opt.drill,[last],['Verifica svasatore e misura finale su campione.'])
      }
    }
    for(const n of o.notches||[])last=task('jig','Scassi ferramenta',n.label+' · '+sz(n.w,n.h)+' · vedi tavola '+code,code,e.notch,[last])
    for(const c of o.cutouts||[]){
      const notes=c.issue?['Lavorazione sospesa. '+c.issue]:c.checked?[]:['Dima reale non confermata.']
      const label=c.id+' · '+c.label+' · centro da sinistra '+fmt(c.x)+', dal fronte '+fmt(c.y)
      if(c.w===c.d&&c.w===2*c.r){
        last=task('drill','Foro passante Ø '+fmt(c.w),label+' · spessore '+fmt(o.t),code,opt.drill,[last],notes)
      }else{
        const desc=label+' · '+sz(c.w,c.d)+' · R '+fmt(c.r)
        last=task('jig','Sgrossatura scasso',desc+' · conserva il margine per la finitura prevista.',code,opt.curve,[last],notes)
        if(opt.cutout)last=task('router','Rifilo su dima',desc+' · verifica raggio, sporgenza utile e compensazione della dima.',code,opt.route,[last],notes)
      }
    }
    for(const h of locks.get(code)||[]){
      const sub=ctx.units[o.module??0].q
      const unavailable=h.tool==='domino'&&!sub.domino.bit8||h.tool==='xl'&&!sub.domino.xl14
      const lr=h.tool==='lr32'
      const disabled=lr&&(!f.lr32||!f.router||o.size[1]>rails.find(r=>r.name===f.rail32).length)
      const notes=[]
      if(unavailable)notes.push('Attiva la fresa Ø '+h.d+' richiesta dal connettore.')
      if(disabled)notes.push('Verifica OF 1400, LR 32 e lunghezza del binario forato.')
      if(h.jig)notes.push('Determina l’arresto con la dima e verifica su scarto.')
      if(h.through)notes.push('Foro passante · prepara un martire e verifica il lato di uscita.')
      if(lr&&!disabled)lrCount++
      const setup=(h.system||connectors[h.key][0])+' · Ø '+h.d+(h.round?'':' · apertura '+fmt(h.width))+' · '+h.depthText
      last=task(unavailable||disabled?'pending':h.tool,setup,connectorText(h),code,
        h.tool==='domino'?e.mortise:h.tool==='xl'?f.xlTime:lr?f.lrTime:opt.drill,[last],notes)
    }
    if(opt.sand)last=task('sand','Levigatura secondo finitura · '+f.grit,'Solo se adatta alla superficie · preserva spigoli, rivestimenti e piani di battuta.',code,e.sanding,[last])
    complete.push(last)
    ready.set(code,last)
  }
  for(const item of m.connectors?.assembly||[]){
    complete.push(task('bench','Fissaggio manuale',assemblyTask(item),item.edge,0,[ready.get(item.edge),ready.get(item.face)].filter(Boolean)))
  }
  for(const item of m.connectors?.missing||[]){
    const msg=connectorWarning(item)
    warn.push(msg)
    complete.push(task('pending',item.system||connectorLabel(item.key),msg,'Connettori',0,[initial],[msg]))
  }
  if(m.connectors?.groups.length){
    const n=m.connectors.groups.length
    complete.push(task('bench','Prova dei connettori smontabili',n+' kit · verifica gli assi abbinati K e l’accesso al serraggio.','Connettori',f.lockTime*n,complete))
  }
  if(complete.length){
    const file=ctx.file
    if(file?.family==='table'){
      const tops=m.parts.filter(o=>o.role==='tabletop')
      if(tops.length>1)complete.push(task('bench','Prova delle giunzioni delle tavole','Verifica accostamento e verso della vena prima dell’incollaggio.',
        tops.map(o=>o.id).join(', '),e.assembly*(tops.length-1),complete))
      complete.push(task('bench','Prova dei fissaggi del piano',movementText(file),'Piano',e.assembly,complete,
        file.table.top==='solid'&&(!file.table.movement||file.table.travel<file.table.movement)?['Corsa stagionale da verificare.']:[]))
    }
    task('fit',dryFit(file)?'Verifica prima del serraggio':'Verifica prima della colla',file?.family?'Controlla tutte le battute, la squadra e gli appoggi.':
      'Prova le coppie, la schiena, la squadra e la corsa delle ante. Apri la lista di controllo.', 'Insieme',m.parts.filter(o=>before.has(o.id)).length*e.assembly,complete)
  }
  warn.push(...missing)
  const supplies=materials(ctx.file,m,warn,opt.sand)
  return {ops,warn,supplies,lrCount,mitreReport:mitreSummary(ks,mitre)}
}
function metrics(ops,e){
  const machines=new Map(),runs=[]
  let previous=null,changes=0,settings=0,time=0
  for(const o of ops){
    const different=previous&&previous.tool!==o.tool,setting=previous&&headline(o)!==headline(previous)
    if(different)changes++
    if(setting)settings++
    if(setting||!previous)runs.push({tool:o.tool,setup:o.setup,items:[]})
    runs.at(-1).items.push(o)
    const extra=(different?e.transfer:0)+(setting&&!['bench','fit'].includes(o.tool)?e.setup:0)
    if(!machines.has(o.tool))machines.set(o.tool,{tool:o.tool,minutes:0,items:0,settings:0})
    const m=machines.get(o.tool)
    m.items++;m.minutes+=o.time+extra;m.settings+=+!!(setting||!previous)
    time+=o.time+extra
    previous=o
  }
  return {ops,changes,settings,minutes:round(time),cost:Math.round(time*e.rate/60*100)/100,runs,machines:[...machines.values()]}
}

// Ordinamento topologico per lotti. Capostipiti e derivati possono essere
// separati da altri compiti, mai invertiti. Le quote rimangono del foglio
// originale. Confrontiamo i costi anche con l'ordine di partenza.
function schedule(ops,mode){
  const links=new Map(),remaining=new Map(),queue=new Map()
  function ready(o){
    const key=headline(o)
    if(!queue.has(key))queue.set(key,[])
    queue.get(key).push(o)
  }
  for(const o of ops){
    if(!o.deps.length)ready(o)
    remaining.set(o,o.deps.length)
    for(const id of o.deps){
      if(!links.has(id))links.set(id,[])
      links.get(id).push(o)
    }
  }
  const result=[]
  let current,group
  while(queue.size){
    if(!queue.has(group)){
      let score=-Infinity
      for(const [k,list] of queue){
        const next=list[0],sameTool=current===next.tool
        const scoreHere=(sameTool?1e6:0)+(mode==='batch'?list.length*100:-Object.keys(machineNames).indexOf(next.tool)*1000)-Number(next.id.slice(1))*.001
        if(scoreHere>score){score=scoreHere;group=k}
      }
    }
    const bucket=queue.get(group),op=bucket.shift()
    if(!bucket.length)queue.delete(group)
    result.push(op);current=op.tool
    for(const next of links.get(op.id)||[]){
      remaining.set(next,remaining.get(next)-1)
      if(!remaining.get(next))ready(next)
    }
  }
  if(result.length!==ops.length)throw Error('Ciclo nel piano di lavorazione.')
  return result
}
export function production(ctx,settings=ctx.file.process||processDefaults()){
  const {ops,warn,mitreReport,supplies,lrCount}=buildOperations(ctx,settings)
  const e=ctx.units[0].q.estimate,baseline=metrics(ops,e)
  const best=[baseline,metrics(schedule(ops,'batch'),e),metrics(schedule(ops,'order'),e)]
    .sort((a,b)=>a.minutes-b.minutes||a.changes-b.changes||a.settings-b.settings)[0]
  return {baseline,best,current:settings.machine?best:baseline,warn,mitreReport,supplies,lrCount}
}
export function processRows(batch,done=new Set()){
  return [['Ordine','ID','Macchina','Regolazione','Pezzo o foglio','Istruzioni','Minuti operativi','Dopo','Da verificare','Fatto'],
    ...batch.ops.map((o,i)=>[i+1,o.id,machineNames[o.tool],o.setup,o.part,o.detail,fmt(o.time),o.deps.join(', '),o.notes.join(' '),done.has(o.id)?'Sì':'No'])]
}
