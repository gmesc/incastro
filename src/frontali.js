import {boreTitle} from './controllo-ferramenta.js'
import {spotAmount} from './diagnosi-fori.js'
import {boreSection,faultSection} from './sezione-foro.js'
import {enablePull,formCup} from './confronto-tazza.js'
import {focusControl} from './trova.js'
import {floorMounts,boxJoints} from './cassa-cassetto.js'
import {bayTitle} from './struttura.js'
import {wallEditor,wallForm} from './editorpensili.js'
import {editWall,wallFamilies} from './profilipensili.js'
import {wallType} from './compatibilita.js'
import {design,fmt} from './mobile.js'
import {libraryForm,profileLibrary,readSpec,catalogPanel} from './catalogo.js'
import {pdfImport,pdfPanel} from './pdfimport.js'
import {seriesForm,guideEditor,pattern} from './editorferramenta.js'
import {drawerDefaults,hingeDefaults,concealedDefaults,hardwareWork} from './ferramenta.js'
import {frontDefaults,frontKeys,continuousDoors} from './posa.js'
import {chooseGrip} from './scelta-maniglie.js'
import {frontLinks} from './riferimenti-pezzi.js'
import {drawerLimit,spaceChoices,replaceZone} from './scelta-spazi.js'
import {trimSides,zoneAt,doorHand,setDoorHand,handOptions} from './spazi.js'
import {frontView,drawerElevation} from './prospetto-frontali.js'
import {groupedHardware} from './scelta-ferramenta-ui.js'
import {resizedCovers,setDrawerFields} from './frontali-cassetti.js'
import {readNum,readProfile} from './quoteprofilo.js'
export {parsePattern} from './quoteprofilo.js'

const join=(arr,fn)=>arr.map(fn).join('')

// Applica tutte le misure in un'unica transazione annullabile. I campi
// inattivi non devono invalidare una configurazione alternativa.
export function editBay(p,i,get,space=-1){
  const next=structuredClone(p),target=next.bays[i],mode=get('stack')
  const defaultHand=doorHand(target),selectedHand=doorHand(target,zoneAt(target,space))
  const single=space>=0,b=single?{...target}:target
  if(mode==='none')delete b.drawers
  else{
    const hidden=get('runner')==='hidden'
    const inactive=hidden?['axis','gap','railH','boxN','boxHoles','boxD','boxDepth']:[]
    const previous=b.drawers
    b.drawers=readProfile(drawerDefaults(),'r.',get,inactive)
    for(const key of ['innerT','rearT','floorRise']){
      const v=get('box.'+key)
      const value=v==null||key==='floorRise'&&(hidden||get('box.floorMount')!=='inside')?previous?.[key]??0:readNum(v)
      if(value!==0)b.drawers[key]=value
    }
    for(const [key,base] of [['floorMount','applied'],['boxJoint','manual']]){
      const value=get('box.'+key)??previous?.[key]??base
      if(value!==base)b.drawers[key]=value
    }
    const kept=resizedCovers(single?zoneAt(target,space):previous,b.drawers.count)
    if(kept.length)b.drawers.covers=kept
    if(hidden){
      for(const key of inactive)if(previous?.[key]!=null)b.drawers[key]=previous[key]
      b.drawers.concealed=readProfile(concealedDefaults(),'c.',get)
    }
    if(!single){
      if(mode==='full'){b.n=0;b.levels=[];delete b.loads;delete b.shelfT;delete b.shelfDepth}
      else if(!b.n)b.n=1
    }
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
  if(single){
    const z=zoneAt(target,space)
    if(b.drawers||b.doors!==(z?.doors||0)||z?.count){
      const r=b.drawers
      replaceZone(target,space,r?{count:r.count,heights:r.heights,...(r.covers?{covers:r.covers}:{})}:b.doors?{doors:b.doors}:null)
      if(r)target.drawers=setDrawerFields(r,target.drawers)
    }
    if(b.doors){
      if(b.hinge)target.hinge=b.hinge
      else delete target.hinge
    }
    if(b.fronts)target.fronts=b.fronts
    else delete target.fronts
  }
  // La libreria di ferramenta è comune al vano. Cambiare il verso in
  // uno spazio lascia intatta l'apertura di tutti gli altri battenti.
  if(target.zones&&target.doors){
    if(target.hinge){target.hinge.hand=defaultHand;delete target.hand}
    else if(defaultHand==='dx')target.hand=defaultHand
  }
  if(b.doors===1&&!next.builtin)setDoorHand(target,space,get('h.hand')||selectedHand)
  if(next.builtin?.kind==='fridge'&&get('h.hand')){
    next.builtin.hand=get('h.hand')
    if(target.hinge)target.hinge.hand=next.builtin.hand
  }
  const t=readNum(get('frontT'))
  if(t===0)delete next.frontT
  else next.frontT=t
  if(get('drawerFrontT')!=null){
    const drawerT=readNum(get('drawerFrontT'))
    if(drawerT===0)delete next.drawerFrontT
    else next.drawerFrontT=drawerT
  }
  if(target.drawers?.height!==p.bays[i].drawers?.height)delete target.sideHeights
  trimSides(target)
  next.gap=readNum(get('gap'))
  // Compatibilità con le bozze precedenti del generatore.
  if(get('handle')!=null)chooseGrip(next,get('handle'))
  frontLinks(p,next,i)
  return next
}

function activeSpace(b){
  return b.zones?.[0]?.first??(!b.n||b.drawers?0:-1)
}
export function hardwareForm(p,i,space=activeSpace(p.bays[i])){
  const b=p.bays[i],z=space>=0?zoneAt(b,space):null
  const r={...drawerDefaults(),...b.drawers},h=b.hinge||hingeDefaults(),c=r.concealed||concealedDefaults()
  const doors=space>=0?z?.doors||0:b.doors
  if(space>=0){r.count=z?.count||1;r.heights=z?.heights||[]}
  const f={...frontDefaults(),...b.fronts}
  const mode=space>=0?z?.count?'full':'none':b.drawers?b.n?'lower':'full':'none'
  const opts=(key,label,value,choices,id='')=>'<label>'+label+'<select name="'+key+'"'+(id?' id="hw-'+id+'"':'')+'>'+
    join(choices,([v,caption])=>'<option value="'+v+'"'+(value===v?' selected':'')+'>'+caption+'</option>')+'</select></label>'
  const input=(key,label,value,unit='mm')=>'<label>'+label+'<span><input type="text" name="'+key+'" inputmode="decimal" autocomplete="off" value="'+fmt(value)+'"><small>'+unit+'</small></span></label>'
  const sequence=(key,label,value,example)=>'<label class="hw-wide">'+label+'<input type="text" name="'+key+'" autocomplete="off" value="'+value+'" placeholder="'+example+'"></label>'
  const columns=(data='')=>'<div class="hw-cols">'+data+'</div>'
  const controls=(prefix,profile,fields)=>join(fields,([key,name,unit])=>input(prefix+key,name,profile[key],unit))
  const R=fields=>controls('r.',r,fields),H=fields=>controls('h.',h,fields),C=fields=>controls('c.',c,fields)
  const scheme=key=>'<div class="hw-scheme" id="hw-'+key+'-diagram"></div><div class="hw-row"><small>Trascina il centro o le viti</small><button type="button" class="link" data-pitch="'+key+'">Usa interasse</button></div>'
  const note=s=>'<p>'+s+'</p>'
  const fold=(id,title,html,open=false)=>'<details id="'+id+'"'+(open?' open':'')+'><summary>'+title+'</summary>'+html+'</details>'
  return '<form id="hardware" data-thickness="'+p.t+'" autocomplete="off"><div class="hw-nav">'+
    join([['edit','Ante e cassetti'],['wall','Pensili'],['catalog','Catalogo'],['pdf','Importa PDF'],['check','Compatibilità']],([id,text])=>
      '<button type="button" data-hw="'+id+'" aria-pressed="'+(id==='edit')+'">'+text+'</button>')+
    '</div>'+wallForm(p,{input,columns,opts,sequence,fold})+catalogPanel()+pdfPanel()+'<section id="hw-check" hidden></section>'+
    '<div class="hw-layout" id="hw-edit"><div class="hw-edit">'+
    '<div class="hw-cols hw-target">'+opts('chooseBay','Vano',i,p.bays.map((_,k)=>[k,'Vano '+(k+1)]),'bay')+
      opts('chooseSpace','Posizione del frontale',space,spaceChoices(p,i,!b.zones),'space')+'</div>'+
    '<button type="button" id="hw-groups" class="link" hidden>Ante per ripiano e frontali alti</button>'+
    '<div class="hw-choices" role="group" aria-label="Frontale">'+join([['open','Aperto'],['single','Anta singola'],['double','Anta doppia'],['drawers','Cassetti']],
      ([key,name])=>'<button type="button" data-front="'+key+'">'+name+'</button>')+'</div>'+
    '<div class="hw-cols" id="hw-stack"><div id="hw-range">'+opts('stack','Cassetti',mode,[['none','Nessuno'],['full','Tutto il vano'],['lower','Sotto il primo ripiano']])+'</div>'+
      '<div id="hw-doors">'+opts('doors','Ante sopra il ripiano',doors,[[0,'Nessuna'],[1,'Singola'],[2,'Doppia']])+'</div>'+
      '<div id="hw-quantity">'+opts('r.count','Numero di cassetti',r.count,Array.from({length:8},(_,k)=>[k+1,k+1]))+'<small id="hw-capacity"></small></div></div>'+
    '<div class="hw-cols" id="hw-poses"><div id="hw-drawer-pose">'+opts('f.drawer','Posa frontali cassetti',f.drawer,[['overlay','Sovrapposti · sporgenti'],['inset','A filo · interni']])+'</div>'+
      '<div id="hw-door-pose">'+opts('f.door','Posa ante',f.door,[['overlay','Sovrapposte · sporgenti'],['inset','A filo · interne']])+'</div>'+
      '</div>'+
    '<p id="hw-scope"></p>'+
    fold('hw-inset','Spazi per la posa a filo',columns(
      '<div id="hw-inset-hinge">'+input('f.hingeGap','Fuga lato cerniera',f.hingeGap)+'</div>'+
      input('f.sideGap','Fuga lato libero / cassetti',f.sideGap)+
      input('f.topGap','Fuga sopra',f.topGap)+input('f.bottomGap','Fuga sotto',f.bottomGap)+
      input('f.between','Fuga tra i frontali',f.between)+
      '<div id="hw-inset-shelf">'+input('f.shelfGap','Gioco tra anta e ripiani',f.shelfGap)+'</div>')+
      note('Fuga 0 usa la fuga generale. Arretrano solo i ripiani coperti da un’anta continua. I ripiani tra frontali distinti restano a filo della struttura.')+
      '<p id="hw-inset-guide">Le quote delle guide partono dal retro del frontale. Sui fianchi Incastro aggiunge lo spessore del frontale. Il gioco delle guide regola la cassa separatamente.</p>'+
      '<p id="hw-inset-plate">Scegli una cerniera per anta interna. La quota della basetta sul fianco somma asse dal retro dell’anta, spessore e correzione del profilo. Controlla la fuga minima nella scheda.</p>',true)+
    '<section id="hw-drawers">'+
      '<div class="hw-cols hw-kind">'+opts('runner','Tipo di guida',r.concealed?'hidden':'side',[['side','Laterale'],['hidden','A scomparsa']])+
        '<button type="button" data-jump="drill" class="outline">Fori delle guide ↓</button></div>'+
      '<button id="hw-to-rear" type="button" data-jump="notches" class="link">Scassi e ganci sul retro ↓</button>'+
      libraryForm('guide',r)+
      fold('hw-box','Cassetti e frontali',columns(
        R([['depth','Profondità cassa'],['height','Altezza sponde']]))+
        '<div id="hw-side-view" aria-live="polite"></div>'+
        columns(R([['sideT','Spessore sponde'],['floorT','Spessore fondo'],['rear','Gioco sul retro'],['under','Gioco sotto'],['over','Gioco sopra']])+
        input('box.innerT','Spessore controfrontale',r.innerT||0)+input('box.rearT','Spessore retro',r.rearT||0)+
        opts('box.boxJoint','Unione delle pareti',r.boxJoint||'manual',boxJoints)+
        '<div id="hw-floor">'+opts('box.floorMount','Posa del fondo',r.floorMount||'applied',floorMounts)+'</div>'+
        '<div id="hw-rise">'+input('box.floorRise','Rialzo del fondo',r.floorRise||0)+'</div>'+
        sequence('r.heights','Altezze frontali dal basso',r.heights.map(fmt).join('  '),'Automatiche'))+
        note('Controfrontale e retro a 0 seguono lo spessore delle sponde. Con le guide a scomparsa il fondo è interno e il rialzo dipende dalla guida. Il tipo di unione compare nelle istruzioni di montaggio, senza generare fori.')+
        note('Profondità e altezza a 0 si adattano allo spazio utile. Separa le altezze dei frontali con spazi. Incastro divide lo spazio rimasto tra i frontali mancanti.'),true)+
      fold('hw-rails','Dimensioni delle guide',columns(R([['length','Lunghezza guida'],['setback','Dal retro del frontale'],['travel','Corsa in 3D']]))+
        '<div id="hw-side">'+columns(R([['gap','Gioco per lato'],['railH','Altezza guida'],['axis','Asse dal fondo']]))+
          note('Asse dal bordo inferiore della cassa, compreso il fondo se applicato.')+'</div>'+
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
      '<div id="hw-hand">'+opts('h.hand','Lato cerniere dal fronte',p.builtin?.hand||doorHand(b,z),handOptions)+'</div>')+
      '<div id="hw-profile">'+libraryForm('hinge',h)+fold('hw-hinge','Posizione delle cerniere',columns(H([
        ['count','Numero per anta','pz'],['angle','Apertura in 3D','°'],['low','Centro dal basso'],['high','Centro dall’alto']])+
        sequence('h.centers','Centri singoli dal basso',h.centers.map(fmt).join('  '),'Equidistanti fra gli estremi'))+
        note('Puoi scrivere una quota per cerniera in ordine crescente, separata da uno spazio. Per una cerniera sola vale la quota dal basso. Su due ante i profili sono speculari.'),true)+
      fold('hw-cup','Tazza e viti sull’anta',scheme('fix')+'<div id="hw-section"></div>'+columns(H([['cup','Ø tazza'],['cupDepth','Profondità tazza'],['rim','Distanza dal bordo alla tazza'],['fixOffset','Scarto viti'],['fixPitch','Interasse viti'],['fixD','Ø preforo viti'],['fixDepth','Profondità viti']])+
        sequence('h.fixHoles','Schema viti opzionale · scarti U/V',pattern(h.fixHoles),'Dallo scarto e interasse'))+
        note('Bordo libero tra costa e tazza. Lo scarto sposta le viti dal centro della tazza verso l’interno dell’anta. Un valore negativo le avvicina alla costa. Ø viti 0 esclude i prefori. Per sostituire scarto e interasse inserisci le coppie rispetto al centro tazza, ad esempio <b>9,5/-22,5 9,5/22,5</b>.'),true)+
      fold('hw-plate','Basetta sul mobile',scheme('plate')+columns(H([['plateSetback','Asse dal retro anta'],['plateShift','Scarto verticale'],['platePitch','Interasse verticale'],['plateD','Ø preforo basetta'],['plateDepth','Profondità basetta'],['envelope','Ingombro verticale']])+
        sequence('h.plateHoles','Schema basetta opzionale · scarti U/V',pattern(h.plateHoles),'Dall’interasse'))+
        note('Lo scarto positivo alza la basetta rispetto alla tazza. L’ingombro controlla il passaggio tra ripiani. Interasse 0 per un foro solo, Ø 0 per escludere la serie. Per sostituire l’interasse inserisci le coppie rispetto al centro basetta, ad esempio <b>0/-16 0/16 30/0</b>. U cresce verso il retro, V verso l’alto.'),true)+'</div>'+
    '</section>'+
    fold('hw-common','Frontali di tutto il mobile',columns(input('gap','Fuga',p.gap)+input('frontT','Spessore ante',p.frontT||0)+input('drawerFrontT','Spessore frontali cassetti',p.drawerFrontT||0))+
      note('Con 0 le ante seguono la scocca e i frontali dei cassetti seguono le ante. La fuga generale vale per i frontali sovrapposti e per le fughe a filo lasciate a 0. Solo i frontali sovrapposti sporgono dalla struttura.'))+
    '</div><div class="hw-summary"><div id="hw-preview" aria-live="polite"></div>'+
    note('Misure in mm. Confronta le quote con la scheda e fai una prova su scarto. Apertura indicativa.')+
    '</div></div><div class="hw-actions"><span id="hw-state" role="status"></span>'+
    '<button type="button" data-act="close">Annulla</button><button type="submit" class="outline" id="hw-paper" value="paper">Applica e vai ai fori</button>'+
    '<button type="submit" class="primary" id="hw-apply">Applica</button></div></form>'
}

export function editHardware(p,i,modal,accept,adjust=null,initial='edit',space=activeSpace(p.bays[i]),startDrawer=false,articles=null,focusField='',quickGaps=false){
  if(!p.bays[i].n||p.bays[i].zones&&space<0)space=activeSpace(p.bays[i])
  modal('Frontali e posa · '+bayTitle(p,i),hardwareForm(p,i,space))
  const form=document.getElementById('hardware'),el=id=>form.querySelector('#hw-'+id)
  const field=key=>form.elements.namedItem(key),get=key=>field(key)?.value
  const set=(key,value)=>{field(key).value=String(value)}
  for(const id of ['box','rails','drill','notches','cup','plate','inset'])el(id).open=false
  for(const id of ['space','bay'])el(id).disabled=el(id).options.length<2||!!p.builtin
  const show=(id,yes)=>{el(id).hidden=!yes}
  const drawEditor=guideEditor(form,preview,readNum),drawWall=wallEditor(form,preview)
  // Una modifica ai soli attacchi non deve ricostruire le ante o i cassetti del vano.
  const changed=id=>{
    const fields=[...el(id).querySelectorAll('[name]:not([name^=choose])')].map(field=>[field,field.value])
    return ()=>fields.some(([field,v])=>field.value!==v)
  }
  const frontsChanged=changed('edit'),wallChanged=changed('wall')
  const section=el('section')
  const cutKeys={'h.rim':'rim','h.cupDepth':'depth','h.cup':'d'}
  let view='edit',edge='h.rim'
  function drawSection(){
    const original=p.bays[i].hinge
    const was=original&&{d:original.cup,depth:original.cupDepth,rim:original.rim,t:p.frontT||p.t}
    const draft=formCup(form,p.t)
    const changedCup=was&&Object.keys(was).some(k=>was[k]!==draft[k])
    section.className='tc-pull'
    section.dataset.axis=edge==='h.cupDepth'?'y':'x'
    section.title='Trascina · '+boreTitle[edge]
    section.innerHTML=boreSection(draft,changedCup?was:null,cutKeys[edge])
  }
  form.addEventListener('focusin',e=>{
    if(Object.hasOwn(cutKeys,e.target.name)){
      edge=e.target.name
      drawSection()
    }
  })
  enablePull(section,()=>readNum(get(edge)),value=>{
    if(get(edge)===value)return
    set(edge,value)
    field(edge).dispatchEvent(new Event('input',{bubbles:true}))
  })
  function switchView(id){
    view=id
    for(const b of form.querySelectorAll('[data-hw]')){
      const picked=b.dataset.hw===id
      b.setAttribute('aria-pressed',String(picked))
      show(b.dataset.hw,picked)
    }
    form.querySelector('.hw-actions').hidden=id!=='edit'&&id!=='wall'
    form.closest('dialog').scrollTop=0
    const area=form.closest('.modalbody')
    if(area)area.scrollTop=0
    form.dataset.mode=id
    if(['check','wall','edit'].includes(id))preview()
  }
  function activate(type,hidden){
    if(wallType(type)){set('a.mode','rail');return}
    if(type==='guide'){
      if(get('stack')==='none'){
        const lower=space<0&&(get('doors')!=='0'||p.bays[i].n>0)
        set('stack',lower?'lower':'full')
        if(lower&&!manualCount)set('r.count','1')
      }
      set('runner',hidden?'hidden':'side')
    }else{
      if(get('stack')==='full')set('stack',space>=0?'none':'lower')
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
    if(hinges)drawSection()
    const innerDoor=doors&&get('f.door')==='inset',innerBox=mode!=='none'&&get('f.drawer')==='inset'
    show('poses',doors||mode!=='none'||p.bays.some(b=>b.doors||b.drawers))
    show('door-pose',doors)
    show('drawer-pose',mode!=='none')
    show('inset',innerDoor||innerBox)
    for(const key of ['inset-hinge','inset-shelf','inset-plate','hinge-internal','plate-space'])show(key,innerDoor)
    for(const key of ['inset-guide','guide-internal'])show(key,innerBox)
    const b=p.bays[i],joined=b.meeting||p.bays[i-1]?.meeting
    const inline=quickGaps&&!focusField&&(innerDoor&&b.fronts?.door==='inset'||innerBox&&b.fronts?.drawer==='inset')
    const hideGap=(key,hide)=>{field('f.'+key).closest('label').hidden=!!hide}
    for(const key of ['hingeGap','topGap','bottomGap'])hideGap(key,inline)
    hideGap('sideGap',inline||!innerBox&&(joined||get('doors')==='2'))
    hideGap('between',inline||!innerBox&&(get('doors')!=='2'||continuousDoors(b,2)))
    if(inline&&!innerDoor)show('inset',false)
    show('drawers',mode!=='none')
    show('side',!hidden)
    show('under',hidden)
    show('series-box',!hidden)
    show('floor',!hidden)
    show('rise',!hidden&&get('box.floorMount')==='inside')
    show('clips',hidden)
    show('notches',hidden)
    show('to-rear',hidden)
    show('range',space<0&&mode!=='none')
    show('doors',space<0&&mode==='lower')
    show('stack',mode!=='none')
    show('quantity',mode!=='none')
    const selected=mode!=='none'?'drawers':['open','single','double'][Number(get('doors'))]
    for(const btn of form.querySelectorAll('[data-front]'))btn.setAttribute('aria-pressed',btn.dataset.front===selected)
    show('hinges',doors)
    show('hand',doors&&get('doors')==='1'&&p.builtin?.kind!=='dishwasher')
    show('profile',hinges)
    const shared='Profili e posa sono comuni al vano.'
    const z=zoneAt(p.bays[i],space)
    el('scope').textContent=space>=0?(z?.last>z?.first?'Una modifica del tipo divide l’anta continua. ':'')+shared:full?'L’intero vano sarà dedicato ai cassetti. Gli eventuali ripiani e le ante di questo vano saranno rimossi.':
      mode==='lower'?'Le ante coprono la zona sopra il primo ripiano. Se manca, viene aggiunto un ripiano centrale.':'Le ante coprono il vano intero. Le impostazioni valgono per questo vano.'
    let next,m,problem='',warning='',sketch=''
    try{
      const read=()=>frontsChanged()?editBay(p,i,get,space):structuredClone(p)
      next=read()
      if(mode!=='none'){
        const at=mode==='lower'?0:space
        const profile={...next.bays[i].drawers,heights:zoneAt(next.bays[i],Math.max(0,at))?.heights||[]}
        const max=drawerLimit(next,i,at,profile,adjust)
        for(const opt of field('r.count').options)opt.disabled=Number(opt.value)>max
        el('capacity').textContent=max?'Massimo '+max+' con queste guide':'Spazio insufficiente per le guide'
        if(!max)throw Error('Controlla la luce, la profondità, i giochi e le dimensioni delle guide.')
        if(Number(get('r.count'))>max){
          if(profile.heights.length>=max)throw Error('Controlla le altezze manuali dei frontali. Lascia almeno un frontale automatico e verifica lo spazio per le sponde e le guide.')
          set('r.count',max)
          next=read()
          el('capacity').textContent='Ridotti a '+max+' per lo spazio disponibile'
        }
      }
      if(wallChanged())editWall(next,get)
      if(adjust)adjust(next)
      m=design(next)
      sketch=frontView(next,m,i,space)
      problem=m.recessIssues?.[0]||m.hardwareIssues[0]||''
      warning=m.hardwareWarnings[0]||''
    }catch(e){problem=e.message}
    drawEditor(m&&mode!=='none'?next.bays[i].drawers:null,m?.drawers.find(d=>d.bay===i&&(space<0||d.space===space)),m&&hinges?next.bays[i].hinge:null)
    if(form.querySelector('[data-coord]:invalid')){
      problem='Completa le due quote del centro selezionato.'
      m=null
    }
    el('preview').innerHTML=sketch
    el('side-view').innerHTML=m&&mode!=='none'?drawerElevation(m,m.drawers.filter(d=>d.bay===i&&(space<0||d.space===space))):''
    const state=el('state')
    state.classList.toggle('hw-error',!!problem)
    state.textContent=problem?(m?.recessIssues?.length?'Presa sospesa. ':m?'Forature sospese. ':'')+problem:warning||'Quote in mm · modifiche annullabili'
    const issues=m?[...m.recessIssues||[],...m.hardwareIssues,...m.hardwareWarnings]:[]
    if(issues.length){
      const ul=document.createElement('ul')
      for(const msg of issues.slice(0,10)){
        const li=document.createElement('li')
        li.textContent=msg
        const spot=m.hardwareSpots?.find(s=>s.bay===i&&s.text===msg&&field(s.field))
        if(spot){
          const button=document.createElement('button')
          button.type='button';button.className='link hw-locate'
          button.textContent=[boreTitle[spot.field],spotAmount(spot)].filter(Boolean).join(' · ')
          button.onclick=()=>{
            switchView('edit')
            focusControl(field(spot.field))
          }
          li.append(button)
        }
        ul.append(li)
      }
      const first=m.hardwareSpots?.find(s=>s.bay===i)
      if(first)el('preview').insertAdjacentHTML('beforeend',faultSection(next,first,null,m))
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
  let manualCount=!!(space>=0?zoneAt(p.bays[i],space)?.count:p.bays[i].drawers)
  function choose(type){
    set('stack',type==='drawers'?'full':'none')
    set('doors',type==='single'?1:type==='double'?2:0)
    if(type==='drawers'&&!manualCount)set('r.count',1)
    preview()
  }
  for(const btn of form.querySelectorAll('[data-front]'))btn.onclick=()=>choose(btn.dataset.front)
  function selectTarget(id,value){
    const {next,m}=preview()
    if(!m){el(id).value=String(id==='space'?space:i);return}
    const k=id==='bay'?value:i
    editHardware(next,k,modal,accept,adjust,'edit',id==='space'?value:activeSpace(next.bays[k]),false,articles,'',quickGaps)
    document.getElementById('hw-'+id).focus({preventScroll:true})
  }
  if(articles&&!p.sliding&&!p.builtin&&!p.family){
    el('groups').hidden=false
    el('groups').onclick=()=>{
      const {next,m}=preview()
      if(m)groupedHardware(next,i,space,{modal,articles,adjust,apply:q=>accept(q,null,i,space)})
    }
  }
  for(const id of ['space','bay'])el(id).oninput=e=>{
    e.stopPropagation()
    selectTarget(id,Number(e.target.value))
  }
  el('preview').onkeydown=e=>{
    if(e.target.matches('[data-space]')&&['Enter',' '].includes(e.key)){e.preventDefault();el('preview').onclick(e)}
  }
  el('preview').onclick=e=>{
    const target=e.target.closest('[data-space]')
    if(target&&!el('space').disabled&&+target.dataset.space!==space)selectTarget('space',+target.dataset.space)
  }
  form.addEventListener('input',e=>{
    if(['r.count','r.heights'].includes(e.target.name))manualCount=true
    if(e.target.name==='r.count'&&get('r.heights').trim()){
      const list=get('r.heights').trim().split(/[\s;]+/)
      if(list.length>=+get('r.count'))set('r.heights',list.slice(0,+get('r.count')-1).join(' '))
    }
    if(!manualCount&&e.target.name==='stack')form.elements.namedItem('r.count').value=get('stack')==='lower'?'2':'3'
    preview()
  })
  form.addEventListener('submit',e=>{
    e.preventDefault()
    if(view!=='edit'&&view!=='wall')return
    const {next,m}=preview()
    if(m)accept(next,e.submitter?.value==='paper'?view==='wall'?{mount:true}:m.notches.find(o=>!o.mount&&o.bay===i)||m.holes.find(o=>o.bay===i&&o.kind!=='hanger'):null,i,space)
  })
  switchView(initial)
  if(startDrawer)choose('drawers')
  if(focusField&&field(focusField))focusControl(field(focusField))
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
