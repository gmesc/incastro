// Collaudo dei vani sul retro nel percorso unico. Uso: node test/demo-vani.mjs <html>
// Esempi sintetici costruiti in memoria: il bancone su ruote di test/retro-esempio.js e due basi affiancate.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {kitchenExample} from '../src/cucina.js'
import {bancone,conRetro} from './retro-esempio.js'
const browser=await chromium.launch({channel:'chrome',headless:true})
const context=await browser.newContext({viewport:{width:1440,height:900},offline:true,locale:'it-IT'})
const page=await context.newPage()
// Le serie girano insieme: i tempi d'attesa tengono conto di una macchina carica.
page.setDefaultTimeout(20000)
const errors=[]
page.on('pageerror',e=>errors.push(e.stack))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
await page.goto(pathToFileURL(resolve(process.argv[2]||'Incastro.html')).href,{timeout:90000})
await page.waitForSelector('html[data-ready=true]',{state:'attached',timeout:90000})
const $=s=>page.locator(s),root='#percorso '
const project=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('incastro.progetto.v1')))
const file=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('incastro.cucina.v1')))
const load=async q=>{
  if(await $('#chooseMobile').isVisible())await $('#chooseMobile [data-start=exit]').first().click()
  await $('input[type=file]').first().setInputFiles({name:q.modules?'prova.cucina.incastro.json':'prova.incastro.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(q))})
  await page.waitForFunction(n=>document.querySelector('#projectName')?.textContent===n,q.name)
  await $('#percorso').waitFor()
}
const phase=id=>$(root+'[data-phase='+id+']').click()
const current=()=>$(root+'[aria-current=step]').getAttribute('data-phase')
const section=async(p,s)=>{
  if(await current()!==p)await phase(p)
  const b=$(root+'[data-fold="'+s+'"]')
  if(await b.getAttribute('aria-expanded')==='false')await b.click()
}
const field=k=>$(root+'[data-decision="'+k+'"]')
const set=async(k,v)=>{const f=field(k);if(await f.evaluate(e=>e.tagName)==='SELECT')await f.selectOption(String(v));else{await f.fill(String(v));await f.press('Enter')}}
const cmd=(k,v)=>$(root+'[data-do="'+k+'"]'+(v===undefined?'':'[data-value="'+v+'"]')).first().click()
const undo=()=>$('#undo').click()
const stepText=s=>$(root+'[data-step-id='+s+']').innerText()
const folds=()=>$(root+'[data-fold]').evaluateAll(l=>l.map(b=>b.dataset.fold))
const frames=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
const passed=[],failed=[]
const test=async(name,run)=>{try{await run();passed.push(name)}catch(e){failed.push(name+'\n   '+e.message.split('\n').slice(0,7).join('\n   '))}}
// Ogni conferma vale un solo passaggio: un Annulla torna al progetto di prima, un Ripeti lo rifà.
// `stay` lascia il progetto com'è dopo la modifica; senza, la prova lo riporta a prima.
const once=(read,stay)=>(name,run,check)=>test(name,async()=>{
  const before=await read()
  await run()
  const after=await read()
  assert.notDeepEqual(after,before,'nessun effetto')
  await check?.(after,before)
  await undo()
  assert.deepEqual(await read(),before,'più passaggi in cronologia')
  await $('#redo').click()
  assert.deepEqual(await read(),after,'ripeti')
  if(!stay)await undo()
})
const tryOnce=once(project,true),onceFile=once(file,false)

// 1. Mobile singolo: il bancone su ruote, con la schiena interna a metà profondità.
const rearRow=()=>$(root+'[data-step-id=smart] .puRear').innerText()
const rearNote=()=>$(root+'[data-step-id=smart] .puStepAlert').evaluate(e=>e.hidden?'':e.textContent)
const rearFields=s=>$(root+'[data-step-id='+s+'] input[data-decision]').evaluateAll(l=>l.map(e=>e.dataset.decision+'='+e.value+(e.disabled?' fisso':'')))
const warnings=async()=>{await phase('verifica');return $(root+'[data-fold=controlli] small').innerText()}
await load({...bancone(),name:'Bancone su ruote'})
const start=await project(),calm=await warnings()
// Il secchiello nasconde i frontali per colorare l'interno di un vano: passando da Interni non devono restare nascosti.
const frontsHidden=()=>$('#options [data-act=openDoors]').getAttribute('aria-pressed')
await test('colore «Interno del vano», poi Interni, poi Frontali: i frontali tornano visibili',async()=>{
  await phase('frontali');await frames()
  assert.equal(await frontsHidden(),'false')
  await section('scocca','colore')
  await $(root+'[data-paint=scope][data-value=vano]').click();await frames()
  assert.equal(await frontsHidden(),'true','il secchiello doveva nasconderli')
  await phase('interni');await frames()
  assert.equal(await frontsHidden(),'true','in Interni restano nascosti')
  await phase('frontali');await frames()
  assert.equal(await frontsHidden(),'false','usciti da Interni dovevano tornare')
  await phase('ingombro');await frames()
  assert.equal(await frontsHidden(),'false')
  // Il secchiello torna a «Faccia» e la sezione si chiude: le prove che seguono partono dal modello intero.
  await section('scocca','colore')
  await $(root+'[data-paint=scope][data-value=face]').click();await frames()
  assert.equal(await frontsHidden(),'false')
  await $(root+'[data-fold=colore]').click()
  assert.deepEqual(await project(),start)
})
// Una chiave in più nel campo non deve spostare i conti della convalida: il file è rifiutato e l'app non dice di averlo aperto.
await test('un file con uno spessore di comodo nei vani sul retro è rifiutato, e il progetto sul banco resta quello',async()=>{
  const dirty={...conRetro(),name:'Retro con campo in più'}
  Object.assign(dirty.rearSide,{widths:[1010],dividerT:[1]})
  await page.evaluate(()=>{
    const toast=document.querySelector('#toast')
    window.__said=[]
    new MutationObserver(()=>window.__said.push(toast.textContent)).observe(toast,{childList:true,characterData:true,subtree:true,attributes:true})
  })
  await $('input[type=file]').first().setInputFiles({name:'sporco.incastro.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(dirty))})
  await page.waitForFunction(()=>window.__said.length>0)
  await frames()
  assert.equal(await $('#toast').textContent(),'File non valido. Apri un progetto JSON salvato da Incastro.')
  assert.equal(await $('#projectName').textContent(),'Bancone su ruote')
  assert.deepEqual(await project(),start)
})
await tryOnce('lo spazio dietro la schiena passa da vuoto a vani in un passaggio',async()=>{
  await section('scocca','smart')
  assert.match(await rearRow(),/Spazio dietro la schiena\s+425 mm · vuoto\s+Usa come vani sul retro\s+Lo spazio dietro S1 diventa un vano aperto sul retro\. Poi lo dividi in Interni\./)
  await phase('interni')
  assert.ok(!(await folds()).some(k=>k.startsWith('retro')),'sezioni del retro a spazio vuoto')
  await phase('scocca')
  await $(root+'[data-do=rear][data-value=on]').click()
},async q=>{
  assert.deepEqual(q.rearSide,{bays:[{n:0,levels:[]}],widths:[]})
  assert.match(await rearRow(),/425 mm · 1 vano, nessun ripiano\s+Dividi in Interni\s+Torna vuoto/)
  assert.match(await $(root+'[data-fold=smart]').innerText(),/rientro 425 mm · spessore 18 mm · retro a vani/)
  await phase('interni')
  assert.deepEqual((await folds()).filter(k=>k.startsWith('retro')),['retroVani','retroRipiani'])
  assert.match(await $(root+'[data-fold=retroVani]').innerText(),/Vani sul retro\s+1 vano/)
  await phase('scocca')
})
await tryOnce('il numero di vani vale un passaggio',async()=>{
  await $(root+'[data-go=interni][data-step=retroVani]').click()
  assert.equal(await current(),'interni')
  await set('rear.bays',2)
},async q=>{
  assert.deepEqual(q.rearSide,{bays:[{n:0,levels:[]},{n:0,levels:[]}],widths:[]})
  assert.deepEqual(await rearFields('retroVani'),['rear.width.0=553','rear.width.1=553 fisso'])
  assert.match(await stepText('retroVani'),/Da sinistra a destra guardando il retro: il vano retro 1 tocca F2\./)
  // Una riga sola dice che cosa resta fuori da questo giro.
  assert.match(await stepText('retroVani'),/Per ora sul retro ci sono solo divisori e ripiani fissi: cassetti, ante e accessori restano sul fronte\. Con la schiena in scanalatura o divisa per vani lo spazio resta vuoto\./)
})
await tryOnce('il numero di ripiani di un vano vale un passaggio',async()=>{
  await section('interni','retroRipiani')
  await $(root+'[data-do=rear][data-value="pick.1"]').click()
  await set('rear.shelves.1',2)
},async q=>{
  assert.deepEqual(q.rearSide.bays,[{n:0,levels:[]},{n:2,levels:[]}])
  assert.deepEqual(await rearFields('retroRipiani'),['rear.board.RT2.1=256','rear.board.RT2.2=530'])
  assert.match(await $(root+'[data-fold=retroRipiani]').innerText(),/Ripiani sul retro\s+2 ripiani/)
})
await tryOnce('la quota di un ripiano vale un passaggio e si può ridistribuire',()=>set('rear.board.RT2.2',600),async q=>{
  assert.deepEqual(q.rearSide.bays[1].levels,[256,600])
  assert.equal(await $(root+'[data-step-id=retroRipiani] [data-do=rear][data-value="uniformHeight.1"]').getAttribute('aria-label'),'Distribuisci in modo uniforme i ripiani del vano retro 2')
})
await test('pezzi in distinta e nel riepilogo, nessun avviso nuovo, nessun campo doppio e niente che sporga',async()=>{
  assert.equal(await warnings(),calm)
  await section('verifica','riepilogo')
  assert.match(await stepText('riepilogo'),/Vani sul retro\s+2 vani, 2 ripiani · profondità 425 mm/)
  await $('nav [data-tab=parts]').first().click()
  const rows=await $('main').innerText()
  for(const id of ['DT1','RT2.1','RT2.2'])assert.match(rows,new RegExp('(^|\\s)'+id.replace('.','\\.')+'\\s+(Divisorio|Ripiano) retro'),id)
  await $('nav [data-tab=model]').first().click()
  await $('#percorso').waitFor()
  for(const size of [{width:1440,height:900},{width:1024,height:768},{width:390,height:844}]){
    await page.setViewportSize(size)
    for(const [p,steps] of [['scocca',['smart']],['interni',['retroVani','retroRipiani']]]){
      await phase(p)
      for(const s of steps)await section(p,s)
      const wide=await $(root+'.puPanel').evaluate(panel=>[panel,...panel.querySelectorAll('.puBody,.puBody>section,.puRear,.puRearIssue,.puActions')].filter(e=>e.scrollWidth>e.clientWidth).map(e=>e.tagName+'.'+e.className+' '+e.scrollWidth+'>'+e.clientWidth))
      assert.deepEqual(wide,[],p+' a '+size.width)
      const out=await $(root+'.puBody :is(button,input,select)').evaluateAll(l=>l.filter(e=>e.offsetParent).map(e=>[e.getBoundingClientRect(),e.closest('.puBody').getBoundingClientRect(),e.textContent||e.dataset.decision]).filter(([a,b])=>a.left<b.left-1||a.right>b.right+1).map(a=>a[2]))
      assert.deepEqual(out,[],p+' a '+size.width)
    }
  }
  await page.setViewportSize({width:1440,height:900})
  await phase('interni')
  for(const s of await folds())await section('interni',s)
  const keys=await $(root+'.puBody [data-decision]').evaluateAll(l=>l.map(e=>e.dataset.decision).filter(k=>k!=='pickBay'))
  assert.deepEqual(keys.filter((k,i)=>keys.indexOf(k)!==i),[])
  assert.ok(keys.includes('rear.bays')&&keys.includes('rear.shelves.1'))
})
await test('distinta, tavole, piano di taglio, tracciatura, laboratorio, shop e analisi si aprono con i pezzi del retro',async()=>{
  const seen={},tab=id=>$('nav [data-tab='+id+']').first().evaluate(e=>e.click())
  try{
    for(const id of ['parts','board','cut','groove','joint','lab','draw','optimize','shop','analysis','assist']){
      await tab(id)
      await $('#app[data-tab='+id+']').waitFor({state:'attached'})
      await frames()
      seen[id]=await $('main').innerText()
    }
  }finally{
    await tab('model')
    await $('#percorso').waitFor()
  }
  // Dove i pezzi hanno un nome, quelli del retro ci sono.
  for(const id of ['parts','board','joint','draw','optimize'])for(const piece of ['DT1','RT2.1','RT2.2'])assert.ok(seen[id].includes(piece),id+' senza '+piece)
  // L'analisi dei ripiani verifica anche quelli sul retro.
  assert.match(seen.analysis,/RT2\.1/)
})
// Nel modello: i punti si cercano con il puntatore su una griglia intorno al centro della vista, come farebbe l'utente.
const points=(max=1)=>page.evaluate(async max=>{
  const host=document.querySelector('#host'),canvas=host.querySelector('canvas'),b=canvas.getBoundingClientRect(),list=[]
  const wait=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
  scan:for(let dx=-190;dx<=190;dx+=10)for(const dy of [0,-26,26,-52,52,-78,78,-104,104]){
    const x=Math.round(b.left+b.width/2+dx),y=Math.round(b.top+b.height/2+dy)
    if(document.elementFromPoint(x,y)!==canvas)continue
    canvas.dispatchEvent(new PointerEvent('pointermove',{clientX:x,clientY:y,bubbles:true,pointerType:'mouse',pointerId:1,isPrimary:true}))
    await wait()
    if(host.querySelectorAll('.dq-prevano').length&&canvas.style.cursor==='cell')list.push([x,y])
    if(list.length>=max)break scan
  }
  canvas.dispatchEvent(new PointerEvent('pointerleave'))
  return list
},max)
const tap=async at=>{await page.mouse.move(...at);await frames();await page.mouse.click(...at);await frames()}
const pressed=()=>$(root+'[data-step-id=retroRipiani] [data-do=rear][aria-pressed=true]').innerText()
await test('a modello ruotato il clic su un vano del retro lo sceglie nella sua sezione',async()=>{
  await section('interni','retroRipiani')
  assert.equal(await $('#aim .aimText').textContent(),'Clic sul modello: vani')
  const before=await project(),b=await $('#host canvas').boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2
  // Dal fronte il retro non risponde; mezzo giro e viene verso chi guarda.
  const shown=new Set()
  for(const at of await points(40)){await tap(at);shown.add(await pressed())}
  assert.deepEqual([...shown],['Vano retro 2'])
  await page.mouse.move(x+300,y+300);await page.mouse.down();await page.mouse.move(x+300-b.height/2,y+300,{steps:20});await page.mouse.up();await frames()
  const spots=await points(40)
  assert.ok(spots.length>3,'pochi punti del retro rispondono: '+spots.length)
  for(const at of spots){await tap(at);shown.add(await pressed())}
  assert.deepEqual([...shown].sort(),['Vano retro 1','Vano retro 2'])
  assert.equal(await $('#host .dq-card').isVisible(),false);assert.deepEqual(await project(),before)
  await $('[data-act=resetView]').first().click();await frames()
})
await test('«Guarda il retro» porta il retro davanti: i vani del retro rispondono senza trascinare',async()=>{
  await section('interni','retroRipiani')
  const before=await project()
  await $(root+'[data-step-id=retroRipiani] [data-do=rear][data-value="pick.1"]').click()
  await $(root+'[data-step-id=retroRipiani] [data-act=seeRear]').click();await frames()
  // Il pannello resta dov'è: stessa fase, stessa sezione aperta.
  assert.equal(await current(),'interni')
  assert.equal(await $(root+'[data-fold=retroRipiani]').getAttribute('aria-expanded'),'true')
  // Tutta la griglia, da sinistra a destra: un punto ogni otto basta a toccare i due vani.
  const spots=await points(400),shown=new Set()
  assert.ok(spots.length>40,'pochi punti del retro rispondono: '+spots.length)
  for(const at of spots.filter((_,i)=>i%8===0)){await tap(at);shown.add(await pressed())}
  assert.deepEqual([...shown].sort(),['Vano retro 1','Vano retro 2'])
  assert.deepEqual(await project(),before)
  await $('[data-act=resetView]').first().click();await frames()
})
// Dal retro il secchiello «Interno del vano» non deve colorare il vano frontale che sta dall'altra parte della schiena.
await test('secchiello «Interno del vano» dal retro: nessun vano frontale colorato, e l’avviso dice come si colora lì',async()=>{
  const before=await project()
  await section('interni','retroRipiani')
  await $(root+'[data-step-id=retroRipiani] [data-act=seeRear]').click();await frames()
  await section('scocca','colore')
  await $(root+'[data-paint=scope][data-value=vano]').click();await frames()
  // I punti dove il secchiello risponde, cercati con il puntatore intorno al centro della vista.
  const spots=await page.evaluate(async()=>{
    const host=document.querySelector('#host'),canvas=host.querySelector('canvas'),b=canvas.getBoundingClientRect(),list=[]
    const wait=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
    scan:for(let dx=-240;dx<=240;dx+=24)for(const dy of [0,-40,40,-90,90]){
      const x=Math.round(b.left+b.width/2+dx),y=Math.round(b.top+b.height/2+dy)
      if(document.elementFromPoint(x,y)!==canvas)continue
      canvas.dispatchEvent(new PointerEvent('pointermove',{clientX:x,clientY:y,bubbles:true,pointerType:'mouse',pointerId:1,isPrimary:true}))
      await wait()
      if(canvas.style.cursor.startsWith('url(')&&host.querySelector('.dq-prepaint'))list.push([x,y])
      if(list.length>=8)break scan
    }
    canvas.dispatchEvent(new PointerEvent('pointerleave'))
    return list
  })
  assert.ok(spots.length>=3,'pochi punti del retro rispondono al secchiello: '+spots.length)
  const said=new Set(),behind='Dietro la schiena «Interno del vano» non colora nulla: qui usa «Faccia» o «Pezzo intero».'
  for(const at of spots){await tap(at);said.add(await $('#toast').textContent())}
  assert.ok(said.has(behind),[...said].join(' | '))
  for(const text of said)assert.ok(text===behind||text==='Tocca una faccia interna del vano, oppure il suo frontale.',text)
  assert.match(await $(root+'.pcDraft p').innerText(),/^Nessuna pennellata in bozza\./)
  assert.deepEqual(await project(),before)
  await $(root+'[data-paint=scope][data-value=face]').click();await frames()
  await $(root+'[data-fold=colore]').click()
  await $('[data-act=resetView]').first().click();await frames()
})
// Lo spazio basta per i vani ma non per i tasselli con il margine di 50 mm: si dice dove nasce e si risolve in due passaggi.
await test('spazio corto per i tasselli: l’avviso sta nelle sezioni del retro, porta alle correzioni e quella del margine lo toglie',async()=>{
  const before=await project()
  await section('scocca','smart')
  await set('backInset',120)
  const q=await project()
  assert.equal(q.backInset,120);assert.ok(q.rearSide,'a 120 mm i vani sul retro restano')
  const alert=/DT1 su C1 richiede 140 mm per 2 centri\. Disponibili 120 mm\.[\s\S]*Finché resta questo avviso i tasselli del mobile non vengono calcolati\./
  assert.match(await $(root+'[data-step-id=smart] .puRearIssue').innerText(),alert)
  for(const s of ['retroVani','retroRipiani']){
    await section('interni',s)
    assert.match(await $(root+'[data-step-id='+s+'] .puRearIssue').innerText(),alert)
  }
  await $(root+'[data-step-id=retroVani] .puRearIssue [data-go=verifica]').click()
  assert.equal(await current(),'verifica')
  assert.equal(await $(root+'[data-fold=clearance]').getAttribute('aria-expanded'),'true')
  assert.match(await stepText('clearance'),/Riduci il margine a 40 mm/)
  await cmd('fix','margin')
  assert.equal((await project()).margin,40)
  await phase('interni')
  assert.equal(await $(root+'.puRearIssue').count(),0)
  assert.equal(await warnings(),calm)
  await undo();await undo()
  assert.deepEqual(await project(),before)
})
// Dall'elenco dei pezzi: senza schiena lo spazio non è più delimitato, e l'anteprima lo dice prima della conferma.
await once(project,false)('«Elenco pezzi» › S1 › Rimuovi: i vani sul retro escono nella stessa rimozione, detta prima della conferma',async()=>{
  const cm=s=>$('.cm-layer:visible '+s)
  await $(root+'.puPanel header [data-act=modelComponents]').click()
  await cm('[data-component="S1"]').click()
  await cm('[data-cm=try]').click()
  await cm('.cm-error,[data-cm=apply]').first().waitFor()
  assert.equal(await cm('.cm-error').count(),0,'rimozione rifiutata')
  assert.match(await cm('.cm-deps').innerText(),/Vani sul retro rimossi: 1 divisorio e 2 ripiani\. Annulla ripristina\. I vani sul retro richiedono la schiena «Interna con DOMINO»\./)
  await cm('[data-cm=apply]').click()
  await $('.cm-layer:visible').waitFor({state:'hidden'})
},async q=>{
  assert.equal(q.back,0);assert.equal(q.rearSide,undefined)
})
await tryOnce('«Torna vuoto» riporta lo spazio a vuoto in un passaggio',async()=>{
  await section('scocca','smart')
  assert.match(await rearRow(),/425 mm · 2 vani, 2 ripiani/)
  await $(root+'[data-do=rear][data-value=off]').click()
},async q=>{
  assert.equal(q.rearSide,undefined)
  assert.match(await rearRow(),/425 mm · vuoto\s+Usa come vani sul retro/)
  assert.equal(await rearNote(),'')
  // Il progetto è di nuovo quello di partenza: nessun residuo del retro.
  assert.deepEqual(q,start)
  await phase('interni')
  assert.ok(!(await folds()).some(k=>k.startsWith('retro')))
  await phase('scocca')
})
await undo()
await tryOnce('schiena spostata sotto i 100 mm: i vani escono nello stesso passaggio e l’app lo dice',async()=>{
  assert.ok((await project()).rearSide,'i vani sul retro dovevano essere tornati')
  await section('scocca','smart')
  const before=await project()
  await set('backInset',99)
  assert.match(await $('#dialog[open]').innerText(),/2 vani, 1 divisorio e 2 ripiani/)
  await $('#dialog [data-preserve]').click()
  assert.deepEqual(await project(),before)
  assert.equal(await field('backInset').inputValue(),'425')
  await set('backInset',50)
  await $('#dialog [data-accept-loss]').click()
},async q=>{
  assert.equal(q.backInset,50);assert.equal(q.rearSide,undefined)
  assert.equal(await rearNote(),'Vani sul retro rimossi: 1 divisorio e 2 ripiani. Annulla ripristina. Per usare il retro servono almeno 100 mm dietro la schiena.')
  assert.equal(await $(root+'[data-step-id=smart] .puStepAlert').getAttribute('role'),'status')
  assert.match(await stepText('smart'),/Dietro la schiena restano 50 mm\. Per usare il retro servono almeno 100 mm dietro la schiena\./)
  assert.equal(await $(root+'[data-step-id=smart] .puRear').count(),0)
  assert.equal(await $(root+'[data-do=rear]').count(),0)
  assert.equal(await $('#toast').isVisible(),false)
})
await undo()
await tryOnce('con la schiena in scanalatura i vani escono, la nota resta e il comando non c’è',async()=>{
  assert.ok((await project()).rearSide,'i vani sul retro dovevano essere tornati')
  assert.equal(await rearNote(),'')
  await set('backMode','groove')
  await $('#dialog [data-accept-loss]').click()
},async q=>{
  assert.equal(q.backMode,'groove');assert.equal(q.rearSide,undefined)
  assert.equal(await rearNote(),'Vani sul retro rimossi: 1 divisorio e 2 ripiani. Annulla ripristina. I vani sul retro richiedono la schiena «Interna con DOMINO».')
  assert.equal(await $(root+'[data-step-id=smart] .puRear').count(),0)
  assert.equal(await $(root+'[data-do=rear]').count(),0)
})

// 2. Composizione: due basi affiancate. Il modulo prende i vani sul retro come il mobile singolo.
const pick=i=>field('pickModule').selectOption(String(i))
const two=kitchenExample()
two.name='Retro in composizione';two.modules=two.modules.slice(0,2)
await load(two)
await pick(0)
await section('scocca','smart')
await set('backMode','dominoInner');await set('back',18);await set('backInset',250)
await onceFile('in composizione: lo spazio del modulo passa da vuoto a vani in un passaggio',()=>cmd('rear','on'),async k=>{
  assert.deepEqual(k.modules[0].q.rearSide,{bays:[{n:0,levels:[]}],widths:[]})
  assert.ok(k.modules.slice(1).every(a=>a.q.rearSide===undefined))
  assert.match(await $(root+'[data-step-id=smart] .puRear').innerText(),/250 mm · 1 vano, nessun ripiano/)
})
await test('in composizione: «Una cassa sola» dice perché no, «Fianco in comune» resta pronta',async()=>{
  await cmd('rear','on')
  await $(root+'[data-go=interni][data-step=retroVani]').click()
  await set('rear.bays',2)
  await section('interni','retroRipiani')
  await $(root+'[data-step-id=retroRipiani] [data-do=rear][data-value="pick.0"]').click()
  await set('rear.shelves.0',1)
  assert.deepEqual((await file()).modules[0].q.rearSide,{bays:[{n:1,levels:[]},{n:0,levels:[]}],widths:[]})
  await section('tipo','unione')
  const text=await $(root+'[data-step-id=unione]').innerText()
  assert.match(text,/M01 \| M02[\s\S]*Fianco in comune · pronta/)
  assert.match(text,/Una cassa sola · non ammessa: M01 ha vani sul retro, che una cassa sola non conserva \(tornano vuoti da Scocca › Schiena\)/)
  assert.equal(await $(root+'[data-step-id=unione] [data-act=kJoin]').count(),0)
  assert.equal(await $(root+'[data-step-id=unione] [data-act=kUnify]').count(),1)
})
await test('in composizione: spostare di posto il modulo con i vani sul retro non annuncia vani tolti',async()=>{
  await pick(1)
  await section('tipo','moduli')
  const before=await file()
  await $(root+'[data-step-id=moduli] [data-do=moveModule][data-value="-1"]:not([disabled])').first().click()
  const k=await file()
  assert.ok(!k.modules[0].q.rearSide&&k.modules[1].q.rearSide,'il modulo con il retro doveva passare al secondo posto')
  assert.equal(await $(root+'[data-step-id=moduli] .puStepAlert').evaluate(e=>e.hidden?'':e.textContent),'')
  await undo()
  assert.deepEqual(await file(),before)
})
await onceFile('in composizione: il fianco in comune conserva i vani sul retro, in un passaggio',async()=>{
  await section('tipo','unione')
  await $(root+'[data-step-id=unione] [data-act=kUnify]').click()
  assert.match(await $('#ixUnify [data-preview]').innerText(),/2 moduli · \d+ pannell[oi] comun[ei][\s\S]*MP1\s+Montante condiviso 1/)
  await $('#ixUnify [type=submit]').click()
  assert.equal(await $('#toast').textContent(),'Fianco in comune fra M01 e M02. Annulla per separarli.')
},async(k,before)=>{
  assert.ok(k.sharedPanels)
  assert.deepEqual(k.modules[0].q.rearSide,before.modules[0].q.rearSide)
  // Le sezioni del retro restano al loro posto, con i loro valori.
  await pick(0)
  await section('interni','retroRipiani')
  assert.equal(await field('rear.shelves.0').inputValue(),'1')
  assert.match(await $(root+'[data-fold=retroVani]').innerText(),/Vani sul retro\s+2 vani/)
  // Nella composizione la vista è quella dei moduli: il retro si vede ruotando, senza il comando del mobile singolo.
  assert.equal(await $(root+'[data-act=seeRear]').count(),0)
  assert.match(await stepText('retroRipiani'),/Nella composizione il retro si vede ruotando il modello\./)
})
await test('in composizione: la schiena spostata toglie i vani sul retro in un passaggio e nomina il modulo',async()=>{
  await pick(0)
  await section('scocca','smart')
  const before=await file()
  assert.ok(before.modules[0].q.rearSide&&!before.sharedPanels)
  await set('backInset',40)
  assert.deepEqual(await file(),before)
  await $('#dialog [data-accept-loss]').click()
  assert.equal((await file()).modules[0].q.rearSide,undefined)
  assert.equal(await $(root+'[data-step-id=smart] .puStepAlert').innerText(),'M01 · Vani sul retro rimossi: 1 divisorio e 1 ripiano. Annulla ripristina. Per usare il retro servono almeno 100 mm dietro la schiena.')
  await undo()
  assert.deepEqual(await file(),before)
})

// 3. Composizione con un pensile: è sospeso per il suo tipo, anche prima di scegliere il fissaggio a parete.
const line=kitchenExample()
line.name='Pensile e retro'
await load(line)
await test('in composizione: sul pensile lo spazio dietro la schiena dice perché non diventa un vano; sulla base c’è il comando',async()=>{
  const wall=line.modules.findIndex(a=>a.type==='wall')
  const inner=async i=>{
    await pick(i)
    await section('scocca','smart')
    await set('backMode','dominoInner');await set('back',18);await set('backInset',150)
    return $(root+'[data-step-id=smart] .puRear').innerText()
  }
  assert.match(await inner(wall),/Spazio dietro la schiena\s+150 mm · vuoto\s+I vani sul retro richiedono una cassa con due fianchi, cielo e fondo, non sospesa e senza incasso\.$/)
  assert.equal(await $(root+'[data-do=rear]').count(),0)
  const k=await file()
  assert.equal(k.modules[wall].q.hanging,undefined)
  assert.equal(k.modules[wall].q.rearSide,undefined)
  assert.match(await inner(0),/150 mm · vuoto\s+Usa come vani sul retro/)
  assert.equal(await $(root+'[data-do=rear][data-value=on]').count(),1)
})
await test('in composizione: dopo «Interno del vano» e un passaggio da Interni i frontali tornano visibili',async()=>{
  const fronts=async()=>(await $('[data-act=kOpen]').first().innerText()).trim()
  await phase('frontali');await frames()
  assert.equal(await fronts(),'Nascondi frontali')
  await section('scocca','colori')
  await $(root+'[data-paint=scope][data-value=vano]').click();await frames()
  assert.equal(await fronts(),'Mostra frontali','il secchiello doveva nasconderli')
  await phase('interni');await frames()
  assert.equal(await fronts(),'Mostra frontali','in Interni restano nascosti')
  await phase('frontali');await frames()
  assert.equal(await fronts(),'Nascondi frontali','usciti da Interni dovevano tornare')
  await section('scocca','colori')
  await $(root+'[data-paint=scope][data-value=face]').click();await frames()
  await $(root+'[data-fold=colori]').click()
})

console.log(passed.length+' riuscite');if(failed.length)console.log(failed.length+' fallite\n- '+failed.join('\n- '))
console.log('errori di pagina',errors.length,[...new Set(errors)].slice(0,4).join('\n'))
await browser.close()
process.exitCode=failed.length||errors.length?1:0
