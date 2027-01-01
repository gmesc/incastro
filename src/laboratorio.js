import {gripNote,gripLabel,toolsOf} from './prese.js'
import {cutDescription} from './coste.js'
import {movementText} from './famiglie.js'
import {materialSummary,grainSummary} from './finiture.js'
import {fmt,stockOf} from './mobile.js'
import {dominoMode,passNote,backName,backHint} from './schiena.js'
import {inventoryText} from './domino.js'
import {sawText,passText,kerfText,sawNames,sawWork} from './seghe.js'
import {mountPage} from './tavola-sospensione.js'
import {panelPages,pageSVG,projectRows} from './tavole.js'
import {machineSetup} from './impostazioni-domino.js'
import {drawing} from './tavola.js'
import {grooveSection} from './stampa.js'
import {kitInfo,kitLabel,kitInstructions,kitCaution} from './kit-domino.js'
import {kitParts} from './kit3d.js'
import {kitDrawings} from './kit-fascicolo.js'
import {connectorWarning} from './connettori.js'
import {montaggio,assemblyView} from './montaggio.js'
import {icon} from './icons.js'

const esc=s=>String(s).replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const dim=(...v)=>v.map(fmt).join(' × ')
const each=(a,f)=>a.map(f).join('')
const no=i=>String(i+1).padStart(2,'0')
const side={dx:'destra',sx:'sinistra',sotto:'inferiore',sopra:'superiore'}
const go=(id,text)=>`<button class="link" data-go="${id}">${text} ${icon('diagonal',15)}</button>`
const piece=id=>go('part-'+id,id)
const check=(id,text)=>`<label class="task"><input type="checkbox" autocomplete="off" id="${id}"><span>${text}</span></label>`
const zoom=(title,svg)=>`<figure><figcaption>${title}<button class="iconButton" data-zoom title="Ingrandisci disegno" aria-label="Ingrandisci disegno">${icon('fit')}</button></figcaption>${svg}</figure>`
const specs=rows=>`<dl>${each(rows,([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>`
const note=text=>`<p class="notice">${text}</p>`
const entry=(id,code,name,title,meta,body)=>({id,code,name,html:`<article id="${id}" hidden>
  <div class="title"><h2>${title}</h2><p>${meta}</p></div>${body}</article>`})

function sheets(p,layout){
  const s=stockOf(p)
  return layout.sheets.map((sheet,i)=>{
    const {t,w,h,cuts,items}=sheet,trim=s.trim
    const prefix='sheet-'+i
    const {longest,maxStop,maxCross}=sawWork({sheets:[sheet]},s)
    const warnings=[]
    if(p.estimate.rail&&longest>p.estimate.rail)warnings.push('Corsa TSC di '+fmt(longest)+' mm oltre la corsa utile impostata.')
    if(maxStop>p.estimate.fence)warnings.push('Quota DWE di '+fmt(maxStop)+' mm oltre il limite della guida impostato.')
    if(maxCross>p.estimate.cross)warnings.push('Verifica le trasversali DWE fino a '+fmt(maxCross)+' mm prima del taglio.')
    const rows=each(cuts,(c,k)=>{
      const r=c.section
      return `<div class="pass" data-pass="${k}">
        <button title="Mostra taglio sul foglio" data-line="${k}" aria-label="Mostra taglio ${k+1} sul foglio">${no(k)} ${icon('eye',16)}</button>
        ${check(prefix+'-cut-'+k,`<strong>${fmt(c.size)} mm ${c.axis==='x'?'da sinistra':'dall’alto'}</strong>
          <small>Sezione ${dim(r.w,r.h)} · X ${fmt(r.x)} · Y ${fmt(r.y)}</small>
          <small>Corsa ${fmt(c.length)} · ${passText(s,c)}</small>`)}</div>`
    })
    return entry(prefix,no(i),'Foglio · '+fmt(t)+' mm','Foglio '+(i+1)+' di '+layout.sheets.length,
      `${esc(sheet.material)} · ${dim(w,h,t)} mm · ${items.length} pezzi · ${cuts.length} tagli`,
      each(warnings,note)+`<div class="cutgrid"><div>
        ${zoom('Piano di taglio · mm',drawing(sheet,{steps:true}))}
        <p>${sawText(s)} · ${kerfText(s)}. ${items.every(o=>o.grain)?'Vena parallela al lato A.':items.some(o=>o.grain)?'Segui le frecce della vena sui pezzi vincolati.':'Vena libera.'}</p>
        <div class="links">${each(items,o=>go('part-'+o.id,o.id+(o.rotated?' ↻ 90°':'')))}</div>
        </div><div><h3>Sequenza di taglio</h3><p>Misura sul pezzo indicato. X e Y partono dall’angolo in alto a sinistra del foglio lordo. Il solco cade oltre la quota netta.${s.saw==='tsc'?'':' La T indica un taglio trasversale.'}</p>
        ${trim?check(prefix+'-trim',`<strong>Rifila ${fmt(trim)} mm per lato</strong><small>Utile ${dim(w-2*trim,h-2*trim)} mm · ${sawNames[s.saw==='mixed'?'tsc':s.saw]+' · '+fmt(s.kerf)+' mm'}</small>`):''}
        ${rows||'<p>Nessun altro taglio sul formato utile.</p>'}
      </div></div>`)
  })
}

function panels(p,m,layout){
  const list=each(m.parts,o=>`<button class="summary" data-go="part-${o.id}"><b>${o.id}</b><span>${o.name}${o.mitres?.length?'<small>Coste a 45° · '+o.mitres.length+'</small>':''}${o.offer||o.tint||o.mat&&o.mat!==p.mat?'<small>'+esc(o.material)+'</small>':''}${o.finishNote?'<small>'+esc(o.finishNote)+'</small>':''}</span><strong>${dim(o.a,o.b,o.t)}</strong>${icon('diagonal',16)}</button>`)
  const overview=entry('summary','Σ','Distinta','Distinta · '+m.parts.length+' pannelli',
    `${esc(materialSummary(m))} · A × B × spessore in mm · ${grainSummary(m)}`,
    `<p>Seleziona un pannello per aprire la tavola quotata e le sue lavorazioni. Misure nette, senza maggiorazioni per bordi e finiture.</p>${m.tableHardware?note(esc(movementText(p)))+each(m.tableHardware,r=>check('part-accessory-'+r.id,esc(r.name)+' · '+r.qty+' pz')):''}${each(m.hardwareWarnings,w=>note(esc(w)))}${list}`)
  const mount=m.mount?mountPage(p,m):null
  const suspension=mount?[entry('mount','↥','Posa del pensile',mount.face.label,'Quote in mm · Vista di posa',
    `<div class="links">${each(m.parts.filter(o=>['side','cleat','back'].includes(o.role)),o=>piece(o.id))}</div>
     ${check('mount-checked','Verificate le quote con la ferramenta e la parete effettive')}
     ${zoom(mount.face.label,pageSVG(mount))}`)]:[]
  return [overview,...m.parts.map(o=>{
    const n=layout.sheets.findIndex(s=>s.items.some(q=>q.id===o.id))
    const pos=layout.sheets[n].items.find(q=>q.id===o.id)
    const list=panelPages(p,m,o)
    const rows=list.flatMap(page=>page.groups)
    const links=go('sheet-'+n,'Foglio '+(n+1)+(pos.rotated?' · 90°':''))+
      (mount&&['side','cleat','back'].includes(o.role)?go('mount','Posa del pensile'):'')+
      (o.groove?go('groove-'+o.id,'Cava S1'):'')+
      (o.routes?.length?go((o.groove?'routes-':'groove-')+o.id,'Fresature locali'):'')+
      (o.recess?go('grip-'+o.id,'Presa fresata'):'')+
      each(rows,r=>go(r.code,r.code+' · '+r.other))
    return entry('part-'+o.id,o.id,o.name,o.id+' · '+o.name,
      `${o.blank?'Taglio '+dim(o.blank.a,o.blank.b)+' mm · Finito ':''}A × B × s · ${dim(o.a,o.b,o.t)} mm · ${esc(o.material)} · ${o.grain?'Vena su A':'Vena libera'}${o.finishNote?' · '+esc(o.finishNote):''}`,
      `<div class="links">${links}</div>
       ${check('part-done-'+o.id,'Verificati formato, verso e sigla '+o.id)}
       ${o.mitres?.length?check('part-angle-'+o.id,esc(cutDescription(o))):''}
       ${list.some(q=>q.holes||q.locks)?check('hardware-'+o.id,'Verificate le lavorazioni della ferramenta sulla tavola di '+o.id):''}
       ${each(list,q=>zoom(q.face.label+' · '+q.number+' / '+q.total,pageSVG(q)))}`)
  }),...suspension]
}

function grips(p,m){
  return m.parts.filter(o=>o.recess).map(o=>{
    const r=o.recess,pair=o.drawer&&m.parts.find(a=>a!==o&&a.recess&&a.drawer===o.drawer)
    const page=panelPages(p,m,o).find(a=>a.grip)
    return entry('grip-'+o.id,o.id,gripLabel(r),o.id+' · '+gripLabel(r),
      esc(gripNote(r)),(o.recessNote?note(esc(o.recessNote)):'')+
      specs([['Riferimento',esc(toolsOf(r).map(t=>t.title).join(' + '))],['Spessore del pezzo',fmt(o.t)+' mm'],
        ['Lavorazione',r.through?'Passante':'Residuo '+fmt(o.t-r.depth)+' mm']])+
      '<div class="links">'+piece(o.id)+(pair?go('grip-'+pair.id,'In coppia con '+pair.id):'')+'</div>'+
      check('trial-'+o.id,'Verificati sul provino profilo, accesso delle dita e materiale residuo')+
      check('route-grip-'+o.id,pair?'Controllato il passaggio attraverso i due frontali montati':'Controllati lato di presa, fughe e ingombri della ferramenta')+
      zoom('Profilo finito · '+o.id,pageSVG(page)))
  })
}
function grooves(p,m){
  const g=m.groove
  const local=m.parts.filter(o=>o.routes?.length).map(o=>entry((o.groove?'routes-':'groove-')+o.id,o.id,o.name+' · Sedi locali',o.id+' · Sedi locali',
    'Da sinistra sui ripiani o dal basso sui montanti · Quote in mm',
    each(panelPages(p,m,o).filter(page=>page.routes),page=>zoom(page.face.label,pageSVG(page)))+
    check('routes-'+o.id,'Verifica arresti, profondità e inserimento su scarto.')+go('part-'+o.id,'Tavola '+o.id)))
  if(!g&&local.length)return local
  if(m.smart)return [entry('no-groove','S','Schiene smart','Schiene per gruppi',
    backName(p),'Controlla gli appoggi di ogni pannello prima di chiudere la cassa.')]
  if(p.family)return [entry('no-groove','—','Lavorazioni','Fresatura dei pannelli','Nessuna cava per la schiena.',
    '<p>Controlla le eventuali mortase nella fase DOMINO e le coste a 45° nelle schede dei pannelli.</p>'+
    (p.table?'<p>Verifica sulle schede della ferramenta le quote per sedi, clip e fissaggi prima di fresare.</p>':''))]
  if(dominoMode(p.backMode))return [entry('no-groove','S1','Giunti DOMINO','Schiena S1 · '+backName(p),
    backHint(p.backMode),'<p>'+passNote(p,m.joints.find(j=>j.face==='S1')?.profile)+'</p>'+go('part-S1','Tavola S1'))]
  if(!g)return [entry('no-groove','—','Nessuna cava',p.back?'Schiena applicata':'Schiena assente',
    'Il progetto non prevede fresature per la schiena.',`<p>Per aggiungerle modifica la schiena in Officina → Fresatura e genera di nuovo l’HTML.</p>`)]
  return local.concat(m.parts.filter(o=>o.groove).map(o=>{
    const g=o.channel||m.groove
    const face=side[o.groove.face],end=g.offset+g.width
    return entry('groove-'+o.id,o.id,o.name,o.id+' · '+o.name,
      `OF 1400 · Faccia ${face} · Cava passante su tutta A · Quote in mm`,
      specs([['Lunghezza',fmt(o.groove.length)],['Larghezza',fmt(g.width)],['Profondità',fmt(g.depth)],['Fresa Ø',fmt(g.bit)],
        ['Bordi dal retro',fmt(g.offset)+' – '+fmt(end)],['Asse dal retro',fmt(g.offset+g.width/2)],['Residuo',fmt(o.t-g.depth)],['Gioco su spessore',fmt(g.clearance)]])+
      (g.depth>p.t/2||g.offset<g.depth?note('Verifica il materiale residuo sotto e dietro la cava prima di procedere.'):'')+
      `<p>${g.bit<g.width?'La cava finita supera il diametro della fresa di '+fmt(g.width-g.bit)+' mm. ':''}Verifica su scarto la guida e l’inserimento di S1 da ${fmt(p.back)} mm. Le quote descrivono la cava finita.</p>
       ${check('route-'+o.id,`<strong>${o.id} · Cava sulla faccia ${face} verificata</strong>`)}
       ${zoom('Sezione di riferimento · fondo B1',grooveSection(p,m))}
       <div class="links">${go('part-'+o.id,'Tavola '+o.id)}${go('part-S1','Schiena S1')}</div>`)
  }))
}

function lockPages(m,drawings){
  const plan=m.connectors
  if(!plan)return []
  const pages=plan.groups.map(g=>{
    const kit=kitInfo(plan,g),items=kitParts(kit)
    return entry(g.id,g.id,kit.name,kitLabel(kit),items.length+' componenti · Prova a secco',
      zoom('Esploso · '+kit.name,drawings.ref(kit))+
      '<ol class="kit-key">'+each(items,o=>'<li>'+esc(o.label)+' · '+o.hole+'</li>')+'</ol>'+
      '<h3>Montaggio</h3><ol>'+each(kitInstructions(kit),t=>'<li>'+esc(t)+'</li>')+'</ol>'+
      (kit.estimated?note('Fondo indicativo nel modello. Verifica la battuta D8 sul provino.'):'')+
      '<div class="links">'+each(g.members,piece)+'</div>'+
      check('kit-check-'+g.id,'Accessi e accoppiamento verificati · '+g.id)+note(kitCaution))
  })
  if(plan.missing.length)pages.unshift(entry('K-missing','K','Da collocare','Kit senza posizione','Lavorazioni incomplete',
    each(plan.missing,item=>note(esc(connectorWarning(item))))))
  return pages
}

function domino(p,m){
  if(!m.joints.length&&(m.connectors?.groups.length||m.connectors?.missing.length))return []
  if(!m.joints.length&&p.method!=='none')return [entry('no-domino','—','Nessun giunto','Nessuna mortasa prevista',
    'Le coste a 45° sono escluse dai giunti a squadra.',each(m.alerts,note)+'<p>Verifica le giunzioni sulle tavole dei pannelli e nella prova a secco.</p>')]
  if(!m.joints.length)return [entry('no-domino','—','Nessun giunto','DOMINO disattivato','Il progetto non prevede tracciature DOMINO.','<p>Per aggiungerle imposta i giunti in Officina → Giunti DOMINO e genera di nuovo l’HTML.</p>')]
  const groups=m.joints.map(()=>[])
  for(const part of m.parts)for(const row of projectRows(part,m))groups[row.joint].push({...row,part})
  function surface(row){
    const {part,face,at,from,depth,stop,centers,label}=row
    const setup=machineSetup(row,part,p.domino?.locating)
    const axis=fmt(at)+(from==='basso'?' dal basso':from==='fronte'?' dal fronte':' da sinistra')
    return `<section class="surface"><h3>${piece(part.id)} ${label}</h3><p>${part.name} · ${dim(part.a,part.b,part.t)}</p>
      ${specs([[face?(row.swap?'Asse B':'Asse A'):'Asse C',axis],['Scavo',fmt(depth)],['Battuta',row.through?'Passante':fmt(stop)]])}
      <p><b>${esc(setup.tool)}</b> · ${esc(setup.plunge)}<br>${esc(setup.support)}</p>
      <div class="markhead"><span>${row.swap?'A':'B'} · ${row.start}</span><span>Riferimento e larghezza</span></div>
      ${centers.map((c,i)=>check('pocket-'+part.id+'-'+c.id,`<b>${fmt(c.z)}</b><span>${esc(setup.centers[i].position)} · ${esc(setup.centers[i].fit)} · ${fmt(c.width)} mm</span>`)).join('')}
    </section>`
  }
  return m.joints.map((j,i)=>{
    const code='G'+(i+1)
    const rows=groups[i].sort((a,b)=>Number(a.face)-Number(b.face))
    const {edgeDepth,faceDepth,through}=j.profile
    const split=through?'Schiena passante':(edgeDepth===faceDepth?'Tassello centrato':'Tassello decentrato')+' · Costa '+fmt(edgeDepth)+' mm · Faccia '+fmt(faceDepth)+' mm'
    return entry(code,code,j.edge+' / '+j.face,code+' · '+j.edge+' ↔ '+j.face,
      `DOMINO ${j.profile.machine==='xl'?'DF 700 XL':'DF 500'} · ${j.marks.length} tasselli da ${j.profile.label} · Fresa Ø ${j.profile.d} · Quote in mm`,
      each(m.alerts,t=>note(esc(t)))+
      (j.profile.through?note(passNote(p,j.profile)):'')+
      (j.paired?note(`File opposte sfalsate su ${j.face}. Segui i centri di ${code} per questa coppia.`):'')+
      `<div class="pair">${each(rows,surface)}</div>
       <p><b>${split}</b><br>Impronta su ${j.face} da ${fmt(j.lo)} a ${fmt(j.hi)} mm ${rows[1].from==='basso'?'dal basso':rows[1].from==='fronte'?'dal fronte':'da sinistra'}. Residuo in faccia ${fmt(j.profile.skin)} mm · Spalla minima in costa ${fmt(j.profile.cheek)} mm.</p>
       <p>Misura ogni centro dall’origine indicata, senza sommare le quote. A e B sono gli assi sulla faccia, C quello sullo spessore della costa. L’apertura è la lunghezza dell’asola.</p>
       <p><b>Battuta</b> indica la regolazione della macchina. <b>Scavo</b> indica la profondità effettiva. ${j.profile.d===4&&!j.profile.through?'Il progetto prevede la fresa corta D 4-NL 11 per il 4 × 20. ':''}Controlla i riferimenti sul manuale e su uno scarto.</p>
       <h3>Totale del progetto</h3><p>${m.joints.length} giunti · ${m.mortises.length} mortase · ${m.tenons.length} tasselli (${inventoryText(m.inventory)})</p>`)
  })
}

function assembly(p,m){
  const steps=montaggio(p,m)
  return steps.map(({title,text,parts,links,sanding,mount,kits=[]},i)=>entry('step-'+i,no(i),title,title,
    `Passo ${i+1} di ${steps.length} · ${sanding?'Levigatura · ETS 125':parts.includes('Z1')?'Zoccolo in pianta':parts.some(id=>/^(A|CF)/.test(id))?'Vista frontale':'Fronte senza ante'}`,
    `<p class="instruction">${text}</p><div class="links">${mount?go('mount','Tavola di posa'):''}${each(parts,piece)}${each(links,g=>go(g,g))}${each(kits,k=>go(k.id,k.id+' · Montaggio'))}</div>
     ${sanding?`<div class="sanding">${each(m.parts,o=>check('sand-'+o.id,o.id+' · '+o.name))}</div>`:check('built-'+i,'Passo '+(i+1)+' completato')}
     ${sanding?'':zoom(parts.length?'In blu · '+parts.join(', ')+(links.length?' · DOMINO in arancio, proiezione dei centri':'')+(kits.length?' · Serraggi K in azzurro':''):'Ingombro del mobile',assemblyView(p,m,parts,links,kits))}`))
}

// Identificatore locale della revisione. Le copie esportate ricevono un ID
// indipendente e portano con sé le sole spunte e note del fascicolo.
function revision(p){
  let n=2166136261
  for(const c of JSON.stringify(p))n=Math.imul(n^c.charCodeAt(0),16777619)
  return (n>>>0).toString(36).toUpperCase()
}
export function laboratorio(p,m,layout,assets,fonts){
  if(m.issues.length||layout.unplaced.length||m.hardwareIssues.length||m.recessIssues?.length)throw Error('Fascicolo incompleto')
  const drawings=kitDrawings()
  const sections=[
    ['Taglio',sheets(p,layout)],['Pannelli',panels(p,m,layout)],
    ['Fresatura',[...grips(p,m),...grooves(p,m)]],['DOMINO',[...domino(p,m),...lockPages(m,drawings)]],['Assemblaggio',assembly(p,m)]
  ]
  const jobs=m.parts.flatMap(o=>o.operations?panelPages(p,m,o).filter(a=>a.detail).map(a=>
    entry('detail-'+o.id+'-'+a.number,o.id,a.face.label,o.id+' · '+a.face.label,esc(a.detail.op.note),
      piece(o.id)+check('work-'+o.id+'-'+a.number,'Controllati riferimenti, utensile e montaggio sul campione')+zoom(a.face.label,pageSVG(a)))):[])
  if(jobs.length){
    const cuts=sections[2][1].filter(o=>o.id!=='no-groove')
    sections[2][1]=[...jobs,...cuts]
  }
  const rev=revision(p)
  return `<!doctype html><html lang="it"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src '${assets.integrity||'none'}'; base-uri 'none'; style-src 'unsafe-inline'; font-src data:">
    <title>${esc(p.name)} · Laboratorio Incastro</title>
    <style>/* ${assets.license} */${fonts}${assets.css}</style></head>
    <body data-rev="${rev}" data-record="">${drawings.definitions()}
    <header><div class="identity"><h1>Laboratorio <span> / </span><b id="project">${esc(p.name)}</b></h1>
    <small>${dim(p.w,p.h,p.d)} mm · ${esc(materialSummary(m))} · Rif. ${rev}</small></div>
    <div class="progress"><output id="count" aria-label="Operazioni completate"></output><progress aria-label="Avanzamento"></progress></div>
    <button id="notes" class="iconButton" title="Appunti di laboratorio" aria-label="Appunti di laboratorio">${icon('edit')}</button>
    <button id="save">${icon('download')}<span>Scarica HTML</span></button></header>
    <nav aria-label="Fasi di lavoro">${each(sections,([name],i)=>`<button data-phase="${i}"><b>${no(i)}</b>${name}<small></small></button>`)}</nav>
    <main><aside aria-label="Indice delle schede">
      ${each(sections,([name,entries],i)=>`<div class="index" hidden><select aria-label="${name}">${each(entries,e=>`<option value="${e.id}">${e.code} · ${e.name}</option>`)}</select>
        <div class="items">${each(entries,e=>`<button data-card="${e.id}" data-group="${i}"><b>${e.code}</b><span>${e.name}</span><small></small></button>`)}</div></div>`)}
    </aside>
    <div id="details">${each(sections,([,entries])=>each(entries,e=>e.html))}</div></main>
    <footer><span id="status" role="status"></span><button id="todo">Prima da fare ${icon('next')}</button>
      <button id="prev" class="iconButton" title="Scheda precedente" aria-label="Scheda precedente">${icon('right')}</button><span id="position"></span>
      <button id="next" class="iconButton" title="Scheda successiva" aria-label="Scheda successiva">${icon('right')}</button></footer>
    <dialog id="memo"><form method="dialog"><h2>Appunti di laboratorio</h2><button class="iconButton" title="Chiudi" aria-label="Chiudi">${icon('close')}</button></form>
    <textarea id="text" placeholder="Aggiungi misure di controllo e osservazioni…" aria-label="Note del progetto"></textarea>
    <p>Gli appunti e le spunte restano in questo browser se la memoria locale è disponibile. Scarica una copia HTML aggiornata prima di cambiare dispositivo.</p>
    <p>Quote nominali in millimetri. I disegni sono fuori scala. Verifica fori e scassi con la ferramenta reale. Fissaggi e finiture vanno definiti separatamente.</p>
    </dialog>
    <dialog id="large"><form method="dialog"><h2>Disegno · mm</h2><button class="iconButton" title="Chiudi" aria-label="Chiudi">${icon('close')}</button></form><div></div></dialog>
    <noscript>Apri questo HTML in un browser con JavaScript attivo.</noscript>
    <script>${assets.script}</script></body></html>`
}
