import {whenClosed} from './runtime/dialog.js'
import {resource} from './runtime/resources.js'
import {wallGuess,wallTarget} from './pdfpensili.js'
import {wallPoints} from './profilipensili.js'
import {ocrEditor,ocrTools,ocrReview} from './ocreditor.js'
import {readNum,parsePattern} from './quoteprofilo.js'
import {vectorShapes,rasterShapes,assignShapes,mmPoint} from './pdfsagome.js'
import {isolateView,dimensionFields,dimensionLabels,geometryFields,textLines,textSuggestions,targets,titleOf,metric} from './pdfquote.js'
import {fmt} from './misure.js'

let library
async function reader(){
  if(!library){
    const [main,worker]=await resource('pdf-modules')
    const objectURL=s=>URL.createObjectURL(new Blob([s],{type:'text/javascript'}))
    const url=objectURL(main)
    try{
      const pdf=await import(url)
      pdf.GlobalWorkerOptions.workerSrc=objectURL(worker)
      library=pdf
    }finally{URL.revokeObjectURL(url)}
  }
  return library
}
// Anche l’editor dello Shop apre i documenti con gli stessi limiti, senza
// moduli esterni, script del PDF o annotazioni interattive.
export async function localPDF(data,current){
  if(!new TextDecoder().decode(data.subarray(0,1024)).includes('%PDF-'))
    throw Error('Il file non contiene un PDF riconoscibile.')
  const lib=await reader()
  if(!current())return
  const task=lib.getDocument({data,enableXfa:false,useWorkerFetch:false,useWasm:false,isEvalSupported:false,
    enableHWA:false,useSystemFonts:true,maxImageSize:25000000,verbosity:0})
  return {task,lib}
}

export const pdfPanel=()=>`<section id="hw-pdf" hidden>
  <div class="hw-row"><h3>Importa scheda tecnica</h3>
  <button type="button" class="outline" data-file>Apri PDF</button><input type="file" accept=".pdf,application/pdf" hidden data-pdf>
  <button type="button" class="link" data-clear hidden>Rimuovi PDF</button></div>
  <p>Analisi locale di una pagina alla volta. Il PDF resta in memoria finché chiudi l’editor o lo rimuovi. Il progetto salva solo le quote confermate.</p>
  <p class="pdf-info" role="status" data-status>Scegli una scheda PDF fino a 32 MB. Puoi anche trascinarla qui.</p>
  <div data-page hidden>
    <div class="pdf-tools">
      <label>Pagina<select data-pager></select></label>
      <label>Destinazione del disegno<select data-target>${Object.entries(targets).map(([v,t])=>'<option value="'+v+'">'+t+'</option>').join('')}</select></label>
      <label>Vista<select data-zoom><option value="1">Adatta</option><option value="1.75">175%</option><option value="3">300%</option><option value="5">500%</option></select></label>
    </div>
    ${ocrTools()}
    <div class="pdf-columns">
      <div>
        <div class="pdf-paper"><div data-image><canvas></canvas><svg xmlns="http://www.w3.org/2000/svg"></svg></div></div>
        <div class="hw-row"><button type="button" class="link" data-region>Isola vista</button>
        <button type="button" class="link" data-toggle>Deseleziona forme</button>
        <button type="button" class="link" data-origin>Indica origine</button>
        <button type="button" class="link" data-reset>Azzera riferimenti</button></div>
        <div data-step role="status"></div>
        <div class="pdf-tools">
          <label>Scala 1 : n<input type="text" inputmode="decimal" placeholder="n" data-scale></label>
          <label>Quota nota in mm<input type="text" inputmode="decimal" data-length placeholder="es. 32"></label>
          <button type="button" class="outline" data-measure>Calibra</button>
        </div>
        <div class="hw-row"><label><input type="checkbox" data-reverse> U verso sinistra</label><label><input type="checkbox" data-down> V verso il basso</label></div>
        <p data-how></p>
        <p>Con <b>Isola vista</b> indica due angoli opposti attorno al disegno e alle sue quote. Premi un segno per includerlo o escluderlo. Per calibrare inserisci una distanza reale e indica i due estremi sul disegno. Usa una sola vista in scala per volta. Il tratteggio indica le forme escluse.</p>
      </div>
      <div class="pdf-review">
        <h3>Quote da verificare</h3>
        <p data-count></p>
        ${ocrReview()}
        <div class="hw-row"><button type="button" class="link" data-text>Seleziona testo</button><button type="button" class="link" data-ocr hidden>Seleziona OCR</button><button type="button" class="link" data-geometry>Seleziona disegno</button></div>
        <div data-fields></div>
        <details><summary>Testo della vista</summary><pre data-lines></pre></details>
        <p>Quote in mm salvo indicazione. Verifica articolo, scala, assi, unità e profondità. I cerchi possono indicare altri dettagli. Per scassi e ganci il profilo viene specchiato sui due lati.</p>
        <label class="pdf-confirm"><input type="checkbox" data-ok> Ho verificato le quote selezionate sulla scheda.</label>
        <p data-effect></p>
        <button class="primary" data-transfer type="button" disabled>Trasferisci nell’editor</button>
        <p data-error role="alert" class="hw-error"></p>
      </div>
    </div>
  </div>
</section>`

export async function inspectPage(page,lib,canvas){
  const view=page.getViewport({scale:1}),{width,height}=view
  if(!Number.isFinite(width+height)||width<=0||height<=0||Math.max(width,height)>15000)throw Error('Formato della pagina non supportato.')
  const scale=Math.min(3.5,4200/Math.max(width,height),Math.sqrt(5000000/(width*height)))
  // Una scheda tecnica si rasterizza fuori schermo anche se la finestra è in secondo piano.
  const opts={annotationMode:lib.AnnotationMode.DISABLE,intent:'print'}
  const ops=await page.getOperatorList(opts)
  if(ops.fnArray.length>350000)throw Error('Pagina troppo complessa.')
  const vectors=vectorShapes(ops,lib.OPS,view)
  const content=await page.getTextContent()
  if(content.items.length>120000)throw Error('Pagina troppo complessa.')
  const lines=textLines(content,view),labels=dimensionLabels(content,view)
  const viewport=page.getViewport({scale})
  canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height)
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  await page.render({...opts,canvasContext:ctx,viewport,background:'#fff'}).promise
  const hasImages=ops.fnArray.some(n=>[lib.OPS.paintImageXObject,lib.OPS.paintInlineImageXObject,lib.OPS.paintImageMaskXObject].includes(n))
  if(hasImages&&(!vectors.circles.length||!vectors.notches.length||!vectors.wallCuts.length)){
    const raster=rasterShapes(ctx.getImageData(0,0,canvas.width,canvas.height),scale)
    if(!vectors.circles.length)vectors.circles=raster.circles
    if(!vectors.notches.length)vectors.notches=raster.notches
    if(!vectors.wallCuts.length)vectors.wallCuts=raster.wallCuts
    vectors.boxes.push(...raster.boxes)
  }
  return {view,lines,labels,content,hasImages,arrows:vectors.arrows,...assignShapes(vectors,view)}
}

export function pdfImport(form,preview,switchView,activate){
  const panel=form.querySelector('#hw-pdf'),el=k=>panel.querySelector('[data-'+k+']')
  const field=k=>form.elements.namedItem(k),svg=panel.querySelector('svg')
  const dialog=form.closest('dialog')
  let task,doc,seq=0,sheet,full,area,corner,selection,origin,command='',cal=[],ratio=0,measured=0,rows=[]
  const status=(text,bad=false)=>{el('status').textContent=text;el('status').classList.toggle('hw-error',bad)}
  const isHinge=()=>['fix','plate','cup'].includes(el('target').value)
  const mapped=key=>{
    if(!key.startsWith('spec.'))return key
    const t=el('target').value
    return (wallTarget(t)?t==='rail'?'rail.':'hanger.':isHinge()?'hinge.':'guide.')+key.slice(5)
  }
  const current=token=>seq===token&&form.isConnected&&dialog.open
  let targetChosen=false,preferred=''
  const targetFor=(text,hasNotch)=>preferred||wallGuess(text)||(/gancio|hook|haken/.test(text)?'hook':
    /cerniera|hinge|topf|tazza/.test(text)?'cup':/clip|kupplung/.test(text)?'clip':
    /runner|binario|korpus/.test(text)?'case':hasNotch?'hook':'case')
  const ocr=ocrEditor(panel,result=>{
    if(!sheet||!form.isConnected||!dialog.open)return
    if(result?.length&&!targetChosen&&!preferred){
      const text=result.map(o=>o.text).join(' ').toLowerCase()
      const detected=wallGuess(text)||(!sheet.lines.length?targetFor(text,sheet.notches.length):'')
      if(detected&&el('target').value!==detected){el('target').value=detected;chooseTarget()}
    }
    draw()
  })
  function activeShapes(){
    const t=el('target').value
    return {circles:t==='backcut'?[]:sheet.circles,notches:t==='rail'?[]:wallTarget(t)?sheet.wallCuts||[]:sheet.notches}
  }
  function chooseTarget(){
    const {circles,notches}=activeShapes()
    selection=new Set(circles.length+notches.length<=24?[...circles,...notches]:[])
    el('down').checked=wallTarget(el('target').value)
    el('reverse').checked=false
    rows=[];origin=null;command=''
    status('Pagina '+el('pager').value+' · '+targets[el('target').value]+' · Cerchi individuati '+circles.length+' · Possibili scassi '+notches.length+'. Controlla la vista e i riferimenti prima di trasferire le quote.')
  }
  for(const button of form.querySelectorAll('[data-wall-pdf]'))button.onclick=()=>{
    preferred=button.dataset.wallPdf
    switchView('pdf')
    el('target').value=preferred
    if(sheet){chooseTarget();draw()}
    else status('Destinazione · '+targets[preferred]+'. Apri o trascina la scheda tecnica PDF.')
  }
  form.querySelector('[data-hw="pdf"]').addEventListener('click',()=>{preferred=''})
  let deadline
  function limit(token){
    clearTimeout(deadline)
    deadline=setTimeout(()=>{
      if(!current(token))return
      release()
      status('Tempo di lettura esaurito. Prova un estratto più semplice.',true)
    },30000)
  }
  function release(){
    seq++
    clearTimeout(deadline)
    ocr.clear()
    const old=task
    task=doc=sheet=full=area=corner=selection=origin=null;rows=[];cal=[];command=''
    el('clear').hidden=el('page').hidden=true
    el('ok').checked=false;el('transfer').disabled=true
    el('effect').textContent=el('error').textContent=el('how').textContent=''
    el('pager').replaceChildren()
    el('lines').textContent='';el('fields').replaceChildren();svg.innerHTML=''
    panel.querySelector('canvas').width=0
    if(old)old.destroy().catch(()=>{})
  }
  whenClosed(form,release)
  el('clear').onclick=()=>{release();status('PDF rimosso dalla memoria dell’editor.')}
  el('file').onclick=()=>el('pdf').click()
  el('pdf').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)open(f)}
  panel.ondragover=e=>e.preventDefault()
  panel.ondrop=e=>{e.preventDefault();const f=e.dataTransfer.files[0];if(f)open(f)}
  panel.oninput=e=>e.stopPropagation()
  const notifyError=e=>status(e.name==='PasswordException'?'Documento protetto. Apri una copia accessibile.':e.message?.includes('PDF riconoscibile')?e.message:'PDF non leggibile. Controlla il file o prova un’altra pagina.',true)
  async function open(file){
    release()
    if(file.size>32*1024*1024||!file.size)return status('Seleziona un PDF non vuoto fino a 32 MB.',true)
    const token=seq
    limit(token)
    el('clear').hidden=false
    status('Lettura del documento…')
    try{
      const data=new Uint8Array(await file.arrayBuffer())
      if(!current(token))return
      const opened=await localPDF(data,()=>current(token))
      if(!opened||!current(token)){opened?.task.destroy().catch(()=>{});return}
      task=opened.task
      el('clear').hidden=false
      const pdf=await task.promise
      if(!current(token))return
      doc=pdf
      if(doc.numPages>2500){release();return status('Seleziona un estratto di massimo 2.500 pagine.',true)}
      el('pager').replaceChildren(...Array.from({length:doc.numPages},(_,i)=>new Option((i+1)+' / '+doc.numPages,String(i+1))))
      await readPage()
    }catch(e){if(current(token)){release();notifyError(e)}}
  }
  async function readPage(){
    ocr.clear()
    const token=++seq,n=+el('pager').value
    limit(token)
    full=sheet=area=corner=null;rows=[]
    el('ok').checked=false;el('transfer').disabled=true
    status('Riconoscimento della pagina '+n+'…')
    el('page').hidden=false
    panel.querySelector('.pdf-columns').hidden=true
    try{
      const page=await doc.getPage(n)
      if(!current(token))return
      const canvas=document.createElement('canvas'),result=await inspectPage(page,library,canvas)
      if(!current(token))return
      page.cleanup()
      canvas.dataset.page=String(n)
      panel.querySelector('canvas').replaceWith(canvas)
      full=result
      const {view,lines}=full
      svg.setAttribute('viewBox','0 0 '+view.width+' '+view.height)
      el('image').style.width='100%';el('zoom').value='1'
      setView(null)
      panel.querySelector('.pdf-columns').hidden=false
      const {circles,notches}=activeShapes()
      const focus=notches[0]||circles.find(q=>q.box)||circles[0]
      const paper=el('image').parentElement
      paper.scrollLeft=0
      paper.scrollTop=focus&&selection.size?focus.y/view.height*canvas.clientHeight-paper.clientHeight/2:0
      status('Pagina '+n+' · Cerchi individuati '+circles.length+' · Possibili scassi '+notches.length+'. '+(!lines.length?'Scansione o disegno senza testo. ':'')+
        ([...notches,...circles].some(q=>q.source==='immagine')?'Verifica le misure ricavate dai contorni. ':'')+
        (selection.size?'Controlla i segni evidenziati.':circles.length+notches.length?'Seleziona i segni della vista da importare.':'Controlla le quote nel testo.'))
    }catch(e){if(current(token))notifyError(e)}
    finally{if(current(token))clearTimeout(deadline)}
  }
  el('pager').onchange=()=>{preferred='';readPage()}
  function setView(rect){
    area=rect
    sheet=rect?isolateView(full,rect):full
    const {lines,circles,notches}=sheet,own=lines.join(' ').toLowerCase()
    el('lines').textContent=lines.join('\n')||'Nessun testo estraibile nella vista. Il riconoscimento delle immagini esamina le forme.'
    targetChosen=false
    el('target').value=targetFor(own,notches.length)
    ocr.setup({sheet,area,doc,canvas:panel.querySelector('canvas')})
    chooseTarget()
    el('length').value=''
    reset()
  }
  el('region').onclick=()=>{
    if(area||command==='area'){
      setView(null)
      status('Vista completa. Ricontrolla la scala prima di usare le quote del disegno.')
    }else{
      command='area';corner=null;draw()
    }
  }
  function reset(){
    command='';origin=corner=null;cal=[];measured=0
    el('reverse').checked=false;el('down').checked=wallTarget(el('target').value)
    ratio=textSuggestions(sheet.lines,el('target').value).ratio
    el('scale').value=ratio?fmt(ratio):''
    draw()
  }
  el('reset').onclick=reset
  el('zoom').onchange=()=>{
    const image=el('image'),paper=image.parentElement
    const u=(paper.scrollLeft+paper.clientWidth/2)/image.clientWidth,v=(paper.scrollTop+paper.clientHeight/2)/image.clientHeight
    image.style.width=(100*Number(el('zoom').value))+'%'
    paper.scrollLeft=u*image.clientWidth-paper.clientWidth/2
    paper.scrollTop=v*image.clientHeight-paper.clientHeight/2
  }
  el('origin').onclick=()=>{command='origin';draw()}
  el('measure').onclick=()=>{
    measured=readNum(el('length').value)
    if(!(measured>0&&measured<=10000))return status('Inserisci prima la distanza reale in mm.',true)
    command='measure';cal=[];status('Seleziona il primo estremo della quota nota.')
    draw()
  }
  el('toggle').onclick=()=>{
    const {circles,notches}=activeShapes()
    selection=selection.size?new Set():new Set([...circles,...notches])
    draw()
  }
  el('target').onchange=()=>{targetChosen=true;preferred='';chooseTarget();draw()}
  el('reverse').onchange=el('down').onchange=()=>draw()
  el('scale').oninput=()=>{
    ratio=readNum(el('scale').value)
    if(!(ratio>0&&ratio<=5000))ratio=0
    cal=[];command='';draw()
  }
  svg.addEventListener('click',e=>{
    if(!sheet)return
    const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse())
    const {circles,notches}=activeShapes()
    const node=e.target.closest('[data-mark]'),q=node&&[...circles,...notches][+node.dataset.mark]
    const pos=q?.d?[q.x,q.y]:[pt.x,pt.y]
    if(command==='area'){
      if(!corner){corner=[pt.x,pt.y];draw();return}
      const x=Math.min(corner[0],pt.x),y=Math.min(corner[1],pt.y)
      const w=Math.abs(pt.x-corner[0]),h=Math.abs(pt.y-corner[1])
      if(w<5||h<5){corner=null;draw();el('step').textContent='Area troppo piccola. Indica di nuovo i due angoli opposti.';return}
      setView({x,y,w,h})
      status('Vista isolata · Cerchi '+sheet.circles.length+' · Possibili scassi '+sheet.notches.length+'. Verifica scala e origine.')
      return
    }
    if(command==='origin'){origin=pos;command='';status('Origine indicata dal simbolo +. Controlla il verso degli assi.')}
    else if(command==='measure'){
      cal.push(pos)
      if(cal.length===1)status('Seleziona il secondo estremo della quota nota.')
      else{
        const span=Math.hypot(cal[0][0]-pos[0],cal[0][1]-pos[1])
        if(span<2){cal=[];return status('Punti troppo vicini. Ripeti la calibrazione.',true)}
        ratio=measured/(mmPoint*span);command=''
        el('scale').value=fmt(ratio)
        status('Calibrazione sulla distanza di '+fmt(measured)+' mm. Verifica una seconda misura.')
      }
    }else if(q){
      if(selection.has(q))selection.delete(q)
      else selection.add(q)
    }
    draw()
  })
  function draw(){
    if(!sheet)return
    const {circles,notches}=activeShapes(),{lines}=sheet,target=el('target').value
    const shapes=[...circles,...notches]
    el('region').textContent=area?'Vista completa':command==='area'?'Annulla selezione':'Isola vista'
    el('step').textContent=command==='area'?(corner?'Seleziona l’angolo opposto.':'Indica due angoli opposti intorno al disegno e alle sue quote.') :
      command==='origin'?'Indica l’origine degli assi U e V.':command==='measure'?(cal.length?'Seleziona il secondo estremo.':'Seleziona il primo estremo.') :
      area?'Vista isolata. Conferma la scala e il riferimento della vista.':''
    el('toggle').textContent=selection.size?'Deseleziona forme':'Seleziona forme'
    svg.innerHTML=shapes.map((q,index)=>{
      const color=q.d?'#007050':'#b14317',active=selection.has(q)
      const attrs=' data-mark="'+index+'" stroke="'+color+'" stroke-width="1.6" fill="'+color+'" fill-opacity="'+(active?'.31':'.02')+'" '+(active?'':'stroke-dasharray="3 3"')+' vector-effect="non-scaling-stroke"'
      return q.d?'<circle cx="'+q.x+'" cy="'+q.y+'" r="'+Math.max(4,q.d/2)+'"'+attrs+'/>':
        '<rect x="'+q.x+'" y="'+q.y+'" width="'+q.w+'" height="'+q.h+'"'+attrs+'/>'
    }).join('')+(origin?'<path stroke="#15459a" stroke-width="2" d="M'+origin.join(' ')+'h-12h24m-12 0v-12v24"/>':'')+
      cal.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="3" fill="#15459a"/>').join('')+
      (cal.length===2?'<path stroke="#15459a" stroke-width="1" d="M'+cal[0].join(' ')+'L'+cal[1].join(' ')+'"/>':'')
    if(command==='area'&&corner)svg.innerHTML+='<circle cx="'+corner[0]+'" cy="'+corner[1]+'" r="4" fill="#15459a"/>'
    if(area)svg.innerHTML+='<path d="M0 0H'+full.view.width+'V'+full.view.height+'H0Z M'+area.x+' '+area.y+'h'+area.w+'v'+area.h+'h-'+area.w+'Z" fill="#233c55" fill-rule="evenodd" fill-opacity=".18" stroke="#15459a" vector-effect="non-scaling-stroke" pointer-events="none"/>'
    el('how').textContent=(ratio?'Scala 1 : '+fmt(ratio)+'. ':'Scala mancante. Indica la scala o calibra per ricavare i mm. ')+
      (origin?'Origine manuale. ':['case','box'].includes(target)?'U dal bordo del contorno, V dal primo cerchio selezionato. ':
        ['plate','fix'].includes(target)?'Origine al centro del contorno. ':'Origine al bordo del contorno. ')+
      (circles.some(q=>selection.has(q)&&!q.box)&&!origin?'Per i cerchi privi di contorno indica l’origine. ':'')+
      (target==='rail'?'X dalla sinistra del binario e Y dal bordo alto. I punti sono riferimenti di posa sulla parete. ':
       target==='hanger'?'X dal retro verso il fronte, Y dal cielo verso il basso. Seleziona un solo fianco. ':
       target==='backcut'?'Scassi speculari. Controlla gli scarti dal lato e dall’alto della schiena grezza. ':'')+
      'I segni verdi indicano i cerchi, quelli arancioni gli scassi.'
    const fromText=textSuggestions(lines,target).fields
    for(const q of dimensionFields(sheet,target,selection)){
      if(!fromText.some(f=>f.key===q.key&&f.value===q.value))fromText.push(q)
    }
    const measuredFields=geometryFields(sheet,{origin,ratio,selection,target,reverse:el('reverse').checked,down:el('down').checked})
    const fromScan=ocr.proposals(target)
    const fields=[...fromText,...fromScan,...measuredFields]
    el('ocr').hidden=!fromScan.length
    el('text').disabled=!fromText.length
    el('geometry').disabled=!measuredFields.length
    el('count').textContent=fields.length?fromText.length+' dal testo · '+fromScan.length+' da OCR · '+measuredFields.length+' dal disegno. Seleziona le righe da usare.':'Nessuna quota associata. Prova a isolare una vista, usare l’OCR o calibrare il disegno.'
    if(wallTarget(target)){
      if(measuredFields.length&&[...circles,...notches].some(q=>selection.has(q)&&q.source==='immagine'))
        el('count').textContent+=' Le quote dai contorni della scansione sono stime. Verifica scala, diametro e distanze sulle quote scritte.'
      if(['a.plateD','a.plateDepth','a.railD'].some(key=>[fromText,fromScan].some(list=>list.filter(q=>q.key===key).length>1)))
        el('count').textContent+=' Più diametri o profondità. Isola una serie con valori comuni prima di importare i centri.'
    }
    const rowId=q=>JSON.stringify([q.key,q.value,q.note,q.source])
    const prior=new Map(rows.map(r=>[rowId(r.q),r]))
    el('fields').replaceChildren()
    el('ok').disabled=!!command
    rows=fields.map(q=>{
      const row=document.createElement('div')
      row.className='pdf-field'
      const box=document.createElement('input'),value=document.createElement('input')
      box.type='checkbox';box.dataset.key=q.key
      const label=document.createElement('label')
      label.append(box,(titleOf[q.key]||q.key))
      const old=prior.get(rowId(q))
      box.checked=!!old?.box.checked
      value.type='text';value.value=old?.value.value??q.value;value.setAttribute('aria-label',titleOf[q.key]||q.key)
      const note=document.createElement('small')
      note.textContent=q.source+' · '+q.note
      row.append(label,value,note)
      if(q.source==='OCR'){
        row.dataset.ocrField=q.key
        const button=ocr.sourceLink(q)
        if(button)row.append(button)
      }
      el('fields').append(row)
      box.onchange=()=>{if(box.checked)for(const r of rows)if(r.q.key===q.key&&r.box!==box)r.box.checked=false;review()}
      value.oninput=()=>{box.checked=true;box.onchange()}
      return {q,box,value}
    })
    review()
  }
  const picked=()=>rows.filter(o=>o.box.checked)
  const insetFields=['hinge.insetShift','hinge.plateFront','guide.minReveal']
  function review(){
    const keys=picked().map(o=>mapped(o.q.key))
    el('ok').checked=false;el('transfer').disabled=true;el('error').textContent=''
    el('effect').textContent=keys.length?'Quote da trasferire '+keys.length+'. '+
      (keys.some(k=>/^(a|hanger|rail)\./.test(k))?'Pensili · binario metallico, schiena in scanalatura e configurazione unica per tutto il mobile. ':'')+
      (keys.some(k=>k.startsWith('c.'))?'Guida a scomparsa. ':'')+
      (keys.some(k=>insetFields.includes(k))?'Per questi parametri seleziona prima la posa a filo. ':'')+
      (keys.some(k=>k==='h.plateSetback'||k==='r.caseHoles'||k==='r.setback')?'Verifica che le distanze partano dal retro del frontale. ':'')+
      'Le quote omesse restano quelle dell’editor. Il progetto cambierà solo con Applica.':''
  }
  for(const kind of ['text','geometry','ocr'])el(kind).onclick=()=>{
    const src={text:'testo',geometry:'disegno',ocr:'OCR'}[kind]
    const count=new Map()
    for(const r of rows)if(r.q.source===src)count.set(r.q.key,(count.get(r.q.key)||0)+1)
    for(const r of rows)if(count.has(r.q.key))r.box.checked=r.q.source===src&&count.get(r.q.key)===1
    review()
    if([...count.values()].some(n=>n>1))el('error').textContent='Più valori per la stessa quota. Scegli una sola riga per campo.'
  }
  el('ok').onchange=()=>{el('transfer').disabled=!el('ok').checked||!picked().length}
  el('transfer').onclick=()=>{
    if(!sheet||!el('ok').checked||!picked().length)return
    try{
      const changes=new Map()
      for(const {q,value} of picked()){
        const key=mapped(q.key),s=value.value.trim()
        if(!field(key)||changes.has(key))throw Error('Scegli un solo valore per ciascuna quota.')
        if(key.endsWith('Holes')){
          const points=parsePattern(s)
          if(!points.length||points.length>16)throw Error('Scegli da 1 a 16 centri per serie.')
          if(key.startsWith('a.'))wallPoints(s,key.slice(2))
        }else if(!Number.isFinite(readNum(s)))throw Error('Inserisci un valore in mm per ogni quota selezionata.')
        changes.set(key,s)
      }
      const keys=[...changes.keys()],has=pre=>keys.some(k=>k.startsWith(pre))
      if(has('c.')&&has('r.box'))throw Error('Separa le quote per sponda laterale da quelle delle guide a scomparsa.')
      const guide=has('r.')||has('c.')||has('guide.'),hinge=has('h.')||has('hinge.')
      const wall=has('a.')||has('hanger.')||has('rail.')
      if(wall&&(guide||hinge))throw Error('Trasferisci la sospensione separatamente dalla ferramenta dei frontali.')
      if(guide&&hinge)throw Error('Trasferisci separatamente la guida e la cerniera.')
      const automatic=['a.platePitch','a.plateURear','a.plateV'].some(k=>changes.has(k))
      if(automatic&&changes.has('a.plateHoles'))throw Error('Scegli i centri personalizzati oppure le quote a interasse per l’attaccaglia.')
      if(wall){
        activate('hanger',false)
        if(automatic)field('a.plateHoles').value=''
      }
      if(keys.some(k=>insetFields.includes(k))&&field(guide?'f.drawer':'f.door').value!=='inset')
        throw Error('In Ante e cassetti imposta prima la posa a filo, poi torna alla scheda per trasferire queste quote.')
      if(guide)activate('guide',has('c.')||!has('r.box')&&field('runner').value==='hidden')
      if(hinge)activate('hinge',false)
      for(const [key,value] of changes)field(key).value=value
      for(const prefix of ['fix','plate'])if(changes.has('h.'+prefix+'Pitch')&&!changes.has('h.'+prefix+'Holes'))field('h.'+prefix+'Holes').value=''
      const first=field(keys[0])
      if(first.closest('details'))first.closest('details').open=true
      switchView(wall?'wall':'edit');preview();review()
      first.focus({preventScroll:true});first.scrollIntoView({block:'center'})
    }catch(e){el('error').textContent=e.message}
  }
}
