import {connectorWarning} from './connettori.js'
import {esc} from './shop-dati.js'
import {hardwareWork} from './ferramenta.js'
import {strips,drillStrips,gripStrips,stripSVG,stripCSS,printStrips,standaloneStrips} from './riscontri.js'
import {drawingBook,pageSVG,standaloneDrawings,printDrawings,printCSS} from './tavole.js'

export function drawingController({act,multi,dims,warn},saveFile){
  let pageIndex=0,scope='all',zoom=1,focusHole=''
  const actual=()=>scope==='strips'||scope==='drill'||scope==='grip'
  const hasHardware=m=>m.holes.length||m.notches.length
  const choices=m=>scope==='locks'&&m.connectors?.cuts.length?m.parts.filter(o=>m.connectors.cuts.some(h=>h.part===o.id)):scope==='hardware'&&hasHardware(m)?m.parts.filter(o=>m.holesByPart[o.id]||o.notches):m.parts
  const pick=(m,sel)=>choices(m).find(o=>o.id===sel)||choices(m)[0]
  const pages=(p,m,sel)=>actual()?(scope==='grip'?gripStrips:scope==='drill'?drillStrips:strips)(p,m,pick(m,sel)):drawingBook(p,m,scope==='panel'?pick(m,sel).id:scope)
  const preview=(p,m,sel)=>actual()||scope==='mount'?pages(p,m,sel):drawingBook(p,m,pick(m,sel).id).filter(pg=>scope==='locks'?pg.locks:scope!=='hardware'||pg.holes)
  const pageCount=n=>n===1?'1 pagina':n+' pagine'
  function current(p,m,sel){
    const list=preview(p,m,sel)
    return list[Math.min(pageIndex,list.length-1)]
  }
  function select(p,m,id,joint,hole,grip=false,routes=false,detail){
    focusHole=hole||''
    if(detail!==undefined){
      scope='panel'
      const op=m.parts.find(o=>o.id===id)?.operations?.[+detail]
      pageIndex=Math.max(0,drawingBook(p,m,id).findIndex(a=>a.detail&&a.detail.op===op))
      return
    }
    if(grip||routes){
      scope='panel'
      pageIndex=Math.max(0,drawingBook(p,m,id).findIndex(page=>routes?page.routes:page.grip))
      return
    }
    if(hole){
      scope='panel'
      pageIndex=Math.max(0,drawingBook(p,m,id).findIndex(page=>page.locks?.some(h=>h.id===hole)||page.holes?.some(h=>h.id===hole)||page.piece.notches?.some(h=>h.id===hole)))
      return
    }
    scope='panel'
    pageIndex=joint===undefined?0:Math.max(0,drawingBook(p,m,id).findIndex(page=>page.groups.some(g=>g.joint===+joint)))
  }
  function page(p,m,sel,webgl,unplaced){
    if(scope==='locks'&&!m.connectors?.cuts.length||scope==='mount'&&!m.mount||scope==='hardware'&&!hasHardware(m))scope='all'
    const panel=pick(m,sel),parts=choices(m),i=parts.indexOf(panel)
    const bands=strips(p,m,panel),drill=drillStrips(p,m,panel),grips=gripStrips(p,m,panel)
    if(scope==='strips'&&!bands.length||scope==='drill'&&!drill.length||scope==='grip'&&!grips.length)scope='panel'
    const list=preview(p,m,sel)
    pageIndex=Math.max(0,Math.min(pageIndex,list.length-1))
    const selected=list[pageIndex],hasWork=m.connectors?.cuts.length||m.mortises.length||m.groove||hasHardware(m)||m.parts.some(o=>o.routes?.length||o.recess||o.mitres?.length||o.cutouts?.length)
    if(scope==='milled'&&!hasWork)scope='all'
    const lock=selected.locks?.find(h=>h.id===focusHole)||selected.locks?.[0]
    const n=pages(p,m,sel).length
    const option=(k,name,current)=>'<option value="'+k+'" '+(k===current?'selected':'')+'>'+name+'</option>'
    const choose='<select id="tp-panel" aria-label="Pannello da visualizzare">'+multi(parts,o=>option(o.id,o.id+' · '+o.name,panel.id))+'</select>'
    const range='<select id="tp-scope" aria-label="Pagine da stampare o scaricare">'+option('all','Tutti i pannelli',scope)+(m.mount?option('mount','Posa a parete',scope):'')+option('panel','Solo '+panel.id,scope)+
      (m.connectors?.cuts.length?option('locks','Connettori smontabili',scope):'')+(hasWork?option('milled','Solo pezzi lavorati',scope):'')+(hasHardware(m)?option('hardware',m.notches.length?'Ferramenta · fori e scassi':'Solo forature ferramenta',scope):'')+(grips.length?option('grip','Presa 1:1 · '+panel.id,scope):'')+(drill.length?option('drill','Fori 1:1 · '+panel.id,scope):'')+(bands.length?option('strips','Strisce 1:1 · '+panel.id,scope):'')+'</select>'
    const pagination=list.length>1?'<div class="tp-switch">'+multi(list,(entry,i)=>act('drawingPage',entry.drill||entry.grip?(i+1)+' · '+entry.group:actual()?'Gruppo '+entry.batch+' · '+(entry.n+1)+'/'+entry.total:(i+1)+' · '+entry.face.label,null,'','data-index="'+i+'" aria-pressed="'+(i===pageIndex)+'"'))+'</div>':''
    const controls=scope==='mount'?'<b>'+selected.face.label+'</b><div class="tp-tools">'+
      act('drawingZoom',zoom===1?'Ingrandisci':'Adatta',zoom===1?'plus':'fit','link')+
      act('drawingSVG','SVG','download','link')+(webgl?act('seeRear','Vista posteriore','box','link'):'')+'</div>':act('prevDrawing','','next','','aria-label="Pannello precedente" '+(!i?'disabled':''))+choose+
      act('nextDrawing','','next','','aria-label="Pannello successivo" '+(i===parts.length-1?'disabled':''))+
      '<div class="tp-tools">'+(grips.length?act('gripStrips',scope==='grip'?'Tavola della presa':'Presa 1:1','ruler','link','data-id="'+panel.id+'"'):'')+
      (drill.length?act('drillStrips',scope==='drill'?'Tavola quotata':'Fori 1:1','ruler','link','data-id="'+panel.id+'"'):'')+
      (bands.length&&scope!=='drill'?act('strips',scope==='strips'?'Tavola quotata':drill.length?'DF / OF 1:1':'Strisce 1:1','ruler','link','data-id="'+panel.id+'"'):'')+act('drawingZoom',zoom===1?'Ingrandisci':'Adatta',zoom===1?'plus':'fit','link')+
      act('drawingSVG','SVG','download','link','title="Scarica il disegno visibile"')+
      act('showPart','Nel modello','eye','link','data-id="'+panel.id+'"')+
      (webgl?act('isolate','Pezzo 3D','box','link','data-id="'+panel.id+'" data-side="'+(selected.face?.side||'')+'" data-hole="'+(lock?.id||'')+'"'):'')+act('sheetPart','Nel foglio','cut','link','data-id="'+panel.id+'"')+'</div>'
    const joins=lock&&webgl?multi(selected.locks,c=>{
      const kit=m.connectors.groups.find(g=>g.id===c.kit)
      return '<div class="tp-links">'+act('kitView','Kit '+c.kit+' in 3D','explode','outline','data-kit="'+c.kit+'"')+multi(kit.holes,h=>
        act('isolate',h.id+' · '+h.part+' · '+h.job,'box','link','data-id="'+h.part+'" data-hole="'+h.id+'"'))+'</div>'
    }):selected.groups?.length?'<div class="tp-links"><span>Dettagli DOMINO</span>'+multi(selected.groups,g=>act('jointrow',g.code+' con '+g.other,'joint','link','data-index="'+g.joint+'"'))+'</div>':''
    const features=[...(selected.holes||[]),...(panel.notches||[])]
    const mountWork=features.some(h=>h.kind==='hanger'||h.mount),bayWork=features.find(h=>!['hanger','threaded'].includes(h.kind)&&!h.mount)
    const inserts=new Map(features.filter(h=>h.kind==='threaded').map(o=>[o.articleId,o]))
    const codes=new Set(features.map(h=>h.group)),peers=new Map()
    for(const h of features)if(h.kind!=='hanger'&&h.kind!=='threaded')peers.set(h.other,'')
    for(const h of hardwareWork(m))if(h.part!==panel.id&&codes.has(h.group)&&!peers.get(h.part))peers.set(h.part,h.id)
    const links=selected.holes?'<div class="tp-links"><span>Abbinamenti</span>'+multi([...peers],([id,code])=>
      act('drawing',id,'ruler','link','data-id="'+id+'" data-hole="'+code+'"')
    )+multi([...inserts.values()],h=>act('insertArticle',esc('Shop · '+h.other),'diagonal','link','data-hole="'+h.id+'"'))+
      (bayWork?act('hardware','Regola ferramenta','edit','link','data-bay="'+bayWork.bay+'"'):'')+
      (mountWork?act('hardware','Regola pensile','edit','link','data-pensile="1"')+act('mountPage','Posa a parete','ruler','link'):'')+'</div>':''
    return '<div class="head"><div><h1>Tavole di officina</h1><p>'+m.parts.length+' pannelli · '+m.mortises.length+' mortase · '+m.parts.reduce((n,o)=>n+Number(!!o.groove)+(o.routes?.length||0),0)+' scanalature'+(p.mitres?.length?' · '+m.parts.reduce((n,o)=>n+(o.mitres?.length||0),0)+' coste a 45°':'')+(m.holes.length?' · '+m.holes.length+' fori':'')+(m.notches.length?' · '+m.notches.length+' scassi':'')+'</p></div>'+
      '<div>'+range+(hasHardware(m)?act('hardwareCSV',m.notches.length?'CSV ferramenta':'CSV fori','download','link'):'')+act('drawingHTML',actual()?'Riscontri HTML':'Fascicolo HTML','download','outline')+act('print','Stampa · '+pageCount(n),'print','primary')+'</div></div>'+
      (m.connectors?.missing.map(item=>warn(esc(connectorWarning(item)))).join('')||'')+
      (m.recessIssues?.length?warn('Prese sospese. '+esc(m.recessIssues[0])+' '+act('grip','Regola presa',null,'link')):'')+
      (m.hardwareIssues.length?warn('Forature ferramenta sospese. '+m.hardwareIssues[0]+' '+act('hardware','Verifica',null,'link')):'')+
      (m.hardwareWarnings.length?warn(m.hardwareWarnings[0]):'')+
      (m.issues.length?warn('Piano DOMINO sospeso. Le tavole riportano solo le lavorazioni disponibili. '+act('toJoint','Controlla i giunti',null,'link')):'')+
      (unplaced?warn('Il piano di taglio ha pezzi fuori formato. Le tavole restano disponibili per verificare le misure. '+act('toCut','Controlla il taglio',null,'link')):'')+
      '<div class="tp-controls">'+controls+'</div>'+pagination+
      '<div class="tp-roll"><div style="width:'+zoom*100+'%">'+(actual()?stripSVG(selected):pageSVG(selected))+'</div></div>'+
      (scope==='grip'?'<p class="note">Stampa al 100% e verifica le due barre da 100 mm. La sagoma e la sezione riproducono il pezzo finito. Definisci la dima e la compensazione con l’utensile reale.</p>':scope==='drill'?'<p class="note">Stampa al 100% e verifica le due barre da 100 mm. Ogni tratto ha il proprio punto di riferimento. Usa la tavola quotata per verificare i centri, i diametri e le profondità.</p>':actual()?'<p class="note">Stampa al 100% e misura la barra da 100 mm e il quadrato da 10 mm. Se la stampa è ridotta o deformata, usa le quote numeriche della tavola.</p>':
      scope==='mount'?'<p class="note">A4 orizzontale · Quote in mm. Verifica le misure con il sistema di aggancio scelto prima di lavorare.</p>':
      links+joins+'<p class="note">A4 orizzontale · '+dims(panel.a,panel.b,panel.t)+' mm. Le quote numeriche sono in millimetri. Le viste hanno scale diverse. Per lavorare usa le quote, senza ricalcare il disegno. Il fascicolo si apre anche senza Incastro.</p>')
  }
  function download(p,m,sel,svg){
    const sheet=current(p,m,sel)
    if(actual()){
      const file=(scope==='grip'?' - Presa in scala ':scope==='drill'?' - Riscontri fori ':' - Strisce ')+sheet.piece.id
      if(svg)return saveFile(file+' - '+sheet.index+'.svg',stripSVG(sheet),'image/svg+xml;charset=utf-8')
      return saveFile(file+'.html',standaloneStrips(p,pages(p,m,sel)),'text/html;charset=utf-8')
    }
    if(svg&&scope==='mount')return saveFile(' - Posa a parete.svg',pageSVG(sheet),'image/svg+xml;charset=utf-8')
    if(svg)return saveFile(' - '+sheet.piece.id+' - '+sheet.number+'.svg',pageSVG(sheet),'image/svg+xml;charset=utf-8')
    const name=scope==='mount'?'posa a parete':scope==='all'?'completo':scope==='milled'?'lavorazioni':scope==='hardware'?'forature':scope==='locks'?'connettori':sheet.piece.id
    saveFile(' - Tavole '+name+'.html',standaloneDrawings(p,pages(p,m,sel)),'text/html;charset=utf-8')
  }
  function print(p,m,sel,host){
    if(actual()){host.innerHTML='<style>'+stripCSS+'</style>'+printStrips(pages(p,m,sel));return}
    host.innerHTML='<style>'+printCSS+'</style>'+printDrawings(pages(p,m,sel))
  }
  return {page,select,print,download,pick,choices,
    toggleStrips(kind='strips',p,m,sel){
      if(kind==='grip'&&scope==='grip'){select(p,m,sel,undefined,'',true);return}
      const holes=kind==='drill'&&p?current(p,m,sel)?.holes||[]:[]
      const hole=holes.find(h=>h.id===focusHole)||holes[0]
      scope=scope===kind?'panel':kind
      focusHole=hole?.id||''
      pageIndex=hole?Math.max(0,preview(p,m,sel).findIndex(pg=>pg.holes?.some(h=>h.id===hole.id))):0
    },
    setScope(value){scope=value;pageIndex=0;focusHole=''},setPage:i=>{pageIndex=i;focusHole=''},toggleZoom:()=>zoom=zoom===1?1.6:1}
}
