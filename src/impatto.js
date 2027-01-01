import {boreCount} from './aperture.js'
import {stockOf} from './mobile.js'
import {plan} from './tagli.js'
import {worldId} from './quote-modello.js'
import {sheetEstimate,evaluate} from './assistente.js'
import {round} from './misure.js'
import {chf,esc} from './shop-dati.js'

// Conta una foratura spostata una volta. Si confrontano le posizioni
// rispetto al singolo pezzo, anche quando si alza il modulo intero.
function trace(o,h){
  const local=h.point?.map((v,i)=>round(v-o.xyz[i]))
  return [local,h.axis,h.side,h.sign,h.kind,h.d,h.width,h.depth,h.job]
}
const stamp=JSON.stringify
function difference(a,b){
  const counts=new Map()
  for(const s of a)counts.set(s,(counts.get(s)||0)+1)
  let common=0
  for(const s of b)if(counts.get(s)){common++;counts.set(s,counts.get(s)-1)}
  return Math.max(a.length,b.length)-common
}
function panel(m,o){
  const paths=items=>(items?.[o.id]||[]).map(h=>stamp(trace(o,h)))
  const holes=paths(m.holesByPart),mortises=paths(m.byPart).sort()
  const seats=m.connectors?.byPart?.[o.id]||[]
  // Le sedi di serraggio sono distinte nella lista di taglio. Solo
  // quelle tonde si sommano ai fori, le asole restano lavorazioni.
  const slots=[]
  for(const h of seats)(h.round?holes:slots).push(stamp(trace(o,h)))
  const operations=o.operations?.map(v=>[v.variant,v.solids])
  const shape=stamp([o.xyz,o.size,o.a,o.b,o.t,o.material,o.mat,o.offer,o.grain,o.blank,o.tint,o.paint,o.recess,
    o.groove,o.routes,o.notches,o.cutouts,o.mitres,operations,holes.sort(),mortises,slots.sort()])
  const cuts=[]
  for(const op of o.operations||[])for(const v of op.solids)if(v.kind==='remove'){
    if(op.opening?.kind==='bore')holes.push(stamp(v))
    else cuts.push(stamp(v))
  }
  return {shape,holes,mortises,cuts,slots}
}
function renamed(context,draft){
  const map=new Map()
  for(const [from,to] of draft.ids||[]){
    if(from!==to)map.set(worldId(context.unit,from),to?worldId(draft.unit,to):null)
  }
  return id=>map.has(id)?map.get(id):id
}
function compareParts(old,after,idOf){
  const remaining=new Map(after.parts.map(o=>[o.id,o]))
  const changed=[],removed=[],added=[]
  let bores=0,mortises=0,cuts=0,slots=0
  for(const part of old.parts){
    const id=idOf(part.id),other=remaining.get(id),a=panel(old,part)
    const b=other?panel(after,other):{holes:[],mortises:[],cuts:[],slots:[]}
    if(!other)removed.push(part.id)
    else if(a.shape!==b.shape)changed.push(id)
    remaining.delete(id)
    bores+=difference(a.holes,b.holes)
    mortises+=difference(a.mortises,b.mortises)
    cuts+=difference(a.cuts,b.cuts)
    slots+=difference(a.slots,b.slots)
  }
  for(const o of remaining.values()){
    const b=panel(after,o)
    added.push(o.id);bores+=b.holes.length;mortises+=b.mortises.length;cuts+=b.cuts.length;slots+=b.slots.length
  }
  return {changed,removed,added,bores,mortises,cuts,slots,count:changed.length+removed.length+added.length}
}
function sheets(layout,idOf){
  return layout.sheets.map(s=>stamp([s.t,s.w,s.h,s.material,s.offer?.id,s.items.map(o=>
    [idOf(o.id),o.w,o.h,o.x,o.y,o.rotated]).sort()]))
}
function totals(q,model,stock,layout,combined){
  layout??=plan(model.parts,stock||stockOf(q))
  // La composizione usa un solo piano di taglio. Sommare i preventivi
  // dei moduli conterebbe due volte i pannelli comuni e gli avanzi.
  const {boardCost}=sheetEstimate(q,model,layout)
  const boards=layout.unplaced.length?null:Math.round((boardCost('body')+boardCost('back')+boardCost('other'))*100)/100
  const estimate=combined?null:evaluate({q},undefined,{model,layout})
  const mortises=Object.values(model.byPart).reduce((n,a)=>n+a.length,0)
  const cuts=model.parts.reduce((n,o)=>n+(o.operations||[]).reduce((j,a)=>j+(a.opening?0:a.solids.filter(s=>s.kind==='remove').length),0),0)
  const seats=model.connectors?.pockets||[],jointBores=seats.filter(h=>h.round).length
  return {parts:model.parts.length,holes:boreCount(model),jointBores,slots:seats.length-jointBores,
    mortises,cuts,sheets:layout.sheets.length,unpricedOpeners:estimate?.unpricedOpeners,
    outside:layout.unplaced,boards,total:estimate?.cost??null,reason:estimate?.reason||'',layout}
}
// Solo a gesto terminato. Si riusano le geometrie della scena di prova
// e, se presente, il piano di taglio originale senza modificarli.
export function impact(context,draft){
  const {unit,source}=context
  const combined=!!unit.id,beforeModel=source.model||unit.model,afterModel=draft.result?.model||draft.unit.model
  const oldQ=source.units[0].q,newQ=draft.result?.units[0].q||draft.unit.q
  const before=totals(oldQ,beforeModel,source.stock,source.layout,combined)
  const after=totals(newQ,afterModel,draft.result?.stock,draft.result?.layout,combined)
  const idOf=renamed(context,draft),delta=compareParts(beforeModel,afterModel,idOf)
  delta.sheets=difference(sheets(before.layout,idOf),sheets(after.layout,id=>id))
  const total=before.total!=null&&after.total!=null
  const cost=x=>total?x.total:x.boards
  delta.cost=cost(before)==null||cost(after)==null?null:Math.round((cost(after)-cost(before))*100)/100
  return {before,after,delta,combined,total}
}
const price=n=>n==null?'Da verificare':chf(n)
const shift=n=>n==null?'N.d.':n===0?'Invariato':(n>0?'+':'−')+Math.abs(n).toFixed(2).replace('.',',')
const metric=(title,value)=>'<span><b>'+value+'</b>'+title+'</span>'
export function impactHTML({before:a,after:b,delta:d,combined,total}){
  const line=(label,from,to)=>'<div>'+label+'<b>'+from+' → '+to+'</b></div>'
  const row=(label,key)=>line(label,a[key],b[key])
  const parts=(label,list)=>list.length?'<p>'+label+' · '+esc(list.join(', '))+'</p>':''
  const warning=b.outside.length?'Fuori formato · '+b.outside.join(', '):b.reason
  const label=total?'Stima CHF':'Pannelli CHF'
  return '<details class="dq-impact"><summary title="Apri il confronto prima e dopo · nel pannello Alt+I">'+
    '<strong class="dq-what">Cosa cambia</strong>'+metric('Pezzi',d.count)+metric('Fori',d.bores)+metric('Fogli',d.sheets)+metric(label,shift(d.cost))+'</summary>'+
    '<div class="dq-breakdown"><b>Totali · prima → dopo</b>'+
    row('Pezzi','parts')+row('Fori ferramenta','holes')+(a.jointBores||b.jointBores?row('Fori dei giunti','jointBores'):'')+
    (a.slots||b.slots?row('Asole dei giunti','slots'):'')+row('Mortase','mortises')+(a.cuts||b.cuts?row('Tagli dei dettagli','cuts'):'')+row('Fogli','sheets')+
    line('Pannelli',price(a.boards),price(b.boards))+(total?line('Preventivo',price(a.total),price(b.total)):'')+
    parts('Rimossi',d.removed)+parts('Aggiunti',d.added)+parts('Modificati',d.changed)+
    (d.mortises||d.cuts||d.slots?'<p>Altre lavorazioni che cambiano · '+[d.mortises?d.mortises+' mortase':'',
      d.slots?d.slots+' asole dei giunti':'',d.cuts?d.cuts+' tagli dei dettagli':''].filter(Boolean).join(' · ')+'</p>':'')+
    '<p>In alto vedi quanti pezzi, fori e fogli cambiano, anche a parità di quantità.</p>'+
    (total&&(a.unpricedOpeners||b.unpricedOpeners)?'<p>Aperture a pressione · articoli senza prezzo esclusi dalla stima.</p>':'')+
    (total&&(a.jointBores||b.jointBores||a.slots||b.slots)?'<p>Verifica a parte il costo dei connettori e delle loro sedi.</p>':'')+
    '<p>'+(combined?'Piano di taglio comune · prezzi dei fogli e tariffe del primo modulo. Escluse ferramenta e manodopera.':total?'Stima dell’Assistente con le tariffe del progetto.':'Solo materiale in fogli. Preventivo completo da verificare.')+'</p>'+
    '</div></details>'+(warning?'<p class="dq-caution">'+esc(warning)+'</p>':'')
}

// Nessuna ottimizzazione dei fogli durante il movimento. Ogni nuova quota
// invalida l’attesa precedente, anche uscendo con Esc o cambiando vano.
export function impactFeedback(el,refresh=()=>{}){
  let timer=0,rendered=null
  function clear(){
    clearTimeout(timer);timer=0;rendered=null
    el.hidden=true;el.replaceChildren()
  }
  function show(context,draft,delay=0){
    if(rendered===draft&&draft)return
    clear()
    if(!draft)return
    el.hidden=false
    const render=()=>{
      timer=0
      try{
        el.innerHTML=impactHTML(impact(context,draft))
        rendered=draft
        el.querySelector('details').ontoggle=refresh
      }catch(e){el.textContent='Confronto non disponibile · '+e.message}
      refresh()
    }
    if(!delay)return render()
    el.textContent='Calcolo pezzi, fori e fogli…'
    timer=setTimeout(render,delay)
  }
  return {clear,show}
}
