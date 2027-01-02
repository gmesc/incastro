import {grid,note,select,choice,formatCount,alertText} from './scelte-ui.js'
import {esc} from './shop-dati.js'
import {icon} from './icons.js'
import {franchi} from './misure.js'
import {camFields} from './eccentrici.js'
import {fasteningHelp,fasteningChoices,clampSummary} from './serraggio.js'
import {clampHelp,clampLevels,clampPlaces,setClamping} from './regola-serraggio.js'
import {catalog,presets,patternText,patternWords} from './catalogo-schemi.js'
import {jointCount} from './giunti-locali.js'
import {pickJoints} from './segnali-giunti.js'
import {assemblyChoice,chooseAssembly,ruleName,levelPreview,startPreview,jointItems,jointGroups,jointCode,solutions,trialMany,clearChoices,releaseGlue,ruleChoice,ruleChoices} from './montaggio-automatico.js'

// Montaggio automatico nel passo «Tasselli DOMINO e serraggio»: tre domande
// una sotto l'altra, ognuna visibile quando ha senso. Le risposte si leggono
// dal file; ciò che è solo dello schermo (la sequenza manuale aperta, i giunti
// scelti, la soluzione in prova) sta in `ui` e non passa dalla cronologia.
const ask=(title,body,cls='')=>'<fieldset class="puAsk'+(cls?' '+cls:'')+'"><legend>'+esc(title)+'</legend>'+body+'</fieldset>'
const connectorNames={d8:'DOMINO KV/MSV D8'}
const connectors=file=>fasteningChoices(file).filter(([key])=>!['domino','glued','manual'].includes(key))
  .map(([key,name])=>[key,connectorNames[key]||name]).sort((a,b)=>Number(b[0]==='d8')-Number(a[0]==='d8'))
const money=row=>(row.cost?' · '+franchi(row.cost):'')+(row.note?' · '+esc(row.note):'')
const warned=row=>row?.missing?' · <span class="puWarn">'+formatCount(row.missing,'avviso','avvisi')+'</span>':''
// Una riga di livello: nome, numeri sul progetto intero e, dove serve, su quali giunti.
function level(key,name,row,on,where=false){
  return '<button type="button" class="puLevel" data-do="clamping" data-value="'+key+'" aria-pressed="'+on+'"><b>'+esc(name)+'</b>'+
    '<small>'+esc(row?row.text:'Non calcolabile con le quote attuali')+warned(row)+'</small>'+
    (where&&row?.where?'<small>'+esc(row.where)+'</small>':'')+'</button>'
}
// Sequenze offerte a tutto il mobile: le tre di serie, quelle salvate e quella del file.
export function patternChoices(file){
  let saved=[]
  try{saved=catalog()}catch{}
  const list=[...presets,...saved],active=file.jointPattern
  if(active&&!list.some(o=>o.layout===active.layout&&o.name===active.name))list.push(active)
  return list
}
const patternLabel=p=>(p.name===patternText(p.layout)?'':p.name+' · ')+patternWords(p.layout)
// La chiave è «p» più la posizione nell'elenco. Vuota («Nessuna · vale la base») toglie la sequenza.
export function setPattern(file,key){
  const pattern=/^p\d+$/.test(String(key))?patternChoices(file)[+String(key).slice(1)]:null
  if(pattern)file.jointPattern={name:pattern.name,layout:pattern.layout}
  else delete file.jointPattern
  return file
}
// La sequenza manuale è un pannello che si apre e si chiude, senza toccare il
// progetto. Finché chi lavora non decide (`ui.manual` nullo) segue il progetto:
// aperta se il file non è sugli essenziali, chiusa se lo è.
export const manualOpen=(file,ui)=>{
  const a=assemblyChoice(file)
  return !!a.count&&(ui?.manual??a.count==='manual')
}
const trials=new WeakMap()
// La prova della soluzione sui giunti scelti: una volta per file, scelta e soluzione.
function trial(file,model,items,solution){
  const key=solution+'/'+items.map(q=>q.ref).join()
  const rows=trials.get(file)||trials.set(file,new Map()).get(file)
  if(!rows.has(key)){
    let row
    // Una prova che il calcolo rifiuta non ferma il pannello: lo si dice al posto del prima e dopo.
    try{row=trialMany(file,model,items,solution)}
    catch(e){row={file:null,refs:[],count:0,text:'',notes:[],skipped:[],blocked:'',summary:null,error:e.message}}
    rows.set(key,row)
  }
  return rows.get(key)
}
const same=(a,b)=>JSON.stringify(a.fastenerOverrides||{})===JSON.stringify(b.fastenerOverrides||{})

function picker(file,model,ui,whole){
  const items=jointItems(file,model),picked=items.filter(q=>ui.picked.has(q.ref)),n=picked.length
  const group=(key,name,list)=>list.length?'<button type="button" class="decisionCmd" data-do="pickGroup" data-value="'+key+'" aria-pressed="'+list.every(q=>ui.picked.has(q.ref))+'">'+
    esc(name)+' · '+list.length+'</button>':''
  const rows=items.map((q,i)=>'<label class="decisionToggle" for="pj-'+i+'"><input type="checkbox" id="pj-'+i+'" data-assembly="pick" value="'+esc(q.ref)+'"'+(ui.picked.has(q.ref)?' checked':'')+'>'+
    '<span>'+esc(jointCode(q))+'<small>'+esc(clampPlaces[q.rule?.place||q.place]+' · '+jointCount(q).text+(q.custom?.mode==='assembly'?' · da fare in montaggio':q.custom?' · scelta a mano':''))+'</small></span></label>').join('')
  const t=n?trial(file,model,picked,ui.solution):null
  const done=t?.file&&!same(t.file,file)
  const custom=picked.filter(q=>ruleChoice(q.custom))
  const back=custom.length?trial(file,model,custom,'auto'):null
  const skipped=t?.skipped.length?'<ul class="puSkipped">'+t.skipped.slice(0,4).map(o=>'<li><b>'+esc(o.name)+'</b> resta com’è · '+esc(o.reason)+'</li>').join('')+
    (t.skipped.length>4?'<li>e altri '+(t.skipped.length-4)+'</li>':'')+'</ul>':''
  const [was,then]=t?.text.split(' → ')||[]
  const effect=!t?'':!t.file?alertText(t.error?'Prova non riuscita · '+t.error:'Sui giunti scelti questa soluzione non entra.'):!done?note('I giunti scelti hanno già questa soluzione.'):
    '<dl class="puEffect"><div><dt>Prima → dopo</dt><dd>'+esc(t.text)+'</dd></div><div><dt>'+(whole?'Tutta la composizione':'Tutto il mobile')+'</dt><dd>'+esc(t.summary.text)+warned(t.summary)+'</dd></div></dl>'+
    (was===then?note('Stessi numeri di oggi: i giunti scelti smettono solo di seguire la regola.'):'')+
    t.notes.map(text=>alertText(text)).join('')+(t.blocked?alertText(t.blocked):'')
  return ask('Cambia più giunti insieme',
    note(whole?'Scegli un gruppo o i giunti dall’elenco.':'Tocca i bollini sul modello per aggiungere o togliere un giunto, oppure scegli un gruppo.')+
    '<div class="puActions" role="group" aria-label="Gruppi di giunti">'+jointGroups.map(([key,name])=>group(key,name,items.filter(q=>q.place===key))).join('')+
      group('all','Tutti',items)+'<button type="button" class="decisionCmd puQuiet" data-do="pickGroup" data-value="none"'+(n?'':' disabled')+'>'+icon('close',16)+'Nessuno</button></div>'+
    '<details class="decisionExtra"><summary>Elenco dei giunti · '+items.length+'</summary><div class="puJoints">'+rows+'</div></details>'+
    '<p class="puPicked" role="status" tabindex="-1">'+(n?'<b>'+formatCount(n,'giunto scelto','giunti scelti')+'</b>'+(n<=6?' · '+esc(picked.map(jointCode).join(', ')):''):'Nessun giunto scelto.')+'</p>'+
    // Un giunto solo si può anche aprire, con tutte le sue scelte: numero, quote, tipo.
    (n===1&&!whole?'<div class="puActions"><button type="button" class="decisionCmd" data-act="editJoints" data-edge="'+esc(picked[0].edge)+'" data-face="'+esc(picked[0].face)+'">'+icon('joint',16)+'Apri questo giunto</button></div>':'')+
    (n?'<label class="decisionField"><span>Soluzione</span><select data-assembly="solution">'+solutions.map(([key,name])=>
      '<option value="'+key+'"'+(key===ui.solution?' selected':'')+'>'+esc(name)+'</option>').join('')+'</select></label>'+effect+skipped+
      '<div class="puActions"><button type="button" class="decisionCmd puApply" data-do="applyJoints"'+(done&&!t.blocked?'':' disabled')+'>'+icon('check',16)+
        'Applica a '+formatCount(done?t.count:n,'giunto','giunti')+'</button>'+
        '<button type="button" class="decisionCmd" data-do="ruleJoints"'+(back?.file?'':' disabled')+'>'+icon('reset',16)+'Riporta alla regola</button></div>'+
      (back?.file?note('Riporta alla regola · '+formatCount(back.count,'giunto','giunti')+' · '+esc(back.text)):''):''),'puPick')
}
function manual(file,model,ui,whole){
  const a=assemblyChoice(file),on=file.jointPattern?'':file.clamping||''
  const list=patternChoices(file),at=file.jointPattern?list.findIndex(o=>o.layout===file.jointPattern.layout&&o.name===file.jointPattern.name):-1
  // Il file salvato con i connettori e senza livello resta com'è: lo si dice come base attuale.
  const legacy=!file.clamping&&!file.jointPattern?'<p class="puLevel puNow"><b>Un connettore per giunto · precedente</b><small>'+esc(clampSummary(file,model).text)+'</small></p>':''
  const help=on&&on!=='ess'?esc(clampHelp(on,file)):file.jointPattern?'Sequenza personalizzata attiva. Scegli una base per tornare alla regola.':
    on?'':'Oggi un connettore al centro di ogni giunto'+(model.tenons?.length?', accanto ai tasselli in legno: restano tutti':'')+'.'
  return '<div class="puManual" id="puManual">'+
    (a.count==='ess'?note('Ora vale <b>Meccanici essenziali</b>. Scegli una base per cambiare regola, oppure cambia solo i giunti che scegli qui sotto.'):'')+
    ask('Parti da','<div class="puLevels">'+legacy+clampLevels.filter(([key])=>key!=='ess').map(([key,name])=>level(key,name,levelPreview(file,model,key),on===key)).join('')+'</div>'+
      (help?note(help):''))+
    grid(select('common.jointPattern','Sequenza su tutti i giunti',at<0?'':'p'+at,[['','Nessuna · vale la base'],...list.map((o,i)=>['p'+i,patternLabel(o)])]),1)+
    note(file.jointPattern?'Su ogni giunto tasselli e connettori seguono l’ordine scritto, al posto della fila di tasselli. Le scelte sul singolo giunto hanno la precedenza.':
      'Per decidere a mano l’ordine di tasselli e connettori lungo ogni giunto. Finché è scelta, sostituisce la base.')+
    picker(file,model,ui,whole)+'</div>'
}
// Il passo, per il mobile singolo e per la composizione (`whole`).
export function assemblyEditor(file,model,ui={},whole=!!file.modules){
  // Fuori regola è ciò che «Riporta tutti alla regola» toglie: i rinvii al montaggio non contano.
  const a=assemblyChoice(file),local=ruleChoices(file).length
  const start=a.demount==='dry'&&a.clamp!=='mixed'?startPreview(file):null
  const bonded=a.demount==='dry'?Object.values(file.fastenerOverrides||{}).filter(v=>v==='glued'||v?.glued).length:0
  const first=ask(bonded?'Regola generale di montaggio':whole?'La composizione si smonta?':'Il mobile si smonta?','<div class="puChoices">'+
    choice('assembly','dry','Smontabile','',a.demount==='dry')+
    choice('assembly','glued','Permanente · incollato','',a.demount==='glued')+'</div>'+
    (bonded?alertText(formatCount(bonded,'giunto incollato','giunti incollati')+' · Smontaggio solo parziale. Controlla le scelte per singolo giunto.')+
      '<button type="button" class="decisionCmd" data-do="releaseGlue">Togli solo la colla · '+bonded+'</button>':a.demount==='glued'?note(fasteningHelp(file)):''))
  const second=a.demount!=='dry'?'':ask('Con che cosa si serra?','<div class="puChoices puStack">'+
    choice('assembly','wood','Solo tasselli in legno','Allineano, non serrano.',a.clamp==='wood')+
    choice('assembly','mixed','Tasselli in legno + connettori meccanici',a.clamp==='mixed'?'':
      start?'Parte da '+start.name+': '+(start.used||'nessun connettore')+money(start)+(start.missing?' · '+formatCount(start.missing,'avviso','avvisi'):''):'',a.clamp==='mixed')+'</div>'+
    (a.clamp==='wood'?note('A secco i tasselli allineano ma non serrano: la cassa non resta chiusa da sola. I connettori entrano solo nei giunti scelti in «Serraggio per singolo giunto».'):
      a.clamp===''?note('Nessuna regola per '+(whole?'tutta la composizione':'tutto il mobile')+': valgono solo i connettori scelti giunto per giunto o a quantità.'):
      (cam=>grid(select('common.fastening','Connettore',file.fastening,connectors(file))+cam,cam?1:2))(camFields(file,(k,...args)=>select('common.'+k,...args)))))
  const shown=manualOpen(file,ui),ess=a.count?levelPreview(file,model,'ess'):null
  // Premuto è la regola del progetto, anche dopo Annulla e Ripeti; che il
  // pannello della sequenza manuale sia aperto lo dice `aria-expanded`.
  const third=!a.count?'':ask('Quanti connettori?','<div class="puLevels">'+level('ess','Meccanici essenziali',ess,a.count==='ess',true)+
    '<button type="button" class="puLevel" data-do="manualJoints" aria-pressed="'+(a.count==='manual')+'" aria-expanded="'+shown+'"'+(shown?' aria-controls="puManual"':'')+
      '><b>Sequenza manuale</b><small>Scegli tu dove serrare: una base, una sequenza, più giunti insieme.</small></button></div>'+
    (shown?manual(file,model,ui,whole):a.count==='ess'?note(esc(clampHelp('ess',file)))+(ess?.notes||[]).map(text=>alertText(text)).join(''):
      note('Ora vale <b>'+esc(ruleName(file))+'</b>. Apri la sequenza manuale per cambiare base o sequenza, o per scegliere più giunti insieme.')))
  return first+second+third+(a.clamp==='mixed'?note(fasteningHelp(file)):'')+
    '<div class="puActions"><button type="button" class="decisionCmd" data-act="editJoints">'+icon('joint',16)+'Serraggio per singolo giunto</button>'+
    (local?'<span class="puOutside">'+formatCount(local,'giunto fuori regola','giunti fuori regola')+'</span>'+
      '<button type="button" class="decisionCmd" data-do="ruleAll">'+icon('reset',16)+'Riporta tutti alla regola</button>':'')+'</div>'
}

// Ciò che il passo tiene a schermo e i comandi che solo lui conosce. Chi
// conferma scrive un solo progetto: un solo passaggio in cronologia.
//   state() · {file, m, ctx, combined}   commit(file) · scrive e ridisegna   render() · ridisegna
export function assemblyControl({root,state,commit,render}){
  const ui={manual:null,picked:new Set(),solution:'two'}
  const keys=new Set(['assembly','clamping','manualJoints','pickGroup','applyJoints','ruleJoints','ruleAll','releaseGlue'])
  const now=()=>{
    const s=state(),model=s.combined?s.ctx.model:s.m
    return {file:s.file,model,combined:s.combined,items:jointItems(s.file,model)}
  }
  function toggle(ref,on=!ui.picked.has(ref)){
    if(on)ui.picked.add(ref);else ui.picked.delete(ref)
  }
  // I giunti scelti che il progetto non ha più escono dalla scelta.
  function prune(items){
    const known=new Set(items.map(q=>q.ref))
    for(const ref of [...ui.picked])if(!known.has(ref))ui.picked.delete(ref)
  }
  // I bollini del modello seguono la scelta, da qualunque parte arrivi.
  let active=false
  const hand={has:ref=>ui.picked.has(ref),toggle:ref=>{toggle(ref);render();repaint()}}
  const repaint=()=>{if(active)pickJoints(hand)}
  root.addEventListener('change',e=>{
    const el=e.target,kind=el.dataset?.assembly
    if(!kind)return
    e.stopPropagation()
    if(kind==='pick')toggle(el.value,el.checked)
    else ui.solution=el.value
    render()
    repaint()
    // Il menu ridisegnato riprende il fuoco: chi sceglie da tastiera resta dov'era.
    if(kind==='solution')root.querySelector('[data-assembly=solution]')?.focus({preventScroll:true})
  })
  return {
    ui,
    owns:key=>keys.has(key),
    // draft · copia del progetto su cui scrivere; source · il progetto com'è.
    run(key,value,draft,source){
      const {file,model,items}=now()
      prune(items)
      const picked=items.filter(q=>ui.picked.has(q.ref))
      switch(key){
        case 'assembly':{
          const next=chooseAssembly(draft,value)
          return next?commit(next):null
        }
        case 'clamping':
          // Una base si sceglie dal pannello, che resta aperto; gli essenziali lo lasciano al progetto.
          ui.manual=value==='ess'?null:true
          if(source.clamping===value&&!source.jointPattern)return render()
          return commit(setClamping(draft,value))
        case 'manualJoints':ui.manual=!manualOpen(file,ui);return render()
        case 'pickGroup':{
          const list=value==='none'?[]:value==='all'?items:items.filter(q=>q.place===value)
          if(value==='none')ui.picked.clear()
          else{
            const all=list.every(q=>ui.picked.has(q.ref))
            for(const q of list)toggle(q.ref,!all)
          }
          render()
          return repaint()
        }
        case 'applyJoints':case 'ruleJoints':{
          const auto=key==='ruleJoints',t=trial(file,model,auto?picked.filter(q=>ruleChoice(q.custom)):picked,auto?'auto':ui.solution)
          if(!t.file||t.blocked&&!auto)return
          // Il comando appena usato si spegne: il fuoco passa alla riga che dice che cosa è scelto.
          if(commit(t.file))root.querySelector('.puPicked')?.focus({preventScroll:true})
          return
        }
        case 'releaseGlue':return commit(releaseGlue(source))
        case 'ruleAll':
          if(commit(clearChoices(source)))root.querySelector('[data-step-id=joints] [data-act=editJoints]')?.focus({preventScroll:true})
          return
      }
    },
    // Con la sequenza manuale aperta i bollini del modello scelgono i giunti.
    picking(combined=state().combined){return !combined&&manualOpen(state().file,ui)},
    aim(on){active=on;pickJoints(on?hand:null)},
    reset(){ui.manual=null;ui.picked.clear();ui.solution='two';active=false;pickJoints(null)}
  }
}
