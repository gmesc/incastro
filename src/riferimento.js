import {viewer} from './anteprima.js'
import {describeJoin,relationName} from './riconoscimento.js'
import {panelRows,jointRows,cutRows,panelList,jointList,cutView,stockPlan,selectedText} from './importazione.js'
import {backName} from './schiena.js'
import {newProject,design,fmt,mats} from './mobile.js'
import {drawing} from './tavola.js'
import {cutBook} from './rapporti.js'
import {jointDetail} from './dettaglio.js'
import {icon} from './icons.js'

export {readReference} from './import/read3d.js'
import {analyze} from './import/analyze.js'

export function measurements([x,y,z],unit,up,swap){
  const mm=n=>Math.round(n*unit*10)/10
  const width=x,height=up==='Z'?z:y,depth=up==='Z'?y:z
  return {w:mm(swap?depth:width),h:mm(height),d:mm(swap?width:depth)}
}

function markup(){
  return '<div class="modalhead ref-head"><div><h2 id="refTitle">Importa modello 3D</h2><small class="ref-name"></small></div>'+
    '<button class="ref-close iconButton" aria-label="Chiudi" title="Chiudi">'+icon('close')+'</button></div>'+
    '<div class="ref-body"><div class="ref-left"><div class="ref-stage">'+
      '<div class="ref-tools float"><button class="ref-iso">3D</button><button class="ref-front">Fronte</button>'+
      '<button class="ref-fit" title="Inquadra tutto" aria-label="Inquadra tutto">'+icon('fit')+'</button></div>'+
      '<div class="ref-focus float" hidden><button class="ref-isolate" aria-pressed="false">Isola</button>'+
      '<button class="ref-separate" title="Separa i due pezzi" aria-label="Separa i due pezzi" aria-pressed="false">'+icon('explode')+'</button>'+
      '<button class="ref-clear" title="Annulla selezione" aria-label="Annulla selezione">'+icon('close')+'</button></div>'+
      '<small class="ref-hint">Seleziona un pezzo · Trascina per ruotare · Scorri per ingrandire</small>'+
      '<div class="ref-selected" aria-live="polite" hidden></div></div>'+
      '<div class="ref-values" aria-live="polite">'+
      [['w','Larghezza'],['h','Altezza'],['d','Profondità']].map(([id,label])=>
        '<div><small>'+label+'</small><b class="ref-'+id+'"></b></div>').join('')+'</div>'+
    '<div class="ref-fields">'+
      '<label>Unità<select class="ref-unit"><option value="1">mm</option><option value="10">cm</option>'+
        '<option value="1000">m</option><option value="25.4">pollici</option></select></label>'+
      '<label>Verticale<select class="ref-up"><option>Y</option><option>Z</option></select></label>'+
      '<label>Mostra giochi fino a<select class="ref-tol"><option value="0">0 mm</option>'+
        '<option value=".2" selected>0,2 mm</option><option value=".5">0,5 mm</option><option value="1">1 mm</option><option value="2">2 mm</option></select></label>'+
      '<div class="ref-checks"><label><input class="ref-swap" type="checkbox">Scambia L e P</label>'+
      '<label><input class="ref-reverse" type="checkbox">Inverti fronte</label>'+
      '<label><input class="ref-align" type="checkbox" checked>Raddrizza</label></div>'+
      '<p class="ref-yaw"></p></div></div>'+
    '<div class="ref-right"><div class="ref-summary"></div>'+
      '<div class="ref-bar segments" role="group" aria-label="Risultati del riconoscimento"><button data-ref="panels">Pannelli <span class="ref-total"></span></button>'+
        '<button data-ref="joints">Giunzioni <span class="ref-joins"></span></button><button data-ref="cuts">Taglio</button></div>'+
      '<div class="ref-list" tabindex="0" aria-label="Risultati del riconoscimento"></div>'+
      '<div class="ref-save"><div class="exportGroup" role="group" aria-label="Esportazione e stampa"><button class="ref-csv outline">'+icon('download')+'<span></span></button><button class="ref-print iconButton primary" title="Stampa piano di taglio" aria-label="Stampa piano di taglio">'+icon('print')+'</button></div><small class="ref-status"></small></div></div></div>'+
    '<div class="ref-bottom"><p role="alert" class="ref-error" hidden></p>'+
      '<div class="ref-actions"><button class="ref-cancel">Annulla</button>'+
      '<button class="ref-apply outline">Applica le tre misure</button>'+
      '<button class="ref-rebuild primary">Ricostruisci mobile</button></div></div>'
}

export async function reference(file,dialog,apply,config={}){
  const source=config.project||newProject()
  if(dialog.open)throw Error('Chiudi la finestra aperta e riprova.')
  const {model,initial}=await analyze({file,source})
  if(config.isCurrent&&!config.isCurrent())return
  if(dialog.open)throw Error('Chiudi la finestra aperta e riprova.')
  dialog.classList.remove('view-tool','view-full')
  dialog.innerHTML=markup()
  const find=name=>dialog.querySelector('.ref-'+name)
  const title=find('head'),stage=find('stage'),unit=find('unit'),up=find('up'),swap=find('swap')
  const error=find('error'),applyButton=find('apply'),list=find('list')
  const save=find('csv'),rebuild=find('rebuild'),focus=find('focus'),isolateButton=find('isolate')
  dialog.setAttribute('aria-labelledby','refTitle')
  find('name').textContent=file.name
  unit.value=String(model.unit);up.value=model.up
  let view,values,result,cut,tab='panels',marked=[],join=-1,isolated=false,orientations=[],sheet=0,kind='all'
  let useDomino=false,separated=false,previous
  function release(){
    if(dialog.open&&title===find('head'))return
    dialog.removeEventListener('close',release)
    view?.release()
    if(title===find('head')){
      config.onSelection?.(null)
      delete dialog.importBook
      dialog.removeAttribute('aria-labelledby')
      dialog.replaceChildren()
    }
  }
  dialog.addEventListener('close',release)
  function fail(message=''){
    error.hidden=!message;error.textContent=message
  }
  function summary(){
    const {unknown,panels,machined,gaps,project,reason,collisions,joints}=result
    const accepted=!!project&&!!config.rebuild
    const detached=orientations.some(n=>n!==(source.grain?'a':'free'))
    rebuild.hidden=!accepted
    rebuild.disabled=detached
    applyButton.className='ref-apply '+(accepted?'outline':'primary')
    let html=''
    if(accepted){
      const {bays,back}=project
      const shelves=bays.reduce((s,b)=>s+b.n,0)
      html='<b>'+icon('check',16)+' Mobile ricostruibile · '+panels.length+' pezzi</b>'+
        '<p>'+bays.length+(bays.length===1?' vano':' vani')+' · '+shelves+(shelves===1?' ripiano · ':' ripiani · ')+
        (back?'schiena '+backName(project):'senza schiena')+' · '+fmt(project.t)+' mm. '+
        'Materiale e vena dal progetto attuale.</p>'+
        '<label class="ref-flag"><input type="checkbox" class="ref-domino" '+(useDomino?'checked':'')+'>Proponi nuovi giunti DOMINO DF 500</label>'+
        (detached?'<p class="above">Per ricostruire tutti i pezzi con la stessa regola di vena, <button class="ref-defaults link">ripristina le scelte</button>.</p>':'')
    }else html='<b>'+panels.length+(panels.length===1?' pannello riconosciuto':' pannelli riconosciuti')+'</b><p>'+reason+'</p>'
    const facts=[]
    if(result.kits?.length)facts.push(result.kits.length+' kit DOMINO · '+result.kits.reduce((n,k)=>n+k.components,0)+' componenti')
    if(result.inserts.length)facts.push(result.inserts.length+(result.inserts.length===1?' tassello oblungo':' tasselli oblunghi'))
    if(unknown)facts.push(unknown.toLocaleString('it-IT')+' triangoli esclusi')
    if(collisions)facts.push(collisions+(collisions===1?' interferenza':' interferenze'))
    if(machined)facts.push(machined+(machined===1?' giunzione con scavo':' giunzioni con scavi'))
    if(gaps)facts.push(gaps+' giochi')
    const contacts=joints.length-machined-gaps-collisions
    if(contacts)facts.push(contacts+(contacts===1?' contatto':' contatti'))
    if(facts.length)html+='<p class="'+(unknown||collisions?'above':'ref-stats')+'">'+facts.join(' · ')+'</p>'
    find('summary').classList.toggle('ref-ok',accepted)
    find('summary').innerHTML=html
    if(accepted){
      find('domino').onchange=e=>{useDomino=e.target.checked;fail()}
      if(detached)find('defaults').onclick=()=>{resetOptions();refresh()}
    }
    find('total').textContent=panels.length
    find('joins').textContent=joints.length
  }
  function highlight(scroll=false){
    if(!marked.length)isolated=false
    const separate=find('separate'),selected=result.joints[join]
    separate.hidden=selected?.axis==null||separate.disabled
    if(separate.hidden||!isolated)separated=false
    separate.setAttribute('aria-pressed',String(separated))
    isolateButton.setAttribute('aria-pressed',String(isolated))
    isolateButton.textContent=isolated?'Mostra tutti':'Isola'
    focus.hidden=!marked.length
    find('hint').hidden=!!marked.length
    const label=find('selected')
    label.hidden=!marked.length
    if(join>=0){
      const j=result.joints[join]
      label.innerHTML='<strong>'+j.a.id+'</strong> → <strong>'+j.b.id+'</strong> · '+relationName[j.type]+'<br>'+describeJoin(j)
    }else label.innerHTML=marked.length?selectedText(result.panels[marked[0]]):''
    let first
    for(const b of list.querySelectorAll('[data-panel],[data-join]')){
      const on=b.hasAttribute('data-panel')?marked.includes(+b.dataset.panel):join===+b.dataset.join
      b.setAttribute('aria-pressed',String(on))
      if(on&&!first)first=b
    }
    const details=list.querySelector('.ref-evidence')
    if(!selected||tab!=='joints'||details?.previousElementSibling!==first?.parentElement){
      details?.remove()
      if(selected&&tab==='joints'&&first){
        first.parentElement.insertAdjacentHTML('afterend',jointDetail(selected))
        if(list.querySelector('.ref-evidence')){
          const a=first.getBoundingClientRect(),b=list.getBoundingClientRect()
          if(first.parentElement.nextElementSibling.getBoundingClientRect().bottom>b.bottom)list.scrollTop+=a.top-b.top
        }
      }
    }
    if(scroll&&first){
      const a=first.getBoundingClientRect(),b=list.getBoundingClientRect()
      if(a.top<b.top||a.bottom>b.bottom)list.scrollTop+=a.top-b.top-list.clientHeight/3
    }
    view.show(result,marked,isolated,separated?selected:null)
  }
  function refresh(keep=false){
    const before=keep?list.scrollTop:0
    const selected=marked.length===1?result.panels[marked[0]]?.id:''
    for(const b of find('bar').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.ref===tab))
    list.innerHTML=tab==='panels'?panelList(result,orientations):
      tab==='joints'?jointList(result,kind):cutView(cut,sheet,selected)
    save.hidden=!config.saveRows
    save.disabled=tab==='panels'?!result.panels.length:tab==='joints'?!result.joints.length:
      !!cut.blocked||!!cut.layout.unplaced.length
    save.querySelector('span').textContent={panels:'CSV pannelli',joints:'CSV giunzioni',cuts:'CSV tagli'}[tab]
    find('print').hidden=tab!=='cuts'||save.disabled
    find('status').textContent=tab==='joints'?'Nessun fissaggio presunto':tab==='panels'?'Origine in basso a sinistra sul retro':
      mats[source.mat][0]+' · '+cut.parts.length+' pezzi inclusi'
    list.scrollTop=before
    config.onSelection?.(find('bar').querySelector('button[aria-pressed=true]'))
    highlight()
  }
  function pick(index){
    if(index< -1){
      join=-index-2
      const j=result.joints[join]
      marked=[j.a,j.b].map(a=>result.panels.indexOf(a))
      tab='joints';kind='all';refresh();highlight(true);return
    }
    const clear=index<0||marked.length===1&&marked[0]===index
    join=-1;marked=clear?[]:[index]
    if(tab==='cuts'){
      const n=cut.layout.sheets.findIndex(s=>s.items.some(a=>a.id===result.panels[index]?.id))
      if(n>=0)sheet=n
      refresh(true)
    }else{
      if(tab!=='panels'&&!clear){tab='panels';refresh()}
      highlight(true)
    }
  }
  function resetOptions(){
    orientations=result.panels.map(()=>source.grain?'a':'free')
    cut=stockPlan(result,source,orientations);sheet=0
    summary()
  }
  async function update(event){
    const opts={unit:Number(unit.value),up:up.value,swap:swap.checked,reverse:find('reverse').checked,align:find('align').checked,tol:Number(find('tol').value)}
    if(event){
      try{
        const data=await analyze({model,opts,source})
        if(!dialog.open||title!==find('head'))return
        result=data.initial
      }catch(e){
        for(const [k,v] of Object.entries(previous)){
          const field=find(k)
          if(field.type==='checkbox')field.checked=v
          else field.value=k==='tol'&&v>0&&v<1?String(v).slice(1):String(v)
        }
        fail(e.message)
        return
      }
    }else result=initial
    previous=opts
    const [w,h,d]=result.frame.size.map(x=>Math.round(x*10)/10)
    values={w,h,d}
    for(const [id,v] of Object.entries(values))find(id).textContent=v.toLocaleString('it-IT',{minimumFractionDigits:1,maximumFractionDigits:1})+' mm'
    applyButton.disabled=Object.values(values).some(v=>v<=0)
    fail(applyButton.disabled?'Una misura è nulla. Verifica l’unità o usa un modello tridimensionale.':'')
    const yaw=result.frame.yaw
    find('yaw').textContent=(yaw?'Rotazione corretta di '+fmt(yaw*180/Math.PI)+'°. ':'')+'Ingombro totale, accessori inclusi. Verifica scala e fronte.'
    marked=[];join=-1;kind='all';isolated=false
    if(event?.target===find('tol')&&orientations.length===result.panels.length){
      cut=stockPlan(result,source,orientations);summary()
    }else resetOptions()
    refresh()
  }
  try{
    view=viewer(stage,model,pick)
    dialog.importBook=()=>cutBook(result,cut)
    find('print').onclick=()=>window.print()
    find('fields').onchange=update
    find('cancel').onclick=find('close').onclick=()=>dialog.close()
    find('clear').onclick=()=>pick(-1)
    isolateButton.onclick=()=>{isolated=!isolated;highlight()}
    find('separate').onclick=()=>{separated=!separated;isolated=true;highlight()}
    find('bar').onclick=e=>{
      const to=e.target.closest('button')?.dataset.ref
      if(!to)return
      tab=to
      if(tab==='joints'&&marked.length===1){marked=[];join=-1}
      refresh()
    }
    list.onclick=e=>{
      e.stopPropagation()
      const el=e.target.closest('button,[data-piece]')
      if(!el)return
      const d=el.dataset
      if(d.panel!==undefined)pick(+d.panel)
      else if(d.join!==undefined){
        const o=result.joints[+d.join]
        join=join===+d.join?-1:+d.join
        marked=join<0?[]:[result.panels.indexOf(o.a),result.panels.indexOf(o.b)]
        highlight()
      }else if(d.piece)pick(result.panels.findIndex(o=>o.id===d.piece))
      else if(el.matches('.ref-svg')&&config.saveFile)
        config.saveFile(' - foglio importato '+(sheet+1)+'.svg',drawing(cut.layout.sheets[sheet]),'image/svg+xml;charset=utf-8')
    }
    list.onchange=e=>{
      const el=e.target
      if(el.dataset.grain!==undefined){
        orientations[+el.dataset.grain]=el.value
        cut=stockPlan(result,source,orientations);sheet=0;summary()
      }else if(el.matches('.ref-kind')){kind=el.value;join=-1;marked=[];refresh()}
      else if(el.matches('.ref-sheet')){sheet=+el.value;join=-1;marked=[];refresh()}
    }
    save.onclick=()=>{
      if(tab==='panels')config.saveRows('pannelli importati',panelRows(result,orientations,cut))
      if(tab==='joints')config.saveRows('giunzioni importate',jointRows(result))
      if(tab==='cuts')config.saveRows('tagli importati',cutRows(cut))
    }
    applyButton.onclick=()=>{
      try{
        if(apply({...values})){dialog.close();return}
        fail('Misure incompatibili con il mobile attuale. Verifica dimensioni, vani e ripiani.')
      }catch(e){fail(e.message||'Impossibile applicare le misure al mobile attuale.')}
    }
    rebuild.onclick=()=>{
      if(!result.project||!config.rebuild)return
      try{
        const next={...result.project,method:useDomino?'domino':'none'}
        const m=design(next)
        if(m.issues.length)return fail(m.issues[0]+' Puoi escludere la proposta DOMINO.')
        if(config.rebuild(next))dialog.close()
      }catch(e){fail(e.message)}
    }
    dialog.showModal();await update()
  }catch(e){
    if(dialog.open)dialog.close()
    release()
    throw Error('Impossibile analizzare il file 3D. Controlla la geometria esportata.')
  }
}
