// Collaudo nel browser della selezione nel 3D per fase, dopo la revisione:
// il modo di puntamento segue la fase mostrata, il pezzo scelto sotto
// trasparenza o sezione si lascia, la quota in prova resta fra le fasi, le
// ante scorrevoli, la riga di aiuto, gli spessori di listino.
// Uso: node test/demo-selezione.mjs <html>
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {newProject,tableProject} from '../src/mobile.js'
import {kitchenExample,equippedKitchen,readKitchen} from '../src/cucina.js'
import {useSliding} from '../src/decisioni.js'
const browser=await chromium.launch({channel:'chrome',headless:true})
const context=await browser.newContext({viewport:{width:1440,height:900},offline:true,locale:'it-IT'})
const page=await context.newPage()
page.setDefaultTimeout(8000)
const errors=[]
page.on('pageerror',e=>errors.push(e.stack))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
await page.addInitScript(v=>{if(!sessionStorage.seeded){localStorage['incastro.progetto.v1']=v;sessionStorage.seeded='1'}},JSON.stringify({...newProject(),name:'Sintetico'}))
await page.goto(pathToFileURL(resolve(process.argv[2]||'Demo - Percorso unico.html')).href)
await page.waitForSelector('html[data-ready=true]',{state:'attached'})
const $=s=>page.locator(s),root='#percorso '
const project=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('incastro.progetto.v1')))
const kitchen=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('incastro.cucina.v1')))
const passed=[],failed=[]
const test=async(name,run)=>{try{await run();passed.push(name)}catch(e){failed.push(name+'\n   '+e.message.split('\n').slice(0,8).join('\n   '))}}
const frames=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
const load=async(q,kind='')=>{
  if(await $('#dialog[open]').count())await page.keyboard.press('Escape')
  if(await $('#chooseMobile').isVisible())await $('#chooseMobile [data-start=exit]').first().click()
  await $('input[type=file]').first().setInputFiles({name:'prova'+kind+'.incastro.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(q))})
  await page.waitForFunction(n=>document.querySelector('#projectName')?.textContent===n,q.name)
  await $('#percorso').waitFor()
  await frames()
}
// Un modello del catalogo: entra in cronologia, così Annulla riporta il mobile di prima.
const fromCatalogue=async(family,item)=>{
  await $('#file').click()
  await $('#chooseMobile[open]').waitFor()
  await $('#chooseMobile [data-family='+family+']').click()
  await $('#chooseMobile [data-item='+item+']').click()
  await $('#chooseMobile [data-start=design]').click()
  await $('#percorso').waitFor()
  await frames()
}
const name=()=>$('#projectName').textContent()
const phase=async id=>{await $(root+'[data-phase='+id+']').click();await frames()}
const current=()=>$(root+'[aria-current=step]').getAttribute('data-phase')
const section=async(p,s)=>{
  if(await current()!==p)await phase(p)
  const b=$(root+'[data-fold="'+s+'"]')
  if(await b.getAttribute('aria-expanded')==='false')await b.click()
  await frames()
}
const field=k=>$(root+'[data-decision="'+k+'"]')
const undo=async()=>{await $('#undo').click();await frames()},redo=async()=>{await $('#redo').click();await frames()}
// I punti si cercano con il puntatore su una griglia intorno al centro della vista, come farebbe chi usa il programma.
const points=(kind,dir=1,max=1,view='#host',step=10)=>page.evaluate(async([kind,dir,max,view,step])=>{
  const host=document.querySelector(view),canvas=host.querySelector('canvas'),b=canvas.getBoundingClientRect(),list=[]
  const wait=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
  scan:for(let dx=-300;dx<=300;dx+=step)for(const dy of [0,-26,26,-52,52,-78,78,-104,104,-150,150]){
    const x=Math.round(b.left+b.width/2+dir*dx),y=Math.round(b.top+b.height/2+dy)
    if(document.elementFromPoint(x,y)!==canvas)continue
    canvas.dispatchEvent(new PointerEvent('pointermove',{clientX:x,clientY:y,bubbles:true,pointerType:'mouse',pointerId:1,isPrimary:true}))
    await wait()
    const face=host.querySelectorAll('.dq-preselect polygon:not(.dq-prevano)').length,vano=host.querySelectorAll('.dq-prevano').length
    if(kind==='face'?face&&canvas.style.cursor==='pointer':vano&&canvas.style.cursor==='cell')list.push([x,y])
    if(list.length>=max)break scan
  }
  canvas.dispatchEvent(new PointerEvent('pointerleave'))
  return list
},[kind,dir,max,view,step])
const over=async(at,view='#host')=>{
  await page.mouse.move(...at);await frames()
  return page.evaluate(view=>[document.querySelectorAll(view+' .dq-preselect polygon:not(.dq-prevano)').length,document.querySelectorAll(view+' .dq-prevano').length,document.querySelector(view+' canvas').style.cursor],view)
}
const tap=async at=>{await page.mouse.move(...at);await frames();await page.mouse.click(...at);await frames()}
const close=async()=>{await page.keyboard.press('Escape');await frames()}
const card=()=>$('#host .dq-card').isVisible(),chosen=()=>$('#selected').innerText()
const pill=()=>$('#aim .aimText').textContent(),hint=()=>$('#hint').innerText()
const quote=$('#host [data-direct-value]')
const kCard=()=>$('.k-view .dq-card').isVisible(),kPill=()=>$('.km-tools .aimPill .aimText').textContent()
const kPiece=async()=>await $('.km-selected').count()?$('.km-selected').innerText():''
const kQuote=$('.k-view [data-direct-value]'),unit=()=>field('pickModule').inputValue()
const toggle=async act=>{await $('#options [data-act='+act+']').click();await frames()}
const plus=async(input,n=10)=>String(Number((await input.inputValue()).replace(',','.'))+n)
// Il primo punto della vista in cui il clic sceglie un pezzo con quel nome.
const pieceAt=async(match,read,view='#host')=>{
  for(const at of await points('face',1,60,view)){
    await tap(at)
    const hit=match.test(await read())
    await close()
    if(hit)return at
  }
}

await $('#chooseMobile[open]').waitFor()
await $('#chooseMobile [data-start=design]').click()
await $('#percorso').waitFor()

await test('1 · Annulla riporta un mobile senza la fase aperta: il modo segue la fase mostrata, la scelta a mano decade',async()=>{
  await load({...tableProject(newProject()),name:'Tavolo sintetico'})
  await fromCatalogue('cabinet','case-1')
  await phase('interni')
  assert.equal(await pill(),'Clic sul modello: vani')
  await $('#aim select').selectOption('giunti');await frames()
  assert.equal(await pill(),'Clic sul modello: giunti');assert.equal(await $('#aim .aimAuto').isVisible(),true)
  await undo()
  // Il tavolo non ha gli Interni: il percorso torna alla Tipologia, e con lui il modo.
  assert.equal(await name(),'Tavolo sintetico');assert.equal(await current(),'tipo')
  assert.equal(await pill(),'Clic sul modello: misure');assert.equal(await $('#aim .aimAuto').isVisible(),false)
  assert.match(await hint(),/^Tocca una superficie per modificarne la misura/)
  assert.deepEqual(await $('#aim select option').allInnerTexts(),['Misure dei pezzi','Giunti','Colore','Solo vista'])
  const [face]=await points('face',1)
  assert.ok(face,'nessuna superficie del tavolo risponde')
})
await test('1 · composizione: un altro file e un modulo senza la fase portano il modo della Tipologia',async()=>{
  await load({...kitchenExample(),name:'Cucina A'},'.cucina')
  await phase('frontali')
  assert.equal(await kPill(),'Clic sul modello: vani')
  await load({...equippedKitchen(),name:'Cucina B'},'.cucina')
  assert.equal(await current(),'tipo');assert.equal(await kPill(),'Clic sul modello: solo vista')
  assert.equal(await hint(),'Tocca un modulo per sceglierlo · Trascina per ruotare')
  // Dai Frontali si sceglie dal menu un modulo che i Frontali non li ha.
  await phase('frontali')
  const n=await field('pickModule').locator('option').count()
  let moved=false
  for(let i=0;i<n&&!moved;i++){await field('pickModule').selectOption(String(i));await frames();moved=await current()!=='frontali'}
  assert.ok(moved,'nessun modulo senza Frontali')
  assert.equal(await current(),'tipo');assert.equal(await kPill(),'Clic sul modello: solo vista')
})
let fianco
await test('2 · tolta la trasparenza il pezzo scelto nel frattempo si lascia, se il modo della fase non lo ammette',async()=>{
  await load({...newProject(),name:'Libreria sintetica',fastening:'domino'})
  await phase('scocca')
  ;[fianco]=await points('face',-1)
  assert.ok(fianco,'nessuna superficie risponde')
  for(const [from,to,mode] of [['frontali','frontali','vani'],['scocca','verifica','solo vista'],['scocca','giunti','giunti']]){
    await phase(from)
    await toggle('xray');await tap(fianco)
    assert.match(await chosen(),/^F2 · Fianco destro/,from)
    await phase(to)
    await toggle('xray')
    assert.equal(await pill(),'Clic sul modello: '+mode)
    assert.equal(await chosen(),'',to);assert.equal(await card(),false,to)
  }
  // Nelle misure il pezzo resta, con la sua quota.
  await phase('scocca')
  await toggle('xray');await tap(fianco);await toggle('xray')
  assert.match(await chosen(),/^F2 · Fianco destro/);assert.equal(await card(),true)
  await close()
})
await test('2 · lo stesso uscendo dalla sezione',async()=>{
  await phase('scocca');await tap(fianco)
  assert.match(await chosen(),/^F2 · Fianco destro/)
  await toggle('section')
  await phase('verifica')
  await close()
  assert.equal(await pill(),'Clic sul modello: solo vista')
  assert.equal(await chosen(),'');assert.equal(await card(),false)
})
await test('3 · la quota scritta e non confermata resta, con il suo valore, attraverso più cambi di fase',async()=>{
  await section('interni','shelves')
  const [ripiano]=await points('face',1)
  assert.ok(ripiano,'nessun ripiano risponde')
  await tap(ripiano)
  assert.match(await chosen(),/Ripiano|Divisorio/)
  const before=await project(),value=await plus(quote)
  await quote.fill(value);await frames()
  for(const p of ['frontali','giunti','verifica','scocca','interni','giunti']){
    await phase(p)
    assert.equal(await card(),true,p);assert.equal(await quote.inputValue(),value,p)
    assert.deepEqual(await project(),before,p)
  }
  // Confermata, vale un solo passaggio; nei Giunti il pezzo poi si lascia.
  await quote.press('Enter');await frames()
  const after=await project()
  assert.notDeepEqual(after,before)
  assert.equal(await card(),false);assert.equal(await chosen(),'')
  await undo()
  assert.deepEqual(await project(),before)
  await redo()
  assert.deepEqual(await project(),after)
  await undo()
})
await test('3 · composizione: la quota in prova resta anche entrando negli Interni, ed Esc la annulla',async()=>{
  await load({...kitchenExample(),name:'Cucina sintetica'},'.cucina')
  await phase('ingombro')
  const anta=await pieceAt(/Anta/,kPiece,'.k-view')
  assert.ok(anta,'nessuna anta risponde')
  for(const path of [['frontali','interni'],['scocca','interni'],['giunti','verifica','interni']]){
    await phase('ingombro');await tap(anta)
    assert.equal(await kCard(),true,'scheda dell’anta')
    const before=await kitchen(),value=await plus(kQuote)
    await kQuote.fill(value);await frames()
    for(const p of path){
      await phase(p)
      assert.equal(await kCard(),true,path+' · '+p);assert.equal(await kQuote.inputValue(),value,path+' · '+p)
      assert.deepEqual(await kitchen(),before,path+' · '+p)
    }
    await kQuote.press('Escape');await frames()
    assert.equal(await kCard(),false,path+' · Esc');assert.equal(await kPiece(),'',path+' · Esc')
    assert.deepEqual(await kitchen(),before)
  }
})
await test('4 · «Misure dei pezzi» scelto a mano nei Frontali: l’anta risponde come in Scocca',async()=>{
  await load({...newProject(1),name:'Madia sintetica',fastening:'domino'})
  await phase('scocca')
  const anta=await pieceAt(/^A\d/,chosen)
  assert.ok(anta,'nessuna anta risponde')
  await phase('frontali')
  assert.equal((await over(anta))[0],0)
  await $('#aim select').selectOption('misure');await frames()
  assert.deepEqual(await over(anta),[1,0,'pointer'])
  await tap(anta)
  assert.match(await chosen(),/^A\d\.\d · Anta/);assert.equal(await card(),true)
  await close()
})
await test('5 · una sezione in uso che sparisce con Annulla non decide più il modo né la riga di aiuto',async()=>{
  await load({...newProject(4),name:'Scaffale sintetico'})
  await fromCatalogue('cabinet','case-1')
  await section('frontali','handles')
  assert.equal(await hint(),'Tocca un vano per sceglierlo nel pannello · Trascina una maniglia per spostarla')
  await undo()
  assert.equal(await name(),'Scaffale sintetico');assert.equal(await current(),'frontali')
  assert.equal(await $(root+'[data-fold=handles]').count(),0)
  assert.equal(await hint(),'Tocca un vano per sceglierlo nel pannello')
  // Senza la sezione delle maniglie il clic su un vano apre di nuovo «Frontale per spazio».
  const [vano]=await points('vano',1)
  assert.ok(vano,'nessun vano risponde')
  await tap(vano)
  assert.equal(await $(root+'[data-fold=hardware]').getAttribute('aria-expanded'),'true')
})
await test('6 · ante scorrevoli: misure nei Frontali e vani negli Interni, per il mobile singolo e per la composizione',async()=>{
  const q={...newProject(1),name:'Madia scorrevole'}
  useSliding(q,true,{})
  await load(q)
  await phase('frontali')
  assert.equal(await pill(),'Clic sul modello: misure')
  const [face]=await points('face',1)
  assert.ok(face,'con le scorrevoli nessuna superficie risponde nei Frontali')
  await phase('interni')
  assert.equal(await pill(),'Clic sul modello: vani')
  const file=kitchenExample()
  for(const a of file.modules)useSliding(a.q,true,{})
  await load({...readKitchen(file),name:'Cucina scorrevole'},'.cucina')
  await phase('frontali')
  assert.equal(await kPill(),'Clic sul modello: misure')
  await phase('interni')
  assert.equal(await kPill(),'Clic sul modello: vani')
  // Il vano si sceglie anche qui: modulo e vano nel pannello, nessuna scheda, nessun passaggio.
  const before=await kitchen(),all=await points('vano',1,12,'.k-view',50),seen=new Set()
  assert.ok(all.length>2,'pochi vani rispondono: '+all.length)
  for(const at of all){await tap(at);seen.add(await unit());assert.equal(await kCard(),false)}
  assert.ok(seen.size>1,'moduli scelti dal modello: '+[...seen])
  assert.deepEqual(await kitchen(),before)
})
await test('7 · la riga di aiuto parla di bollini solo se sono a schermo',async()=>{
  const pins=()=>$('#host .joint-alerts button[data-joint]').count()
  await load({...tableProject(newProject()),name:'Tavolo senza bollini'})
  await phase('giunti')
  assert.equal(await pill(),'Clic sul modello: giunti')
  assert.equal(await pins(),0);assert.doesNotMatch(await hint(),/bollin/)
  await load({...newProject(1),name:'Madia con bollini',fastening:'domino'})
  await section('giunti','joints')
  assert.ok(await pins()>0,'nessun bollino con il passo aperto')
  assert.equal(await hint(),'Tocca un bollino per aprire il giunto')
  // Passo ripiegato: i bollini se ne vanno, e la riga non li nomina più.
  await $(root+'[data-fold=joints]').click();await frames()
  assert.equal(await pins(),0);assert.doesNotMatch(await hint(),/bollin/)
})
await test('9 · «Altro spessore» scritto e non confermato, poi uno spessore di listino: un solo passaggio',async()=>{
  await section('scocca','material')
  const before=await project()
  assert.equal(before.t,18)
  await field('t').fill('19')
  await $(root+'[data-do=sheet][data-value="t:21"]').click();await frames()
  const after=await project()
  assert.equal(after.t,21);assert.equal(await field('t').inputValue(),'21')
  await undo()
  assert.deepEqual(await project(),before)
  await redo()
  assert.deepEqual(await project(),after)
  await undo()
  // Lo stesso per la schiena.
  await section('scocca','smart')
  await field('back').fill('7')
  await $(root+'[data-do=sheet][data-value="back:9"]').click();await frames()
  assert.equal((await project()).back,9)
  await undo()
  assert.deepEqual(await project(),before)
  // Il campo libero confermato con Invio resta una conferma a sé, anche subito dopo un clic sul listino.
  await section('scocca','material')
  await $(root+'[data-do=sheet][data-value="t:24"]').click();await frames()
  assert.equal((await project()).t,24)
  await field('t').fill('19');await field('t').press('Enter');await frames()
  assert.equal((await project()).t,19)
  await undo()
  assert.equal((await project()).t,24)
  await undo()
  assert.deepEqual(await project(),before)
})
await test('10 · il modo si annuncia per intero ai lettori di schermo',async()=>{
  assert.equal(await $('#aim .aimText').getAttribute('aria-atomic'),'true')
  assert.equal(await $('#aim .aimText').getAttribute('aria-live'),'polite')
  assert.match(await pill(),/^Clic sul modello: /)
})
console.log(passed.length+' riuscite');if(failed.length)console.log(failed.length+' fallite\n- '+failed.join('\n- '))
console.log('errori di pagina',errors.length,[...new Set(errors)].slice(0,4).join('\n'))
await browser.close()
process.exitCode=failed.length||errors.length?1:0
