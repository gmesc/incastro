import {setFastening} from './serraggio.js'
import {captureBench,applyBench} from './dotazioni.js'
import {fleetDefaults,orderDefaults,sawModes,locations,rails} from './parco.js'
import {cutTitles,connectorExport,connectorRows,connectorWarning,connectorNotice} from './connettori.js'
import {cutSize} from './bordi.js'
import {supplyHeaders} from './consumi.js'
import {compareFleet,headers,incompletePlan} from './confronto-officina.js'
import {switchDomino} from './domino.js'
import {machineSidebar,mountTools,syncMachines} from './utensili-ui.js'
import {production,machineNames,processRows} from './processo.js'
import {camSetting,setCam} from './eccentrici.js'
import {processDefaults,readOptions} from './opzioni.js'
import {fmt,round} from './misure.js'
import {esc,chf} from './shop-dati.js'
import {join,button,press,num,pick,check,grid,row,bar,notice,table,patch,applyButton,toolForm,bindToolForm,toolDialog} from './strumenti-ui.js'

const min=v=>fmt(Math.round(v*10)/10)+' min'
function metricsBar(plan,trial,report,e){
  const pending=plan.ops.filter(o=>o.tool==='pending').length
  const partial=incompletePlan(trial,plan)
  const checks=plan.ops.filter(o=>o.notes.length).length
  const entries=[['Tempo stimato',partial?'—':min(plan.minutes)],['Manodopera · '+fmt(e.rate)+' CHF/h',partial?'—':chf(plan.cost)],
    ['Fogli',trial.layout.sheets.length],['Cambi macchina',plan.changes],['Con avvisi',checks]]
  return '<div class="fleet-totals">'+join(entries,([k,v])=>'<div><small>'+esc(k)+'</small><b>'+esc(String(v))+'</b></div>')+'</div>'+
    (partial?notice('Stima incompleta. '+(pending?pending+' lavorazioni da assegnare. ':'')+'Controlla il piano prima di procedere.',true):'')
}
const modeNames=sawModes
const summary=(plan,partial)=>[plan.ops.length,plan.changes,plan.settings,partial?'—':min(plan.minutes),partial?'—':chf(plan.cost)]
const machineRows=plan=>plan.machines.map(m=>[machineNames[m.tool],m.items,m.settings,min(m.minutes)])
export function programBook(name,plan,done,warn,supplies=[],partial=false,locks=null){
  const rows=processRows(plan,done)
  const detail=rows.slice(1).map((a,i)=>[a[1],a[2],a[4],a[3],a[5],a[7],a[8],a[9]])
  return '<!DOCTYPE html><html lang="it"><meta charset="utf-8"><title>'+esc(name)+' · Ordine di lavoro</title>'+
    '<style>@page{size:A4 landscape;margin:10mm}body{font:12px system-ui,sans-serif;color:#16303e}table{border-collapse:collapse;width:100%;font-size:11px}td,th{text-align:left;padding:5px;border-bottom:1px solid #aeb7bc;overflow-wrap:anywhere}th{background:#eef0f2}tr{break-inside:avoid}p{max-width:92em}h1{font-size:20px}section{break-before:page}tbody tr td:last-child{min-width:25px}table td:nth-child(5){max-width:80mm}table td:nth-child(6){max-width:55mm}</style><body>'+
    '<h1>'+esc(name)+' · Lavorazioni</h1><p>'+esc(plan.ops.length+' operazioni · '+(partial?'Stima incompleta':min(plan.minutes)+' · manodopera '+chf(plan.cost))+' · '+plan.changes+' cambi di postazione')+'</p>'+
    table(['Postazione','Operazioni','Serie','Tempo con attrezzaggio'],machineRows(plan))+
    '<p>Tempi stimati. Le quote di taglio si riferiscono al foglio lordo e alla sezione della passata. Per eseguire usa anche il piano di taglio e le tavole dei pezzi.</p>'+
    (warn.length?'<p>'+esc(warn.join(' · '))+'</p>':'')+
    (supplies.length?'<h2>Materiali di consumo</h2>'+table(supplyHeaders,supplies):'')+
    (locks?.cuts.length?'<section><h2>Connettori smontabili · pannelli finiti</h2>'+table(cutTitles,connectorRows(locks))+'</section>':'')+
    '<section><h2>Sequenza · mm</h2>'+table(['ID','Macchina','Codice','Regolazione','Controllo','Dopo','Avvertenza','Fatto'],detail)+'</section></body></html>'
}
export function programDialog(api,ctx,page){
  const optimize=Boolean(page)
  const file=structuredClone(ctx.file),combined=ctx.combined,units=combined?file.modules.map(u=>u.q):[file]
  const q=units[0],e=q.estimate,s=q.stock,opt=file.process={...processDefaults(),...file.process}
  const f=file.fleet={...fleetDefaults(),...file.fleet}
  file.order={...orderDefaults(),...file.order}
  const changed=()=>{
    if(optimize)node('draft').textContent='Modifiche da salvare'
  }
  const choice=grid(pick('stock.saw','Taglio dei fogli',s.saw,Object.entries(modeNames))+
    num('stock.tsc','Solco TSC',s.tsc)+num('stock.dewalt','Solco DWE',s.dewalt))+
    grid(num('estimate.rail','Corsa utile TSC',e.rail)+num('estimate.benchMax','Sezione massima al banco',e.benchMax)+num('estimate.fence','Guida utile DWE',e.fence)+num('estimate.cross','Trasversale DWE',e.cross),4)+
    notice('Zero indica corsa da verificare. La sequenza mista conserva i solchi effettivi delle due seghe. Una passata al banco resta da verificare se manca il riscontro adatto.')+
    grid(check('mitre','Proponi '+(f.ks==='ks60'?'KS 60':'KS 120')+' sui pezzi sezionati',opt.mitre)+(f.ks==='ks60'?num('fleet.width60','KS 60 · larghezza',f.width60)+num('fleet.depth60','KS 60 · spessore',f.depth60)+num('fleet.kerf60','KS 60 · solco',f.kerf60):num('mitreMax','KS · larghezza utile',opt.mitreMax)+num('mitreDepth','KS · spessore utile',opt.mitreDepth)+num('ksKerf','KS · solco misurato',opt.ksKerf)),4)+
    '<div data-mitre role="status" aria-live="polite"></div>'+row(button('ks-spec','Capacità nominali · 305 × '+(f.ks==='ks60'?60:88)+' mm','link')+button('ks-list','Mostra tagli assegnati','link','hidden data-ks-list'))+
    notice('KAPEX solo sui tagli trasversali eleggibili a 90°, con corsa verificata e identico solco. Controlla fissaggio e appoggi.')+
    grid(check('plane','EHL 65 · solo coste idonee con sovrametallo',opt.plane)+check('cutout','OF 1400 · rifilo scassi con dima',opt.cutout)+check('sand','ETS 125 · finitura se idonea',opt.sand))
  const times=grid(join(Object.entries({rate:'Manodopera',setup:'Cambio regolazione',transfer:'Cambio macchina',tsc:'TSC · passata',dewalt:'DWE · passata',csc:'CSC · passata',mortise:'DF 500 · mortasa',channel:'OF 1400 · cava',notch:'Scasso ferramenta',sanding:'ETS · pannello',assembly:'Prova · pezzo'}),
    ([k,label])=>num('estimate.'+k,label,e[k],k==='rate'?'CHF/h':'min'))+
    (f.ks==='ks60'?num('fleet.time60','KS 60 · taglio',f.time60,'min'):num('mitreTime','KS 120 · taglio',opt.mitreTime,'min'))+
    num('fleet.xlTime','DF 700 · mortasa',f.xlTime,'min')+
    join(Object.entries({planeTime:'EHL · costa',curve:'PSC · scasso',route:'OF · rifilo',gripTime:'Presa · per fresa e pezzo',drill:'Foratura'}),([k,label])=>num(k,label,opt[k],'min')),4)
  const jobs=check('machine','Raggruppa le lavorazioni per macchina e regolazione',opt.machine)+
    '<div data-comparison></div><details data-compare><summary>Confronta macchine e configurazioni</summary><div data-strategies></div></details>'+
    '<div data-locks></div><div data-blanks></div>'+
    '<details><summary>Materiali di consumo e connettori</summary><div data-supplies></div>'+button('supplies','Distinta CSV')+'</details>'+
    '<div data-summary></div><div data-pick></div><div class="ix-jobs" data-jobs></div>'+
    bar(button('csv','CSV')+button('book','Scheda stampabile')+button('reset','Azzera spunte','link')+(optimize?'':applyButton('Salva impostazioni')))
  const title=optimize?'Ottimizza per macchina':'Piano di lavorazione'
  const content=optimize?'<div class="head"><div><h1>'+title+'</h1><p>'+esc(file.name)+' · '+(combined?'Composizione cucina':'Progetto')+'</p></div>'+
    '<div>'+page.button+'<span data-draft role="status"></span>'+applyButton('Salva impostazioni')+'</div></div>'+
    '<div class="card order machine-results"><h2>Lavorazioni</h2><div data-mitre role="status" aria-live="polite"></div>'+
    button('ks-list','Mostra tagli assegnati alla troncatrice','link','hidden data-ks-list')+jobs+'</div>':
    notice((combined?'Cucina · ':'Progetto · ')+file.name+' · Parametri e tempi modificabili. Controlla i limiti sulle macchine reali.')+
    '<details><summary>Macchine, corse e lame</summary><div class="ix-stack">'+choice+'</div></details>'+
    '<details><summary>Tempi unitari e tariffa</summary>'+times+'</details>'+jobs
  const handle=(cmd,el)=>{
    if(form.dataset.stale&&['csv','book','tool-use','ks-list','reset','store-bench','supplies','compare','locks'].includes(cmd))
      throw Error('Parametri non validi. Correggi i valori prima di continuare.')
    if(cmd.startsWith('tool-')){tools(cmd,el);return}
    if(cmd==='store-bench'||cmd==='load-bench'){
      const id=form.elements.namedItem('location').value
      if(cmd==='store-bench'){
        refresh()
        file.benches??={}
        file.benches[id]=captureBench(file)
      }else{
        const copy=structuredClone(file)
        applyBench(copy,copy.benches[id])
        api.preview(copy)
        applyBench(file,file.benches[id])
        syncMachines(settings,file,true)
        tools('tool-paint',el)
      }
      changed();refresh()
      api.notify(locations[id]+(cmd==='store-bench'?' memorizzata nella bozza.':' richiamata.'))
      return
    }
    if(cmd==='change'){
      if(el.name==='location'){syncMachines(settings,file);return}
      if(el.name==='done'){
        const id=el.dataset.id
        if(el.checked)done.add(id);else done.delete(id)
        log.save([...done]);count();if(unfinished)tasks()
        return
      }
      if(el.name==='machineFilter'){machine=el.value;tasks();return}
      if(el.name==='unfinished'){unfinished=el.checked;tasks();return}
      if(el.name==='notesOnly'){notesOnly=el.checked;tasks();return}
      if(el.name==='fastening')setFastening(file,el.value)
      else if(camSetting(el.name))setCam(file,el.name,el.value)
      else if(el.name==='domino.machine'){
        for(const u of units)switchDomino(u.domino,el.value)
      }else if(el.name.startsWith('fleet.')||el.name.startsWith('order.')){
        patch(file,el)
        if(el.name==='fleet.rail'){
          for(const u of units)u.estimate.rail=0
          form.elements.namedItem('estimate.rail').value='0'
        }
      }else patch(el.name.includes('.')?q:opt,el)
      if(combined&&/^(domino|stock|estimate|groove)\./.test(el.name)){
        const [group,key]=el.name.split('.')
        for(const unit of units.slice(1))unit[group][key]=q[group][key]
      }
      changed();refresh()
    }
    if(cmd==='ks-spec'){
      const small=f.ks==='ks60'
      if(small){f.width60=305;f.depth60=60}
      else{opt.mitreMax=305;opt.mitreDepth=88}
      changed()
      for(const key of small?['fleet.width60','fleet.depth60']:['mitreMax','mitreDepth']){
        const field=form.elements.namedItem(key)
        field.setCustomValidity('');field.value=fmt(small?f[key.split('.')[1]]:opt[key])
      }
      refresh()
    }
    if(cmd==='ks-list'){
      machine=f.ks;notesOnly=unfinished=false;refresh()
      node('pick').scrollIntoView({block:'center'})
    }
    if(cmd==='reset'){done.clear();log.save([]);tasks();count()}
    if(cmd==='locks'){
      const locks=currentTrial.model.connectors
      api.csv('Connettori smontabili',[cutTitles,...connectorExport(locks)],file.name)
    }
    if(cmd==='supplies')api.csv('Materiali di consumo',[supplyHeaders,...report.supplies],file.name)
    if(cmd==='compare')api.csv('Confronto macchine',[[...headers,'Attività per macchina','Dettagli'],...comparisons.map(r=>r.row.concat(r.load,r.issues.join(' · ')))],file.name)
    if(cmd==='csv')api.csv('Lavorazioni',processRows(plan,done),file.name)
    if(cmd==='book')api.saveFile(' - Lavorazioni.html',programBook(file.name,plan,done,report.warn,report.supplies,incompletePlan(currentTrial,plan),currentTrial.model.connectors),'text/html;charset=utf-8',file.name)
    if(cmd==='save'){
      refresh()
      api.commit(file)
      if(optimize){node('draft').textContent='';api.notify('Impostazioni degli utensili salvate nel progetto.')}
      else api.close()
    }
  }
  const onError=cmd=>{
    if(!['change','ks-spec','save','store-bench'].includes(cmd))return
    form.dataset.stale='true'
    if(optimize)node('draft').textContent='Rivedi i parametri'
    node('mitre').innerHTML=notice('Sequenza sospesa. Controlla i parametri per ricalcolare le lavorazioni.',true)
    node('ks-list').hidden=true
    for(const k of ['comparison','locks','blanks','supplies','strategies','jobs','pick','summary'])node(k).replaceChildren()
    form.querySelector('[data-ix=supplies]').disabled=true
    for(const button of form.querySelectorAll('[data-ix=csv],[data-ix=book],[data-ix=reset]'))button.disabled=true
  }
  let form,settings
  if(optimize){
    page.work.innerHTML='<div class="page">'+toolForm('ixOptimize',content)+'</div>'
    page.panel.innerHTML=page.header+machineSidebar(file,q,opt,combined,page.section)
    settings=page.panel.querySelector('.optimizer-settings')
    form=bindToolForm(page.work.querySelector('#ixOptimize'),handle,{settings,onError})
  }else form=toolDialog(api,title,'ixPlan',content,handle,{cls:'ix-wide',onError})
  let currentTrial,comparisons,report,plan,log,done,machine='',unfinished=false,notesOnly=false
  const node=key=>form.querySelector('[data-'+key+']')
  const tools=optimize?mountTools(settings,file,api,refresh,changed):null
  function compare(){
    if(!node('compare').open||form.dataset.stale)return
    comparisons=compareFleet(file,api.preview,currentTrial,report)
    node('strategies').innerHTML=notice('Stesso progetto, stessa tariffa · '+fmt(e.rate)+' CHF/h. Pannelli acquistati, scarto e recupero in m². I tempi comprendono i cambi. Apri una dotazione per vedere le attività per macchina. Le prove con una troncatrice o una DOMINO ne simulano la disponibilità senza modificare il progetto.')+
      table(headers,comparisons.map(r=>r.row))+button('compare','Confronto CSV')+
      join(comparisons,r=>'<details><summary>'+esc(r.name)+' · '+r.issues.length+(r.issues.length===1?' verifica':' verifiche')+'</summary>'+(r.load?notice(r.load):'')+join(r.issues,v=>notice(v))+'</details>')
  }
  node('compare').ontoggle=compare
  function count(){
    const n=plan.ops.filter(o=>o.notes.length).length
    node('summary').innerHTML=notice(done.size+' / '+plan.ops.length+' verificate · '+n+' con indicazioni da controllare.'+
      (report.warn.length?' Piano provvisorio · '+report.warn.slice(0,5).join(' / '):''),!!(n||report.warn.length))
  }
  function tasks(){
    const list=plan.ops.map((o,i)=>({...o,index:i+1})).filter(o=>(!machine||machine===o.tool)&&(!unfinished||!done.has(o.id))&&(!notesOnly||o.notes.length))
    node('jobs').innerHTML=join(list,o=>`<label class="ix-check ix-job">
      <input type="checkbox" data-id="${o.id}" name="done" ${done.has(o.id)?'checked':''}>
      <span><b>${o.index} · ${esc(machineNames[o.tool])} · ${esc(o.part)} · ${esc(o.setup)}</b>
      <br>${esc(o.detail)}<br><small>${esc(o.id+' · '+min(o.time)+(o.deps.length?' · dopo '+o.deps.join(', '):''))}</small>
      ${o.notes.length?'<br><strong>'+esc(o.notes.join(' '))+'</strong>':''}</span></label>`)||notice('Nessuna lavorazione con questi filtri.')
  }
  function refresh(){
    if(Array.from(form.elements).some(field=>field.matches('[data-n]:invalid')))
      throw Error('Controlla i valori numerici degli utensili.')
    readOptions({process:opt,fleet:f,order:file.order,fastening:file.fastening})
    const rail=rails.find(r=>r.name===f.rail)
    if(rail&&e.rail>rail.length)throw Error('La corsa utile supera la lunghezza del binario. Controlla la misura.')
    if(settings)syncMachines(settings,file)
    for(const dest of units.slice(1)){
      dest.stock={...s}
      Object.assign(dest.estimate,{csc:e.csc,fence:e.fence,cross:e.cross,benchMax:e.benchMax,rail:e.rail})
    }
    const trial=api.preview(file)
    currentTrial=trial
    report=production(trial,opt)
    delete form.dataset.stale
    for(const button of form.querySelectorAll('[data-ix=csv],[data-ix=book],[data-ix=reset]'))button.disabled=false
    const {baseline,best,current}=report
    plan=current
    node('mitre').innerHTML=notice('Troncatrice '+(f.ks==='ks60'?'KS 60':'KS 120')+' · '+report.mitreReport.message,opt.mitre&&!report.mitreReport.assigned)
    node('ks-list').hidden=!report.mitreReport.assigned
    log=api.progress(trial,'piano',plan.ops.map(o=>[o.id,o.tool,o.part,o.setup,o.detail]))
    const known=new Set(plan.ops.map(o=>o.id))
    done=new Set(Array.isArray(log.value)?log.value.filter(id=>known.has(id)):[])
    const partial=incompletePlan(trial,plan)
    node('comparison').innerHTML=table(['Ordine','Attività','Cambi macchina','Regolazioni','Tempo','Manodopera'],[['Per pezzo',...summary(baseline,partial)],['Per macchina',...summary(best,partial)]])+
      '<small>Sequenza attiva · '+(opt.machine?'per macchina':'per pezzo')+' · Tempi inclusi i cambi. Le dipendenze tra le passate sono conservate.</small>'+
      '<details '+(optimize?'open':'')+'><summary>Carico per macchina</summary>'+table(['Postazione','Attività','Serie','Tempo'],machineRows(current))+'</details>'
    const locks=trial.model.connectors
    const open=k=>node(k).querySelector('details')?.open?' open':''
    node('locks').innerHTML=locks&&(locks.groups.length||locks.missing.length||locks.assembly?.length)?
      join(locks.missing,x=>notice(connectorWarning(x),true))+
      (connectorNotice(locks)?notice(connectorNotice(locks),locks.pockets.some(h=>h.invalidDepth)):'')+
      '<details'+open('locks')+'><summary>Forature connettori · '+locks.groups.length+' kit posizionati · '+locks.cuts.length+' lavorazioni</summary>'+
      notice('U e V sul pezzo finito dopo il rifilo. I codici K collegano le lavorazioni dello stesso kit. Verifica le dime e l’accesso al serraggio. Uso interno, giunzioni non portanti.')+
      (locks.cuts.length||locks.assembly?.length?table(cutTitles,connectorExport(locks))+button('locks','Connettori CSV'):'')+'</details>':''
    const blanks=trial.model.parts.filter(o=>o.blank)
    node('blanks').innerHTML=blanks.length?'<details'+open('blanks')+'><summary>Misure prima della bordatura · '+blanks.length+' pannelli</summary>'+
      table(['Pezzo','Coste','Bordo mm','Taglio A','Taglio B','Finito A','Finito B'],blanks.map(o=>[o.id,o.blank.name,fmt(o.blank.thickness),fmt(cutSize(o).a),fmt(cutSize(o).b),fmt(o.a),fmt(o.b)]))+'</details>':''
    node('supplies').innerHTML=report.supplies.length?table(supplyHeaders,report.supplies):notice('Nessun materiale previsto.')
    form.querySelector('[data-ix=supplies]').disabled=!report.supplies.length
    if(f.lr32)node('comparison').insertAdjacentHTML('beforeend',notice('LR 32 · '+report.lrCount+' fori compatibili. Sono esclusi diametri diversi da 5 mm, fori isolati e file fuori passo o oltre il binario.',!report.lrCount))
    if(optimize)node('comparison').insertAdjacentHTML('afterbegin',metricsBar(plan,trial,report,e))
    compare()
    count()
    if(!plan.machines.some(o=>o.tool===machine))machine=''
    node('pick').innerHTML=row(pick('machineFilter','Postazione',machine,[['','Tutte le macchine'],...plan.machines.map(o=>[o.tool,machineNames[o.tool]])])+
      check('unfinished','Solo da fare',unfinished)+check('notesOnly','Solo con avvisi',notesOnly))
    tasks()
  }
  refresh()
}
