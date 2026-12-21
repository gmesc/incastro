import {ocrEditor,ocrTools,ocrReview,ocrProposals} from './ocreditor.js'
import {dimensionFields,textSuggestions} from './pdfquote.js'
import {dimensionKey,importDimensions} from './dime-ferramenta.js'
import {fieldTitle} from './quote-inventario.js'
import {esc} from './shop-dati.js'

export const readingPanel=()=>'<div class="fitReading">'+ocrTools()+
  '<div class="readColumns"><div class="readOriginal"><div data-scan></div>'+
  '<p data-reading></p>'+ocrReview()+
  '<details data-text-view><summary>Testo del PDF</summary><pre></pre></details></div>'+
  '<div class="readReview"><p data-how></p><div data-proposals></div>'+
  '<label class="pickCheck"><input type="checkbox" data-agree>Ho controllato sulla scheda le quote selezionate e le unità.</label>'+
  '<button type="button" class="outline" data-use disabled>Usa le quote selezionate</button></div></div></div>'

export function readDimensions(form,api){
  const panel=form.querySelector('.fitReading'),find=k=>panel.querySelector('[data-'+k+']')
  const agree=find('agree'),apply=find('use'),items=find('proposals')
  let source,rows=[],target,ocrRatio=0
  const ocr=ocrEditor(panel,lines=>{
    if(lines)ocrRatio=ocrProposals(lines,target).ratio||0
    refresh(true)
  })
  function clear(){
    source=null;rows=[];ocrRatio=0;ocr.clear()
    find('scan').replaceChildren()
    panel.querySelector('pre').textContent=''
    items.replaceChildren()
    agree.checked=false;apply.disabled=true
  }
  const selected=()=>rows.filter(o=>o.box.checked)
  const reset=()=>{agree.checked=false;apply.disabled=true}
  function refresh(preserve=false){
    if(!source)return
    const {sheet}=source,p=api.profile()
    target=api.target()
    const text=textSuggestions(sheet.lines,target)
    const all=[...text.fields,...dimensionFields(sheet,target),...ocr.proposals(target)]
    const prior=preserve?rows:[]
    items.replaceChildren()
    rows=[]
    reset()
    for(const q of all){
      const k=dimensionKey(p,q.key)
      if(!k||rows.some(r=>r.key===k&&r.q.value===q.value))continue
      const row=document.createElement('div'),saved=prior.find(r=>r.key===k&&r.q.value===q.value)
      row.className='pdf-field'
      const title=fieldTitle(p,k)
      row.innerHTML='<label class="pickCheck"><input type="checkbox" data-read-key="'+esc(k)+'">'+esc(title)+'</label>'+
        '<input type="text" aria-label="'+esc(title)+'"><small></small>'
      const [box,value]=row.querySelectorAll('input')
      value.value=saved?saved.value.value:q.value
      box.checked=!!saved?.box.checked
      row.querySelector('small').textContent=q.source+' · '+q.note
      const link=ocr.sourceLink(q)
      if(link)row.append(link)
      box.onchange=()=>{
        if(box.checked)for(const r of rows)if(r.key===k&&r.box!==box)r.box.checked=false
        reset()
      }
      value.oninput=()=>{box.checked=true;box.onchange()}
      items.append(row)
      rows.push({key:k,q,box,value})
    }
    for(const option of find('ocr-dest').options)option.hidden=!!option.value&&!dimensionKey(p,option.value)
    if(find('ocr-dest').selectedOptions[0]?.hidden)find('ocr-dest').value=''
    find('how').textContent=rows.length?'Scegli le quote da trasferire. Puoi correggere ogni valore prima di confermarlo.':
      'Nessuna quota associata a questa dima. Puoi leggere la scansione con OCR o ricalcare il disegno.'
    find('reading').textContent='Pagina '+source.n+' · '+sheet.circles.length+' possibili centri. Il testo e i contorni sono proposte da verificare.'
    const ratio=text.ratio||ocrRatio
    api.proposals(rows.length,ratio)
  }
  function load(data){
    clear()
    source=data
    const {canvas,sheet}=source
    canvas.setAttribute('aria-label','Pagina originale del disegno tecnico')
    find('scan').append(canvas)
    find('text-view').hidden=!sheet.lines.length
    find('text-view').querySelector('pre').textContent=sheet.lines.join('\n')
    if(document.getElementById('ocr-worker'))ocr.setup({canvas,sheet,manual:true})
    refresh()
  }
  agree.onchange=()=>{apply.disabled=!agree.checked||!selected().length}
  apply.onclick=()=>{
    if(!agree.checked||!selected().length)return
    try{
      const q=importDimensions(api.profile(),Object.fromEntries(selected().map(r=>[r.key,r.value.value])))
      api.transfer(q,selected().map(r=>r.key))
      reset()
    }catch(e){api.error(e.message)}
  }
  return {load,clear,refresh}
}
