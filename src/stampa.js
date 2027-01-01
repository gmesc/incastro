import {backSeats} from './cave.js'
import {plinthSummary} from './rinforzi.js'
import {cutLabel} from './bordi.js'
import {familyCaption,movementText} from './famiglie.js'
import {references,startOf} from './giunti-pannelli.js'
import {shopFloorPages} from './allegati.js'
import {frontPart,hasFront} from './ferramenta.js'
import {frontSummary} from './posa.js'
import {backName,passNote,dominoMode} from './schiena.js'
import {handSummary} from './spazi.js'
import {handleList,handleNote} from './maniglie.js'
import {machineFor,edgeReference,playOf,markLabels} from './domino.js'
import {loadCaption,loadNotes} from './misure.js'
import {materialSummary,grainSummary} from './finiture.js'
import { fmt, stockOf, floorSides, bottomMount } from './mobile.js'
import { drawing } from './tavola.js'
import { sawText, kerfText } from './seghe.js'
import { transverse } from './tagli.js'

const escape = value => String(value).replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[c])
const dims = (...values) => values.map(fmt).join(' × ')
const percent = value => fmt(Math.round(value * 1000) / 10) + '%'
const saw = s => sawText(s)+' · '+(s.saw==='mixed'?kerfText(s)+' · Prima divisione TSC':'Solco '+fmt(s.kerf))
const title = (heading, detail) => `<div class="sp-title"><h2>${heading}</h2><span>${detail}</span></div>`
const table = (headers, rows) => `<table><thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`
const tick = '<td class="sp-check"><span></span></td>'
const axis = { V:'Altezza', H:'Larghezza', F:'Altezza', P:'Larghezza', T:'Profondità' }

// Proiezioni ricavate dai solidi del modello, nella stessa scala per le due viste.
function elevations(p,m){
  const scale=Math.min(157/p.h, 545/(p.w+p.d))
  const H=p.h*scale,W=p.w*scale,D=p.d*scale
  const left=(700-W-D-95)/2,side=left+W+95,base=(210+H)/2+9
  const rect=(x,y,w,h,fill)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="#3f4941" stroke-width=".85"/>`
  const txt=(x,y,label)=>`<text x="${x}" y="${y}" text-anchor="middle">${label}</text>`
  const paths=(w,h)=>`<path stroke="#636d64" fill="none" d="M0 0h${w}M0 -4v8m${w} -8v8"/><text x="${w/2}" y="-5" text-anchor="middle">${fmt(h)}</text>`
  const parts=p.builtin?.kind==='dishwasher'?m.parts:m.parts.filter(q=>!['door','back','cleat','rearDivider','rearShelf'].includes(q.role)&&(!q.drawer||q.role==='drawerFace'))
  const front=parts.filter(q=>q.role!=='base'||q.id==='Z1').map(q=>{
    const x=left+q.xyz[0]*scale,y=base-(q.xyz[1]+q.size[1])*scale,w=q.size[0]*scale,h=q.size[1]*scale
    return rect(x,y,w,h,'#d9c29e')+
      (q.role==='shelf'&&w>33&&p.bays.length<6&&m.H*scale/(p.bays[Number(q.id[1])-1].n+1)>18?txt(x+w/2,y-3,q.id):'')
  }).join('')
  const visible = new Set(floorSides(p)?['F2']:['F2','Z1','Z2','Z4'])
  if (m.rear > 0) visible.add('S1')
  if (p.topFit === 'cover') visible.add('C1')
  if (bottomMount(p) === 'cover') visible.add('B1')
  const profile=m.parts.filter(q=>p.family||visible.has(q.id)||frontPart(q)&&!q.inset).map(q=>{
    const x=side+(p.d-m.D-m.rear-q.xyz[2]-q.size[2])*scale
    const outline=rect(x,base-(q.xyz[1]+q.size[1])*scale,q.size[2]*scale,q.size[1]*scale,q.role==='side'?'#f2e5d2':'#d9c29e')
    return `<g data-profile="${escape(q.id)}">${outline}</g>`
  }).join('')
  return `<svg class="sp-elevation" viewBox="0 0 700 210" font-size="11" fill="#34463c" role="img" aria-label="Prospetto senza ante e fianco destro">
    ${front}${profile}
    <g transform="translate(${left} ${base-H-9})">${paths(W,p.w)}</g>
    <g transform="translate(${side} ${base-H-9})">${paths(D,p.d)}</g>
    <g transform="translate(${left-10} ${base}) rotate(-90)">${paths(H,p.h)}</g>
    ${txt(left+W/2,base+15,p.builtin?.kind==='dishwasher'?'Frontale':'Fronte senza ante')}${txt(side+D/2,base+15,'Fianco destro')}
  </svg>`
}

// I riferimenti dei vani si leggono guardando il mobile da davanti.
// La quota Y di un ripiano indica la sua faccia inferiore, non il centro.
function overview(p, m, layout) {
  const noBox=p.builtin?.kind==='dishwasher',braces=m.parts.some(o=>o.role==='brace')
  const s = stockOf(p)
  const formats = new Set(layout.sheets.map(o=>dims(o.w,o.h)+' mm'))
  const counts = new Map()
  for (const sheet of layout.sheets) counts.set(sheet.t, (counts.get(sheet.t) ?? 0) + 1)
  const stock = Array.from(counts, ([t,n]) => `${n} da ${fmt(t)} mm`).join(' e ')
  const fit = flag => flag === 'cover' ? 'a tutta larghezza' : 'tra i fianchi'
  const pass=m.joints.find(j=>j.profile.through)?.profile
  const rear=p.back?backName(p)+' · '+fmt(p.back)+' mm'+(pass?.proud?' · Con tasselli '+fmt(p.d+pass.proud)+' mm':''):'assente'
  const openings = m.openings.map((o,i) => `<tr>
    <td>${i+1}</td><td>${fmt(o.x)}</td><td>${fmt(o.width)}</td>
    <td>${p.builtin?.doors||m.parts.filter(q=>q.role==='door'&&q.bay===i).length}</td><td>${m.drawers.filter(q=>q.bay===i).length}</td><td>${o.ys.map(fmt).join(' · ') || '—'}</td></tr>`)
  if(p.family)return title('Distinta dei pannelli',m.parts.length+' pezzi · '+layout.sheets.length+' fogli · resa '+percent(layout.yield))+
    '<div class="sp-summary"><p><b>'+escape(familyCaption(p))+'</b> · Ingombro '+dims(p.w,p.h,p.d)+' mm · Spessore '+fmt(p.t)+' mm</p>'+
    '<p>'+escape(materialSummary(m))+' · '+stock+' · '+saw(s)+' · Rifilo '+fmt(s.trim)+' mm per lato.</p>'+
    '<p>'+m.tenons.length+' DOMINO · '+m.parts.reduce((n,o)=>n+(o.mitres?.length||0),0)+' coste a 45°. Quote di taglio sulle punte lunghe.</p>'+
    (p.table?'<p>'+escape(movementText(p))+'</p>':'')+'</div>'+elevations(p,m)+
    [...m.issues,...m.hardwareIssues,...m.alerts].slice(0,3).map(msg=>'<p class="sp-alert">'+escape(msg)+'</p>').join('')
  const alerts = m.issues.length
    ? `<p class="sp-alert"><b>Tracciatura DOMINO sospesa.</b> ${m.issues.map(escape).join(' ')}</p>` : ''
  return `${title('Distinta dei pannelli', `${m.parts.length} pezzi · ${layout.sheets.length} ${layout.sheets.length === 1 ? 'foglio' : 'fogli'} · Resa ${percent(layout.yield)}`)}
    <div class="sp-summary">
      <p><b>Ingombro L × H × P</b> ${dims(p.w,p.h,p.d)} mm · Profondità corpo ${fmt(m.D)} · Zoccolo ${fmt(p.base)} · Schiena ${rear}</p>
      <p>${p.mitres?.length?'Coste a 45° · misure alle punte lunghe. Vedi allegato per le quote interne.':noBox?'Vano aperto · solo frontale':(braces?'Traverse fra i fianchi':'Cielo '+fit(p.topFit))+' · Fondo '+fit(bottomMount(p))+' · '+(p.builtin||m.parts.some(o=>o.role==='shelf'&&o.size[2]<m.innerD)?'Profondità utile del corpo':'Profondità ripiani e divisori')+' '+fmt(m.innerD)}</p>
      <p><b>${escape(materialSummary(m))}</b> · Spessore corpo ${fmt(p.t)} · Fogli ${formats.size===1?[...formats][0]:'in '+formats.size+' formati'} · ${stock}</p>
      <p><b>${saw(s)}</b> · Rifilo ${fmt(s.trim)} per lato · Verificare spessore reale e solco su scarto.</p>
      <p>Ripiani ${p.fixed ? 'fissi' : 'mobili con 1 mm di gioco per lato'}${hasFront(p) ? ' · '+frontSummary(p) : ''} · ${p.method === 'domino' ? 'Giunti DOMINO '+machineFor(p.domino) : dominoMode(p.backMode) ? 'Giunti DOMINO solo su S1' : 'Senza tracciatura dei giunti'}.</p>
    </div>
    <p>Le misure di taglio scontano i bordi assegnati. Verifica ferramenta, giochi e quote finite prima di forare.</p>
    ${m.hardwareIssues.length?'<p class="sp-alert"><b>Forature sospese.</b> '+escape(m.hardwareIssues[0])+'</p>':m.holes.length||m.notches.length?'<p><b>Ferramenta</b> · '+m.hinges.length+' cerniere con basetta · '+m.drawers.length+' coppie di guide · '+m.holes.length+' fori'+(m.notches.length?' · '+m.notches.length+' scassi passanti':'')+'. Stampa le quote dal pannello Tavole.</p>':''}
    ${handleList(m).map(r=>'<p><b>'+r.name+'</b> · '+r.ids.length+' pz · sporgenza '+fmt(r.projection)+' mm · '+r.ids.join(', ')+'. '+handleNote+'</p>').join('')}
    ${handSummary(m)?'<p>'+escape(handSummary(m))+'</p>':''}
    ${alerts}${elevations(p,m)}
    ${noBox||!p.base?'':'<p class="sp-small">'+plinthSummary(p)+'</p>'}
    ${m.parts.some(o=>o.support)?'<p class="sp-small"><b>Traversi di rinforzo sotto B1</b> · Assi dal fianco esterno sinistro in mm · '+m.parts.filter(o=>o.support).map(o=>o.id+' a '+fmt(o.centerX)).join(' · ')+'. Paralleli ai fianchi, tra le traverse.</p>':''}
    ${m.mount?'<p><b>Sospensione</b> · '+(m.mount.mode==='rail'?'Binario metallico con due attaccaglie':'French cleat · biselli a 45° su L1 e L2')+' · Bordo superiore a muro a '+fmt(m.mount.top)+' mm dal cielo esterno. Vedi Tavole → Posa a parete. Ancoraggi e portata da verificare.</p>':''}
    ${m.niche?'<h3>Vano disponibile · L × H × P</h3><p>'+dims(m.niche.w,m.niche.h,m.niche.d)+' mm · Controlla gli ingombri e le dime negli allegati.</p>':`<h3>Vani da sinistra · altezza interna ${fmt(m.H)} mm</h3>
    <p>X parte dal fianco esterno sinistro. I livelli misurano dal piano superiore del fondo alla faccia inferiore di ogni ripiano.</p>
    ${table(['Vano','X iniziale','Luce netta','Ante','Cassetti','Livelli dei ripiani dal basso'],openings)}`}`
}

function partsTable(p, parts, reference) {
  const rows = parts.map(q => {
    const ref = reference.get(q.id)
    return `<tr data-print-piece="${escape(q.id)}">${tick}<td><b>${escape(q.id)}</b></td><td>${escape(q.name)}${q.mitres?.length?' · 45°':''}${p.finishes||p.mdfTint||p.sheetTint?'<br><small>'+escape(q.material)+' · '+(q.grain?'Vena su A':'Libera')+'</small>':''}${q.finishNote?'<br><small>'+escape(q.finishNote)+'</small>':''}</td>
      <td>${cutLabel(q)}</td><td>${fmt(q.t)}</td><td>${axis[q.kind]}</td>
      <td>${ref.number}</td><td>${ref.rotated ? '90°' : '—'}</td></tr>`
  })
  return `<h3>Misure nette di taglio</h3>
    <p>${grainSummary({parts})}. Le frecce indicano la vena. Nei pezzi ruotati di 90° la tavola riporta B × A. Una riga per pezzo.</p>
    ${table(['','ID','Pezzo','A × B','Sp.','A nel mobile','Foglio','Rot.'],rows)}`
}

function jointTable(p,m,joints,start){
  const custom=loadNotes(p).length>0
  const rows=joints.map((j,i)=>{
    const reference=j.anchor?references[j.cross]:j.face==='C1'||j.face==='B1'?'da sinistra':'dal basso'
    const o=j.profile
    return '<tr data-print-joint="'+(start+i+1)+'"><td>G'+(start+i+1)+'</td>'+
      '<td><b>'+escape(j.edge)+'</b> '+escape(j.end)+'</td><td><b>'+escape(j.face)+'</b> '+escape(j.side)+'</td>'+
      '<td>'+fmt(j.lo)+' – '+fmt(j.hi)+'</td><td>'+fmt(j.at)+' '+reference+'</td>'+
      '<td>'+fmt(j.length)+'</td><td>'+o.d+'×'+o.length+'</td><td>'+o.edgeDepth+' / '+fmt(o.faceDepth)+(o.through?' pass.':'')+'</td>'+
      (custom?'<td>'+(j.kg===null?'—':fmt(j.kg))+'</td>':'')+'<td>'+startOf(j)+' · '+markLabels(j).join('<br>')+(j.offset?' *':'')+'</td></tr>'
  })
  const stock=m.inventory.map(item=>{
    const all=m.joints.filter(j=>j.profile.key===item.key).map(j=>j.profile),q=all[0]
    const blind=all.filter(o=>!o.through),min=key=>fmt(Math.min(...blind.map(o=>o[key])))
    return '<b>'+item.n+' da '+item.label+'</b> · Ø '+q.d+' · aperture '+q.width+
      (playOf(p.domino)?' e '+(q.width+playOf(p.domino)):'')+(blind.length?' · residuo minimo in faccia '+min('skin'):'')+
      (blind.length<all.length?' · S1 passante':'')+' · spalla minima in costa '+fmt(Math.min(...all.map(o=>o.cheek)))
  }).join('<br>')
  const four=m.joints.some(j=>j.profile.d===4)
  const pass=joints.find(j=>j.profile.through)?.profile
  const auto=p.domino.mode==='auto'||p.method==='none'
  const mode=auto?'Automatica':dominoMode(p.backMode)?'Manuale per la scocca · automatica per S1':'Manuale'
  return '<div class="sp-joints">'+title('DOMINO '+machineFor(p.domino)+' · tracciatura',m.joints.length+' giunti · '+m.tenons.length+' tasselli · '+m.mortises.length+' mortase')+
    '<div class="sp-summary"><p>'+stock+'</p><p>'+mode+' · '+fmt(p.t)+' mm di spessore · '+loadCaption(p)+' · densità di base '+fmt(p.load.rho)+' kg/m³'+(m.parts.some(o=>o.rho)?' (salvo dati Shop)':'')+
    (auto?' · fascia '+fmt(p.domino.step)+' kg · interasse max '+fmt(p.domino.pitch):'')+'.</p></div>'+
    '<p>Vista frontale del mobile montato. Misura impronta e asse sulla <b>faccia</b> dal bordo indicato dello stesso pezzo. L. indica lo sviluppo comune. Misura i centri dall’origine riportata per la fila. Per i ripiani arretrati usa C in costa e F in faccia. '+(joints.some(j=>j.offset)?'* Fila sfalsata. ':'')+
    '<b>C / F</b> indica gli affondi effettivi in costa e in faccia. '+(playOf(p.domino)?'Asole strette in costa. In faccia solo la prima è stretta, le altre hanno '+playOf(p.domino)+' mm di gioco in larghezza.':'Tutte le aperture sono strette.')+'</p>'+
    '<p class="sp-alert"><b>Quote nominali.</b> Asse in costa '+edgeReference(p)+'. L’asse dalla suola fissa è a 10 mm'+(p.t===20?'':' e non coincide con il centro del pannello')+'. '+
      (pass?'<b>'+passNote(p,pass)+'</b> ':'')+
      (four?'<b>Per il 4 × 20 usa la fresa corta dedicata D 4-NL 11. La tacca 20 produce 10 mm di scavo nominale per una mortasa cieca.</b> ':'')+
      'Controlla riferimenti, fresa e profondità sul manuale e su scarto. Nessuna verifica di portata.</p>'+
    (m.alerts.length?'<p><b>Verifica la scelta manuale.</b> La proposta automatica differisce per misura, quantità o spazio utile.</p>':'')+
    table(['N.','Costa','Faccia','Impronta','Asse sulla faccia','L.','Tipo','C / F',...(custom?['kg utili']:[]),'Centri · origine'],rows)+
    '<p class="sp-small">Riferimenti · Festool, manuale di utilizzo DOMINO per '+machineFor(p.domino)+'. Tutte le misure sono in mm.</p></div>'
}

// La lista dei centri può occupare più righe nei mobili profondi.
// Dimensioniamo le pagine sulla lunghezza delle quote effettive.
function jointPages(p,m){
  const pages=[]
  for(let start=0;start<m.joints.length;){
    let rows=[],room=27
    for(let i=start;i<m.joints.length;i++){
      const j=m.joints[i]
      const lines=markLabels(j).reduce((n,line)=>n+Math.ceil((line.length+2)/21),0)
      if(lines>room&&rows.length)break
      room-=lines
      rows.push(j)
    }
    pages.push(jointTable(p,m,rows,start))
    start+=rows.length
  }
  return pages
}

// Dettaglio del bordo posteriore visto di lato. La larghezza e la quota
// di inserimento di S1 provengono dai solidi, non da una sagoma fissa.
export function grooveSection(p,m) {
  const g = m.parts.find(q=>q.id==='B1')?.channel||m.groove
  const back = m.parts.find(q => q.id === 'S1')
  const bottom = m.parts.find(q => q.id === 'B1')
  const k = Math.min(114 / p.t, 292 / (g.offset + g.width))
  const x0 = 99, a = x0 + k*g.offset, b = a + k*g.width, end = 505
  const face = 148, floor = face + k*g.depth, outer = face + k*p.t
  const x = x0 + (back.xyz[2] - bottom.xyz[2])*k
  const y = face + (bottom.xyz[1]+bottom.size[1]-back.xyz[1])*k
  const width = back.size[2]*k
  const label = (cx,cy,str,align='middle') => `<text x="${cx}" y="${cy}" text-anchor="${align}">${str}</text>`
  return `<svg class="sp-groove" viewBox="0 0 700 302" role="img" aria-label="Sezione posteriore del fondo B1 con schiena S1 nella scanalatura" font-size="13" fill="#263f34">
    <path d="M${x0} ${face}H${a}V${floor}H${b}V${face}H${end}V${outer}H${x0}Z" fill="#f2e2c8" stroke="#705130" stroke-width="1.5"/>
    <rect x="${x}" y="70" width="${width}" height="${y-70}" fill="#ddd" stroke="#222222" stroke-width="1.5"/>
    <path d="M${x0} 36V${face-5}M${a} 36V${face-5}M${b} 36V${face-5}
      M${b+5} ${floor}H563" fill="none" stroke="#8a938d" stroke-dasharray="4 3"/>
    <path d="M${x0} 42H${b} M${x0} 36v12 M${a} 36v12 M${b} 36v12
      M48 ${face}H${x0-4} M48 ${outer}H${x0-4} M55 ${face}V${outer}
      M${end+5} ${face}H571 M563 ${face}V${floor}h8
      M${x + width/2} 89H444 M${end} 128h72l-6 -5m6 5l-6 5" fill="none" stroke="#475c50" stroke-width="1.15"/>
    <circle cx="${x + width/2}" cy="89" r="2.2" fill="#222222"/>
    ${label(a-9,28,'Lembo '+fmt(g.offset),'end')}
    ${label(a+9,28,'Larghezza cava '+fmt(g.width),'start')}
    ${label(x0-9,136,'Retro','end')}
    ${label(448,94,'S1 · spessore '+fmt(p.back),'start')}
    ${label(585,133,'Fronte','start')}
    ${label(443,137,'Faccia interna')}
    ${label(578,(face+floor)/2+4,'Prof. '+fmt(g.depth),'start')}
    <g transform="translate(36 ${(face+outer)/2}) rotate(-90)">${label(0,0,'Sp. '+fmt(p.t))}</g>
    ${label((x0+end)/2,outer+23,'B1 · fondo del mobile')}
  </svg>`
}

function groovePage(p,m) {
  const g = m.parts.find(q=>q.id==='B1')?.channel||m.groove
  const face = { sx:'Sinistra', dx:'Destra', sopra:'Superiore', sotto:'Inferiore' }
  const ends = []
  if (p.topFit === 'between') ends.push('in alto')
  if (bottomMount(p) === 'between') ends.push(floorSides(p)?'al piede':'in basso')
  const rows = m.parts.filter(q => q.groove).map(q => {
    const open = q.role === 'side'
      ? ends.join(' e ')
      : (q.role === 'top' ? p.topFit : bottomMount(p)) === 'cover' ? 'a sinistra e a destra' : ''
    return `<tr data-print-groove="${escape(q.id)}">${tick}
      <td><b>${escape(q.id)}</b> ${escape(q.name)}</td><td>${face[q.groove.face]}</td>
      <td>${fmt(q.groove.length)}</td><td>${open || '—'}</td><td>${fmt((q.channel||g).depth)}</td></tr>`
  })
  return `${title('Schiena in scanalatura', 'Festool OF 1400 · '+rows.length+' scanalature passanti')}
    <div class="sp-summary">
      <p><b>Schiena S1 · L × H × spessore</b> ${dims(g.backW,g.backH,p.back)} mm · Gioco totale di ${fmt(g.play)} mm sia in larghezza sia in altezza.</p>
      <p><b>Cava su B1 · larghezza × profondità</b> ${dims(g.width,g.depth)} mm · Gioco sullo spessore ${fmt(g.clearance)} mm · Fresa indicata Ø ${fmt(g.bit)} mm.</p>
    </div>
    <h3>Sezione del fondo all’incontro con la schiena</h3>
    ${grooveSection(p,m)}
    <p class="sp-small">Dettaglio ingrandito del bordo posteriore. La tavola illustra la geometria del giunto. Per le misure fanno fede le quote.</p>
    <h3>Riferimenti sulle facce interne</h3>
    <p>Dal bordo posteriore verso il fronte, la cava inizia a <b>${fmt(g.offset)} mm</b> e finisce a <b>${fmt(g.offset+g.width)} mm</b>. Il suo asse è a ${fmt(g.offset+g.width/2)} mm. Sul fondo B1 la profondità lascia ${fmt(p.t-g.depth)} mm di materiale verso l’esterno.</p>
    <p>Le facce si leggono guardando il mobile dal davanti. Ogni scanalatura percorre l’intera lunghezza del pezzo.</p>
    ${table(['','Pezzo','Faccia interna','Lunghezza','Estremità scoperte','Profondità'],rows)}
    <p>Le scanalature lasciano segni visibili sulle estremità scoperte dei pannelli continui. Le altre estremità sono coperte dai pannelli adiacenti.</p>
    <h3>Controlli di montaggio</h3>
    <p>Profondità interna ${fmt(m.innerD)} mm. Per le profondità dei singoli pezzi vedi la distinta. Il loro bordo posteriore resta a ${fmt(g.relief)} mm dal margine anteriore della scanalatura.</p>
    <p>${backSeats(g)} Nella prova a secco la schiena deve essere già inserita prima di chiudere l’ultimo lato del corpo.</p>
    <p class="sp-alert"><b>Prima dei pezzi definitivi</b> · Verificare lo spessore reale della schiena, il gioco e il materiale residuo su uno scarto. Le quote descrivono il risultato previsto. Per la regolazione dell’utensile consultare il manuale.</p>`
}

// Ogni passata separa una sezione già rifilata. Le origini sono sempre
// sul foglio lordo, mentre la quota si legge sulla singola sezione.
function cutTable(cuts, start, s) {
  const rows = cuts.map((c,i) => {
    const { x, y, w, h } = c.section
    const vertical = c.axis === 'x'
    return `<tr data-print-cut="${start+i+1}">${tick}<td>${start+i+1}</td>
      <td>${fmt(x)} · ${fmt(y)}</td><td>${dims(w,h)}</td>
      <td>${c.saw||s.saw==='dewalt'?((c.saw||s.saw)==='tsc'?'TSC':(c.saw==='csc'?'CSC':'DWE')+(transverse(c.axis,c.section)?' T':''))+' · '+fmt(c.kerf??s.kerf):(vertical?'Verticale':'Orizzontale')}</td>
      <td><b>${fmt(c.size)}</b> ${vertical ? 'da sinistra' : 'dall’alto'}</td>
      <td>${vertical ? 'A destra' : 'In basso'}</td><td>${fmt(c.length)}</td></tr>`
  })
  return `<h3>Sequenza delle passate</h3>
    <p>Origine della sezione rispetto all’angolo in alto a sinistra del foglio lordo, X verso destra e Y verso il basso. <b>Quota</b> dal bordo della sola sezione fino all’inizio del solco. Il rifilo è escluso dalla sequenza.</p>
    ${table(['','N.','Origine X · Y','Sezione X × Y',s.saw!=='tsc'?'Sega · mm':'Taglio','Quota','Solco','Corsa'],rows)}`
}

export function sheetPages(sheet, number, total, s) {
  const { w, h, t, items, cuts } = sheet
  const listing = items.map(item => `<span>${escape(item.id)}${item.rotated ? ' (90°)' : ''}</span>`).join(' · ')
  const info = `<p><b>${escape(sheet.material)} · ${dims(w,h,t)} mm</b> · ${saw(s)} · Rifilo ${fmt(s.trim)} per lato · Utile ${dims(w-2*s.trim,h-2*s.trim)}</p>`
  const head = title(`Foglio ${number} di ${total}`, `${items.length} ${items.length === 1 ? 'pezzo' : 'pezzi'} · ${cuts.length} ${cuts.length === 1 ? 'passata' : 'passate'} · Resa ${percent(sheet.yield)}`)
  // Per i piani più fitti la sequenza prosegue su pagine dedicate.
  const limit = cuts.length > 21 ? 16 : cuts.length
  const maxHeight = Math.min(148, 204 - limit * 5.6 - Math.ceil(items.length / 13) * 4.2)
  const first = head + info + `
    <div class="sp-drawing" style="--drawing-height:${maxHeight}mm">${drawing(sheet)}</div>
    <p class="sp-items"><b>Pezzi</b> · ${listing}</p>
    <p class="sp-small">Quote X × Y sul foglio. Il tratteggio indica gli sfridi. Disegno indicativo, usare le quote scritte.</p>
    <p class="sp-small">${s.saw==='mixed'?'Rifilo e prima divisione con TSC 55. La sigla T indica le corse da verificare come trasversali con il riscontro dedicato. Verifica solco, appoggi e corsa.':s.saw === 'dewalt' ? 'DWE7492 · 825 mm longitudinali. DWE T indica le corse da verificare come trasversali con il riscontro dedicato. Verifica appoggi e fattibilità.' : 'TSC 55 KEB · Il piano non verifica la lunghezza utile del binario e il sostegno del foglio.'}</p>`
  const pages = [first + (cuts.length ? cutTable(cuts.slice(0,limit),0,s) : '<p>Il pannello occupa tutto il formato utile. Nessuna passata dopo il rifilo.</p>')]
  for (let i = limit; i < cuts.length; i += 36) {
    pages.push(head + info + cutTable(cuts.slice(i, i+36),i,s))
  }
  return pages
}

/** Fascicolo autonomo. I limiti di righe tengono conto dei margini A4
 * definiti in stampa.css e lasciano spazio alle note sui giunti. */
export function book(p, m, layout) {
  if (layout.unplaced.length) return ''
  const reference = new Map()
  layout.sheets.forEach((sheet,i) => sheet.items.forEach(item => {
    reference.set(item.id,{number:i+1, rotated:item.rotated})
  }))
  const pages = []
  const extraLines = m.openings.reduce((n,o) => n + Math.floor(o.ys.length / 7),0)
  const supports = m.parts.filter(o=>o.support).length
  const notes = m.mount ? 2 : supports ? 1 + Math.ceil(supports/7) : 0
  const firstLimit = 20 - m.openings.length - extraLines - notes - 3 * m.issues.length
  let capacity = Math.max(1,firstLimit-(m.hardwareIssues.length?4:m.holes.length||m.notches.length?2:0))
  for (let i = 0; i < m.parts.length;) {
    const mixed=!!p.finishes||!!p.mdfTint||!!p.table||!!p.sheetTint||!!p.paint
    const rows = m.parts.slice(i,i+(mixed?Math.max(1,Math.floor(capacity*.5)):capacity))
    const heading = i === 0 ? overview(p,m,layout) : title('Distinta dei pannelli', 'Segue')
    pages.push(heading + partsTable(p,rows,reference))
    i += rows.length
    capacity = 36
  }
  pages.push(...shopFloorPages(m,layout))
  if(m.joints.length&&!m.issues.length)pages.push(...jointPages(p,m))
  if (m.groove) pages.push(groovePage(p,m))
  const local=m.parts.flatMap(o=>(o.routes||[]).map(r=>'<tr>'+tick+'<td><b>'+escape(o.id)+'</b></td><td>'+
    escape(r.source)+'</td><td>'+escape(r.face)+'</td><td>'+fmt(r.start)+' – '+fmt(r.start+r.length)+'</td><td>'+
    fmt(r.offset)+'</td><td>'+fmt(r.width)+'</td><td>'+fmt(r.depth)+'</td><td>'+(r.bit?fmt(r.bit):'—')+'</td></tr>'))
  for(let i=0;i<local.length;i+=24)pages.push(title('Fresature locali',local.length+' sedi · quote finite')+
    '<p>Misura A dal basso sui montanti e da sinistra sui ripiani guardando il fronte del mobile. Misura il lembo dal retro. GI e GS indicano le guide inferiori e superiori, S le schiene.</p>'+
    table(['','Pezzo','Per','Faccia','A inizio – fine','Lembo','Larghezza','Prof.','Fresa Ø'],local.slice(i,i+24))+
    '<p>Prova su scarto gli arresti, i raggi di fine corsa e il montaggio. Verifica le piste sul profilo scelto.</p>'+
    (m.issues?.length?'<p><b>Da verificare</b> '+escape(m.issues[0])+'</p>':''))
  const s = stockOf(p)
  layout.sheets.forEach((sheet,i) => pages.push(...sheetPages(sheet,i+1,layout.sheets.length,s)))
  return pages.map((content,i) => `<article class="sp-page">
    <div class="sp-head"><strong>Incastro</strong><span>${escape(p.name)}</span><span>Quote in mm · Pag. ${i+1} / ${pages.length}</span></div>
    ${content}
  </article>`).join('')
}
