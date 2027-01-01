// Collaudo del percorso unico. Uso: node test/percorso-unico.mjs <html>
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {newProject} from '../src/mobile.js'
import {plinthDefaults} from '../src/rinforzi.js'
const browser=await chromium.launch({channel:'chrome',headless:true})
const context=await browser.newContext({viewport:{width:1440,height:900},offline:true,locale:'it-IT'})
// Un progetto dell'app originale già presente nel browser.
const foreign=JSON.stringify({...newProject(),name:'Originale intoccabile'})
const page=await context.newPage()
page.setDefaultTimeout(6000)
const errors=[]
page.on('pageerror',e=>errors.push(e.stack))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const url=pathToFileURL(resolve(process.argv[2]||'Demo - Percorso unico.html')).href
await page.addInitScript(v=>{if(!sessionStorage.seeded){localStorage['incastro.progetto.v1']=v;sessionStorage.seeded='1'}},foreign)
await page.goto(url)
await page.waitForSelector('html[data-ready=true]',{state:'attached'})
const $=s=>page.locator(s),root='#percorso '
const project=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('incastro.progetto.v1')))
const raw=()=>page.evaluate(()=>({mine:Object.keys(localStorage).filter(k=>k.startsWith('demo-percorso.')).length,other:Object.keys(localStorage).filter(k=>!k.startsWith('demo-percorso.')&&!k.startsWith('seeded')),original:localStorage['incastro.progetto.v1']}))
const phase=id=>$(root+'[data-phase='+id+']').click()
const current=()=>$(root+'[aria-current=step]').getAttribute('data-phase')
const section=async(p,s)=>{
  if(await current()!==p)await phase(p)
  const b=$(root+'[data-fold="'+s+'"]')
  if(await b.getAttribute('aria-expanded')==='false')await b.click()
}
const field=k=>$(root+'[data-decision="'+k+'"]')
const set=async(k,v)=>{const f=field(k);if(await f.evaluate(e=>e.tagName)==='SELECT')await f.selectOption(String(v));else{await f.fill(String(v));await f.press('Enter')}}
const undo=()=>$('#undo').click()
// Ogni modifica vale un solo passaggio: un Annulla torna al progetto di prima.
async function once(name,run,check){
  const before=await project()
  await run()
  const after=await project()
  assert.notDeepEqual(after,before,name+': nessun effetto')
  await check?.(after,before)
  await undo()
  assert.deepEqual(await project(),before,name+': più passaggi in cronologia')
  await $('#redo').click()
  assert.deepEqual(await project(),after,name+': ripeti')
  passed.push(name)
}
const passed=[];let models=0
const test=async(name,run)=>{try{await run();passed.push(name)}catch(e){failed.push(name+'\n   '+e.message.split('\n').slice(0,6).join('\n   '))}}
const failed=[]
const tryOnce=async(...a)=>{try{await once(...a)}catch(e){failed.push(a[0]+'\n   '+e.message.split('\n').slice(0,6).join('\n   '))}}

const all=process.argv.includes('--modelli')
// --parte=1/3 percorre un terzo dei modelli, per lanciare le parti insieme.
const [part,parts]=(process.argv.find(a=>a.startsWith('--parte='))?.slice(8)||'1/1').split('/').map(Number)
let turn=0
if(!all){
await test('avvio: un solo ingresso per il mobile singolo',async()=>{
  await $('#chooseMobile[open]').waitFor()
  assert.equal(await $('#chooseMobile [data-start=adapt]').count(),0)
  await $('#chooseMobile [data-start=design]').click()
  await $('#percorso').waitFor()
  assert.equal(await $('#projectPath').isVisible(),false)
  assert.equal(await $('#toolbox').isVisible(),false)
  assert.equal(await current(),'tipo')
})
await test('un campo solo per decisione',async()=>{
  const seen={}
  for(const p of await $(root+'li:not([hidden]) [data-phase]').evaluateAll(l=>l.map(b=>b.dataset.phase))){
    await phase(p)
    for(const s of await $(root+'[data-fold]').evaluateAll(l=>l.map(b=>b.dataset.fold))){
      await section(p,s)
      for(const k of await $(root+'[data-step-id="'+s+'"] [data-decision]').evaluateAll(l=>l.map(e=>e.dataset.decision)))
        if(k!=='pickBay')(seen[k]??=new Set()).add(p+'/'+s)
    }
  }
  const twice=Object.entries(seen).filter(([,v])=>v.size>1).map(([k,v])=>k+' '+[...v])
  assert.deepEqual(twice,[])
})
await section('ingombro','sizes')
await tryOnce('larghezza',()=>set('w',1300),q=>assert.equal(q.w,1300))
await test('misura non valida: resta nel campo, progetto invariato',async()=>{
  const q=await project()
  await set('w','abc')
  assert.match(await $(root+'header p').textContent(),/numerica/)
  await set('w',20)
  assert.ok((await $(root+'header p').textContent()).length>5)
  assert.equal(await field('w').inputValue(),'20')
  assert.equal(await field('w').getAttribute('aria-invalid'),'true')
  assert.deepEqual(await project(),q)
  await set('w',q.w)
  assert.equal(await $(root+'header p').textContent(),'')
})
await section('ingombro','appoggio')
const support=v=>$(root+'[data-do=support][data-value='+v+']').click()
await tryOnce('fianchi a terra',()=>support('sides'),q=>assert.ok(q.floorSides&&q.base))
await tryOnce('nessun appoggio',()=>support('ground'),q=>assert.equal(q.base,0))
await tryOnce('sospeso',()=>support('hanging'),q=>assert.ok(q.hanging&&q.backMode==='groove'))
await test('fissaggio a parete',async()=>{await section('ingombro','wall');await $(root+'#fittingChoice').waitFor()})
await section('ingombro','appoggio')
await tryOnce('ritorno allo zoccolo',()=>support('plinth'),q=>assert.ok(q.base>0&&!q.floorSides&&q.hanging?.mode!=='cleat'))
await test('ruote: libreria e ritorno senza residui',async()=>{
  await support('wheels')
  await $('#dialog[open]').waitFor()
  await $('#dialog [type=submit],#dialog button.primary').last().click()
  await $('#dialog').waitFor({state:'hidden'})
  let q=await project()
  assert.ok(q.details.some(d=>d.id==='casters'))
  assert.equal(await field('base').count(),0)
  await support('plinth')
  q=await project()
  assert.ok(!q.details?.some(d=>d.id==='casters')&&q.base>0)
  assert.equal(await $(root+'.puRail em:visible').count(),0)
})
await section('scocca','material')
await tryOnce('materiale',()=>set('mat','noce'),q=>assert.equal(q.mat,'noce'))
await tryOnce('spessore',()=>set('t',19),q=>assert.equal(q.t,19))
await section('scocca','case')
await tryOnce('cielo',()=>set('topFit','cover'),q=>assert.equal(q.topFit,'cover'))
await section('scocca','smart')
await tryOnce('senza schiena',()=>set('backMode','none'),q=>assert.equal(q.back,0))
await test('schiena DOMINO: bozza incompleta trattenuta',async()=>{
  const q=await project()
  await set('backMode','dominoInner')
  assert.deepEqual(await project(),q)
  assert.ok(await $(root+'.decisionAlert').count())
  await set('back',18)
  const n=await project()
  assert.equal(n.backMode,'dominoInner')
  await undo()
  assert.deepEqual(await project(),q)
})
await section('interni','bays')
await tryOnce('numero di vani',()=>set('bays',2),q=>assert.equal(q.bays.length,2))
await section('interni','shelves')
await tryOnce('numero di ripiani',()=>set('shelves.0',3),q=>assert.equal(q.bays[0].n,3))
await tryOnce('quota del ripiano',()=>set('board.R1.1',250))
await test('vano unico fra pannello e 3D',async()=>{
  await $(root+'#pu-shelves [data-decision=pickBay]').selectOption('1')
  await phase('frontali');await section('frontali','hardware')
  assert.equal(await field('pickBay').inputValue(),'1')
})
await test('separatore dentro il vano',async()=>{
  await section('interni','separatori')
  const q=await project()
  await $(root+'[data-act=insideAdd]').first().click()
  assert.ok((await project()).bays.some(b=>b.partitions?.length))
  await undo();assert.deepEqual(await project(),q)
})
await section('frontali','hardware')
await tryOnce('anta su tutto il vano',async()=>{
  await $(root+'[data-all-spaces]').check()
  await $(root+'.pickFronts button').nth(1).click()
  await $(root+'#fittingChoice [type=submit]').click()
},q=>assert.ok(q.bays.some(b=>b.doors||b.zones?.length)))
await section('frontali','handles')
await tryOnce('maniglia',async()=>{
  const v=await field('grip').evaluate(e=>[...e.options].map(o=>o.value).find(v=>v!==e.value&&v!=='none'))
  await set('grip',v)
})
await test('interni: ante nascoste e poi ripristinate',async()=>{
  await phase('interni')
  assert.equal(await $('[data-act=openDoors]').getAttribute('aria-pressed'),'true')
  await phase('frontali')
  assert.equal(await $('[data-act=openDoors]').getAttribute('aria-pressed'),'false')
})
await section('frontali','faces')
await tryOnce('ante scorrevoli',()=>$(root+'[data-do=mode][data-value=sliding]').click(),q=>assert.ok(q.sliding))
await undo()
await section('giunti','joints')
await tryOnce('serraggio',async()=>{const v=await field('common.fastening').evaluate(e=>[...e.options].map(o=>o.value).find(v=>v!==e.value));await set('common.fastening',v)})
await section('giunti','coste')
await tryOnce('spigolo a 45°',()=>$(root+'[data-decision^="mitre."]').first().click(),q=>assert.equal(q.mitres.length,1))
await section('tipo','concept')
await tryOnce('cambio di schema',()=>$(root+'[data-do=concept][data-value=rows]').click(),q=>assert.ok(q.rows))
await test('ripiani passanti: sezioni dedicate',async()=>{
  await phase('interni')
  const ids=await $(root+'[data-fold]').evaluateAll(l=>l.map(b=>b.dataset.fold))
  assert.deepEqual(ids,['bands','columns','separatori','carichi'])
  await section('interni','columns');await section('interni','bands')
})
await undo()
await test('ricerca: apre il campo del percorso',async()=>{
  await phase('tipo')
  await $('#findControl').click()
  await $('#findText').fill('fuga')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(200)
  assert.equal(await current(),'frontali')
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.decision),'gap')
})
if(await $('#dialog[open]').count())await page.keyboard.press('Escape')
await test('officina: sintesi e rinvio al percorso',async()=>{
  for(const [tab,go] of [['plinth','ingombro'],['joint','giunti'],['groove','scocca'],['analysis','interni']]){
    await $('header .drop').nth(tab==='analysis'?1:0).click()
    await $('header [data-tab='+tab+']').click()
    assert.equal(await $('#percorso').isVisible(),false)
    await $('#settings [data-act=pathStep]').first().click()
    assert.equal(await $('#app').getAttribute('data-tab'),'model')
    assert.equal(await current(),go)
  }
})
await test('clic sul pezzo: modifica nel percorso',async()=>{
  await phase('tipo')
  await $(root+'[data-act=modelComponents]').click()
  await page.waitForTimeout(300)
  assert.equal(await $('#dialog[open]').count(),0)
})
// Appoggio a terra: il cambio adegua da solo ciò che non vale più e lo dice.
const open=async q=>{
  await $('input[type=file]').first().setInputFiles({name:'prova.incastro.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(q))})
  await page.waitForFunction(n=>document.querySelector('#projectName').textContent===n,q.name)
  await section('ingombro','appoggio')
}
const told=()=>$(root+'[data-step-id=appoggio] .puAdjusted').innerText()
const stepText=s=>$(root+'[data-step-id='+s+']').innerText()
const alertNow=()=>$(root+'header p').textContent()
await open({...newProject(),name:'Spigoli',mitres:['Z1:Z3','Z1:Z4']})
await tryOnce('fianchi a terra: spigoli a 45° tolti e detti',()=>support('sides'),async q=>{
  assert.ok(q.floorSides);assert.deepEqual(q.mitres,[])
  assert.equal(await alertNow(),'');assert.match(await told(),/Tolti 2 spigoli a 45° dello zoccolo/)
})
await test('fianchi a terra: che cosa cambia e rinvio alle traverse',async()=>{
  const text=await stepText('appoggio')
  assert.match(text,/I fianchi sono più alti di 60 mm e arrivano a terra\. Il fondo sta tra i fianchi, a 60 mm da terra\. Traverse lunghe 1120 mm\./)
  assert.match(text,/Traverse\s+2 · frontale arretrata 40 mm/);assert.doesNotMatch(text,/Sospeso la schiena/)
  await $(root+'[data-step-id=appoggio] [data-go=scocca][data-step=plinth]').click()
  assert.equal(await current(),'scocca');assert.equal(await $(root+'[data-fold=plinth]').getAttribute('aria-expanded'),'true')
})
await test('traverse tra i fianchi: solo le scelte che agiscono',async()=>{
  assert.match(await $(root+'[data-fold=plinth]').innerText(),/Traverse tra i fianchi\s+2 traverse · 60 mm/)
  const keys=()=>$(root+'[data-step-id=plinth] [data-decision]').evaluateAll(l=>l.map(e=>e.dataset.decision))
  assert.deepEqual(await keys(),['plinth.rails','plinth.mode','plinth.front','plinth.rear','baseDomino','plinth.floorJoint','supports.mode'])
  assert.match(await stepText('plinth'),/Il fondo sta tra i fianchi, a 60 mm da terra\. Le fasce laterali dello zoccolo non servono/)
  await set('plinth.mode','flush');assert.deepEqual((await keys()).slice(0,3),['plinth.rails','plinth.mode','plinth.flushRear'])
  await set('plinth.rails',1);assert.deepEqual(await keys(),['plinth.rails','baseDomino','plinth.floorJoint'])
  assert.match(await $(root+'[data-fold=plinth]').innerText(),/1 traversa centrale · 60 mm/)
  // Ciò che qui non si vede resta salvato per il ritorno allo zoccolo.
  const z=(await project()).plinth;assert.deepEqual([z.left,z.right,z.front,z.rear],[20,20,40,20])
})
await open({...newProject(),name:'Traversi',floorSides:true,supports:{mode:'manual',count:1,centers:[32]}})
await tryOnce('ritorno allo zoccolo: traversi manuali riportati nel campo utile',()=>support('plinth'),async q=>{
  assert.ok(!q.floorSides);assert.deepEqual(q.supports.centers,[50])
  assert.equal(await alertNow(),'');assert.match(await told(),/Traversi di rinforzo riportati tra 50 e 1110 mm da sinistra/)
})
await test('zoccolo: il passo torna Telaio dello zoccolo',async()=>{
  assert.match(await stepText('appoggio'),/Zoccolo\s+2 traverse · rientro frontale 40 mm/)
  await phase('scocca');assert.match(await $(root+'[data-fold=plinth]').innerText(),/Telaio dello zoccolo\s+2 traverse · altezza 60 mm/)
})
await open({...newProject(),name:'Cava',backMode:'groove',plinth:{...plinthDefaults(),mode:'flush'}})
await test('schiena in cava: la traversa posteriore arretra nello stesso passaggio',async()=>{
  const before=await project()
  await support('sides')
  const q=await project()
  assert.ok(q.floorSides&&q.plinth.flushRear>0)
  assert.match(await told(),new RegExp('Traversa posteriore arretrata a '+q.plinth.flushRear+' mm per liberare la cava della schiena'))
  assert.equal(await $(root+'[data-phase=verifica] em').isVisible(),false)
  await undo();assert.deepEqual(await project(),before)
  // L'alternativa resta accanto al messaggio finché non si cambia altro.
  await support('sides');assert.deepEqual(await project(),q)
})
await tryOnce('schiena in cava: alternativa sotto il fondo',()=>$(root+'[data-do=railsUnderBottom]').click(),async q=>{
  assert.equal(q.plinth.floorJoint,'bottom');assert.match(await told(),/Traverse fissate sotto il fondo/)
  assert.equal(await $(root+'[data-phase=verifica] em').isVisible(),false)
})
await test('sospeso: la nota sulla schiena compare solo con Sospeso',async()=>{
  await support('hanging');assert.match(await stepText('appoggio'),/Con Sospeso la schiena è in scanalatura/)
  await support('plinth');assert.doesNotMatch(await stepText('appoggio'),/Con Sospeso/)
})
await open({...newProject(),name:'Basso',base:30})
await test('zoccolo basso: l’avviso DOMINO è in Da risolvere e rinvia al telaio',async()=>{
  assert.equal(await $(root+'[data-phase=scocca] em').textContent(),'4')
  await section('verifica','controlli')
  assert.match(await stepText('controlli'),/Z3 ↔ Z1 · spazio o spessore insufficiente per il DOMINO/)
  await $(root+'[data-step-id=controlli] [data-go=scocca][data-step=plinth]').first().click()
  assert.equal(await current(),'scocca');assert.equal(await $(root+'[data-fold=plinth]').getAttribute('aria-expanded'),'true')
})
await test('dati separati dall’originale',async()=>{
  // La lettura diretta delle proprietà non passa dal prefisso della demo.
  const r=await raw()
  assert.equal(r.original,foreign)
  assert.ok(r.mine>0)
  assert.deepEqual(r.other,['incastro.progetto.v1'])
})
await test('riapertura: il progetto della demo resta',async()=>{
  const q=await project()
  await page.reload();await page.waitForSelector('html[data-ready=true]',{state:'attached'})
  assert.equal((await project()).name,q.name)
  await $('#percorso').waitFor()
})
}
if(all)await test('ogni modello, ogni fase: si apre senza errori',async()=>{
  if(!await $('#chooseMobile').isVisible())await $('#file').click()
  await $('#chooseMobile [data-start=exit]').first().click()
  for(const family of await (async()=>{await $('#file').click();const l=await $('#chooseMobile [data-family]').evaluateAll(l=>l.map(b=>b.dataset.family));await $('#chooseMobile [data-start=exit]').first().click();return l})()){
    await $('#file').click()
    await $('#chooseMobile [data-family="'+family+'"]').click()
    const ids=await $('#chooseMobile [data-item]').evaluateAll(l=>l.map(b=>b.dataset.item))
    for(const id of ids){
      if(turn++%parts!==part-1)continue
      if(!await $('#chooseMobile').isVisible()){await $('#file').click();await $('#chooseMobile [data-family="'+family+'"]').click()}
      await $('#chooseMobile [data-item="'+id+'"]').click()
      if(!await $('#chooseMobile [data-start=design]').isEnabled())continue
      await $('#chooseMobile [data-start=design]').click()
      await $('#percorso').waitFor()
      for(const p of await $(root+'li:not([hidden]) [data-phase]').evaluateAll(l=>l.map(b=>b.dataset.phase))){
        await phase(p)
        for(const s of await $(root+'[data-fold]').evaluateAll(l=>l.map(b=>b.dataset.fold)))await section(p,s)
      }
      models++
    }
    if(await $('#chooseMobile').isVisible())await $('#chooseMobile [data-start=exit]').first().click()
  }
})

console.log("modelli percorsi",models);console.log(passed.length+' riuscite');if(failed.length)console.log(failed.length+' fallite\n- '+failed.join('\n- '))
console.log('errori di pagina',errors.length,[...new Set(errors)].slice(0,4).join('\n'))
await browser.close()
process.exitCode=failed.length||errors.length?1:0
