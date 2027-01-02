import {design,fmt} from './mobile.js'
import {chf,esc} from './shop-dati.js'
import {profileData} from './editorferramenta.js'
import {profileTemplate,shopProfile,fittingName} from './inventario-ferramenta.js'
import {placeHardware,placeSuspension} from './scelta-ferramenta.js'
import {savedProfiles} from './catalogo.js'
import {allSpaces,selectionState} from './gruppi-frontali.js'
import {resizedCovers} from './frontali-cassetti.js'
import {bayTitle} from './struttura.js'
import {openingBoxes,refreshBoxes,distribution,showDistribution,stackControls,editStack} from './selezione-frontali.js'
import {frontZones,zoneAt,doorHand,handOptions} from './spazi.js'
import {frontView} from './prospetto-frontali.js'
import {pathDraft} from './dettagli-progetto.js'
import {readNum} from './quoteprofilo.js'
import {hingeDefaults} from './ferramenta.js'
import {checkNote} from './compatibilita.js'
import {measureList} from './ingombri.js'
import {elevation} from './configuratore.js'

const option=(key,name,selected=false)=>'<option value="'+esc(key)+'"'+(selected?' selected':'')+'>'+esc(name)+'</option>'
const select=(key,title,value,items)=>'<label>'+title+'<select name="'+key+'">'+items.map(([k,name])=>option(k,name,k===value)).join('')+'</select></label>'
const positions=Array.from({length:10},(_,i)=>[i+1,i+1])
const choices=[['open','Aperto'],['single','Anta singola'],['double','Anta doppia'],['drawers','Cassetti']]
const frontNames={guide:'Guide per cassetti',hinge:'Cerniere con basetta',hanger:'Attaccaglie',rail:'Binario'}
const itemName=(s,name)=>[s.maker,s.code,name].filter(Boolean).join(' · ')
const buttonBar='<div class="pathActions"><div role="status" aria-live="polite"></div>'+
  '<button type="button" class="link" data-act="close">Annulla</button><button class="primary" type="submit">Applica</button></div>'
const units=key=>key==='guide'?'coppia':key==='hinge'?'cerniera':key==='hanger'?'coppia':'binario'

// I profili correnti sono copie, anche quando nel frattempo cambia il
// prezzo o la foratura dell'articolo nello Shop.
function sources(type,active,articles,legacy){
  const items=[]
  if(active){
    const profile=profileData(active,type)
    items.push({id:'current',group:'Progetto',name:'In uso · '+(profile.spec.name||fittingName(profile)),profile})
  }
  if(type==='hinge')items.push({id:'none',group:'Progetto',name:'Solo anta · senza fori per cerniere'})
  for(const a of articles.filter(a=>a.kind===type)){
    const partial=!a.raw.profilo_incastro||a.raw.profilo_da_verificare
    items.push({id:'shop-'+a.id,group:partial?'Shop · da verificare':'Shop · profili controllati',article:a,
      partial,name:itemName(a,a.name)+(a.cost!=null?' · '+chf(a.cost):'')})
  }
  for(const [i,profile] of legacy.entries())if(profile.type===type)
    items.push({id:'saved-'+i,group:'Profili salvati',profile,name:itemName(profile.spec,profile.name)})
  for(const hidden of type==='guide'?[false,true]:[false]){
    const profile=profileTemplate(type,hidden)
    items.push({id:hidden?'hidden':'example',group:'Esempi',profile,name:fittingName(profile)+' · esempio'})
  }
  return items
}
function menu(type,items){
  const groups=['Progetto','Shop · profili controllati','Profili salvati','Shop · da verificare','Esempi']
  const selected=items.some(v=>v.id==='keep')?'keep':items.some(v=>v.id==='current')?'current':type==='hinge'?'none':'example'
  const options=groups.map(group=>{
    const list=items.filter(a=>a.group===group)
    return list.length?'<optgroup label="'+group+'">'+list.map(o=>option(o.id,o.name,o.id===selected)).join('')+'</optgroup>':''
  }).join('')
  return '<div data-family="'+type+'"><label>'+frontNames[type]+'<select name="'+type+'">'+options+
    '</select></label><div class="pickedArticle"></div></div>'
}
function describe(entry,type){
  if(entry.id==='keep')return '<p>'+esc(entry.text)+'</p>'
  if(!entry.profile&&!entry.article)return '<p>Nessuna foratura per le cerniere del vano.</p>'
  const p=entry.article?shopProfile(entry.article):entry.profile,v=p.values,s=p.spec
  const info=type==='hinge'?['Tazza Ø '+v['h.cup']+' × '+v['h.cupDepth']+' mm','Basetta a '+v['h.plateSetback']+' mm','Apertura '+v['h.angle']+'°']:
    type==='guide'?[p.hidden?'A scomparsa':'Laterale',+v['r.length']?'Lunghezza '+v['r.length']+' mm':'Lunghezza automatica',
      'Gioco '+v[p.hidden?'c.gap':'r.gap']+' mm per lato']:
    type==='hanger'?['Fori Ø '+v['a.plateD']+' mm','Profondità '+v['a.plateDepth']+' mm']:
      ['Sezione '+v['a.railHeight']+' × '+v['a.railDepth']+' mm']
  const cost=entry.article?chf(entry.article.cost)+' / '+entry.article.unit:s.price?chf(s.price)+' / '+units(type):''
  return '<b>'+esc(s.name||fittingName(p))+'</b>'+
    (s.maker||s.code?'<p>'+esc([s.maker,s.code].filter(Boolean).join(' · '))+'</p>':'')+
    '<p>'+esc(info.join(' · '))+'</p>'+(cost?'<p>'+esc(cost)+'</p>':'')+
    (entry.partial?'<p class="pickWarning">Scheda parziale. Le quote mancanti sono di esempio. Verificale nello Shop prima di lavorare.</p>':
      entry.group==='Esempi'?'<p>Misure di esempio da verificare.</p>':'')
}

// Con più spazi (`many`) la posa nasce su «Come ora»: ogni vano tiene la sua finché non se ne sceglie una per tutti.
function frontFields(b,many){
  const pose=(key,title,now,names)=>select(key,title,many?'keep':now,[...(many?[['keep','Come ora']]:[]),...names])
  return openingBoxes(b)+'<div class="pickFronts" role="group" aria-label="Tipo di frontale">'+
    choices.map(([k,t])=>'<button type="button" data-front="'+k+'">'+t+'</button>').join('')+'</div>'+
    distribution()+distribution(true)+
    '<div class="pickGrid">'+select('hand','Lato cerniere',doorHand(b),[...handOptions,['keep','Come ora']])+
    select('count','Cassetti per pila',1,[...positions.slice(0,8),['keep','Come ora']])+
    pose('doorPose','Posa anta',b.fronts?.door||'overlay',[['overlay','Sovrapposta'],['inset','A filo']])+
    pose('drawerPose','Posa frontale',b.fronts?.drawer||'overlay',[['overlay','Sovrapposto'],['inset','A filo']])+'</div>'+
    '<label class="pickCheck" hidden><input type="checkbox" name="clear">Rimuovi i ripiani per una pila unica</label>'
}
function hingeFields(b){
  const h=b.hinge||hingeDefaults()
  const input=(k,title,value)=>'<label>'+title+'<input type="text" name="'+k+'" inputmode="decimal" value="'+esc(value)+'"></label>'
  return '<details class="pickPositions"><summary>Posizione delle cerniere sull’anta</summary><div class="pickGrid">'+
    select('quantity','Numero per anta',h.count,positions)+input('low','Dal basso · mm',fmt(h.low))+input('high','Dall’alto · mm',fmt(h.high))+
    '</div>'+input('centers','Centri dal basso in mm · facoltativi',h.centers.map(fmt).join(' '))+
    '<p>Lascia vuoto per distribuirli fra gli estremi. Separa le quote personalizzate con spazi.</p></details>'
}
function firstSelection(b){
  if(!b.n)return [0]
  const zones=frontZones(b),first=zones[0]
  if(first?.doors&&zones.length===b.n+1&&zones.every(z=>z.doors===first.doors))return allSpaces(b)
  return first?allSpaces(b).filter(i=>i>=first.first&&i<=first.last):[]
}

export function groupedHardware(q,bay,j,api){
  const b=q.bays[bay],zone=zoneAt(b,j)
  const openings=!b.n?[0]:j<0?allSpaces(b):zone?allSpaces(b).filter(k=>k>=zone.first&&k<=zone.last):[Math.min(b.n,j)]
  return chooseHardware({units:[{q}]},0,bay,{...api,openings})
}

// L'anteprima nasce ogni volta dalla stessa bozza. Una casella tolta non
// lascia modifiche dietro di sé. Solo «Altri spazi» consolida un gruppo
// nella bozza locale e solo «Applica» scrive nel progetto.
// Con `api.scope` gli spazi sono più d'uno e si scelgono fuori da qui, anche in
// altri vani e moduli: il modulo tiene il «che cosa» e chiede l'anteprima a chi li conosce.
export function chooseHardware(ctx,index,bay,api,wall=false){
  const unit=ctx.units[index],articles=api.articles(),many=wall?null:api.scope
  let draft=unit.q,legacy=[],notice=''
  try{legacy=savedProfiles()}catch{notice='Archivio profili non leggibile. Lo Shop resta disponibile.'}
  function render(areas){
    const b=draft.bays[bay],staged=draft!==unit.q
    const types=wall?['hanger','rail']:['hinge','guide']
    const active=type=>wall?(draft.hanging?.mode==='rail'?draft.hanging:null):b[type==='hinge'?'hinge':'drawers']?b:null
    const target=wall?'mobile':'vano'+(bay+1)
    const entries=Object.fromEntries(types.map(k=>{
      const list=sources(k,active(k),articles,legacy)
      if(list[0]?.id==='current')list[0].partial=draft.fittings?.some(f=>f.target===target&&f.kind===k&&f.provisional)
      // Più spazi: al posto del profilo in uso nel vano, «Come ora» per ogni vano.
      if(many)list.splice(0,list[0]?.id==='current'?1:0,{id:'keep',group:'Progetto',...many.keep(k)})
      return [k,list]
    }))
    const title=(wall?'Sospensione del pensile':'Frontali e scelta ferramenta')+(many?' · più spazi':(unit.id?' · '+unit.id:'')+(wall?'':' · '+bayTitle(draft,bay)))
    const where=wall?select('system','Montaggio',draft.hanging?.mode||'none',[['none','Nessuna sospensione'],['cleat','Listello in legno'],['rail','Binario e attaccaglie']]):frontFields(b,!!many)
    api.modal(title,'<form id="fittingChoice" autocomplete="off"><div class="pickLayout">'+
      '<div class="pickWhere">'+where+'</div>'+
      '<div class="pickWhich">'+(wall?'':'<div data-stack></div>')+types.map(t=>menu(t,entries[t])).join('')+
      (wall?'':hingeFields(b))+'<p data-scope></p><p>Specifiche tecniche in <b>Shop → Editor ferramenta</b>.</p>'+
      (notice?'<p>'+notice+'</p>':'')+'</div>'+
      '<div class="pickStudy"><div id="hw-preview"></div></div></div>'+buttonBar+'</form>')
    const form=(api.host?.querySelector('#fittingChoice')||[...document.querySelectorAll('#fittingChoice')].at(-1)),field=k=>form.elements.namedItem(k),get=k=>field(k).value
    const status=form.querySelector('[role=status]'),submit=form.querySelector('[type=submit]')
    const study=form.querySelector('#hw-preview'),scope=form.querySelector('[data-scope]'),stack=form.querySelector('[data-stack]')
    const group=k=>form.querySelector('[data-family="'+k+'"]')
    const show=(name,yes)=>{field(name).closest('label').hidden=!yes}
    if(api.onPreview)form.querySelector('[data-act=close]').remove()
    if(!wall&&b.n&&!many)submit.before(makeKeepButton())
    if(many){
      form.querySelector('.openingBoxes').hidden=true
      study.parentElement.hidden=true
    }
    function makeKeepButton(){
      const button=document.createElement('button')
      button.type='button'
      button.dataset.keep=''
      button.textContent=api.onPreview?'Mantieni e scegli altri spazi':'Altri spazi'
      button.title='Mantieni questa scelta in bozza e scegli altri spazi nello stesso vano'
      return button
    }
    const keep=form.querySelector('[data-keep]')
    let explicit=false,front='',layout='joined',covers=[],state
    // La posa scritta negli spazi: «Come ora» (solo con più spazi) non ne scrive nessuna. `mounted` ricorda la posa messa da un articolo.
    const poseOf=name=>get(name)==='keep'?undefined:get(name),mounted=new Set()
    function selectAreas(next){
      if(wall)return
      areas=next
      state=many?many.state():selectionState(b,areas)
      if(areas.length!==b.n+1)field('clear').checked=false
      if(!explicit){
        front=state.front||''
        layout=state.layout||'joined'
        covers=state.covers||[]
        field('count').value=(many?state.varied:state.front==='drawers'&&!state.count)?'keep':String(state.count||1)
        field('hand').value=state.hand||(areas.length?'keep':doorHand(b))
      }
      if(!many)refreshBoxes(form,draft,bay,areas)
    }
    function draw(q,m,clear=false){
      if(wall){study.innerHTML=elevation(q,m)+measureList(q,m);return}
      if(many)return
      refreshBoxes(form,q,bay,areas,clear)
      study.innerHTML=frontView(q,m,bay,clear?[0]:areas)
    }
    let touched=false
    function preview(){
      const result=compute()
      if(api.onPreview){
        const partial=!wall&&(!areas.length||!front)
        const base=staged?pathDraft(ctx,index,draft).file:ctx.file
        api.onPreview(touched&&result?result.file:base,!!(touched&&!result&&!partial),status.textContent)
      }
      return result
    }
    function compute(){
      submit.disabled=true
      if(keep)keep.disabled=true
      status.textContent=''
      delete status.dataset.tone
      const doors=!wall&&['single','double'].includes(front),box=!wall&&front==='drawers'
      form.dataset.kind=front
      const mode=wall?get('system'):'',count=wall?0:+get('count')||1
      const clear=!many&&box&&b.n>0&&areas.length===b.n+1&&field('clear').checked
      const visible=wall?(mode==='rail'?types:[]):box?['guide']:doors?['hinge']:[]
      for(const t of types)group(t).hidden=!visible.includes(t)
      if(!wall){
        for(const btn of form.querySelectorAll('[data-front]'))btn.setAttribute('aria-pressed',String(front===btn.dataset.front))
        show('hand',front==='single');show('count',box);show('doorPose',doors);show('drawerPose',box)
        show('clear',!many&&box&&b.n>0&&areas.length===b.n+1)
        form.querySelector('[data-plan=layout]').hidden=!doors||!state.adjacent
        field('count').querySelector('[value=keep]').hidden=get('count')!=='keep'&&!(many&&state.varied)
        field('hand').querySelector('[value=keep]').hidden=get('hand')!=='keep'
        form.querySelector('[data-plan=cover]').hidden=!box||get('count')==='keep'||!!many
        showDistribution(form,'layout',!explicit&&state.front&&!state.layout?null:layout,front==='double',state.runs.length>1)
        showDistribution(form,'cover',!explicit&&state.front==='drawers'&&!state.covers?null:covers.length?'joined':'separate')
        form.querySelector('.pickPositions').hidden=!doors||get('hinge')==='none'||!!many
        stack.hidden=!box||!covers.length||!!many
        const key=JSON.stringify([count,covers])
        if(stack.dataset.key!==key){
          const target=document.activeElement,focus=stack.contains(target)?target:null
          stack.innerHTML=stackControls(count,covers)
          stack.dataset.key=key
          if(focus){
            const attr=focus.getAttributeNames().find(k=>k.startsWith('data-cover-'))
            if(attr)stack.querySelector('['+attr+'="'+focus.getAttribute(attr)+'"]')?.focus({preventScroll:true})
          }
        }
        scope.textContent=many?(doors?(get('hinge')==='keep'?'':'Le stesse cerniere per tutte le ante scelte: sostituiscono quelle dei vani che le hanno già. ')+
              (poseOf('doorPose')?'La posa scelta vale per tutte le ante scelte, anche quelle che ci sono già. ':'')+'La posizione delle cerniere si regola vano per vano, in «Questo vano».':
            box?'Una pila per spazio. '+(get('count')==='keep'?'Le pile che ci sono restano come sono, le nuove prendono il numero di cassetti del vano di partenza. ':'')+(get('guide')==='keep'?'':'Le stesse guide per tutti gli spazi scelti: sostituiscono quelle dei vani che le hanno già. ')+
              (poseOf('drawerPose')?'La posa scelta vale per tutti i cassetti scelti, anche quelli che ci sono già. ':'')+'I frontali alti si regolano vano per vano, in «Questo vano».':
            front==='open'?'Gli spazi scelti restano aperti.':'Scegli un tipo di frontale per gli spazi scelti.'):
          doors?'Cerniere e quote di posa comuni alle ante del vano.':
          box?(areas.length>1&&!clear?'Una pila per spazio. ':'')+(count===1&&get('count')!=='keep'?'Il frontale alto aggiunge un secondo cassetto. ':'')+'Guide comuni ai cassetti del vano.':
          front==='open'?'Gli spazi selezionati restano aperti.':'Seleziona gli spazi e scegli un tipo di frontale.'
      }else scope.textContent=mode==='none'?'Verifica gli appoggi del mobile.':draft.backMode==='groove'?'Controlla lo spazio dietro S1.':'Il sistema richiede una schiena in scanalatura. Questa scelta cambia il montaggio di S1.'
      try{
        const selected={},choices={}
        for(const t of visible){
          const entry=entries[t].find(e=>e.id===get(t))
          selected[t]=entry
          group(t).querySelector('.pickedArticle').innerHTML=describe(entry,t)
          if(!['current','none','keep'].includes(entry.id))choices[t]=entry
        }
        if(many&&(!many.count()||!front)){
          many.preview(null)
          status.textContent=many.hint(!many.count())
          status.dataset.tone='hint'
          submit.textContent=many.label()
          return null
        }
        if(!many&&!wall&&(!areas.length||!front)){
          draw(draft,design(draft))
          if(!areas.length&&staged&&!explicit){
            status.textContent=api.onPreview?'Scelta mantenuta. Seleziona altri spazi o vai avanti.':'Scelta in bozza. Seleziona altri spazi o applica.'
            submit.disabled=false
            return pathDraft(ctx,index,draft)
          }
          status.textContent=areas.length?'Scegli un tipo per gli spazi selezionati.':'Spunta almeno uno spazio o toccalo nel disegno.'
          // Un invito, non un errore: nel percorso unico si legge in grigio.
          status.dataset.tone='hint'
          return null
        }
        const current=choices[visible[0]]
        const positions=doors&&get('hinge')!=='none'?{count:+get('quantity'),low:readNum(get('low')),high:readNum(get('high')),
          centers:get('centers').trim()?get('centers').trim().split(/[\s;]+/).map(readNum):[]}:undefined
        const opts={front,count,layout,covers,
          keepFronts:!explicit,hand:get('hand')==='keep'?undefined:get('hand'),
          pose:box?poseOf('drawerPose'):doors?poseOf('doorPose'):null,positions,replaceShelves:clear,
          article:current?.article,profile:current?.profile,noDrill:doors&&get('hinge')==='none'}
        if(many){
          // Posizione delle cerniere e frontali alti restano del singolo vano.
          const r=many.preview({...opts,covers:undefined,positions:undefined,keepCount:box&&get('count')==='keep',inherit:visible.some(t=>get(t)==='keep')})
          status.textContent=r.text
          if(r.tone)status.dataset.tone=r.tone
          submit.textContent=r.label
          submit.disabled=!r.ready
          return r.ready?{file:r.file,q:r.q,many:r}:null
        }
        const next=wall?placeSuspension(draft,mode,choices):placeHardware(draft,bay,areas,opts)
        api.adjust?.(next)
        const {file,q}=pathDraft(ctx,index,next),m=design(q)
        draw(q,m,clear)
        const warn=m.compatibility.find(c=>visible.includes(c.type)&&(wall||c.bay===bay)&&c.state==='warn')
        const issue=m.hardwareIssues[0]||m.recessIssues?.[0]||m.fitIssues?.[0]||(warn?checkNote(warn):'')
        status.textContent=issue||m.hardwareWarnings[0]||(Object.values(selected).some(o=>o.partial)?'Quote provvisorie. Controlla il profilo nello Shop.':'')
        submit.disabled=!!issue
        if(keep)keep.disabled=!!issue||clear
        return issue?null:{file,q}
      }catch(e){
        status.textContent=e.message
        if(!many)draw(draft,design(draft))
        return null
      }
    }
    function toggle(n){
      if(wall||n<0||n>b.n)return
      touched=true
      selectAreas(areas.includes(n)?areas.filter(i=>i!==n):[...areas,n])
      preview()
    }
    study.onkeydown=e=>{
      if(e.target.matches('[data-space]')&&['Enter',' '].includes(e.key)){
        e.preventDefault()
        const n=e.target.dataset.space
        toggle(+n)
        study.querySelector('[data-space="'+n+'"]')?.focus({preventScroll:true})
      }
    }
    form.onclick=e=>{
      if(e.target.closest('[data-front],[data-add-cover],[data-drop-cover],[data-keep]'))touched=true
      const btn=e.target.closest('[data-front]'),target=e.target.closest('[data-space]')
      if(btn){
        front=btn.dataset.front
        if(!many&&get('count')==='keep')field('count').value=String(b.drawers?.count||1)
        explicit=true;preview()
      }
      if(target&&!wall)toggle(+target.dataset.space)
      if(e.target.closest('[data-keep]')){
        const next=preview()
        if(next){draft=next.q;render([])}
      }
      if(e.target.matches('[data-add-cover],[data-drop-cover]')){
        covers=editStack(+get('count'),covers,e.target)
        explicit=true;preview()
      }
    }
    form.oninput=e=>{
      touched=true
      const el=e.target,{name}=el
      if(name==='opening')return toggle(+el.value)
      if(el.matches('[data-all-spaces]'))selectAreas(el.checked?allSpaces(b):[])
      if(el.matches('[data-cover-start],[data-cover-end]')){
        covers=editStack(+get('count'),covers,el)
        explicit=true
      }
      if(['layout','cover','clear','count','hand'].includes(name))explicit=true
      if(name==='layout')layout=el.value
      if(name==='cover'){
        if(el.value==='joined'&&+get('count')===1)field('count').value='2'
        covers=el.value==='joined'?[[0,+get('count')-1]]:[]
      }
      if(name==='count')covers=resizedCovers({covers},+el.value)
      if(name==='doorPose'||name==='drawerPose')mounted.delete(name==='doorPose'?'hinge':'guide')
      if(!wall&&types.includes(name)){
        const opt=entries[name].find(o=>o.id===get(name)),pose=field(name==='hinge'?'doorPose':'drawerPose')
        try{
          const s=opt.article?shopProfile(opt.article):opt.profile
          if(s?.spec.mount){pose.value=s.spec.mount;mounted.add(name)}
          // Tornando a «Come ora» la posa che l'articolo aveva portato con sé torna «Come ora».
          else if(many&&opt.id==='keep'&&mounted.delete(name))pose.value='keep'
        }catch{}
      }
      preview()
    }
    form.onsubmit=e=>{
      e.preventDefault()
      const result=preview()
      try{if(result&&api.apply(result.file,result)!==false)form.closest('dialog')?.close()}
      catch(error){status.textContent=error.message}
    }
    api.placeStudy?.(study.parentElement,form)
    selectAreas(areas)
    preview()
    // Quando cambia la scelta degli spazi il modulo rifà stato e anteprima, senza ricostruirsi.
    many?.bind(()=>{selectAreas(areas);preview()})
  }
  render(wall?[]:api.openings??firstSelection(draft.bays[bay]))
}
