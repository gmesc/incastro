import {fmt,franchi,massOf} from './misure.js'
import {esc} from './shop-dati.js'
import {familyCaption,movementText} from './famiglie.js'
import {sawNames} from './seghe.js'
import {priorities} from './assistente.js'
import {observations} from './verifiche.js'

const number=n=>fmt(Math.round(n*100)/100)
const header=(title,p,actions)=>'<div class="head"><div><h1>'+title+'</h1><p>'+familyCaption(p)+'</p></div><div>'+actions+'</div></div>'
const controls=iconAct=>iconAct('settings','Impostazioni','settings','outline mobileOnly')
const stats=(rows,{multi,cell,table})=>table(['Riferimento','Valore'],multi(rows,([k,v])=>'<tr>'+cell(k)+cell(v)+'</tr>'))
export function projectCheckFields(p,{section,field,act}){
  return section('Dimensioni esterne',field('w','Larghezza',p.w)+field('h','Altezza',p.h)+field('d','Profondità',p.d)+
    field('t',p.table?'Spessore struttura':'Spessore pareti',p.t))+
    section('Peso dei grezzi',field('load.rho','Densità',p.load.rho,'','kg/m³')+
      '<p class="note">Le schede Shop hanno precedenza sulla densità generale.</p>')+
    section('Lavorazioni','<div class="project-shortcuts">'+act('toDraw','Tavole dei pannelli','ruler','link')+
      act('toAssist','Confronta le varianti','chart','link')+'</div>')
}
export function projectAnalysis(p,m,layout,ui){
  const {iconAct,act,multi}=ui
  const details=p.table?[
    ['Altezza sotto le fasce',fmt(p.h-p.table.topT-p.table.apron)+' mm'],
    ['Spessore del piano',fmt(p.table.topT)+' mm'],
    ['Sbalzo per lato',fmt(p.table.inset)+' mm']
  ]:[
    ['Luce tra le pareti',fmt(p.w-2*p.t)+' × '+fmt(p.d-2*p.t)+' mm'],
    ['Altezza libera',fmt(p.h-(p.volume.faces-4)*p.t)+' mm']
  ]
  const links={cut:'toCut',model:'toModel',joint:'toJoint'}
  const total=m.parts.reduce((s,o)=>s+massOf(o,p.load),0)
  const data=[...details,['Pannelli',m.parts.length],['Massa dei grezzi',number(total)+' kg'],
    ['Tasselli DOMINO',m.tenons.length],['Coste a 45°',m.parts.reduce((s,o)=>s+(o.mitres?.length||0),0)]]
  return header(p.table?'Analisi del tavolo':'Analisi del volume',p,controls(iconAct)+iconAct('toModel','Torna al modello','cube','outline'))+
    '<div class="card order"><h2>Geometria e materiali</h2>'+stats(data,ui)+'</div>'+
    '<p class="note caveat">Peso prima di smussi e fresature, senza ferramenta. Questo progetto è senza ripiani. Le quote non determinano portata o stabilità.</p>'+
    '<div class="card order checks"><h2>Controlli di costruzione</h2>'+multi(observations(p,m,layout,[]),t=>
      '<div class="review '+(t.alert?'priority':'')+'"><div><b>'+esc(t.head)+'</b><p>'+esc(t.body)+'</p></div>'+
      (links[t.tab]?act(links[t.tab],'Apri','right','link'):'')+'</div>')+'</div>'
}
export function projectRoutingFields(p,{act,section}){
  return section('Fresatrici',act('tools','Utensili e parametri','settings','link')+
    '<p class="note">Configura le frese per la rifilatura separatamente dalle misure dei tasselli.</p>')+
    section('Tracciatura',act('toJoint','Giunti DOMINO','joint','link')+act('toDraw','Tavole quotate','ruler','link'))
}
export function projectRouting(p,m,ui){
  const {act,heading,multi,table,cell,warn}=ui
  const rows=m.parts.filter(o=>m.mortises.some(r=>r.part===o.id))
  return heading('Fresatura',familyCaption(p))+
    '<div class="card order"><h2>Mortase DOMINO</h2><p>In questo progetto non è prevista la scanalatura per una schiena separata.</p>'+
    (m.issues.length?warn(esc(m.issues.join(' '))):'')+
    (rows.length?table(['Pezzo','Pannello','Mortase','Diametri'],multi(rows,o=>{
      const cuts=m.mortises.filter(r=>r.part===o.id)
      return '<tr>'+cell(o.id)+cell(esc(o.name))+cell(cuts.length)+cell([...new Set(cuts.map(r=>fmt(r.d)+' mm'))].join(' · '))+'</tr>'
    })):'<p>Nessuna mortasa prevista. Controlla i giunti e le coste selezionate a 45°.</p>')+
    act('toJoint','Apri la tracciatura','joint','outline')+'</div>'+
    (p.table?'<div class="card order"><h2>Sedi della ferramenta</h2><p>'+movementText(p)+' Le quote di fresatura richiedono la scheda del prodotto.</p>'+
      act('tableShop','Ferramenta per tavoli','fittings','link')+'</div>':'')
}

export function projectComparisonFields(p,{section,field,select,toggle}){
  const r=p.estimate,c=(key,title,unit='CHF')=>field('estimate.'+key,title,r[key],'',unit)
  const choices=Object.entries(priorities).filter(([k])=>k!=='stiff')
  return section('Obiettivo',select('estimate.priority','Priorità',r.priority==='stiff'?'balance':r.priority,choices)+
      '<p class="note">Restano invariati dimensioni esterne, materiali e lati a 45°.</p>')+
    section('Varianti',toggle('estimate.saws','Confronta le seghe',r.saws)+
      toggle('estimate.thickness','Secondo spessore',r.thickness)+(r.thickness?c('altT','Spessore B','mm'):'')+
      (p.table?'<p class="note">Il confronto cambia lo spessore della struttura. Il piano mantiene lo spessore scelto.</p>':''))+
    section('Prezzi di laboratorio',c('bodyPrice','Foglio '+fmt(p.t)+' mm')+(r.thickness?c('altPrice','Foglio B'):'')+
      c('otherPrice','Altri fogli')+c('extras','Extra e accessori')+c('rate','Manodopera','CHF/h')+c('offcut','Recupero da','mm'))
}
const state={ready:'Confrontabile',review:'Da verificare',excluded:'Esclusa'}
const valid=o=>o.status!=='excluded'
const note=o=>o.reason||o.cautions?.join(' ')||''
const label=o=>sawNames[o.q.stock.saw]+' · '+fmt(o.q.t)+' mm'
export const comparisonFoot='Stime di laboratorio. Controlla formati, prezzi e tempi. Inserisci negli extra il costo degli accessori e le operazioni manuali aggiuntive. Il confronto non stima la portata.'
const metrics=o=>[o.sheets,o.parts,o.bevels,o.dowels,number(o.waste),number(o.minutes),number(o.cost)]
const metricLabels=['Fogli','Pezzi','Coste a 45°','DOMINO','Sfrido m²','Minuti','Costo CHF']
export function projectRows(result){
  return [['Variante','Stato','Attuale','Proposta',...metricLabels,'Note'],...result.rows.map(o=>[
    label(o),state[o.status],o.current?'Sì':'',o===result.recommended?'Sì':'',...valid(o)?metrics(o):metricLabels.map(()=>''),note(o)])]
}
export function projectComparison(p,result,ui){
  const {act,iconAct,table,cell,multi,printTools}=ui
  const r=result.recommended
  const actions=controls(iconAct)+printTools(act('comparisonCSV','CSV','download','outline'),'printComparison','Stampa confronto')
  return header('Assistente costruttivo',p,actions)+
    '<div class="card order"><h2>'+(r?'Proposta · '+label(r):'Controlla gli avvisi prima di decidere')+'</h2><p>'+comparisonFoot+'</p>'+
    (p.table&&p.table.top==='solid'?'<p>'+movementText(p)+'</p>':'')+'</div>'+
    '<div class="card alternatives">'+table(['Sega e spessore','Stato','Fogli','Sfrido','Tempo','Costo',''],multi(result.rows,o=>{
      const tag=(o.current?'Attuale · ':'')+(o===r?'Proposta':state[o.status])
      return '<tr>'+cell('<b>'+label(o)+'</b>')+cell(tag)+
        (valid(o)?cell(o.sheets)+cell(number(o.waste)+' m²')+cell(number(o.minutes)+' min')+cell(franchi(o.cost)):'<td colspan="4">'+esc(note(o))+'</td>')+
        cell(act('reviewChoice','Esamina','right','link','data-index="'+o.id+'"'))+'</tr>'
    }))+'</div>'
}
export function projectDetails(o,ui){
  const {act,warn,table,multi,cell}=ui
  return '<div class="decision"><h3>'+label(o)+'</h3><p>'+familyCaption(o.q)+'</p>'+
    (note(o)?warn(esc(note(o))):'')+(valid(o)?stats(metricLabels.map((k,i)=>[k,metrics(o)[i]]),ui)+
      table(['Lavorazione','Quantità','Minuti'],multi(o.tools,t=>'<tr>'+cell(esc(t.name))+cell(t.count+' '+t.unit)+cell(number(t.minutes))+'</tr>'))+
      '<p class="note">'+comparisonFoot+'</p>'+(!o.current?act('applyChoice',o.status==='review'?'Applica con avvisi':'Applica soluzione','check','primary','data-index="'+o.id+'"'):''):'')+'</div>'
}
