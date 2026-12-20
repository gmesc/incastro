import {round,fmt} from './misure.js'
import {faceLabel} from './ferramenta.js'
import {transverse} from './tagli.js'
import {processDefaults} from './opzioni.js'

export const machineNames={
  bench:'Controllo manuale',tsc:'Festool TSC 55 KEB',dewalt:'DeWalt DWE 7492',mitre:'Festool KS 120 REB',
  plane:'Festool EHL 65 EQ',router:'Festool OF 1400 EBQ',jig:'Festool PSC 420 EB',drill:'Foratura manuale',
  domino:'Festool DOMINO DF 500',sand:'Festool ETS 125 REQ',fit:'Montaggio a secco'
}
const keyOf=r=>[r.x,r.y,r.w,r.h].map(round).join('/')
const sz=(...list)=>list.map(fmt).join(' × ')
const sectionOf=r=>sz(r.w,r.h)+' da X '+fmt(r.x)+' Y '+fmt(r.y)
export const headline=c=>machineNames[c.tool]+' · '+c.setup
const tableTool=(stock,c)=>(c.saw||stock.saw)==='dewalt'
function limits(stock,e,c,t){
  const a=[]
  if(tableTool(stock,c)){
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
export function buildOperations(ctx,opt=processDefaults()){
  const {model:m,stock:s,layout}=ctx,e=ctx.units[0].q.estimate
  const ops=[],before=new Map(),sheetOf=new Map(),warn=[]
  function task(tool,setup,detail,part,time,dependencies=[],notes=[],origin={}){
    const id='P'+String(ops.length+1).padStart(4,'0')
    const deps=[...new Set(dependencies.filter(Boolean))]
    ops.push({id,tool,setup,detail,part,time:round(time),deps,notes,...origin})
    return id
  }
  const initial=task('bench','Verifiche preliminari','Controlla versione, materiali, spessori, dime, solco su scarto, appoggi, protezioni e aspirazione.','Progetto',e.setup)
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
      const ks=opt.mitre&&cross&&c.length<=opt.mitreMax&&sheet.t<=opt.mitreDepth&&opt.ksKerf===k&&parent!==start&&
        vertical&&c.section.w>c.section.h&&!c.sequence
      const tool=ks?'mitre':c.saw||s.saw
      const label=(cross?'Trasversale ':'Longitudinale ')+fmt(c.size)+' mm · lama '+fmt(k)
      const desc='Taglio '+(j+1)+' · '+sectionOf(c.section)+' · asse '+c.axis.toUpperCase()+' · corsa '+fmt(c.length)+(c.sequence?' · vena '+c.sequence:'')
      const notes=ks?['Verifica appoggio, serraggio e capacità effettiva della troncatrice.']:limits(s,e,c,sheet.t)
      const id=task(tool,label,desc,code,ks?opt.mitreTime:e[tool],[parent],notes,{sheet:i,cut:j})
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
  const complete=[]
  for(const o of m.parts){
    if(!before.has(o.id))continue
    const code=o.id
    let last=task('bench','Identificazione',sheetOf.get(o.id)+' · '+o.name+' · '+sz(o.a,o.b,o.t)+(o.sequence?' · gruppo '+o.sequence+' · conserva il verso del foglio.':''),code,.2,[before.get(code)])
    if(opt.plane&&o.mat!=='mdf'&&o.mat!=='bianco'&&!o.layers&&o.t<=65&&o.mat!=='betulla')
      last=task('plane','Solo se previsto sovrametallo','Preparazione coste di massello. Conserva le misure finite e i riferimenti di giunzione.',code,opt.planeTime,[last],['Verifica il grezzo. Non asportare dal pezzo già a misura.'])
    const groove=o.channel||m.groove
    if(o.groove&&groove){
      const g=groove
      last=task('router','Cava Ø '+fmt(g.bit)+' · prof. '+fmt(g.depth)+' · offset '+fmt(g.offset),o.groove.face+
        ' · larghezza '+fmt(g.width)+' · sviluppo '+fmt(o.groove.length)+' · prova l’inserimento su scarto.',code,e.channel,[last])
    }
    if(o.bevel)last=task('tsc','Smusso del listello','Controllo del verso e sezione a 45° in tavola. Verifica supporto della guida e profondità utile.',code,e.tsc,[last],['Verifica la configurazione per il taglio inclinato.'])
    const sets=new Map()
    for(const hole of [...m.byPart[o.id]||[],...m.holesByPart[o.id]||[]]){
      const dom=hole.joint!=null
      const setup=dom?'Fresa Ø '+fmt(hole.d)+' · battuta '+fmt(hole.stop)+' · apertura '+fmt(hole.width):
        'Punta Ø '+fmt(hole.d)+' · prof. '+fmt(hole.depth)
      const k=setup+'/'+hole.side
      if(!sets.has(k))sets.set(k,{tool:dom?'domino':'drill',setup,side:hole.side,holes:[]})
      sets.get(k).holes.push(hole)
    }
    for(const {tool,setup,side,holes} of sets.values()){
      const label=holes.map(a=>a.kind==='threaded'?a.id+' / '+a.group+' · '+a.label+' '+a.other:a.id).join(', ')
      const face=faceLabel[side]||({sotto:'inferiore',sopra:'superiore',basso:'bassa',alto:'alta'})[side]||side
      last=task(tool,setup,'Faccia '+face+' · '+(holes.length===1?'1 centro':holes.length+' centri')+' · '+label+' · vedi tavola '+code,code,
        holes.length*(tool==='domino'?e.mortise:opt.drill),[last])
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
    if(opt.sand)last=task('sand','Levigatura secondo finitura','Solo se adatta alla superficie · preserva spigoli, rivestimenti e piani di battuta.',code,e.sanding,[last])
    complete.push(last)
  }
  if(complete.length)task('fit','Verifica prima della colla','Prova le coppie, la schiena, la squadra e la corsa delle ante. Apri la lista di controllo.', 'Insieme',complete.length*e.assembly,complete)
  return {ops,warn}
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
  const {ops,warn}=buildOperations(ctx,settings)
  const e=ctx.units[0].q.estimate,baseline=metrics(ops,e)
  const best=[baseline,metrics(schedule(ops,'batch'),e),metrics(schedule(ops,'order'),e)]
    .sort((a,b)=>a.minutes-b.minutes||a.changes-b.changes||a.settings-b.settings)[0]
  return {baseline,best,current:settings.machine?best:baseline,warn}
}
export function processRows(batch,done=new Set()){
  return [['Ordine','ID','Macchina','Regolazione','Pezzo o foglio','Istruzioni','Minuti operativi','Dopo','Da verificare','Fatto'],
    ...batch.ops.map((o,i)=>[i+1,o.id,machineNames[o.tool],o.setup,o.part,o.detail,fmt(o.time),o.deps.join(', '),o.notes.join(' '),done.has(o.id)?'Sì':'No'])]
}
