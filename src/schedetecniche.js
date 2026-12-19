import {strips,stripSVG,stripCSS,printStrips,standaloneStrips} from './riscontri.js'
import {drawingBook,pageSVG,standaloneDrawings,printDrawings,printCSS} from './tavole.js'

export function drawingController({act,multi,dims,warn},saveFile){
  let pageIndex=0,scope='all',zoom=1
  const pick=(m,sel)=>m.parts.find(o=>o.id===sel)||m.parts[0]
  const pages=(p,m,sel)=>scope==='strips'?strips(p,m,pick(m,sel)):drawingBook(p,m,scope==='panel'?pick(m,sel).id:scope)
  const pageCount=n=>n===1?'1 pagina':n+' pagine'
  function current(p,m,sel){
    const list=scope==='strips'?pages(p,m,sel):drawingBook(p,m,pick(m,sel).id)
    return list[Math.min(pageIndex,list.length-1)]
  }
  function select(p,m,id,joint){
    scope='panel'
    pageIndex=joint===undefined?0:Math.max(0,drawingBook(p,m,id).findIndex(page=>page.groups.some(g=>g.joint===+joint)))
  }
  function page(p,m,sel,webgl,unplaced){
    const panel=pick(m,sel),i=m.parts.indexOf(panel)
    const bands=strips(p,m,panel)
    if(scope==='strips'&&!bands.length)scope='panel'
    const actual=scope==='strips'
    const list=actual?bands:drawingBook(p,m,panel.id)
    pageIndex=Math.min(pageIndex,list.length-1)
    const selected=list[pageIndex],hasWork=m.mortises.length||m.groove
    if(scope==='milled'&&!hasWork)scope='all'
    const n=pages(p,m,sel).length
    const option=(k,name,current)=>'<option value="'+k+'" '+(k===current?'selected':'')+'>'+name+'</option>'
    const choose='<select id="tp-panel" aria-label="Pannello da visualizzare">'+multi(m.parts,o=>option(o.id,o.id+' · '+o.name,panel.id))+'</select>'
    const range='<select id="tp-scope" aria-label="Pagine da stampare o scaricare">'+option('all','Tutti i pannelli',scope)+option('panel','Solo '+panel.id,scope)+
      (hasWork?option('milled','Solo pezzi lavorati',scope):'')+(bands.length?option('strips','Strisce 1:1 · '+panel.id,scope):'')+'</select>'
    const pagination=list.length>1?'<div class="tp-switch">'+multi(list,(entry,i)=>act('drawingPage',actual?'Gruppo '+entry.batch+' · '+(entry.n+1)+'/'+entry.total:(i+1)+' · '+entry.face.label,null,'','data-index="'+i+'" aria-pressed="'+(i===pageIndex)+'"'))+'</div>':''
    const controls=act('prevDrawing','','next','','aria-label="Pannello precedente" '+(!i?'disabled':''))+choose+
      act('nextDrawing','','next','','aria-label="Pannello successivo" '+(i===m.parts.length-1?'disabled':''))+
      '<div class="tp-tools">'+(bands.length?act('strips',actual?'Tavola quotata':'Strisce 1:1','ruler','link'):'')+act('drawingZoom',zoom===1?'Ingrandisci':'Adatta',zoom===1?'plus':'fit','link')+
      act('drawingSVG','SVG','download','link','title="Scarica il disegno visibile"')+
      (webgl?act('isolate','Pezzo 3D','box','link','data-id="'+panel.id+'" data-side="'+(selected.face?.side||'')+'"'):'')+act('sheetPart','Nel foglio','cut','link','data-id="'+panel.id+'"')+'</div>'
    const joins=selected.groups?.length?'<div class="tp-links"><span>Dettagli DOMINO</span>'+multi(selected.groups,g=>act('jointrow',g.code+' con '+g.other,'joint','link','data-index="'+g.joint+'"'))+'</div>':''
    return '<div class="head"><div><h1>Tavole di officina</h1><p>'+m.parts.length+' pannelli · '+m.mortises.length+' mortase · '+m.parts.filter(o=>o.groove).length+' scanalature</p></div>'+
      '<div>'+range+act('drawingHTML',actual?'Strisce HTML':'Fascicolo HTML','download','outline')+act('print','Stampa · '+pageCount(n),'print','primary')+'</div></div>'+
      (m.issues.length?warn('Piano DOMINO sospeso. Le tavole riportano solo le lavorazioni disponibili. '+act('toJoint','Controlla i giunti',null,'link')):'')+
      (unplaced?warn('Il piano di taglio ha pezzi fuori formato. Le tavole restano disponibili per verificare le misure. '+act('toCut','Controlla il taglio',null,'link')):'')+
      '<div class="tp-controls">'+controls+'</div>'+pagination+
      '<div class="tp-roll"><div style="width:'+zoom*100+'%">'+(actual?stripSVG(selected):pageSVG(selected))+'</div></div>'+
      (actual?'<p class="note">Stampa al 100% e misura la barra da 100 mm e il quadrato da 10 mm. Se la stampa è ridotta o deformata, usa le quote numeriche della tavola.</p>':
      joins+'<p class="note">A4 orizzontale · '+dims(panel.a,panel.b,panel.t)+' mm. Le quote numeriche sono in millimetri. Le viste hanno scale diverse. Per lavorare usa le quote, senza ricalcare il disegno. Il fascicolo si apre anche senza Incastro.</p>')
  }
  function download(p,m,sel,svg){
    const sheet=current(p,m,sel)
    if(scope==='strips'){
      const file=' - Strisce '+sheet.piece.id
      if(svg)return saveFile(file+' - '+sheet.index+'.svg',stripSVG(sheet),'image/svg+xml;charset=utf-8')
      return saveFile(file+'.html',standaloneStrips(p,pages(p,m,sel)),'text/html;charset=utf-8')
    }
    if(svg)return saveFile(' - '+sheet.piece.id+' - '+sheet.number+'.svg',pageSVG(sheet),'image/svg+xml;charset=utf-8')
    const name=scope==='all'?'completo':scope==='milled'?'lavorazioni':sheet.piece.id
    saveFile(' - Tavole '+name+'.html',standaloneDrawings(p,pages(p,m,sel)),'text/html;charset=utf-8')
  }
  function print(p,m,sel,host){
    if(scope==='strips'){host.innerHTML='<style>'+stripCSS+'</style>'+printStrips(pages(p,m,sel));return}
    host.innerHTML='<style>'+printCSS+'</style>'+printDrawings(pages(p,m,sel))
  }
  return {page,select,print,download,pick,
    toggleStrips(){scope=scope==='strips'?'panel':'strips';pageIndex=0},
    setScope(value){scope=value;pageIndex=0},setPage:i=>pageIndex=i,toggleZoom:()=>zoom=zoom===1?1.6:1}
}
