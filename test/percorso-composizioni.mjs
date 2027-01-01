// Collaudo del percorso sulle composizioni. Uso: node test/percorso-composizioni.mjs <html> [--modelli --parte=1/2]
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {kitchenExample,generateModule} from '../src/cucina.js'
import {setHanging} from '../src/sospensioni.js'
import {patterns,makePattern} from '../src/modelli-modulari.js'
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
const file=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('incastro.cucina.v1')))
const load=async k=>{
  if(await $('#chooseMobile').isVisible())await $('#chooseMobile [data-start=exit]').first().click()
  await $('input[type=file]').first().setInputFiles({name:'prova.cucina.incastro.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(k))})
  await page.waitForFunction(n=>document.querySelector('#projectName').textContent===n,k.name)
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
const set=async(k,v)=>{const f=field(k);if(await f.evaluate(e=>e.tagName)==='SELECT')await f.selectOption(String(v));else if(await f.getAttribute('type')==='checkbox')await f.setChecked(v);else{await f.fill(String(v));await f.press('Enter')}}
const cmd=(k,v)=>$(root+'[data-do="'+k+'"]'+(v===undefined?'':'[data-value="'+v+'"]')).first().click()
const pick=i=>field('pickModule').selectOption(String(i))
const passed=[],failed=[]
const test=async(name,run)=>{try{await run();passed.push(name)}catch(e){failed.push(name+'\n   '+e.message.split('\n').slice(0,7).join('\n   '))}}
// Ogni conferma vale un passaggio: Annulla torna al file di prima.
const once=(name,run,check)=>test(name,async()=>{
  const before=await file()
  await run()
  const after=await file()
  const alert=await $(root+'header p').textContent()
  assert.notDeepEqual(after,before,'nessun effetto. '+alert)
  await check?.(after,before)
  await $('#undo').click()
  assert.deepEqual(await file(),before,'più passaggi in cronologia')
  await $('#redo').click()
  assert.deepEqual(await file(),after,'ripeti')
  await $('#undo').click()
})
const walk=async()=>{
  const seen={},pages=[]
  for(const p of await $(root+'li:not([hidden]) [data-phase]').evaluateAll(l=>l.map(b=>b.dataset.phase))){
    await phase(p)
    for(const s of await $(root+'[data-fold]').evaluateAll(l=>l.map(b=>b.dataset.fold))){
      await section(p,s);pages.push(s)
      for(const k of await $(root+'[data-step-id="'+s+'"] [data-decision]').evaluateAll(l=>l.map(e=>e.dataset.decision)))
        if(!['pickBay','pickSpace'].includes(k))(seen[k]??=new Set()).add(p+'/'+s)
    }
  }
  return {pages,twice:Object.entries(seen).filter(([,v])=>v.size>1).map(([k,v])=>k+' '+[...v])}
}
const all=process.argv.includes('--modelli')
const [part,parts]=(process.argv.find(a=>a.startsWith('--parte='))?.slice(8)||'1/1').split('/').map(Number)
let walked=0
if(all)for(const [i,o] of [...patterns,{id:'cucina'}].entries()){
  if(i%parts!==part-1)continue
  await test('modello '+o.id,async()=>{
    const k=o.id==='cucina'?kitchenExample():makePattern(o.id)
    await load(k)
    const start=await file()
    for(let m=0;m<k.modules.length;m++){
      if(k.modules.slice(0,m).some(a=>a.type===k.modules[m].type&&a.q.family===k.modules[m].q.family))continue
      await pick(m)
      assert.deepEqual((await walk()).twice,[],'campi doppi in M'+(m+1))
      walked++
    }
    assert.deepEqual(await file(),start,'aprire le fasi ha cambiato il progetto')
  })
}else{
await load(kitchenExample())
await test('un solo pannello: niente guida né scheda laterale',async()=>{
  assert.equal(await $('#side').isVisible(),false)
  assert.equal(await $('#projectPath').isVisible(),false)
  assert.equal(await $('#kStage').isVisible(),true)
  assert.equal(await current(),'tipo')
  assert.equal(await field('pickModule').locator('option').count(),5)
})
await test('cambio modulo: nessun passaggio in cronologia',async()=>{
  const enabled=await $('#undo').isEnabled()
  const start=await file()
  await pick(2);assert.match(await $(root+'[aria-pressed=true] b').first().textContent(),/M03/)
  await pick(0);assert.deepEqual(await file(),start)
  assert.equal(await $('#undo').isEnabled(),enabled)
})
await section('tipo','moduli')
await once('duplica modulo',()=>cmd('duplicateModule'),k=>assert.equal(k.modules.length,6))
await once('aggiungi modulo',async()=>{await field('addType').selectOption('drawers');await cmd('addModule')},k=>assert.equal(k.modules.at(-1).type,'drawers'))
await pick(0)
await once('sposta dopo',()=>cmd('moveModule','1'),(k,b)=>assert.equal(k.modules[1].q.w,b.modules[0].q.w))
await pick(0)
await once('rimuovi modulo',()=>cmd('removeModule'),k=>assert.equal(k.modules.length,4))
await pick(0);await section('tipo','tipoModulo')
await once('tipo del modulo',()=>set('module.type','drawers'),k=>assert.equal(k.modules[0].type,'drawers'))
await pick(0);await section('ingombro','sizes')
await once('larghezza della cassa',()=>set('shell.w',700),k=>{assert.equal(k.modules[0].q.w,700);assert.equal(k.modules[1].q.w,800)})
await once('altezza della cassa',()=>set('shell.h',800),k=>assert.equal(k.modules[0].q.h-k.modules[0].q.base,800))
await test('misura non valida: resta nel campo',async()=>{
  const k=await file()
  await set('shell.w','abc');assert.match(await $(root+'header p').textContent(),/numerica/)
  assert.deepEqual(await file(),k);await set('shell.w',600)
  assert.equal(await $(root+'header p').textContent(),'')
})
await section('ingombro','posizione')
await once('spazio a sinistra',()=>set('module.space',50),k=>assert.equal(k.modules[0].space,50))
await pick(3);await section('ingombro','posizione')
await once('quota dei pensili',()=>set('common.level',1500),k=>assert.equal(k.level,1500))
await test('pensile: niente appoggio a terra',async()=>assert.equal(await $(root+'[data-fold=appoggio]').count(),0))
await pick(0);await section('ingombro','appoggio')
await once('zoccolo del solo modulo',()=>set('base',150),k=>{assert.equal(k.modules[0].q.base,150);assert.notEqual(k.modules[1].q.base,150)})
await section('scocca','cover')
await once('coprizoccolo comune',()=>set('cover.mode','front'),k=>assert.equal(k.cover.mode,'front'))
await section('scocca','tops')
await once('piano collegato',()=>set('linkTop',true),k=>assert.equal(k.tops.length,1))
await $('#redo').click()
await section('scocca','cutouts')
await once('foro nel piano',()=>cmd('addCut'),k=>assert.equal(k.tops[0].cuts.length,1))
await section('scocca','unione')
await section('interni','bays')
await test('Interni nasconde i frontali, uscendo tornano',async()=>{
  assert.match(await $('[data-act=kOpen]').textContent(),/Mostra/)
  await phase('frontali');assert.match(await $('[data-act=kOpen]').textContent(),/Nascondi/)
})
await section('interni','bays')
await once('numero di vani',async()=>{const f=$(root+'[data-step-id=bays] [data-decision]').first();await f.selectOption('2')},k=>assert.equal(k.modules[0].q.bays.length,2))
await section('interni','separatori')
await once('separatore sul modulo attivo',()=>$(root+'[data-act=kInsideAdd]').first().click(),k=>assert.equal(k.modules[0].q.bays[0].partitions.length,1))
await section('frontali','hardware')
await once('frontale: cassetti nel modulo attivo',async()=>{
  await $(root+'[data-front=drawers]').click()
  await $(root+'#fittingChoice [type=submit], '+root+'form [type=submit]').first().click()
},k=>assert.ok(k.modules[0].q.bays[0].drawers))
await section('giunti','joints')
await once('serraggio di tutta la composizione',async()=>{
  const now=(await file()).fastening
  const v=await field('common.fastening').locator('option').evaluateAll((l,n)=>l.map(o=>o.value).find(v=>v!==n),now)
  await set('common.fastening',v)
},(k,b)=>assert.notEqual(k.fastening,b.fastening))
await test('serraggio D8 della composizione: livello equilibrato in un passaggio',async()=>{
  if((await file()).fastening==='d8'){await set('common.fastening','domino')}
  const before=await file()
  await set('common.fastening','d8')
  const after=await file()
  assert.equal(after.clamping,'mid')
  assert.equal(after.fastenerOverrides,undefined)
  await $('#undo').click()
  assert.deepEqual(await file(),before)
  await $('#redo').click()
})
await once('livello di serraggio della composizione',()=>$(root+'.puLevel[data-value=min]').click(),k=>assert.equal(k.clamping,'min'))
await test('composizione: anteprima dei tre livelli sull’insieme dei moduli',async()=>{
  await $(root+'.puLevel[data-value=mid][aria-pressed=true]').waitFor()
  const rows=await $(root+'.puLevel small').allInnerTexts()
  assert.equal(rows.length,3)
  for(const t of rows)assert.match(t.replace(/\s/g,' '),/^\d+ KV · \d+ MSV · \d+ tasselli a secco · /)
  assert.equal(await $(root+'[data-step-id=joints]').getByText('senza spazio per il serraggio').count(),0)
})
await test('anteprima mentre si scrive, Esc annulla',async()=>{
  await section('ingombro','sizes')
  const k=await file()
  await field('shell.w').focus();await field('shell.w').fill('640')
  await page.waitForTimeout(200)
  await page.keyboard.press('Escape')
  assert.equal(await field('shell.w').inputValue(),'600');assert.deepEqual(await file(),k)
})
await test('ricerca: porta al campo del modulo',async()=>{
  await phase('tipo')
  await page.keyboard.press('Meta+k')
  await $('#dialog input').first().fill('posizione nella composizione')
  await page.keyboard.press('Enter')
  assert.equal(await current(),'ingombro')
})
await test('distinta e ritorno: il percorso ricompare',async()=>{
  await $('[data-act=kStructure]').first().click()
  assert.equal(await $('#percorso').isVisible(),false)
  assert.equal(await $('#side').isVisible(),true)
  await $('[data-act=kModel]').first().click()
  assert.equal(await $('#percorso').isVisible(),true)
})
await test('avviso: seleziona modulo e sezione',async()=>{
  await load({...kitchenExample(),name:'Con conflitto',level:600})
  await section('verifica','controlli')
  const b=$(root+'[data-go]').first()
  const go=await b.getAttribute('data-go')
  await b.click();assert.equal(await current(),go)
})
await test('uscita verso il mobile singolo e ritorno',async()=>{
  await $('[data-act=file], #file').first().click()
  await $('#chooseMobile [data-family=cabinet]').click()
  await $('#chooseMobile [data-item]').first().click()
  await $('#chooseMobile [data-start=design]').click()
  assert.equal(await $('#app').getAttribute('data-tab'),'model')
  assert.equal(await $(root+'.puUnit').isVisible(),false)
})
// Difetti trovati dalla revisione: ognuno ha la sua prova.
const fresh=async(name,change=k=>k)=>{const k=kitchenExample();k.name=name;change(k);await load(k)}
await test('Applica non ripristina ciò che è stato annullato',async()=>{
  await fresh('Applica');await pick(3);await section('ingombro','posizione');await set('common.level',1600)
  await section('frontali','hardware');await $('#undo').click()
  await $(root+'[data-front=open]').click();await $(root+'form [type=submit]').first().click()
  assert.equal((await file()).level,1440)
})
await test('lo schema di prima non riporta il vecchio materiale',async()=>{
  await fresh('Schema');await section('tipo','concept');await cmd('concept','rows')
  await section('scocca','material');await set('mat','mdf')
  await section('tipo','concept');await cmd('concept','columns').catch(()=>$(root+'[data-do=concept][aria-pressed=false]').click())
  const {q}=(await file()).modules[0];assert.equal(q.mat,'mdf');assert.ok(!q.rows)
})
await test('ingombro totale: scelta conservata cambiando modulo',async()=>{
  await fresh('Ingombro');await section('ingombro','sizes');await set('measure','outer')
  assert.equal(await field('h').inputValue(),'840');await pick(2);assert.equal(await field('h').inputValue(),'2160')
  await set('measure','shell')
})
await test('spazio scelto dopo un pezzo della struttura',async()=>{
  await fresh('Spazio');await pick(4);await $('[data-act=kStructure]').first().click();await $('[data-act=kEdit]').click()
  await section('frontali','fronte')
  const f=field('pickSpace'),v=await f.locator('option').last().getAttribute('value')
  await f.selectOption(v);assert.equal(await f.inputValue(),v)
})
await test('Interni nasconde i frontali anche dopo un altro file',async()=>{
  await fresh('Primo');await phase('interni');await fresh('Secondo');await phase('interni')
  assert.match(await $('[data-act=kOpen]').textContent(),/Mostra/)
})
await test('Esc dopo un errore toglie anche il messaggio',async()=>{
  await phase('ingombro');await section('ingombro','sizes');await set('shell.w','abc');await field('shell.w').focus();await page.keyboard.press('Escape')
  assert.equal(await $(root+'header p').textContent(),'')
})
await test('incassi: posa, fuga, base, fondo e sospensione',async()=>{
  await fresh('Incassi',k=>{for(const t of ['sink','dishwasher','hood'])k.modules.push(generateModule(t,k.modules[0].q))})
  await pick(5);await section('frontali','fronteIncasso');await set('gap',3);assert.equal((await file()).modules[5].q.gap,3)
  await section('scocca','fondo');await set('bottomFit','between');assert.equal((await file()).modules[5].q.bottomFit,'between')
  await pick(6);await section('scocca','builtin');await set('base',150);assert.equal((await file()).modules[6].q.base,150)
  await pick(7);await section('ingombro','cappa');await set('hanging.mode','cleat');assert.equal((await file()).modules[7].q.hanging.mode,'cleat')
})
await test('listello a muro, piano libero e incassi sospesi',async()=>{
  await fresh('Listello',k=>{k.modules.push(generateModule('tower',k.modules[0].q));setHanging(k.modules[3].q,'mode','cleat')})
  await pick(3);await section('ingombro','listelli');await set('hanging.cleatPoints','100/40 300/40')
  assert.deepEqual((await file()).modules[3].q.hanging.cleatPoints,[[100,40],[300,40]])
  await set('hanging.height',90);assert.equal((await file()).modules[3].q.hanging.height,90)
  await pick(5);await section('ingombro','appoggio');await cmd('support','ground');await section('ingombro','cappa');assert.ok(await field('hanging.mode').isVisible())
  await fresh('Colonne',k=>{k.modules=[k.modules[2]];delete k.tops;delete k.island})
  await section('scocca','tops');assert.ok(await $(root+'[data-act=kAddTop]').isVisible())
})
await test('sospendere una base occupata spiega perché e non sposta nulla',async()=>{
  await fresh('Sospendi');const was=JSON.stringify((await file()).modules);await pick(0);await section('ingombro','appoggio')
  await $(root+'[data-do=support][data-value=hanging]').click()
  assert.match(await $(root+'header p').textContent(),/si scontrano/);assert.equal(JSON.stringify((await file()).modules),was)
})
await test('officina zoccolo: la traversa toccata apre il telaio',async()=>{
  await fresh('Zoccolo');await $('[data-tab=plinth]').first().evaluate(e=>e.click());await $('[data-base-edit="plinth.front"]').first().dispatchEvent('click')
  assert.equal(await current(),'scocca')
})
await test('distinta: nessun campo di progetto fuori dalle fasi',async()=>{
  await $('[data-act=kStructure]').first().click()
  assert.deepEqual(await $('#settings [data-field]').evaluateAll(l=>l.map(e=>e.dataset.field)),['k.module'])
  await $('#settings [data-act=pathStep]').first().click();assert.equal(await current(),'ingombro')
})
for(const [w,h] of [[390,844],[320,700]])await test('telefono '+w,async()=>{
  await page.setViewportSize({width:w,height:h})
  await load({...kitchenExample(),name:'Telefono '+w})
  await pick(1);await walk()
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
  assert.ok((await $('#kStage').boundingBox()).height>90)
  assert.equal(await $('#work').evaluate(e=>e.inert),false)
})
await page.setViewportSize({width:1440,height:900})
const rows=()=>$(root+'[data-step-id=controlli] .puProblems li')
await test('conflitti della composizione: una riga per i giunti uguali e il nodo nel modello',async()=>{
  const k={...kitchenExample(),name:'Zoccoli stretti',fastening:'cam34'}
  for(const a of k.modules)if(a.q.base)Object.assign(a.q,{floorSides:true,base:80})
  await load(k)
  await section('verifica','controlli')
  assert.equal(await rows().count(),1)
  assert.match(await rows().first().locator('span').first().innerText(),/^Zoccolo frontale M01-Z1 ↔ Fianco sinistro M01-F1 · l’eccentrico non ha posto accanto al tassello in legno a 40 mm · mancano 8,5 mm · 12 giunti uguali$/)
  assert.equal(await $('.k-view .joint-alerts button[data-act=showConflict]').count(),12)
  await rows().first().locator('[data-act=showConflict]').click()
  await $('.k-view .conflict-bar').waitFor()
  assert.match(await $('.k-view .conflict-bar p').innerText(),/^1 \/ 12\s+Zoccolo frontale M01-Z1/)
  assert.equal(await $('.k-view .conflict-bar [data-spot=close]').innerText(),'Torna alla composizione')
  await $('.k-view .conflict-bar [data-spot=close]').click()
  assert.equal(await $('.k-view .conflict-bar').count(),0)
})
await once('proposta sui dodici giunti uguali della composizione',async()=>{
  await rows().first().locator('[data-act=solveConflict]').click()
  await $('#ixFasteners [data-proposal]').first().waitFor()
  assert.match(await $('#ixFasteners [data-proposal]').first().innerText(),/^Sposta il tassello di 11 mm per far posto al connettore · 12 giunti uguali\s+12 → 0 avvisi$/)
  await $('#ixFasteners [data-proposal]').first().click()
  await $('#ixFasteners [data-ix=done]').click()
},async k=>{
  assert.equal(Object.keys(k.fastenerOverrides).length,12)
  assert.deepEqual(k.fastenerOverrides['U3-Z2|U3-F2'],[{key:'cam34',at:null,wood:[51]}])
  assert.equal(await rows().count(),0)
})
await test('interferenza in un modulo: si vede nel suo modulo e «Risolvi» porta alle modifiche verificate',async()=>{
  const k={...kitchenExample(),name:'Cava e zoccolo'}
  Object.assign(k.modules[1].q,{floorSides:true,plinth:{mode:'inset',front:40,rear:5,left:20,right:20,rails:2,short:'all'}})
  await load(k)
  await section('verifica','controlli')
  assert.match(await rows().first().locator('span').first().innerText(),/^M02 · Fianco sinistro F1 · la mortasa di Z2 incontra la cava della schiena · 4 punti uguali$/)
  assert.equal(await $('.k-view .joint-alerts button[data-act=showConflict]').count(),4)
  await rows().first().locator('[data-act=showConflict]').click()
  assert.match(await $('.k-view .conflict-bar p').innerText(),/^1 \/ 4\s+M02 · Fianco sinistro F1/)
  assert.equal(await $('.k-view .conflict-mark span').innerText(),'incontra la cava')
  await $('.k-view .conflict-bar [data-spot=fix]').click()
  assert.equal(await $('.k-view .conflict-bar').count(),0)
  assert.equal(await field('pickModule').inputValue(),'1')
  assert.equal(await $(root+'[data-fold=clearance]').getAttribute('aria-expanded'),'true')
  assert.equal(await $(root+'[data-step-id=clearance] [data-act=showConflict]').count(),4)
  assert.ok(await $(root+'[data-step-id=clearance] [data-do=fix]').count()>0)
})
}
if(all)console.log('moduli percorsi',walked)
console.log(passed.length+' riuscite');if(failed.length)console.log(failed.length+' fallite\n- '+failed.join('\n- '))
console.log('errori di pagina',errors.length,[...new Set(errors)].slice(0,4).join('\n'))
await browser.close()
process.exitCode=failed.length||errors.length?1:0
