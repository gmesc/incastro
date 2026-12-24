import {patternLibrary} from './catalogo-schemi-ui.js'
import {positionEditor} from './posizioni-giunti.js'
import {scene3D} from './scena.js'
import {whenClosed} from './runtime/dialog.js'
import {esc} from './shop-dati.js'
import {button,join,notice,pick,row,toolDialog} from './strumenti-ui.js'
import {fasteningModes,fasteningText,setFastening,dominoBase} from './serraggio.js'
import {jointChoices,chooseFastener,localTypes} from './giunti-locali.js'

const fittings={
  m6:['M','Vite a barilotto M6','Vite M6 × 50 e barilotto Ø10'],
  cam34:['E','Tirante a eccentrico','Eccentrico Ø15 a 34 mm dalla costa'],
  kv:['K','KV D8','DOMINO DF 500 · un solo lato'],
  msv:['S','MSV D8','DOMINO DF 500 · due lati passanti'],
  domino:['D','Solo DOMINO','Nessuna ferramenta aggiuntiva']
}
const code=q=>q.edge+' ↔ '+q.face
const fitting=q=>fittings[q.dominoOnly?'domino':q.kit?.key||q.custom]
const name=q=>q.problem?'Da verificare':q.kits.length>1?q.kits.length+' fissaggi':fitting(q)?.[1]||q.kit?.key.toUpperCase()||(q.back&&q.domino?'Schiena · solo DOMINO':'Senza connettore')
const symbol=q=>q.problem||q.skipped?'!':fitting(q)?.[0]||(q.kit?'•':'+')
const caption=q=>code(q)+' · '+name(q)+(q.custom?' · personalizzato':'')

// La punta della linea resta sulla lavorazione. Sposta solo il pulsante
// se due facce si sovrappongono in proiezione, anche dopo una rotazione.
function projectPins(layer,items,project,width,height){
  const gap=width<500?21:26,pad=gap/2+2,placed=[]
  let lines='',selected=''
  const inside=(x,y)=>x>=pad&&y>=pad&&x<=width-pad&&y<=height-pad
  for(const [i,q] of items.entries()){
    const btn=layer.children[i+1]
    const [u,v]=project(q.point)
    btn.hidden=u<0||v<0||u>width||v>height
    if(btn.hidden)continue
    const [a,b]=project(q.pin)
    const f=Math.min(1,18/(Math.hypot(a-u,b-v)||1))
    let x=Math.max(pad,Math.min(width-pad,u+(a-u)*f)),y=Math.max(pad,Math.min(height-pad,v+(b-v)*f))
    const free=(x,y)=>inside(x,y)&&placed.every(([a,b])=>(x-a)**2+(y-b)**2>=gap**2)
    if(!free(x,y)){
      search: for(let n=1;n<=4;n++)for(let j=0;j<8*n;j++){
        const angle=Math.atan2(b-v,a-u)+j*Math.PI/(4*n)
        const X=x+Math.cos(angle)*n*(gap+1),Y=y+Math.sin(angle)*n*(gap+1)
        if(free(X,Y)){x=X;y=Y;break search}
      }
    }
    placed.push([x,y])
    btn.style.left=x+'px'
    btn.style.top=y+'px'
    const line='M'+u+' '+v+'L'+x+' '+y
    if(btn.getAttribute('aria-pressed')==='true'||btn.classList.contains('paired'))selected+=line
    else lines+=line
  }
  const svg=layer.firstElementChild
  svg.children[0].setAttribute('d',lines)
  svg.children[1].setAttribute('d',selected)
}

export function jointDialog(api,initial,{kit,part,edge,face,id}={}){
  if(kit&&!jointChoices(initial.file,initial.model,kit).some(q=>q.kits.some(k=>k.id===kit)))
    return api.inspectKit(kit,id)
  let ctx=initial,items=[],active,view,changes=0,orphans=[],trials,editor
  const html='<div class="ix-view"><div><div class="ix-stage"><div data-model><svg data-dims aria-hidden="true"></svg><svg data-axes viewBox="0 0 72 72" aria-hidden="true"></svg></div>'+
    '<div class="joint-pins" role="group" aria-label="Punti di giunzione"></div></div>'+
    row(button('iso','3D')+button('front','Fronte')+button('rear','Retro')+
      button('less','−','outline','aria-label="Riduci"')+button('more','+','outline','aria-label="Ingrandisci"')+
      '<p>Tocca un punto per scegliere il giunto. Trascina per ruotare.</p>')+
    '<p data-totals></p></div><div class="ix-view-side">'+
    '<div data-spacing hidden></div>'+pick('fastening','Serraggio generale',initial.file.fastening||'manual',fasteningModes)+
    '<div data-patterns></div><div data-locations></div><div data-options></div><div data-stale hidden></div>'+
    '<p data-summary role="status"></p>'+row(button('undo','Annulla modifica')+button('done','Fine','primary'))+'</div></div>'
  const form=toolDialog(api,'Giunti 3D','ixFasteners',html,(cmd,el)=>{
    if(editor&&!['more','less','iso','front','rear'].includes(cmd))return editor.handle(cmd,el)
    if(!editor&&library.handle(cmd,el))return
    if(cmd==='positions'){
      const mate=active.opposite?.custom||active.opposite?.inherited
      if(mate?.[0]?.layout&&mate.some(o=>o.key==='msv'))select(active.opposite)
      editor=positionEditor(form,api,ctx,active,view,fittings,file=>{
        editor=null
        if(file)commit(file)
        else refresh(active.ref)
        view?.fit('iso')
      })
      return
    }
    if(cmd==='done'||cmd==='save')return api.close()
    if(['iso','front','rear'].includes(cmd))return view?.fit(cmd)
    if(cmd==='inspect')return api.inspectKit(active.kit.id)
    if(cmd==='more'||cmd==='less')return view?.zoom(cmd==='more'?1.25:.8)
    if(cmd==='pin')return select(items[+el.dataset.pin])
    if(cmd==='change'&&el.name==='position')return select(items[+el.value])
    if(cmd==='change'&&el.name==='fastening'){
      try{commit(setFastening(structuredClone(ctx.file),el.value))}
      finally{el.value=ctx.file.fastening||'manual'}
      return
    }
    if(cmd==='undo'&&changes){api.undo();changes--;return reload()}
    if(cmd==='discard'){
      const file=structuredClone(ctx.file)
      for(const q of orphans)delete file.fastenerOverrides[q.ref]
      if(!Object.keys(file.fastenerOverrides).length)delete file.fastenerOverrides
      return commit(file)
    }
    if(cmd==='choose'){
      const {file,error}=trials.get(el.dataset.kind)
      if(error)throw Error(error)
      commit(file)
      find('[data-kind="'+el.dataset.kind+'"]')?.focus({preventScroll:true})
    }
  },{cls:'ix-wide'})
  const find=s=>form.querySelector(s),layer=find('.joint-pins')
  const library=patternLibrary(find('[data-patterns]'),()=>ctx,commit)
  const locate=(kit,part)=>items.find(q=>q.kits.some(k=>k.id===kit)&&q.edge===part)||items.find(q=>q.kits.some(k=>k.id===kit))
  try{
    view=scene3D(find('[data-model]'),hit=>{
      if(editor)return
      if(hit?.kit)select(locate(hit.kit,hit.part))
      else if(hit?.joint!=null)select(items.find(q=>q.domino?.joint===hit.joint))
    },()=>{})
    whenClosed(form,()=>view.dispose())
  }catch{
    find('.ix-stage').textContent='Vista 3D non disponibile. Scegli il giunto dall’elenco.'
  }
  function commit(file){
    api.commit(file)
    changes=Math.min(60,changes+1)
    reload()
  }
  function reload(){
    ctx=api.context()
    refresh(active?.ref)
  }
  function refresh(ref){
    // I vecchi progetti privi di ferramenta non hanno ancora le interfacce.
    // La sola apertura del selettore non cambia il file.
    if(!ctx.model.connectors?.opposites)ctx={...ctx,model:api.preview({...ctx.file,fastening:ctx.file.fastening||'manual'}).model}
    const {model,file}=ctx,plan=model.connectors
    items=jointChoices(file,model,ref?undefined:kit)
    orphans=plan?.missing.filter(o=>o.orphan)||[]
    const stale=find('[data-stale]')
    stale.hidden=!orphans.length
    stale.innerHTML=orphans.length?notice('Scelte senza giunto dopo una modifica dei pannelli · '+orphans.length,true)+button('discard','Rimuovi scelte senza giunto'):''
    find('[data-ix="undo"]').disabled=!changes
    find('[data-totals]').textContent=fasteningText(plan)||'Nessun connettore montato'
    const total=items.filter(o=>o.custom).length
    library.refresh()
    form.elements.fastening.value=file.fastening||'manual'
    find('[data-summary]').textContent=total+' su '+items.length+' punti personalizzati. '+
      (dominoBase(file)?'Ferramenta solo nei punti scelti in 3D. ':'')+'Le modifiche si applicano subito.'
    find('[data-locations]').innerHTML=items.length?pick('position','Giunto selezionato',0,items.map((q,i)=>[i,(i+1)+' · '+caption(q)])):notice('Non ci sono contatti strutturali modificabili.')
    layer.innerHTML='<svg aria-hidden="true"><path/><path/></svg>'+join(items,(q,i)=>
      '<button type="button" class="joint-pin" data-custom="'+!!q.custom+'" data-ix="pin" data-pin="'+i+'" data-type="'+symbol(q)+'" title="'+esc(caption(q))+'" aria-label="'+esc(caption(q))+'" tabindex="-1">'+symbol(q)+'</button>')
    view?.update(ctx.view,model,{preview:true,open:true,dominoOnly:new Set(plan?.dominoOnly),drawPins:(...args)=>projectPins(layer,items,...args)},ctx.articles)
    const current=ref?items.find(q=>q.ref===ref):edge?items.find(q=>q.edge===edge&&q.face===face):kit&&locate(kit,part)
    select(current||items[0])
  }
  function trial(kind){
    if(kind==='domino'&&active.dominoOnly&&!active.problem||kind===active.custom&&!active.problem||kind==='auto'&&!active.custom)return {}
    try{
      const file=chooseFastener(ctx.file,active,kind)
      const next=api.preview(file).model.connectors
      const previous=ctx.model.connectors.missing
      const failed=next?.missing.find(q=>q.ref===active.ref||kind==='msv'&&q.ref===active.opposite.ref)
      if(kind!=='auto'&&failed)return {error:failed.detail||failed.reason}
      const blocked=next?.missing.find(q=>!previous.some(old=>old.ref===q.ref&&old.key===q.key&&old.n>=q.n))
      if(kind!=='auto'&&kind!=='domino'&&blocked)return {error:'Conflitto con un altro giunto. '+blocked.reason}
      return {file}
    }catch(e){return {error:e.message}}
  }
  function select(q){
    active=q
    if(!q){find('[data-options]').innerHTML='';return}
    const paired=q.kits.some(k=>k.key.startsWith('msv'))||q.custom==='msv'
    const mate=paired?q.opposite:null
    form.elements.position.value=items.indexOf(q)
    for(const [i,t] of items.entries()){
      const btn=layer.children[i+1]
      btn.setAttribute('aria-pressed',String(t===q))
      btn.classList.toggle('paired',t===mate)
    }
    view?.select(new Set([q.edge,q.face,mate?.edge]))
    trials=new Map([...localTypes,'auto'].map(k=>[k,trial(k)]))
    const labels=new Map(ctx.model.parts.map(o=>[o.id,o.name]))
    const other=q.opposite
    const pairNote=other?'Collega anche '+code(other)+(other.custom&&other.custom!=='msv'?' e sostituisce la sua scelta':'')+'.':''
    const pegs=q.domino
    const woodNote=pegs?pegs.count+(pegs.count===1?' tassello':' tasselli')+' da '+pegs.label+' mm · senza ferramenta':''
    const unplaced=ctx.model.connectors.missing.filter(t=>!t.ref).reduce((n,t)=>n+t.n,0)
    const rows=join(localTypes,k=>{
      const [letter,title,info]=fittings[k],{error}=trials.get(k)
      const line=error||(k==='domino'?woodNote||info:k==='msv'&&other?pairNote:info)
      const selected=k===q.custom||k==='domino'&&q.dominoOnly&&!q.problem
      return '<button type="button" class="outline joint-choice" data-ix="choose" data-kind="'+k+'" aria-pressed="'+selected+'" '+
        (error||selected?'disabled':'')+'><span class="joint-code" data-type="'+letter+'">'+letter+'</span><span>'+title+'<small>'+esc(line)+'</small></span></button>'
    })
    find('[data-options]').innerHTML='<p>'+esc([labels.get(q.edge),labels.get(q.face)].join(' ↔ '))+'</p>'+
      '<div class="joint-current"><h3>'+esc((q.kit?q.kit.id+' · ':'')+name(q))+'</h3>'+(q.kit?button('inspect','Vedi kit','link'):'')+'</div>'+
      '<p>'+(q.custom?'Scelta personalizzata':q.inherited?'Schema generale · '+esc(ctx.file.jointPattern.name):'Regola del progetto')+(q.back?' · Schiena da '+q.back.t+' mm':'')+'</p>'+
      (q.problem?notice(q.problem.detail||q.problem.reason,true):q.skipped?notice('Schema non applicabile. Serraggio automatico. '+q.skipped,true):'')+
      button('positions','Numero e posizione','primary')+
      '<p>'+esc(q.custom?.[0]?.layout==='near'?'Accanto ai DOMINO':q.custom?.[0]?.layout==='replace'?'Sostituzione dei DOMINO':q.custom?.[0]?.layout?'Schema · '+[...q.custom[0].layout].join(' / '):'Schemi DOMINO e serraggi disponibili nel dettaglio.')+'</p>'+
      (Array.isArray(q.custom)?'<p>La scelta rapida sostituisce la serie di fissaggi.</p>':'')+
      '<div class="joint-list">'+rows+'</div>'+
      (paired&&mate?notice('MSV condiviso con '+code(mate)+'. Cambiando questo lato, l’altro segue la regola del progetto.'):'')+
      button('choose','Usa regola del progetto','outline','data-kind="auto" '+(q.custom?'':'disabled'))+
      (unplaced?notice('Kit manuali senza posizione · '+unplaced+'. Controlla le quantità in Ottimizza per macchina.',true):'')
  }
  refresh()
}
