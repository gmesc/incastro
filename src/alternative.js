import {insertSpec,readInserts} from './inserti.js'
import {design} from './mobile.js'
import {assess,canDraft,hardwareDraft,associate} from './shop-progetto.js'
import {family,thread,connectorKind,samePitch,unitCount} from './fissaggi.js'
import {clean,chf,cash,esc} from './shop-dati.js'
import {fmt,round} from './misure.js'
import {join,button,pick,check,grid,bar,notice,table,applyButton,toolDialog} from './strumenti-ui.js'

const titles={guide:'Guide',hinge:'Cerniere',hanger:'Attaccaglie',rail:'Binario',peg:'Tasselli'}
export function replacementTargets(ctx){
  const out=[]
  for(const [j,u] of ctx.units.entries()){
    const {q,prefix='',id}=u
    const add=(kind,bay,existing)=>{
      const target=existing?.target||(bay!=null?'vano'+(bay+1):'mobile')
      const line=existing||q.fittings?.find(r=>r.target===target&&r.kind===kind)
      const title=[id,bay!=null?'Vano '+(bay+1):'',titles[kind]||line?.name||kind].filter(Boolean).join(' · ')
      out.push({j,kind,bay:bay||0,target,line,title,prefix})
    }
    for(const [i,b] of q.bays.entries()){
      if(b.doors&&(!q.builtin||!['fridge','dishwasher'].includes(q.builtin.kind)||q.builtin.kind==='fridge'&&q.builtin.link==='sliding'))add('hinge',i)
      if(b.drawers)add('guide',i)
    }
    if(q.hanging?.mode==='rail'){add('hanger');add('rail')}
    for(const row of q.fittings||[])if(connectorKind(row)||row.kind==='peg')add(row.kind,null,row)
  }
  return out
}
const machineSignature=h=>JSON.stringify([h.part,h.side,h.kind,h.u,h.v,h.d,h.depth,h.w,h.h,h.flare])
const changeSet=(a,b)=>{
  const features=m=>[...m.holes,...m.notches]
  const missing=(x,y)=>{
    const same=new Set(features(y).map(machineSignature))
    return features(x).filter(v=>!same.has(machineSignature(v)))
  }
  const dims=o=>o?.size.map(fmt).join(' × ')||'—'
  const A=new Map(a.parts.map(o=>[o.id,o])),B=new Map(b.parts.map(o=>[o.id,o]))
  const panels=[...new Set([...A.keys(),...B.keys()])].flatMap(k=>dims(A.get(k))===dims(B.get(k))?[]:[[k,dims(A.get(k)),dims(B.get(k))]])
  return {added:missing(b,a),removed:missing(a,b),panels}
}
function replaceItem(q,m,choice,item,library){
  const {kind,target,line,bay}=choice
  if(connectorKind(item)||item.kind==='peg'){
    const original=library.find(o=>o.id===line.id)
    if(!original)throw Error('Reimporta la scheda di partenza per confrontare i dati tecnici.')
    if(connectorKind(item)){
      if(family(item)!==family(original))throw Error('Famiglia diversa.')
      if(thread(item)!==thread(original)||!samePitch(item,original))throw Error('Filetto o passo diverso.')
      const old=original.raw.dimensioni||{},d=item.raw.dimensioni||{}
      if(old.diametro_mm&&old.diametro_mm!==d.diametro_mm)throw Error('Diametro esterno diverso.')
      if(old.lunghezza_mm&&old.lunghezza_mm!==d.lunghezza_mm)throw Error('Lunghezza diversa.')
      if(original.raw.specifiche_tecniche?.filetto_interno!==item.raw.specifiche_tecniche?.filetto_interno)throw Error('Accoppiamento metrico diverso.')
    }else{
      const prev=original.raw.dimensioni||{},d=item.raw.dimensioni||{}
      if(!assess(item,q,m).ok||prev.spessore_mm!==d.spessore_mm||prev.lunghezza_mm!==d.lunghezza_mm)
        throw Error('Formato tassello diverso dalle mortase associate.')
    }
    const previous=line.inserts?.pack||unitCount({...original,unit:line.unit})
    const qty=Math.ceil(line.qty*previous/unitCount(item))
    const next=structuredClone(q)
    next.fittings=next.fittings.filter(f=>f.id!==line.id||f.target!==target)
    if(next.fittings.some(f=>f.id===item.id&&f.target===target))throw Error('Già presente nella stessa destinazione.')
    const changed=associate(next,item,qty,target)
    if(line.inserts){
      const data=insertSpec(item)
      if(data.thread!==line.inserts.thread||line.inserts.length!==data.length||data.body!==line.inserts.body)throw Error('Ingombro della bussola diverso dalle sedi salvate.')
      if((!data.min&&!data.pilot)||!data.limit)throw Error('La nuova scheda non permette di verificare diametro e profondità delle sedi.')
      changed.fittings.at(-1).inserts=readInserts({...data,seats:line.inserts.seats})
      return {q:changed,notes:['Sedi originali mantenute. Conferma preforo, fondo punta e compatibilità del materiale sulla dima.']}
    }
    return {q:changed,notes:['Solo distinta acquisti. Verifica impronta, materiale, tolleranze, unità di vendita e lavorazioni sulla scheda.']}
  }
  if(!canDraft(item,q,bay))throw Error('Dati insufficienti per generare il profilo.')
  if((q.fittings||[]).filter(r=>r.target===target&&r.kind===kind).length>1)
    throw Error('Più articoli collegati allo stesso profilo. Separa le associazioni nello Shop prima della sostituzione.')
  return hardwareDraft(q,m,item,bay)
}
export function replacements(ctx,choice,library){
  const {q,model:m}=ctx.units[choice.j],{kind,target,line,bay}=choice
  const current=line&&line.price!=null?cash(line.price*line.qty):null
  const candidates=library.filter(a=>a.kind===kind&&a.id!==line?.id)
  const profile=q.bays[bay]?.[kind==='guide'?'drawers':'hinge']?.spec
  return candidates.map(item=>{
    const row={item,current}
    try{
      const {q:next,notes}=replaceItem(q,m,choice,item,library)
      const after=design(next),blocked=after.hardwareIssues[0]||after.issues[0]
      if(blocked)throw Error(blocked)
      const bad=(after.compatibility||[]).find(c=>c.type===kind&&c.bay===bay&&c.state==='warn')
      if(bad)throw Error(bad.title+' · '+bad.value+' · '+bad.limit)
      const match=assess(item,next,after)
      if(!match.ok&&['guide','hinge'].includes(kind))throw Error(match.reason)
      if(kind==='rail'&&next.hanging?.railSpec?.maxWidth<after.mount?.span)throw Error('Binario più corto della luce da coprire.')
      const diff=changeSet(m,after),qty=next.fittings.find(r=>r.target===target&&r.id===item.id)?.qty||1
      const total=item.cost==null?null:cash(item.cost*qty)
      const delta=current==null||total==null?null:cash(total-current)
      if(!match.ok)notes.push(match.reason)
      const extra=after.hardwareWarnings||[]
      const cost=diff.added.length+diff.removed.length+diff.panels.length*20+extra.length*20+(match.ok?0:12)
      return {...row,qty,next,diff,notes:[...notes,...extra],total,delta,score:cost,profile:profile?.name}
    }catch(e){return {...row,error:e.message,score:Infinity}}
  }).sort((a,b)=>a.score-b.score||(a.total??Infinity)-(b.total??Infinity)||a.item.name.localeCompare(b.item.name))
}
const changedHoles=list=>list.map(h=>h.part+' · '+h.label+' · '+fmt(h.u)+' / '+fmt(h.v)).join(' · ')
export function substituteDialog(api,ctx){
  const targets=replacementTargets(ctx)
  if(!targets.length){
    const tip=ctx.view.family?ctx.view.family==='table'?'Scegli i fissaggi del piano nella struttura del tavolo o nelle categorie Tavoli dello Shop.':'Le giunzioni del volume si configurano in Struttura e in Giunti DOMINO.':
      'Aggiungi un’anta, un cassetto o una sospensione a binario, oppure associa un connettore o una vite nello Shop.'
    toolDialog(api,'Sostituzione della ferramenta','ixSwap',notice('Nessuna ferramenta sostituibile in questo progetto. '+tip),()=>{})
    return
  }
  let options,choice,selected
  const form=toolDialog(api,'Sostituzione della ferramenta','ixSwap',
    grid(pick('target','Destinazione',0,targets.map((t,i)=>[i,t.title]))+
      pick('order','Priorità','work',[['work','Meno modifiche'],['price','Prezzo noto più basso']]),2)+
    '<div data-choices></div><div data-diff aria-live="polite"></div>'+
    check('agree','Ho verificato variante, attacchi e quote mancanti sulla scheda reale',false)+
    bar(button('cancel','Annulla')+applyButton('Applica e ricalcola')),(cmd,el)=>{
      if(cmd==='cancel'){api.close();return}
      if(cmd==='change'&&['target','order'].includes(el.name))populate()
      if(cmd==='change'&&el.name==='item')compare(+el.value)
      if(cmd==='save'){
        if(!selected?.next)throw Error('Scegli un articolo applicabile.')
        if(!form.elements.agree.checked)throw Error('Controlla prima le quote di posa e gli eventuali fori da modificare.')
        const file=ctx.combined?structuredClone(ctx.file):selected.next
        if(ctx.combined)file.modules[choice.j].q=selected.next
        const trial=api.preview(file)
        if(trial.layout.unplaced.length||trial.conflicts?.length)throw Error('La sostituzione produce un conflitto o richiede un formato diverso.')
        api.commit(file);api.close()
        api.notify('Articolo aggiornato e lavorazioni ricalcolate. Annulla con ⌘ Z.')
      }
    },{cls:'ix-wide'})
  function populate(){
    choice=targets[+form.elements.target.value]
    options=replacements(ctx,choice,api.articles())
    if(form.elements.order.value==='price')options.sort((a,b)=>Number(!!a.error)-Number(!!b.error)||(a.total??Infinity)-(b.total??Infinity)||a.score-b.score)
    const rejected=options.filter(o=>o.error)
    const allowed=options.filter(o=>o.next)
    form.querySelector('[data-choices]').innerHTML=notice('Attuale · '+(choice.line?.name||allowed[0]?.profile||'Profilo configurato senza acquisto')+
      (options[0]?.current!=null?' · '+chf(options[0].current):''))+
      (allowed.length?pick('item','Alternative ordinate · '+allowed.length,0,allowed.map((o,i)=>[i,o.item.maker+' · '+o.item.name+' · '+chf(o.total)+' · '+o.item.seller])):notice('Nessuna alternativa applicabile con le schede disponibili.',true))+
      (rejected.length?'<details><summary>'+rejected.length+' alternative escluse</summary>'+table(['Articolo','Motivo'],rejected.map(o=>[o.item.name,o.error]))+'</details>':'')
    options=allowed
    compare(0)
  }
  function compare(index){
    selected=options[index]
    const out=form.querySelector('[data-diff]')
    form.querySelector('[type=submit]').disabled=!selected
    form.elements.agree.checked=false
    if(!selected){out.innerHTML='';return}
    const {diff:d,item,notes,delta,total,qty}=selected
    out.innerHTML=table(['Codice','Acquisto','Totale','Differenza','Nuovi fori o scassi','Da eliminare','Pezzi variati'],
      [[item.code,qty+' × '+item.unit,chf(total),delta==null?'Non quotabile':chf(delta),d.added.length,d.removed.length,d.panels.length]])+
      (d.panels.length?table(['Pannello','Prima · L × H × P','Dopo · L × H × P'],d.panels):'')+
      (d.added.length||d.removed.length?'<details><summary>Centri locali in mm · modifiche</summary>'+
        notice('Da aggiungere · '+(changedHoles(d.added)||'—'))+notice('Da eliminare · '+(changedHoles(d.removed)||'—'))+'</details>':'')+
      join(notes,t=>notice(t))+
      notice('Il profilo conserva le quote non dichiarate dalla nuova scheda. I fori già eseguiti restano sul pezzo fisico.',!!d.removed.length)
  }
  populate()
}
