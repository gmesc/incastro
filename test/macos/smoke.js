(()=>{
  const log=message=>window.webkit.messageHandlers.test.postMessage(String(message))
  const check=(condition,reason)=>{if(!condition)throw Error(reason)}
  console.error=(...args)=>log('Console · '+args.map(v=>v?.message||String(v)).join(' ').slice(0,185))
  window.addEventListener('error',e=>log('ERRORE JS '+(e.message||e.target?.tagName)),true)
  window.addEventListener('securitypolicyviolation',e=>log('CSP '+e.effectiveDirective))
  window.addEventListener('unhandledrejection',e=>log('ERRORE Promise '+e.reason))
  const $=selector=>document.querySelector(selector)
  const click=selector=>{const button=$(selector);check(button,'Manca '+selector);button.click()}
  async function wait(test,limit=8000){
    const start=performance.now()
    while(!test()){
      if(performance.now()-start>limit)throw Error('Tempo esaurito · '+($('#hw-pdf [data-status]')?.textContent||$('[role=alert]')?.innerText||$('#studio [role=status]')?.innerText||test.toString().slice(0,64)))
      await new Promise(done=>setTimeout(done,50))
    }
  }
  async function run(){
    log('Avvio WebKit')
    await wait(()=>$('html[data-ready=true]'))
    log('Avvio completato in '+Math.round(performance.now())+' ms')
    check(document.documentElement.dataset.engine==='cpp','WebAssembly')
    check(document.documentElement.dataset.edition==='desktop','Desktop')
    await wait(()=>$('#host canvas'))
    const key='incastro.progetto.v1'
    const read=()=>JSON.parse(localStorage.getItem(key))
    check(read()?.v===1,'Salvataggio iniziale')
    let refused=false
    try{await window.incastroDesktop.save('../../test','{}')}catch{refused=true}
    check(refused,'Percorso ammesso inaspettatamente')
    click('#file')
    const input=$('#rename input')
    input.focus()
    const enter=new KeyboardEvent('keydown',{key:'Enter',code:'NumpadEnter',bubbles:true,cancelable:true})
    input.dispatchEvent(enter)
    check(enter.defaultPrevented&&$('#dialog').open&&document.activeElement!==input,'Invio nel campo progetto')
    click('#dialog [data-family=volume]')
    click('#dialog [data-template="3"]')
    await wait(()=>read()?.volume?.lid)
    click('#file')
    click('#dialog [data-family=table]')
    click('#dialog [data-template=elle]')
    await wait(()=>read()?.table?.legs==='elle')
    click('#settings [data-act=editEdges]')
    click('#edgeForm [value="P:sx"]')
    click('#edgeForm [type=submit]')
    await wait(()=>read()?.mitres?.includes('P:sx'))
    click('#file')
    click('#dialog [data-family=cabinet]')
    click('#dialog [data-act=hardwareExample]')
    await wait(()=>read().name.includes('Madia'))
    log('Modello C++, percorsi e progetto verificati')
    click('#file')
    click('#dialog [data-act=hardware]')
    click('#dialog [data-hw=pdf]')
    const upload=$('#hw-pdf [data-pdf]')
    const raw=Uint8Array.from(atob(testDocument),s=>s.charCodeAt(0))
    const transfer=new DataTransfer()
    transfer.items.add(new File([raw],'Prova.pdf',{type:'application/pdf'}))
    upload.files=transfer.files
    upload.dispatchEvent(new Event('change',{bubbles:true}))
    await wait(()=>!$('#hw-pdf [data-ocr-tools]').hidden,12000)
    check($('#hw-pdf [data-lines]').textContent.includes('35'),'Testo PDF')
    log('Lettura PDF locale verificata')
    $('#hw-pdf [data-ocr-lang]').value='ita'
    $('#hw-pdf [data-ocr-layout]').value='6'
    click('#hw-pdf [data-ocr-read]')
    await wait(()=>/OCR locale|non riuscito|Nessuna cifra/.test($('#hw-pdf [data-ocr-state]').textContent),18000)
    check($('#hw-pdf [data-ocr-text]').textContent.includes('35'),'OCR '+$('#hw-pdf [data-ocr-state]').textContent)
    log('OCR locale verificato')
    click('#hw-pdf [data-clear]')
    $('#dialog').close()
    click('[aria-controls=testMenu]')
    click('#testMenu [data-act=collisions]')
    check($('#dialog').classList.contains('view-full'),'Apertura a finestra intera')
    click('#dialog [data-act=sizeWindow]')
    check(!$('#dialog').classList.contains('view-full'),'Riduzione della finestra')
    click('#dialog [data-act=sizeWindow]')
    log('Vista movimento aperta')
    const steps=$('#ixMotion [name=steps]')
    steps.value='720'
    steps.dispatchEvent(new Event('change',{bubbles:true}))
    log('Campionamento richiesto')
    await wait(()=>$('#ixMotion[data-engine=worker-cpp]'))
    click('#ixMotion [data-ix=close]')
    log('Verifica meccanica in worker ✓')
    click('[aria-controls=shopMenu]')
    click('#shopMenu [data-act=studio]')
    await wait(()=>$('#studio .studio-host canvas'))
    $('#studio [name=samples]').value='64'
    $('#studio [name=pixels]').value='960'
    click('#studioStart')
    await wait(()=>$('#studio progress').value>0,12000)
    click('#studioStart')
    await wait(()=>$('#studio[aria-busy=false]'))
    check(/interrotto/.test($('#studio [role=status]').textContent),'Annullamento del render')
    if(!$('.studio-photo').hidden)click('#studioStart')
    log('Interruzione del renderer nativo verificata')
    $('#studio [name=samples]').value='4'
    $('#studio [name=pixels]').value='640'
    log('Render richiesto')
    click('#studioStart')
    await wait(()=>$('#studio[aria-busy=false]'),27000)
    const result=$('#studio [role=status]').textContent
    log(result)
    check(result.includes('Pronto')&&$('#studio .studio-help').textContent.includes('nativo'),'Render')
    const bytes=$('.studio-photo').getContext('2d').getImageData(0,0,640,480).data
    check(bytes[3]===255&&bytes.some((n,i)=>n<145&&i%4<3),'Immagine vuota')
    click('#studioSave')
    await wait(()=>window.downloadCompleted)
    log('Esportazione PNG verificata')
    log('FINE')
  }
  document.addEventListener('DOMContentLoaded',()=>run().catch(e=>log('ERRORE '+e.message)))
})()
