// Collaudo del percorso sulle composizioni. Uso: node test/percorso-composizioni.mjs <html> [--modelli --parte=1/2]
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {kitchenExample,generateModule,newKitchen} from '../src/cucina.js'
import {newProject} from './storico.js'
import {defaultCover} from '../src/composizione.js'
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
// L'errore sta in testa alla sezione che l'ha causato; in testata solo quelli senza sezione.
const said=()=>page.evaluate(()=>[...document.querySelectorAll('#percorso .puStepAlert[role=alert]:not([hidden]),#percorso header p')].map(e=>e.textContent).join(''))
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
  const alert=await said()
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
  await set('shell.w','abc');assert.match(await said(),/numerica/)
  assert.deepEqual(await file(),k);await set('shell.w',600)
  assert.equal(await said(),'')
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
await fresh('Listino',k=>{for(const a of k.modules)a.q.mat='betulla'});await pick(1);await section('scocca','material')
await once('spessore di listino in una composizione: un clic, un passaggio, il solo modulo scelto',()=>cmd('sheet','t:21'),async after=>{
  assert.deepEqual(after.modules.map(a=>a.q.t),[18,21,18,18,18])
  assert.equal(await $(root+'[data-step-id=material] .puSheets [aria-pressed=true] b').innerText(),'21')
  assert.equal(await field('t').inputValue(),'21')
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
  assert.equal(await said(),'')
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
  assert.match(await said(),/^Sospensione non applicata: M01 resta a terra\. Sospeso salirebbe tra i pensili, a 1440 mm da terra, dove c’è già M04\./);assert.equal(await $(root+'[data-step-id=appoggio] .puStepAlert').getAttribute('role'),'alert');assert.equal(JSON.stringify((await file()).modules),was)
})
// Zoccolo ⇄ fianchi a terra con il coprizoccolo: tutta la fila in un passaggio.
const bases=(name,change=k=>k)=>{const k=newKitchen(newProject());k.name=name;k.modules=[0,1].map(()=>generateModule('base',newProject()));change(k);return k}
const stepText=s=>$(root+'[data-step-id='+s+']').innerText()
const floors=k=>k.modules.map(a=>!!a.q.floorSides)
await load(bases('Fila',k=>{k.cover=defaultCover('all')}))
await section('ingombro','appoggio')
await once('coprizoccolo: fianchi a terra per tutta la fila',()=>cmd('support','sides'),async(k,old)=>{
  assert.deepEqual(floors(k),[true,true]);assert.deepEqual([k.cover.mode,k.cover.wide],['front','all'])
  assert.deepEqual(k.modules.map(a=>[a.q.h,a.q.base]),old.modules.map(a=>[a.q.h,a.q.base]))
  const text=await stepText('appoggio')
  assert.match(text,/Appoggio cambiato anche per M02: il coprizoccolo collega le basi/);assert.match(text,/Coprizoccolo ridotto a «Solo fronte»/)
  assert.match(text,/Tornando allo zoccolo torna «Perimetro completo»/);assert.match(text,/Coprizoccolo\s+Solo fronte/)
})
await test('coprizoccolo: andata e ritorno ripristinano la scelta',async()=>{
  const start=await file()
  await cmd('support','sides');await pick(1);await section('ingombro','appoggio')
  await once('coprizoccolo: ritorno allo zoccolo dall’altro modulo',()=>cmd('support','plinth'),async k=>{
    assert.deepEqual(floors(k),[false,false]);assert.deepEqual(k.cover,start.cover)
    assert.match(await stepText('appoggio'),/Coprizoccolo tornato a «Perimetro completo»/)
  })
  await $('#undo').click();assert.deepEqual(await file(),start)
})
await test('coprizoccolo con fianchi a terra: scasso a misura nel passo',async()=>{
  await load(bases('Scasso',k=>{k.cover=defaultCover('front');for(const a of k.modules)a.q.floorSides=true}))
  await section('scocca','cover')
  assert.deepEqual(await field('cover.mode').evaluate(e=>[...e.options].map(o=>o.value)),['none','front'])
  assert.match(await stepText('cover'),/Scasso su ogni fianco interno\s+40 × 120 mm, fino a terra/)
  assert.match(await stepText('cover'),/Con posa «A filo della cassa»\s+12 × 120 mm, fino a terra/)
  await set('cover.clear',12);assert.match(await stepText('cover'),/40 × 108 mm, a 12 mm da terra/)
  await set('cover.align','flush');assert.match(await stepText('cover'),/12 × 108 mm, a 12 mm da terra/)
  await set('cover.split','split');assert.doesNotMatch(await stepText('cover'),/Scasso su ogni fianco/)
})
await test('basi miste: il menu non offre fasce che falliscono',async()=>{
  await load(bases('Miste',k=>{k.modules[0].q.floorSides=true}))
  await section('scocca','cover')
  assert.deepEqual(await field('cover.mode').evaluate(e=>[...e.options].map(o=>o.value)),['none'])
  assert.match(await stepText('cover'),/M01 con i fianchi a terra, M02 sullo zoccolo/)
})
await once('basi miste: porta a terra i fianchi di tutte le basi',()=>cmd('allSupport','sides'),k=>assert.deepEqual(floors(k),[true,true]))
await test('basi miste: poi la fascia frontale riesce',async()=>{
  await cmd('allSupport','sides');await set('cover.mode','front')
  assert.equal(await said(),'');assert.equal((await file()).cover.mode,'front')
})
await test('coprizoccolo: la base incompatibile è detta per nome, nulla cambia',async()=>{
  await load(bases('Diverse',k=>{k.cover=defaultCover('front');k.modules[1].q.base+=20;k.modules[1].q.h+=20}))
  const was=await file();await section('ingombro','appoggio');await cmd('support','sides')
  assert.match(await said(),/M02 ha l’appoggio alto 140 mm, M01 120 mm\. Usa la stessa altezza/)
  assert.deepEqual(await file(),was)
})
await test('coprizoccolo sotto il piano a quota finita: le altezze restano',async()=>{
  await fresh('Isola',k=>{k.cover=defaultCover('sides')})
  await section('scocca','tops');await set('linkTop',true);await set('island.lock',true)
  const was=await file();assert.ok(was.island.finishedHeight>0);await pick(0);await section('ingombro','appoggio');await cmd('support','sides')
  const k=await file(),low=k.modules.flatMap((a,i)=>a.q.base&&a.type!=='wall'?[i]:[])
  assert.equal(await said(),'')
  assert.ok(low.length>1&&low.every(i=>k.modules[i].q.floorSides))
  assert.deepEqual(k.modules.map(a=>[a.q.h,a.q.base,a.q.d]),was.modules.map(a=>[a.q.h,a.q.base,a.q.d]))
  assert.deepEqual(k.tops,was.tops)
  await $('#undo').click();assert.deepEqual(await file(),was)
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
// Unire i moduli: una riga per coppia, una conferma per passaggio.
const pair=(a,b)=>root+'[data-pair="'+a+','+b+'"] '
const confirm=id=>$('#'+id+' [type=submit]')
const toast=()=>$('#toast').textContent()
await test('unire: la sezione sta in Tipologia e dice quale coppia blocca',async()=>{
  await fresh('Unire');await section('tipo','unione')
  assert.equal(await $(root+'[data-fold=unione] span').textContent(),'Unire i moduli')
  await phase('scocca');assert.equal(await $(root+'[data-fold=unione]').count(),0)
  await section('tipo','unione')
  assert.equal(await $(root+'.puPairs li').count(),4)
  assert.match(await $(pair(4,2)).innerText(),/M05 \| M03[\s\S]*Fianco in comune · non ammessa: pensile senza un modulo sotto/)
  assert.match(await $(pair(1,2)).innerText(),/Una cassa sola · non ammessa: altezza 840 contro 2160/)
  assert.match(await $(root+'[data-step-id=unione]').innerText(),/oggi non si può: M04 \| M05 non ammessa/)
  assert.equal(await $(root+'[data-act=kUnify]').count(),0)
  await $(pair(0,1)).hover()
})
await once('unire: una cassa sola dalla riga della coppia',async()=>{
  await $(pair(0,1)+'[data-act=kJoin]').click()
  assert.equal(await $('#ixJoin [name=other]').inputValue(),'1')
  assert.match(await $('#ixJoin [data-preview]').innerText(),/M03 diventa M02/)
  await confirm('ixJoin').click()
  assert.equal(await toast(),'M01 e M02 uniti in una cassa sola. Annulla per ripristinarli.')
},k=>{assert.equal(k.modules.length,4);assert.equal(k.modules[0].q.bays.length,2)})
await test('unire: anteprima in errore, conferma spenta con il motivo',async()=>{
  await load({...makePattern('notte'),name:'Notte'});await section('tipo','unione')
  assert.match(await $(pair(0,1)).innerText(),/Fianco in comune · manca: profondità 365 contro 205/)
  await $(pair(0,1)+'[data-act=kUnify][data-ref="1"]').click()
  assert.match(await $('#ixUnify [data-preview]').innerText(),/Uniformare M0\d a M02 non riesce: .*cassetto/)
  assert.equal(await confirm('ixUnify').isDisabled(),true)
  await $('#ixUnify [data-ix=cancel]').click()
})
await once('unire: uniforma e fianco in comune in un passaggio',async()=>{
  await $(pair(0,1)+'[data-act=kUnify][data-ref="0"]').click()
  assert.match(await $('#ixUnify [data-preview]').innerText(),/M02\s+larghezza 820 → 838 mm\s+profondità 205 → 365 mm/)
  await confirm('ixUnify').click()
  assert.equal(await toast(),'Fianco in comune fra M01, M02, M03 e M04. Annulla per separarli.')
  assert.match(await $(root+'[data-step-id=unione]').innerText(),/Per separare i moduli dopo un’unione usa Annulla/)
  assert.equal(await $(root+'.puPairs').count(),0)
},k=>{assert.ok(k.sharedPanels);assert.deepEqual(k.modules.map(a=>a.q.d),[365,365,365,365])})
await test('unire: vicino non ammesso marcato nella finestra',async()=>{
  const k=makePattern('madia');k.name='Madia';k.modules[0].q.gap+=1;k.modules[2].q.h+=40
  await load(k);await section('tipo','unione')
  await $(pair(0,1)+'[data-act=kJoin][data-ref="1"]').click()
  assert.equal(await $('#ixJoin [name=ref]').inputValue(),'1')
  await $('#ixJoin [data-ix=cancel]').click()
  // Dal modulo di mezzo si vedono tutti e due i vicini.
  const from=unit=>page.evaluate(unit=>document.querySelector('#percorso [data-pair="0,1"] [data-act=kJoin]').dataset.unit=unit,unit)
  await from(1);await $(pair(0,1)+'[data-act=kJoin]').first().click();await from(0)
  const options=await $('#ixJoin [name=other] option').evaluateAll(l=>l.map(o=>[o.textContent,o.disabled]))
  assert.match(options[1][0],/M03 .* non ammessa: altezza/);assert.equal(options[1][1],true)
  assert.match(options[0][0],/M01 .* da uniformare/);assert.equal(options[0][1],false)
  await $('#ixJoin [data-ix=cancel]').click()
})
await once('unire: uniforma e una cassa sola in un passaggio',async()=>{
  await $(pair(0,1)+'[data-act=kJoin][data-ref="0"]').click()
  assert.match(await $('#ixJoin [data-preview]').innerText(),/M02\s+fuga dei frontali/)
  await confirm('ixJoin').click()
},(k,b)=>{assert.equal(k.modules.length,2);assert.equal(k.modules[0].q.gap,b.modules[0].q.gap)})
await test('unire: «pronta» solo se riesce davvero (Gradini e Notte)',async()=>{
  await load({...makePattern('gradini'),name:'Gradini'});await section('tipo','unione')
  assert.match(await $(root+'[data-step-id=unione]').innerText(),/oggi non si può: M06 sopra M04 manca: M04-S1 e M06-F2 si sovrappongono/)
  assert.equal(await $(root+'[data-act=kUnify]').count(),0)
  assert.equal(await $(pair(0,1)+'[data-act=kJoin]').count(),1)
  await load({...makePattern('notte'),name:'Notte'});await section('tipo','unione')
  assert.match(await $(pair(1,2)).innerText(),/Una cassa sola · manca: R1\.1 su D1 richiede[\s\S]*Da sistemare a mano/)
  assert.equal(await $(pair(1,2)+'[data-act=kJoin]').count(),0)
})
{
  const k=makePattern('tavola');k.name='Due file'
  k.modules.push(structuredClone(k.modules[0]),structuredClone(k.modules[0]));k.modules[3].space=200
  for(const i of [0,3])k.modules[i].q.d+=40
  await load(k);await section('tipo','unione')
  await test('unire: due gruppi da uniformare hanno un riferimento ciascuno',async()=>{
    assert.match(await $(pair(3,4)).innerText(),/Fianco in comune · manca: profondità 618 contro 578/)
    await $(pair(0,1)+'[data-act=kUnify][data-ref="1"]').click()
    assert.deepEqual(await $('#ixUnify select').evaluateAll(l=>l.map(e=>[e.name,e.value,e.options.length])),[['ref','1',4],['ref1','3',3]])
    assert.match(await $('#ixUnify label:has([name=ref1])').innerText(),/^Uniforma M04, M05 a/)
    assert.equal(await confirm('ixUnify').isDisabled(),false)
    assert.match(await $('#ixUnify [data-preview]').innerText(),/M01\s+larghezza[^\n]*\s+profondità 618 → 578 mm[\s\S]*M05\s+larghezza[^\n]*\s+profondità 578 → 618 mm/)
    await $('#ixUnify [name=ref1]').selectOption('4')
    assert.match(await $('#ixUnify [data-preview]').innerText(),/M04\s+larghezza[^\n]*\s+profondità 618 → 578 mm[\s\S]*Piano di lavoro PT1\s+profondità 963 → 923 mm/)
    await $('#ixUnify [name=ref1]').selectOption('-1')
    assert.match(await $('#ixUnify [data-preview]').innerText(),/M04 \| M05 manca: profondità 618 contro 578/)
    assert.equal(await confirm('ixUnify').isDisabled(),true)
    await $('#ixUnify [data-ix=cancel]').click()
  })
  await once('unire: due gruppi uniformati e fianco in comune in un passaggio',async()=>{
    await $(pair(3,4)+'[data-act=kUnify][data-ref="4"]').click()
    assert.deepEqual(await $('#ixUnify select').evaluateAll(l=>l.map(e=>e.value)),['0','4'])
    await confirm('ixUnify').click()
    assert.equal(await toast(),'Fianco in comune fra M01, M02, M03, M04 e M05. Annulla per separarli.')
  },k=>{assert.ok(k.sharedPanels);assert.deepEqual(k.modules.map(a=>a.q.d),[618,618,618,578,578])})
}
await load({...makePattern('nicchia'),name:'Nicchia'});await section('tipo','unione')
await once('unire: integra senza sospensione chiede conferma',async()=>{
  const before=await file()
  await $(pair(1,3)+'[data-act=kIntegrate]').click()
  assert.deepEqual(await file(),before)
  assert.match(await $('#ixIntegrate [data-preview]').innerText(),/M04\s+sospensione: tolta, modulo in appoggio/)
  await confirm('ixIntegrate').click()
  assert.equal(await toast(),'M04 integrato senza sospensione. Annulla per ripristinarlo.')
},k=>assert.equal(k.modules[3].type,'custom'))
await test('unire: senza contatti spiega come avvicinare i moduli',async()=>{
  await load({...makePattern('banco'),name:'Banco'});await section('tipo','unione')
  assert.match(await $(root+'[data-step-id=unione]').innerText(),/Nessun modulo si tocca. Per unirli avvicina due moduli/)
  await $(root+'[data-step-id=unione] [data-go=ingombro]').click();assert.equal(await current(),'ingombro')
})
await test('unire: la ricerca trova «una cassa sola»',async()=>{
  await page.keyboard.press('Meta+k')
  await $('#dialog input').first().fill('una cassa sola')
  await page.keyboard.press('Enter')
  assert.equal(await current(),'tipo')
  assert.equal(await $(root+'[data-fold=unione]').getAttribute('aria-expanded'),'true')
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
  assert.match(await rows().first().locator('span').first().innerText(),/^Traversa frontale M01-Z1 ↔ Fianco sinistro M01-F1 · l’eccentrico non ha posto accanto al tassello in legno a 40 mm · mancano 8,5 mm · 12 giunti uguali$/)
  assert.equal(await $('.k-view .joint-alerts button[data-act=showConflict]').count(),12)
  await rows().first().locator('[data-act=showConflict]').click()
  await $('.k-view .conflict-bar').waitFor()
  assert.match(await $('.k-view .conflict-bar p').innerText(),/^1 \/ 12\s+Traversa frontale M01-Z1/)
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
  assert.match(await rows().first().locator('span').first().innerText(),/^M02 · Fianco sinistro F1 · la mortasa della traversa posteriore Z2 incontra la cava della schiena · 4 punti uguali$/)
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
await test('telefono 390: al contenuto restano almeno 380 px e le frecce di fase hanno un nome',async()=>{
  await page.setViewportSize({width:390,height:844})
  await load({...kitchenExample(),name:'Telefono alto'})
  for(const p of ['tipo','frontali','verifica']){
    await phase(p)
    assert.ok((await $(root+'.puBody').boundingBox()).height>=380,p+' · corpo '+(await $(root+'.puBody').boundingBox()).height)
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
  }
  await phase('scocca')
  assert.equal(await $(root+'[data-turn="1"]').getAttribute('title'),'Avanti: Interni')
  assert.ok((await $(root+'[data-turn="1"]').boundingBox()).width>=44)
  await $(root+'[data-turn="1"]').click();assert.equal(await current(),'interni')
  await page.setViewportSize({width:1440,height:900})
})
await test('avvisi: un solo elenco con due gravità, contatori coerenti e arrivo nel punto giusto',async()=>{
  const shared=makePattern('madia');shared.name='Avvisi uniti'
  await load(shared);await section('tipo','unione')
  await $(root+'[data-act=kUnify]').first().click();await $('#ixUnify button[type=submit]').click()
  await section('verifica','controlli')
  assert.equal(await $(root+'[data-fold=controlli] small').textContent(),'1 da verificare')
  assert.equal(await $(root+'[data-step-id=controlli] .puProblems[data-level=check] li').count(),1)
  assert.equal(await $(root+'[data-step-id=controlli] .decisionApplied').count(),0)
  assert.equal(await $(root+'[data-phase=scocca] em').getAttribute('aria-label'),'1 da verificare')
  await section('verifica','riepilogo');assert.equal(await $(root+'.puReview .reviewWarnings').count(),0)
  const text=await rows().first().locator('span').first().innerText(),go=rows().first().locator('[data-go]')
  assert.equal(await go.innerText(),'Vai a Scocca › Coprizoccolo')
  await go.click()
  assert.equal(await current(),'scocca')
  assert.equal(await $(root+'[data-step-id=cover] .puStepAlert').innerText(),text)
  assert.equal(await page.evaluate(()=>document.activeElement.closest('[data-step-id]')?.dataset.stepId),'cover')
  // Lo scontro fra moduli porta al suo modulo, con il testo ripetuto nella sezione.
  await fresh('Scontri',k=>{k.level=600})
  await section('verifica','controlli')
  assert.equal(await $(root+'[data-fold=controlli] small').textContent(),'2 da risolvere')
  assert.equal(await $(root+'[data-phase=ingombro] em').getAttribute('aria-label'),'2 da risolvere')
  assert.deepEqual(await rows().locator('[data-go]').evaluateAll(l=>l.map(b=>b.dataset.unit+' '+b.textContent)),['0 Vai a Ingombro › Posizione nella composizione','1 Vai a Ingombro › Posizione nella composizione'])
  await rows().nth(1).locator('[data-go]').click()
  assert.equal(await field('pickModule').inputValue(),'1')
  assert.match(await $(root+'[data-step-id=posizione] .puStepAlert').innerText(),/^M02 e M05 si sovrappongono/)
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.decision),'module.space')
})
await test('sezioni del modulo e di tutta la composizione: un’intestazione per gruppo',async()=>{
  await fresh('Gruppi');await phase('scocca')
  assert.deepEqual(await $(root+'.puBody .puGroup:not([hidden])').allInnerTexts().then(l=>l.map(t=>t.toLowerCase())),['di questo modulo · m01','di tutta la composizione'])
  assert.equal(await $(root+'.puBody h3 em:not([hidden])').count(),0)
  await phase('ingombro');assert.equal(await $(root+'.puBody .puGroup:not([hidden])').count(),0)
  await section('tipo','moduli')
  assert.deepEqual(await $(root+'.puTools button').evaluateAll(l=>l.map(b=>b.getAttribute('aria-label'))),['Sposta prima','Sposta dopo','Duplica','Rimuovi'])
})
// Difetti della revisione: zoccolo, giunti e unione insieme.
await test('finestra «Zoccolo e coprizoccolo»: i fianchi a terra ricordano la fascia ampia e dicono gli spigoli tolti',async()=>{
  const k=bases('Finestra zoccolo',k=>{k.cover=defaultCover('all');k.modules[0].q.mitres=['Z1:Z3','Z1:Z4']})
  await load(k);await section('scocca','cover')
  await once('finestra zoccolo: fianchi a terra per tutte le basi',async()=>{
    await $(root+'[data-act=kCovers]').first().click();await $('#ixCover').waitFor()
    await $('#ixCover [name=sync]').check();await $('#ixCover [name=floor]').check()
    const text=(await $('#ixCover').innerText()).replace(/\s+/g,' ')
    assert.match(text,/Tornando allo zoccolo torna «Perimetro completo»/)
    assert.match(text,/M01 · Tolti 2 spigoli a 45° dello zoccolo\./)
    await $('#ixCover button[type=submit]').click()
  },async f=>{
    assert.deepEqual(floors(f),[true,true]);assert.deepEqual([f.cover.mode,f.cover.wide],['front','all'])
  })
  await $('#redo').click()
  await section('ingombro','appoggio');await cmd('support','plinth')
  const f=await file()
  assert.deepEqual(floors(f),[false,false]);assert.deepEqual([f.cover.mode,f.cover.wide],['all',undefined])
  assert.match(await stepText('appoggio'),/Coprizoccolo tornato a «Perimetro completo»/)
})
await test('scasso del coprizoccolo: con rientri frontali diversi il passo dà la misura del modello',async()=>{
  const k=bases('Rientri diversi',k=>{k.cover=defaultCover('front');for(const [i,a] of k.modules.entries())Object.assign(a.q,{floorSides:true,plinth:{...a.q.plinth,mode:'inset',front:[60,30][i],rear:20,left:20,right:20,rails:2,short:'all'}})})
  await load(k);await section('scocca','cover')
  assert.match(await stepText('cover'),/Scasso su ogni fianco interno\s+30 × 120 mm, fino a terra/)
  await section('verifica','controlli')
  assert.match(await $(root+'[data-step-id=controlli]').innerText(),/2 scassi da 30 × 120 mm/)
})
await test('fila a fianchi a terra con coprizoccolo: la base aggiunta entra nella fila',async()=>{
  await load(bases('Fila che cresce',k=>{k.cover=defaultCover('front');for(const a of k.modules)a.q.floorSides=true}))
  await section('tipo','moduli')
  await once('fila a terra: aggiungi una base',async()=>{await field('addType').selectOption('base');await cmd('addModule')},async f=>{
    assert.equal(await said(),'');assert.deepEqual(floors(f),[true,true,true])
  })
})
await test('fila a fianchi a terra con coprizoccolo: l’aggiunta rifiutata parla del modulo da aggiungere',async()=>{
  await load(bases('Fila che rifiuta',k=>{k.cover=defaultCover('front');for(const a of k.modules)a.q.floorSides=true}))
  await section('tipo','moduli')
  const before=await file()
  for(const [type,why] of [['oven',/Il modulo da aggiungere è profondo 560 mm, la fila 578 mm\. Riporta le basi sullo zoccolo o togli il coprizoccolo, poi aggiungilo\./],
    ['dishwasher',/Il modulo da aggiungere è un vano lavastoviglie senza fianchi.*poi aggiungilo\./]]){
    await field('addType').selectOption(type);await cmd('addModule')
    const text=await said()
    assert.match(text,why);assert.doesNotMatch(text,/M03/)
    assert.deepEqual(await file(),before)
  }
})
await test('finestra «Zoccolo e coprizoccolo»: togliendo i fianchi a terra la traversa posteriore torna alla quota di prima',async()=>{
  const k=bases('Finestra e traversa',k=>{k.cover=defaultCover('front');for(const a of k.modules)Object.assign(a.q,{backMode:'groove',plinth:{mode:'inset',front:40,rear:5,left:20,right:20,rails:2,short:'all'}})})
  await load(k);await section('ingombro','appoggio');await cmd('support','sides')
  const rears=f=>f.modules.map(a=>[a.q.plinth.rear,a.q.plinth.rearBefore?.from])
  const moved=(await file()).modules[0].q.plinth.rear
  assert.ok(moved>5);assert.deepEqual(rears(await file()),[[moved,5],[moved,5]])
  await section('scocca','cover')
  await once('finestra zoccolo: via i fianchi a terra, la traversa torna',async()=>{
    await $(root+'[data-act=kCovers]').first().click();await $('#ixCover').waitFor()
    await $('#ixCover [name=sync]').check()
    assert.equal(await $('#ixCover [name="settings.rear"]').inputValue(),String(moved))
    await $('#ixCover [name=floor]').uncheck()
    assert.equal(await $('#ixCover [name="settings.rear"]').inputValue(),'5')
    assert.match((await $('#ixCover [data-preview]').innerText()).replace(/\s+/g,' '),/Traversa posteriore riportata a 5 mm dal retro\./)
    // Rimettendo i fianchi a terra nella stessa finestra torna la quota arretrata, senza la riga.
    await $('#ixCover [name=floor]').check()
    assert.equal(await $('#ixCover [name="settings.rear"]').inputValue(),String(moved))
    assert.doesNotMatch(await $('#ixCover [data-preview]').innerText(),/Traversa posteriore riportata/)
    await $('#ixCover [name=floor]').uncheck()
    await $('#ixCover button[type=submit]').click()
  },async f=>{
    assert.deepEqual(floors(f),[false,false])
    assert.deepEqual(f.modules.map(a=>[a.q.plinth.rear,a.q.plinth.rearBefore]),[[5,undefined],[5,undefined]])
  })
})
await test('una cassa sola: la quota manuale che non vale più è detta prima della conferma',async()=>{
  const k=bases('Quota e cassa',k=>{
    k.modules[1].q.d-=100
    k.modules.forEach((a,i)=>{a.joinId=i+1})
    k.fastenerOverrides={'U1-R1.1|U1-F1':{mode:'wood',wood:[50,270.4,500]}}
  })
  await load(k);await section('verifica','controlli')
  assert.equal(await rows().filter({hasText:'Quota manuale'}).count(),0)
  await section('tipo','unione')
  await $(root+'[data-act=kJoin][data-ref="1"]').first().click();await $('#ixJoin [data-preview]').waitFor()
  const text=(await $('#ixJoin [data-preview]').innerText()).replace(/\s+/g,' ')
  assert.match(text,/M01 profondità 578 → 478 mm/)
  assert.match(text,/1 giunto da verificare\. M01-R1\.1 ↔ M01-F1 · Quota manuale non più valida\./)
  await $('#ixJoin [data-ix=cancel]').click()
})
await test('montante in comune: la quota del tassello non si scrive e la finestra dice perché',async()=>{
  const k={...makePattern('madia'),name:'Montante e quota',fastening:'cam34'}
  for(const a of k.modules)if(a.q.base)Object.assign(a.q,{floorSides:true,base:80})
  await load(k);await section('tipo','unione')
  await $(root+'[data-act=kUnify]').first().click();await $('#ixUnify button[type=submit]').click()
  await section('verifica','controlli')
  const line=rows().filter({hasText:'Montante condiviso'}).first()
  await line.locator('[data-act=solveConflict]').click()
  const editor='#ixFasteners [data-spacing] '
  await $(editor+'[name=woodMM]').first().waitFor()
  assert.deepEqual(await $(editor+'[name=woodMM]').evaluateAll(l=>l.map(e=>e.disabled)),[true])
  assert.equal(await $('#ixFasteners [data-wood-handle]').count(),0)
  assert.match(await $(editor+'[data-wood]').innerText(),/^Sul pannello in comune fra due moduli i tasselli seguono la regola del progetto\./)
  await $(editor+'[data-proposal]').first().waitFor()
  // Scelta la proposta da tastiera, il fuoco resta nella finestra ancora aperta.
  await $(editor+'[data-proposal]').first().focus();await page.keyboard.press('Space')
  await page.waitForFunction(()=>!document.querySelector('#ixFasteners [data-spacing] [data-proposal]'))
  assert.equal(await page.evaluate(()=>document.querySelector('#dialog').open&&document.activeElement.dataset.ix),'done')
  await page.keyboard.press('Escape')
})
await test('telefono 390, composizione: la barra del conflitto lascia vedere il nodo e il fuoco torna alla riga',async()=>{
  await page.setViewportSize({width:390,height:844})
  const k={...makePattern('madia'),name:'Telefono conflitto',fastening:'cam34'}
  for(const a of k.modules)if(a.q.base)Object.assign(a.q,{floorSides:true,base:80})
  await load(k);await section('verifica','controlli')
  await rows().first().locator('[data-act=showConflict]').focus();await page.keyboard.press('Space')
  await $('.k-view .conflict-bar').waitFor();await $('.k-view .conflict-mark span').waitFor()
  await page.waitForTimeout(600)
  const box=await page.evaluate(()=>{
    const r=s=>document.querySelector(s).getBoundingClientRect(),bar=r('.k-view .conflict-bar'),view=r('.k-view'),mark=r('.k-view .conflict-mark span')
    const at=document.elementFromPoint((mark.left+mark.right)/2,(mark.top+mark.bottom)/2)
    return {bar:bar.height,free:bar.top-view.top,view:view.height,above:mark.bottom<=bar.top,covered:!!at?.closest('.conflict-bar'),
      name:[...document.querySelectorAll('.k-view .conflict-bar [data-spot=close] span')].filter(e=>e.getBoundingClientRect().width>1).map(e=>e.textContent).join('|'),wide:document.documentElement.scrollWidth>innerWidth}
  })
  assert.ok(box.bar<=52,'barra su una riga · '+box.bar)
  assert.ok(box.view>=170&&box.free>=120,'modello visibile · vista '+box.view+' · libero '+box.free)
  assert.equal(box.above,true);assert.equal(box.covered,false);assert.equal(box.wide,false)
  assert.equal(box.name,'Chiudi')
  assert.match(await $('.k-view .conflict-bar [data-spot=close]').evaluate(e=>e.textContent),/^Torna alla composizione/)
  await page.keyboard.press('Escape')
  assert.equal(await $('.k-view .conflict-bar').count(),0)
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.act),'showConflict')
  await page.setViewportSize({width:1440,height:900})
})
// Selezione nel modello per fase, in composizione: il modo di puntamento decide che cosa risponde al clic.
// I punti si cercano con il puntatore su una griglia intorno al centro della vista.
const frames=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
const points=(kind,max=1)=>page.evaluate(async([kind,max])=>{
  const host=document.querySelector('.k-view'),canvas=host.querySelector('canvas'),b=canvas.getBoundingClientRect(),list=[]
  const wait=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
  scan:for(let dx=-300;dx<=300;dx+=30)for(const dy of [0,-45,45,-90,90,-135,135,-180,180]){
    const x=Math.round(b.left+b.width/2+dx),y=Math.round(b.top+b.height/2+dy)
    if(document.elementFromPoint(x,y)!==canvas)continue
    canvas.dispatchEvent(new PointerEvent('pointermove',{clientX:x,clientY:y,bubbles:true,pointerType:'mouse',pointerId:1,isPrimary:true}))
    await wait()
    const face=host.querySelectorAll('.dq-preselect polygon:not(.dq-prevano)').length,vano=host.querySelectorAll('.dq-prevano').length
    if(kind==='face'?face&&canvas.style.cursor==='pointer':vano&&canvas.style.cursor==='cell')list.push([x,y])
    if(list.length>=max)break scan
  }
  canvas.dispatchEvent(new PointerEvent('pointerleave'))
  return list
},[kind,max])
const over=async at=>{
  await page.mouse.move(...at);await frames()
  return page.evaluate(()=>[document.querySelectorAll('.k-view .dq-preselect polygon:not(.dq-prevano)').length,document.querySelectorAll('.k-view .dq-prevano').length,document.querySelector('.k-view canvas').style.cursor])
}
const tap=async at=>{await page.mouse.move(...at);await frames();await page.mouse.click(...at);await frames()}
const kCard=()=>$('.k-view .dq-card').isVisible(),kPiece=()=>$('.km-selected').count()
const kPill=()=>$('.km-tools .aimPill .aimText').textContent(),unit=()=>field('pickModule').inputValue()
let anta
await load({...kitchenExample(),name:'Selezione in composizione'})
await test('puntamento, frontali: il clic su un frontale sceglie modulo e vano, senza scheda né barra del pezzo',async()=>{
  await section('frontali','fronte')
  assert.equal(await kPill(),'Clic sul modello: vani')
  assert.equal(await $('#hint').innerText(),'Tocca un vano per sceglierlo nel pannello')
  const start=await file(),undoable=await $('#undo').isEnabled(),seen=new Map()
  const all=await points('vano',40)
  assert.ok(all.length>6,'pochi vani rispondono: '+all.length)
  for(const at of all.filter((_,i)=>i%3===0)){
    assert.deepEqual(await over(at),[0,1,'cell'])
    await tap(at)
    assert.equal(await kCard(),false);assert.equal(await kPiece(),0)
    const m=await unit()
    if(!seen.has(m))seen.set(m,at)
  }
  assert.ok(seen.size>=3,'moduli scelti dal modello: '+[...seen.keys()])
  anta=[...seen].find(([m])=>m!=='0')[1]
  assert.deepEqual(await file(),start);assert.equal(await $('#undo').isEnabled(),undoable)
})
await test('puntamento, ingombro: sullo stesso punto la quota del pezzo si apre come prima',async()=>{
  await phase('ingombro')
  assert.equal(await kPill(),'Clic sul modello: misure')
  assert.deepEqual(await over(anta),[1,0,'pointer'])
  await tap(anta)
  assert.equal(await kCard(),true);assert.match(await $('.km-selected').innerText(),/Anta|Frontale/)
  // Entrando nei Frontali il pezzo si lascia: resta scelto il suo vano.
  await phase('frontali')
  assert.equal(await kCard(),false);assert.equal(await kPiece(),0)
})
await test('puntamento, tipologia e riepilogo: il clic sceglie solo il modulo',async()=>{
  for(const p of ['tipo','verifica']){
    await phase(p);await pick(0)
    assert.equal(await kPill(),'Clic sul modello: solo vista',p)
    const start=await file()
    assert.deepEqual(await over(anta),[0,0,'pointer'],p)
    await tap(anta)
    assert.notEqual(await unit(),'0',p);assert.equal(await kCard(),false,p);assert.equal(await kPiece(),0,p)
    assert.deepEqual(await file(),start)
  }
})
await test('puntamento, giunti: le superfici sono inerti',async()=>{
  await phase('giunti');await pick(0)
  assert.equal(await kPill(),'Clic sul modello: giunti')
  assert.deepEqual(await over(anta),[0,0,''])
  await tap(anta)
  assert.equal(await unit(),'0');assert.equal(await kCard(),false);assert.equal(await kPiece(),0)
})
await test('puntamento, interni: il vano si sceglie intero, ripiani e divisori restano con la loro quota',async()=>{
  await section('interni','shelves')
  assert.equal(await kPill(),'Clic sul modello: vani')
  const start=await file(),all=await points('vano',12)
  assert.ok(all.length>2,'pochi vani rispondono: '+all.length)
  const seen=new Set()
  for(const at of all){await tap(at);seen.add(await unit());assert.equal(await kCard(),false);assert.equal(await kPiece(),0)}
  assert.ok(seen.size>1,'moduli scelti dal modello: '+[...seen])
  const [shelf]=await points('face')
  assert.ok(shelf,'nessun ripiano risponde')
  await tap(shelf)
  assert.match(await $('.km-selected').innerText(),/Ripiano|Divisorio/)
  assert.deepEqual(await file(),start)
  await page.keyboard.press('Escape');await frames()
})
await test('puntamento, pillola: scelta a mano, ritorno all’automatico e decadenza al cambio di fase',async()=>{
  await section('frontali','fronte')
  assert.deepEqual(await $('.km-tools .aimPill select option').allInnerTexts(),['Misure dei pezzi','Vani','Giunti','Solo vista'])
  await $('.km-tools .aimPill select').selectOption('misure')
  assert.equal(await kPill(),'Clic sul modello: misure');assert.equal(await $('.km-tools .aimAuto').isVisible(),true)
  await tap(anta)
  assert.equal(await kCard(),true);assert.equal(await kPiece(),1)
  await $('.km-tools .aimAuto').click()
  assert.equal(await kPill(),'Clic sul modello: vani');assert.equal(await $('.km-tools .aimAuto').isVisible(),false)
  assert.equal(await kCard(),false);assert.equal(await kPiece(),0)
  await $('.km-tools .aimPill select').selectOption('vista')
  assert.equal(await $('.k-view').getAttribute('data-aim'),'vista')
  await phase('ingombro')
  assert.equal(await kPill(),'Clic sul modello: misure');assert.equal(await $('.km-tools .aimAuto').isVisible(),false)
  // Su telefono la pillola resta nella riga dei comandi delle viste.
  await page.setViewportSize({width:390,height:844});await frames()
  const box=await $('.km-tools .aimPill').boundingBox()
  await page.setViewportSize({width:1440,height:900})
  assert.ok(box&&box.x>=0&&box.x+box.width<=390&&box.height>=30,JSON.stringify(box))
})
// Vani sul retro dentro una composizione: il modulo li prende come il mobile singolo, l'unione li rifiuta.
// Stanno prima della prova senza WebGL, che apre una seconda pagina sullo stesso archivio del browser.
await load({...kitchenExample(),name:'Retro in composizione'})
await pick(0)
await section('scocca','smart')
await set('backMode','dominoInner');await set('back',18);await set('backInset',250)
await once('vani sul retro in composizione: lo spazio del modulo passa da vuoto a vani in un passaggio',()=>cmd('rear','on'),async k=>{
  assert.deepEqual(k.modules[0].q.rearSide,{bays:[{n:0,levels:[]}],widths:[]})
  assert.ok(k.modules.slice(1).every(a=>a.q.rearSide===undefined))
  assert.match(await $(root+'[data-step-id=smart] .puRear').innerText(),/250 mm · 1 vano, nessun ripiano/)
})
await test('vani sul retro in composizione: l’unione dice perché no, e la schiena spostata li toglie in un passaggio',async()=>{
  await cmd('rear','on')
  await $(root+'[data-go=interni][data-step=retroVani]').click()
  await set('rear.bays',2)
  await section('interni','retroRipiani')
  await set('rear.shelves.0',1)
  assert.deepEqual((await file()).modules[0].q.rearSide,{bays:[{n:1,levels:[]},{n:0,levels:[]}],widths:[]})
  await section('tipo','unione')
  const text=await $(root+'[data-step-id=unione]').innerText()
  assert.match(text,/M01 \| M02[\s\S]*Fianco in comune · non ammessa: un modulo ha vani sul retro \(tornano vuoti da Scocca › Schiena\)/)
  assert.match(text,/Una cassa sola · non ammessa: un modulo ha vani sul retro/)
  assert.equal(await $(root+'[data-step-id=unione] [data-act=kUnify]').count(),0)
  await section('scocca','smart')
  const before=await file()
  await set('backInset',40)
  assert.equal((await file()).modules[0].q.rearSide,undefined)
  assert.equal(await $(root+'[data-step-id=smart] .puStepAlert').innerText(),'M01 · Vani sul retro rimossi: 1 divisorio e 1 ripiano. Annulla ripristina. Per usare il retro servono almeno 100 mm dietro la schiena.')
  await $('#undo').click()
  assert.deepEqual(await file(),before)
})
await test('puntamento, prospetto senza WebGL: gli stessi esiti',async()=>{
  const plain=await context.newPage()
  plain.on('pageerror',e=>errors.push(e.stack))
  plain.setDefaultTimeout(6000)
  await plain.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(type,...rest){return type==='webgl2'?null:original.call(this,type,...rest)}
  })
  try{
    await plain.goto(pathToFileURL(resolve(process.argv[2]||'Demo - Percorso unico.html')).href)
    await plain.waitForSelector('html[data-ready=true]',{state:'attached'})
    const at=s=>plain.locator(s)
    if(await at('#chooseMobile').isVisible())await at('#chooseMobile [data-start=exit]').first().click()
    await at('input[type=file]').first().setInputFiles({name:'prova.cucina.incastro.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...kitchenExample(),name:'Prospetto'}))})
    await plain.waitForFunction(()=>document.querySelector('#projectName').textContent==='Prospetto')
    await at('.k-fallback').waitFor()
    const door=at('.k-fallback [data-part^="M02-A"]').first(),chosen=()=>at('#percorso [data-decision=pickModule]').inputValue()
    await at('#percorso [data-phase=frontali]').click()
    await door.click()
    assert.equal(await chosen(),'1');assert.equal(await at('.km-selected').count(),0)
    await at('#percorso [data-phase=giunti]').click()
    await at('.k-fallback [data-part^="M03-A"]').first().click()
    assert.equal(await chosen(),'1');assert.equal(await at('.km-selected').count(),0)
    await at('#percorso [data-phase=tipo]').click()
    await at('.k-fallback [data-part^="M03-A"]').first().click()
    assert.equal(await chosen(),'2');assert.equal(await at('.km-selected').count(),0)
    await at('#percorso [data-phase=ingombro]').click()
    await door.click()
    assert.equal(await chosen(),'1');assert.equal(await at('.km-selected').count(),1)
  }finally{await plain.close()}
})
}
if(all)console.log('moduli percorsi',walked)
console.log(passed.length+' riuscite');if(failed.length)console.log(failed.length+' fallite\n- '+failed.join('\n- '))
console.log('errori di pagina',errors.length,[...new Set(errors)].slice(0,4).join('\n'))
await browser.close()
process.exitCode=failed.length||errors.length?1:0
