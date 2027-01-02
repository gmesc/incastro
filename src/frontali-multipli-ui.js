// Frontali su più spazi nel percorso unico: il blocco «Dove» con le scelte
// rapide, il prospetto a caselle con le spunte e il riquadro d'esito.
// La scelta è stato dell'interfaccia: tocchi, scelte rapide e clic sul modello
// non scrivono nel progetto. Solo «Applica» lo fa, con un solo passaggio di cronologia.
import {esc} from './shop-dati.js'
import {fmt} from './misure.js'
import {icon} from './icons.js'
import {cmd,note,formatCount} from './scelte-ui.js'
import {projectUnit} from './decisioni.js'
import {moduleCode} from './cucina.js'
import {bayTitle,bayFrame} from './struttura.js'
import {zoneAt,zoneName,doorHand} from './spazi.js'
import {spaceMap,mapCell,mapBox,mapLevels} from './mappa-spazi.js'
import {spaceTargets,unitBoxes,scopeTargets,sameAs,spotName,spotKey,manyState,donorOf,applyFronts,frontWords,lockReason} from './frontali-multipli.js'

const spazi=n=>formatCount(n,'spazio','spazi')
const commands=['scope','spot','spotRow','spotBay','spotUnit','spotAll','spotNone','spotOpen','undoMany']
// Ciò che chiude lo spazio, in piccolo dentro la casella: le linee fra i cassetti
// con le loro prese, la battuta dell'anta doppia, la presa dal lato opposto alle cerniere.
// Un'anta unica su più spazi ha una presa sola, nello spazio di mezzo.
function glyph(z,hand,space){
  if(!z)return ''
  const grip=z.count||space===Math.floor((z.first+z.last)/2)
  let d=''
  if(z.count)for(let i=0;i<z.count;i++)d+=(i?'M3 '+fmt(100*i/z.count).replace(',','.')+'H97':'')+'M40 '+fmt(100*(i+.5)/z.count).replace(',','.')+'H60'
  else d=z.doors===2?'M50 0V100'+(grip?'M43 40V60M57 40V60':''):grip?hand==='dx'?'M15 40V60':'M85 40V60':''
  if(!d)return ''
  return '<svg class="spotFront" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path vector-effect="non-scaling-stroke" d="'+d+'"/></svg>'
}
const lower=s=>s[0].toLowerCase()+s.slice(1)
const listed=(names,max=3)=>names.slice(0,max).join(', ')+(names.length>max?' e altri '+(names.length-max):'')
// Gli spazi di un elenco, per nome. Più di tre nello stesso vano diventano una voce sola,
// «Vano 2 · 9 spazi», che porta al vano intero.
function compact(file,rows){
  const bays=new Map()
  for(const o of rows)(bays.get(o.unit+'.'+o.bay)||bays.set(o.unit+'.'+o.bay,[]).get(o.unit+'.'+o.bay)).push(o)
  return [...bays.values()].flatMap(list=>list.length>3?
    [{key:list[0].unit+'.'+list[0].bay+'.-1',name:(file.modules?moduleCode(list[0].unit)+' · ':'')+bayTitle(projectUnit(file,list[0].unit),list[0].bay)+' · '+list.length+' spazi'}]:
    list.map(o=>({key:spotKey(o),name:spotName(file,o)})))
}
const byReason=rows=>{
  const groups=new Map()
  for(const o of rows)(groups.get(o.why)||groups.set(o.why,[]).get(o.why)).push(o)
  return [...groups]
}
const doneText=(front,n)=>front==='open'?formatCount(n,'spazio aperto','spazi aperti')+'.':frontWords[front]+' in '+spazi(n)+'.'
const chosenText=(n,all)=>n?(n===1?'Scelto 1 spazio':'Scelti '+n+' spazi')+' su '+all:'Nessuno spazio scelto'
// La posa del frontale che chiude lo spazio: quella scritta nel vano per ante o cassetti, sovrapposta se manca.
const poseOf=(b,z)=>z?.count||z?.doors?b.fronts?.[z.count?'drawer':'door']||'overlay':''
// L'impronta della struttura: per ogni modulo chi è, come è diviso e quanti ripiani ha ogni vano.
// Gli spazi spuntati sono indici (modulo, vano, spazio): valgono solo finché l'impronta resta la stessa.
const shape=s=>JSON.stringify(s.ctx.units.map(u=>{
  const a=s.file.modules?.[u.index],q=u.q
  return [a?[a.joinId??'',a.type,a.side||'',q.w,q.h]:'',lockReason(q),q.rows?q.rows.bands.map(b=>b.count):'',q.bays.map(b=>b.n)]
}))

// Il prospetto: la cassa di ogni modulo sullo sfondo, una casella per spazio.
// Le caselle scelte mostrano già il frontale che riceveranno; quelle che non
// possono riceverlo restano tratteggiate, con il motivo.
function spotMap(v,result){
  const {file,all,free,chosen,ref,combined,ctx}=v
  const on=new Set(chosen.map(t=>t.key)),out=new Map((result?.out||[]).map(o=>[spotKey(o),o]))
  const boxes=unitBoxes(ctx).filter(b=>!b.rear),cells=free.filter(t=>!t.rear),rear=free.filter(t=>t.rear)
  // Senza moduli nella fila anteriore resta solo l'elenco della fila posteriore.
  const edge=(pick,side)=>boxes.length?Math[pick](...boxes.map(side)):pick==='max'?1:0
  const x0=edge('min',b=>b.x),y0=edge('min',b=>b.y),w=edge('max',b=>b.x+b.w)-x0,h=edge('max',b=>b.y+b.h)-y0
  const place=t=>[(t.x-x0)/w,(t.y-y0)/h,t.w/w,t.h/h]
  // Quante volte la casella più stretta, e la più bassa, stanno nel prospetto: dà la misura sotto cui non scendere perché ognuna resti toccabile.
  const fit=(span,size)=>cells.length?Math.ceil(10*span/Math.min(...cells.map(c=>c[size])))/10:1
  const columns=fit(w,'w'),rows=fit(h,'h')
  const words=t=>{
    const o=out.get(t.key),q=projectUnit(file,t.unit),b=q.bays[t.bay],now=zoneAt(b,t.space)
    const next=o?.state==='ok'?projectUnit(result.file,t.unit).bays[t.bay]:b,z=zoneAt(next,t.space)
    // La posa si dice solo quando cambia: un frontale nuovo in un'altra posa, o lo stesso frontale che passa a filo o sovrapposto.
    const pose=poseOf(next,z),posed=pose&&pose!==(b.fronts?.[z.count?'drawer':'door']||'overlay')?pose==='inset'?'a filo':'sovrapposta':''
    const change=zoneName(z)!==zoneName(now)?', diventa '+lower(zoneName(z))+(posed?', posa '+posed:''):posed?', la posa diventa '+posed:''
    return {skip:o?.state==='skip',z,hand:doorHand(next,z),label:spotName(file,t)+': '+lower(zoneName(now))+change+(o?.state==='skip'?'. Resta com’è: '+o.why:'')}
  }
  const mark=(t,o)=>(o.skip?' data-state="skip"':'')+(t.key===spotKey(ref)?' data-ref':'')
  const cases=boxes.map(b=>'<i class="spotCase" style="'+mapBox(place(b))+'"'+(combined&&b.unit===v.index?' data-on':'')+
    (b.lock?' data-lock role="img" aria-label="'+esc(b.id+' '+b.lock+': qui i frontali non si scelgono per spazio')+'" title="'+esc(b.id+' '+b.lock)+'"':' aria-hidden="true"')+'>'+
    (combined&&boxes.length>1?'<b>'+b.id+'</b>':'')+'</i>').join('')
  const grid=cells.map(t=>{
    const o=words(t)
    return mapCell({command:'spot',key:t.key,checked:on.has(t.key),label:o.label,title:o.label+' · '+fmt(t.w)+' × '+fmt(t.h)+' mm',box:place(t),
      attr:mark(t,o),body:glyph(o.z,o.hand,t.space)+(on.has(t.key)?icon(o.skip?'close':'check',13):'')})
  }).join('')
  const whole=keys=>keys.length>0&&keys.every(k=>on.has(k))
  // Scorciatoie: un modulo intero nella composizione; nel mobile una fila di ripiani passanti, oppure un vano intero.
  const units=[...new Set(free.map(t=>t.unit))],q=projectUnit(file,v.index),part=q.rows?t=>bayFrame(q,t.bay).row:t=>t.bay
  const parts=combined?[]:[...new Set(free.map(part))].sort((a,b)=>a-b)
  const shortcuts=combined?units.length>1?mapLevels('Intero modulo',units.map(i=>cmd('spotUnit',moduleCode(i),'data-value="'+i+'" aria-pressed="'+whole(free.filter(t=>t.unit===i).map(t=>t.key))+'"')).join('')):'':
    parts.length>1?mapLevels(q.rows?'Intera fila':'Intero vano',parts.map(i=>cmd(q.rows?'spotRow':'spotBay',String(i+1),'data-value="'+i+'" aria-pressed="'+whole(free.filter(t=>part(t)===i).map(t=>t.key))+
      '" title="'+(q.rows?'Fila '+(i+1)+' dal basso':'Vano '+(i+1)+' da sinistra')+'"')).join('')):''
  const behind=rear.length?'<div class="spotRear" role="group" aria-label="Fila posteriore"><span>Fila posteriore</span>'+rear.map(t=>{
    const o=words(t)
    return '<button type="button" class="decisionCmd" data-do="spot" data-value="'+t.key+'" role="checkbox" aria-checked="'+on.has(t.key)+'" title="'+esc(o.label)+'"'+mark(t,o)+'>'+esc(spotName(file,t))+'</button>'
  }).join('')+'</div>':''
  const skipped=result?.skipped||[]
  const reasons=skipped.length?'<ul class="spotSkips" aria-label="Spazi che restano come sono">'+byReason(skipped).map(([why,list])=>
    '<li><b>'+esc(listed(compact(file,list).map(o=>o.name)))+'</b><span>'+esc(why)+'</span></li>').join('')+'</ul>':''
  return spaceMap({kind:'spotMap',title:chosenText(chosen.length,free.length),tools:cmd('spotAll','Tutti')+cmd('spotNone','Svuota'),
    frame:' role="group" aria-label="Prospetto degli spazi, visto dal fronte"',
    ratio:w/h,rows,columns,cells:cases+grid,levels:shortcuts+behind,
    foot:reasons+note('Vista dal fronte. Tocca uno spazio per aggiungerlo o toglierlo, qui o sul modello. Lo spazio è la luce fra due ripiani.')})
}
// Dopo la conferma: quanti spazi hanno ricevuto il frontale, quali sono rimasti
// com'erano e perché. Ogni spazio saltato si apre da solo per riprovare.
function outcomeBox(done){
  const skips=done.rows.length?'<p>'+(done.rows.length===1?'Uno spazio è rimasto com’era':done.rows.length+' spazi sono rimasti com’erano')+'. Toccane uno per aprirlo da solo e riprovare.</p>'+
    '<ul class="spotSkips">'+byReason(done.rows).map(([why,list])=>'<li><span>'+esc(why)+'</span><span class="puActions">'+
      compact(done.before,list).map(o=>cmd('spotOpen',o.name,'data-value="'+o.key+'"','next')).join('')+'</span></li>').join('')+'</ul>':''
  return '<p class="puOutcomeHead">'+icon('check')+'<b>'+esc(doneText(done.front,done.count))+'</b></p>'+skips+
    '<div class="puActions">'+cmd('undoMany','Annulla l’applicazione','title="Un solo passaggio: torna tutto com’era prima"','back')+'</div>'
}
// Cambia il contenuto solo quando è diverso, senza perdere il fuoco di chi usa la tastiera.
const drawn=new WeakMap()
function swap(el,html){
  if(drawn.get(el)===html)return
  const active=el.contains(document.activeElement)?document.activeElement:null,key=active&&[active.dataset.do,active.dataset.value]
  drawn.set(el,html)
  el.innerHTML=html
  if(key)[...el.querySelectorAll('[data-do]')].find(b=>b.dataset.do===key[0]&&b.dataset.value===key[1]&&!b.disabled)?.focus({preventScroll:true})
}

// `host` collega il percorso: stato del progetto, conferma, annulla, vano in uso, contorni sul modello.
export function frontiMultipli(host){
  let scope='bay',picked=new Set(),last=null,done=null,refresh=null,seenFile=null,seenKeys='',where=null,home=null,mark=null,stale=false
  function view(s=host.state()){
    // La struttura è cambiata sotto gli spazi spuntati (un ripiano, un vano, l'ordine dei moduli, anche con Annulla o Ripeti):
    // gli stessi indici indicherebbero altri spazi. La scelta si svuota, si torna a «Questo vano» e lo si dice.
    const sign=shape(s)
    if(scope==='pick'&&mark!==null&&mark!==sign){scope='bay';picked=new Set();last=null;stale=true;host.refit()}
    mark=sign
    const q=projectUnit(s.file,s.index),bay=Math.max(0,Math.min(s.bay,q.bays.length-1))
    const ref={unit:s.index,bay,space:Math.max(0,Math.min(s.space,q.bays[bay]?.n||0))}
    const all=spaceTargets(s.ctx),free=all.filter(t=>!t.lock),valid=new Set(free.map(t=>t.key))
    for(const key of [...picked])if(!valid.has(key))picked.delete(key)
    const chosen=scopeTargets(all,scope,ref,picked)
    return {...s,all,free,ref,chosen,keys:chosen.map(t=>t.key).join(' ')}
  }
  const current=v=>last&&last.file===v.file&&last.keys===v.keys?last.result:null
  function draw(v){
    if(!where?.isConnected)return
    const multi=scope!=='bay',result=multi?current(v):null
    swap(where.querySelector('.puSpots'),multi?spotMap(v,result):stale?'<p class="decisionNote" role="status">La struttura è cambiata: scegli di nuovo gli spazi.</p>':'')
    const skip=new Set((result?.skipped||[]).map(spotKey))
    host.spots(multi?v.chosen.filter(t=>!t.rear).map(({key,x,y,z,w,h})=>({x,y,z,w,h,...(skip.has(key)?{tone:'skip'}:{})})):[])
  }
  function paint(fields,s){
    home=fields
    where=fields.querySelector(':scope>.puWhere')
    if(!where)return host.spots([])
    const v=view(s),multi=scope!=='bay',same=sameAs(v.free,v.ref).length
    const choices=[['bay','Questo vano'],['same','Spazi uguali a questo · '+same,same<2],
      ['unit',(v.combined?'Tutto il modulo '+moduleCode(v.index):'Tutto il mobile')+' · '+spazi(v.free.filter(t=>t.unit===v.index).length)],
      ...(v.combined&&v.file.modules.length>1?[['all','Tutta la composizione · '+spazi(v.free.length)]]:[]),
      ['pick','Scelgo sul disegno'+(scope==='pick'?' · '+v.chosen.length:'')]]
    swap(where.querySelector('.puScope'),choices.map(([key,label,off])=>cmd('scope',label,'data-value="'+key+'" aria-pressed="'+(scope===key)+'"'+
      (off?' disabled title="Nessun altro spazio ha le stesse misure"':''))).join(''))
    const bays=where.querySelector(':scope>label')
    if(bays)bays.hidden=multi
    draw(v)
    if(done&&done.file!==v.file)done=null
    swap(fields.querySelector(':scope>.puOutcome'),done?outcomeBox(done):'')
    // La scelta è cambiata: il modulo rifà l'anteprima senza perdere tipo e ferramenta già indicati.
    if(multi&&(seenFile!==v.file||seenKeys!==v.keys)){seenFile=v.file;seenKeys=v.keys;refresh?.()}
  }
  // Il fuoco di chi usa la tastiera: sulla scelta di «Dove» in uso; se «Dove» non c'è, sul titolo della sezione.
  function focusScope(){
    const at=where?.isConnected?where.querySelector('.puScope [aria-pressed=true]'):home?.closest?.('[data-step-id]')?.querySelector('[data-fold]')
    at?.focus({preventScroll:true})
  }
  // Dopo una ricostruzione il comando premuto può non esserci più: il fuoco non deve finire fuori dal pannello.
  function refocus(){
    const a=document.activeElement
    if(!a?.isConnected||a===document.body)focusScope()
  }
  function choose(keys){
    const fresh=scope==='bay'
    picked=new Set(keys);scope='pick'
    if(fresh)host.refit()
    host.render()
  }
  // Un gruppo già tutto scelto si toglie, altrimenti si aggiunge.
  function toggle(keys){
    const now=new Set(view().chosen.map(t=>t.key)),off=keys.every(k=>now.has(k))
    for(const k of keys)off?now.delete(k):now.add(k)
    choose([...now])
  }
  function preview(opts){
    const v=view()
    seenFile=v.file;seenKeys=v.keys
    if(!opts||!v.chosen.length){last=null;draw(v);return null}
    const r=applyFronts(v.file,v.chosen,{...opts,ref:v.ref},{ctx:v.ctx,...(v.combined?{mode:host.mode}:{})})
    last={file:v.file,keys:v.keys,result:r}
    draw(v)
    const n=r.done.length,k=r.skipped.length,reasons=byReason(r.skipped),same=n>0&&JSON.stringify(r.file)===JSON.stringify(v.file)
    const why=reasons.length===1?reasons[0][0]:'i motivi sono sotto il disegno.'
    return {file:r.file,q:projectUnit(r.file,v.index),front:opts.front,done:r.done,skipped:r.skipped,ready:n>0&&!same,label:'Applica a '+spazi(n||v.chosen.length),
      tone:same||n&&!k?'hint':'',text:same?'Gli spazi scelti sono già così: niente da applicare.':
        n?doneText(opts.front,n)+(k?' '+formatCount(k,'saltato','saltati')+': '+why:'')+(r.depthNote?' '+r.depthNote:''):'Nessuno spazio adatto: '+why}
  }
  return {
    owns:key=>commands.includes(key),
    multi:()=>scope!=='bay',
    // Chiave del modulo: cambia solo passando da un vano a più spazi, non a ogni spunta.
    // Prima si guarda se la struttura è ancora quella della scelta: così il modulo nasce già per un solo vano, una volta sola.
    key:()=>{view();return scope==='bay'?'':'many'},
    reset(){scope='bay';picked=new Set();last=done=refresh=seenFile=where=home=mark=null;seenKeys='';stale=false;host.spots([])},
    idle(on){if(!on)host.spots([])},
    // Monta «Dove» in testa alla sezione, con il menu del vano dentro, e «Che cosa» sopra il modulo.
    mount(fields,block,s){
      if(view(s).free.length<2){scope='bay';return}
      fields.insertAdjacentHTML('afterbegin','<div class="puOutcome" role="status" tabindex="-1"></div>'+
        '<div class="puWhere"><h4 class="puPart">Dove</h4><div class="puScope" role="group" aria-label="Dove mettere il frontale"></div><div class="puSpots"></div></div>')
      block.insertAdjacentHTML('beforebegin','<h4 class="puPart">Che cosa</h4>')
      const bays=fields.querySelector(':scope>label.decisionField')
      if(bays)fields.querySelector('.puScope').after(bays)
      paint(fields,s)
    },
    paint,
    // Ciò che serve al modulo di scelta quando gli spazi sono più d'uno.
    form(){
      if(scope==='bay')return undefined
      return {
        count:()=>view().chosen.length,
        state:()=>{const v=view();return manyState(v.file,v.chosen)},
        bind:fn=>{refresh=fn},
        label:()=>{const n=view().chosen.length;return n?'Applica a '+spazi(n):'Applica'},
        hint:none=>none?'Scegli almeno uno spazio: sul disegno qui sopra o sul modello.':'Scegli il tipo di frontale per '+(n=>n===1?'lo spazio scelto':'i '+n+' spazi scelti')(view().chosen.length)+'.',
        // «Come ora» per guide e cerniere: chi le ha le tiene, i vani nuovi le prendono dal vano di partenza.
        keep(type){
          const v=view(),d=donorOf(v.file,v.ref,type),from=d&&(v.combined?moduleCode(d.unit)+' · ':'')+bayTitle(projectUnit(v.file,d.unit),d.bay)
          return type==='guide'?{name:'Come ora · ogni vano tiene le sue guide',text:d?'I vani che hanno già i cassetti tengono guide e cassa. Quelli nuovi le prendono da '+from+'.':
              'Nessun vano ha ancora i cassetti: i nuovi partono dalla guida laterale di serie. Scegli un articolo per dare a tutti la stessa guida.'}:
            {name:'Come ora · ogni vano tiene le sue cerniere',text:d?'I vani che hanno già le ante tengono le loro cerniere. Quelli nuovi le prendono da '+from+'.':
              'Nessun vano ha cerniere: le ante nuove restano senza fori. Scegli un articolo per forarle tutte allo stesso modo.'}
        },
        preview
      }
    },
    // Una sola scrittura per tutta l'applicazione: un Annulla riporta a prima.
    apply(result,index){
      const before=host.state().file,r=result.many
      if(host.update(result.file,index)===false)return false
      done={file:host.state().file,before,front:r.front,count:r.done.length,rows:r.skipped}
      host.render()
      const box=where?.isConnected&&where.parentElement.querySelector(':scope>.puOutcome')
      if(box){box.scrollIntoView({block:'nearest'});box.focus({preventScroll:true})}
      return true
    },
    command(key,value){
      const told=stale,v=view()
      if(told)stale=false
      switch(key){
        case 'scope':{
          // La riga che avvisa della struttura cambiata esce al primo comando, anche se la scelta resta «Questo vano».
          if(value===scope)return told?host.render():undefined
          // «Scelgo sul disegno» parte da ciò che è scelto in quel momento.
          if(value==='pick')picked=new Set(v.chosen.map(t=>t.key))
          const turn=(scope==='bay')!==(value==='bay')
          scope=value
          if(turn)host.refit()
          host.render()
          // Fra un vano e più spazi la sezione si ricostruisce: il fuoco torna sulla scelta appena fatta.
          if(turn)focusScope()
          return
        }
        case 'spot':return toggle([value])
        case 'spotRow':{
          const q=projectUnit(v.file,v.index)
          return toggle(v.free.filter(t=>t.unit===v.index&&bayFrame(q,t.bay).row===+value).map(t=>t.key))
        }
        case 'spotBay':return toggle(v.free.filter(t=>t.unit===v.index&&t.bay===+value).map(t=>t.key))
        case 'spotUnit':return toggle(v.free.filter(t=>t.unit===+value).map(t=>t.key))
        case 'spotAll':return choose(v.free.map(t=>t.key))
        case 'spotNone':return choose([])
        // Uno spazio saltato si riprova da solo: diventa il vano in uso, con quello spazio spuntato (o il vano intero).
        case 'spotOpen':{
          const [unit,bay,space]=value.split('.').map(Number)
          scope='bay'
          host.refit()
          host.pickSpot(unit,bay,space)
          host.render()
          return refocus()
        }
        case 'undoMany':done=null;host.undo();host.render();return refocus()
      }
    },
    // Clic su un vano nel modello: con più spazi in scelta lo aggiunge o lo toglie. Dice se l'ha preso.
    pick(unit,bay,space){
      if(scope==='bay')return false
      const keys=view().free.filter(t=>t.unit===unit&&t.bay===bay&&(space<0||t.space===space)).map(t=>t.key)
      if(keys.length)toggle(keys)
      return true
    }
  }
}
