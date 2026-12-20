import {wallEditor,wallForm} from './editorpensili.js'
import {editWall,wallFamilies} from './profilipensili.js'
import {wallType} from './compatibilita.js'
import {design,fmt,round} from './mobile.js'
import {libraryForm,profileLibrary,readSpec,catalogPanel} from './catalogo.js'
import {pdfImport,pdfPanel} from './pdfimport.js'
import {seriesForm,guideEditor,pattern} from './editorferramenta.js'
import {drawerDefaults,hingeDefaults,concealedDefaults,frontThickness,hardwareWork} from './ferramenta.js'
import {frontDefaults,frontKeys,frontPlan} from './posa.js'
import {massOf} from './misure.js'
import {readNum,readProfile} from './quoteprofilo.js'
export {parsePattern} from './quoteprofilo.js'

const join=(arr,fn)=>arr.map(fn).join('')

// Applica tutte le misure in un'unica transazione annullabile. I campi
// inattivi non devono invalidare una configurazione alternativa.
export function editBay(p,i,get){
  const next=structuredClone(p),b=next.bays[i],mode=get('stack')
  if(mode==='none')delete b.drawers
  else{
    const hidden=get('runner')==='hidden'
    const inactive=hidden?['axis','gap','railH','boxN','boxHoles','boxD','boxDepth']:[]
    const previous=b.drawers
    b.drawers=readProfile(drawerDefaults(),'r.',get,inactive)
    if(hidden){
      for(const key of inactive)if(previous?.[key]!=null)b.drawers[key]=previous[key]
      b.drawers.concealed=readProfile(concealedDefaults(),'c.',get)
    }
    if(mode==='full'){b.n=0;b.levels=[];delete b.loads}
    else if(!b.n)b.n=1
  }
  b.doors=mode==='full'?0:Number(get('doors'))
  if(b.doors&&get('hinges')==='yes')b.hinge=readProfile(hingeDefaults(),'h.',get)
  else delete b.hinge
  if(b.drawers)readSpec('guide',b.drawers,get)
  if(b.hinge)readSpec('hinge',b.hinge,get)
  const defaults=frontDefaults(),f={...defaults,...b.fronts}
  if(b.doors)f.door=get('f.door')??f.door
  if(b.drawers)f.drawer=get('f.drawer')??f.drawer
  const door=b.doors&&f.door==='inset',drawer=b.drawers&&f.drawer==='inset'
  for(const k of frontKeys){
    if(!(door||drawer)||!door&&['hingeGap','shelfGap'].includes(k))continue
    const value=get('f.'+k)
    if(value!=null)f[k]=readNum(value)
  }
  if(Object.keys(f).some(k=>f[k]!==defaults[k]))b.fronts=f
  else delete b.fronts
  const t=readNum(get('frontT'))
  if(t===0)delete next.frontT
  else next.frontT=t
  next.gap=readNum(get('gap'))
  return next
}

export function hardwareForm(p,i){
  const b=p.bays[i],r={...drawerDefaults(),...b.drawers},h=b.hinge||hingeDefaults(),c=r.concealed||concealedDefaults()
  const f={...frontDefaults(),...b.fronts}
  const mode=b.drawers?b.n?'lower':'full':'none'
  const opts=(key,label,value,choices)=>'<label>'+label+'<select name="'+key+'">'+
    join(choices,([v,caption])=>'<option value="'+v+'"'+(value===v?' selected':'')+'>'+caption+'</option>')+'</select></label>'
  const input=(key,label,value,unit='mm')=>'<label>'+label+'<span><input type="text" name="'+key+'" inputmode="decimal" autocomplete="off" value="'+fmt(value)+'"><small>'+unit+'</small></span></label>'
  const sequence=(key,label,value,example)=>'<label class="hw-wide">'+label+'<input type="text" name="'+key+'" autocomplete="off" value="'+value+'" placeholder="'+example+'"></label>'
  const columns=(data='')=>'<div class="hw-cols">'+data+'</div>'
  const controls=(prefix,profile,fields)=>join(fields,([key,name,unit])=>input(prefix+key,name,profile[key],unit))
  const R=fields=>controls('r.',r,fields),H=fields=>controls('h.',h,fields),C=fields=>controls('c.',c,fields)
  const scheme=key=>'<div class="hw-scheme" id="hw-'+key+'-diagram"></div><div class="hw-row"><small>Trascina il centro o le viti</small><button type="button" class="link" data-pitch="'+key+'">Usa interasse</button></div>'
  const note=s=>'<p>'+s+'</p>'
  const fold=(id,title,html,open=false)=>'<details id="'+id+'"'+(open?' open':'')+'><summary>'+title+'</summary>'+html+'</details>'
  return '<form id="hardware" autocomplete="off"><div class="hw-nav">'+
    join([['edit','Ante e cassetti'],['wall','Pensili'],['catalog','Catalogo'],['pdf','Importa PDF'],['check','Compatibilità']],([id,text])=>
      '<button type="button" data-hw="'+id+'" aria-pressed="'+(id==='edit')+'">'+text+'</button>')+
    '</div>'+wallForm(p,{input,columns,opts,sequence,fold})+catalogPanel()+pdfPanel()+'<section id="hw-check" hidden></section>'+
    '<div class="hw-layout" id="hw-edit"><div class="hw-edit">'+
    columns(opts('stack','Cassetti',mode,[['none','Nessuno'],['full','Tutto il vano'],['lower','Sotto il primo ripiano']])+
      '<div id="hw-doors">'+opts('doors','Ante',b.doors,[[0,'Nessuna'],[1,'Singola'],[2,'Doppia']])+'</div>')+
    '<div class="hw-cols" id="hw-poses"><div id="hw-drawer-pose">'+opts('f.drawer','Posa frontali cassetti',f.drawer,[['overlay','Sovrapposti · sporgenti'],['inset','A filo · interni']])+'</div>'+
      '<div id="hw-door-pose">'+opts('f.door','Posa ante',f.door,[['overlay','Sovrapposte · sporgenti'],['inset','A filo · interne']])+'</div></div>'+
    '<p id="hw-scope"></p>'+
    fold('hw-inset','Spazi per la posa a filo',columns(
      '<div id="hw-inset-hinge">'+input('f.hingeGap','Fuga lato cerniera',f.hingeGap)+'</div>'+
      input('f.sideGap','Fuga lato libero / cassetti',f.sideGap)+
      input('f.topGap','Fuga sopra',f.topGap)+input('f.bottomGap','Fuga sotto',f.bottomGap)+
      input('f.between','Fuga tra i frontali',f.between)+
      '<div id="hw-inset-shelf">'+input('f.shelfGap','Gioco tra anta e ripiani',f.shelfGap)+'</div>')+
      note('Fuga 0 usa la fuga generale del mobile. Il gioco dei ripiani si somma allo spessore dell’anta. Il ripiano tra cassetti e ante resta a filo della struttura.')+
      '<p id="hw-inset-guide">Le quote delle guide partono dal retro del frontale. Sui fianchi Incastro aggiunge lo spessore del frontale. Il gioco delle guide regola la cassa separatamente.</p>'+
      '<p id="hw-inset-plate">Scegli una cerniera per anta interna. La quota della basetta sul fianco somma asse dal retro dell’anta, spessore e correzione del profilo. Controlla la fuga minima nella scheda.</p>',true)+
    '<section id="hw-drawers">'+
      '<div class="hw-cols hw-kind">'+opts('runner','Tipo di guida',r.concealed?'hidden':'side',[['side','Laterale'],['hidden','A scomparsa']])+
        '<button type="button" data-jump="drill" class="outline">Fori delle guide ↓</button></div>'+
      '<button id="hw-to-rear" type="button" data-jump="notches" class="link">Scassi e ganci sul retro ↓</button>'+
      libraryForm('guide',r)+
      fold('hw-box','Cassetti e frontali',columns(
        R([['count','Numero di cassetti','pz'],['depth','Profondità cassa'],['sideT','Spessore sponde'],['height','Altezza sponde'],
          ['floorT','Spessore fondo'],['rear','Gioco sul retro'],['under','Gioco sotto'],['over','Gioco sopra']])+
        sequence('r.heights','Altezze frontali dal basso',r.heights.map(fmt).join('  '),'Automatiche'))+
        note('Profondità e altezza a 0 si adattano allo spazio utile. Separa le altezze dei frontali con spazi. Incastro divide lo spazio rimasto tra i frontali mancanti.'),true)+
      fold('hw-rails','Dimensioni delle guide',columns(R([['length','Lunghezza guida'],['setback','Dal retro del frontale'],['travel','Corsa in 3D']]))+
        '<div id="hw-side">'+columns(R([['gap','Gioco per lato'],['railH','Altezza guida'],['axis','Asse dal fondo']]))+
          note('Asse da sotto il fondo applicato.')+'</div>'+
        '<div id="hw-under">'+columns(C([['gap','Gioco per lato'],['rise','Rialzo fondo'],['railW','Larghezza binario'],['railH','Altezza binario'],
          ['railOffset','Rientro binario'],['axis','Asse sotto il fondo']]))+
          note('Fondo CB tra sponde, retro e controfrontale. Rialzo dalla base della sponda a sotto il fondo. Asse misurato verso il basso da sotto il fondo. Rientro dal lato del fondo al bordo esterno del binario. Con questo profilo il binario deve raggiungere il retro CR.')+'</div>'+
        note('Lunghezza 0 fino al retro del cassetto. Corsa 0 per un’apertura indicativa dell’82%.'),true)+
      fold('hw-drill','Fori delle guide',
        note('Scegli il numero per singolo binario. Cambiandolo, i centri si ridistribuiscono. Trascina i centri per spostarli. Per le quote esatte seleziona un foro o scrivi <b>37 165/-4 293</b>. Il secondo centro è 4 mm sotto l’asse. Ø 0 esclude la serie.')+
        seriesForm('case',r,'Fori per binario · mobile',R([['caseD','Ø preforo mobile'],['caseDepth','Profondità mobile']]))+
        seriesForm('box',r,'Fori per binario · sponda',R([['boxD','Ø preforo sponda'],['boxDepth','Profondità sponda']]))+
        '<div id="hw-clips">'+
          note('Clip anteriori sotto il fondo CB. Inserisci le coppie lato/fronte, ad esempio <b>44/14 64/14</b>. Le quote partono dai bordi del fondo. La clip opposta è speculare. Solo fori perpendicolari.')+
          seriesForm('clip',c,'Fori per clip · sotto il fondo',C([['clipD','Ø preforo clip'],['clipDepth','Profondità clip']]))+'</div>',true)+
      fold('hw-notches','Scassi e ganci sul retro',
        '<div class="hw-scheme" id="hw-rear"></div>'+
        columns(C([['notchW','Larghezza scasso'],['notchH','Altezza scasso'],['notchOffset','Rientro dal lato']]))+
        note('Trascina il quadratino per ridimensionare, lo scasso per spostarlo e il cerchio per regolare il gancio. I due scassi passanti su CR si aprono dal basso. Rientro 0 per asportare gli angoli. Le quote sono speculari rispetto ai lati del pezzo.')+
        columns(C([['hookX','Gancio dal lato'],['hookY','Gancio dal basso'],['hookD','Ø foro gancio'],['hookDepth','Profondità gancio']]))+
        note('Centri dal bordo laterale più vicino e dal basso prima degli scassi. Fori ciechi sulla faccia posteriore. Ø 0 esclude i ganci.'),true)+
    '</section>'+
    '<section id="hw-hinges">'+columns(opts('hinges','Cerniere a tazza',b.hinge||!b.doors?'yes':'no',[['yes','Con forature'],['no','Solo anta']])+
      '<div id="hw-hand">'+opts('h.hand','Lato cerniere',h.hand,[['sx','A sinistra'],['dx','A destra']])+'</div>')+
      '<div id="hw-profile">'+libraryForm('hinge',h)+fold('hw-hinge','Posizione delle cerniere',columns(H([
        ['count','Numero per anta','pz'],['angle','Apertura in 3D','°'],['low','Centro dal basso'],['high','Centro dall’alto']])+
        sequence('h.centers','Centri singoli dal basso',h.centers.map(fmt).join('  '),'Equidistanti fra gli estremi'))+
        note('Puoi scrivere una quota per cerniera in ordine crescente, separata da uno spazio. Per una cerniera sola vale la quota dal basso. Su due ante i profili sono speculari.'),true)+
      fold('hw-cup','Tazza e viti sull’anta',scheme('fix')+columns(H([['cup','Ø tazza'],['cupDepth','Profondità tazza'],['rim','Bordo libero'],['fixOffset','Scarto viti'],['fixPitch','Interasse viti'],['fixD','Ø preforo viti'],['fixDepth','Profondità viti']])+
        sequence('h.fixHoles','Schema viti opzionale · scarti U/V',pattern(h.fixHoles),'Dallo scarto e interasse'))+
        note('Bordo libero tra costa e tazza. Lo scarto sposta le viti dal centro della tazza verso l’interno dell’anta. Un valore negativo le avvicina alla costa. Ø viti 0 esclude i prefori. Per sostituire scarto e interasse inserisci le coppie rispetto al centro tazza, ad esempio <b>9,5/-22,5 9,5/22,5</b>.'),true)+
      fold('hw-plate','Basetta sul mobile',scheme('plate')+columns(H([['plateSetback','Asse dal retro anta'],['plateShift','Scarto verticale'],['platePitch','Interasse verticale'],['plateD','Ø preforo basetta'],['plateDepth','Profondità basetta'],['envelope','Ingombro verticale']])+
        sequence('h.plateHoles','Schema basetta opzionale · scarti U/V',pattern(h.plateHoles),'Dall’interasse'))+
        note('Lo scarto positivo alza la basetta rispetto alla tazza. L’ingombro controlla il passaggio tra ripiani. Interasse 0 per un foro solo, Ø 0 per escludere la serie. Per sostituire l’interasse inserisci le coppie rispetto al centro basetta, ad esempio <b>0/-16 0/16 30/0</b>. U cresce verso il retro, V verso l’alto.'),true)+'</div>'+
    '</section>'+
    fold('hw-common','Frontali di tutto il mobile',columns(input('gap','Fuga',p.gap)+input('frontT','Spessore frontali',p.frontT||0))+
      note('Spessore 0 usa quello del corpo. La fuga generale vale per i frontali sovrapposti e per le fughe a filo lasciate a 0. Solo i frontali sovrapposti sporgono dalla struttura.'))+
    '</div><div class="hw-summary"><div id="hw-preview" aria-live="polite"></div>'+
    note('Misure in mm. Confronta le quote con la scheda e fai una prova su scarto. Apertura indicativa.')+
    '</div></div><div class="hw-actions"><span id="hw-state" role="status"></span>'+
    '<button type="button" data-act="close">Annulla</button><button type="submit" class="outline" id="hw-paper" value="paper">Applica e vai ai fori</button>'+
    '<button type="submit" class="primary" id="hw-apply">Applica</button></div></form>'
}

function elevation(p,m,i){
  const box=m.openings[i],left=box.x-p.t,right=box.x+box.width+p.t
  const scale=Math.min(255/(right-left),183/(p.h-p.base)),W=(right-left)*scale,X=(309-W)/2
  const y=value=>round(197-(value-p.base)*scale)
  const x=value=>round(X+(value-left)*scale)
  const rect=(a,b,w,h,c)=>'<rect x="'+x(a)+'" y="'+y(b+h)+'" width="'+round(w*scale)+'" height="'+round(h*scale)+'" fill="'+c+'" stroke="#685444" stroke-width=".7"/>'
  const drawn=m.parts.filter(o=>o.bay===i&&['door','drawerFace'].includes(o.role))
  const doors=drawn.filter(o=>o.role==='door')
  const boxes=m.drawers.filter(o=>o.bay===i),f=frontPlan(p,p.bays[i]),plate=m.hinges.find(h=>h.bay===i)
  const ids=new Set(drawn.map(o=>o.id))
  const art=rect(left,p.base,right-left,p.h-p.base,'#d9c09e')+
    rect(box.x,p.base+p.t,box.width,m.H,'#f9f6f2')+
    join(box.ys,z=>rect(box.x,p.base+p.t+z,box.width,p.t,'#d9c09e'))+
    join(drawn,o=>{
      const [a,b]=o.xyz,[w,h]=o.size
      const title=w*scale>49&&h*scale>16?'<text x="'+x(a+w/2)+'" y="'+(y(b+h/2)+3.4)+'">'+o.id+'</text>':''
      return rect(a,b,w,h,o.role==='door'?'#f1d8b6':'#eac89b')+title
    })+join(m.hinges.filter(o=>ids.has(o.door)),a=>'<circle cx="'+x(a.cup[0])+'" cy="'+y(a.cup[1])+'" r="'+Math.max(1.3,a.d*scale/2)+'" fill="#195e49"/>')+
    join(m.slides.filter(o=>o.bay===i),a=>'<path d="M'+x(a.x)+' '+y(a.y)+'h'+(a.dir*7)+'" stroke="#195e49" stroke-width="2.2"/>')
  const mass=o=>fmt(Math.round(massOf(o,p.load)*10)/10)
  const row=(label,value)=>'<div><span>'+label+'</span><b>'+value+'</b></div>'
  return '<h3>Vano '+(i+1)+' · vista dal fronte</h3><svg viewBox="0 0 309 210" role="img" aria-label="Ante, cassetti e posizioni della ferramenta"><g fill="#54442d" text-anchor="middle" font-size="10">'+art+'</g></svg>'+
    '<div class="hw-data">'+row('Luce L × H',fmt(box.width)+' × '+fmt(m.H))+
    row('Profondità utile del corpo',fmt(m.innerD))+
    (f.drawer?row('Spazio dietro il frontale',fmt(m.innerD+f.drawerZ))+row('Guida dal fronte mobile',fmt(p.bays[i].drawers.setback-f.drawerZ)):'')+
    (f.door&&box.ys.length>Number(!!boxes.length)?row('Rientro ripiani',fmt(f.shelfInset)):'')+
    (f.door&&plate?row('Asse basetta dal fronte',fmt(-plate.mount[2]))+
      row('Spazio libero dietro anta',fmt(-plate.mount[2]+f.doorZ-plate.plateFront)):'')+
    (boxes.length?row('Cassa L × P',fmt(boxes[0].boxW)+' × '+fmt(boxes[0].boxD))+
      row('Coppie di guide',boxes.length+' da '+fmt(boxes[0].length))+
      row('Altezze sponde',boxes.map(b=>fmt(b.sideH)).join(' / '))+
      row('Larghezza frontali',fmt(drawn.find(o=>o.role==='drawerFace').size[0]))+
      row('Frontali dal basso',boxes.map(b=>fmt(b.faceH)).join(' / ')):'')+
    (doors.length?row('Anta L × H × s',[doors[0].size[0],doors[0].size[1],frontThickness(p)].map(fmt).join(' × '))+
      row('Massa per anta','≈ '+mass(doors[0])+' kg')+row('Cerniere e basette',m.hinges.filter(h=>h.bay===i).length)+
      join(doors,o=>{const hinge=m.hinges.find(h=>h.door===o.id);return hinge?row((o.inset?'Fuga cerniera ':'Sormonto ')+o.id,fmt(Math.abs(hinge.overlay))):''}):'')+
    (p.bays[i].drawers?.concealed?row('Fondo rialzato',fmt(boxes[0].boxW-2*p.bays[i].drawers.sideT)+' × '+fmt(boxes[0].boxD-2*p.bays[i].drawers.sideT))+
      row('Scassi passanti',m.hardwareIssues.length?'Sospesi':m.notches.filter(n=>!n.mount&&n.bay===i).length):'')+
    row('Fori del vano',m.hardwareIssues.length?'Sospesi':m.holes.filter(o=>o.bay===i).length)+'</div>'
}

export function editHardware(p,i,modal,accept,adjust=null,initial='edit'){
  modal('Editor ferramenta · Vano '+(i+1),hardwareForm(p,i))
  const form=document.getElementById('hardware'),el=id=>form.querySelector('#hw-'+id)
  const get=key=>form.elements.namedItem(key).value
  const show=(id,yes)=>{el(id).hidden=!yes}
  const drawEditor=guideEditor(form,preview,readNum),drawWall=wallEditor(form,preview)
  // Una modifica ai soli attacchi non deve ricostruire le ante o i cassetti del vano.
  const changed=id=>{
    const fields=[...el(id).querySelectorAll('[name]')].map(field=>[field,field.value])
    return ()=>fields.some(([field,v])=>field.value!==v)
  }
  const frontsChanged=changed('edit'),wallChanged=changed('wall')
  let view='edit'
  function switchView(id){
    view=id
    for(const b of form.querySelectorAll('[data-hw]')){
      const picked=b.dataset.hw===id
      b.setAttribute('aria-pressed',String(picked))
      show(b.dataset.hw,picked)
    }
    form.querySelector('.hw-actions').hidden=id!=='edit'&&id!=='wall'
    form.closest('dialog').scrollTop=0
    form.dataset.mode=id
    if(['check','wall','edit'].includes(id))preview()
  }
  function activate(type,hidden){
    const set=(k,v)=>form.elements.namedItem(k).value=v
    if(wallType(type)){set('a.mode','rail');return}
    if(type==='guide'){
      if(get('stack')==='none'){
        const lower=get('doors')!=='0'||p.bays[i].n>0
        set('stack',lower?'lower':'full')
        if(lower&&!manualCount)set('r.count','1')
      }
      set('runner',hidden?'hidden':'side')
    }else{
      if(get('stack')==='full')set('stack','lower')
      if(get('doors')==='0')set('doors','1')
      set('hinges','yes')
    }
  }
  for(const b of form.querySelectorAll('[data-hw]'))b.onclick=()=>switchView(b.dataset.hw)
  profileLibrary(form,preview,i,switchView,activate)
  pdfImport(form,preview,switchView,activate)
  el('check').onclick=e=>{
    const b=e.target.closest('[data-limits]')
    if(!b)return
    switchView(wallType(b.dataset.limits)?'wall':'edit')
    const detail=form.querySelector('#spec-'+b.dataset.limits)
    detail.open=true;detail.scrollIntoView({block:'start'})
  }
  for(const btn of form.querySelectorAll('[data-jump]'))btn.onclick=()=>{
    const id=btn.dataset.jump
    el(id).open=true
    form.elements.namedItem(id==='drill'?'r.caseN':'c.notchW').focus({preventScroll:true})
    el(id).scrollIntoView({block:'start'})
  }
  function preview(){
    const mode=get('stack'),full=mode==='full',doors=!full&&get('doors')!=='0',hinges=doors&&get('hinges')==='yes'
    const hidden=get('runner')==='hidden'
    const innerDoor=doors&&get('f.door')==='inset',innerBox=mode!=='none'&&get('f.drawer')==='inset'
    show('poses',doors||mode!=='none')
    show('door-pose',doors)
    show('drawer-pose',mode!=='none')
    show('inset',innerDoor||innerBox)
    for(const key of ['inset-hinge','inset-shelf','inset-plate','hinge-internal','plate-space'])show(key,innerDoor)
    for(const key of ['inset-guide','guide-internal'])show(key,innerBox)
    show('drawers',mode!=='none')
    show('side',!hidden)
    show('under',hidden)
    show('series-box',!hidden)
    show('clips',hidden)
    show('notches',hidden)
    show('to-rear',hidden)
    show('doors',!full)
    show('hinges',doors)
    show('hand',hinges&&get('doors')==='1')
    show('profile',hinges)
    el('scope').textContent=full?'L’intero vano sarà dedicato ai cassetti. Gli eventuali ripiani e le ante di questo vano saranno rimossi.':
      mode==='lower'?'Le ante coprono la zona sopra il primo ripiano. Se manca, viene aggiunto un ripiano centrale.':'Le ante coprono il vano intero. Le impostazioni valgono per questo vano.'
    let next,m,problem='',warning='',sketch=''
    try{
      next=frontsChanged()?editBay(p,i,get):structuredClone(p)
      if(wallChanged())editWall(next,get)
      if(adjust)adjust(next)
      m=design(next)
      sketch=elevation(next,m,i)
      problem=m.hardwareIssues[0]||''
      warning=m.hardwareWarnings[0]||''
    }catch(e){problem=e.message}
    drawEditor(m?next.bays[i].drawers:null,m?.drawers.find(d=>d.bay===i),m?next.bays[i].hinge:null)
    if(form.querySelector('[data-coord]:invalid')){
      problem='Completa le due quote del centro selezionato.'
      m=null
    }
    el('preview').innerHTML=sketch
    const state=el('state')
    state.classList.toggle('hw-error',!!problem)
    state.textContent=problem?(m?'Forature sospese. ':'')+problem:warning||'Quote in mm · modifiche annullabili'
    const issues=m?[...m.hardwareIssues,...m.hardwareWarnings]:[]
    if(issues.length){
      const ul=document.createElement('ul')
      for(const msg of issues.slice(0,10)){
        const li=document.createElement('li')
        li.textContent=msg
        ul.append(li)
      }
      el('preview').append(ul)
    }
    drawWall(next,m,problem)
    if(view==='check')compatibilityPanel(el('check'),m,i,problem)
    el('apply').disabled=!m
    el('apply').textContent=m&&problem?'Applica con avviso':'Applica'
    el('paper').disabled=!m||(view==='wall'?!m.mount||!!problem:!hardwareWork(m).some(o=>!o.mount&&o.kind!=='hanger'&&o.bay===i))
    el('paper').textContent=view==='wall'?'Applica e vai alla posa':hidden&&mode!=='none'?'Applica e vai agli scassi':'Applica e vai ai fori'
    show('paper',!adjust)
    return {next,m}
  }
  let manualCount=!!p.bays[i].drawers
  form.addEventListener('input',e=>{
    if(['r.count','r.heights'].includes(e.target.name))manualCount=true
    if(!manualCount&&e.target.name==='stack')form.elements.namedItem('r.count').value=get('stack')==='lower'?'2':'3'
    preview()
  })
  form.addEventListener('submit',e=>{
    e.preventDefault()
    if(view!=='edit'&&view!=='wall')return
    const {next,m}=preview()
    if(m)accept(next,e.submitter?.value==='paper'?view==='wall'?{mount:true}:m.notches.find(o=>!o.mount&&o.bay===i)||m.holes.find(o=>o.bay===i&&o.kind!=='hanger'):null)
  })
  switchView(initial)
}


function compatibilityPanel(panel,m,i,error){
  const checks=m?.compatibility.filter(q=>q.bay===i||wallType(q.type))||[]
  let html='<h3>Compatibilità · Vano '+(i+1)+'</h3><p>Confronto con i limiti del profilo. Il peso stimato usa la densità del progetto, il pezzo più pesante e il carico aggiuntivo. Verifica i fissaggi e la portata effettiva sulla scheda.</p>'
  for(const type of ['guide','hinge','hanger','rail']){
    const rows=checks.filter(q=>q.type===type)
    if(!rows.length)continue
    html+='<div class="hw-row"><b>'+(wallFamilies[type]||(type==='guide'?'Guide per cassetti':'Cerniere'))+'</b><button type="button" class="link" data-limits="'+type+'">Modifica limiti e carico</button></div>'+
      join(rows,q=>'<div class="hw-result '+q.state+'"><span>'+q.title+'</span><b>'+q.value+'</b><span>'+q.limit+'</span><b>'+
        ({ok:'Entro i limiti',warn:'Fuori limite',unknown:'Da verificare'})[q.state]+'</b></div>')
  }
  if(m?.mount?.mode==='rail'){
    for(const type of ['hanger','rail']){
      const kg=m.mount[type+'Spec']?.maxKg
      if(kg)html+='<p>'+wallFamilies[type]+' · '+fmt(kg)+' kg dichiarati dal produttore.</p>'
    }
    html+='<p>Il controllo dimensionale riguarda l’intero pensile. Le portate dichiarate non sono sommabili. Parete, fissaggi, carico e dispositivo antisgancio richiedono una verifica separata.</p>'
  }
  if(!checks.length)html+='<p>Configura cassetti, pensili o cerniere per controllare gli abbinamenti.</p>'
  panel.innerHTML=html+'<h3>Ingombri e lavorazioni</h3>'
  const issues=m?[...m.hardwareIssues,...m.hardwareWarnings,...m.issues]:[error]
  if(!issues.length&&checks.length)panel.innerHTML+='<p>Nessun conflitto rilevato tra le lavorazioni modellate. La corsa e l’angolo sono indicativi. Verifica l’apertura rispetto agli ostacoli esterni.</p>'
  for(const msg of issues.slice(0,15)){
    const line=document.createElement('p')
    line.className='hw-error';line.textContent=msg;panel.append(line)
  }
}
