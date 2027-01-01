// Collaudo del percorso unico. Uso: node test/percorso-unico.mjs <html>
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {newProject} from './storico.js'
import {plinthDefaults,supportDefaults} from '../src/rinforzi.js'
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
// L'errore sta in testa alla sezione che l'ha causato; in testata solo quelli senza sezione.
const said=()=>page.evaluate(()=>[...document.querySelectorAll('#percorso .puStepAlert[role=alert]:not([hidden]),#percorso header p')].map(e=>e.textContent).join(''))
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
  assert.match(await said(),/numerica/)
  await set('w',20)
  assert.ok((await said()).length>5)
  assert.equal(await field('w').inputValue(),'20')
  assert.equal(await field('w').getAttribute('aria-invalid'),'true')
  assert.deepEqual(await project(),q)
  // Il messaggio sta nella sezione del campo, che lo dichiara e tiene il fuoco.
  const box=$(root+'[data-step-id=sizes] .puStepAlert')
  assert.equal(await box.getAttribute('role'),'alert')
  assert.equal(await field('w').getAttribute('aria-describedby'),await box.getAttribute('id'))
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.decision),'w')
  assert.equal(await $(root+'header p').textContent(),'')
  await set('w',q.w)
  assert.equal(await said(),'')
  assert.equal(await box.isHidden(),true)
  assert.equal(await field('w').getAttribute('aria-describedby'),null)
})
await test('finestra da 1024: nessun elemento del pannello sporge, in nessuna fase',async()=>{
  await page.setViewportSize({width:1024,height:768})
  const wide=[]
  for(const p of await $(root+'li:not([hidden]) [data-phase]').evaluateAll(l=>l.map(b=>b.dataset.phase))){
    await phase(p)
    wide.push(...await page.evaluate(id=>{
      const panel=document.querySelector('#percorso .puPanel'),edge=panel.getBoundingClientRect().right
      return [panel,...panel.querySelectorAll('.puBody,footer,header,.puBody>section')].filter(e=>e.scrollWidth>e.clientWidth).map(e=>id+' '+e.tagName+'.'+e.className+' '+e.scrollWidth+'>'+e.clientWidth)
        .concat([...panel.querySelectorAll('button,input,select,small,p')].filter(e=>e.getClientRects().length&&e.getBoundingClientRect().right>edge+.5).map(e=>id+' fuori: '+e.textContent.trim().slice(0,30)))
    },p))
  }
  await page.setViewportSize({width:1440,height:900})
  assert.deepEqual(wide,[])
  await phase('ingombro')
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
// Materiale predefinito e spessori di listino: il mobile nasce in betulla 18 mm.
const sheets=s=>$(root+'[data-step-id='+s+'] .puSheets')
const sheetNames=s=>sheets(s).locator('button').evaluateAll(l=>l.map(b=>b.querySelector('b').textContent+(b.getAttribute('aria-pressed')==='true'?'*':'')+(b.querySelector('small')?' '+b.querySelector('small').textContent:'')))
const label=k=>field(k).evaluate(e=>e.closest('label').querySelector('span').textContent)
await test('materiale predefinito: betulla 18 mm con gli spessori di listino',async()=>{
  const q=await project()
  assert.deepEqual([q.mat,q.t,q.grain],['betulla',18,true])
  assert.match(await $(root+'[data-fold=material]').innerText(),/Materiale e spessore\s+Multistrato di betulla · 18 mm/)
  assert.deepEqual(await sheetNames('material'),['9 senza DOMINO','12 senza DOMINO','15','18*','21','24','27','30'])
  assert.equal(await page.getByRole('group',{name:'Spessori di listino mm',exact:true}).count(),1)
  assert.equal(await label('t'),'Altro spessore');assert.equal(await field('t').inputValue(),'18')
  for(const b of await sheets('material').locator('button').all())assert.ok((await b.boundingBox()).height>=40)
})
await tryOnce('spessore di listino: un clic, un passaggio',()=>sheets('material').locator('[data-value="t:21"]').click(),async q=>{
  assert.equal(q.t,21)
  assert.deepEqual((await sheetNames('material')).filter(n=>n.includes('*')),['21*'])
  assert.equal(await field('t').inputValue(),'21')
})
await test('spessore misurato: fuori listino, e sotto i 18 mm il 4 × 20 è da verificare',async()=>{
  const before=await project()
  await set('t','17,6')
  assert.equal((await project()).t,17.6)
  assert.deepEqual((await sheetNames('material')).filter(n=>n.includes('*')),[])
  assert.match(await $(root+'[data-step-id=material]').innerText(),/17,6 mm non è uno spessore di listino del multistrato di betulla\./)
  const mark=$(root+'[data-phase=scocca] em')
  assert.equal(await mark.innerText(),'1');assert.equal(await mark.getAttribute('data-level'),'check')
  await section('verifica','controlli')
  const row=$(root+'[data-step-id=controlli] .puProblems[data-level=check] li').filter({hasText:'Con meno di 18 mm reali'})
  assert.equal(await row.count(),1)
  assert.match(await row.innerText(),/^Con meno di 18 mm reali il DOMINO da 6 non entra: i giunti passano al 4 × 20\. Misura il foglio prima di fresare\.\s+Vai a Scocca › Materiale e spessore$/)
  await row.locator('[data-go]').click()
  assert.equal(await current(),'scocca')
  assert.match(await $(root+'[data-step-id=material] .puStepAlert').innerText(),/^Con meno di 18 mm reali/)
  // Anche il campo libero vale un passaggio. Tornando a 18 mm l'avviso sparisce.
  await undo()
  assert.deepEqual(await project(),before)
  await sheets('material').locator('[data-value="t:18"]').click()
  assert.equal((await project()).t,18)
  assert.equal(await $(root+'.puRail em:visible').count(),0)
  assert.doesNotMatch(await $(root+'[data-step-id=material]').innerText(),/non è uno spessore di listino/)
})
await test('materiale senza listino: la fila sparisce e lo spessore resta',async()=>{
  const before=await project()
  await set('mat','rovere')
  const q=await project()
  assert.equal(q.mat,'rovere');assert.equal(q.t,before.t)
  assert.equal(await sheets('material').count(),0)
  assert.equal(await label('t'),'Spessore scocca')
  await undo()
  assert.deepEqual(await project(),before)
  assert.equal(await sheets('material').count(),1)
})
await test('spessori di listino a 1024 e a 390: i pulsanti restano nel pannello',async()=>{
  for(const size of [{width:1024,height:768},{width:390,height:844}]){
    await page.setViewportSize(size)
    const out=await page.evaluate(()=>{
      const panel=document.querySelector('#percorso .puPanel').getBoundingClientRect()
      return [...document.querySelectorAll('#percorso .puSheets button')].map(b=>b.getBoundingClientRect()).filter(r=>r.left<panel.left-.5||r.right>panel.right+.5||r.width<44).length
    })
    assert.equal(out,0,size.width+' px')
  }
  await page.setViewportSize({width:1440,height:900})
})
await tryOnce('materiale',()=>set('mat','noce'),q=>assert.equal(q.mat,'noce'))
await tryOnce('spessore',()=>set('t',19),q=>assert.equal(q.t,19))
await section('scocca','case')
await tryOnce('cielo',()=>set('topFit','cover'),q=>assert.equal(q.topFit,'cover'))
await section('scocca','smart')
await test('schiena: spessori di listino solo dove il materiale li ha',async()=>{
  // A questo punto il mobile è in noce, che non ha un elenco.
  assert.equal((await project()).mat,'noce')
  assert.equal(await sheets('smart').count(),0)
  assert.equal(await label('back'),'Spessore schiena')
})
await section('scocca','material')
await set('mat','betulla')
await section('scocca','smart')
await tryOnce('spessore della schiena di listino: un clic, un passaggio',()=>sheets('smart').locator('[data-value="back:6.5"]').click(),async q=>{
  assert.equal(q.back,6.5)
  assert.deepEqual(await sheetNames('smart'),['4','6,5*','9','12'])
  assert.equal(await page.getByRole('group',{name:'Spessori di listino per la schiena mm',exact:true}).count(),1)
  assert.equal(await field('back').inputValue(),'6,5')
})
await tryOnce('senza schiena',()=>set('backMode','none'),q=>assert.equal(q.back,0))
await test('schiena DOMINO: bozza incompleta trattenuta',async()=>{
  const q=await project()
  await set('backMode','dominoInner')
  assert.deepEqual(await project(),q)
  assert.ok(await $(root+'[data-step-id=smart] .puStepAlert[role=alert]:not([hidden])').count())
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
await tryOnce('serraggio D8: parte dal livello equilibrato',()=>set('common.fastening','d8'),q=>{
  assert.equal(q.fastening,'d8');assert.equal(q.clamping,'mid');assert.equal(q.fastenerOverrides,undefined)
})
await test('livelli di serraggio: anteprima, riepilogo e titolo',async()=>{
  const rows=await $(root+'.puLevel').evaluateAll(l=>l.map(b=>[b.dataset.value,b.getAttribute('aria-pressed'),b.querySelector('small').textContent.replace(/\s/g,' ')]))
  assert.deepEqual(rows.map(r=>r.slice(0,2)),[['min','false'],['mid','true'],['max','false']])
  for(const r of rows)assert.match(r[2],/^\d+ KV · \d+ MSV · \d+ tasselli a secco · [\d,]+ CHF( \+ MSV senza prezzo in catalogo)? · \d+ min$/)
  assert.match(rows[0][2],/^8 KV · 0 MSV/)
  assert.match(await $(root+'[data-fold=joints] small').innerText(),/^\d+ tasselli .* · \d+ KV/)
  const facts=await $(root+'[data-step-id=joints] .decisionFacts dt').allInnerTexts()
  assert.deepEqual(facts,['Connettori di serraggio','Tasselli di allineamento a secco'])
  assert.equal(await $(root+'[data-step-id=joints]').getByText('Proposta').count(),0)
  for(const b of await $(root+'.puLevel').all())assert.ok((await b.boundingBox()).height>=44)
  // Nel 3D: azzurro dove si serra, arancio dove restano i tasselli.
  assert.ok(await $('.joint-alerts button[data-kind=clamp]').count()>=4)
  assert.ok(await $('.joint-alerts button[data-kind=wood]').count()>0)
})
await tryOnce('livello minimo: un clic, un passaggio',()=>$(root+'.puLevel[data-value=min]').click(),q=>assert.equal(q.clamping,'min'))
await test('livello minimo: nessun avviso di serraggio e otto KV',async()=>{
  assert.equal(await $(root+'.puLevel[data-value=min]').getAttribute('aria-pressed'),'true')
  assert.match(await $(root+'[data-fold=joints] small').innerText(),/· 8 KV$/)
  assert.equal(await $(root+'[data-phase=giunti] em').isVisible(),false)
  assert.equal(await $('.joint-alerts button[data-kind=clamp]').count(),4)
})
await test('singolo giunto: la regola spiega la scelta, la scorciatoia vale un passaggio',async()=>{
  const before=await project()
  await $(root+'[data-act=editJoints]').click()
  await $('#ixFasteners .joint-rule').waitFor()
  assert.match(await $('#ixFasteners .joint-rule').innerText(),/^Minimo · spigolo di scocca · 2 KV agli estremi$/)
  assert.equal(await $('#ixFasteners [data-sequence]').evaluate(e=>e.open),false)
  assert.match(await $('#ixFasteners [data-sequence] option').nth(1).textContent(),/^tassello · serraggio · tassello$/)
  assert.equal(await $('#ixFasteners [data-quick][data-kind=kv]').isDisabled(),true)
  await $('#ixFasteners [data-quick][data-kind=domino]').click()
  assert.match(await $('#ixFasteners .joint-rule').innerText(),/^Scelta personalizzata/)
  assert.equal(Object.keys((await project()).fastenerOverrides).length,1)
  await $('#ixFasteners [data-ix=done]').click()
  assert.equal(await $(root+'.puOutside').innerText(),'1 giunto fuori regola')
  await undo()
  assert.deepEqual(await project(),before)
  assert.equal(await $(root+'.puOutside').count(),0)
})
await undo();await undo()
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
const alertNow=()=>said()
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
  assert.match(await stepText('plinth'),/Il fondo sta tra i fianchi, a 60 mm da terra\. I rientri laterali dello zoccolo non servono/)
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
// Conflitti dei giunti: esempi sintetici aperti da file, come farebbe l'utente.
const load=async q=>{
  if(await $('#chooseMobile').isVisible())await $('#chooseMobile [data-start=exit]').first().click()
  await $('input[type=file]').first().setInputFiles({name:'prova.incastro.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(q))})
  await page.waitForFunction(n=>document.querySelector('#projectName')?.textContent===n,q.name)
  await $('#percorso').waitFor()
}
const madia=(name,change)=>{const q={...newProject(1),name,plinth:plinthDefaults(),supports:supportDefaults()};change(q);return q}
const rows=()=>$(root+'[data-step-id=controlli] .puProblems li')
const editor='#ixFasteners [data-spacing] '
await test('conflitti: una riga in chiaro per i giunti uguali e un segnale per giunto nel modello',async()=>{
  await load(madia('Zoccolo stretto',q=>{q.base=80;q.floorSides=true;q.fastening='cam34'}))
  await section('verifica','controlli')
  assert.equal(await rows().count(),1)
  const text=await rows().first().locator('span').first().innerText()
  assert.equal(text,'Traversa frontale Z1 ↔ Fianco sinistro F1 · l’eccentrico non ha posto accanto al tassello in legno a 40 mm · mancano 8,5 mm · 4 giunti uguali')
  assert.deepEqual(await rows().first().locator('button').allInnerTexts(),['Mostra nel modello','Risolvi'])
  assert.equal(await $('#host .joint-alerts button[data-act=showConflict]').count(),4)
})
await test('mostra nel modello: nodo isolato, distanza che manca, scorrimento e ritorno',async()=>{
  const before=await project()
  await rows().first().locator('[data-act=showConflict]').click()
  await $('#host .conflict-bar').waitFor()
  assert.match(await $('#host .conflict-bar p').innerText(),/^1 \/ 4\s+Traversa frontale Z1 ↔ Fianco sinistro F1/)
  assert.equal(await $('#host .conflict-mark span').innerText(),'mancano 8,5 mm')
  assert.equal(await $('#host .joint-alerts').isVisible(),false)
  await $('#host .conflict-bar [data-spot="1"]').click()
  assert.match(await $('#host .conflict-bar p').innerText(),/^2 \/ 4\s+Traversa frontale Z1 ↔ Fianco destro F2/)
  assert.equal(await $('#host .conflict-bar [data-spot="1"]').evaluate(e=>e===document.activeElement),true)
  await $('#host .conflict-bar [data-spot=close]').click()
  assert.equal(await $('#host .conflict-bar').count(),0)
  // Il segnale «!» apre lo stesso dettaglio, sul suo giunto.
  const pin=$('#host .joint-alerts button[data-act=showConflict]').nth(2)
  const pair=(await pin.getAttribute('title')).split(' · ')[0].split(' ↔ ')
  await pin.click()
  const shown=await $('#host .conflict-bar p').innerText()
  assert.ok(shown.includes(pair[0]+' ↔')&&shown.includes(pair[1]+' ·'),shown)
  assert.deepEqual(await project(),before)
})
await tryOnce('risolvi: editor sul giunto, fissaggio fallito in lista, proposta sui giunti uguali in un passaggio',async()=>{
  await $('#host .conflict-bar [data-spot=fix]').click()
  await $(editor+'[data-line]').waitFor()
  assert.equal(await $(editor+'[data-count]').innerText(),'1 fissaggio')
  assert.equal(await $(editor+'[name=fixKind]').inputValue(),'cam34')
  assert.match(await $(editor+'[data-warning]').innerText(),/mancano 8,5 mm/)
  await $(editor+'[data-proposal]').first().waitFor()
  const offers=await $(editor+'[data-proposal]').allInnerTexts()
  assert.equal(offers.length,3)
  assert.match(offers[0],/^Sposta il tassello di 11 mm per far posto al connettore · 4 giunti uguali\s+4 → 0 avvisi$/)
  assert.match(offers[1],/^Sostituisci il tassello con il connettore/)
  assert.match(offers[2],/^Fissa le traverse sotto il fondo · 4 contatti/)
  await $(editor+'[data-proposal]').first().click()
  await $('#ixFasteners [data-ix=done]').click()
},async q=>{
  assert.equal(Object.keys(q.fastenerOverrides).length,4)
  assert.deepEqual(q.fastenerOverrides['Z2|F2'],[{key:'cam34',at:null,wood:[51]}])
  assert.equal(await rows().count(),0)
  assert.equal(await $('#host .conflict-bar').count(),0)
  assert.equal(await $('#host .joint-alerts button[data-act=showConflict]').count(),0)
})
await test('scelte rapide: il tipo già in opera non mostra più l’errore',async()=>{
  await section('giunti','joints')
  await $(root+'[data-act=editJoints]').click()
  const list=$('#ixFasteners [name=position]')
  await list.selectOption(await list.locator('option').evaluateAll(l=>l.find(o=>o.textContent.includes('Z1 ↔ F1')).value))
  const choice=$('#ixFasteners .joint-choice[data-kind=cam34]')
  assert.equal(await choice.getAttribute('aria-pressed'),'true')
  assert.doesNotMatch(await choice.innerText(),/Spazio insufficiente/)
  await $('#ixFasteners [data-ix=done]').click()
})
await test('interferenze: ogni voce si guarda nel modello, senza sigle interne',async()=>{
  await load(madia('Mortase sul fondo',q=>{q.baseToBottom=true;q.margin=30}))
  await section('verifica','clearance')
  const list=$(root+'[data-step-id=clearance] .puProblems li')
  assert.deepEqual(await list.locator('span:first-child').first().innerText(),'Fondo B1 · due mortase si incontrano a 30 mm da sinistra e 384 mm dal fronte')
  assert.equal(await list.count(),2)
  assert.doesNotMatch(await $(root+'[data-step-id=clearance]').innerText(),/\bG\d+\b|J\d+_\d+/)
  assert.equal(await $('#host .joint-alerts button[data-act=showConflict]').count(),2)
  await list.nth(1).locator('[data-act=showConflict]').click()
  assert.match(await $('#host .conflict-bar p').innerText(),/^2 \/ 2\s+Fondo B1 · due mortase si incontrano a 1530 mm/)
  assert.equal(await $('#host .conflict-mark span').innerText(),'si sovrappongono di 4,5 mm')
  await $('#host .conflict-bar [data-spot=close]').click()
})
await tryOnce('tassello in legno spostato a mano: limiti, verifica immediata e un passaggio',async()=>{
  await $(root+'[data-step-id=clearance] [data-act=solveConflict]').first().click()
  const quote=$(editor+'[name=woodMM]'),warning=$(editor+'[data-warning]'),apply=$(editor+'[data-ix=apply-row]')
  await quote.first().waitFor()
  assert.deepEqual(await quote.evaluateAll(l=>l.map(e=>e.value)),['30','280','530','780','1030','1280','1530'])
  assert.match(await $(editor+'[data-wood-line="0"] small').innerText(),/^Incontra un’altra mortasa su B1 · 4,5 mm di troppo$/)
  await quote.first().fill('5')
  assert.match(await warning.innerText(),/^Tassello 1 · il centro deve stare fra 21,5 e 1538,5 mm/)
  assert.equal(await apply.isDisabled(),true)
  await quote.first().fill('70')
  assert.match(await warning.innerText(),/Il tassello 7 incontra la mortasa di un altro giunto su B1 · ancora 4,5 mm\.$/)
  assert.equal(await apply.isDisabled(),true)
  await quote.last().fill('1490')
  assert.equal(await warning.innerText(),'')
  assert.match(await $(editor+'[data-wood]').innerText(),/^Quote scelte a mano\. Conflitto risolto\.$/)
  // Il trascinamento si ferma al passo minimo dal tassello vicino.
  const handle=$('#ixFasteners [data-wood-handle="1"]'),b=await handle.boundingBox()
  await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down()
  await page.mouse.move(b.x-400,b.y+b.height/2,{steps:8});await page.mouse.up()
  assert.equal(await quote.nth(1).inputValue(),'110')
  assert.equal(await warning.innerText(),'')
  await apply.click()
  await $('#ixFasteners [data-ix=done]').click()
},async q=>{
  assert.deepEqual(q.fastenerOverrides,{'Z2|B1':{mode:'wood',wood:[70,110,530,780,1030,1280,1490]}})
  assert.equal(await $(root+'[data-phase=verifica] em').isVisible(),false)
})
await tryOnce('usa regola del progetto: la quota manuale si toglie in un passaggio',async()=>{
  await section('giunti','joints')
  await $(root+'[data-act=editJoints]').click()
  const list=$('#ixFasteners [name=position]')
  await list.selectOption(await list.locator('option').evaluateAll(l=>l.find(o=>o.textContent.includes('Z2 ↔ B1')).value))
  await $('#ixFasteners [data-ix=choose][data-kind=auto]').click()
  await $('#ixFasteners [data-ix=done]').click()
},async q=>{
  assert.equal(q.fastenerOverrides,undefined)
  assert.equal(await $(root+'[data-phase=verifica] em').innerText(),'1')
})
// Difetti trovati in revisione: ogni prova riparte da un esempio sintetico.
await test('vista del conflitto: Esc dal modello e cambio di fase tornano al mobile intero',async()=>{
  await load(madia('Zoccolo stretto',q=>{q.base=80;q.floorSides=true;q.fastening='cam34'}))
  await section('verifica','controlli')
  const before=await project(),show=async()=>{await rows().first().locator('[data-act=showConflict]').click();await $('#host .conflict-bar').waitFor()}
  await show()
  await page.evaluate(()=>document.activeElement.blur())
  await page.keyboard.press('Escape')
  assert.equal(await $('#host .conflict-bar').count(),0)
  assert.equal(await $('#host').getAttribute('data-conflict'),null)
  await show()
  // Aprire un'altra sezione della stessa fase non chiude la vista.
  await $(root+'[data-fold=controlli]').click()
  assert.equal(await $('#host .conflict-bar').count(),1)
  await phase('ingombro')
  assert.equal(await current(),'ingombro')
  assert.equal(await $('#host .conflict-bar').count(),0)
  assert.equal(await $('#host').getAttribute('data-conflict'),null)
  assert.deepEqual(await project(),before)
})
await load({...newProject(0),t:19,method:'none',name:'Senza tasselli'})
await tryOnce('senza DOMINO: KV/MSV D8 dal pannello dispone i connettori e i tre livelli si calcolano',async()=>{
  await section('giunti','joints')
  await set('common.fastening','d8')
},async q=>{
  assert.equal(q.fastening,'d8');assert.equal(q.clamping,'mid');assert.equal(q.method,'none')
  const texts=await $(root+'.puLevel small').allInnerTexts()
  assert.equal(texts.length,3)
  for(const t of texts)assert.match(t,/^18 KV · 0 MSV · 0 tasselli a secco/)
  assert.equal(await $(root+'.puLevel[data-value=mid]').getAttribute('aria-pressed'),'true')
})
await load({...newProject(0),t:19,backMode:'groove',fastening:'cam34',name:'Schiena in cava'})
await tryOnce('quota manuale davanti alla cava: l’editor si ferma al tratto utile, come il calcolo',async()=>{
  await section('giunti','joints')
  await $(root+'[data-act=editJoints]').click()
  const list=$('#ixFasteners [name=position]')
  await list.selectOption(await list.locator('option').evaluateAll(l=>l.find(o=>o.textContent.includes('C1 ↔ F1')).value))
  await $('#ixFasteners [data-ix=positions]').click()
  const quote=$(editor+'[name=woodMM]'),warning=$(editor+'[data-warning]'),apply=$(editor+'[data-ix=apply-row]')
  await quote.first().waitFor()
  assert.deepEqual(await quote.evaluateAll(l=>l.map(e=>e.value)),['50','237,7'])
  // 284 mm stanno nel contatto (306) ma la mortasa entrerebbe nella cava.
  await quote.last().fill('284')
  assert.match(await warning.innerText(),/^Tassello 2 · il centro deve stare fra 21,5 e 266,2 mm/)
  assert.equal(await apply.isDisabled(),true)
  await quote.last().fill('266')
  assert.equal(await warning.innerText(),'')
  await apply.click()
  await $('#ixFasteners [data-ix=done]').click()
},async q=>{
  assert.deepEqual(Object.keys(q.fastenerOverrides),['C1|F1'])
  assert.deepEqual(q.fastenerOverrides['C1|F1'][0].wood,[50,266])
})
await test('quote manuali sotto la Fascia di carico: il percorso lo segnala fra le cose da verificare',async()=>{
  const q={...newProject(0),t:19,name:'Ripiano carico',fastenerOverrides:{'R1.1|F1':{mode:'wood',wood:[60,240]}}}
  await load(q)
  await section('verifica','controlli')
  assert.equal(await rows().filter({hasText:'quote manuali lasciano'}).count(),0)
  await load({...q,name:'Ripiano molto carico',load:{...q.load,kg:120}})
  await section('verifica','controlli')
  assert.match(await rows().filter({hasText:'quote manuali lasciano'}).first().innerText(),/R1\.1 ↔ F1 · le quote manuali lasciano 2 tasselli dove interasse e Fascia di carico ne chiedono 6\./)
  assert.deepEqual((await project()).fastenerOverrides,q.fastenerOverrides)
})
// Difetti della revisione: ritorno allo zoccolo, livello Massimo con eccentrici, fuoco da tastiera.
await load(madia('Ritorno allo zoccolo',q=>{q.base=80;q.floorSides=true;q.fastening='cam34'
  q.fastenerOverrides=Object.fromEntries(['Z1|F1','Z1|F2','Z2|F1','Z2|F2'].map(k=>[k,[{key:'cam34',at:null,wood:[51]}]]))}))
await tryOnce('ritorno allo zoccolo: le scelte sui giunti delle traverse si tolgono nello stesso passaggio',async()=>{
  await section('verifica','controlli');assert.equal(await rows().count(),0)
  await section('ingombro','appoggio');await support('plinth')
},async q=>{
  assert.equal(q.floorSides,false);assert.equal(q.fastenerOverrides,undefined)
  assert.match(await told(),/Tolte 4 scelte per singolo giunto: con «Zoccolo» quei giunti non esistono più\./)
  await section('verifica','controlli')
  assert.equal(await rows().filter({hasText:'senza posizione'}).count(),0)
  assert.equal(await $(root+'[data-phase=giunti] em').isVisible(),false)
  await section('ingombro','appoggio')
})
await load({...newProject(),name:'Cava e ritorno',backMode:'groove',plinth:{...plinthDefaults(),rear:5}})
await test('andata e ritorno: la traversa posteriore torna alla quota di prima, un passaggio per verso',async()=>{
  const start=await project()
  await section('ingombro','appoggio');await support('sides')
  const down=await project()
  assert.ok(down.plinth.rear>5);assert.deepEqual(down.plinth.rearBefore,{field:'rear',to:down.plinth.rear,from:5})
  await support('plinth')
  assert.match(await told(),/Traversa posteriore riportata a 5 mm dal retro\./)
  assert.deepEqual(await project(),start)
  await undo();assert.deepEqual(await project(),down)
  await undo();assert.deepEqual(await project(),start)
})
await load({...newProject(),name:'Massimo con eccentrici',fastening:'cam34',clamping:'max',floorSides:true})
await test('Massimo con eccentrici: il testo dice che cosa succede allo zoccolo e i fianchi a terra non danno avvisi',async()=>{
  await section('giunti','joints')
  assert.match(await $(root+'[data-step-id=joints]').innerText(),/Sullo zoccolo un eccentrico dove c’è posto, altrimenti i tasselli\./)
  assert.doesNotMatch(await $(root+'.puLevel[data-value=max] small').innerText(),/avvis/)
  await section('verifica','controlli')
  assert.equal(await rows().filter({hasText:'troppo corto'}).count(),0)
})
await test('vista del conflitto da tastiera: alla chiusura il fuoco torna a «Mostra nel modello»',async()=>{
  await load(madia('Fuoco da tastiera',q=>{q.base=80;q.floorSides=true;q.fastening='cam34'}))
  await section('verifica','controlli')
  for(const close of [()=>page.keyboard.press('Escape'),()=>page.keyboard.press('Space')]){
    await rows().first().locator('[data-act=showConflict]').focus();await page.keyboard.press('Space')
    await $('#host .conflict-bar').waitFor()
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.spot),'close')
    await close()
    assert.equal(await $('#host .conflict-bar').count(),0)
    assert.deepEqual(await page.evaluate(()=>[document.activeElement.dataset.act,document.activeElement.dataset.spot]),['showConflict','0'])
  }
})
// Il predefinito vale per i mobili nuovi: un file aperto resta com'è, un modello del catalogo nasce in betulla 18.
await test('catalogo: un esempio si apre in betulla 18 mm e il mobile di prima resta in cronologia',async()=>{
  await load({...newProject(),name:'Rovere di prima'})
  const before=await project()
  assert.deepEqual([before.mat,before.t],['rovere',20])
  await section('scocca','material')
  assert.match(await $(root+'[data-fold=material]').innerText(),/Rovere naturale · 20 mm/)
  await $('#file').click()
  await $('#chooseMobile [data-family=cabinet]').click()
  await $('#chooseMobile [data-item=hardware]').click()
  await $('#chooseMobile [data-start=design]').click()
  await $('#percorso').waitFor()
  const q=await project()
  assert.deepEqual([q.name,q.mat,q.t,q.grain],['Madia con ante e cassetti','betulla',18,true])
  await section('scocca','material')
  assert.match(await $(root+'[data-fold=material]').innerText(),/Multistrato di betulla · 18 mm/)
  assert.deepEqual((await sheetNames('material')).filter(n=>n.includes('*')),['18*'])
  await section('verifica','controlli')
  assert.equal(await rows().count(),0)
  await undo()
  assert.deepEqual(await project(),before)
})
// Selezione nel modello per fase: il modo di puntamento decide che cosa risponde al clic.
// I punti si cercano con il puntatore su una griglia intorno al centro della vista, come farebbe l'utente.
const frames=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
const points=(kind,dir=1,max=1)=>page.evaluate(async([kind,dir,max])=>{
  const host=document.querySelector('#host'),canvas=host.querySelector('canvas'),b=canvas.getBoundingClientRect(),list=[]
  const wait=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
  scan:for(let dx=-190;dx<=190;dx+=10)for(const dy of [0,-26,26,-52,52,-78,78,-104,104]){
    const x=Math.round(b.left+b.width/2+dir*dx),y=Math.round(b.top+b.height/2+dy)
    if(document.elementFromPoint(x,y)!==canvas)continue
    canvas.dispatchEvent(new PointerEvent('pointermove',{clientX:x,clientY:y,bubbles:true,pointerType:'mouse',pointerId:1,isPrimary:true}))
    if(kind!=='move')await wait()
    const face=host.querySelectorAll('.dq-preselect polygon:not(.dq-prevano)').length,vano=host.querySelectorAll('.dq-prevano').length
    if(kind==='face'?face&&canvas.style.cursor==='pointer':kind==='vano'?vano&&canvas.style.cursor==='cell':canvas.style.cursor===kind)list.push([x,y])
    if(list.length>=max)break scan
  }
  canvas.dispatchEvent(new PointerEvent('pointerleave'))
  return list
},[kind,dir,max])
const over=async at=>{
  await page.mouse.move(...at);await frames()
  return page.evaluate(()=>[document.querySelectorAll('#host .dq-preselect polygon:not(.dq-prevano)').length,document.querySelectorAll('#host .dq-prevano').length,document.querySelector('#host canvas').style.cursor])
}
const tap=async at=>{await page.mouse.move(...at);await frames();await page.mouse.click(...at);await frames()}
const card=()=>$('#host .dq-card').isVisible(),chosen=()=>$('#selected').innerText()
const pill=()=>$('#aim .aimText').textContent(),quote=$('#host [data-direct-value]')
const close=async()=>{await page.keyboard.press('Escape');await frames()}
let fianco,ripiano
await load({...newProject(),name:'Selezione nel modello'})
await test('scocca e ingombro: la superficie si accende e apre la sua quota, come prima',async()=>{
  await section('scocca','material')
  assert.equal(await pill(),'Clic sul modello: misure')
  ;[fianco]=await points('face',-1)
  assert.ok(fianco,'nessuna superficie risponde')
  for(const p of ['scocca','ingombro']){
    await phase(p)
    assert.deepEqual(await over(fianco),[1,0,'pointer'],p)
    await tap(fianco)
    assert.equal(await card(),true,p);assert.match(await chosen(),/^F2 · Fianco destro/,p)
    await close()
    assert.equal(await chosen(),'')
  }
})
await test('frontali: la scocca è inerte, il clic sceglie il vano nel pannello e non entra in cronologia',async()=>{
  await section('frontali','hardware')
  assert.equal(await pill(),'Clic sul modello: vani')
  assert.match(await $('#hint').innerText(),/^Tocca un vano per sceglierlo nel pannello$/)
  const before=await project(),undoable=await $('#undo').isEnabled()
  assert.deepEqual(await over(fianco),[0,0,''])
  await tap(fianco)
  assert.equal(await card(),false);assert.equal(await chosen(),'')
  const [left]=await points('vano',1),[right]=await points('vano',-1)
  assert.ok(left&&right,'nessun vano risponde')
  assert.deepEqual(await over(right),[0,1,'cell'])
  await tap(right)
  assert.equal(await field('pickBay').inputValue(),'2')
  await tap(left)
  assert.equal(await field('pickBay').inputValue(),'0')
  assert.equal(await card(),false);assert.equal(await chosen(),'')
  assert.deepEqual(await project(),before);assert.equal(await $('#undo').isEnabled(),undoable)
  // Con la sola sezione dei tipi aperta, il clic apre «Frontale per spazio» sul vano scelto.
  await $(root+'[data-fold=hardware]').click()
  await tap(right)
  assert.equal(await $(root+'[data-fold=hardware]').getAttribute('aria-expanded'),'true')
  assert.equal(await field('pickBay').inputValue(),'2')
})
await test('interni: fianchi e schiena non aprono quote, il vano si sceglie; ripiani e divisori restano vivi',async()=>{
  await section('interni','shelves')
  assert.equal(await pill(),'Clic sul modello: vani')
  assert.deepEqual(await over(fianco),[0,0,''])
  await tap(fianco)
  assert.equal(await card(),false);assert.equal(await chosen(),'')
  const before=await project(),[right]=await points('vano',-1),[left]=await points('vano',1)
  await tap(left)
  assert.equal(await $(root+'#pu-shelves [data-decision=pickBay]').inputValue(),'0')
  await tap(right)
  assert.equal(await $(root+'#pu-shelves [data-decision=pickBay]').inputValue(),'2')
  assert.equal(await card(),false);assert.equal(await chosen(),'')
  assert.deepEqual(await project(),before)
  ;[ripiano]=await points('face',1)
  assert.ok(ripiano,'nessun ripiano risponde')
  await tap(ripiano)
  assert.equal(await card(),true);assert.match(await chosen(),/Ripiano|Divisorio/)
})
await tryOnce('interni: la quota confermata sul pezzo interno vale un passaggio',async()=>{
  await quote.fill(String(Number((await quote.inputValue()).replace(',','.'))+10))
  await quote.press('Enter')
})
await undo();await close()
await test('bozza di quota al cambio di fase: resta aperta, un solo esito e un solo passaggio',async()=>{
  await section('interni','shelves')
  await tap(ripiano)
  const before=await project(),value=String(Number((await quote.inputValue()).replace(',','.'))+10)
  await quote.fill(value);await frames()
  await phase('frontali')
  assert.equal(await card(),true);assert.equal(await quote.inputValue(),value)
  assert.deepEqual(await project(),before)
  await quote.press('Enter');await frames()
  assert.notDeepEqual(await project(),before)
  // Confermata la quota, il pezzo che ai Frontali non appartiene si lascia.
  assert.equal(await card(),false);assert.equal(await chosen(),'')
  await undo()
  assert.deepEqual(await project(),before)
  // Esc la annulla: nessun passaggio.
  await phase('interni');await tap(ripiano)
  await quote.fill(value);await frames()
  await phase('giunti')
  assert.equal(await card(),true)
  await quote.press('Escape');await frames()
  assert.equal(await card(),false);assert.equal(await chosen(),'')
  assert.deepEqual(await project(),before)
})
await test('giunti e riepilogo: superfici inerti, i bollini aprono il giunto',async()=>{
  await section('giunti','joints')
  await set('common.fastening','d8')
  assert.equal(await pill(),'Clic sul modello: giunti')
  for(const p of ['giunti','verifica']){
    await phase(p)
    assert.deepEqual(await over(fianco),[0,0,''],p)
    await tap(fianco)
    assert.equal(await card(),false,p);assert.equal(await chosen(),'',p)
  }
  assert.equal(await pill(),'Clic sul modello: solo vista')
  await phase('giunti')
  await $('#host .joint-alerts button[data-act=editJoints]').first().click()
  await $('#ixFasteners .joint-rule').waitFor()
  await $('#ixFasteners [data-ix=done]').click()
  await undo()
})
await test('pillola: dice il modo di ogni fase; la scelta a mano vale fino al cambio di sezione o di fase',async()=>{
  const modes={tipo:'misure',ingombro:'misure',scocca:'misure',interni:'vani',frontali:'vani',giunti:'giunti',verifica:'solo vista'}
  for(const [p,mode] of Object.entries(modes)){await phase(p);assert.equal(await pill(),'Clic sul modello: '+mode)}
  // Finché manca lo strumento che tinge, il colore non si offre.
  assert.deepEqual(await $('#aim select option').allInnerTexts(),['Misure dei pezzi','Vani','Giunti','Solo vista'])
  await section('frontali','hardware')
  assert.equal(await $('#aim .aimAuto').isVisible(),false)
  await $('#aim select').selectOption('misure')
  assert.equal(await pill(),'Clic sul modello: misure');assert.equal(await $('#aim .aimAuto').isVisible(),true)
  assert.deepEqual(await over(fianco),[1,0,'pointer'])
  await tap(fianco)
  assert.equal(await card(),true);assert.match(await chosen(),/^F2 · Fianco destro/)
  // «Automatico» torna al modo della fase e lascia il pezzo che non gli appartiene.
  await $('#aim .aimAuto').click()
  assert.equal(await pill(),'Clic sul modello: vani');assert.equal(await $('#aim .aimAuto').isVisible(),false)
  assert.equal(await card(),false);assert.equal(await chosen(),'')
  // Cambio di sezione e cambio di fase: la scelta a mano decade.
  await $('#aim select').selectOption('giunti')
  assert.equal(await pill(),'Clic sul modello: giunti')
  await $(root+'[data-fold=hardware]').click()
  assert.equal(await pill(),'Clic sul modello: vani')
  await $('#aim select').selectOption('vista')
  assert.equal(await $('#host').getAttribute('data-aim'),'vista')
  await phase('scocca')
  assert.equal(await pill(),'Clic sul modello: misure');assert.equal(await $('#aim .aimAuto').isVisible(),false)
  // Modo «vani» forzato fuori da Interni e Frontali: il vano si sceglie, il pannello resta dov'è.
  await $('#aim select').selectOption('vani')
  const [vano]=await points('vano',1)
  await tap(vano)
  assert.equal(await current(),'scocca');assert.equal(await card(),false)
  assert.equal(await $('#targetBay').evaluate(e=>getComputedStyle(e).visibility),'visible')
})
await test('elenco dei pezzi aperto: i clic sul modello restano suoi, in ogni modo',async()=>{
  await section('frontali','hardware')
  assert.deepEqual(await over(fianco),[0,0,''])
  await $(root+'header [data-act=modelComponents]').click()
  await $('#host[data-components]').waitFor()
  assert.equal(await $('#aim').isVisible(),false)
  // La scheda sposta il modello: la superficie si cerca di nuovo, e risponde.
  const [face]=await points('face',-1)
  assert.ok(face,'con l’elenco aperto nessuna superficie risponde')
  await close()
  assert.equal(await $('#host[data-components]').count(),0)
  assert.equal(await $('#aim').isVisible(),true)
  assert.deepEqual(await over(fianco),[0,0,''])
})
await test('pillola su telefono: resta visibile, senza coprire i comandi delle viste e dell’inquadratura',async()=>{
  await page.setViewportSize({width:390,height:844})
  await phase('verifica');await frames()
  const box=s=>$(s).boundingBox(),apart=(a,b)=>a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y
  const [at,cam,zoom,stage]=[await box('#aim'),await box('#cam'),await box('#zoom'),await box('#stage')]
  await page.setViewportSize({width:1440,height:900})
  assert.ok(at&&at.height>=30&&at.x>=stage.x&&at.x+at.width<=stage.x+stage.width&&at.y+at.height<=stage.y+stage.height,JSON.stringify(at))
  assert.ok(cam&&zoom&&apart(at,cam)&&apart(at,zoom),'la pillola copre un altro comando')
})
await test('cassettiera: il clic su un frontale sceglie il vano, senza scheda',async()=>{
  await load(JSON.parse(readFileSync(new URL('../Esempi/Cassettiera con guide a scomparsa.incastro.json',import.meta.url),'utf8')))
  await section('frontali','hardware')
  const before=await project(),[front]=await points('vano',1)
  assert.ok(front,'nessun vano risponde sui cassetti')
  await tap(front)
  assert.equal(await card(),false);assert.equal(await chosen(),'')
  assert.deepEqual(await project(),before)
  // Lo stesso punto, nella Scocca, è il frontale del cassetto con la sua quota.
  await phase('scocca')
  assert.deepEqual(await over(front),[1,0,'pointer'])
  await tap(front)
  assert.equal(await card(),true);assert.match(await chosen(),/^CF\d.* · Frontale/)
  await close()
})
await test('maniglie: si trascinano solo nella loro sezione',async()=>{
  await load(JSON.parse(readFileSync(new URL('../Esempi/Madia a spazi misti.incastro.json',import.meta.url),'utf8')))
  await section('frontali','hardware')
  assert.deepEqual(await points('move'),[])
  await section('frontali','handles')
  assert.match(await $('#hint').innerText(),/Trascina una maniglia per spostarla$/)
  const [grip]=await points('move')
  assert.ok(grip,'nessuna maniglia risponde')
  // Tornando a «Frontale per spazio» la stessa maniglia non si muove più.
  await $(root+'[data-step-id=hardware] .puFields').click({position:{x:4,y:4}})
  assert.notEqual((await over(grip))[2],'move')
})
await test('ripiani passanti: il vano porta con sé la sua fila',async()=>{
  await load(JSON.parse(readFileSync(new URL('../Esempi/Armadio con schiena mista.incastro.json',import.meta.url),'utf8')))
  await section('interni','columns')
  const before=await project(),row=()=>$(root+'[data-do=pickRow][aria-pressed=true]').getAttribute('data-value')
  const all=await points('vano',1,40),rows=new Set()
  assert.ok(all.length>3,'pochi vani rispondono: '+all.length)
  for(const at of all){await tap(at);rows.add(await row())}
  assert.ok(rows.size>1,'file toccate: '+[...rows])
  assert.equal(await card(),false);assert.deepEqual(await project(),before)
})
await test('tavolo: senza vani il clic resta alle misure',async()=>{
  await load(JSON.parse(readFileSync(new URL('../Esempi/Tavolo in massello.incastro.json',import.meta.url),'utf8')))
  for(const p of await $(root+'li:not([hidden]) [data-phase]').evaluateAll(l=>l.map(b=>b.dataset.phase))){
    await phase(p)
    assert.match(await pill(),/: (misure|giunti|solo vista)$/,p)
  }
  assert.deepEqual(await $('#aim select option').allInnerTexts(),['Misure dei pezzi','Giunti','Solo vista'])
})
// Vani sul retro: lo spazio dietro la schiena interna passa da «vuoto» a vani. Esempio sintetico: bancone su ruote.
// Stanno prima della prova senza WebGL, che apre una seconda pagina sullo stesso archivio del browser.
const {bancone}=await import('./retro-esempio.js')
const rearRow=()=>$(root+'[data-step-id=smart] .puRear').innerText()
const rearNote=()=>$(root+'[data-step-id=smart] .puStepAlert').evaluate(e=>e.hidden?'':e.textContent)
const folds=()=>$(root+'[data-fold]').evaluateAll(l=>l.map(b=>b.dataset.fold))
const rearFields=s=>$(root+'[data-step-id='+s+'] input[data-decision]').evaluateAll(l=>l.map(e=>e.dataset.decision+'='+e.value+(e.disabled?' fisso':'')))
const warnings=async()=>{await phase('verifica');return $(root+'[data-fold=controlli] small').innerText()}
await load({...bancone(),name:'Bancone su ruote'})
const calm=await warnings()
await tryOnce('vani sul retro: lo spazio dietro la schiena passa da vuoto a vani in un passaggio',async()=>{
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
  const list=await folds()
  assert.deepEqual(list.filter(k=>k.startsWith('retro')),['retroVani','retroRipiani'])
  assert.match(await $(root+'[data-fold=retroVani]').innerText(),/Vani sul retro\s+1 vano/)
  await phase('scocca')
})
await tryOnce('vani sul retro: il numero di vani vale un passaggio',async()=>{
  await $(root+'[data-go=interni][data-step=retroVani]').click()
  assert.equal(await current(),'interni')
  await set('rear.bays',2)
},async q=>{
  assert.deepEqual(q.rearSide,{bays:[{n:0,levels:[]},{n:0,levels:[]}],widths:[]})
  assert.deepEqual(await rearFields('retroVani'),['rear.width.0=553','rear.width.1=553 fisso'])
  assert.match(await stepText('retroVani'),/Da sinistra a destra guardando il retro: il vano retro 1 tocca F2\./)
  assert.match(await stepText('retroVani'),/Cassetti, ante e accessori restano sul fronte\./)
})
await tryOnce('vani sul retro: il numero di ripiani di un vano vale un passaggio',async()=>{
  await section('interni','retroRipiani')
  await $(root+'[data-do=rear][data-value="pick.1"]').click()
  await set('rear.shelves.1',2)
},async q=>{
  assert.deepEqual(q.rearSide.bays,[{n:0,levels:[]},{n:2,levels:[]}])
  assert.deepEqual(await rearFields('retroRipiani'),['rear.board.RT2.1=256','rear.board.RT2.2=530'])
  assert.match(await $(root+'[data-fold=retroRipiani]').innerText(),/Ripiani sul retro\s+2 ripiani/)
})
await tryOnce('vani sul retro: la quota di un ripiano vale un passaggio e si può ridistribuire',()=>set('rear.board.RT2.2',600),async q=>{
  assert.deepEqual(q.rearSide.bays[1].levels,[256,600])
  assert.equal(await $(root+'[data-step-id=retroRipiani] [data-do=rear][data-value="uniformHeight.1"]').getAttribute('aria-label'),'Distribuisci in modo uniforme i ripiani del vano retro 2')
})
await test('vani sul retro: pezzi in distinta e nel riepilogo, nessun avviso nuovo, nessun campo doppio e niente che sporga',async()=>{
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
      const wide=await $(root+'.puPanel').evaluate(panel=>[panel,...panel.querySelectorAll('.puBody,.puBody>section,.puRear,.puActions')].filter(e=>e.scrollWidth>e.clientWidth).map(e=>e.tagName+'.'+e.className+' '+e.scrollWidth+'>'+e.clientWidth))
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
await test('vani sul retro: a modello ruotato il clic su un vano del retro lo sceglie nella sua sezione',async()=>{
  await section('interni','retroRipiani')
  assert.equal(await pill(),'Clic sul modello: vani')
  const before=await project(),b=await $('#host canvas').boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2
  const pressed=()=>$(root+'[data-step-id=retroRipiani] [data-do=rear][aria-pressed=true]').innerText()
  // Dal fronte il retro non risponde; mezzo giro e viene verso chi guarda.
  const shown=new Set()
  for(const at of await points('vano',1,40)){await tap(at);shown.add(await pressed())}
  assert.deepEqual([...shown],['Vano retro 2'])
  await page.mouse.move(x+300,y+300);await page.mouse.down();await page.mouse.move(x+300-b.height/2,y+300,{steps:20});await page.mouse.up();await frames()
  const spots=await points('vano',1,40)
  assert.ok(spots.length>3,'pochi punti del retro rispondono: '+spots.length)
  for(const at of spots){await tap(at);shown.add(await pressed())}
  assert.deepEqual([...shown].sort(),['Vano retro 1','Vano retro 2'])
  assert.equal(await card(),false);assert.deepEqual(await project(),before)
  await $('[data-act=resetView]').first().click();await frames()
})
await tryOnce('vani sul retro: «Torna vuoto» riporta lo spazio a vuoto in un passaggio',async()=>{
  await section('scocca','smart')
  assert.match(await rearRow(),/425 mm · 2 vani, 2 ripiani/)
  await $(root+'[data-do=rear][data-value=off]').click()
},async q=>{
  assert.equal(q.rearSide,undefined)
  assert.match(await rearRow(),/425 mm · vuoto\s+Usa come vani sul retro/)
  assert.equal(await rearNote(),'')
  await phase('interni')
  assert.ok(!(await folds()).some(k=>k.startsWith('retro')))
  await phase('scocca')
})
await undo()
await tryOnce('vani sul retro: schiena spostata sotto i 100 mm, i vani escono nello stesso passaggio e l’app lo dice',async()=>{
  assert.ok((await project()).rearSide,'i vani sul retro dovevano essere tornati')
  await section('scocca','smart')
  await set('backInset',50)
},async q=>{
  assert.equal(q.backInset,50);assert.equal(q.rearSide,undefined)
  assert.equal(await rearNote(),'Vani sul retro rimossi: 1 divisorio e 2 ripiani. Annulla ripristina. Per usare il retro servono almeno 100 mm dietro la schiena.')
  assert.match(await stepText('smart'),/Dietro la schiena restano 50 mm\. Per usare il retro servono almeno 100 mm dietro la schiena\.$/)
  assert.equal(await $(root+'[data-step-id=smart] .puRear').count(),0)
  assert.equal(await $(root+'[data-do=rear]').count(),0)
  assert.equal(await $('#toast').isVisible(),false)
})
await undo()
await tryOnce('vani sul retro: con la schiena in scanalatura i vani escono, la nota resta e il comando non c’è',async()=>{
  assert.ok((await project()).rearSide,'i vani sul retro dovevano essere tornati')
  assert.equal(await rearNote(),'')
  await set('backMode','groove')
},async q=>{
  assert.equal(q.backMode,'groove');assert.equal(q.rearSide,undefined)
  assert.equal(await rearNote(),'Vani sul retro rimossi: 1 divisorio e 2 ripiani. Annulla ripristina. I vani sul retro richiedono la schiena «Interna con DOMINO».')
  assert.equal(await $(root+'[data-step-id=smart] .puRear').count(),0)
  assert.equal(await $(root+'[data-do=rear]').count(),0)
})
await test('vista semplificata senza WebGL: lo stesso modo di puntamento',async()=>{
  const plain=await context.newPage()
  plain.on('pageerror',e=>errors.push(e.stack))
  plain.setDefaultTimeout(6000)
  await plain.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(type,...rest){return type==='webgl2'?null:original.call(this,type,...rest)}
  })
  try{
    await plain.goto(url)
    await plain.waitForSelector('html[data-ready=true]',{state:'attached'})
    const at=s=>plain.locator(s)
    if(await at('#chooseMobile').isVisible())await at('#chooseMobile [data-start=exit]').first().click()
    await at('input[type=file]').first().setInputFiles({name:'prova.incastro.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...newProject(),name:'Senza WebGL'}))})
    await plain.waitForFunction(()=>document.querySelector('#projectName')?.textContent==='Senza WebGL')
    await at('#host .simple-view').waitFor()
    // Un punto in cui il pannello cercato è quello in vista.
    const spot=prefix=>plain.evaluate(prefix=>{
      const b=document.querySelector('#host .simple-view').getBoundingClientRect()
      for(let x=b.left+6;x<b.right;x+=5)for(let y=b.top+6;y<b.bottom;y+=5)if(document.elementFromPoint(x,y)?.closest('[data-panel]')?.dataset.panel.startsWith(prefix))return [x,y]
    },prefix)
    const picked=()=>at('#selected').innerText()
    await at('#percorso [data-phase=scocca]').click()
    const side=await spot('F2'),shelf=await spot('R3.')
    assert.ok(side&&shelf,'pannelli non trovati')
    await plain.mouse.click(...side)
    assert.match(await picked(),/^F2 · Fianco destro/)
    await plain.keyboard.press('Escape')
    await at('#percorso [data-phase=frontali]').click()
    assert.equal(await at('#aim .aimText').textContent(),'Clic sul modello: vani')
    await plain.mouse.click(...side)
    assert.equal(await picked(),'')
    // Un ripiano non si sceglie: vale il vano in cui sta.
    await plain.mouse.click(...shelf)
    assert.equal(await picked(),'');assert.equal(await at('#percorso [data-decision=pickBay]').first().inputValue(),'2')
    await at('#percorso [data-phase=giunti]').click()
    await plain.mouse.click(...shelf)
    assert.equal(await picked(),'')
    await at('#percorso [data-phase=interni]').click()
    await plain.mouse.click(...shelf)
    assert.match(await picked(),/^R3\./)
  }finally{await plain.close()}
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
