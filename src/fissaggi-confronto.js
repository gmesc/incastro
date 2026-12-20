import {compareFixing,thread,families,useFor,panelTrials,trialLabel} from './fissaggi.js'
import {chf,esc,webAddress} from './shop-dati.js'
import {fmt} from './misure.js'
import {num,bar,join,pick,button,notice,grid,numberOf,toolDialog} from './strumenti-ui.js'
import {encodeCSV} from './scambio.js'

const val=n=>Number.isFinite(n)?fmt(n):''
const band=(a,b)=>val(a)+(b&&b!==a?'–'+val(b):'')
function pilot({job:j}){
  if(j.preforo_min_mm)return band(j.preforo_min_mm,j.preforo_max_mm)
  if(j.preforo_tenero_min_mm)return 'T ≥ '+val(j.preforo_tenero_min_mm)+' · D '+band(j.preforo_duro_min_mm,j.preforo_duro_max_mm)
  if(j.foro_diametro_mm)return 'Foro '+val(j.foro_diametro_mm)
  return '—'
}

export function fastenerRows(items,t,qty,support=''){
  const cols=['Famiglia','Produttore','Codice','Articolo','Materiale','Impiego e verifiche','Filetto','Posizione filetto','Passo mm','Ø corpo o vite mm',
    'Lunghezza mm','Preforo min mm','Preforo max mm','Preforo tenero min mm','Preforo duro min mm','Preforo duro max mm',
    'Foro dichiarato mm','Svasatura °','Svasatura min mm','Svasatura max mm','Profondità min mm','Spessore di prova mm','Residuo max mm',
    'Controlli','Note di posa','Quantità richiesta','Unità di vendita','Pezzi o kit per confezione','Confezioni','Prezzo confezione CHF','Costo CHF',
    'Rivenditore','Numero catalogo','Riferimento','Istruzioni','Scheda produttore','Prove di riferimento','Fonti prove','Consultato il','ID Shop']
  return [cols,...items.map(item=>{
    const {a,spec:s,job:j,d,familyKey:key,n,packs,total,rest,flags}=compareFixing(item,t,qty)
    const trials=panelTrials(a,support,support?t:0)
    return [families[key],a.maker,a.code,a.name,s.materiale||'',useFor[key],thread(a),s.filetto_interno?'Interno':s.filetto_esterno?'Esterno':'',
      ...[s.passo_mm,d.diametro_mm,d.lunghezza_mm,j.preforo_min_mm,j.preforo_max_mm,j.preforo_tenero_min_mm,j.preforo_duro_min_mm,j.preforo_duro_max_mm,
      j.foro_diametro_mm,j.svasatura_gradi,j.svasatura_min_mm,j.svasatura_max_mm,j.profondita_min_mm,t,rest].map(val),
      flags.join(' · ')||'Verificare la dima',[j.nota,j.posa,s.macchina,s.nota].filter(Boolean).join(' · '),qty,a.unit,n,packs,val(a.cost),val(total),
      a.seller,a.raw.numero_catalogo||'',webAddress(a.raw.url_prodotto),webAddress(a.raw.istruzioni_posa),webAddress(a.raw.scheda_produttore),
      trials.map(trialLabel).join(' | '),trials.map(v=>webAddress(v.fonte)).join(' | '),a.meta?.data_consultazione||'',a.id]
  })]
}
export function compareDialog(api,items,view){
  if(!items.length)throw Error('Azzera uno dei filtri per confrontare le schede.')
  const {p,m,sel}=api.state(),parts=m.parts.filter(o=>o.t>0)
  const find=id=>parts.find(o=>o.id===id)
  const picked=find(sel),materials=[...new Set(items.flatMap(a=>panelTrials(a).map(v=>v.supporto)))].sort()
  const form=toolDialog(api,'Confronta fissaggi','ixCompare',
    grid(pick('part','Spessore da',picked?.id||'',[['','Valore libero'],...parts.map(o=>[o.id,o.id+' · '+o.name+' · '+fmt(o.t)+' mm'])])+
      num('thickness','Pannello di prova',picked?.t||p.t)+num('qty','Pezzi o kit richiesti',1,'pz')+
      pick('order','Ordine','original',[['original','Come nello Shop'],['price','Costo crescente'],['rest','Residuo decrescente'],['length','Lunghezza crescente']]),4)+
    (materials.length?pick('support','Confronto con le prove del produttore','',[['','Tutte le schede'],...materials.map(s=>[s,'Solo prove su '+s+' allo spessore indicato'])]):'')+
    '<details><summary>Quote in mm · come leggere residuo, fori e costi</summary>'+
    notice('T indica il legno tenero, D il legno duro. Il residuo massimo è lo spessore meno la profondità minima dichiarata. Verifica la geometria della punta sul pezzo reale.')+
    notice('Il trattino indica dati mancanti. Il costo comprende confezioni intere. Se manca il contenuto di una confezione conto un’unità di vendita per pezzo.')+'</details>'+
    '<div data-summary role="status"></div><div class="ix-table" data-records></div>'+
    bar(button('csv','Esporta confronto CSV','primary')+button('close','Chiudi')),
    (cmd,el)=>{
      if(cmd==='close'){api.close();return}
      if(cmd.startsWith('item-')){api.close();view(items[+cmd.slice(5)].id);return}
      const fields=form.elements
      if(cmd==='change'&&el.name==='part'&&el.value)fields.thickness.value=fmt(find(el.value).t)
      if(cmd==='change'&&el.name==='thickness')fields.part.value=''
      const {list,t,qty,support}=render()
      if(cmd==='csv')api.saveFile(' - Fissaggi.csv',encodeCSV(fastenerRows(list.map(v=>v.a),t,qty,support)),'text/csv;charset=utf-8',p.name)
    },{cls:'ix-wide'})
  function render(){
    const fields=form.elements,order=fields.order.value
    const t=numberOf(fields.thickness),qty=numberOf(fields.qty)
    const support=fields.support?.value||''
    const list=items.map((a,i)=>({...compareFixing(a,t,qty),i,trial:support?panelTrials(a,support,t)[0]:null})).filter(v=>!support||v.trial)
    const score=q=>order==='price'?q.total:order==='rest'?q.rest:order==='length'?q.d.lunghezza_mm:null
    if(order!=='original')list.sort((a,b)=>{
      const x=score(a),y=score(b)
      if(!Number.isFinite(x)||!Number.isFinite(y))return Number.isFinite(y)-Number.isFinite(x)
      return order==='rest'?y-x:x-y
    })
    form.querySelector('[data-summary]').innerHTML=notice(list.length+' schede · '+list.filter(o=>o.rest!=null).length+' con profondità minima · '+list.filter(o=>o.total!=null).length+' con prezzo · Apri un codice per la scheda')
    form.querySelector('[data-ix="csv"]').disabled=!list.length
    if(support)form.querySelector('[data-summary]').innerHTML+=notice(list.length?'I fori di prova sono riferimenti del produttore. Verifica le differenze con il campo generale e il fondo disponibile.':'Nessuna prova a questo spessore. Cambia materiale o spessore per consultare altre prove.',!list.length)
    const titles=['Codice e articolo','Filetto','Ø × L','Preforo Ø',...(support?['Prova Ø']:[]),'Prof. min.','Residuo max','Confezioni','Costo']
    const row=({a,d,job,rest,packs,total,flags,trial,i})=>'<tr><td>'+button('item-'+i,a.code,'link')+'<br>'+esc(a.maker+' · '+a.name)+
      (flags.length?'<strong class="ix-warn">'+esc(flags.join(' · '))+'</strong>':'')+'</td>'+
      join([thread(a)||'—',(val(d.diametro_mm)||'—')+' × '+(val(d.lunghezza_mm)||'—'),pilot({job}),...(trial?[val(trial.preforo_mm)+(trial.different?' · fuori intervallo':'')]:[]),
        val(job.profondita_min_mm)||'—',val(rest)||'—',packs+' × '+a.unit,chf(total)],(s,j)=>'<td data-key="'+titles[j+1]+'">'+esc(s)+'</td>')+'</tr>'
    form.querySelector('[data-records]').innerHTML='<table><thead><tr>'+join(titles,col=>'<th scope="col">'+col+'</th>')+'</tr></thead><tbody>'+join(list,row)+'</tbody></table>'
    return {list,t,qty,support}
  }
  render()
}
