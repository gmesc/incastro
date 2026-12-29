import {openerKey,openers,openerUnit,boreSize} from './aperture.js'
import {fittingTypes,fittingName} from './inventario-ferramenta.js'
import {jigFor,templatesFor} from './dime-ferramenta.js'
import {connectorKind,fastenerInfo,family,useFor,panelTrials,trialLabel} from './fissaggi.js'
import {toneName} from './finiture.js'
import {fmt} from './misure.js'
import {icon} from './icons.js'
import {boardOptions,swatch} from './materiali.js'
import {groups,esc,chf,webAddress} from './shop-dati.js'
import {cupPattern,firstScrew,targetName,orderQty,bayNumber,canDraft} from './shop-progetto.js'

export const join=(list,render)=>list.map(render).join('')
export const button=(cmd,name,symbol='',cls='outline',attr='')=>`<button type="button" data-sh="${cmd}" class="${cls}" ${attr}>${symbol?icon(symbol,17):''}${name}</button>`
export const options=(values,selected)=>join(values,([value,label])=>`<option value="${esc(value)}" ${value===selected?'selected':''}>${esc(label)}</option>`)
export const pieceFormat=r=>[r.w,r.h,r.t].map(fmt).join(' × ')+' mm'
const shortUnit=a=>a.unit.replace(/\s*\(.*$/,'').replace(/^1 /,'')
const title={
  dimensioni:'Dimensioni',estensione_o_apertura:'Estensione e apertura',specifiche_tecniche:'Specifiche tecniche',
  lavorazioni_montaggio:'Fori, scassi e montaggio',info_aggiuntive:'Altre caratteristiche',prezzo_al_m2:'Prezzo al m²',
  codice_produttore_mpn:'Codice produttore (MPN)',url_prodotto:'Pagina del prodotto',id:'ID articolo',
  prezzo:'Prezzo',con_iva_chf:'IVA inclusa (CHF)',senza_iva_chf:'IVA esclusa (CHF)',colore_hex:'Colore HEX'
}
const human=s=>Object.hasOwn(title,s)?title[s]:(s[0]?.toUpperCase()||'')+s.slice(1).replaceAll('_',' ').replaceAll(/\bchf\b/g,'CHF').replaceAll(/\biva\b/g,'IVA').replaceAll(/\bm2\b/g,'m²').replaceAll(/\bm3\b/g,'m³')
function value(v,k=''){
  if(v==null||v==='')return '<span class="sh-muted">Non indicato</span>'
  if(Array.isArray(v))return '<ul>'+join(v,i=>'<li>'+value(i)+'</li>')+'</ul>'
  if(typeof v==='object')return dict(v)
  if(typeof v==='boolean')return v?'Sì':'No'
  if(typeof v==='number')return k.endsWith('_chf')?chf(v):esc(String(v).replace('.',','))
  const href=/^https?:\/\//i.test(v)?webAddress(v):''
  return href?`<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(v)}</a>`:esc(v)
}
const dict=o=>`<dl class="sh-spec">${join(Object.entries(o),([k,v])=>`<div><dt>${esc(human(k))}</dt><dd>${value(v,k)}</dd></div>`)}</dl>`
function sketch(a){
  const w=a.raw.lavorazioni_montaggio||{},d=a.raw.dimensioni||{},pattern=cupPattern(a),first=firstScrew(a)
  let svg='',note=''
  if(a.kind==='hinge'&&pattern){
    const cup=w.foro_tazza_diametro_mm||d.diametro_scodellino_mm
    if(!(Number.isFinite(cup)&&cup>0&&pattern.pitch>cup&&pattern.offset<cup))return ''
    const r=53*cup/pattern.pitch,x=102+106*pattern.offset/pattern.pitch
    svg=`<circle cx="102" cy="79" r="${r}" fill="#fff"/><path d="M102 12v129M36 79h132M${x} 14v130" stroke-dasharray="4 4" opacity=".56"/>
      <circle cx="${x}" cy="26" r="5" fill="currentColor"/><circle cx="${x}" cy="132" r="5" fill="currentColor"/>
      <path d="M${x+7} 26H233m-5 -5v116m5 -5H${x+7}M102 86v14m0 -5H${x}m0 -9v14"/>
      <text x="237" y="83">${fmt(pattern.pitch)} mm</text><text x="${x+9}" y="103">${fmt(pattern.offset)} mm</text><text x="102" y="71" text-anchor="middle">Ø ${fmt(cup)}</text>`
    note='Interasse e scarto rispetto al centro tazza. Verifica il verso sulla dima del produttore.'
  }else if(a.kind==='guide'&&first&&first<1000){
    svg=`<path d="M28 18v112M28 42h254m0 34H28" /><path d="M108 24v100M42 59h212" stroke-dasharray="4 4" opacity=".52"/>
      <circle cx="108" cy="59" r="5" fill="currentColor"/><path d="M24 100h88M28 94v12m80 -12v12"/>
      <text x="68" y="118" text-anchor="middle">${fmt(first)} mm</text><text x="32" y="29">Fronte</text><text x="119" y="65">Prima vite</text>`
    note='Dal bordo anteriore del fianco. Gli altri centri vanno verificati sulla scheda del modello.'
  }
  return svg?`<figure class="sh-sketch"><svg viewBox="0 0 310 153" role="img" aria-label="Schema indicativo, quote in mm" stroke="currentColor" stroke-width="1.4" fill="none">${svg}</svg><figcaption>${note} Schema illustrativo, fuori scala.</figcaption></figure>`:''
}
export function specs(a){
  const main=['lavorazioni_montaggio','incasso','dimensioni','dimensioni_pannello_intero_mm','info_aggiuntive','specifiche_tecniche','estensione_o_apertura','prezzo_al_m2','prezzo']
  const trials=panelTrials(a)
  const basic=Object.fromEntries(Object.entries(a.raw).filter(([k])=>!main.includes(k)&&!['profilo_incastro','profilo_da_verificare','note_ferramenta'].includes(k)&&(!trials.length||k!=='prove_su_pannello')))
  const section=(title,html,open=false)=>`<details class="sh-specs" ${open?'open':''}><summary>${esc(title)}</summary>${html}</details>`
  const profile=a.raw.profilo_incastro
  const jigs=profile?templatesFor(profile).map(k=>{
    const d=jigFor(profile,k)
    const t=d.cut?(d.cut.w?fmt(d.cut.w)+' × '+fmt(d.cut.h)+' mm · X '+fmt(d.cut.x)+' · Y '+fmt(d.cut.y):'Assente'):
      ('Ø '+fmt(d.diameter)+(d.depth?' × '+fmt(d.depth):'')+' mm · '+(d.points.length?d.points.map(pt=>pt.map(fmt).join('/')).join(' · '):d.auto?d.quantity+' automatici':'Nessun centro'))
    return '<p><b>'+esc(d.title)+'</b> · '+esc(t)+'</p>'
  }).join(''):''
  return (profile?section('Dime dello Shop · '+fittingName(profile),jigs+(a.raw.note_ferramenta?'<p>'+esc(a.raw.note_ferramenta)+'</p>':''),true):'')+
    join(main.filter(k=>Object.hasOwn(a.raw,k)),k=>section((profile&&['lavorazioni_montaggio','dimensioni','specifiche_tecniche'].includes(k)?'Scheda di origine · ':'')+human(k),(k==='lavorazioni_montaggio'?sketch(a):'')+value(a.raw[k],k),['lavorazioni_montaggio','dimensioni','dimensioni_pannello_intero_mm','info_aggiuntive'].includes(k)))+
    (trials.length?section('Prove del produttore sul pannello',join(trials,v=>'<p>'+esc(trialLabel(v))+(webAddress(v.fonte)?' · <a href="'+esc(webAddress(v.fonte))+'" target="_blank" rel="noopener noreferrer">Fonte</a>':'')+'</p>')+'<p>Risultati indicativi. Non sostituiscono la dima e la prova sul materiale effettivo.</p>'):'' )+
    section('Identificazione e fornitore',dict(basic),a.kind==='board')+(Object.keys(a.meta).length?section('Fonte e informazioni del catalogo',dict(a.meta)):'')
}
import {tableKey} from './famiglie.js'
const marks={frameFix:'fittings',topFix:'technical',plankJoin:'joint',tableFoot:'settings',appliance:'kitchen',sink:'groove',tap:'settings',hood:'kitchen',woodScrew:'joint',machineScrew:'settings',hinge:'joint',opener:'doors',guide:'width',hanger:'technical',rail:'groove',peg:'box',connector:'joint',pin:'layers',flap:'doors',other:'settings'}
export const articleRow=(a,id)=>{
  const used=a.used?.length
  const variants=used&&a.mat==='mdf'&&!a.generic?[...new Set(a.used.map(r=>r.tint))]:[]
  const tint=variants.length===1?variants[0]:a.tint
  const tones=variants.some(Boolean)?' · '+variants.map(c=>toneName(c)).join(', '):''
  return `<button type="button" class="sh-row" data-article="${esc(a.id)}" aria-pressed="${id===a.id}">
    ${a.kind==='board'?swatch(a.mat,tint):'<i class="sh-symbol">'+icon(marks[a.kind],22)+'</i>'}
    <span class="sh-caption"><small>${used?'<em>In uso</em> ':''}${esc(a.maker)}${a.seller?' · '+esc(a.seller):''}</small>
    <strong>${esc(a.name+tones)}</strong></span><span class="sh-price">${a.generic?'Generico':chf(a.cost)}<small>${a.kind==='board'&&a.t?fmt(a.t)+' mm · ':''}${esc(shortUnit(a))}</small></span>
    </button>`
}
export const useSection=(a,m)=>a.used?.length?`<div class="sh-uses"><h3>In uso nel modello</h3>
  <div>${join(a.used,r=>`<span>${r.unitId?esc(r.label+(a.kind==='board'?'':' × '+r.qty)):a.kind==='board'?button('piece',esc(r.label+(r.mat==='mdf'&&r.tint?' · '+toneName(r.tint):'')),'','link','data-target="'+r.target+'" title="'+esc(targetName(m,r.target))+'"'):esc(r.label)+' × '+r.qty}
    ${r.unitId?'<small>nel modulo</small>':r.device?'<small>da incasso</small>':r.requirement?'<small>da progetto</small>':r.profile?'<small>da profilo</small>':a.generic?'':button('unlink', '', 'close','sh-remove','data-target="'+r.target+'" aria-label="Scollega da '+esc(r.label)+'" title="Scollega da '+esc(r.label)+'"')}</span>`)}</div></div>`:''
const orderFields=(a,p,m,bay,chosen)=>{
  const product=openerKey(a.id),model=openers[product]
  if(model&&a.kind==='opener')return '<div class="sh-order"><b>'+esc(boreSize(model))+' · '+esc(openerUnit(model))+'</b>'+
    '<p>'+esc(model.hinge)+'. '+esc(model.plate)+'.</p>'+button('push','Prova sull’anta','doors','primary')+
    '<p>La quantità e gli accessori si aggiornano con le ante. Cambia o rimuovi una posa per aggiornare gli acquisti.</p></div>'
  const table=tableKey(a.id)
  if(table&&table!=='inserto')return '<div class="sh-order"><p>Voce generica senza prezzo. I pezzi proposti dipendono dal progetto. Verifica misure e accessori prima dell’acquisto.</p>'+
    (p.family==='table'&&a.match.ok&&!a.used?.length?button('tableSpec','Usa nel tavolo','plus','primary'):'')+'</div>'
  const board=a.kind==='board'
  const bayBased=['hinge','guide','flap'].includes(a.kind)
  const fallback=board?m.parts[0].id:bayBased?'vano'+(bay+1):'mobile'
  const targets=bayBased?p.bays.map((b,i)=>['vano'+(i+1),'Vano '+(i+1)]):[['mobile','Mobile intero']]
  const target=chosen||a.used?.find(r=>!r.device&&!r.unitId)?.target||((board||bayBased)&&a.match.targets[0])||a.match.possible?.[0]||fallback
  const i=bayBased?bayNumber(target):bay
  const current=a.used?.find(o=>o.target===target)
  return `<div class="sh-order">
    <div class="sh-fields"><label>${board?'Pannello':'Destinazione'}<select id="shTarget">${board?boardOptions(m,target):options(targets,target)}</select></label>
    ${board?'':`<label>Unità di vendita<input id="shQty" type="number" min="1" max="100000" step="1" value="${current?.qty??orderQty(a,p,m,target)}"></label>`}
    ${button(board?'apply':'attach',board?'Assegna…':current&&!current.profile?'Aggiorna quantità':'Aggiungi al modello','plus','primary')}
    </div>
    ${board?'':`<p>${esc(a.unit)} <strong id="shSubtotal"></strong></p>
      <p>Aggiungi l’articolo agli acquisti. Il 3D usa le sedi già previste nel modello. Per cambiare le lavorazioni usa l’editor.</p>
      ${canDraft(a,p,i)?button('editor','Proponi la posa nel modello','edit','link'):['hinge','guide','rail','hanger'].includes(a.kind)?button('configure','Configura la posa','edit','link'):''}`}
    </div>`
}
function mounting(a){
  if(!a.links?.length)return ''
  return join(a.links,r=>{
    const n=r.places.length
    const total=r.places.reduce((sum,place)=>sum+place.holes.length+(place.wall||0),0)
    return `<div class="sh-mounted">
      <div><strong>${esc(r.label)}</strong> · ${n?fmt(n)+(n===1?' posizione':' posizioni')+(total?' · '+total+' centri':'')+(r.active?'':' · alternativa'):r.profile?'Solo profilo':'Solo in distinta'}</div>
      ${n?button('mount','Vedi sul mobile','cube','outline','data-target="'+esc(r.target)+'"'):''}
      ${r.reason||r.note?'<p>'+esc(r.reason||r.note)+'</p>':''}</div>`
  })
}
export function detail(a,{m,p,bay,kitchenSelected},chosen){
  const board=a.kind==='board',editable=!a.generic&&!a.missing
  const href=webAddress(a.raw.url_prodotto)
  return `<div class="sh-info"><div class="sh-kicker">${esc(groups[a.kind])} · ${esc(a.maker)}</div>
    <h2 tabindex="-1">${esc(a.name)}</h2>
    <div class="sh-code">${a.code?esc(a.code):''}${a.seller?' · '+esc(a.seller):''}${href?` <a href="${esc(href)}" target="_blank" rel="noopener noreferrer">Prodotto ${icon('diagonal',14)}</a>`:''}${a.raw.lavorazioni_montaggio?button('holes','Fori e montaggio','down','link'):''}</div>
    ${editable&&Object.hasOwn(fittingTypes,a.kind)?'<div class="sh-tech">'+button('fittingEdit','Editor ferramenta','edit')+'<span>'+(a.raw.profilo_incastro?(a.raw.profilo_da_verificare?'Dima da verificare':'Dima controllata'):'Completa la dima di foratura')+'</span></div>':''}
    <div class="sh-figure"><div id="sh3d"></div>
      <div class="sh-orbit">${button('spinLeft','↶','','','aria-label="Ruota a sinistra"')+button('spinRight','↷','','','aria-label="Ruota a destra"')+button('reset3d','','reset','','aria-label="Ripristina vista"')}</div>
      <small><span data-variant>${board?'Campione indicativo':'Forma semplificata'}</span> · trascina per ruotare</small></div>
    ${a.generic?'':`<div class="sh-cost"><b>${chf(a.cost)}</b> / ${esc(shortUnit(a))} ${board?' · '+pieceFormat(a)+' · '+chf(a.total)+' / foglio':''}</div>`}
    <p class="sh-match ${a.match.ok?'ok':''}">${icon(a.match.ok?'check':'warning')}<span>${esc(a.match.reason)}</span></p>
    ${kitchenSelected&&editable&&['appliance','sink','tap','hood'].includes(a.kind)&&a.raw.categoria_incastro?button('kitchen','Usa in cucina','kitchen','primary'):''}
    ${editable&&connectorKind(a)?fitSummary(a,p):''}
    ${mounting(a)}
    ${editable&&!(p.family&&['hinge','guide','flap','rail','hanger'].includes(a.kind))&&(!a.raw.categoria_incastro||!['appliance','sink','tap','hood'].includes(a.kind))?orderFields(a,p,m,bay,chosen):''}
    ${useSection(a,m)}
    ${editable?specs(a):a.missing?'<p>I dati di acquisto del progetto rimangono disponibili. Per rivedere la scheda completa, reimporta l’articolo.</p>':''}
    ${editable?'<div class="sh-actions">'+button('edit',Object.hasOwn(fittingTypes,a.kind)?'Scheda JSON':'Modifica scheda','edit','link')+button('remove','Rimuovi dallo Shop','minus','link sh-delete')+'</div>':''}
    </div>`
}

function fitSummary(a,p){
  const f=fastenerInfo(a,p.t)
  return `<div class="sh-fitting"><b>${esc(f.items.join(' · '))}</b><p>${esc(useFor[family(a)])}</p>${join(f.notes,x=>'<p>'+esc(x)+'</p>')}<div data-mates></div><div data-units></div>${family(a)==='insert'?button('seats','Posiziona sul pannello','technical','outline'):''}</div>`
}
