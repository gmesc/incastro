// Collaudo dei frontali su più spazi nel percorso unico. Uso: node test/demo-vani-multipli.mjs <html> [--foto=<cartella>]
// Esempi sintetici costruiti in memoria: il bancone su ruote di test/retro-esempio.js, una libreria con un
// vano fitto di ripiani e un separatore, una cucina lineare con un forno a incasso e una base nella fila posteriore.
// In coda: ripiani, separatori e cassa dei cassetti portati negli altri vani.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {readFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {newProject,validate} from '../src/mobile.js'
import {decide} from '../src/decisioni.js'
import {changePartition} from '../src/interni.js'
import {kitchenExample,generateModule,readKitchen} from '../src/cucina.js'
import {placeHardware} from '../src/scelta-ferramenta.js'
import {applyFronts} from '../src/frontali-multipli.js'
import {previewContext} from '../src/strumenti.js'
import {frontExample} from '../src/esempi-schiena.js'
import {bancone} from './retro-esempio.js'
const shots=process.argv.find(a=>a.startsWith('--foto='))?.slice(7)
if(shots)mkdirSync(shots,{recursive:true})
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
const $=s=>page.locator(s),root='#percorso ',step=root+'[data-step-id=hardware] '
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
const undo=()=>$('#undo').click()
const frames=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
const photo=async name=>{if(shots){await frames();await page.screenshot({path:resolve(shots,name+'.png')})}}
const passed=[],failed=[]
const test=async(name,run)=>{try{await run();passed.push(name)}catch(e){failed.push(name+'\n   '+e.message.split('\n').slice(0,7).join('\n   '))}}
// Ogni conferma vale un solo passaggio: un Annulla torna al progetto di prima, un Ripeti lo rifà, poi si torna a prima.
const once=read=>(name,run,check)=>test(name,async()=>{
  const before=await read()
  await run()
  const after=await read()
  assert.notDeepEqual(after,before,'nessun effetto')
  await check?.(after,before)
  await undo()
  assert.deepEqual(await read(),before,'più passaggi in cronologia')
  await $('#redo').click()
  assert.deepEqual(await read(),after,'ripeti')
  await undo()
})
const onceProject=once(project),onceFile=once(file)
// «Dove» e «Che cosa» nella sezione «Frontale per spazio».
const scope=k=>$(step+'[data-do=scope][data-value='+k+']').click()
const scopes=()=>$(step+'.puScope button').allInnerTexts()
const active=()=>$(step+'.puScope [aria-pressed=true]').innerText()
const head=()=>$(step+'.spotMap .backMapHead strong').innerText()
const cells=()=>$(step+'.spotMap .backMapGrid [role=checkbox]').evaluateAll(l=>l.map(b=>[b.dataset.value,b.getAttribute('aria-checked')==='true',b.dataset.state||'',b.getAttribute('aria-label')]))
const picked=async()=>(await cells()).filter(c=>c[1]).map(c=>c[0])
const front=k=>$(step+'[data-front='+k+']').click()
const submit=$(step+'#fittingChoice [type=submit]')
const status=()=>$(step+'#fittingChoice [role=status]').innerText()
const outcome=()=>$(step+'.puOutcome').evaluate(e=>e.innerText.replace(/\s*\n\s*/g,' | '))
const spots=view=>$(view+' polygon[data-spot-vano]').evaluateAll(l=>l.map(p=>p.dataset.spotVano))
// Niente che esca dal pannello, alla larghezza data.
const fits=async label=>{
  const wide=await $(root+'.puPanel').evaluate(panel=>[panel,...panel.querySelectorAll('.puBody,.puBody>section,.puWhere,.puScope,.puOutcome,.spotSkips,.backLevel,.spotRear,.pathActions')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.tagName+'.'+e.className+' '+e.scrollWidth+'>'+e.clientWidth))
  assert.deepEqual(wide,[],label)
  const out=await $(root+'.puBody :is(button,input,select)').evaluateAll(l=>l.filter(e=>e.offsetParent&&!e.closest('.backMapFrame')).map(e=>[e.getBoundingClientRect(),e.closest('.puBody').getBoundingClientRect(),e.textContent||e.name||e.dataset.decision]).filter(([a,b])=>a.left<b.left-1||a.right>b.right+1).map(a=>a[2]))
  assert.deepEqual(out,[],label)
  const cut=await $(root+'.puBody :is(.decisionCmd,.puPart,.backMapHead strong)').evaluateAll(l=>l.filter(e=>e.offsetParent&&e.scrollWidth>e.clientWidth+1).map(e=>e.textContent))
  assert.deepEqual(cut,[],label)
}

// 1. Mobile singolo: il bancone su ruote, cassetti in quattro vani su cinque.
await load({...bancone(),name:'Bancone su ruote'})
await section('frontali','hardware')
await test('«Dove» e «Che cosa»: quattro scelte, «Questo vano» in uso con il suo menu, come prima',async()=>{
  assert.deepEqual(await $(step+'.puPart').allInnerTexts(),['DOVE','CHE COSA'])
  assert.deepEqual(await scopes(),['Questo vano','Spazi uguali a questo · 2','Tutto il mobile · 5 spazi','Scelgo sul disegno'])
  assert.equal(await active(),'Questo vano')
  assert.equal(await field('pickBay').isVisible(),true)
  assert.equal(await $(step+'.spotMap').count(),0)
  assert.match(await submit.innerText(),/^Applica a fila 1 · vano 1$/)
  assert.equal(await $('#hint').innerText(),'Tocca un vano per sceglierlo nel pannello')
})
await test('«Tutto il mobile»: cinque caselle spuntate nel prospetto, il pulsante dice quanti spazi tocca, niente in cronologia',async()=>{
  const before=await project(),undoable=await $('#undo').isEnabled()
  await scope('unit')
  assert.equal(await active(),'Tutto il mobile · 5 spazi')
  assert.equal(await head(),'Scelti 5 spazi su 5')
  assert.deepEqual(await cells(),[['0.0.0',true,'','Fila 1 · vano 1: 3 cassetti'],['0.1.0',true,'','Fila 1 · vano 2: 3 cassetti'],['0.2.0',true,'','Fila 2 · vano 1: 3 cassetti'],
    ['0.3.0',true,'','Fila 2 · vano 2: 3 cassetti'],['0.4.0',true,'','Fila 2 · vano 3: aperto']])
  // Il menu del vano e le caselle per spazio lasciano il posto al prospetto.
  assert.equal(await field('pickBay').isVisible(),false)
  assert.equal(await $(step+'.openingBoxes').isVisible(),false)
  assert.equal(await status(),'Scegli il tipo di frontale per i 5 spazi scelti.')
  assert.equal(await submit.innerText(),'Applica a 5 spazi');assert.equal(await submit.isDisabled(),true)
  await front('drawers')
  assert.equal(await status(),'Cassetti in 5 spazi.')
  assert.equal(await submit.innerText(),'Applica a 5 spazi');assert.equal(await submit.isEnabled(),true)
  // Il numero di cassetti parte da quello delle pile che ci sono; le guide da «Come ora».
  assert.equal(await $(step+'[name=count]').inputValue(),'3')
  assert.equal(await $(step+'[name=guide]').inputValue(),'keep')
  assert.match(await $(step+'[data-family=guide] .pickedArticle').innerText(),/I vani che hanno già i cassetti tengono guide e cassa\. Quelli nuovi le prendono da Fila 1 · vano 1\./)
  // Il prospetto mostra già l'effetto, il modello contorna gli spazi scelti, la riga di aiuto dice che cosa fa il clic.
  assert.equal((await cells())[4][3],'Fila 2 · vano 3: aperto, diventa 3 cassetti')
  assert.deepEqual(await spots('#dimensions'),['','','','',''])
  assert.equal(await $('#hint').innerText(),'Tocca uno spazio per aggiungerlo o toglierlo dalla scelta')
  assert.deepEqual(await project(),before);assert.equal(await $('#undo').isEnabled(),undoable)
  await photo('piu-vani-01-bancone-tutto-il-mobile-1440')
})
await onceProject('bancone: «Tutto il mobile» e cassetti, cinque spazi in un passaggio e un solo Annulla per tornare indietro',()=>submit.click(),async(q,before)=>{
  assert.deepEqual(before.bays.map(b=>b.drawers?.count),[3,3,3,3,undefined])
  assert.deepEqual(q.bays.map(b=>b.drawers?.count),[3,3,3,3,3])
  // Il vano nuovo prende guide e cassa dal vano di partenza; gli altri restano com'erano.
  assert.deepEqual(q.bays[4].drawers,before.bays[0].drawers)
  assert.deepEqual(q.bays.slice(0,4),before.bays.slice(0,4))
  assert.equal(await outcome(),'Cassetti in 5 spazi. | Annulla l’applicazione')
  assert.equal(await $(step+'.puOutcome').getAttribute('role'),'status')
  await photo('piu-vani-02-bancone-esito-1440')
})
await test('«Annulla l’applicazione» nel riquadro d’esito riporta tutto a prima in un colpo; il riquadro sparisce',async()=>{
  const before=await project()
  assert.equal(await $(step+'.puOutcome').isVisible(),false)
  await front('drawers');await submit.click()
  assert.notDeepEqual(await project(),before)
  await $(step+'.puOutcome [data-do=undoMany]').click()
  assert.deepEqual(await project(),before)
  assert.equal(await $(step+'.puOutcome').isVisible(),false)
})
await test('prospetto: spunte da tastiera con il fuoco che resta, «Svuota», «Tutti», «Intera fila», scelte rapide; nessuna scrittura',async()=>{
  const before=await project(),undoable=await $('#undo').isEnabled()
  assert.equal(await $(step+'.spotMap .backMapGrid [role=checkbox]').count(),5)
  assert.equal(await $(step+'.backMapFrame').getAttribute('aria-label'),'Prospetto degli spazi, visto dal fronte')
  // Una casella tolta: la scelta diventa «Scelgo sul disegno».
  const cell=$(step+'.spotMap [data-do=spot][data-value="0.4.0"]')
  await cell.focus();await page.keyboard.press('Space')
  assert.deepEqual(await picked(),['0.0.0','0.1.0','0.2.0','0.3.0'])
  assert.equal(await active(),'Scelgo sul disegno · 4');assert.equal(await head(),'Scelti 4 spazi su 5')
  assert.equal(await page.evaluate(()=>document.activeElement?.dataset.value),'0.4.0')
  await page.keyboard.press('Space')
  assert.equal((await picked()).length,5)
  await $(step+'[data-do=spotNone]').click()
  assert.deepEqual(await picked(),[]);assert.equal(await head(),'Nessuno spazio scelto')
  assert.equal(await status(),'Scegli almeno uno spazio: sul disegno qui sopra o sul modello.')
  assert.equal(await submit.isDisabled(),true)
  await $(step+'[data-do=spotRow][data-value="1"]').click()
  assert.deepEqual(await picked(),['0.2.0','0.3.0','0.4.0'])
  assert.equal(await $(step+'[data-do=spotRow][data-value="1"]').getAttribute('aria-pressed'),'true')
  await $(step+'[data-do=spotRow][data-value="1"]').click()
  assert.deepEqual(await picked(),[])
  await $(step+'[data-do=spotAll]').click()
  assert.equal((await picked()).length,5)
  await scope('same')
  assert.deepEqual(await picked(),['0.0.0','0.1.0']);assert.equal(await active(),'Spazi uguali a questo · 2')
  assert.deepEqual(await project(),before);assert.equal(await $('#undo').isEnabled(),undoable)
})
// Nel modello: i punti si cercano con il puntatore su una griglia intorno al centro della vista, come farebbe l'utente.
const points=(view,max=1,dir=1)=>page.evaluate(async([view,max,dir])=>{
  const host=document.querySelector(view),canvas=host.querySelector('canvas'),b=canvas.getBoundingClientRect(),list=[]
  const wait=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
  scan:for(let dx=-300;dx<=300;dx+=20)for(const dy of [0,-30,30,-60,60,-100,100,-150,150]){
    const x=Math.round(b.left+b.width/2+dir*dx),y=Math.round(b.top+b.height/2+dy)
    if(document.elementFromPoint(x,y)!==canvas)continue
    canvas.dispatchEvent(new PointerEvent('pointermove',{clientX:x,clientY:y,bubbles:true,pointerType:'mouse',pointerId:1,isPrimary:true}))
    await wait()
    if(host.querySelectorAll('.dq-prevano').length&&canvas.style.cursor==='cell')list.push([x,y])
    if(list.length>=max)break scan
  }
  canvas.dispatchEvent(new PointerEvent('pointerleave'))
  return list
},[view,max,dir])
const tap=async at=>{await page.mouse.move(...at);await frames();await page.mouse.click(...at);await frames()}
await test('«Scelgo sul disegno»: il clic su un vano nel modello lo aggiunge o lo toglie, senza cronologia e senza cambiare vano',async()=>{
  const before=await project(),undoable=await $('#undo').isEnabled()
  await scope('pick');await $(step+'[data-do=spotNone]').click()
  assert.equal(await active(),'Scelgo sul disegno · 0')
  const [left]=await points('#host',1,1),[right]=await points('#host',1,-1)
  assert.ok(left&&right,'nessun vano risponde nel modello')
  await tap(left)
  const first=await picked()
  assert.equal(first.length,1)
  assert.deepEqual(await spots('#dimensions'),[''])
  await tap(right)
  const both=await picked()
  assert.equal(both.length,2);assert.ok(both.includes(first[0]))
  assert.equal(await head(),'Scelti 2 spazi su 5');assert.equal(await active(),'Scelgo sul disegno · 2')
  // Lo stesso vano toccato di nuovo esce dalla scelta.
  await tap(left)
  assert.deepEqual(await picked(),both.filter(k=>k!==first[0]))
  assert.equal(await field('pickBay').inputValue(),'0')
  assert.equal(await $('#host .dq-card').isVisible(),false)
  assert.deepEqual(await project(),before);assert.equal(await $('#undo').isEnabled(),undoable)
  // Con «Questo vano» il clic torna a scegliere il vano in uso, come prima.
  await scope('bay')
  assert.deepEqual(await spots('#dimensions'),[])
  await tap(right)
  assert.equal(await active(),'Questo vano');assert.notEqual(await field('pickBay').inputValue(),'0')
  assert.deepEqual(await project(),before)
})
await test('numero di cassetti «Come ora»: le pile che ci sono restano com’erano, il vano nuovo prende il numero del vano di partenza',async()=>{
  const start=await project()
  await scope('bay')
  await field('pickBay').selectOption('1')
  await $(step+'[name=count]').selectOption('1')
  await submit.click()
  assert.deepEqual((await project()).bays.map(b=>b.drawers?.count),[3,1,3,3,undefined])
  await field('pickBay').selectOption('0')
  await scope('unit');await front('drawers')
  assert.equal(await $(step+'[name=count]').inputValue(),'keep')
  assert.match(await $(step+'[data-scope]').innerText(),/Le pile che ci sono restano come sono, le nuove prendono il numero di cassetti del vano di partenza\./)
  assert.equal(await status(),'Cassetti in 5 spazi.')
  await submit.click()
  assert.deepEqual((await project()).bays.map(b=>b.drawers?.count),[3,1,3,3,3])
  await undo();await undo()
  assert.deepEqual(await project(),start)
  await scope('bay')
})
await test('da tastiera il fuoco resta sulla scelta di «Dove»: fra un vano e più spazi, e dopo «Annulla l’applicazione»',async()=>{
  const before=await project()
  const focused=()=>page.evaluate(()=>{const a=document.activeElement;return a===document.body?'fuoco perso':[a.dataset.do,a.dataset.value].join(' ')})
  const key=async k=>{await $(step+'[data-do=scope][data-value='+k+']').focus();await page.keyboard.press('Space')}
  await key('unit')
  assert.equal(await active(),'Tutto il mobile · 5 spazi');assert.equal(await focused(),'scope unit')
  await key('same')
  assert.equal(await focused(),'scope same')
  await key('bay')
  assert.equal(await active(),'Questo vano');assert.equal(await focused(),'scope bay')
  // Applica porta il fuoco sull'esito, come prima; «Annulla l'applicazione» lo riporta sulla scelta in uso.
  await key('unit');await front('drawers')
  await submit.focus();await page.keyboard.press('Space')
  assert.equal(await page.evaluate(()=>document.activeElement.className),'puOutcome')
  await $(step+'.puOutcome [data-do=undoMany]').focus();await page.keyboard.press('Space')
  assert.deepEqual(await project(),before)
  assert.equal(await focused(),'scope unit')
  await scope('bay')
})
await test('più spazi in scelta valgono finché la sezione resta aperta: chiusa la sezione o cambiata fase si riparte da «Questo vano»',async()=>{
  const before=await project(),undoable=await $('#undo').isEnabled(),fold=$(root+'[data-fold=hardware]')
  await scope('unit')
  assert.equal((await spots('#dimensions')).length,5)
  // Sezione chiusa: contorni spenti. Un clic su un vano nel modello la riapre su quel vano, non su cinque spazi.
  await fold.click()
  assert.deepEqual(await spots('#dimensions'),[])
  assert.equal(await $('#hint').innerText(),'Tocca un vano per sceglierlo nel pannello')
  const [at]=await points('#host',1,1)
  assert.ok(at,'nessun vano risponde nel modello')
  await tap(at)
  assert.equal(await fold.getAttribute('aria-expanded'),'true')
  assert.equal(await active(),'Questo vano');assert.equal(await $(step+'.spotMap').count(),0)
  assert.match(await submit.innerText(),/^Applica a fila \d · vano \d$/)
  // Un secondo clic sullo stesso vano non toglie nulla da una scelta che non c'è più.
  await tap(at)
  assert.equal(await active(),'Questo vano')
  // Cambio di fase e ritorno, con la sezione rimasta aperta.
  await scope('pick')
  assert.equal(await active(),'Scelgo sul disegno · 1')
  await phase('interni');await section('frontali','hardware')
  assert.equal(await active(),'Questo vano')
  assert.deepEqual(await spots('#dimensions'),[])
  assert.deepEqual(await project(),before);assert.equal(await $('#undo').isEnabled(),undoable)
})
await test('«Scelgo sul disegno»: se la struttura cambia sotto la scelta (qui con un Annulla) la scelta si svuota e lo dice',async()=>{
  const start=await project()
  await section('interni','columns')
  await field('band.0').selectOption('3')
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('incastro.progetto.v1')).bays.length===6)
  await section('frontali','hardware')
  await scope('pick');await $(step+'[data-do=spotNone]').click()
  await $(step+'.spotMap [data-do=spot][data-value="0.5.0"]').click()
  assert.deepEqual((await cells()).filter(c=>c[1]).map(c=>c[3]),['Fila 2 · vano 3: aperto'])
  // Annulla riporta la fila bassa a due vani: l'indice spuntato indicherebbe uno spazio che non c'è, o un altro.
  await undo()
  assert.deepEqual(await project(),start)
  assert.equal(await active(),'Questo vano')
  assert.equal(await $(step+'.puSpots [role=status]').innerText(),'La struttura è cambiata: scegli di nuovo gli spazi.')
  assert.equal(await $(step+'.spotMap').count(),0)
  assert.deepEqual(await spots('#dimensions'),[])
  assert.match(await submit.innerText(),/^Applica a fila \d · vano \d$/)
  // Al primo comando la riga esce e si riparte dal vano in uso.
  await scope('pick')
  assert.equal(await $(step+'.puSpots [role=status]').count(),0)
  assert.equal(await active(),'Scelgo sul disegno · 1')
  await scope('bay')
  assert.deepEqual(await project(),start)
})
await test('tipo di frontale: i quattro pulsanti non escono dal loro riquadro, nemmeno fra 821 e 979 px',async()=>{
  try{for(const width of [1440,979,900,834,821,820,768,390]){
    await page.setViewportSize({width,height:900})
    await section('frontali','hardware')
    // Il testo di ogni pulsante sta dentro il suo bordo: misurato sul testo, non sulla casella.
    const wide=await $(step+'.pickFronts button').evaluateAll(l=>l.flatMap(b=>{
      const range=document.createRange()
      range.selectNodeContents(b)
      const text=range.getBoundingClientRect(),box=b.getBoundingClientRect()
      return text.left<box.left-.5||text.right>box.right+.5?[b.textContent+' '+Math.round(text.width)+' in '+Math.round(box.width)]:[]
    }))
    assert.deepEqual(wide,[],'a '+width+' px')
    assert.equal(await $(step+'.pickFronts button').count(),4)
    await fits('tipo di frontale a '+width)
  }}finally{await page.setViewportSize({width:1440,height:900})}
})

// 2. Un vano fitto di ripiani e un separatore: chi non può ricevere i cassetti si salta, con il motivo.
let fitta=validate(newProject())
decide(fitta,'shelves.1',8)
fitta=validate(changePartition(fitta,2,1,{})??fitta)
await load({...fitta,name:'Libreria fitta'})
await section('frontali','hardware')
await test('vano troppo basso e separatore: saltati con il motivo prima di confermare, senza bloccare gli altri',async()=>{
  assert.deepEqual(await scopes(),['Questo vano','Spazi uguali a questo · 6','Tutto il mobile · 15 spazi','Scelgo sul disegno'])
  await scope('unit');await front('drawers')
  assert.equal(await status(),'Cassetti in 5 spazi. 10 saltati: i motivi sono sotto il disegno. Profondità interna 300 → 282 mm in tutti i 3 vani.')
  assert.equal(await submit.innerText(),'Applica a 5 spazi');assert.equal(await submit.isEnabled(),true)
  const list=await cells()
  assert.deepEqual(list.filter(c=>c[2]==='skip').map(c=>c[0]),[...Array.from({length:9},(_,j)=>'0.1.'+j),'0.2.1'])
  assert.equal(list.find(c=>c[0]==='0.1.0')[3],'Vano 2 · sotto il ripiano 1: aperto. Resta com’è: Luce insufficiente per la guida e i giochi del cassetto.')
  assert.equal(list.find(c=>c[0]==='0.0.0')[3],'Vano 1 · sotto il ripiano 1: aperto, diventa 1 cassetto')
  assert.deepEqual(await $(step+'.spotMap .spotSkips li').evaluateAll(l=>l.map(e=>e.innerText.replace(/\s*\n\s*/g,' | '))),[
    'Vano 2 · 9 spazi | Luce insufficiente per la guida e i giochi del cassetto.',
    'Vano 3 · tra i ripiani 1 e 2 | C’è un separatore verticale: toglilo in Interni › Separatori dentro il vano.'])
  // Nel modello gli spazi saltati hanno il loro contorno tratteggiato.
  const drawn=await spots('#dimensions')
  assert.equal(drawn.length,15);assert.equal(drawn.filter(t=>t==='skip').length,10)
  // Scorciatoie per vano, non per fila: qui i divisori sono passanti.
  assert.deepEqual(await $(step+'.backLevel').innerText().then(t=>t.replace(/\s+/g,' ')),'Intero vano 1 2 3')
  await photo('piu-vani-03-libreria-saltati-1440')
})
await onceProject('i cinque spazi adatti ricevono i cassetti in un passaggio, i dieci saltati restano come sono',()=>submit.click(),async(q,before)=>{
  assert.deepEqual(q.bays.map(b=>(b.zones||[]).filter(z=>z.count).length||(b.drawers?1:0)),[3,0,2])
  assert.deepEqual(q.bays[1],before.bays[1])
  assert.deepEqual(q.bays[2].partitions,before.bays[2].partitions)
  assert.equal(await outcome(),'Cassetti in 5 spazi. | 10 spazi sono rimasti com’erano. Toccane uno per aprirlo da solo e riprovare. | '+
    'Luce insufficiente per la guida e i giochi del cassetto. | Vano 2 · 9 spazi | C’è un separatore verticale: toglilo in Interni › Separatori dentro il vano. | Vano 3 · tra i ripiani 1 e 2 | Annulla l’applicazione')
  await photo('piu-vani-04-libreria-esito-1440')
})
await test('riprovare sul singolo spazio: la voce del riquadro lo apre in «Questo vano», con lo spazio già spuntato',async()=>{
  const before=await project()
  await front('drawers');await submit.click()
  await $(step+'.puOutcome [data-do=spotOpen][data-value="0.2.1"]').click()
  assert.equal(await active(),'Questo vano')
  assert.equal(await field('pickBay').inputValue(),'2')
  assert.equal(await $(step+'.spotMap').count(),0)
  assert.deepEqual(await $(step+'.openingRows input:checked').evaluateAll(l=>l.map(e=>e.value)),['1'])
  assert.match(await submit.innerText(),/^Applica a vano 3$/)
  // Il vano intero, quando gli spazi saltati sono molti.
  await $(step+'.puOutcome [data-do=spotOpen][data-value="0.1.-1"]').click()
  assert.equal(await field('pickBay').inputValue(),'1')
  await undo()
  assert.deepEqual(await project(),before)
  assert.equal(await $(step+'.puOutcome').isVisible(),false)
})
await test('il prospetto con le spunte, i motivi e l’esito stanno nel pannello a 1440 e a 390 px',async()=>{
  try{for(const size of [{width:1440,height:900},{width:390,height:844}]){
    await page.setViewportSize(size)
    await section('frontali','hardware')
    await scope('unit');await front('drawers')
    await fits('prospetto a '+size.width)
    // Ogni casella resta toccabile: almeno 24 px per lato, ed entro il riquadro del prospetto.
    const small=await $(step+'.spotMap .backMapGrid [role=checkbox]').evaluateAll(l=>l.map(b=>b.getBoundingClientRect()).filter(r=>r.width<24||r.height<24).length)
    assert.equal(small,0,'caselle troppo piccole a '+size.width)
    await $(step+'.puWhere').scrollIntoViewIfNeeded()
    await photo('piu-vani-05-libreria-prospetto-'+size.width)
    await $(step+'.spotSkips').scrollIntoViewIfNeeded()
    await photo('piu-vani-06-libreria-motivi-'+size.width)
    await submit.scrollIntoViewIfNeeded()
    await photo('piu-vani-07-libreria-che-cosa-'+size.width)
    await submit.click()
    await fits('esito a '+size.width)
    await photo('piu-vani-08-libreria-esito-'+size.width)
    await undo()
    await scope('bay')
  }}finally{await page.setViewportSize({width:1440,height:900})}
})

// 3. Composizione: due basi, una colonna, due pensili, un forno a incasso e una base nella fila posteriore.
const cucina=kitchenExample()
cucina.name='Cucina di prova'
cucina.modules.push(generateModule('oven',cucina.modules[0].q),{...structuredClone(cucina.modules[0]),side:'rear',space:0})
await load(readKitchen(cucina))
await section('frontali','hardware')
const changed=(now,before)=>now.modules.flatMap((a,i)=>JSON.stringify(a)===JSON.stringify(before.modules[i])?[]:['M0'+(i+1)])
await test('composizione: «Dove» offre il modulo e la composizione; nel prospetto i moduli affiancati, l’incasso fermo, la fila posteriore in elenco',async()=>{
  assert.equal(await field('pickModule').inputValue(),'0')
  assert.deepEqual(await scopes(),['Questo vano','Spazi uguali a questo · 4','Tutto il modulo M01 · 2 spazi','Tutta la composizione · 17 spazi','Scelgo sul disegno'])
  await scope('all')
  assert.equal(await head(),'Scelti 17 spazi su 17')
  assert.equal(await $(step+'.spotMap .backMapGrid [role=checkbox]').count(),15)
  assert.deepEqual(await $(step+'.spotCase b').allInnerTexts(),['M01','M02','M03','M04','M05','M06'])
  assert.equal(await $(step+'.spotCase[data-on] b').innerText(),'M01')
  assert.equal(await $(step+'.spotCase[data-lock]').getAttribute('aria-label'),'M06 è un modulo a incasso: qui i frontali non si scelgono per spazio')
  assert.deepEqual(await $(step+'.spotRear [role=checkbox]').evaluateAll(l=>l.map(b=>b.textContent+' '+b.getAttribute('aria-checked'))),['M07 · Vano 1 · sotto il ripiano 1 true','M07 · Vano 1 · sopra il ripiano 1 true'])
  assert.equal(await $(step+'.backLevel').innerText().then(t=>t.replace(/\s+/g,' ')),'Intero modulo M01 M02 M03 M04 M05 M07')
  // Un modulo intero si toglie e si rimette con un tocco.
  await $(step+'[data-do=spotUnit][data-value="2"]').click()
  assert.equal(await head(),'Scelti 12 spazi su 17')
  await $(step+'[data-do=spotUnit][data-value="2"]').click()
  assert.equal(await head(),'Scelti 17 spazi su 17')
  await photo('piu-vani-09-composizione-prospetto-1440')
})
await onceFile('composizione: «Tutto il modulo» mette i cassetti nel solo modulo in uso, in un passaggio',async()=>{
  await scope('unit')
  assert.equal(await head(),'Scelti 2 spazi su 17')
  await front('drawers')
  assert.equal(await status(),'Cassetti in 2 spazi.')
  assert.equal(await submit.innerText(),'Applica a 2 spazi')
  await submit.click()
},async(k,before)=>{
  assert.deepEqual(changed(k,before),['M01'])
  assert.deepEqual(k.modules[0].q.bays[0].zones.map(z=>z.count),[1,1])
  assert.equal(await outcome(),'Cassetti in 2 spazi. | Annulla l’applicazione')
})
await onceFile('composizione: «Tutta la composizione» tocca sei moduli in un passaggio; il modulo in uso resta M01, il forno resta com’è',async()=>{
  await scope('all');await front('drawers')
  assert.equal(await status(),'Cassetti in 17 spazi.')
  assert.equal(await submit.innerText(),'Applica a 17 spazi')
  await submit.click()
},async(k,before)=>{
  assert.deepEqual(changed(k,before),['M01','M02','M03','M04','M05','M07'])
  assert.deepEqual(k.modules[5],before.modules[5])
  assert.equal(await field('pickModule').inputValue(),'0')
  assert.equal(await outcome(),'Cassetti in 17 spazi. | Annulla l’applicazione')
  await photo('piu-vani-10-composizione-esito-1440')
})
await test('composizione: il clic su uno spazio nel modello lo toglie e lo rimette, senza cambiare modulo e senza cronologia',async()=>{
  const before=await file(),undoable=await $('#undo').isEnabled()
  await scope('all')
  assert.equal((await spots('.k-view')).length,15)
  const all=await points('.k-view',30)
  assert.ok(all.length>6,'pochi vani rispondono: '+all.length)
  const seen=new Set()
  for(const at of all.filter((_,i)=>i%3===0)){
    const was=await picked()
    await tap(at)
    const now=await picked(),gone=was.filter(k=>!now.includes(k))
    assert.equal(gone.length,1,'un clic, uno spazio');assert.equal(now.length,was.length-1)
    assert.match(await active(),/^Scelgo sul disegno · \d+$/)
    seen.add(gone[0].split('.')[0])
    await tap(at)
    assert.deepEqual(await picked(),was)
  }
  assert.ok(seen.size>=2,'moduli toccati nel modello: '+[...seen])
  assert.equal(await field('pickModule').inputValue(),'0')
  assert.equal(await $('.k-view .dq-card').isVisible(),false)
  assert.deepEqual(await file(),before);assert.equal(await $('#undo').isEnabled(),undoable)
  await scope('bay')
  assert.deepEqual(await spots('.k-view'),[])
})
await test('composizione: il prospetto sta nel pannello anche a 390 px',async()=>{
  try{
    await page.setViewportSize({width:390,height:844})
    await section('frontali','hardware')
    await scope('all');await front('drawers')
    await fits('composizione a 390')
    await $(step+'.puWhere').scrollIntoViewIfNeeded()
    await photo('piu-vani-11-composizione-prospetto-390')
    await scope('bay')
  }finally{await page.setViewportSize({width:1440,height:900})}
})

// 4. Le schiene per gruppi usano lo stesso prospetto a caselle: un tocco, un passaggio, come prima.
await load({...JSON.parse(readFileSync(new URL('../Esempi/Armadio con schiena mista.incastro.json',import.meta.url),'utf8')),name:'Schiena mista'})
await section('scocca','smart')
await onceProject('schiene per gruppi: il prospetto estratto assegna ancora un vano con un tocco, in un passaggio',async()=>{
  assert.ok(await $(root+'.puMap .backMap [role=checkbox]').count()>2)
  assert.match(await $(root+'.puMap .backMapHead strong').innerText(),/^Gruppo 1 · \d+ di \d+ vani$/)
  await $(root+'.puMap .backMapGrid [role=checkbox][aria-checked=false]').first().click()
},async(q,before)=>assert.notDeepEqual(q.smartBack,before.smartBack))

// 5. Interni e cassa dei cassetti: le stesse quote negli altri vani, in un passaggio.
const spreadText=id=>$(root+'[data-step-id='+id+'] .puSpread').evaluate(e=>e.innerText.replace(/\s*\n\s*/g,' | '))
const told=id=>$(root+'[data-step-id='+id+'] .puAdjusted').evaluate(e=>e.innerText.replace(/\s*\n\s*/g,' | '))
const alertOf=id=>$(root+'[data-step-id='+id+'] .puStepAlert').evaluate(e=>e.hidden?'':e.textContent)
await load({...validate(newProject()),name:'Libreria'})
await section('frontali','hardware')
await onceProject('ante su più spazi: un’anta unica per vano in tutto il mobile, in un passaggio',async()=>{
  await scope('unit');await front('single')
  assert.equal(await status(),'Anta singola in 8 spazi. Profondità interna 300 → 282 mm in tutti i 3 vani.')
  // Senza cerniere nel progetto le ante nuove restano senza fori: lo dice il menu, prima di confermare.
  assert.equal(await $(step+'[name=hinge]').inputValue(),'keep')
  // Anche la posa delle ante nasce su «Come ora»: ogni vano tiene la sua.
  assert.equal(await $(step+'[name=doorPose]').inputValue(),'keep')
  assert.match(await $(step+'[data-family=hinge] .pickedArticle').innerText(),/Nessun vano ha cerniere: le ante nuove restano senza fori\./)
  assert.match(await $(step+'[data-scope]').innerText(),/La posizione delle cerniere si regola vano per vano, in «Questo vano»\./)
  await submit.click()
},async q=>{
  assert.deepEqual(q.bays.map(b=>[b.doors,b.zones,b.hinge]),[[1,undefined,undefined],[1,undefined,undefined],[1,undefined,undefined]])
  assert.equal(await outcome(),'Anta singola in 8 spazi. | Annulla l’applicazione')
})
await scope('bay')
await section('interni','shelves')
await onceProject('ripiani: «Tutti gli altri vani» porta numero e quote del vano in uso negli altri, in un passaggio',async()=>{
  assert.equal(await spreadText('shelves'),'Stessi ripiani, numero e quote, anche in | Tutti gli altri vani · 2')
  await $(root+'[data-do=shelvesMany][data-value=all]').click()
},async(q,before)=>{
  assert.deepEqual(before.bays.map(b=>b.n),[2,1,2]);assert.deepEqual(q.bays.map(b=>b.n),[2,2,2])
  assert.equal(await told('shelves'),'2 ripiani anche in Vano 2. | Vano 3: era già così. | Un solo passaggio: Annulla riporta tutto a prima.')
  assert.equal(await field('pickBay').inputValue(),'0')
  await $(root+'[data-step-id=shelves] .puSpread').scrollIntoViewIfNeeded()
  await photo('piu-vani-12-ripiani-negli-altri-vani-1440')
})
await onceProject('separatori: «Di tutto il mobile» ne mette uno in ogni spazio libero, in un passaggio',async()=>{
  await section('interni','separatori')
  assert.equal(await spreadText('separatori'),'Un separatore in ogni spazio libero | Di questo vano · 3 | Di tutto il mobile · 8')
  await $(root+'[data-do=partsMany][data-value=all]').click()
},async q=>{
  assert.deepEqual(q.bays.map(b=>b.partitions.map(o=>o.space)),[[0,1,2],[0,1],[0,1,2]])
  assert.equal(await told('separatori'),'8 separatori aggiunti, al centro dello spazio: la quota si regola con Quote. | Un solo passaggio: Annulla riporta tutto a prima.')
  // Non resta alcuno spazio libero: i comandi spariscono, i separatori si leggono nell'elenco del vano.
  assert.equal(await $(root+'[data-step-id=separatori] .puSpread').count(),0)
  assert.equal(await $(root+'[data-step-id=separatori] .puItem').count(),3)
  // Il comando premuto non c'è più: il fuoco resta sulla sua sezione.
  assert.equal(await page.evaluate(()=>document.activeElement?.dataset.fold),'separatori')
  // Il clic non prosegue su un altro comando: nessun pezzo si apre da solo nel modello.
  assert.equal(await $('#selected').innerText(),'');assert.equal(await $('#host .dq-card').isVisible(),false)
  await photo('piu-vani-14-separatori-in-ogni-spazio-1440')
})
await section('interni','shelves')
await test('ripiani: dopo l’Annulla l’esito sparisce; se nessun vano può riceverli resta il motivo e niente viene scritto',async()=>{
  assert.equal(await $(root+'[data-step-id=shelves] .puAdjusted').count(),0)
  // Un separatore sopra il secondo ripiano del terzo vano: scendendo a un ripiano quello spazio sparirebbe.
  const q=validate(newProject())
  q.bays[2].partitions=[{space:2,left:0,t:0,depth:0}]
  q.bays[0].n=1
  await load({...validate(q),name:'Libreria con separatore'})
  await section('interni','shelves')
  const before=await project(),undoable=await $('#undo').isEnabled()
  await $(root+'[data-do=shelvesMany][data-value=all]').click()
  assert.equal(await alertOf('shelves'),'Vano 2: era già così. Vano 3 resta com’è: Rimuovi prima il separatore nello spazio da eliminare.')
  assert.deepEqual(await project(),before);assert.equal(await $('#undo').isEnabled(),undoable)
})
await load({...bancone(),name:'Bancone su ruote'})
await section('frontali','drawers')
await test('cassa dei cassetti: la sponda del vano in uso cambia da sola, come prima',async()=>{
  const f=field('box.0.sideT')
  await f.fill('12');await f.press('Enter')
  assert.deepEqual((await project()).bays.map(b=>b.drawers?.sideT),[12,15,15,15,undefined])
  assert.equal(await spreadText('drawers'),'Stessa cassa negli altri vani | Stesse quote in tutti i vani con cassetti · 4')
})
await onceProject('cassa dei cassetti: «Stesse quote in tutti i vani con cassetti» in un passaggio; il vano senza cassetti resta com’è',
  ()=>$(root+'[data-do=boxesMany]').click(),async(q,before)=>{
    assert.deepEqual(q.bays.map(b=>b.drawers?.sideT),[12,12,12,12,undefined])
    assert.deepEqual(q.bays[4],before.bays[4]);assert.deepEqual(q.bays[0],before.bays[0])
    assert.equal(await told('drawers'),'Stessa cassa anche in Fila 1 · vano 2, Fila 2 · vano 1, Fila 2 · vano 2. | Un solo passaggio: Annulla riporta tutto a prima.')
    await $(root+'[data-step-id=drawers] .puSpread').scrollIntoViewIfNeeded()
    await photo('piu-vani-13-cassa-negli-altri-vani-1440')
  })
await test('i comandi per gli altri vani stanno nel pannello anche a 390 px',async()=>{
  try{
    await page.setViewportSize({width:390,height:844})
    await section('frontali','drawers')
    await $(root+'[data-do=boxesMany]').click()
    const wide=await $(root+'.puBody :is(.puSpread,.puAdjusted)').evaluateAll(l=>l.filter(e=>e.scrollWidth>e.clientWidth+1).length)
    assert.equal(wide,0)
    await fits('cassa a 390')
    await $(root+'[data-step-id=drawers] .puSpread').scrollIntoViewIfNeeded()
    await photo('piu-vani-13-cassa-negli-altri-vani-390')
    await undo()
  }finally{await page.setViewportSize({width:1440,height:900})}
})

// 6. La posa su più spazi: nasce su «Come ora», e una posa scelta si legge prima di confermare.
const pose=()=>$(step+'[name=drawerPose]')
const poses=q=>q.bays.map(b=>b.drawers?b.fronts?.drawer||'overlay':'-')
// Vano 1 con due cassetti a filo per spazio, gli altri aperti.
const inset=placeHardware(validate(newProject()),0,[0,1,2],{front:'drawers',count:2,pose:'inset'})
await load({...inset,name:'Libreria con cassetti a filo'})
await section('frontali','hardware')
await field('pickBay').selectOption('1')
await onceProject('posa «Come ora»: dal vano 2, «Tutto il mobile» e Cassetti lasciano a filo i cassetti del vano 1',async()=>{
  await scope('unit');await front('drawers')
  assert.deepEqual(await pose().locator('option').allInnerTexts(),['Come ora','Sovrapposto','A filo'])
  assert.equal(await pose().inputValue(),'keep')
  assert.equal(await $(step+'[name=guide]').inputValue(),'keep')
  assert.equal(await status(),'Cassetti in 8 spazi. Profondità interna 300 → 282 mm in tutti i 3 vani.')
  const list=await cells()
  assert.deepEqual(list.slice(0,4).map(c=>c[3]),['Vano 1 · sotto il ripiano 1: 2 cassetti','Vano 1 · tra i ripiani 1 e 2: 2 cassetti','Vano 1 · sopra il ripiano 2: 2 cassetti','Vano 2 · sotto il ripiano 1: aperto, diventa 2 cassetti'])
  assert.doesNotMatch(await $(step+'[data-scope]').innerText(),/La posa scelta/)
  await submit.click()
},async(q,before)=>{
  assert.deepEqual(poses(before),['inset','-','-']);assert.deepEqual(poses(q),['inset','overlay','overlay'])
  assert.deepEqual(q.bays[0],before.bays[0])
})
await test('una posa scelta vale per tutti gli spazi: la casella del frontale che la cambia lo dice, prima di confermare',async()=>{
  const before=await project()
  await front('drawers')
  await pose().selectOption('overlay')
  assert.equal((await cells())[0][3],'Vano 1 · sotto il ripiano 1: 2 cassetti, la posa diventa sovrapposta')
  assert.match(await $(step+'[data-scope]').innerText(),/La posa scelta vale per tutti i cassetti scelti, anche quelli che ci sono già\./)
  await pose().selectOption('inset')
  const list=await cells()
  assert.equal(list[0][3],'Vano 1 · sotto il ripiano 1: 2 cassetti')
  assert.equal(list[3][3],'Vano 2 · sotto il ripiano 1: aperto, diventa 2 cassetti, posa a filo')
  await pose().selectOption('keep')
  assert.equal((await cells())[3][3],'Vano 2 · sotto il ripiano 1: aperto, diventa 2 cassetti')
  assert.deepEqual(await project(),before)
  await scope('bay')
})
// Tutti gli spazi hanno già i cassetti: fra i vani cambia solo la posa.
let mixed=inset
mixed=placeHardware(mixed,1,[0,1],{front:'drawers',count:2,pose:'overlay'})
mixed=placeHardware(mixed,2,[0,1,2],{front:'drawers',count:2,pose:'overlay'})
await load({...mixed,name:'Libreria a pose miste'})
await section('frontali','hardware')
await field('pickBay').selectOption('1')
await test('pose diverse fra i vani: «Tutto il mobile» senza toccare nulla non ha niente da applicare, e non le uniforma',async()=>{
  const before=await project(),undoable=await $('#undo').isEnabled()
  await scope('unit')
  assert.equal(await pose().inputValue(),'keep')
  assert.equal(await status(),'Gli spazi scelti sono già così: niente da applicare.')
  assert.equal(await submit.isDisabled(),true)
  assert.ok((await cells()).every(c=>!/diventa/.test(c[3])))
  assert.deepEqual(await project(),before);assert.equal(await $('#undo').isEnabled(),undoable)
  await scope('bay')
})
// Esempio dell'app con le guide fatte per la posa a filo nel vano 1.
await load({...JSON.parse(readFileSync(new URL('../Esempi/Madia a filo.incastro.json',import.meta.url),'utf8')),name:'Madia a filo'})
await section('frontali','hardware')
await field('pickBay').selectOption('1')
await onceProject('«Madia a filo»: dal vano 2 i cassetti entrano in tutti gli spazi, con la posa per cui le guide sono fatte',async()=>{
  await scope('unit');await front('drawers')
  assert.equal(await pose().inputValue(),'keep')
  assert.match(await status(),/^Cassetti in \d spazi\.$/)
  assert.ok((await cells()).every(c=>c[2]!=='skip'))
  await submit.click()
},async q=>{
  assert.ok(q.bays.every(b=>b.drawers&&b.fronts.drawer==='inset'))
})

// 7. Interni su più vani: ciò che non si vede non si perde, e «erano già così» non lascia traccia.
const inStep=(id,k)=>$(root+'[data-step-id='+id+'] [data-decision="'+k+'"]')
await load(frontExample())
await section('interni','shelves')
await inStep('shelves','pickBay').selectOption('1')
await onceProject('«Madia con frontale alto»: i ripiani del vano 2 vanno nel vano 1; il vano 3, con tre ante per spazio, resta com’è e si dice perché',async()=>{
  assert.equal(await spreadText('shelves'),'Stessi ripiani, numero e quote, anche in | Tutti gli altri vani · 2')
  await $(root+'[data-do=shelvesMany][data-value=all]').click()
},async(q,before)=>{
  assert.deepEqual(before.bays.map(b=>b.n),[2,0,2]);assert.deepEqual(q.bays.map(b=>b.n),[0,0,2])
  assert.deepEqual(q.bays[2],before.bays[2])
  assert.equal(await told('shelves'),'0 ripiani anche in Vano 1. | Vano 3 resta com’è: Ante o cassetti di questo vano cambierebbero insieme ai ripiani. Cambia i ripiani dal vano stesso. | Un solo passaggio: Annulla riporta tutto a prima.')
})
await load({...validate(newProject()),name:'Libreria con gesti'})
await section('interni','shelves')
await test('«erano già così»: lo si dice senza scrivere nulla; il primo Annulla toglie l’ultima modifica vera',async()=>{
  // Vano 2 a due ripiani come gli altri, la portata di un suo ripiano, poi un separatore: le chiavi del vano restano nell'ordine dei gesti.
  await inStep('shelves','pickBay').selectOption('1')
  await inStep('shelves','shelves.1').selectOption('2')
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('incastro.progetto.v1')).bays[1].n===2)
  const load35=inStep('shelves','shelfLoad.1.0')
  await load35.fill('35');await load35.press('Enter')
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('incastro.progetto.v1')).bays[1].loads?.[0]===35)
  await section('interni','separatori')
  const bare=await project()
  await $(root+'[data-step-id=separatori] [data-act=insideAdd][data-space="0"]').click()
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('incastro.progetto.v1')).bays[1].partitions?.length===1)
  await page.keyboard.press('Escape')
  const before=await project()
  assert.deepEqual(Object.keys(before.bays[1]).slice(-2),['loads','partitions'])
  await inStep('shelves','pickBay').selectOption('0')
  await $(root+'[data-do=shelvesMany][data-value=all]').click()
  assert.equal(await told('shelves'),'Vano 2, Vano 3: erano già così.')
  assert.deepEqual(await project(),before)
  await undo()
  assert.deepEqual(await project(),bare,'il primo Annulla toglie il separatore: il comando non ha lasciato un passaggio vuoto')
})
// Composizione di due moduli liberi a due vani, cassa profonda 560: in M01 il vano 2 ha un ripiano e un cassetto sovrapposto nello spazio alto.
const free={...newProject(0),name:'Modulo a due vani',w:900,h:720,d:560,base:0,back:6,backMode:'groove',bottomFit:'cover',bays:[{n:0,doors:0,levels:[]},{n:1,doors:0,levels:[]}]}
let pair=readKitchen({format:'incastro-cucina',version:1,name:'Due moduli liberi',level:1440,modules:[{type:'custom',q:free,space:0},{type:'custom',q:structuredClone(free),space:0}]})
pair=applyFronts(pair,[{unit:0,bay:1,space:1}],{front:'drawers',count:1},{ctx:previewContext(pair)}).file
await load(pair)
await section('interni','shelves')
await test('composizione: il comando dei ripiani dice che tocca il solo modulo; il vano con il cassetto resta com’è e la cassa non si sposta',async()=>{
  const before=await file(),undoable=await $('#undo').isEnabled()
  await field('pickModule').selectOption('0')
  await inStep('shelves','pickBay').selectOption('0')
  assert.equal(await spreadText('shelves'),'Stessi ripiani, numero e quote, anche in | Tutti gli altri vani del modulo · 1')
  await $(root+'[data-do=shelvesMany][data-value=all]').click()
  assert.equal(await alertOf('shelves'),'M01 · Vano 2 resta com’è: Ante o cassetti di questo vano cambierebbero insieme ai ripiani. Cambia i ripiani dal vano stesso.')
  assert.deepEqual(await file(),before);assert.equal(await $('#undo').isEnabled(),undoable)
  assert.deepEqual(before.modules.map(a=>a.q.d),[578,560])
})
await onceFile('composizione: dal vano 2 il ripiano va nel vano 1 dello stesso modulo, e l’esito nomina il modulo',async()=>{
  await inStep('shelves','pickBay').selectOption('1')
  assert.equal(await spreadText('shelves'),'Stessi ripiani, numero e quote, anche in | Tutti gli altri vani del modulo · 1')
  await $(root+'[data-do=shelvesMany][data-value=all]').click()
},async(k,before)=>{
  assert.deepEqual(changed(k,before),['M01'])
  assert.deepEqual(k.modules[0].q.bays.map(b=>b.n),[1,1])
  assert.deepEqual(k.modules.map(a=>a.q.d),[578,560])
  assert.equal(await told('shelves'),'1 ripiano anche in M01 · Vano 1. | Un solo passaggio: Annulla riporta tutto a prima.')
})

// 8. Più giunti in scelta: anche loro valgono finché la sezione resta aperta.
await load({...newProject(1),name:'Bancone dei giunti',w:2000,h:900,d:700,base:0,bays:[0,1,2,3].map(()=>({n:1,doors:0,levels:[]})),fastening:'d8',clamping:'ess'})
await section('giunti','joints')
await test('giunti: sequenza manuale e giunti scelti non sopravvivono alla sezione chiusa né al cambio di fase',async()=>{
  const here=root+'[data-step-id=joints] ',before=await project(),undoable=await $('#undo').isEnabled()
  const manual=()=>$(here+'[data-do=manualJoints]').getAttribute('aria-pressed'),pins=()=>$('#host .joint-alerts button[aria-pressed=true]').count()
  await $(here+'[data-do=manualJoints]').click()
  await $(here+'[data-do=pickGroup][data-value=all]').click()
  assert.match(await $(here+'.puPicked').innerText(),/^\d+ giunti scelti/)
  assert.ok(await pins()>3)
  await $(root+'[data-fold=joints]').click();await $(root+'[data-fold=joints]').click()
  assert.equal(await manual(),'false');assert.equal(await $(here+'.puManual').count(),0);assert.equal(await pins(),0)
  await $(here+'[data-do=manualJoints]').click()
  assert.equal(await $(here+'.puPicked').innerText(),'Nessun giunto scelto.')
  await $(here+'[data-do=pickGroup][data-value=corner]').click()
  assert.match(await $(here+'.puPicked').innerText(),/^4 giunti scelti/)
  await phase('frontali');await section('giunti','joints')
  assert.equal(await manual(),'false');assert.equal(await pins(),0)
  await $(here+'[data-do=manualJoints]').click()
  assert.equal(await $(here+'.puPicked').innerText(),'Nessun giunto scelto.')
  assert.deepEqual(await project(),before);assert.equal(await $('#undo').isEnabled(),undoable)
})

console.log(passed.length+' riuscite');if(failed.length)console.log(failed.length+' fallite\n- '+failed.join('\n- '))
console.log('errori di pagina',errors.length,[...new Set(errors)].slice(0,4).join('\n'))
await browser.close()
process.exitCode=failed.length||errors.length?1:0
