import {editablePair} from './giunti-locali.js'
import {routeCorrections} from './correzioni.js'
import {camFields} from './eccentrici.js'
import {fasteningChoices,fasteningHelp,fasteningText} from './serraggio.js'
import {connectorRows,connectorWarning,cutTitles,connectorNotice} from './connettori.js'
import {isBackJoint,passNote,hasBackDomino} from './schiena.js'
import {references,startOf} from './giunti-pannelli.js'
import {shelfCheck} from './verifiche.js'
import {design} from './mobile.js'
import {plinthDefaults,plinthDimensions} from './rinforzi.js'
import {sizesFor,machineFor,xlDiameters,markLabels,inventoryText,availableProfiles,diameters,edgeReference,playOf} from './domino.js'
import {fmt,loadAction} from './misure.js'
import {depthChoices,locatingChoices} from './impostazioni-domino.js'

const dec=v=>fmt(Math.round(v*10)/10)
const mm=v=>fmt(v)+' mm'
const ref=j=>j.anchor?references[j.cross]:['C1','B1'].includes(j.face)?'da sinistra':'dal basso'
function fromEdge(p,j){
  if(j.profile.custom&&j.anchor)return references[j.cross]
  if(p.domino.reference==='center')return 'a metà spessore'
  if(j.anchor)return p.domino.reference==='low'?references[j.cross]:['da destra','dall’alto','dal retro'][j.cross]
  const vertical=['alto','basso'].includes(j.end)
  return (p.domino.reference==='low'?(vertical?'da sinistra':'dal basso'):(vertical?'da destra':'dall’alto'))
}
const method=(p,j)=>j?.profile.custom?'Correzione locale':j&&isBackJoint(j)||p.domino.mode==='auto'?'Automatica':'Manuale'
const size=j=>j.marks.length+' da '+j.profile.label
const title=(j,n)=>'G'+(n+1)+'  ·  '+j.edge+' '+j.end+' → '+j.face+' '+j.side

export function dominoFields(p,m,{section,select,field,toggle,act,count}){
  const d=p.domino,back=hasBackDomino(p),on=p.method==='domino'||back,auto=d.mode==='auto'||p.method==='none'
  const types=availableProfiles(p),xl=d.machine==='xl'
  const z=p.plinth||plinthDefaults()
  return (p.corrections?act('resetCorrections','Rimuovi correzioni locali','reset','outline'):'')+section('Festool '+machineFor(d),select('method',back?'Scocca':'Sistema',p.method,[['domino','DOMINO'],['none','Nessuno']])+
    (p.family?'':select('fastening','Serraggio',p.fastening||'manual',fasteningChoices(p))+camFields(p,select)+'<p class="note">'+fasteningHelp(p)+'</p>')+
    (back&&p.smartBack?'<p class="note">Giunti automatici per i soli pannelli a DOMINO e i loro appoggi.</p>':back?'<p class="note">Giunti S1 automatici sui quattro lati, indipendenti da quelli della scocca.</p>':'')+
    (on?select('domino.machine','Fresatrice',d.machine,[['domino','DF 500'],['xl','DF 700 XL']])+select('domino.wood','Tassello',d.wood,[['beech','Faggio'],['sipo','Sipo']])+(p.method==='none'?'':select('domino.mode','Scelta',d.mode,[['auto','Automatica'],['manual','Manuale']]))+
      (auto?'':select('domino.size','Tassello',d.size,sizesFor(d).map(o=>[o.key,o.label]))+
        count('count','Per giunto',p.count,2,12))+
      '<div class="machine"><b>'+(m.inventory.length?inventoryText(m.inventory)+' mm':m.issues.length?'Tracciatura sospesa':'Nessuna mortasa prevista')+'</b>'+
      '<small>'+(types.length?'Formati per '+mm(p.t)+' · '+types.map(o=>o.key.replace('x','×')).join(', '):'Rivedi spessore e frese')+'</small></div>':'')+
    (p.family||p.rows||p.smartBack?'':toggle('fixed','Ripiani fissi',p.fixed))+(p.base&&p.method==='domino'?toggle('baseDomino','DOMINO nello zoccolo',p.baseDomino!==false)+
      (!p.floorSides&&p.baseDomino!==false&&m.parts.some(o=>o.id==='B1')?
        toggle('baseToBottom',p.plinth?.rails===1?'Giunta Z1 al fondo':'Giunta Z1 e Z2 al fondo',!!p.baseToBottom):'')+
      (p.baseDomino!==false&&z.rails!==1?
        field('plinth.'+(z.mode==='flush'?'flushRear':'rear'),'Rientro Z2 dal retro',plinthDimensions(p).rear)+
        (m.rearSuggestion?act('rearClearance','Prova '+mm(m.rearSuggestion)+' dal retro','ruler','outline'):''):''):''))+
    (on?section('Frese disponibili','<div class="dfBits">'+(xl?xlDiameters:diameters).map(v=>'<label><input type="checkbox" data-field="domino.'+(xl?'xl':'bit')+v+'" aria-label="Fresa Ø '+v+' mm" '+(d[(xl?'xl':'bit')+v]?'checked':'')+'><span>Ø '+v+'</span></label>').join('')+
      '</div><p class="note">Lascia attivi solo i diametri che possiedi. '+(xl?'Frese dedicate alla DF 700 XL.':'Ø 4 richiede la fresa corta dedicata.')+'</p>')+
      section(p.family?'Pannelli':'Pannelli e carichi',field('t','Spessore',p.t)+field('d','Profondità',p.d)+
      (p.family?'':field('load.kg','Carico generale',p.load.kg,'','kg')+field('load.rho','Densità',p.load.rho,'','kg/m³')+
      '<p class="note">Il peso proprio si aggiunge al carico. Gli stessi dati alimentano l’analisi della freccia.</p>')+
      '<div class="dfLine">'+loadAction(p,act)+act('toAnalysis','Analisi','chart','link')+'</div>')+
      section('Regolazioni e tracciatura',
      select('domino.depthMode','Ripartizione affondi',d.depthMode||'balanced',depthChoices)+
      '<p class="note">La scelta equilibrata usa la coppia di tacche più simmetrica che entra nei due pezzi. L’altra dà priorità alla mortasa meno profonda in faccia.</p>'+
      select('domino.locating','Riferimento lungo la fila',d.locating||'stops',locatingChoices)+
      '<p class="note">I fogli abbinano battute e perni alle quote esatte già previste. Per gli altri centri indicano la tacca da allineare alla traccia.</p>'+
      field('margin','Primo centro dal bordo',p.margin)+
      select('domino.reference','Asse in costa',d.reference,[['center','Centrato'],['low','10 dal riferimento'],['high','10 dal lato opposto']])+
      '<p class="note">Il riferimento sullo spessore è il basso sui piani, la sinistra sui montanti e il fronte sulle fasce e su S1. Vedi la quota C della singola costa.</p>'+
      select('domino.fit','Asole in faccia',d.fit,xl?[['tight','Precise'],['play','Gioco +3']]:[['tight','Precise'],['play','Gioco +6'],['wide','Gioco +10']])+
      '<p class="note">'+(playOf(d)?'Prima asola precisa, successive più larghe di '+playOf(d)+' mm solo sulla faccia.':'Tutte le asole hanno la larghezza stretta.')+' Margine misurato dal fronte e dal limite utile sul retro.</p>')+
      section('Criteri della proposta',field('domino.pitch','Interasse massimo',d.pitch)+(p.family?'':field('domino.step','Fascia di carico',d.step,'','kg'))+
        '<p class="note">Parametri di pianificazione da adattare alle tue prove. Il conteggio non indica la portata di un tassello.</p>'+
        act('dominoRules','Come viene scelta la misura','help','link')):'')
}

export function ruleText(p){
  const d=p.domino
  const info=hasBackDomino(p)&&p.smartBack?'<p><b>Schiene smart.</b> Le file automatiche comprendono gli appoggi intermedi delle schiene continue a DOMINO. Ogni gruppo mantiene lo spessore e la posa assegnati.</p>':hasBackDomino(p)?'<p><b>Schiena S1.</b> Le quattro file si dimensionano in automatico con gli spessori di entrambi i pezzi. Per una schiena esterna sottile, se manca un profilo cieco adatto, si cerca una soluzione passante con l’eccedenza minore. Solo S1 può essere attraversata. Il suo spessore indica il tratto attraversato. La regolazione della fresatrice va verificata separatamente su un campione.</p>':''
  if(d.machine==='xl')return info+'<p><b>DOMINO XL.</b> Apertura stretta pari al diametro più 13,5 mm, gioco di 3 mm. Il piano considera assi da 10 mm, diametri fino a un terzo dello spessore, affondi da 15 a 70 mm e almeno 3 mm di fondo cieco in faccia. Ø 8 limitato a 50 mm di profondità. Verifica su campione geometria, fresa e appoggi. Nessuna portata certificata.</p>'
  return info+'<p><b>Spessore.</b> Incastro cerca il formato più grande in elenco con diametro fino a un terzo dello spessore e almeno 3 mm pieni sotto la mortasa della faccia. In costa lascia su ciascun lato almeno un diametro di materiale anche con asse decentrato. Per ripiani con massa totale inferiore a '+fmt(d.step/2)+' kg scende di un formato, se resta disponibile almeno un 5 × 30. Il 4 × 20 è la scelta automatica quando è l’unico formato compatibile tra le frese attive.</p>'+
    '<p><b>Quantità.</b> Minimo due sulle file della cassa. Per le fasce corte dello zoccolo si usa un solo centro se manca lo spazio per due asole e rimane legno sufficiente. Verifica il vincolo contro la rotazione. Sui ripiani fissi si considera il carico più il peso proprio del pannello. Per ogni fascia di '+fmt(d.step)+' kg iniziata oltre la prima si aggiunge un tassello per estremità. Su tutte le file si aggiungono i centri necessari per un interasse massimo di '+mm(d.pitch)+'. Si usa il maggiore dei due conteggi.</p>'+
    '<p><b>Posizione.</b> Intervalli uniformi al decimo tra i margini. Sulle facce opposte vicine si usa il conteggio più alto delle due file e le si sfalsa. Interasse minimo di progetto pari al maggiore fra 40 mm e larghezza massima dell’asola più due diametri. Il limite posteriore tiene conto della scanalatura. Se necessario il margine aumenta per lasciare due diametri netti prima e dopo le asole.</p>'+
    '<p><b>Affondi.</b> I due scavi sommano alla lunghezza nominale. Con la scelta equilibrata e pannelli da 19 mm, il 6 × 40 entra 25 in costa e 15 in faccia. Privilegiando il fondo cieco più spesso, la DF 500 può usare anche 28 in costa e 12 in faccia. Il 4 × 20 richiede la fresa corta D 4-NL 11, con 10 mm effettivi per lato alla tacca 20.</p>'+
    '<p><b>Campo di validità.</b> Il ripiano è semplicemente appoggiato, con carico distribuito o centrale e peso proprio distribuito. La reazione è metà del peso totale per lato. La media per tassello presuppone ripartizione uniforme. Per fianchi, divisori, cielo e fondo si considera la geometria, senza dedurre il carico dei singoli fissaggi.</p>'+
    '<p>Le fasce sono scelte di progetto modificabili. Nessuna portata certificata. Verifica pannello reale, tenuta a strappo, colla, gioco, appoggi, azioni dinamiche e stabilità. La sezione nominale non riproduce le nervature di compressione o gli smussi del tassello.</p>'
}

export function mortiseRows(p,m){
  const rows=[['Giunto','Tassello','Formato mm','Elemento','Pannello','Lato','Controparte','Centro mm',
    'Asse mm','Riferimento asse','Spessore mm','Diametro fresa mm','Apertura mm','Profondità effettiva mm','Tacca '+machineFor(p.domino)+' mm',
    'Residuo sotto fondo in faccia mm','Spalla minima in costa mm','Scelta','Carico esterno ripiano kg',
    'Peso proprio ripiano kg','Reazione per lato N','Media teorica per tassello N','Verifica','Origine del centro']]
  const sizes=new Map(m.parts.map(o=>[o.id,o.t]))
  for(const h of m.mortises){
    const j=m.joints[h.joint],o=j.profile
    rows.push(['G'+(h.joint+1),h.id,o.label,h.face?'Faccia':'Costa',h.part,h.side,h.face?j.edge:j.face,
      fmt(j.marks[h.index]+(h.face?(j.faceOffset??j.setback):(j.edgeOffset||0))),fmt(h.face?j.at:o.custom||p.domino.reference==='center'?o.fromLow:10),h.face?ref(j):fromEdge(p,j),fmt(sizes.get(h.part)),o.d,h.width,h.depth,h.through?'Passante':h.stop,
      h.face?fmt(o.skin):'',h.face?'':fmt(o.cheek),method(p,j),
      ...(j.force===null?['','','','']:[fmt(j.kg),fmt(j.mass),dec(j.force),dec(j.perTenon)]),
      (o.through?passNote(p,o)+' ':'')+(h.d===4?'Fresa corta speciale. ':'')+'Prova su scarto. Nessuna verifica di portata.',startOf(j)])
  }
  return rows
}

// Sezione sul piano mediano della singola asola con le due quote distinte.
export function jointSection(p,j,m){
  const t=m.parts.find(a=>a.id===j.edge).t,face=m.parts.find(a=>a.id===j.face)
  const o=j.profile,k=Math.min(6.3,184/t,206/o.edgeDepth,214/(face.t+(o.proud||0))),x=266,y=155+(o.fromLow-t/2)*k
  const L=x-o.edgeDepth*k,R=x+o.faceDepth*k,B=x+face.t*k,h=t*k,r=o.d*k/2
  const top=155-h/2,bottom=155+h/2
  const faceTop=top-(j.hi===(j.anchor?face.size[j.cross]:face.a)?0:14),faceBottom=bottom+(j.lo===0?0:14)
  const line=(a,b,at,caption,base)=>'<path d="M'+a+' '+base+'V'+(at+5)+'M'+b+' '+base+'V'+(at+5)+'M'+a+' '+at+'H'+b+'M'+(a-4)+' '+(at+4)+'l8 -8M'+(b-4)+' '+(at+4)+'l8 -8" stroke="#485e52" stroke-width="1.1" fill="none"/><text x="'+((a+b)/2)+'" y="'+(at-9)+'">'+caption+'</text>'
  return '<svg class="dfSection" viewBox="0 0 555 310" role="img" aria-label="Sezione del giunto, affondi '+o.edgeDepth+' e '+o.faceDepth+' mm"><g font-size="14" text-anchor="middle" fill="#33463c">'+
    '<path d="M35 '+top+'H'+x+'V'+bottom+'H35Z" stroke="#946e3e" fill="#e8c797"/>'+
    '<path d="M'+x+' '+faceTop+'H'+B+'V'+faceBottom+'H'+x+'Z" stroke="#946e3e" fill="#d6ab73"/>'+
    '<rect x="'+L+'" y="'+(y-r)+'" width="'+(R-L+(o.proud||0)*k)+'" height="'+(r*2)+'" fill="#0ea5e9" stroke="#075985"/>'+
    '<path d="M'+x+' '+(faceTop-4)+'V'+(faceBottom+4)+'M22 '+y+'H'+(B+13)+'" stroke="#5f5847" stroke-dasharray="6 4"/>'+
    line(L,x,37,o.edgeDepth,y-r)+line(x,R,37,o.faceDepth,y-r)+
    '<path d="M'+R+' '+(y+r)+'V270h60" fill="none" stroke="#485e52"/><text x="'+Math.min(496,R+54)+'" y="291">'+(o.through?o.proud?'Sporge '+fmt(o.proud):'Passante a filo':'Residuo '+fmt(o.skin))+'</text>'+
    '<text x="'+((L+35)/2)+'" y="'+(y-12)+'">'+j.edge+'</text><text x="'+((x+B)/2)+'" y="'+(o.fromLow<10&&t<16?y-r-8:y+r+16)+'">'+j.face+'</text>'+
    '<text x="132" y="290">Costa a sinistra · mm</text></g></svg>'
}

function diagram(p,m,j,mark,{multi,act}){
  const scale=670/j.length,t=m.parts.find(a=>a.id===j.edge).t
  const x=v=>35+scale*v,h=Math.min(64,Math.max(25,t*scale)),y=49+h*(.5-j.profile.fromLow/t)
  const cuts=(q,ghost=false)=>multi(q.marks,(v,k)=>{
    v+=q.setback-j.setback
    const w=(q.profile.width+(k?q.relief:0))*scale
    const r=Math.min(w/2,Math.max(1.3,q.profile.d*scale/2))
    const color=ghost?'#a46638':k===mark?'#0ea5e9':'#57412e'
    return '<g '+(ghost?'opacity=".6"':'')+'><path d="M'+x(v)+' '+(49-h/2-7)+'v'+(h+14)+'" stroke="'+color+'" stroke-dasharray="3 3"/><rect x="'+(x(v)-w/2)+'" y="'+(y-r)+'" width="'+w+'" height="'+2*r+'" rx="'+r+'" fill="'+(ghost?'none':color)+'" stroke="'+color+'" stroke-width="1.4"/>'+
      (!ghost&&k===mark?'<circle cx="'+x(v)+'" cy="'+(49-h/2-11)+'" r="4" fill="'+color+'"/>':'')+'</g>'
  })
  return '<div class="dfStrip"><div class="dfLine"><b>Centri '+startOf(j)+' della costa</b><span>'+mm(j.length)+' in comune'+(j.usable!==j.length?' · '+mm(j.usable)+' utili':'')+'</span></div>'+
    '<svg aria-label="Impronta delle asole sulla faccia" viewBox="0 0 740 109">'+
    '<rect x="35" y="'+(49-h/2)+'" width="670" height="'+h+'" fill="#f2d8ad" stroke="#b38754"/>'+
    '<path d="M35 '+y+'h670" stroke="#976938" stroke-dasharray="6 4"/>'+
    (j.usable<j.length?'<rect x="'+x(j.usable)+'" y="'+(49-h/2)+'" width="'+((j.length-j.usable)*scale)+'" height="'+h+'" fill="#ac8250"/>':'')+
    (j.paired?cuts(m.joints[j.peer],true):'')+cuts(j)+
    '<g fill="#60675d" font-size="13" font-weight="550"><text x="35" y="101">'+['Sinistra','Basso','Fronte'][j.run??2]+'</text><text x="705" y="101" text-anchor="end">'+['Destra','Alto','Retro'][j.run??2]+'</text></g></svg>'+
    '<div class="dfMarks segments" role="group" aria-label="Centri '+startOf(j)+'">'+multi(j.marks,(v,k)=>act('mark',mm(v+(j.edgeOffset||0)),'','','aria-pressed="'+(mark===k)+'" data-index="'+k+'"'))+'</div>'+
    '<p><b>'+j.edge+' · costa '+j.end+'</b> a '+mm(j.profile.custom||p.domino.reference==='center'?j.profile.fromLow:10)+' '+fromEdge(p,j)+'<br><b>'+j.face+' · faccia '+j.side+'</b> a '+mm(j.at)+' '+ref(j)+'</p>'+
    '<p>'+(j.border>p.margin?'Margine portato a '+mm(j.border)+' per la dimensione dell’asola. ':'')+(j.paired?'I contorni chiari indicano la fila opposta, proiettata sullo stesso asse. Sfalsamento '+mm(j.shift)+'. ':'')+
    'Lembo iniziale '+mm(j.frontGap)+' e finale '+mm(j.rearGap)+(m.groove?' fino al limite utile':'')+'.</p></div>'
}

function reasoning(p,m,j,{act,iconAct}){
  const q=m.auto.joints.find(row=>row.edge===j.edge&&row.face===j.face),manual=p.domino.mode==='manual'&&!isBackJoint(j)
  const load=j.force===null?'Collegamento della scocca. Il conteggio dipende dallo spazio disponibile. Il carico di questo nodo richiede una verifica a parte.':
    'Per '+j.edge+', '+fmt(j.kg)+' kg di carico + '+fmt(j.mass)+' kg di peso proprio. La reazione stimata è <b>'+dec(j.force)+' N per estremità</b>. Con ripartizione uniforme la media è '+dec(j.perTenon)+' N per tassello.'
  return '<div class="dfReason"><div class="dfLine"><h2>Scelta dei tasselli</h2>'+iconAct('dominoRules','Criteri di scelta dei tasselli','help','compact')+'</div>'+
    '<p>'+load+'</p><p>'+(q?'<b>Proposta · '+size(q)+' mm.</b> '+(q.light?'Il carico del ripiano rientra nella mezza fascia. ':'')+
    (q.force!==null?'La fascia di carico indica '+q.byLoad+' per estremità. ':'')+'L’interasse richiede almeno '+q.bySpan+'. '+
    (q.paired?'Le due file opposte condividono il conteggio maggiore. ':''):'Proposta automatica sospesa. ')+
    'Stima di progetto, senza verifica di portata.</p>'+
    (manual&&q?act('autoDomino','Usa le proposte per tutto il mobile','check','outline'):'')+'</div>'
}

const lensModes=[['open','Aperto'],['axis','In asse'],['clear','Unito'],['section','Sezione']]
// Mostra solo correzioni che rigenerano l'intero piano. Non abbassare
// i carichi, non aggiungere utensili e non modificare le quote del mobile.
export function correctionOptions(p,m){
  if(!m.issues.length||p.method==='none'&&!hasBackDomino(p))return []
  const rows=routeCorrections(p,m)
  function check(key,label,params,profile){
    const q={...p,...params,domino:{...p.domino,...profile}}
    let trial
    try{trial=design(q)}catch{return null}
    if(!trial.issues.length)rows.push({key,label,q,inventory:trial.inventory})
    return trial
  }
  if(m.auto.joints.length)check('auto','Usa la proposta automatica',{},{mode:'auto'})
  if(p.domino.reference!=='center')check('center','Centra le asole nello spessore',{},{reference:'center'})
  if(p.domino.fit==='wide')check('play','Riduci il gioco a 6 mm',{},{fit:'play'})
  if(p.domino.fit!=='tight')check('tight','Usa solo asole precise',{},{fit:'tight'})
  let probe=m
  for(let i=0;i<4&&probe?.suggestedMargin!=null;i++){
    const margin=probe.suggestedMargin
    probe=check('margin','Riduci il margine a '+mm(margin),{margin},{})
  }
  return rows
}

export function dominoPage(p,m,index,mark,mode,webgl,ui){
  const {act,multi,table,cell,warn,heading}=ui,j=m.joints[index]
  const tools=j?act('mortiseCSV','Mortase CSV','download','outline','title="Scarica mortase CSV"'):''
  let html=heading('Giunti DOMINO',m.joints.length+' giunti · '+m.tenons.length+' tasselli · '+m.mortises.length+' mortase',tools)
  const locks=m.connectors
  if(locks&&(locks.groups.length||locks.missing.length)){
    html+=multi(locks.missing,item=>warn(connectorWarning(item)))+
      '<details class="card order"'+(!j?' open':'')+'><summary>Connettori smontabili · '+locks.groups.length+' kit · '+locks.cuts.length+' lavorazioni</summary>'+
      (locks.groups.length?'<p>'+fasteningText(locks)+'</p>':'')+
      '<p>Quote dal pannello finito. Vedi il lato e gli zeri U e V nelle tavole K. Conferma battute e accesso alla vite prima della lavorazione.</p>'+
      (connectorNotice(locks)?'<p>'+connectorNotice(locks)+'</p>':'')+
      (locks.cuts.length?act('kitView','Kit K in 3D','box','outline')+act('explodedOBJ','OBJ esploso','explode','outline'):'')+
      (!j&&locks.cuts.length?act('fullOBJ','OBJ assemblato','joint','outline')+act('cutOBJ','OBJ con sedi vuote','download','outline'):'')+
      (locks.cuts.length?table(cutTitles,multi(connectorRows(locks),row=>'<tr>'+multi(row,cell)+'</tr>'))+act('lockSheets','Tavole connettori','joint','outline')+act('locksCSV','Connettori CSV','download','outline'):'')+'</details>'
  }
  if(p.method==='none'&&!hasBackDomino(p))return html+multi(m.issues,warn)+'<div class="card order"><h2>Tasselli in legno esclusi</h2><p>Attiva DOMINO per ottenere i riferimenti di tracciatura.</p>'+act('enable','Attiva DOMINO','joint','outline')+'</div>'
  if(!j&&!m.issues.length)return html+multi(m.alerts,warn)+'<div class="card order"><h2>Nessuna mortasa prevista</h2><p>'+
    (p.mitres?.length?'I lati giuntati a 45° sono esclusi dalla tracciatura DOMINO a squadra. Verifica in tavola le coste e i fissaggi previsti.':'Non ci sono giunti a squadra idonei con le impostazioni scelte.')+
    '</p>'+act('toDraw','Tavole dei pannelli','ruler','outline')+'</div>'
  if(!j)return html+multi(m.issues,warn)+'<div class="card order"><h2>Tracciatura sospesa</h2><p>Non vengono prodotte mortase, tasselli o esportazioni parziali. La distinta dei pannelli resta disponibile.</p>'+
    multi(correctionOptions(p,m),option=>'<div class="dfFix"><div><b>'+option.label+'</b><p>'+(option.details?option.details.join('<br>'):inventoryText(option.inventory)+' mm · carichi e pannelli invariati')+'</p></div>'+
      act('fixJoint','Applica','check','outline','data-fix="'+option.key+'" aria-label="Applica · '+option.label+'"')+'</div>')+
    act('dominoRules','Controlla i criteri','help','link')+'</div>'
  const o=j.profile,aperture=o.width+(mark?j.relief:0),other=q=>m.parts.find(a=>a.id===q).name
  const select='<select id="dfChoose" aria-label="Giunto da ispezionare">'+multi(m.joints,(q,i)=>'<option value="'+i+'" '+(index===i?'selected':'')+'>'+title(q,i)+'</option>')+'</select>'
  const row=(a,b)=>'<div><span>'+a+'</span><b>'+b+'</b></div>'
  const section=!webgl||mode==='section'
  const a=m.parts.find(o=>o.id===j.edge),b=m.parts.find(o=>o.id===j.face)
  const editJoint=!p.family&&a&&b&&!a.bevel&&!b.bevel&&editablePair({a,b})
  const sag=shelfCheck(p,m).find(o=>o.high)
  if(sag)html+=warn('<b>'+sag.ids[0]+' supera la freccia obiettivo.</b> '+mm(sag.sag)+' stimati su '+mm(p.load.limit)+'. Aggiungere tasselli non riduce la freccia calcolata. '+act('toAnalysis','Controlla la luce e gli appoggi','chart','link'))
  html+=multi(m.alerts,warn)+'<div class="card df"><div class="dfTop"><div class="dfLine">'+
    '<h2>'+other(j.edge)+' → '+other(j.face)+'</h2>'+select+'</div></div>'+
    '<div class="dfBody"><div class="dfStudio"><div class="float dfTabs" role="group" aria-label="Viste del giunto">'+
    (webgl?multi(lensModes,([key,label])=>act('lens',label,'','','data-mode="'+key+'" aria-pressed="'+(mode===key)+'"')):'<b>Sezione · WebGL 2 non disponibile</b>')+
    '</div><div id="dfViewport">'+(section?jointSection(p,j,m):'')+'</div>'+
    '<div class="dfLegend"><span><i></i>'+j.edge+' · costa</span><span><i></i>Tassello '+(mark+1)+'</span><span><i></i>'+j.face+' · faccia</span>'+
    (section?'':ui.iconAct('resetJoint','Ripristina il dettaglio','reset','compact'))+'</div></div>'+
    '<div class="dfFacts"><div class="dfLine"><h3>Scelta '+method(p,j).toLowerCase()+'</h3><span>Ø '+o.d+'</span></div>'+
    '<strong>'+o.label+' mm</strong><p>'+j.marks.length+' tasselli · '+2*j.marks.length+' mortase</p>'+
    '<div class="dfNumbers">'+row('Centro '+startOf(j)+' · costa',mm(j.marks[mark]+(j.edgeOffset||0)))+
    (j.setback?row('Centro '+startOf(j)+' · faccia',mm(j.marks[mark]+(j.faceOffset??j.setback))):'')+
    row('Profondità in costa',mm(o.edgeDepth))+row('Profondità in faccia',mm(o.faceDepth))+
    (o.through?row('Uscita sul retro',o.proud?'+'+mm(o.proud):'A filo'):row('Residuo sotto il fondo',mm(o.skin)))+row('Spalla minima in costa',mm(o.cheek))+
    row('Aperture costa / faccia',o.width+' / '+mm(aperture))+'</div>'+
    (webgl?act('seeTenons','Nel mobile 3D','eye','link'):'')+
    (editJoint?act('editJoints','Serraggio 3D','joint','link','data-edge="'+j.edge+'" data-face="'+j.face+'"'):'')+'</div></div>'+
    '<div class="dfSub">'+diagram(p,m,j,mark,ui)+reasoning(p,m,j,ui)+'</div></div>'
  if(o.through)html+=warn(passNote(p,o)+' Verifica la lavorazione passante su un campione.')
  if(o.d===4&&!o.through)html+=warn('<b>Fresa corta speciale D 4-NL 11.</b> Tacca 20 mm per 10 mm effettivi su ciascun pezzo. Controlla di avere l’utensile dedicato.')
  html+='<div class="card order dfTrace"><div class="dfLine"><h2>Tracciatura · mm</h2><b>'+inventoryText(m.inventory)+'</b></div>'+
    '<p>Guarda il progetto dal fronte. Ogni riga indica le origini dell’asse e dei centri sul singolo pezzo. Asse in costa '+edgeReference(p)+'. C indica la costa e F la faccia. Se le origini sono sfalsate, leggi le due serie di centri separatamente.</p>'+
    table(['Giunto','Costa','Faccia','Impronta','Asse','Tasselli','C / F','Centri · origine'],multi(m.joints,(q,i)=>'<tr data-jointrow="'+i+'" class="'+(index===i?'current':'')+'">'+
      cell(act('jointrow','G'+(i+1),'','link','data-index="'+i+'"'))+cell(q.edge+' · '+q.end)+cell(q.face+' · '+q.side)+
      cell(fmt(q.lo)+' – '+fmt(q.hi))+cell(fmt(q.at)+' '+ref(q))+cell(size(q))+cell(q.profile.edgeDepth+' / '+fmt(q.profile.faceDepth)+(q.profile.through?' pass.':''))+cell(startOf(q)+' · '+markLabels(q).join(' / ')+(q.paired?' *':''))+'</tr>'))+'</div>'+
    '<div class="card order dfFiles"><h2>Modello lavorato</h2><p>OBJ in mm, con oggetti separati. Scegli i soli pannelli fresati per riconoscere le asole. Per conservare tutte le regolazioni, salva anche il progetto.</p>'+
    '<div class="buttonRow">'+act('cutOBJ',locks?.cuts.length?'Pannelli con mortase e sedi K':'Pannelli con mortase','download','outline')+act('fullOBJ',locks?.cuts.length?'Con tasselli e connettori':'Con tasselli','box','outline')+act('tryMilled','Verifica le asole','eye','link')+'</div></div>'+
    warn(p.domino.machine==='xl'?'DF 700 XL · Controlla gli affondi sul pezzo e il riferimento di ogni fila. Prova su scarto.':'Quote nominali da provare su scarto. La suola fissa della DF 500 Q ha l’asse a 10 mm'+(p.t===20?'.':', diverso dalla metà dello spessore.')+' Verifica sempre riferimento, fresa e spessore reale. * File sfalsate. Le quote dello zoccolo partono dal basso. Verifica gli accoppiamenti su scarto.')
  return html
}
