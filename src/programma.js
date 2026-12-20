import {production,machineNames,processRows} from './processo.js'
import {processDefaults,readOptions} from './opzioni.js'
import {fmt,round} from './misure.js'
import {esc,chf} from './shop-dati.js'
import {join,button,press,num,pick,check,grid,row,bar,notice,table,patch,applyButton,toolDialog} from './strumenti-ui.js'

const min=v=>fmt(Math.round(v*10)/10)+' min'
const modeNames={tsc:'TSC 55',mixed:'TSC e DWE',dewalt:'DWE 7492'}
const summary=plan=>[plan.ops.length,plan.changes,plan.settings,min(plan.minutes),chf(plan.cost)]
const machineRows=plan=>plan.machines.map(m=>[machineNames[m.tool],m.items,m.settings,min(m.minutes)])
export function programBook(name,plan,done,warn){
  const rows=processRows(plan,done)
  const detail=rows.slice(1).map((a,i)=>[a[1],a[2],a[4],a[3],a[5],a[7],a[8],a[9]])
  return '<!DOCTYPE html><html lang="it"><meta charset="utf-8"><title>'+esc(name)+' · Ordine di lavoro</title>'+
    '<style>@page{size:A4 landscape;margin:10mm}body{font:12px system-ui,sans-serif;color:#16303e}table{border-collapse:collapse;width:100%;font-size:11px}td,th{text-align:left;padding:5px;border-bottom:1px solid #aeb7bc;overflow-wrap:anywhere}th{background:#eef0f2}tr{break-inside:avoid}p{max-width:92em}h1{font-size:20px}section{break-before:page}tbody tr td:last-child{min-width:25px}table td:nth-child(5){max-width:80mm}table td:nth-child(6){max-width:55mm}</style><body>'+
    '<h1>'+esc(name)+' · Lavorazioni</h1><p>'+esc(plan.ops.length+' operazioni · '+min(plan.minutes)+' · manodopera '+chf(plan.cost)+' · '+plan.changes+' cambi di postazione')+'</p>'+
    table(['Postazione','Operazioni','Serie','Tempo con attrezzaggio'],machineRows(plan))+
    '<p>Tempi stimati. Le quote di taglio si riferiscono al foglio lordo e alla sezione della passata. Per eseguire usa anche il piano di taglio e le tavole dei pezzi.</p>'+
    (warn.length?'<p>'+esc(warn.join(' · '))+'</p>':'')+
    '<section><h2>Sequenza · mm</h2>'+table(['ID','Macchina','Codice','Regolazione','Controllo','Dopo','Avvertenza','Fatto'],detail)+'</section></body></html>'
}
export function programDialog(api,ctx,optimize=false){
  const file=structuredClone(ctx.file),combined=ctx.combined,units=combined?file.modules.map(u=>u.q):[file]
  const q=units[0],e=q.estimate,s=q.stock,opt=file.process={...processDefaults(),...file.process}
  if(optimize)opt.machine=true
  const choice=grid(pick('stock.saw','Taglio dei fogli',s.saw,Object.entries(modeNames))+
    num('stock.tsc','Solco TSC',s.tsc)+num('stock.dewalt','Solco DWE',s.dewalt))+
    grid(num('estimate.rail','Corsa utile TSC',e.rail)+num('estimate.benchMax','Sezione massima DWE',e.benchMax)+num('estimate.fence','Guida utile DWE',e.fence)+num('estimate.cross','Trasversale DWE',e.cross),4)+
    notice('Zero indica corsa da verificare. La sequenza mista conserva i solchi effettivi delle due seghe. Una passata al banco resta da verificare se manca il riscontro adatto.')+
    grid(check('mitre','Proponi KS 120 sui pezzi sezionati',opt.mitre)+num('mitreMax','KS · larghezza utile',opt.mitreMax)+num('mitreDepth','KS · spessore utile',opt.mitreDepth)+num('ksKerf','KS · solco misurato',opt.ksKerf),4)+
    notice('KS 120 solo sui tagli trasversali eleggibili a 90°, con corsa verificata e identico solco. Controlla fissaggio e appoggi.')+
    grid(check('plane','EHL 65 · solo coste idonee con sovrametallo',opt.plane)+check('cutout','OF 1400 · rifilo scassi con dima',opt.cutout)+check('sand','ETS 125 · finitura se idonea',opt.sand))
  const times=grid(join(Object.entries({rate:'Manodopera',setup:'Cambio regolazione',transfer:'Cambio macchina',tsc:'TSC · passata',dewalt:'DWE · passata',mortise:'DF 500 · mortasa',channel:'OF 1400 · cava',notch:'Scasso ferramenta',sanding:'ETS · pannello',assembly:'Prova · pezzo'}),
    ([k,label])=>num('estimate.'+k,label,e[k],k==='rate'?'CHF/h':'min'))+
    join(Object.entries({mitreTime:'KS · taglio',planeTime:'EHL · costa',curve:'PSC · scasso',route:'OF · rifilo',drill:'Foratura'}),([k,label])=>num(k,label,opt[k],'min')),4)
  const content=notice((combined?'Cucina · ':'Mobile · ')+file.name+' · Parametri e tempi modificabili. Controlla i limiti sulle macchine reali.')+
    '<details '+(optimize?'open':'')+'><summary>Macchine, corse e lame</summary><div class="ix-stack">'+choice+'</div></details>'+
    '<details><summary>Tempi unitari e tariffa</summary>'+times+'</details>'+
    check('machine','Raggruppa le lavorazioni per macchina e regolazione',opt.machine)+
    '<div data-comparison></div><details><summary>Confronta le tre strategie di taglio</summary><div data-strategies></div></details>'+
    '<div data-summary></div><div data-pick></div><div class="ix-jobs" data-jobs></div>'+
    bar(button('csv','CSV')+button('book','Scheda stampabile')+button('reset','Azzera spunte','link')+applyButton('Salva impostazioni'))
  const form=toolDialog(api,optimize?'Ottimizza per macchina':'Piano di lavorazione','ixPlan',content,(cmd,el)=>{
    if(cmd==='change'){
      if(el.name==='done'){
        const id=el.dataset.id
        if(el.checked)done.add(id);else done.delete(id)
        log.save([...done]);count();if(unfinished)tasks()
        return
      }
      if(el.name==='machineFilter'){machine=el.value;tasks();return}
      if(el.name==='unfinished'){unfinished=el.checked;tasks();return}
      if(el.name==='notesOnly'){notesOnly=el.checked;tasks();return}
      patch(el.name.includes('.')?q:opt,el);refresh()
    }
    if(cmd==='reset'){done.clear();log.save([]);tasks();count()}
    if(cmd==='csv')api.csv('Lavorazioni',processRows(plan,done),file.name)
    if(cmd==='book')api.saveFile(' - Lavorazioni.html',programBook(file.name,plan,done,report.warn),'text/html;charset=utf-8',file.name)
    if(cmd==='save'){refresh();api.commit(file);api.close()}
  },{cls:'ix-wide'})
  let report,plan,log,done,machine='',unfinished=false,notesOnly=false
  const node=key=>form.querySelector('[data-'+key+']')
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
    readOptions({process:opt})
    for(const dest of units.slice(1)){
      dest.stock={...s}
      Object.assign(dest.estimate,{fence:e.fence,cross:e.cross,benchMax:e.benchMax,rail:e.rail})
    }
    const trial=api.preview(file)
    report=production(trial,opt)
    const {baseline,best,current}=report
    plan=current
    log=api.progress(trial,'piano',plan.ops.map(o=>[o.id,o.tool,o.part,o.setup,o.detail]))
    const known=new Set(plan.ops.map(o=>o.id))
    done=new Set(Array.isArray(log.value)?log.value.filter(id=>known.has(id)):[])
    node('comparison').innerHTML=table(['Ordine','Attività','Cambi macchina','Regolazioni','Tempo','Manodopera'],[['Per pezzo',...summary(baseline)],['Per macchina',...summary(best)]])+
      '<small>Sequenza attiva · '+(opt.machine?'per macchina':'per pezzo')+' · Tempi inclusi i cambi. Le dipendenze tra le passate sono conservate.</small>'+
      '<details><summary>Carico per macchina</summary>'+table(['Postazione','Attività','Serie','Tempo'],machineRows(current))+'</details>'
    const choices=Object.entries(modeNames).map(([saw,label])=>{
      const next=structuredClone(file)
      for(const u of combined?next.modules.map(t=>t.q):[next])u.stock.saw=saw
      const v=api.preview(next),plan=saw===s.saw?report:production(v,opt)
      const flags=plan.current.ops.filter(o=>o.notes.length&&['tsc','dewalt','mitre'].includes(o.tool)).length
      return [label,v.layout.sheets.length,fmt(round((1-v.layout.yield)*100))+'%',plan.warn.length?'Da verificare':min(plan.current.minutes),v.layout.unplaced.length||flags||'—']
    })
    node('strategies').innerHTML=table(['Strategia','Fogli','Residuo lordo','Tempo','Esclusi o passate da verificare'],choices)
    count()
    if(!plan.machines.some(o=>o.tool===machine))machine=''
    node('pick').innerHTML=row(pick('machineFilter','Postazione',machine,[['','Tutte le macchine'],...plan.machines.map(o=>[o.tool,machineNames[o.tool]])])+
      check('unfinished','Solo da fare',unfinished)+check('notesOnly','Solo con avvisi',notesOnly))
    tasks()
  }
  refresh()
}
