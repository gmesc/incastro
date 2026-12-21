import {gripLabel,toolsOf} from './prese.js'
import {shortSide} from './coste.js'
import {fmt} from './misure.js'
import {esc} from './shop-dati.js'
import {cutoutRows} from './piani.js'
import {grainSummary} from './venatura.js'

// Le schede usano i codici del modello effettivo, inclusi i prefissi della cucina.
export function shopFloorPages(model,layout,worktops=[]){
  const pages=[]
  function paginate(title,subtitle,headers,rows,count){
    for(let i=0;i<rows.length;i+=count){
      const data=rows.slice(i,i+count)
      pages.push(`<div class="sp-title"><h2>${title}</h2><span>${i+1}–${i+data.length} / ${rows.length}</span></div><p>${subtitle}</p>
        <table><thead><tr>${headers.map(h=>'<th>'+esc(h)+'</th>').join('')}</tr></thead>
        <tbody>${data.map(r=>'<tr>'+r.map(x=>'<td>'+esc(String(x))+'</td>').join('')+'</tr>').join('')}</tbody></table>`)
    }
  }
  paginate('Prese fresate','Coordinate in mm sulla faccia finita vista in opera, dal basso a sinistra. Per le gole sono indicati costa e ingombro. Raggi e sezione nella tavola del pezzo. Verifica il profilo su un provino.',
    ['Pezzo','Presa','Centro X / Y','Ingombro X × Y','Prof.','Utensili indicativi'],model.parts.filter(o=>o.recess).map(o=>{
      const r=o.recess
      return [o.id,gripLabel(r),r.type==='lip'?'Tutta la costa':[r.x,r.y].map(fmt).join(' / '),[r.w,r.h].map(fmt).join(' × '),r.through?'Passante':fmt(r.depth),toolsOf(r).map(t=>t.title).join(' + ')]
    }),13)
  paginate('Ante scorrevoli','Controlla l’ordine di montaggio, i fermi e il sistema antisgancio. La pista 1 è quella anteriore. Verso guardando le ante.',
    ['Pezzo','Pista','Verso','Corsa mm','Anta attiva'],model.parts.filter(o=>o.slide).map(o=>[o.id,o.slide.track,o.slide.direction>0?'Destra':'Sinistra',fmt(o.slide.travel),o.slide.active?'Sì':'No']),18)
  const angles=model.parts.flatMap(o=>(o.mitres||[]).map(c=>[o.id,c.edge,c.other||'Libera',c.longFace,fmt(o.size[c.axis]),fmt(shortSide(o,c.axis))]))
  paginate('Coste a 45°','Quote in mm lungo l’asse perpendicolare alla costa. La misura corta considera entrambe le estremità. Controlla le coppie a secco e usa la tavola del pezzo per il verso del taglio.',
    ['Pezzo','Costa','Incontro','Punta lunga','Misura lunga','Misura corta'],angles,23)
  if(model.tableHardware)paginate('Ferramenta del tavolo','Quantità di progetto. Definisci viti, misure e forature con la scheda dei componenti scelti.',
    ['Accessorio','Pezzi','Verifica'],model.tableHardware.map(r=>[r.name,r.qty,r.note]),10)
  const devices=model.devices||[],checks=model.fitIssues||[],notes=model.fitNotes||[]
  const [, ...cuts]=cutoutRows(model)
  paginate('Piani di lavoro','X dal lato sinistro della cucina, Y dal pavimento al lato inferiore. Distanza dalla parete misurata fino al bordo posteriore.',
    ['Codice','X','Y','Parete','L × P × s','Finitura','Scassi'],worktops.map(o=>[o.id,fmt(o.xyz[0]),fmt(o.xyz[1]),fmt(o.xyz[2]+model.D),
      [o.a,o.b,o.t].map(fmt).join(' × '),o.material,o.cutouts.length]),16)
  paginate('Scassi passanti','Dal lato superiore. Misura il centro X da sinistra e Y dal fronte del singolo grezzo. R è il raggio degli angoli. Prima di tagliare verifica la dima reale e i controlli di posa.',
    ['Pezzo','ID','Tipo','Articolo','X','Y','L','P','R','s','Dima'],cuts,13)
  paginate('Apparecchi e accessori','Ingombri indicativi. I prezzi in CHF sono quelli salvati nella composizione. Per le quote di taglio usa le tavole dei pannelli e conferma la variante con il produttore.',
    ['Posizione','Articolo','Codice','L × H × P','Movimento','CHF'],devices.map(a=>[a.id||'EL1',a.name,a.ref?.code||'—',a.size.map(fmt).join(' × '),
      a.link==='fixed'?'Fisso':a.link==='sliding'?'Slitta':'—',a.ref?.price==null?'Da quotare':fmt(a.ref.price)]),10)
  paginate('Controlli di posa','Risolvi le criticità prima di utilizzare le quote. Verifica con il produttore appoggi, fissaggi e passaggi degli impianti.',
    ['Stato','Verifica'],[...checks.map(s=>['Criticità',s]),...notes.map(s=>['Nota',s])],12)
  paginate('Venatura continua','Tieni a vista il lato segnato e conserva l’ordine dei pannelli nel foglio. Le dimensioni del gruppo comprendono i solchi della lama.',
    ['Gruppo e pezzi in ordine di taglio'],grainSummary(layout).map(s=>[s]),12)
  return pages
}
