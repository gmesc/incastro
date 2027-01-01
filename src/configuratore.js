import {design,fmt,mats} from './mobile.js'
import {frontDefaults} from './posa.js'
import {drawerDefaults} from './ferramenta.js'
import {drawerLimit} from './scelta-spazi.js'
import {measureList,depthBudget,backCaption,bottomCaption,backDetail} from './ingombri.js'
import {backHint,backOptions,dominoMode,insetOf,setBackMode,passNote} from './schiena.js'
import {fasteningChoices,setFastening} from './serraggio.js'
import {camFields,camSetting,setCam} from './eccentrici.js'
import {backPass} from './domino.js'
import {handOptions} from './spazi.js'
import {readNum} from './quoteprofilo.js'
import {thumbnail} from './progetti-ui.js'
import {handleParts,handleList} from './maniglie.js'
import {gripChoice,gripOptions,chooseGrip,gripSketchFront,hingeEdge} from './scelta-maniglie.js'
import {plinthDefaults,plinthScheme,setSupport,shortModes,supportModes} from './rinforzi.js'

const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>[a+i,a+i])
const label=(title,element,span=1)=>'<label class="setupSpan'+span+'">'+title+element+'</label>'
const number=(key,title,v,span)=>label(title,'<input type="text" name="'+key+'" inputmode="decimal" autocomplete="off" value="'+fmt(v)+'">',span)
const select=(key,title,value,items,span)=>label(title,'<select name="'+key+'">'+items.map(([id,name])=>
  '<option value="'+id+'"'+(id===value?' selected':'')+'>'+name+'</option>').join('')+'</select>',span)
const items=(q,key,title,choices,span)=>{
  const values=q.bays.map(b=>b[key])
  return values.every(v=>v===values[0])?select(key,title,values[0],choices,span):
    select(key,title,'model',[['model','Come il modello · '+values.join(' / ')],...choices],span)
}

const step=(n,label,unit='')=>'<h3><span><i class="setupNo">0'+n+'</i>'+label+'</span><small>'+unit+'</small></h3>'
const bays=[[0,'Aperto'],[1,'Anta singola'],[2,'Anta doppia'],['drawers','Cassettiera']]
const fits=[['between','Tra i fianchi'],['cover','A tutta larghezza']]
const grooveKeys=['offset','depth','bit','clearance']

export function structureFields(q,edit=false){
  const g=q.groove
  return (edit?'':step(2,'Scocca e schiena'))+'<div class="setupGrid">'+
    select('bottomFit','Fondo B1',q.bottomFit,fits,2)+select('topFit','Cielo C1',q.topFit,fits,2)+
    select('backMode','Schiena S1',q.back?q.backMode:'none',backOptions,2)+
    number('back','Spessore schiena',q.back||6,2)+number('backInset','Rientro · 0 a filo',insetOf(q),2)+
    number('offset','Lembo posteriore',g.offset,2)+number('depth','Profondità cava',g.depth,2)+
    number('bit','Ø fresa',g.bit,2)+number('clearance','Gioco sullo spessore',g.clearance,2)+'</div>'+
    '<p data-back-hint></p><div data-back-choice></div>'+(edit?'':'<div data-back-detail></div>')
}
export function chooseEnds(form,q){
  const target=form.querySelector('[data-back-choice]')
  if(!target)return true
  const pass=backPass(q)
  target.hidden=false
  if(!pass?.excess&&form.dataset.pane==='ends')
    form.closest('dialog').querySelector('.pathViews [data-pane=fields]')?.click()
  const key=pass?[q.back,pass.label,pass.excess].join('/'):''
  if(target.dataset.key!==key){
    target.dataset.key=key
    target.replaceChildren()
    if(!pass)return true
    if(!pass.excess){
      target.innerHTML='<p>'+passNote(q,pass)+'</p>'
      return true
    }
    const n=fmt(pass.excess)
    // Stessa scala e stessa posizione della schiena su entrambe le opzioni.
    const k=Math.min(2.6,95/pass.length)
    const sketch=flush=>{
      const x=106-pass.excess*k,w=q.back*k,edge=x-w
      return '<svg viewBox="0 0 112 37" aria-hidden="true">'+
        '<rect x="3" y="8" width="'+(edge-3)+'" height="21" stroke="#896b45" fill="#f1d6ab"/>'+
        '<rect x="'+edge+'" y="2" width="'+w+'" height="33" fill="#b7dbe4" stroke="#476057"/>'+
        '<rect x="'+(edge-pass.edgeDepth*k)+'" y="14" width="'+((pass.length-(flush?pass.excess:0))*k)+'" height="9" fill="#2b7858"/>'+
        '<path d="M'+x+' 0v37" stroke="#253f44" stroke-dasharray="2 2"/></svg>'
    }
    const radio=(value,title,note)=>'<label><input type="radio" name="backEnd" value="'+value+'" required>'+
      '<span><b>'+title+'</b>'+sketch(value==='flush')+'<small>'+note+'<br>Profondità <span data-depth="'+value+'"></span></small></span></label>'
    target.innerHTML='<fieldset class="passChoices"><legend>Estremità sul retro · DOMINO '+pass.label+'</legend>'+
      '<div>'+radio('flush','A filo','Rifilo '+n+' mm')+radio('proud','Sporgenti','Sporgenza '+n+' mm')+'</div>'+
      '<p>Asola passante solo su S1. Prevedi chiodini o viti per tenerla aderente alla scocca. Verifica le posizioni rispetto alle mortase.</p></fieldset>'
  }
  if(!pass?.excess)return true
  target.querySelector('[data-depth="flush"]').textContent=fmt(q.d)+' mm'
  target.querySelector('[data-depth="proud"]').textContent=fmt(q.d+pass.excess)+' mm'
  const end=form.elements.namedItem('backEnd')?.value
  if(end)q.backEnd=end
  return !!end
}
function cabinetFields(q){
  return step(4,'Uso dei vani')+'<div class="setupGrid">'+
    select('bays','Vani',q.bays.length,range(1,6))+
    items(q,'doors','Funzione iniziale',bays,2)+
    select('drawers','Cassetti',3,range(1,8))+
    items(q,'n','Ripiani per vano',range(0,12),2)+
    select('fixed','Tipo di ripiani',+q.fixed,[[1,'Fissi'],[0,'Mobili']],2)+'</div>'+
    '<details class="setupBays"><summary>Personalizza i singoli vani</summary>'+
    range(1,6).map(([i])=>'<div class="setupGrid" data-bay-row="'+i+'">'+
      select('use'+i,'Vano '+i,'auto',[['auto','Come sopra'],...bays],2)+
      select('shelves'+i,'Ripiani','auto',[['auto','Auto'],...range(0,12)],2)+
      select('stack'+i,'Cassetti','auto',[['auto','Auto'],...range(1,8)],2)+'</div>').join('')+'</details>'+
    '<p data-use-hint></p>'+
    '<div data-faces>'+step(5,'Frontali e ferramenta')+'<div class="setupGrid">'+
    select('pose','Posa dei frontali','overlay',[['overlay','Sovrapposti'],['inset','A filo']],2)+
    select('hand','Cerniere anta singola','sx',handOptions,2)+
    number('frontT','Spessore · 0 come la cassa',q.frontT||0,2)+number('gap','Fuga',q.gap,2)+
    select('handle','Maniglie e prese',gripChoice(q),gripOptions(q),2)+'</div>'+
    '<p>Nel percorso scegli la ferramenta per ogni vano. Controlla i profili tecnici in Shop prima del taglio.</p></div>'
}
export function baseFields(q,edit=false){
  const z=q.plinth||plinthDefaults(),s=q.supports
  return (edit?'':step(3,'Zoccolo e appoggi'))+'<div class="setupGrid">'+
    select('plinth','Tipo',q.base?z.mode:'none',[['none','Senza zoccolo'],['flush','A filo'],['inset','Rientrante']],2)+
    number('base','Altezza',q.base||z.lastHeight||80,2)+
    select('floorSides','Fianchi',q.floorSides?1:0,[[0,'Sopra lo zoccolo'],[1,'Fianchi a terra']],2)+
    select('rails','Traverse',z.rails,range(2,6).map(([n])=>[n,n===2?'2 esterne':'2 + '+(n-2)+(n===3?' interna':' interne')]),2)+
    number('front','Fronte',z.front)+number('rear','Retro',z.rear)+number('left','Sinistra',z.left)+number('right','Destra',z.right)+
    select('supports','Traversi di rinforzo',s?.mode||'none',supportModes,2)+
    select('short','Distribuzione',z.short,shortModes,2)+number('count','N. assi',s?.count||1,2)+
    label('Centri da sinistra · mm, separati da spazi','<input type="text" name="centers" autocomplete="off" value="'+(s?.centers?.length?s.centers.map(fmt).join(' '):fmt(q.w/2))+'">',4)+
    '</div><p data-insets>Rientri dai bordi della cassa, escluse ante e schiena applicata.</p>'
}
function formFields(q,action){
  return '<form autocomplete="off"><div class="setupColumns"><div>'+step(1,'Misure e materiali','Quote in mm')+'<div class="setupGrid">'+
    label('Nome del nuovo progetto','<input type="text" name="projectTitle" maxlength="72">',4)+
    number('w','Larghezza',q.w)+number('h','Altezza',q.h)+number('d','Profondità',q.d)+number('t','Spessore',q.t)+
    select('mat','Materiale',q.mat,Object.entries(mats).map(([id,[name]])=>[id,name]),2)+
    select('method',q.family?'Giunti':'Giunti della scocca',q.method,[['domino','DOMINO'],['none','Senza DOMINO']],2)+
    (q.family?'':select('fastening','Serraggio',q.fastening||(q.method==='none'?'manual':'domino'),fasteningChoices(q),2)+
      '<div data-cam-fields class="setupSpan4 setupGrid" hidden></div>')+
    (q.table?number('topT','Spessore piano',q.table.topT,2)+number('inset','Sbalzo del piano',q.table.inset,2):'')+
    '</div>'+(q.family?'':'<p>Le misure esterne comprendono zoccolo, schiena e frontali. Le sporgenze di maniglie e DOMINO si aggiungono alla profondità.</p>'+
    structureFields(q)+baseFields(q)+cabinetFields(q))+'</div><div class="setupStudy"><div class="setupPreview"></div></div></div>'+
    '<div class="setupActions"><div role="status" aria-live="polite"></div>'+
    '<button type="button" class="primary" id="createProject">'+action+'</button></div></form>'
}

// Le eccezioni di un vano prevalgono sulla scelta comune. I valori dei
// campi non applicabili restano nella bozza per il ritorno alla scelta precedente.
function bayChoices(q,get){
  const value=(key,i)=>get(key)==='model'?q.bays[i%q.bays.length][key]:get(key)
  return Array.from({length:+get('bays')},(_,i)=>{
    const choice=(name,key)=>get(name+(i+1))==='auto'?value(key,i):get(name+(i+1))
    const use=choice('use','doors')
    return use==='drawers'?{doors:0,n:0,drawers:{...drawerDefaults(),count:+choice('stack','drawers')}}:
      {doors:+use,n:+choice('shelves','n')}
  })
}

// I parametri di laboratorio e le eventuali tariffe dello spessore
// alternativo arrivano dalla stessa fabbrica che costruisce il modello.
function readSetup(make,get,joints){
  const num=k=>readNum(get(k)),q=make(num('t'))
  q.name=get('projectTitle').trim()
  if(!q.name)throw Error('Dai un nome al nuovo progetto.')
  for(const key of ['w','h','d','t'])q[key]=num(key)
  q.method=get('method')
  q.mat=get('mat')
  q.grain=mats[q.mat][2]
  if(q.table)Object.assign(q.table,{topT:num('topT'),inset:num('inset')})
  if(q.family)return q
  setFastening(q,get('fastening'))
  if(joints.eccentric)q.eccentric=joints.eccentric
  q.fixed=!!num('fixed')
  q.back=get('backMode')==='none'?0:num('back')
  if(dominoMode(get('backMode'))&&!(q.back>0))throw Error('Indica lo spessore reale di S1 in millimetri. La scelta dei tasselli è automatica.')
  if(get('backMode')!=='none'&&q.back===0)throw Error('Indica lo spessore della schiena o scegli «Assente».')
  q.backMode=q.back?get('backMode'):'applied'
  if(q.backMode==='dominoInner')q.backInset=num('backInset')
  if(q.backMode==='groove')for(const k of grooveKeys)q.groove[k]=num(k)
  q.topFit=get('topFit')
  q.bottomFit=get('bottomFit')
  const pose=get('pose')
  q.bays=bayChoices(q,get).map(b=>({...b,levels:[],...(b.doors===1&&get('hand')==='dx'?{hand:'dx'}:{}),
    fronts:{...frontDefaults(),door:pose,drawer:pose}}))
  if(q.bays.some(b=>b.doors||b.drawers)){
    q.gap=num('gap')
    if(num('frontT')!==0)q.frontT=num('frontT')
    chooseGrip(q,get('handle'))
  }else delete q.handle
  const mode=get('plinth')
  q.base=mode==='none'?0:num('base')
  if(mode!=='none'){
    if(q.base===0)throw Error('Indica l’altezza dello zoccolo o scegli «Senza zoccolo».')
    q.floorSides=!!num('floorSides')
    q.plinth={...plinthDefaults(),mode,rails:num('rails')}
    if(mode==='inset')for(const k of q.floorSides?['front','rear']:['front','rear','left','right'])q.plinth[k]=num(k)
    const supports=get('supports')
    if(supports!=='none'){
      if(q.plinth.rails>2)q.plinth.short=get('short')
      setSupport(q,'mode',supports)
      if(supports==='manual')setSupport(q,'centers',get('centers'))
      if(supports==='uniform')setSupport(q,'count',get('count'))
    }
  }
  return q
}

export {number,select,range,grooveKeys}
function visibleFields(form,get,q){
  const show=(key,on)=>form.elements[key].parentElement.hidden=!on
  const choices=bayChoices(q,get),stacks=choices.some(b=>b.drawers),shelves=choices.some(b=>!b.drawers)
  form.querySelector('[data-faces]').hidden=!choices.some(b=>b.doors||b.drawers)
  show('hand',choices.some(b=>b.doors===1))
  show('drawers',stacks)
  show('n',shelves)
  show('fixed',shelves)
  const custom=form.querySelector('.setupBays')
  const overrides=choices.filter((b,i)=>get('use'+(i+1))!=='auto'||get((b.drawers?'stack':'shelves')+(i+1))!=='auto').length
  custom.querySelector('summary').textContent=overrides?'Vani personalizzati · '+overrides:'Personalizza i singoli vani'
  for(const row of custom.querySelectorAll('[data-bay-row]')){
    const i=row.dataset.bayRow,b=choices[i-1]
    row.hidden=!b
    show('shelves'+i,b&&!b.drawers)
    show('stack'+i,b?.drawers)
  }
  form.querySelector('[data-use-hint]').textContent=(stacks?'La cassettiera occupa il vano intero. Le guide iniziali sono di esempio. ':'')+
    'Per combinare ante, cassetti e spazi aperti nello stesso vano usa Modello › Ripiani dopo la creazione.'
  const floor=showBaseFields(form,get)
  showStructure(form,get,floor)
}
export function showStructure(form,get,floor){
  const show=(key,on)=>form.elements[key].parentElement.hidden=!on
  const back=get('backMode')
  show('bottomFit',!floor)
  show('back',back!=='none')
  show('backInset',back==='dominoInner')
  for(const k of grooveKeys)show(k,back==='groove')
  form.querySelector('[data-back-hint]').textContent=backHint(back)
}
export function showBaseFields(form,get){
  const base=get('plinth')!=='none',inset=get('plinth')==='inset',floor=base&&get('floorSides')==='1'
  const show=(key,on)=>form.elements[key].parentElement.hidden=!on
  for(const k of ['base','floorSides','rails','supports'])show(k,base)
  for(const k of ['front','rear'])show(k,inset)
  for(const k of ['left','right'])show(k,inset&&!floor)
  const note=form.querySelector('[data-insets]')
  note.hidden=!inset&&!floor
  note.textContent=(floor?'I fianchi arrivano a terra e il fondo B1 entra tra loro. ':'')+
    (inset?'Rientri dai bordi della cassa, escluse ante e schiena esterna.':'')
  show('short',base&&get('rails')>2&&get('supports')!=='none')
  show('count',base&&get('supports')==='uniform')
  show('centers',base&&get('supports')==='manual')
  return floor
}

// Il prospetto usa le quote finite dei pannelli, inclusi i giochi tra
// frontali. Disegna da dietro in avanti per lasciare a vista i vani aperti.
export function elevation(p,m,selectedBay=null){
  const color=mats[p.mat][1],scale=Math.min(248/p.w,116/p.h)
  const rect=(o,fill,opacity=1)=>{
    const [w,h]=o.size,[x,y]=o.xyz
    return '<rect x="'+x+'" y="'+(p.h-y-h)+'" width="'+w+'" height="'+h+'" fill="'+fill+'" fill-opacity="'+opacity+'" vector-effect="non-scaling-stroke"/>'
  }
  // I pezzi dietro la schiena non appartengono al prospetto frontale.
  const panels=m.parts.filter(o=>o.role!=='rearDivider'&&o.role!=='rearShelf').sort((a,b)=>a.xyz[2]+a.size[2]-b.xyz[2]-b.size[2])
  // Usa luci e posizioni del modello anche per scegliere il vano. Le
  // quote sono in mm, i contrassegni restano della stessa misura a video.
  const interactive=selectedBay!==null
  const zones=interactive?m.openings.map(({x,width,y=p.base+p.t,height=m.H},i)=>{
    const pos=p.h-y-height
    const title='Vano '+(i+1)+' · luce '+fmt(width)+' mm'
    const r=Math.min(9,width*scale*.4,height*scale*.4)
    const badge=r<7?'':'<g stroke="none" transform="translate('+(x+width/2)+' '+(pos+height/2)+') scale('+(1/scale)+')">'+
      '<circle r="'+r+'"/><text x="0" y="3.7" font-size="11" font-weight="650" text-anchor="middle">'+(i+1)+'</text></g>'
    return '<g role="button" tabindex="0" aria-label="'+title+'" aria-pressed="'+(selectedBay===i)+'" data-pick-bay="'+i+'"><title>'+title+
      '</title><rect x="'+x+'" y="'+pos+'" width="'+width+'" height="'+height+'" vector-effect="non-scaling-stroke"/>'+badge+'</g>'
  }).join(''):''
  return '<svg '+(interactive?'role="group" aria-label="Scegli il vano sul prospetto"':'role="img" aria-label="Prospetto del mobile"')+' viewBox="0 0 258 124">'+
    '<g transform="translate('+(258-scale*p.w)/2+' '+(124-scale*p.h)/2+') scale('+scale+')" stroke="#354755" stroke-width=".8">'+
    panels.map(o=>rect(o,color,o.role==='back'?.22:1)+gripSketchFront(o,x=>x,y=>p.h-y,1)).join('')+
    panels.map(o=>hingeEdge(o,x=>x,y=>p.h-y)).join('')+
    panels.flatMap(handleParts).map(o=>rect(o,o.tint)).join('')+zones+'</g></svg>'
}
function preview(q,m){
  const picture=q.family?thumbnail(q):elevation(q,m)
  const handles=handleList(m).reduce((n,row)=>n+row.ids.length,0)
  const cuts=m.parts.filter(o=>o.recess&&!o.recess.inner).length
  return '<div class="setupFigures"><div>'+picture+'</div>'+(q.base?'<div>'+plinthScheme(q)+'</div>':'')+'</div>'+
    '<small>'+[q.w,q.h,q.d].map(fmt).join(' × ')+' mm · '+m.parts.length+' pannelli'+
    (handles?' · '+handles+(handles===1?' maniglia':' maniglie'):'')+
    (cuts?' · '+cuts+(cuts===1?' presa fresata':' prese fresate'):'')+
    (q.bays.some(b=>b.doors)?' · Lato cerniere in blu':'')+'</small>'+
    measureList(q,m)+depthBudget(q,m)+
    (q.family?'':'<small>'+bottomCaption(q)+'<br>'+backCaption(q)+'</small>'+
      '<ol class="setupLights">'+m.openings.map((o,i)=>{
        const b=q.bays[i],label=b.drawers?b.drawers.count+(b.drawers.count===1?' cassetto':' cassetti'):bays[b.doors][1]
        return '<li><b>Vano '+(i+1)+'</b><span>'+label+'</span><span>'+fmt(o.width)+' mm</span></li>'
      }).join('')+'</ol>')
}

// Una bozza per scheda. Cambiare selezione o chiudere il dialogo non
// modifica il progetto attivo e non aggiunge voci alla cronologia.
export function configureGallery(seed,apply,action='Crea mobile'){
  const setup=document.getElementById('projectSetup')
  const cards=[...setup.closest('dialog').querySelectorAll('[data-gallery] button.template')]
  const drafts=new Map()
  const choose=card=>{
    for(const item of cards)item.setAttribute('aria-pressed',String(item===card))
    if(drafts.has(card)){
      setup.replaceChildren(drafts.get(card))
      return
    }
    const make=t=>seed(card,t),q=make()
    setup.innerHTML=formFields(q,action)
    const form=setup.querySelector('form'),button=form.querySelector('#createProject')
    drafts.set(card,form)
    const get=k=>form.elements.namedItem(k).value
    const joints={fastening:q.fastening,eccentric:q.eccentric}
    function showJoints(){
      const box=form.querySelector('[data-cam-fields]')
      if(!box)return
      setFastening(joints,get('fastening'))
      box.innerHTML=camFields(joints,(...fields)=>select(...fields,4))
      box.hidden=!box.childElementCount
    }
    showJoints()
    const status=form.querySelector('[role=status]'),drawing=form.querySelector('.setupPreview')
    form.elements.projectTitle.value=q.name
    const detail=form.querySelector('[data-back-detail]')
    let plainBack=fmt(q.back||6)
    function refresh(){
      if(detail)detail.replaceChildren()
      if(!q.family)visibleFields(form,get,q)
      try{
        const next=readSetup(make,get,joints),ends=chooseEnds(form,next),model=design(next)
        for(const [i,b] of next.bays.entries())if(b.drawers&&b.drawers.count>drawerLimit(next,i,0))
          throw Error('Vano '+(i+1)+' · Spazio insufficiente per le guide. Riduci i cassetti o aumenta le misure del vano.')
        drawing.innerHTML=preview(next,model)
        if(detail)detail.innerHTML=backDetail(next,model)
        const note=next.supports?.mode==='dividers'&&next.bays.length===1?'Un solo vano, nessun divisorio sotto cui inserire traversi.':''
        const invalid=!ends?'Scegli se lasciare i DOMINO a filo o sporgenti sul retro.':model.recessIssues?.[0]
        const notice=invalid||note||model.hardwareIssues[0]||model.issues[0]||model.alerts[0]
        status.textContent=notice||'Il nuovo modello sostituirà il progetto aperto. Puoi annullare la modifica.'
        status.classList.toggle('setupWarning',!!notice)
        button.disabled=!!invalid
        return invalid?null:next
      }catch(e){
        drawing.replaceChildren()
        if(detail)form.querySelector('[data-back-choice]').hidden=true
        status.textContent=e.message
        status.classList.add('setupWarning')
        button.disabled=true
      }
    }
    form.oninput=e=>{
      if(!q.family){
        if(e.target.name==='fastening'&&get('fastening')==='domino')form.elements.method.value='domino'
        if(camSetting(e.target.name))setCam(joints,e.target.name,e.target.value)
        if(e.target.name==='fastening'||e.target.name==='camHousing')showJoints()
        const ask=dominoMode(get('backMode'))
        if(e.target.name==='back'&&!ask)plainBack=get('back')
        if(e.target.name==='backMode'){
          chooseEnds(form,{})
          form.elements.back.value=ask?'':plainBack
          form.elements.back.required=ask
          form.elements.back.placeholder=ask?'Da indicare':''
          form.elements.backInset.value='0'
        }
      }
      refresh()
    }
    form.onsubmit=e=>e.preventDefault()
    button.onclick=()=>{
      const next=refresh()
      if(next&&!apply(next))status.textContent='Controlla le impostazioni del progetto.'
    }
    refresh()
  }
  for(const card of cards)card.onclick=()=>{
    choose(card)
    const dialog=setup.closest('dialog'),head=dialog.querySelector('.modalhead')
    const top=setup.offsetTop-head.offsetHeight
    const needed=setup.offsetTop+setup.offsetHeight-dialog.clientHeight+4
    if(needed>dialog.scrollTop)dialog.scrollTop=Math.min(top,needed)
  }
  choose(cards[0])
}

// La scelta non modifica il progetto finché non viene applicata. Anche
// cambiando tra i due montaggi chiediamo una nuova misura, mai presunta.
export function chooseBack(q,mode,modal,apply){
  const inner=mode==='dominoInner'
  modal('Schiena S1 · '+(inner?'Interna':'Esterna')+' con DOMINO',
    '<form id="chooseBack" autocomplete="off"><div class="pathFields"><div class="pathInputs">'+
    '<div class="setupGrid">'+label('Spessore reale di S1 · mm','<input name="thickness" inputmode="decimal" placeholder="Da indicare" required>',inner?2:4)+
      (inner?number('backInset','Rientro · 0 a filo',0,2):'')+'</div>'+
    '<p>'+backHint(mode)+'</p><p>Tasselli automatici sui quattro lati.'+(q.method==='none'?' Gli altri giunti della scocca restano esclusi.':'')+'</p>'+
    '<div data-back-choice></div></div><div data-back-detail class="pathSample"></div></div>'+
    '<div class="pathActions"><div role="status" aria-live="polite"></div><button type="button" data-act="close" class="link">Annulla</button><button type="submit" class="primary">Applica schiena</button></div></form>')
  const form=document.getElementById('chooseBack'),input=form.elements.thickness,submit=form.querySelector('[type=submit]')
  const status=form.querySelector('[role=status]'),detail=form.querySelector('[data-back-detail]')
  function preview(){
    submit.disabled=true
    detail.replaceChildren()
    try{
      const next=structuredClone(q)
      setBackMode(next,mode,readNum(input.value))
      if(inner)next.backInset=readNum(form.elements.backInset.value)
      const ends=chooseEnds(form,next),model=design(next)
      detail.innerHTML='<div class="pathDiagram">'+backDetail(next,model)+'</div>'+measureList(next,model)+depthBudget(next,model)
      const issue=!ends?'Scegli la finitura delle estremità sul retro.':model.issues[0]||model.hardwareIssues[0]||model.fitIssues?.[0]
      status.textContent=issue||(next.backEnd==='proud'?'La sporgenza si aggiunge alla profondità del mobile.':'Le misure esterne restano invariate.')
      status.classList.toggle('setupWarning',!!issue)
      submit.disabled=!ends||inner&&!!model.issues.length
      return submit.disabled?null:next
    }catch(e){
      chooseEnds(form,{})
      detail.innerHTML='<p>Inserisci lo spessore di S1 per vedere il giunto in pianta e controllare le profondità.</p>'
      status.textContent=input.value?e.message:''
      status.classList.toggle('setupWarning',!!input.value)
    }
  }
  form.oninput=preview
  form.onsubmit=e=>{
    e.preventDefault()
    const next=preview()
    try{if(next&&apply(next)!==false)form.closest('dialog').close()}
    catch(err){status.textContent=err.message}
  }
  preview()
  input.focus()
}
