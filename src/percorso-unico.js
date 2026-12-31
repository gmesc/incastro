import {validate,mats} from './mobile.js'
import {fmt,round} from './misure.js'
import {esc} from './shop-dati.js'
import {icon} from './icons.js'
import {readNum} from './quoteprofilo.js'
import {grid,note,extra,number,select,choice,cmd,kv,names,alertText,formatCount,refreshDecision} from './scelte-ui.js'
import {renderDecision,edgeEditor,loadEditor,fixedEditor} from './passi-mobile.js'
import {decide,canChooseConcept,drawerBays,hasFaces,useSliding} from './decisioni.js'
import {previewContext} from './strumenti.js'
import {convertLayout} from './scelta-mobile.js'
import {chooseHardware} from './scelta-ferramenta-ui.js'
import {setFastening,fasteningChoices} from './serraggio.js'
import {camSetting,setCam} from './eccentrici.js'
import {checkBackDraft,prepareGroups,groupDraft,assignCells,byLevel} from './schiene-progetto.js'
import {smartGroups,backCells,setSmart} from './schiene-smart.js'
import {backMap,backResult} from './schiene-ui.js'
import {backCaption} from './ingombri.js'
import {backPass} from './domino.js'
import {correctionOptions} from './scheda.js'
import {isHanging,setHanging} from './sospensioni.js'
import {openCase,isCradle} from './incasso.js'
import {gripChoice,gripOptions} from './scelta-maniglie.js'
import {mitreOptions} from './coste.js'
import {bayTitle} from './struttura.js'
import {insideList} from './interni-ui.js'
import {jointLink} from './avvisi-giunti.js'
import {spotLink} from './avvisi-modello.js'
import {review} from './riepilogo.js'

const copy=structuredClone
const mm=v=>fmt(v)+' mm'
const wheels=q=>q.details?.find(d=>d.id==='casters')
const box=q=>!q.family&&!openCase(q.builtin)
const inner=q=>!q.family&&!q.builtin
const act=(key,label,symbol='',attr='')=>'<button type="button" class="decisionCmd" data-act="'+key+'" '+attr+'>'+(symbol?icon(symbol,16):'')+esc(label)+'</button>'
const row=(...list)=>'<div class="puActions">'+list.filter(Boolean).join('')+'</div>'

export const supportOf=q=>wheels(q)?'wheels':isHanging(q)?'hanging':!q.base?'ground':q.floorSides?'sides':'plinth'
const supportNames={plinth:'Zoccolo',sides:'Fianchi a terra',wheels:'Ruote',hanging:'Sospeso a parete',ground:'Nessuno'}
// Una sola scelta al posto di quattro interruttori sparsi: con zoccolo,
// fianchi estesi, ruote e sospensione si escludono a vicenda.
export function changeSupport(q,value){
  const set=wheels(q)
  if(set){
    q.details=q.details.filter(d=>d!==set)
    if(!q.details.length)delete q.details
    decide(q,'base',0)
  }
  if(isHanging(q)&&value!=='hanging')setHanging(q,'mode','none')
  if(value==='hanging'||value==='ground'){
    q.floorSides=false
    if(q.base)decide(q,'baseOn',false)
    if(value==='hanging')setHanging(q,'mode','cleat')
  }else{
    if(!q.base)decide(q,'baseOn',true)
    q.floorSides=value==='sides'
  }
}

const step=(id,title,{when=()=>true,value=()=>'',html=s=>renderDecision({...s,step:id})}={})=>({id,title,when,value,html})
const materialName=q=>mats[q.mat][0]
const fitName=(v,out)=>v==='cover'?out+' i fianchi':'tra i fianchi'
const frontCount=(q,m)=>{
  const doors=m.parts.filter(o=>o.role==='door').length,n=m.drawers?.length||0
  return [doors&&formatCount(doors,'anta','ante'),n&&formatCount(n,'cassetto','cassetti')].filter(Boolean).join(' · ')||'Tutto aperto'
}
const interior=(q,m)=>q.rows?formatCount(q.rows.bands.length-1,'ripiano','ripiani')+' da fianco a fianco':
  formatCount(m.parts.filter(o=>o.role==='shelf').length,'ripiano','ripiani')

export const phases=[
  {id:'tipo',name:'Tipologia',symbol:'layers',steps:[
    step('modello','Tipo di mobile',{value:q=>q.name,html:({q})=>'<p class="decisionNote">Progetto <b>'+esc(q.name)+'</b>. Cambiando tipo parti da un altro modello. Quello attuale resta nella cronologia.</p>'+
      row(act('file','Cambia tipo di mobile','layers'))}),
    step('concept','Schema',{when:canChooseConcept,value:q=>q.rows?'Ripiani passanti':'Divisori passanti'}),
  ]},
  {id:'ingombro',name:'Ingombro',symbol:'ruler',steps:[
    step('sizes','Misure esterne',{value:q=>[q.w,q.h,q.d].map(fmt).join(' × ')+' mm'}),
    step('appoggio','Appoggio a terra',{when:q=>!q.family&&q.builtin?.kind!=='dishwasher',value:q=>supportNames[supportOf(q)]+(q.base?' · '+mm(q.base):''),
      html:({q})=>'<div class="puChoices">'+Object.entries(supportNames).filter(([k])=>!q.builtin||!['hanging','wheels'].includes(k)).map(([k,n])=>choice('support',k,n,'',supportOf(q)===k)).join('')+'</div>'+
        (wheels(q)?row(act('wheelLibrary','Modello e posizione delle ruote','edit')):
          q.base?grid(number('base','Altezza dell’appoggio',q.base)+select('keepHeight','Mantieni fissa',!!q.keepHeight,[['true','Altezza totale'],['false','Altezza cassa']])):'')+
        kv([['Altezza totale',mm(q.h)],['Altezza cassa',mm(round(q.h-q.base))]])+
        (!isHanging(q)?note('Con Sospeso la schiena passa in scanalatura. Una schiena divisa per vani torna intera.'):'')}),
    step('wall','Fissaggio a parete',{when:q=>isHanging(q),html:()=>'<div id="flowFittings"></div>',value:q=>q.hanging.mode==='rail'?'Binario e attaccaglie':'Listello in legno'}),
  ]},
  {id:'scocca',name:'Scocca',symbol:'box',steps:[
    step('material','Materiale e spessore',{value:q=>materialName(q)+' · '+mm(q.t)}),
    step('volume','Facce e apertura',{when:q=>q.family==='volume'}),
    step('table','Gambe e telaio',{when:q=>q.family==='table'}),
    step('tabletop','Piano e fissaggi',{when:q=>q.family==='table'}),
    step('builtin','Incasso',{when:q=>!!q.builtin}),
    step('case','Cielo e fondo',{when:box,value:q=>'Cielo '+fitName(q.topFit,'sopra')+' · fondo '+fitName(q.floorSides?'between':q.bottomFit,'sotto')}),
    step('smart','Schiena',{when:box,value:q=>backCaption(q),html:s=>renderDecision({...s,step:'smart'})+(s.q.smartBack?'<div class="puMap">'+backMap(s.q,s.groupIndex)+'</div>'+(s.pending?'':backResult(s.q,s.m)):'')}),
    step('plinth','Telaio dello zoccolo',{when:q=>!q.family&&q.base>0&&!wheels(q)&&q.builtin?.kind!=='dishwasher',value:q=>(q.plinth?.rails===1?'1 fascia':'2 fasce')+' · altezza '+mm(q.base)}),
  ]},
  {id:'interni',name:'Interni',symbol:'list',steps:[
    step('bays','Vani e divisori',{when:q=>inner(q)&&!q.rows,value:q=>formatCount(q.bays.length,'vano','vani')}),
    step('shelves','Ripiani',{when:q=>inner(q)&&!q.rows,value:interior,html:s=>renderDecision({...s,step:'shelves'})+fixedEditor(s.q)}),
    step('bands','Ripiani passanti',{when:q=>inner(q)&&!!q.rows,value:interior}),
    step('columns','Vani per fila',{when:q=>inner(q)&&!!q.rows,value:q=>q.rows.bands.map(b=>b.count).join(' / ')+' dal basso'}),
    step('separatori','Separatori dentro il vano',{when:inner,value:(q,m)=>String(m.parts.filter(o=>o.role==='partition').length||'Nessuno'),
      html:({q,m,bay})=>(q.bays.length>1?grid(select('pickBay','Vano',bay,q.bays.map((_,i)=>[i,bayTitle(q,i)]))):'')+insideList(q,m,bay)}),
    step('carichi','Portata dei ripiani',{when:q=>!q.family,value:q=>fmt(q.load.kg)+' kg per ripiano',html:({q})=>loadEditor(q)}),
  ]},
  {id:'frontali',name:'Frontali',symbol:'doors',steps:[
    step('faces','Vale per tutto il mobile',{when:inner,value:q=>(q.sliding?'Scorrevoli':'Ante e cassetti')+' · '+mm(q.frontT||q.t)}),
    step('sliding','Ante scorrevoli',{when:q=>inner(q)&&!!q.sliding}),
    step('hardware','Frontale per spazio',{when:q=>inner(q)&&!q.sliding,value:frontCount}),
    step('drawers','Costruzione dei cassetti',{when:q=>inner(q)&&drawerBays(q).length>0,value:(q,m)=>formatCount(m.drawers.length,'cassetto','cassetti'),
      html:s=>renderDecision({...s,step:'drawers',bay:drawerBays(s.q).includes(s.bay)?s.bay:drawerBays(s.q)[0]})}),
    step('handles','Maniglie e prese',{when:q=>hasFaces(q)&&!isCradle(q.builtin),value:q=>names(gripChoice(q),gripOptions(q)),
      html:s=>renderDecision({...s,step:'handles'})+row(act('selectHandles','Sposta le maniglie','move'),act('handles','Personalizza su alcune ante','edit'))}),
    step('apertura','Apertura a pressione',{when:q=>!q.sliding&&q.bays.some(b=>b.doors),value:(q,m)=>m.openers?.length?formatCount(m.openers.length,'inserto','inserti'):'Nessuna',
      html:()=>'<p class="decisionNote">Per ante senza maniglia: scegli l’inserto e l’anta. Foro e riscontro seguono il codice.</p>'+row(act('opening','Scegli inserto e anta','doors'))}),
  ]},
  {id:'giunti',name:'Giunti e accessori',short:'Giunti',symbol:'joint',steps:[
    step('joints','Tasselli DOMINO e serraggio',{value:q=>q.method==='none'?'Senza DOMINO':names(q.fastening||'manual',fasteningChoices(q)),
      html:s=>renderDecision({...s,step:'joints'})+(s.q.family?'':row(act('editJoints','Serraggio per singolo giunto','joint')))}),
    step('coste','Spigoli a 45°',{when:q=>mitreOptions(q).length>0,value:q=>q.mitres?.length?formatCount(q.mitres.length,'giunzione','giunzioni'):'Nessuna',html:({q})=>edgeEditor(q,true)}),
    step('accessori','Giunti a vista e accessori',{value:q=>String(q.details?.filter(d=>d.id!=='casters').length||'Nessuno'),
      html:()=>'<p class="decisionNote">Lavorazioni decorative, aste, piani estraibili e altri componenti applicati a un pezzo.</p>'+row(act('details','Aggiungi o modifica','edit'))}),
  ]},
  {id:'verifica',name:'Riepilogo',symbol:'check',steps:[
    step('controlli','Da risolvere',{value:(q,m,s)=>s.problems.length?String(s.problems.length):'Nessun avviso',html:s=>problemList(s)}),
    step('clearance','Interferenze',{when:(q,m)=>!!(m.issues?.length||m.clashes?.length||q.corrections)}),
    step('riepilogo','Sintesi del mobile',{html:({ctx})=>'<div class="puReview">'+review(ctx)+'</div>'}),
    step('produzione','Vai alla produzione',{html:s=>'<p class="decisionNote">Le tavole e i tagli derivano da questo progetto. Formato dei fogli e sega si scelgono nel piano di taglio.</p>'+
      '<div class="puOutputs">'+[['parts','Distinta','list'],['board','Tavole d’insieme','ruler'],['draw','Tavole dei pezzi','box'],['cut','Piano di taglio','cut'],['lab','Laboratorio','lab']]
        .map(([k,n,i])=>'<button type="button" class="decisionCmd" data-tab="'+k+'">'+icon(i,18)+n+'</button>').join('')+'</div>'}),
  ]},
]
const words={sizes:'dimensioni ingombro esterne',appoggio:'zoccolo base ruote piedini sospeso pensile fianchi',case:'cielo fondo coperchio montaggio',smart:'schiena retro cava scanalatura',plinth:'zoccolo traverse rientro',
  bays:'divisorio colonne larghezza',shelves:'mensola quota',bands:'mensola quota fila',separatori:'separatore verticale interni',carichi:'peso flessione carico',faces:'ante cassetti fuga posa scorrevoli',
  hardware:'anta cassetti cerniere guide ferramenta frontali',handles:'maniglia pomolo presa fresata gola',apertura:'push tip-on',joints:'domino tasselli serraggio',coste:'coste 45 gradi',accessori:'passacavi asta code di rondine denti',material:'legno essenza vena colore'}
const homes=Object.fromEntries(phases.flatMap(p=>p.steps.map(s=>[s.id,p.id])))
const places={sizes:['ingombro','sizes'],material:['scocca','material'],build:['scocca','case'],bays:['interni','bays'],shelves:['interni','shelves'],inside:['interni','separatori'],parts:['verifica','riepilogo']}

function problems(q,m,layout){
  const list=[],add=(phase,step,text,link='')=>text&&list.push({phase,step,text,link})
  for(const t of m.smart?.issues||[])add('scocca','smart',t)
  for(const t of m.hardwareIssues||[])add('frontali','hardware',t,spotLink(m,null,{compact:true})||'')
  for(const t of m.recessIssues||[])add('frontali','handles',t)
  for(const t of m.fitIssues||[])add('scocca','builtin',t)
  add('giunti','accessori',m.detailIssue)
  for(const t of m.issues||[])if(!m.smart?.issues?.includes(t))add(m.clashes?.length?'verifica':'giunti',m.clashes?.length?'clearance':'joints',t)
  if(m.connectors?.missing.length)add('giunti','joints',formatCount(m.connectors.missing.length,'giunto senza spazio per il serraggio scelto','giunti senza spazio per il serraggio scelto'),jointLink(m)||'')
  if(layout.unplaced.length)add('verifica','produzione',formatCount(layout.unplaced.length,'pezzo non entra','pezzi non entrano')+' nel foglio: '+layout.unplaced.join(', '))
  return list
}
function problemList({problems:list}){
  if(!list.length)return '<div class="decisionApplied">'+icon('check')+'Nessun avviso con le quote attuali.</div>'
  return '<ul class="puProblems">'+list.map(p=>'<li><span>'+esc(p.text)+'</span><span class="puActions">'+
    '<button type="button" class="decisionCmd" data-go="'+p.phase+'" data-step="'+p.step+'">'+esc(phases.find(a=>a.id===p.phase).name)+'</button>'+p.link+'</span></li>').join('')+'</ul>'
}
function valueOf(el){
  if(el.type==='checkbox')return el.checked
  const s=el.value
  switch(el.dataset.as){
    case 'boolean':return s==='true'
    case 'inherit':if(!s.trim())return 0
    case 'number':{
      if(!s.trim()&&el.dataset.decision.startsWith('shelfLoad.'))return null
      const n=readNum(s)
      if(!Number.isFinite(n))throw Error('Inserisci una misura numerica in “'+el.closest('label').querySelector('span').textContent+'”.')
      return n
    }
    default:return s
  }
}

export function percorsoUnico(api){
  const root=api.root,deck=api.deck
  let base,lastProject,phase='tipo',row=0,groupIndex=0,pending=null,error='',errorStep='',fix='',shown='',hiddenFronts=false,fittingKey=''
  const open=new Map(phases.map(p=>[p.id,new Set()]))
  const bad=new Map(),layouts=new Map(),sliders={},visited=new Set()
  root.innerHTML='<nav class="puRail" aria-label="Fasi del progetto"><ol>'+phases.map((p,i)=>'<li><button type="button" data-phase="'+p.id+'">'+
    '<i aria-hidden="true">'+(i+1)+'</i><span>'+(p.short||p.name)+'</span><em hidden></em></button></li>').join('')+'</ol></nav>'+
    '<div class="puPanel"><header><h2 tabindex="-1"></h2>'+act('modelComponents','Elenco pezzi','list')+'<p role="status" aria-live="polite"></p></header>'+
    '<div class="puBody"></div><footer><button type="button" data-turn="-1">'+icon('back',17)+'<span></span></button><button type="button" class="primary" data-turn="1"><span></span>'+icon('next',17)+'</button></footer></div>'
  const body=root.querySelector('.puBody'),heading=root.querySelector('h2'),status=root.querySelector('header p')
  const current=()=>phases.find(p=>p.id===phase)
  function state(){
    const {p,m,layout,bay}=api.state()
    // Annulla e apertura di un file prevalgono su una bozza incompleta.
    if(lastProject!==p){lastProject=p;error='';bad.clear();if(base!==p)pending=null}
    const q=pending||p
    return {file:q,q,m,layout,bay:Math.min(bay,q.bays.length-1),row:Math.min(row,(q.rows?.bands.length||1)-1),groupIndex:Math.max(0,Math.min(groupIndex,smartGroups(q).length-1)),
      index:0,ctx:api.context(),articles:api.articles,percorso:true,pending:!!pending,options:[],applied:fix,problems:problems(p,m,layout)}
  }
  const stepsOf=(p,s)=>p.steps.filter(o=>o.when(s.q,s.m))
  const usable=s=>phases.filter(p=>stepsOf(p,s).length)
  function render(patch=true){
    if(root.hidden)return
    const s=state(),list=usable(s)
    if(!list.some(p=>p.id===phase))phase=list[0].id
    const p=current(),steps=stepsOf(p,s),pos=list.indexOf(p),opened=open.get(phase)
    if(!steps.some(o=>opened.has(o.id))&&!visited.has(phase))opened.add((steps.find(o=>s.problems.some(x=>x.step===o.id))||steps[phase==='tipo'&&steps.length>1?1:0]).id)
    visited.add(phase)
    deck.dataset.fase=phase
    root.querySelectorAll('[data-phase]').forEach(b=>{
      const n=s.problems.filter(o=>o.phase===b.dataset.phase).length,mark=b.querySelector('em')
      b.parentElement.hidden=!list.some(o=>o.id===b.dataset.phase)
      if(b.dataset.phase===phase)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')
      b.toggleAttribute('data-seen',visited.has(b.dataset.phase))
      b.title=n?'Con avvisi':visited.has(b.dataset.phase)?'Vista':'Da vedere'
      mark.hidden=!n;mark.textContent=n;mark.setAttribute('aria-label',formatCount(n,'avviso','avvisi'))
    })
    heading.textContent=p.name
    status.textContent=error
    status.className=error?'puError':''
    const same=patch&&shown===phase
    if(!same){
      body.innerHTML=''
      fittingKey=''
    }
    // Ogni sezione si aggiorna sul posto. Il cursore e la posizione non saltano.
    const keep=new Set(steps.map(o=>o.id))
    for(const el of [...body.children])if(!keep.has(el.dataset.stepId))el.remove()
    steps.forEach((o,i)=>{
      let el=body.querySelector(':scope>[data-step-id="'+o.id+'"]')
      if(!el){
        el=document.createElement('section')
        el.dataset.stepId=o.id
        el.innerHTML='<h3><button type="button" data-fold="'+o.id+'" aria-controls="pu-'+o.id+'"><span></span><small></small>'+icon('down',16)+'</button></h3><div id="pu-'+o.id+'" class="puFields"></div>'
      }
      if(body.children[i]!==el)body.insertBefore(el,body.children[i]||null)
      const on=opened.has(o.id),btn=el.querySelector('button')
      btn.setAttribute('aria-expanded',String(on))
      btn.querySelector('span').textContent=o.title
      btn.querySelector('small').textContent=o.value(s.q,s.m,s)
      const fields=el.lastElementChild
      fields.hidden=!on
      if(!on){fields.replaceChildren();if(['hardware','wall'].includes(o.id))fittingKey='';return}
      if(o.id==='hardware'||o.id==='wall')return fitting(o,fields,s)
      const markup=(pending&&error&&errorStep===o.id?alertText(error):'')+o.html(o.id==='clearance'&&!pending?{...s,options:correctionOptions(s.q,s.m)}:s)
      refreshDecision(fields,markup,fields.childElementCount?{}:null,new Map(error?bad:[]))
      // Un valore rifiutato resta nel campo da correggere. Dopo una modifica
      // valida, ogni campo mostra il valore effettivo del progetto.
      if(!error)for(const input of fields.querySelectorAll('[data-decision]')){
        input.removeAttribute('aria-invalid')
        if(input.type==='checkbox')input.checked=input.defaultChecked
        else if(input.tagName==='SELECT')input.value=(input.querySelector('option[selected]')||input.options[0])?.value
        else input.value=input.defaultValue
      }
    })
    const prev=list[pos-1],next=list[pos+1],turn=root.querySelectorAll('[data-turn]')
    turn[0].disabled=!prev;turn[0].querySelector('span').textContent=prev?.name||'Inizio'
    turn[1].hidden=!next;turn[1].querySelector('span').textContent=next?.name||''
    if(!same)body.scrollTop=0
    shown=phase
  }
  // La scelta di ante e cassetti è una prova sul prospetto. Applica la porta
  // nel progetto con un unico passaggio nella cronologia.
  function fitting(o,fields,s){
    const {p}=api.state(),openings=o.id==='hardware'&&api.space()>=0?[api.space()]:undefined
    const key=o.id+JSON.stringify([p,s.bay,openings])
    if(fittingKey===key&&fields.querySelector('form'))return
    fittingKey=key
    fields.innerHTML=renderDecision({...s,step:o.id})
    const block=fields.querySelector('#flowFittings')
    block.removeAttribute('id')
    chooseHardware(previewContext(p),0,s.bay,{articles:api.articles,openings,host:block,
      modal:(name,html)=>{
        block.innerHTML=html
        const form=block.querySelector('form')
        form.setAttribute('aria-label',name)
        form.querySelector('[data-act=close]')?.remove()
        form.querySelector('[type=submit]').textContent=o.id==='wall'?'Applica fissaggio':'Applica a '+bayTitle(p,s.bay).toLowerCase()
        form.addEventListener('click',e=>{if(e.target.closest('button'))e.stopPropagation()})
      },
      apply:file=>api.update(file)
    },o.id==='wall')
  }
  function commit(q,id=''){
    const missing=checkBackDraft(q)||(backPass(q)?.excess&&!q.backEnd?'Scegli come finire le estremità dei DOMINO sul retro.':'')
    if(missing){pending=q;base=api.state().p;error=missing;errorStep='smart';open.get('scocca').add('smart');if(phase!=='scocca')phase='scocca';render();return false}
    try{validate(q)}catch(e){error=e.message;errorStep=id;render();return false}
    pending=null;error=''
    const done=api.update(q)
    if(done===false)error='Modifica non applicata.'
    render()
    return done!==false
  }
  function control(key,value,id){
    const {p,bay}=api.state(),[name,a]=key.split('.')
    if(name==='pickBay'){fittingKey='';api.setBay(value);return}
    const q=copy(pending||p)
    fix=''
    if(name==='common'){
      if(a==='fastening')setFastening(q,value)
      else if(camSetting(a))setCam(q,a,value)
      else q[a]=value
    }else{
      if(name==='backMode')groupIndex=0
      decide(q,key,value)
    }
    commit(q,id)
  }
  function groups(key,v){
    const q=copy(pending||api.state().p)
    let list=prepareGroups(q)
    if(key==='group'){groupIndex=+v;return render()}
    if(key==='addGroup'){list.push(groupDraft(q));groupIndex=list.length-1}
    else if(key==='removeGroup'){list.splice(groupIndex,1);groupIndex=Math.max(0,groupIndex-1)}
    else if(key==='cell')list=assignCells(q,groupIndex,[v])
    else if(key==='row')list=assignCells(q,groupIndex,byLevel(q,+v))
    else list=assignCells(q,groupIndex,backCells(q).map(c=>c.key),key==='allCells')
    delete q.corrections
    setSmart(q,list)
    commit(q,'smart')
  }
  function command(key,v){
    if(['cell','group','addGroup','removeGroup','row','allCells','noCells'].includes(key))return groups(key,v)
    const {p,m}=api.state(),q=copy(pending||p)
    switch(key){
      case 'support':
        if(v==='wheels')return supportOf(q)==='wheels'?null:api.wheels()
        if(supportOf(q)===v)return
        changeSupport(q,v);return commit(q,'appoggio')
      case 'concept':{
        const horizontal=v==='rows'
        if(horizontal===!!q.rows)return
        // Ogni schema conserva gli interni finché il resto non cambia.
        layouts.set(!!q.rows,copy(q))
        const saved=layouts.get(horizontal),same=saved&&['w','h','d','t','base','name'].every(k=>saved[k]===q[k])
        return commit(same?copy(saved):convertLayout(q,horizontal),'concept')
      }
      case 'mode':useSliding(q,v==='sliding',sliders);return commit(q,'faces')
      case 'pickRow':row=+v;return render()
      case 'equalHeights':decide(q,'uniformHeight.'+v,true);return commit(q,'shelves')
      case 'equalWidths':decide(q,'uniformWidth.'+v,true);return commit(q,'bays')
      case 'mixed':groupIndex=0;decide(q,'backMode','mixed');return commit(q,'smart')
      case 'pass':q.backEnd=v;return commit(q,'smart')
      case 'clearCorrections':delete q.corrections;fix='';return commit(q,'clearance')
      case 'fix':{
        const option=correctionOptions(p,m).find(o=>o.key===v)
        if(!option)return
        const label=option.label
        if(commit(copy(option.q),'clearance')){fix=label;render()}
        return
      }
      case 'revertFix':fix='';return api.undo()
      case 'cancelDraft':pending=null;error='';return render()
    }
  }
  function go(id,stepId,focus=false){
    if(!phases.some(p=>p.id===id))return
    if(pending&&id!=='scocca'){pending=null;error=''}
    if(!pending)error=''
    const changed=phase!==id
    phase=id
    if(stepId){open.get(id).add(stepId);visited.add(id)}
    const inside=id==='interni'&&!root.hidden
    if(inside!==hiddenFronts&&(inside?api.canHide():true)){hiddenFronts=inside;api.hideFronts(inside)}
    render(!changed)
    api.phase(id)
    if(stepId)body.querySelector('[data-step-id="'+stepId+'"]')?.scrollIntoView({block:'nearest'})
    if(focus)heading.focus({preventScroll:true})
  }
  function apply(el){
    const id=el.closest('[data-step-id]').dataset.stepId
    // Il valore da correggere resta nel campo, con il suo messaggio.
    bad.clear()
    if(el.type==='text')bad.set(el.dataset.decision,{value:el.value})
    try{control(el.dataset.decision,valueOf(el),id)}
    catch(e){error=e.message;errorStep=id;render()}
    if(!error)bad.clear()
  }
  root.addEventListener('change',e=>{
    if(!e.target.dataset.decision)return
    e.stopPropagation()
    apply(e.target)
  })
  root.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&e.target.matches('input[data-decision]')){e.preventDefault();e.stopPropagation();e.target.value=e.target.defaultValue;e.target.blur()}
  })
  // Il campo attivo accende sul modello il pezzo che sta per cambiare.
  root.addEventListener('focusin',e=>{if(e.target.dataset.decision&&!pending)api.feedback(e.target)})
  root.addEventListener('input',e=>{if(e.target.matches('input[data-decision][inputmode=decimal]')&&!pending)api.feedback(e.target,true)})
  root.addEventListener('focusout',e=>{if(e.target.dataset.decision)api.feedback(null)})
  root.addEventListener('click',e=>{
    const b=e.target.closest('button,[data-do]')
    if(!b||b.disabled)return
    const d=b.dataset
    try{
      if(d.phase)return go(d.phase)
      if(d.go)return go(d.go,d.step)
      if(d.turn){const list=usable(state());return go(list[list.findIndex(p=>p.id===phase)+ +d.turn].id,undefined,true)}
      if(d.fold){
        const set=open.get(phase)
        if(set.has(d.fold))set.delete(d.fold);else set.add(d.fold)
        return render()
      }
      if(d.do){e.preventDefault();command(d.do,d.value)}
    }catch(err){error=err.message;render()}
  })
  return {render,go,
    current:()=>phase,
    show(on){
      if(root.hidden===!on)return
      root.hidden=!on
      deck.toggleAttribute('data-percorso',on)
      if(!on&&hiddenFronts){hiddenFronts=false;api.hideFronts(false)}
      if(on)go(phase)
      else api.phase('')
    },
    start(){
      phase='tipo';pending=null;error='';fix='';row=groupIndex=0;shown=''
      visited.clear();layouts.clear()
      for(const set of open.values())set.clear()
      if(!root.hidden)go('tipo')
    },
    // La ricerca legge gli stessi campi mostrati nelle fasi.
    entries(){
      const s=state(),rows=[]
      for(const p of usable(s))for(const o of stepsOf(p,s)){
        const place='percorso',hint=p.name+' › '+o.title
        rows.push({place,phase:p.id,step:o.id,title:o.title,hint:p.name+' · '+o.value(s.q,s.m,s),extra:words[o.id]||'',quick:true,icon:p.symbol})
        if(['hardware','wall','controlli','riepilogo'].includes(o.id))continue
        const draft=document.createElement('template')
        draft.innerHTML=o.html(s)
        for(const el of draft.content.querySelectorAll('[data-decision]:not(:disabled)')){
          const field=el.dataset.decision
          if(['pickBay','pickRow'].includes(field))continue
          const label=el.closest('label').querySelector('span').textContent
          const value=el.type==='checkbox'?(el.checked?'Sì':'No'):el.tagName==='SELECT'?el.querySelector('[selected]')?.textContent||'':(el.getAttribute('value')||el.placeholder)+' '+(el.parentElement.querySelector('small')?.textContent||'')
          const owner=/^(?:board|boardDepth|thickness)\.(.+)$/.exec(field)?.[1]
          rows.push({place,phase:p.id,step:o.id,field,title:(owner?owner+' · ':'')+label,hint:hint+' · '+value,extra:words[o.id]||'',icon:p.symbol})
        }
      }
      return rows
    },
    // I rinvii da altre pagine e dalla ricerca arrivano al campo, non a una copia.
    reveal(field){
      const s=state()
      const key={hasBase:'appoggio',floorSides:'appoggio',keepHeight:'keepHeight',fastening:'common.fastening',n:'shelves.'+s.bay}[field]||field
      if(homes[key]&&phases.find(p=>p.id===homes[key]).steps.find(o=>o.id===key).when(s.q,s.m)){go(homes[key],key);return true}
      for(const p of usable(s))for(const o of stepsOf(p,s)){
        if(['hardware','wall','riepilogo'].includes(o.id)||!o.html(s).includes('data-decision="'+key+'"'))continue
        go(p.id,o.id)
        const input=[...body.querySelectorAll('[data-decision]')].find(el=>el.dataset.decision===key)
        for(let d=input?.closest('details');d;d=d.parentElement.closest('details'))d.open=true
        input?.focus();input?.select?.()
        return true
      }
      return false
    },
    route(name){
      if(root.hidden)return false
      const [id,stepId]=places[name]||[]
      if(!id)return false
      if(name==='shelves'&&phase==='frontali'){fittingKey='';go('frontali','hardware')}
      else go(id,name==='shelves'&&api.state().p.rows?'bands':name==='bays'&&api.state().p.rows?'columns':stepId)
      return true
    }
  }
}
