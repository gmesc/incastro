// Collaudo di «Colore e finitura»: secchiello e foglio già finito, sul mobile
// singolo e in composizione. Uso: node test/percorso-colore.mjs <html>
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {newProject} from '../src/mobile.js'
import {setFinish} from '../src/finiture.js'
import {makePattern} from '../src/modelli-modulari.js'
const browser=await chromium.launch({channel:'chrome',headless:true})
const context=await browser.newContext({viewport:{width:1440,height:900},offline:true,locale:'it-IT'})
const page=await context.newPage()
page.setDefaultTimeout(6000)
const errors=[]
page.on('pageerror',e=>errors.push(e.stack))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
await page.goto(pathToFileURL(resolve(process.argv[2]||'Demo - Percorso unico.html')).href)
await page.waitForSelector('html[data-ready=true]',{state:'attached'})
const $=s=>page.locator(s),root='#percorso '
const project=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('incastro.progetto.v1')))
const kitchen=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('incastro.cucina.v1')))
const load=async(data,name='prova.incastro.json')=>{
  if(await $('#chooseMobile').isVisible())await $('#chooseMobile [data-start=exit]').first().click()
  await $('input[type=file]').first().setInputFiles({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
  await page.waitForFunction(n=>document.querySelector('#projectName')?.textContent===n,data.name)
  await $('#percorso').waitFor()
}
const phase=id=>$(root+'[data-phase='+id+']').click()
const current=()=>$(root+'[aria-current=step]').getAttribute('data-phase')
const section=async(p,s)=>{
  if(await current()!==p)await phase(p)
  const b=$(root+'[data-fold="'+s+'"]')
  if(await b.getAttribute('aria-expanded')==='false')await b.click()
}
const passed=[],failed=[]
const test=async(name,run)=>{try{await run();passed.push(name)}catch(e){failed.push(name+'\n   '+e.message.split('\n').slice(0,7).join('\n   '))}}
const frames=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
// Punti del modello in cui risponde il secchiello: il cursore è il suo e la faccia ha il contorno.
const points=(view,max=1,dir=1)=>page.evaluate(async([view,max,dir])=>{
  const host=document.querySelector(view),canvas=host.querySelector('canvas'),b=canvas.getBoundingClientRect(),list=[]
  const wait=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
  scan:for(let dx=-200;dx<=200;dx+=10)for(const dy of [0,-26,26,-52,52,-78,78]){
    const x=Math.round(b.left+b.width/2+dir*dx),y=Math.round(b.top+b.height/2+dy)
    if(document.elementFromPoint(x,y)!==canvas)continue
    canvas.dispatchEvent(new PointerEvent('pointermove',{clientX:x,clientY:y,bubbles:true,pointerType:'mouse',pointerId:1,isPrimary:true}))
    await wait()
    if(canvas.style.cursor.startsWith('url(')&&host.querySelector('.dq-prepaint'))list.push([x,y])
    if(list.length>=max)break scan
  }
  canvas.dispatchEvent(new PointerEvent('pointerleave'))
  return list
},[view,max,dir])
const tap=async at=>{await page.mouse.move(...at);await frames();await page.mouse.click(...at);await frames()}
const draft=()=>$(root+'.pcDraft p').innerText(),toast=()=>$('#toast').textContent()
const paint=(key,value)=>$(root+'[data-paint='+key+']'+(value===undefined?'':'[data-value="'+value+'"]')).click()
const rows=via=>$(root+'.pcRows'+(via?'[data-via='+via+']':'')+' li')
const green='#35675f',dark='#363737'

// Mobile singolo: una madia a tre vani, due ante.
const madia={...newProject(1),name:'Madia colore'}
await load(madia)
let face
await test('Scocca › Colore e finitura: le due vie, la tavolozza, lo strumento e l’elenco',async()=>{
  await section('scocca','colore')
  assert.equal(await $(root+'[data-fold=colore] span').textContent(),'Colore e finitura')
  assert.equal(await $(root+'[data-fold=colore] small').textContent(),'Nessun colore')
  assert.deepEqual(await $(root+'.pcWay h3').allInnerTexts(),['Dal foglio già finito','A mano · secchiello'])
  const notes=await $(root+'.pcWay>.decisionNote:not(.pcHow)').allInnerTexts()
  assert.match(notes[0],/il pezzo intero si taglia da quel foglio/);assert.match(notes[1],/si taglia dal foglio grezzo e si dipinge dopo/)
  assert.ok(await $(root+'.pcChip').count()>=12)
  assert.deepEqual(await $(root+'.pcScopes [data-paint=scope]').allInnerTexts(),['Faccia','Pezzo intero','Interno del vano'])
  assert.equal(await $(root+'.pcScopes [data-paint=eraser]').innerText(),'Gomma')
  assert.equal(await draft(),'Nessuna pennellata in bozza.')
  assert.equal(await $(root+'[data-paint=apply]').isDisabled(),true)
  assert.match(await $(root+'.pcList').innerText(),/Nessun colore: ogni pezzo ha la finitura del suo materiale/)
  // La sezione non ripete campi del progetto: ha solo i suoi comandi.
  assert.equal(await $(root+'[data-step-id=colore] [data-decision]').count(),0)
})
await test('pillola: la sezione mette il clic su «Colore», che resta fra le scelte',async()=>{
  assert.equal(await $('#aim .aimText').textContent(),'Clic sul modello: colore')
  assert.equal(await $('#host').getAttribute('data-aim'),'colore')
  assert.deepEqual(await $('#aim select option').allInnerTexts(),['Misure dei pezzi','Vani','Giunti','Colore','Solo vista'])
  assert.match(await $('#hint').innerText(),/^Tocca un pezzo per colorarlo$/)
  // Usando un'altra sezione della Scocca il clic torna alle misure; tornando qui, al colore.
  await section('scocca','material')
  await $(root+'[data-step-id=material] .puFields').click({position:{x:4,y:4}})
  assert.equal(await $('#aim .aimText').textContent(),'Clic sul modello: misure')
  await $(root+'[data-step-id=colore] .puFields').click({position:{x:4,y:4}})
  assert.equal(await $('#aim .aimText').textContent(),'Clic sul modello: colore')
})
await test('clic su una faccia: la dipinge in bozza, senza aprire la quota e senza cronologia',async()=>{
  await paint('colour',green)
  assert.match(await $(root+'.pcChosen').innerText(),/Verde bosco/)
  ;[face]=await points('#host',1,-1)
  assert.ok(face,'nessuna faccia risponde al secchiello')
  const before=await project(),undoable=await $('#undo').isEnabled()
  await tap(face)
  assert.equal(await $('#host .dq-card').isVisible(),false)
  assert.equal(await $('#selected').innerText(),'')
  assert.match(await draft(),/^Bozza · 1 faccia su 1 pezzo, non ancora nel progetto\.\s*Ultima: \S+ · .+ · Verde bosco\.$/)
  assert.match(await toast(),/ · Verde bosco · in bozza$/)
  assert.deepEqual(await project(),before);assert.equal(await $('#undo').isEnabled(),undoable)
  assert.equal(await $(root+'[data-fold=colore] small').textContent(),'Nessun colore · bozza da applicare')
  // La stessa faccia con lo stesso colore non aggiunge nulla.
  await tap(face)
  assert.match(await draft(),/^Bozza · 1 faccia su 1 pezzo/);assert.match(await toast(),/è già Verde bosco$/)
})
await test('«Annulla bozza» scarta le pennellate: il progetto non cambia',async()=>{
  const before=await project()
  await paint('cancel')
  assert.equal(await draft(),'Nessuna pennellata in bozza.')
  assert.deepEqual(await project(),before)
  assert.equal(await $(root+'[data-fold=colore] small').textContent(),'Nessun colore')
})
await test('«Applica colore»: più pennellate, un solo passaggio e un solo Annulla',async()=>{
  const before=await project(),three=await points('#host',40,-1)
  assert.ok(three.length>6,'pochi punti: '+three.length)
  await tap(three[0])
  await paint('scope','piece')
  await tap(three.at(-1))
  await paint('scope','face')
  await tap(three[Math.floor(three.length/2)])
  assert.deepEqual(await project(),before)
  await paint('apply')
  const after=await project()
  assert.ok(Object.keys(after.paint).length>=1,JSON.stringify(after.paint))
  assert.deepEqual({...after,paint:undefined},{...before,paint:undefined})
  assert.match(await toast(),/^Colore applicato · \d+ facc\w+ su \d+ pezz\w+\. Annulla lo toglie in un passaggio\.$/)
  assert.equal(await draft(),'Nessuna pennellata in bozza.')
  assert.equal(await rows('hand').count(),Object.keys(after.paint).length)
  await $('#undo').click()
  assert.deepEqual(await project(),before,'più passaggi in cronologia')
  await $('#redo').click()
  assert.deepEqual(await project(),after)
})
await test('distinta: il pezzo dipinto porta la nota «Da dipingere», il materiale resta quello grezzo',async()=>{
  const q=await project(),id=Object.keys(q.paint)[0]
  await $('nav [data-tab=parts]').click()
  try{
    const row=$('.partsTable tr:has(.pcNote)').first()
    assert.match(await row.locator('.pcNote').innerText(),/^Da dipingere · .+ · Verde bosco/)
    assert.equal(await $('.partsTable .pcNote').count(),Object.keys(q.paint).length)
    assert.match(await $('.partsTable tr:has(.sh-finish[data-id="'+id+'"]) .sh-finish').innerText(),/^Multistrato di betulla$/)
  }finally{
    await $('nav [data-tab=model]').click()
    await $('#percorso').waitFor()
  }
})
await test('gomma: toglie il colore a mano dal pezzo toccato, in un passaggio',async()=>{
  await section('scocca','colore')
  const before=await project()
  await paint('scope','piece')
  await paint('eraser')
  assert.equal(await $(root+'[data-paint=eraser]').getAttribute('aria-pressed'),'true')
  assert.match(await $(root+'.pcHow').innerText(),/^Gomma: /)
  for(const at of await points('#host',40,-1))await tap(at)
  await paint('apply')
  const after=await project()
  assert.ok(!after.paint,'resta colore: '+JSON.stringify(after.paint))
  await $('#undo').click()
  assert.deepEqual(await project(),before)
  await $('#undo').click()
  await paint('eraser');await paint('scope','face')
})
await test('«Interno del vano»: frontali nascosti, tutte le facce che guardano dentro, un passaggio',async()=>{
  const before=await project()
  assert.equal(before.paint,undefined)
  const doors=()=>$('#options [data-act=openDoors]').getAttribute('aria-pressed')
  assert.notEqual(await doors(),'true')
  await paint('scope','vano')
  assert.equal(await doors(),'true')
  const inside=await points('#host',60)
  assert.ok(inside.length>10,'pochi punti interni: '+inside.length)
  await tap(inside[Math.floor(inside.length/2)])
  assert.match(await toast(),/^Interno del vano \d · 7 facce · Verde bosco · in bozza$/)
  assert.match(await draft(),/^Bozza · 7 facce su 6 pezzi/)
  await paint('apply')
  const after=await project()
  assert.deepEqual(Object.keys(after.paint).filter(id=>/^[BCS]1$/.test(id)).sort(),['B1','C1','S1'])
  assert.deepEqual(after.paint.S1,{hi:green});assert.deepEqual(after.paint.B1,{hi:green});assert.deepEqual(after.paint.C1,{lo:green})
  assert.equal(Object.values(after.paint).reduce((n,a)=>n+Object.keys(a).length,0),7)
  assert.equal(await $(root+'[data-fold=colore] small').textContent(),'A mano: 6 pezzi')
  await $('#undo').click()
  assert.deepEqual(await project(),before,'più passaggi in cronologia')
  await $('#redo').click()
  // Lasciando il colore i frontali tornano com'erano.
  await paint('scope','face')
  assert.notEqual(await doors(),'true')
  await paint('scope','vano')
  await phase('ingombro')
  assert.notEqual(await doors(),'true')
  assert.equal(await $('#aim .aimText').textContent(),'Clic sul modello: misure')
})
await test('elenco: «Togli» per voce e «Togli tutti i colori», un passaggio ciascuno',async()=>{
  await section('scocca','colore')
  await paint('scope','face')
  const before=await project(),n=Object.keys(before.paint).length
  assert.equal(await rows('hand').count(),n)
  await rows('hand').first().locator('[data-paint=drop]').click()
  const less=await project()
  assert.equal(Object.keys(less.paint).length,n-1)
  await $('#undo').click()
  assert.deepEqual(await project(),before)
  await paint('clear')
  assert.equal((await project()).paint,undefined)
  assert.equal(await rows().count(),0)
  await $('#undo').click()
  assert.deepEqual(await project(),before)
  await paint('clear')
})
await test('dal foglio: il colore del mobile in un passaggio, «Nessun colore» lo toglie',async()=>{
  const before=await project()
  await paint('colour',dark)
  await paint('sheet',dark)
  const after=await project()
  assert.equal(after.sheetTint,dark)
  assert.equal(await $(root+'[data-paint=sheet][data-value="'+dark+'"]').getAttribute('aria-pressed'),'true')
  assert.match(await rows('sheet').first().innerText(),/Foglio del mobile\s+Multistrato di betulla · \d+ pezzi · Antracite/)
  assert.match(await $(root+'[data-fold=colore] small').textContent(),/^Dal foglio: 1 voce$/)
  await $('#undo').click()
  assert.deepEqual(await project(),before)
  await $('#redo').click()
  await paint('sheet','')
  assert.equal((await project()).sheetTint,undefined)
  assert.equal(await $(root+'[data-paint=sheet][data-value=""]').getAttribute('aria-pressed'),'true')
})
await test('pillola forzata su «Colore» da un’altra fase: la pennellata apre la sezione dello strumento',async()=>{
  await load({...madia,name:'Madia forzata'})
  await phase('ingombro')
  await $('#aim select').selectOption('colore')
  assert.equal(await $('#aim .aimText').textContent(),'Clic sul modello: colore')
  const [at]=await points('#host',1,-1)
  assert.ok(at,'nessuna faccia risponde')
  await tap(at)
  assert.equal(await current(),'scocca')
  assert.equal(await $(root+'[data-fold=colore]').getAttribute('aria-expanded'),'true')
  assert.match(await draft(),/^Bozza · 1 faccia su 1 pezzo/)
  // Annulla dalla barra prevale sulla bozza: resta il progetto, la bozza sparisce.
  await paint('cancel')
})
await test('materiale del pannello: aprire e confermare non cancella la tinta; «Nessun colore» la toglie',async()=>{
  const tinted={...setFinish(madia,['A1.1'],{mat:'betulla',grain:true,tint:green}),name:'Madia tinta'}
  await load(tinted)
  await section('scocca','colore')
  assert.match(await rows('sheet').first().innerText(),/A1\.1 · Anta 1\.1\s+Multistrato di betulla · Verde bosco/)
  await $(root+'[data-act=finish]').click()
  await $('#shMaterial').waitFor()
  await $('#shMaterial [name=target]').selectOption('A1.1')
  assert.match(await $('#shMaterial .sh-tones legend').innerText(),/^Colore del foglio\s+Verde bosco$/)
  await $('#shMaterial [data-apply]').click()
  assert.deepEqual((await project()).finishes['A1.1'],{mat:'betulla',grain:true,tint:green})
  await $(root+'[data-act=finish]').click()
  await $('#shMaterial [name=target]').selectOption('A1.1')
  assert.equal(await $('#shMaterial [data-tint=""]').innerText(),'Nessun colore')
  await $('#shMaterial [data-tint=""]').click()
  await $('#shMaterial [data-apply]').click()
  assert.deepEqual((await project()).finishes['A1.1'],{mat:'betulla',grain:true})
  await $('#undo').click()
  assert.equal((await project()).finishes['A1.1'].tint,green)
})
await test('telefono: la sezione sta nel pannello, senza elementi che sporgono',async()=>{
  await page.setViewportSize({width:390,height:844})
  await section('scocca','colore');await frames()
  const wide=await page.evaluate(()=>{
    const panel=document.querySelector('#percorso .puPanel'),edge=panel.getBoundingClientRect()
    return [...panel.querySelectorAll('.pcColour *')].filter(e=>{const b=e.getBoundingClientRect();return b.width&&(b.right>edge.right+1||b.left<edge.left-1)}).map(e=>e.className||e.tagName)
  })
  await page.setViewportSize({width:1440,height:900})
  assert.deepEqual(wide,[])
})

// Composizione: un modello dei «Design modulari» che nasce con frontali tinti e fascia antracite.
const bar=makePattern('bar')
await load(bar,'prova.cucina.incastro.json')
const tints=f=>f.modules.reduce((n,a)=>n+Object.values(a.q.finishes||{}).filter(v=>v.tint).length,0)
await test('design modulari: il modello dichiara i suoi colori, pezzo per pezzo e per via',async()=>{
  await section('scocca','colori')
  assert.equal(await $(root+'[data-fold=colori] small').textContent(),'Dal foglio: 6 voci')
  assert.equal(await $('.km-tools .aimPill .aimText').textContent(),'Clic sul modello: colore')
  assert.equal(await $(root+'.pcList h3').innerText(),'Colorato in questa composizione')
  assert.equal(await $(root+'.pcList h4').innerText(),'Dal foglio · 6')
  const list=await rows('sheet').allInnerTexts()
  assert.equal(list.length,6)
  assert.equal(list.filter(t=>/^M0\d · (A|CF)\d\.\d · .+\s+Multistrato di betulla · Verde bosco/.test(t)).length,5,list.join(' | '))
  assert.match(list.at(-1),/^Coprizoccolo\s+MDF grezzo · fascia delle basi · Antracite/)
  assert.match(await $(root+'.pcList').innerText(),/Sono fogli già finiti: nel piano di taglio questi pezzi stanno su un foglio a parte/)
  assert.equal(await rows('hand').count(),0)
})
await test('design modulari: «Togli» sulla voce di un frontale, un passaggio',async()=>{
  const before=await kitchen()
  await rows('sheet').first().locator('[data-paint=drop]').click()
  const after=await kitchen()
  assert.equal(tints(after),tints(before)-1)
  assert.equal(await rows('sheet').count(),5)
  await $('#undo').click()
  assert.deepEqual(await kitchen(),before)
})
await test('composizione: il secchiello dipinge il pezzo del suo modulo; «Applica colore» è un passaggio',async()=>{
  const before=await kitchen()
  await paint('colour',dark)
  const spots=await points('.k-view',60)
  assert.ok(spots.length>5,'pochi punti: '+spots.length)
  let done=0
  for(const at of spots){
    await tap(at)
    if(/^Bozza · /.test(await draft())&&++done>1)break
  }
  assert.match(await draft(),/^Bozza · \d+ facc\w+ su \d+ pezz\w+, non ancora nel progetto\.\s*Ultima: M0\d-\S+ · /)
  assert.deepEqual(await kitchen(),before)
  // Con la bozza aperta l'elenco aspetta: prima si applica o si annulla.
  assert.equal(await $(root+'[data-paint=clear]').isDisabled(),true)
  await paint('apply')
  const after=await kitchen()
  const painted=after.modules.flatMap((a,i)=>Object.keys(a.q.paint||{}).map(id=>i+':'+id))
  assert.ok(painted.length>=1,'nessun pezzo dipinto')
  assert.equal(tints(after),tints(before));assert.equal(after.cover.tint,before.cover.tint)
  assert.equal(await rows('hand').count(),painted.length)
  assert.match(await $(root+'[data-fold=colori] small').textContent(),/^Dal foglio: 6 voci · A mano: \d+ pezz\w+$/)
  await $('#undo').click()
  assert.deepEqual(await kitchen(),before,'più passaggi in cronologia')
  await $('#redo').click()
  assert.deepEqual(await kitchen(),after)
})
await test('design modulari: «Togli tutti i colori» li toglie in un passaggio, Annulla li rimette',async()=>{
  const before=await kitchen()
  assert.ok(tints(before)===5&&before.cover.tint===dark)
  await paint('clear')
  const after=await kitchen()
  assert.equal(tints(after),0);assert.equal(after.cover.tint,'')
  assert.ok(after.modules.every(a=>!a.q.paint&&!a.q.sheetTint&&!a.q.mdfTint))
  assert.equal(await rows().count(),0)
  assert.equal(await $(root+'[data-fold=colori] small').textContent(),'Nessun colore')
  assert.match(await toast(),/^Tolti tutti i colori\. Annulla li rimette in un passaggio\.$/)
  await $('#undo').click()
  assert.deepEqual(await kitchen(),before,'più passaggi in cronologia')
  assert.equal(await rows('sheet').count(),6)
})
await test('composizione: «Interno del vano» vale per il modulo toccato, a frontali nascosti',async()=>{
  const before=await kitchen()
  await paint('scope','vano')
  await page.locator('[data-act=kOpen]').first().waitFor()
  assert.match(await page.locator('[data-act=kOpen]').first().innerText(),/Mostra frontali/)
  let said=''
  for(const at of await points('.k-view',80)){
    await tap(at);said=await toast()
    if(/Interno del vano/.test(said))break
  }
  assert.match(said,/^M0\d · Interno del vano \d · \d+ facce · Antracite · in bozza$/)
  await paint('apply')
  const after=await kitchen(),touched=after.modules.filter(a=>a.q.paint)
  assert.equal(touched.length,1)
  assert.ok(Object.keys(touched[0].q.paint).includes('S1'))
  await $('#undo').click()
  assert.deepEqual(await kitchen(),before)
  await paint('scope','face')
  assert.match(await page.locator('[data-act=kOpen]').first().innerText(),/Nascondi frontali/)
})

console.log(passed.length+' riuscite');if(failed.length)console.log(failed.length+' fallite\n- '+failed.join('\n- '))
console.log('errori di pagina',errors.length,[...new Set(errors)].slice(0,4).join('\n'))
await browser.close()
process.exitCode=failed.length||errors.length?1:0
