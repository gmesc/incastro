import {fmt} from './misure.js'
import {partitionId,partitionInUse} from './interni.js'
import {bayFrame} from './struttura.js'
import {zoneAt,spaceName} from './spazi.js'

// Tutte le operazioni richiamabili dalle coste devono essere raggiungibili
// anche quando una coppia di ante copre il vano.
export function insideControls(ui,q,m,i,j,composition=false){
  if(q.family||q.builtin||!q.bays[i])return ''
  const {act}=ui,b=q.bays[i],prefix=composition?'kInside':'inside'
  const label=(id,v)=>id+' · <span data-live-mm>'+fmt(v)+' mm</span>'
  const edit=o=>act(prefix+'Pick',label(o.id,o.size[2]),'ruler','link','data-id="'+o.id+'" title="Modifica '+o.name+' sul modello"')
  const rows=m.parts.filter(o=>o.role==='shelf'&&(q.rows||o.id.startsWith('R'+(i+1)+'.')))
  const frame=bayFrame(q,i)
  const dividers=[...(!frame.first?['D'+i]:[]),...(!frame.last?['D'+(i+1)]:[])].map(id=>m.parts.find(o=>o.id===id)).filter(Boolean)
  const existing=m.parts.filter(o=>o.role==='partition'&&o.bay===i&&(o.space===j||j<0))
  const drawers=m.drawers.filter(o=>o.bay===i&&(o.space===j||j<0))
  const options=Array.from({length:b.n+1},(_,n)=>n).filter(n=>(j<0||n===j)&&!zoneAt(b,n)?.count&&!b.partitions?.some(s=>s.space===n))
  const link=(key,title,symbol,n,extra='')=>act(prefix+key,title,symbol,'link','data-bay="'+i+'" data-space="'+n+'" '+extra)
  const add=options.length?link('Add',options.length>1?'Separatore':zoneAt(b,options[0])?.doors===2?'Separatore dietro le ante':'Separatore verticale','plus',options[0],'aria-label="Aggiungi separatore verticale" title="Aggiungi un separatore arretrato tra i due piani"'):''
  const picker=options.length>1?'<select data-partition-space aria-label="Spazio per il separatore">'+options.map((n,k)=>'<option value="'+n+'"'+(k?'':' selected')+'>'+spaceName(n,b.n)+'</option>').join('')+'</select>':''
  const list=rows.length?'<div class="dq-list">'+rows.map(edit).join('')+'</div>':''
  const separators=existing.map(o=>'<div class="dq-item">'+edit(o)+link('Remove',partitionInUse(q,o.id)?'Rimuovi…':'Rimuovi','minus',o.space,'title="Rimuovi '+partitionId(i,o.space)+'"')+'</div>').join('')
  const sides=drawers.length?'<div class="dq-list">'+drawers.map(o=>act(prefix+'Pick',label('C'+o.code,o.sideH),'ruler','link','data-id="'+o.right+'" title="Modifica le sponde del cassetto '+o.code+'"')).join('')+'</div>':''
  return '<div class="dq-inside"><h3>Interni del vano</h3>'+
    (list?'<small>Profondità '+(q.rows?'dei passanti':'dei ripiani')+'</small>'+list:'')+
    (sides?'<small>Altezza delle sponde</small>'+sides:'')+
    (dividers.length?'<small>Divisori tra vani · profondità</small><div class="dq-list">'+dividers.map(edit).join('')+'</div>':'')+
    (separators?'<small>Separatore verticale · profondità</small>'+separators:'')+
    (add?'<div class="dq-insert">'+picker+add+'</div>':'')+'</div>'
}
export function partitionSpace(button){
  const picker=button.closest('.dq-insert')?.querySelector('[data-partition-space]')
  return Number(picker?.value??button.dataset.space)
}

// Solo i separatori: ripiani, divisori e sponde hanno già la propria sezione.
export function insideList(q,m,i){
  const b=q.bays[i],own=m.parts.filter(o=>o.role==='partition'&&o.bay===i)
  const free=Array.from({length:b.n+1},(_,n)=>n).filter(n=>!zoneAt(b,n)?.count&&!b.partitions?.some(s=>s.space===n))
  const button=(key,label,extra)=>'<button type="button" class="decisionCmd" data-act="'+key+'" '+extra+'>'+label+'</button>'
  return '<p class="decisionNote">Vano '+(i+1)+'. Un separatore divide in verticale un solo spazio, anche dietro le ante.</p>'+
    own.map(o=>'<div class="puItem"><b>'+o.id+'</b><span>'+spaceName(o.space,b.n)+'</span>'+button('insidePick','Quote','data-id="'+o.id+'"')+
      button('insideRemove','Rimuovi','data-bay="'+i+'" data-space="'+o.space+'"')+'</div>').join('')+
    (free.length?'<div class="puActions">'+free.map(n=>button('insideAdd','+ '+spaceName(n,b.n),'data-bay="'+i+'" data-space="'+n+'" aria-label="Aggiungi separatore: '+spaceName(n,b.n)+'"')).join('')+'</div>':
      '<p class="decisionNote">Nessuno spazio libero in questo vano.</p>')
}
