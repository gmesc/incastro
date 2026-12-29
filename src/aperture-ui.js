import {fmt,round} from './misure.js'
import {esc,chf} from './shop-dati.js'
import {toolDialog,button,pick,num,grid,bar,notice,read,applyButton} from './strumenti-ui.js'
import {openerId,openers,openerOptions,supportOptions,openerNote,openerOrders,openerParams} from './aperture.js'
import {editContext} from './quote-modello.js'
import {openingDoors,matchingDoors,openerDraft,openerRepair,firstOpener,savedOpener} from './progetto-aperture.js'
import {openerElevation,openerSection} from './sezione-aperture.js'

export const openerButton=(q,act,key='opening')=>q.bays.some(b=>b.doors)&&!q.sliding?
  act(key,'Apertura a pressione…','doors','outline hw-launch'):''
const link=(url,title)=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(title)+' ↗︎</a>'
const field=(s,k,label,values)=>pick(k,label,s[k],Object.entries(values))
const clamped=(v,l,h)=>Math.max(l,Math.min(h,round(v)))
const mm=n=>fmt(n)+' mm'
const position=v=>v.target+' · '+v.support+' · '+(v.kind==='bore'?'Foro in costa':v.kind==='adapter'?'Supporto '+v.extra.code:'Dima IKEA')

export function openerDialog(api,source,save,opts={}){
  const pool=source.units.flatMap(u=>openingDoors(u.model).map(o=>({u,o,key:u.index+'-'+o.id})))
  if(!pool.length){
    toolDialog(api,'Apertura a pressione','ixOpener',
      notice('Aggiungi un’anta a battente in Vani e frontali. Scorrevoli, cassetti e frontali di apparecchi hanno sistemi di apertura dedicati.')+
      bar(button('cancel','Chiudi')+(api.front?button('front','Vani e frontali','primary'):'')),
      cmd=>{api.close();if(cmd==='front')api.front()})
    return
  }
  const inUnit=pool.filter(x=>x.u.index===(opts.index??0))
  const chosen=inUnit.find(r=>r.o.id===opts.target)||inUnit.find(r=>r.o.bay===opts.bay)||inUnit[0]||pool[0]
  let entry=chosen,ctx,s,trial,diagram,activePair=false,extended=false,before=false,drag,remove=false
  let mode='front',fault,repair,diagramDoor
  const get=selector=>form.querySelector(selector)
  const control=name=>form.elements.namedItem(name)
  const rows=pool.map(({key,u,o})=>[key,(u.id?u.id+' · ':'')+'Vano '+(o.bay+1)+' · '+o.id])
  const articles=api.articles?.()||[]
  function select(target,product){
    entry=target
    ctx=editContext(source,entry.u.index)
    s=firstOpener(entry.u.q,entry.o,product)
    activePair=false;extended=false;before=false;remove=false
  }
  function options(focus=''){
    const a=openers[s.product],o=entry.o,paired=matchingDoors(entry.u.model,o).length===2
    const saved=savedOpener(entry.u.q,o.id)
    const shown=Object.entries(openerOptions).map(([k,label])=>[k,label])
    get('[data-op-fields]').innerHTML=grid(pick('destination','Anta',entry.key,rows)+
      pick('scope','Applica a',activePair?'pair':'one',[['one','Solo questa anta'],...(paired?[['pair','Coppia di ante']]:[])]),2)+
      '<div class="op-model">'+pick('product','Meccanismo',s.product,shown)+
      '<div class="op-code">'+link(a.url,a.seller||'Scheda '+a.maker)+(a.guide?' · '+link(a.guide,'Istruzioni'):'')+'</div></div>'+
      grid(field(s,'place','Appoggio',supportOptions)+field(s,'mount','Montaggio',openerParams.mount[2]),2)+
      grid(num('y','Dal basso',s.y||o.size[1]/2)+num('offset','Dal bordo libero',s.offset)+num('play','Luce posteriore',s.play),3)+
      '<p class="op-help">'+button('center','Al centro','link')+' <span data-op-y></span> '+esc(openerNote(a))+'.</p>'
    get('[data-op-remove]').hidden=!saved
    get('[data-op-type]').textContent=(o.inset?'A filo':'A sormonto')+' · '+fmt(o.size[0])+' × '+mm(o.size[1])
    if(focus)control(focus)?.focus({preventScroll:true})
    render()
  }
  function showMode(value){
    mode=value
    const hasCut=!!get('[data-op-cut]').firstChild
    const cut=hasCut&&mode==='cut'
    get('.op-preview').dataset.mode=cut?'cut':'front'
    get('[data-ix=front]').setAttribute('aria-pressed',String(!cut))
    get('[data-ix=cut]').setAttribute('aria-pressed',String(cut))
    get('[data-ix=cut]').disabled=!hasCut
  }
  function render(){
    const a=openers[s.product],u=entry.u,o=entry.o
    let error=''
    trial=null;fault=null;repair=null
    try{
      const article=articles.find(row=>row.id===openerId(a)&&row.code===a.code&&row.kind==='opener'&&row.maker===a.maker)
      if(!savedOpener(u.q,o.id)||savedOpener(u.q,o.id).product!==s.product){
        if(article?.cost!=null)s.price=article.cost
        else delete s.price
      }
      trial=openerDraft(ctx,s,activePair,remove)
    }catch(e){error=e.message;if(!before&&!remove)fault=e.openerSpot}
    const preview=before?u:trial?.unit||u
    const ids=trial?.ids||(activePair?matchingDoors(u.model,o).map(v=>v.id):[o.id]),poses=before?(u.model.openers||[]).filter(v=>ids.includes(v.target)):trial?.poses||[]
    const door=preview.model.parts.find(v=>v.id===o.id)||o
    const pose=poses.find(v=>v.target===o.id)
    const part=pose?openers[pose.product]:a
    const restore=get('[data-op-drag]')===document.activeElement
    diagramDoor=fault?preview.model.parts.find(v=>v.id===fault.target)||door:door
    diagram=openerElevation(preview.q,preview.model,diagramDoor,fault?[fault]:poses,ids,before)
    get('[data-op-view]').innerHTML=diagram.svg
    if(restore)get('[data-op-drag]')?.focus({preventScroll:true})
    const info=get('[data-op-info]'),caption=get('[data-op-caption]')
    caption.textContent=before?'Prima · '+(pose?openerOptions[pose.product]:'Senza apertura a pressione'):
      fault?fault.target+' · '+fault.support+' · posizione occupata':error?'Posa da correggere':remove?'Dopo · senza meccanismo':poses.map(position).join('  /  ')
    get('[data-op-how]').textContent=fault?'Trascina il punto con la croce per liberare il foro.':pose&&!before?'Trascina il punto blu o usa le frecce. Tocca un’altra anta per selezionarla.':'Seleziona un’anta nel disegno.'
    get('[data-ix=before]').setAttribute('aria-pressed',String(before))
    get('[data-ix=after]').setAttribute('aria-pressed',String(!before))
    const fire=get('[data-ix=fire]')
    fire.hidden=!pose||!part.stroke||before
    fire.textContent=extended?'Richiudi':'Prova lo scatto'
    fire.setAttribute('aria-pressed',String(extended))
    get('[data-op-cut]').innerHTML=pose?openerSection(part,pose,door,extended&&!before):''
    showMode(mode)
    get('[data-op-error]').textContent=before?'':error
    showRepair()
    get('[type=submit]').disabled=!trial||before
    get('[type=submit]').textContent=remove?'Conferma rimozione':savedOpener(u.q,o.id)?'Salva posa':'Applica all’anta'+(activePair?' × 2':'')
    get('[data-op-remove]').textContent=remove?'Riprendi la posa':'Prova rimozione'
    for(const f of ['y','offset','play','mount','place'])control(f).disabled=remove
    if(!remove)control('mount').disabled=!a.adapter
    const y=s.y||o.size[1]/2,actual=trial?.poses.find(v=>v.target===o.id)||fault
    const side=actual?.place==='side',end=['top','bottom'].includes(s.place)
    // In verticale il centro sulla costa viene dalla geometria del fianco.
    // Sul cielo o sul fondo l’altezza è imposta dall’appoggio. Conserva
    // le quote libere della bozza se l’utente torna a un altro appoggio.
    for(const [key,fixed,derived] of [['offset',side,side&&Math.abs(actual.dx-(o.hand==='sx'?o.size[0]:0))],['y',end&&!!actual,actual?.dy]]){
      const el=control(key)
      if(fixed)el.value=fmt(round(derived))
      else if(el.readOnly)el.value=fmt(key==='y'?y:s.offset)
      el.readOnly=fixed
      el.title=fixed?'Quota determinata da '+actual.support:''
    }
    get('[data-ix=center]').disabled=remove||end
    get('[data-op-y]').textContent=side?'Il bordo segue '+actual.support+'. Regola l’altezza dal basso.':
      actual&&end?'L’altezza segue '+actual.support+'. Regola la distanza dal bordo libero.':
        actual&&Math.abs(actual.dy-y)>.05?'Riferimento a '+mm(y)+'. Asse su '+actual.support+' a '+mm(actual.dy)+' dal basso.':
        s.y?'Asse richiesto a '+mm(y)+'.':'Centro automatico · '+mm(y)+'.'
    if(!a.adapter)control('mount').value=a.depth?'bore':'plate'
    const focusDim=pose&&(pose.place==='side'?'y':'offset')
    for(const key of ['y','offset','play'])control(key).closest('label').classList.toggle('op-edit',!before&&focusDim===key)
    const purchases=trial&&!remove?openerOrders(trial.result?.units||[trial.unit]).filter(r=>r.id===openerId(a)||poses.some(v=>v.extra?.code===r.code)):[]
    const note=trial?.replaced.length?'Prese sostituite · '+trial.replaced.join(', ')+'.':remove?'Rimuove anche i riscontri e le lavorazioni. Torna la presa predefinita, se impostata.':''
    const delta=trial?round(trial.unit.q.d-u.q.d):0,diff=trial?round(trial.unit.model.D-u.model.D):0
    const alternate=trial?.poses.find(v=>v.avoided)
    const shifted=alternate?'Appoggio automatico su '+alternate.support+'. '+alternate.avoided:''
    const aligned=trial?.aligned.length?'Luce comune aggiornata anche su '+trial.aligned.join(', ')+'.':''
    const change=delta?'Profondità esterna '+mm(trial.unit.q.d)+' ('+(delta>0?'+':'')+fmt(delta)+')':
      diff?'Profondità cassa '+mm(trial.unit.model.D)+' ('+(diff>0?'+':'')+fmt(diff)+') a ingombro costante':''
    const hint=part.stroke?'Espulsione circa '+mm(part.stroke):part.trigger?'Azionamento '+mm(part.trigger):''
    info.innerHTML=(before?'':purchases.length?'<div class="op-order"><b>Acquisti del progetto</b>'+
      purchases.map(a=>'<p>'+a.qty+' × '+esc(a.code)+' · '+esc(a.variant)+(a.pack>1?' · confezione da '+a.pack:'')+(a.price!=null?' · '+chf(a.qty*a.price):'')+'</p>').join('')+'</div>':'')+
      (before||remove?'':'<p class="op-hinge">'+esc([part.hinge,hint].filter(Boolean).join(' · '))+'. '+esc(part.plate)+'.</p>'+
        '<p>'+esc(part.fit)+'. '+(part.depth?'Verifica battuta e molla sul campione.':'Segnaposto indicativo. Fissaggi solo da dima IKEA.')+'</p>')+
      (!before&&note?notice(note):'')+(!before&&change?notice(change):'')+(!before&&aligned?notice(aligned):'')+(!before&&!remove&&shifted?notice(shifted):'')
  }

  function showRepair(){
    repair=fault&&!drag?openerRepair(ctx,s,activePair,fault):null
    const action=get('[data-ix=repair]')
    action.hidden=!repair
    if(repair)action.textContent='Prova '+mm(repair.value)+(repair.key==='y'?' dal basso':' dal bordo libero')
  }
  function changeDoor(key){
    const target=pool.find(x=>x.key===key)
    if(!target||target===entry)return
    select(target,savedOpener(target.u.q,target.o.id)?undefined:s.product)
    options('destination')
  }
  function changeNumber(el){
    before=false;extended=false
    try{s[el.name]=read(el)}
    catch(e){trial=null;get('[type=submit]').disabled=true;get('[data-op-error]').textContent=e.message;return}
    render()
  }
  function act(cmd,el){
    if(cmd==='repair'&&repair){
      const {key,adjusted}=repair
      s=adjusted;mode='front';extended=false
      return options(key)
    }
    if(cmd==='front'||cmd==='cut')return showMode(cmd)
    if(cmd==='center'){showMode('front');before=false;s.y=0;control('y').value=fmt(entry.o.size[1]/2);return render()}
    if(cmd==='cancel')return api.close()
    if(cmd==='save'){
      if(!trial||before)return
      if(save(trial.file,entry.u.index,entry.o)===false)return
      api.close()
      api.notify?.((remove?'Apertura rimossa':'Posa salvata')+' · '+trial.ids.join(' + '))
      return
    }
    if(cmd==='change'){
      if(!form.contains(el))return
      if(el.hasAttribute('data-n')){changeNumber(el);if(el.name==='y'&&!s.y)el.value=fmt(entry.o.size[1]/2);return}
      before=false;extended=false;remove=false
      if(el.name==='destination')return changeDoor(el.value)
      if(el.name==='product'){
        const {offset,y}=s
        s={...firstOpener(entry.u.q,entry.o,el.value),offset,y}
        return options('product')
      }
      if(el.name==='scope')activePair=el.value==='pair'
      else s[el.name]=el.value
    }else if(cmd==='before'){before=true;extended=false}
    else if(cmd==='after')before=false
    else if(cmd==='fire'){mode='cut';extended=!extended}
    else if(cmd==='omit'){remove=!remove;before=false;extended=false}
    render()
  }
  select(entry,opts.product)
  const html='<div class="op-layout"><div class="op-preview"><div class="op-head"><strong data-op-type></strong>'+
    '<div class="op-switch op-mode" role="group" aria-label="Vista della posa">'+button('front','Prospetto')+button('cut','Sezione')+'</div>'+
    '<div class="op-switch">'+button('before','Prima')+button('after','Dopo')+'</div></div>'+
    '<div data-op-view></div><b data-op-caption aria-live="polite"></b><small data-op-how></small>'+
    '<div data-op-cut></div>'+button('fire','Prova lo scatto','outline')+'<p data-op-error role="alert"></p>'+button('repair','Prova un’altra quota')+'</div>'+
    '<div class="op-inputs"><div data-op-fields></div><div data-op-info></div></div></div>'+
    bar(button('omit','Prova rimozione','link','data-op-remove')+button('cancel','Annulla')+applyButton('Applica'))
  const form=toolDialog(api,'Apertura a pressione','ixOpener',html,act,{cls:'ix-wide'})
  form.addEventListener('focusin',e=>{
    if(e.target.name==='play'||e.target.name==='mount')showMode('cut')
    if(['offset','y','destination','place'].includes(e.target.name))showMode('front')
  })
  form.addEventListener('input',e=>{if(e.target.hasAttribute('data-n'))changeNumber(e.target)})
  const view=get('[data-op-view]')
  function tap(el){
    const door=el.closest('[data-op-door]')?.dataset.opDoor
    if(door)changeDoor(entry.u.index+'-'+door)
  }
  view.addEventListener('click',e=>tap(e.target))
  function adjust(key,n){
    const o=entry.o
    const v=clamped(n,key==='y'?8:10,Math.floor(key==='y'?o.size[1]-8:o.size[0]/2))
    if(s[key]===v&&s.place!=='auto')return
    s[key]=v;control(key).value=fmt(v);extended=false
    render()
  }
  function fixPlace(){
    const pos=trial?.poses.find(v=>v.target===s.target)||fault
    if(!pos)return
    control('place').value=s.place=pos.place
  }
  view.addEventListener('keydown',e=>{
    if(e.target.closest('[data-op-door]')&&['Enter',' '].includes(e.key)){e.preventDefault();tap(e.target);return}
    if(!e.target.closest('[data-op-drag]')||!trial&&!fault)return
    const dir=({ArrowUp:1,ArrowDown:-1,ArrowRight:1,ArrowLeft:-1})[e.key]
    if(!dir)return
    e.preventDefault();e.stopPropagation()
    const reverse=diagram.axis==='offset'&&diagramDoor.hand==='sx'&&['ArrowLeft','ArrowRight'].includes(e.key)
    fixPlace()
    adjust(diagram.axis,diagram.current+dir*(reverse?-1:1)*(e.shiftKey?10:1))
  })
  view.addEventListener('pointerdown',e=>{
    if(e.button!==0||drag||!trial&&!fault||!e.target.closest('[data-op-drag]'))return
    e.preventDefault()
    const k=view.firstElementChild.getScreenCTM()?.a*diagram.k
    if(!k)return
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,k,axis:diagram.axis,hand:diagramDoor.hand,value:diagram.current,initial:{...s}}
    view.setPointerCapture(e.pointerId)
    fixPlace()
  })
  view.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId)return
    const n=drag.axis==='y'?drag.y-e.clientY:(e.clientX-drag.x)*(drag.hand==='sx'?-1:1)
    if(Math.abs(n)>1||drag.moved){
      drag.moved=true
      drag.next=Math.round(drag.value+n/drag.k)
      if(!drag.frame)drag.frame=requestAnimationFrame(()=>{
        if(!drag)return
        drag.frame=0
        adjust(drag.axis,drag.next)
      })
    }
  })
  function end(cancel){
    if(!drag)return
    const {id,moved,initial,frame}=drag
    if(frame){
      cancelAnimationFrame(frame)
      if(!cancel)adjust(drag.axis,drag.next)
    }
    drag=null
    if(view.hasPointerCapture(id))view.releasePointerCapture(id)
    if(cancel||!moved){s=initial;options()}
    else if(fault)showRepair()
    get('[data-op-drag]')?.focus({preventScroll:true})
  }
  view.onpointerup=e=>{if(drag?.id===e.pointerId)end(false)}
  view.onlostpointercapture=view.onpointercancel=e=>{if(drag?.id===e.pointerId)end(true)}
  form.closest('dialog').addEventListener('cancel',e=>{
    if(drag){e.preventDefault();end(true)}
  },{signal:disposeOnClose(form)})
  options()
}
function disposeOnClose(form){
  const ctrl=new AbortController()
  form.closest('dialog').addEventListener('close',()=>ctrl.abort(),{once:true})
  return ctrl.signal
}
