// Collaudo nel browser del montaggio automatico: le tre domande del passo
// «Tasselli DOMINO e serraggio», i meccanici essenziali, la sequenza manuale
// con la scelta di più giunti. Uso: node test/demo-montaggio.mjs <html>
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {newProject} from '../src/mobile.js'
import {kitchenExample} from '../src/cucina.js'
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
const $=s=>page.locator(s),root='#percorso ',ui='#ixFasteners '
const project=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('incastro.progetto.v1')))
const kitchen=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('incastro.cucina.v1')))
const passed=[],failed=[]
const test=async(name,run)=>{try{await run();passed.push(name)}catch(e){failed.push(name+'\n   '+e.message.split('\n').slice(0,8).join('\n   '))}}
// Ogni conferma vale un solo passaggio: un Annulla torna al progetto di prima, Ripeti a quello di dopo.
const once=async(run,check,read=project)=>{
  const before=await read()
  await run()
  const after=await read()
  assert.notDeepEqual(after,before,'nessun effetto')
  await check?.(after,before)
  await $('#undo').click()
  assert.deepEqual(await read(),before,'più passaggi in cronologia')
  await $('#redo').click()
  assert.deepEqual(await read(),after,'ripeti')
  return after
}
const load=async(q,kind='')=>{
  if(await $('#dialog[open]').count())await page.keyboard.press('Escape')
  if(await $('#chooseMobile').isVisible())await $('#chooseMobile [data-start=exit]').first().click()
  await $('input[type=file]').first().setInputFiles({name:'prova'+kind+'.incastro.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(q))})
  await page.waitForFunction(n=>document.querySelector('#projectName')?.textContent===n,q.name)
  await $('#percorso').waitFor()
}
const step=async()=>{
  if(await $(root+'[aria-current=step]').getAttribute('data-phase')!=='giunti')await $(root+'[data-phase=giunti]').click()
  const fold=$(root+'[data-fold=joints]')
  if(await fold.getAttribute('aria-expanded')==='false')await fold.click()
}
const here=root+'[data-step-id=joints] '
const asks=()=>$(here+'.puAsk>legend').allInnerTexts()
const pressed=k=>$(here+'[data-do=assembly][data-value='+k+']').getAttribute('aria-pressed')
const answer=k=>$(here+'[data-do=assembly][data-value='+k+']').click()
const level=k=>$(here+'.puLevel[data-value='+k+']')
const lines=async k=>(await level(k).locator('small').allInnerTexts()).map(t=>t.replace(/\s/g,' '))
const title=()=>$(root+'[data-fold=joints] small').innerText()
const pin=ref=>$('#host .joint-alerts button[data-joint="'+ref+'"]')
const picked=()=>$(here+'.puPicked').innerText()
const apply=()=>$(here+'[data-do=applyJoints]')
const back=()=>$(here+'[data-do=ruleJoints]')
const effect=()=>$(here+'.puEffect dd').first().innerText()
// Bancone sintetico: 2000 × 900 × 700, quattro vani, senza zoccolo, betulla 18 mm.
const bench=(name,change)=>{
  const q={...newProject(1),name,w:2000,h:900,d:700,base:0,bays:[0,1,2,3].map(()=>({n:1,doors:0,levels:[]})),fastening:'domino'}
  change?.(q)
  return q
}
const corners=['C1|F1','C1|F2','B1|F1','B1|F2']

await $('#chooseMobile[open]').waitFor()
await $('#chooseMobile [data-start=design]').click()
await $('#percorso').waitFor()
await load(bench('Bancone'))
await step()
let essential
await test('le domande compaiono una sotto l’altra, ognuna solo quando ha senso',async()=>{
  assert.deepEqual(await asks(),['Il mobile si smonta?','Con che cosa si serra?'])
  assert.deepEqual([await pressed('dry'),await pressed('glued'),await pressed('wood'),await pressed('mixed')],['true','false','true','false'])
  assert.equal(await $(here+'[data-decision="common.fastening"]').count(),0)
  assert.equal(await $(here+'.puLevel').count(),0)
  // Prima di scegliere i connettori si legge quanti saranno e quanto costano.
  assert.equal((await $(here+'[data-do=assembly][data-value=mixed] small').innerText()).replace(/\s/g,' '),'Parte da Meccanici essenziali: 10 KV · 27,90 CHF')
  assert.match(await $(here).innerText(),/A secco i tasselli allineano ma non serrano/)
  assert.match(await title(),/^72 tasselli .* · Solo DOMINO$/)
  // Permanente: restano la prima domanda e la nota sulla colla.
  await once(()=>answer('glued'),async q=>{
    assert.equal(q.fastening,'glued')
    assert.deepEqual(await asks(),['Il mobile si smonta?'])
    assert.match(await $(here).innerText(),/tasselli in legno incollati/)
  })
  await $('#undo').click()
  assert.deepEqual(await asks(),['Il mobile si smonta?','Con che cosa si serra?'])
})
await test('«Tasselli in legno + connettori meccanici»: meccanici essenziali con il conteggio, e un Annulla torna indietro',async()=>{
  const before=await project()
  essential=await once(()=>answer('mixed'),async q=>{
    assert.deepEqual([q.fastening,q.clamping,q.fastenerOverrides,q.jointPattern],['d8','ess',undefined,undefined])
    assert.deepEqual(Object.keys(q).filter(k=>!(k in before)),['clamping'])
    assert.deepEqual(await asks(),['Il mobile si smonta?','Con che cosa si serra?','Quanti connettori?'])
    assert.equal(await $(here+'[data-decision="common.fastening"]').inputValue(),'d8')
    assert.deepEqual(await $(here+'[data-decision="common.fastening"] option').allInnerTexts(),['DOMINO KV/MSV D8','Eccentrici e tiranti','M6 con barilotto'])
    assert.equal(await level('ess').getAttribute('aria-pressed'),'true')
    assert.equal(await $(here+'[data-do=manualJoints]').getAttribute('aria-pressed'),'false')
    // Quanti connettori, su quali giunti, quanto costano.
    assert.deepEqual(await lines('ess'),['10 KV · 0 MSV · 64 tasselli a secco · 27,90 CHF · 30 min','8 sugli spigoli di scocca · 2 sul divisorio D2'])
    assert.match(await $(here).innerText(),/Due connettori su ogni spigolo della scocca\..*Zoccolo e schiena sui tasselli\./)
    assert.match(await title(),/^64 tasselli .* · 10 KV$/)
    assert.equal(await $(here+'.puManual').count(),0)
  })
  // Un Annulla riporta alle due domande e ai soli tasselli.
  await $('#undo').click()
  assert.deepEqual(await project(),before)
  assert.deepEqual(await asks(),['Il mobile si smonta?','Con che cosa si serra?'])
  await $('#redo').click()
  assert.deepEqual(await project(),essential)
})
await test('nel modello: azzurro dove si serra, e il bollino apre il giunto con la sua regola',async()=>{
  assert.equal(await $('#host .joint-alerts button[data-kind=clamp]').count(),6)
  assert.equal(await $('#host .joint-alerts button[data-kind=wood]').count(),12)
  assert.equal(await pin('D2|B1').innerText(),'1')
  assert.equal(await pin('C1|F1').innerText(),'2')
  assert.equal(await pin('C1|F1').getAttribute('aria-pressed'),null)
  assert.equal(await $('#hint').innerText(),'Tocca un bollino per aprire il giunto')
  await pin('D2|B1').click()
  await $(ui+'.joint-rule').waitFor()
  assert.equal(await $(ui+'.joint-rule').innerText(),'Essenziali · divisorio che spezza la luce · 1 KV al centro')
  assert.match(await $(ui+'.joint-general').innerText(),/^Meccanici essenziali: /)
  await $(ui+'[data-ix=done]').click()
  assert.deepEqual(await project(),essential)
})
await test('sequenza manuale: aprirla non cambia il progetto; tre basi, la sequenza e i gruppi',async()=>{
  await $(here+'[data-do=manualJoints]').click()
  assert.deepEqual(await project(),essential)
  assert.equal(await $(here+'[data-do=manualJoints]').getAttribute('aria-pressed'),'true')
  assert.equal(await level('ess').getAttribute('aria-pressed'),'false')
  assert.deepEqual(await $(here+'.puManual .puAsk>legend').allInnerTexts(),['Parti da','Cambia più giunti insieme'])
  assert.deepEqual(await $(here+'.puManual .puLevel b').allInnerTexts(),['Solo spigoli','Ogni divisorio','Due per giunto'])
  assert.match((await lines('min'))[0],/^8 KV · 0 MSV · 64 tasselli a secco · 22,32 CHF · 24 min$/)
  assert.match((await lines('mid'))[0],/^14 KV · 3 MSV · 64 tasselli a secco/)
  assert.match((await lines('max'))[0],/^24 KV · 6 MSV · 36 tasselli a secco/)
  assert.match(await $(here+'.puManual').innerText(),/Ora vale Meccanici essenziali/)
  assert.equal(await $(here+'[data-decision="common.jointPattern"]').inputValue(),'')
  assert.deepEqual(await $(here+'[data-do=pickGroup]').allInnerTexts(),['Spigoli di scocca · 4','Divisori · 6','Ripiani fissi · 8','Tutti · 18','Nessuno'])
  assert.equal(await picked(),'Nessun giunto scelto.')
  assert.equal(await apply().count(),0)
  // I bollini diventano interruttori e la riga sotto il modello lo dice.
  assert.equal(await $('#hint').innerText(),'Tocca un bollino per aggiungere o togliere il giunto dalla scelta')
  assert.equal(await pin('C1|F1').getAttribute('aria-pressed'),'false')
  assert.equal(await pin('C1|F1').getAttribute('data-act'),null)
  for(const b of await $(here+'.puLevel').all())assert.ok((await b.boundingBox()).height>=44)
})
await test('quattro spigoli scelti dai bollini e «Applica a 4 giunti»: un solo passaggio, con prima e dopo',async()=>{
  for(const ref of corners)await pin(ref).click()
  assert.deepEqual(await project(),essential,'scegliere i giunti non scrive nulla')
  assert.equal(await $('#dialog[open]').count(),0,'il bollino sceglie, non apre la finestra')
  for(const ref of corners)assert.equal(await pin(ref).getAttribute('aria-pressed'),'true')
  assert.equal(await $('#host .joint-alerts button[aria-pressed=true]').count(),4)
  assert.equal(await picked(),'4 giunti scelti · C1 ↔ F1, C1 ↔ F2, B1 ↔ F1, B1 ↔ F2')
  assert.equal(await $(here+'[data-do=pickGroup][data-value=corner]').getAttribute('aria-pressed'),'true')
  assert.equal(await $(here+'[data-do=pickGroup][data-value=all]').getAttribute('aria-pressed'),'false')
  assert.deepEqual(await $(here+'[data-assembly=solution] option').allInnerTexts(),['Due connettori agli estremi, tasselli in mezzo','Un connettore al posto del tassello centrale',
    'Un connettore accanto ai tasselli','Soli tasselli in legno · a secco','Tasselli in legno incollati'])
  // Gli spigoli hanno già due connettori agli estremi: la soluzione pronta non cambia i numeri, e lo dice.
  assert.equal(await effect(),'8 tasselli + 8 KV → 8 tasselli + 8 KV')
  assert.match(await $(here+'.puPick').innerText(),/Stessi numeri di oggi: i giunti scelti smettono solo di seguire la regola\./)
  await $(here+'[data-assembly=solution]').selectOption('domino')
  // Prima della conferma: che cosa cambia sui giunti scelti e su tutto il mobile.
  assert.equal(await effect(),'8 tasselli + 8 KV → 16 tasselli')
  assert.equal((await $(here+'.puEffect dd').nth(1).innerText()).replace(/\s/g,' '),'2 KV · 0 MSV · 72 tasselli a secco · 5,58 CHF · 6 min')
  assert.equal((await apply().innerText()).trim(),'Applica a 4 giunti')
  assert.equal(await back().isDisabled(),true)
  assert.deepEqual(await project(),essential)
  const after=await once(()=>apply().click(),async q=>{
    assert.deepEqual(q.fastenerOverrides,Object.fromEntries(corners.map(ref=>[ref,'domino'])))
    assert.equal(q.clamping,'ess')
    assert.equal(await $(root+'.puOutside').innerText(),'4 giunti fuori regola')
    assert.match(await title(),/^72 tasselli .* · 2 KV$/)
    assert.equal(await $('#host .joint-alerts button[data-kind=clamp]').count(),2)
  })
  // La scelta resta: gli stessi quattro giunti hanno già la soluzione.
  assert.equal(await $('#host .joint-alerts button[aria-pressed=true]').count(),4)
  assert.equal(await apply().isDisabled(),true)
  assert.match(await $(here+'.puPick').innerText(),/I giunti scelti hanno già questa soluzione\./)
  assert.deepEqual(await project(),after)
})
await test('«Riporta alla regola» toglie le scelte dei soli giunti scelti, in un passaggio',async()=>{
  assert.equal(await back().isDisabled(),false)
  assert.match(await $(here+'.puPick').innerText(),/Riporta alla regola · 4 giunti · 16 tasselli → 8 tasselli \+ 8 KV/)
  // Due bollini tolti dalla scelta: tornano alla regola solo gli altri due.
  await pin('B1|F1').click();await pin('B1|F2').click()
  assert.equal(await picked(),'2 giunti scelti · C1 ↔ F1, C1 ↔ F2')
  assert.equal(await $(here+'[data-do=pickGroup][data-value=corner]').getAttribute('aria-pressed'),'false')
  await once(()=>back().click(),async q=>{
    assert.deepEqual(q.fastenerOverrides,{'B1|F1':'domino','B1|F2':'domino'})
    assert.equal(await $(root+'.puOutside').innerText(),'2 giunti fuori regola')
    assert.match(await title(),/ · 6 KV$/)
  })
  // Le due rimaste, tutte insieme, dalla riga di stato.
  await once(()=>$(here+'[data-do=ruleAll]').click(),async q=>{
    assert.equal(q.fastenerOverrides,undefined)
    assert.equal(await $(root+'.puOutside').count(),0)
  })
  assert.deepEqual(await project(),essential)
})
await test('gruppi ed elenco: un clic sceglie un gruppo, la casella un giunto; la soluzione che non cambia nulla non si applica',async()=>{
  await $(here+'[data-do=pickGroup][data-value=none]').click()
  assert.equal(await picked(),'Nessun giunto scelto.')
  assert.equal(await $('#host .joint-alerts button[aria-pressed=true]').count(),0)
  await $(here+'[data-do=pickGroup][data-value=divider]').click()
  assert.equal((await picked()).split(' · ')[0],'6 giunti scelti')
  assert.equal(await $('#host .joint-alerts button[aria-pressed=true]').count(),6)
  await $(here+'.puPick details summary').click()
  const boxes=$(here+'.puJoints input[type=checkbox]')
  assert.equal(await boxes.count(),18)
  assert.equal(await $(here+'.puJoints input:checked').count(),6)
  assert.match(await $(here+'.puJoints label').first().innerText(),/^C1 ↔ F1\s+spigolo di scocca · 2 tasselli in legno \+ 2 KV$/)
  await $(here+'.puJoints input[value="D1|B1"]').uncheck()
  assert.equal((await picked()).split(' · ')[0],'5 giunti scelti')
  assert.equal(await pin('D1|B1').getAttribute('aria-pressed'),'false')
  assert.equal(await $(here+'.puPick [data-act=editJoints]').count(),0)
  // «Un connettore al posto del tassello centrale» su cinque divisori.
  await $(here+'[data-assembly=solution]').selectOption('swap')
  // D2 era già serrato al centro, accanto ai tasselli: ora ogni connettore prende il posto di un tassello.
  assert.equal(await effect(),'20 tasselli + 2 KV → 15 tasselli + 5 KV')
  assert.equal((await apply().innerText()).trim(),'Applica a 5 giunti')
  await once(()=>apply().click(),q=>assert.equal(Object.keys(q.fastenerOverrides).length,5))
  await $('#undo').click()
  assert.deepEqual(await project(),essential)
  await $(here+'[data-do=pickGroup][data-value=none]').click()
  // Con un giunto solo nella scelta lo si può aprire: la finestra è quella di sempre.
  await pin('D2|C1').click()
  assert.equal(await picked(),'1 giunto scelto · D2 ↔ C1')
  await $(here+'.puPick [data-act=editJoints]').click()
  await $(ui+'.joint-rule').waitFor()
  assert.match(await $(ui+'[name=position] option:checked').innerText(),/D2 ↔ C1/)
  await $(ui+'[data-ix=done]').click()
  await $(here+'[data-do=pickGroup][data-value=none]').click()
  assert.deepEqual(await project(),essential)
})
await test('una base della sequenza manuale vale un passaggio; «Meccanici essenziali» riporta alla regola proposta',async()=>{
  const min=await once(()=>level('min').click(),async q=>{
    assert.equal(q.clamping,'min')
    assert.equal(await level('min').getAttribute('aria-pressed'),'true')
    assert.equal(await level('ess').getAttribute('aria-pressed'),'false')
    assert.match(await title(),/ · 8 KV$/)
  })
  // L'anteprima degli essenziali resta a portata di mano, con il suo conteggio.
  assert.match((await lines('ess'))[0],/^10 KV · 0 MSV · 64 tasselli a secco/)
  await once(()=>level('ess').click(),async q=>{
    assert.equal(q.clamping,'ess')
    assert.equal(await level('ess').getAttribute('aria-pressed'),'true')
    assert.equal(await $(here+'.puManual').count(),0)
  })
  // Sequenza per tutti i giunti: un passaggio, e la base smette di valere finché resta scelta.
  await $(here+'[data-do=manualJoints]').click()
  await once(()=>$(here+'[data-decision="common.jointPattern"]').selectOption('p1'),async q=>{
    assert.deepEqual(q.jointPattern,{name:'S / D / S',layout:'SDS'})
    assert.equal(await $(here+'.puLevel[aria-pressed=true]').count(),1)
    assert.equal(await $(here+'[data-do=manualJoints]').getAttribute('aria-pressed'),'true')
    assert.match(await $(here+'.puManual').innerText(),/Sequenza personalizzata attiva/)
  })
  // «Nessuna · vale la base» toglie la sequenza: un passaggio, e non ne sceglie un'altra.
  await once(()=>$(here+'[data-decision="common.jointPattern"]').selectOption(''),async q=>{
    assert.equal(q.jointPattern,undefined)
    assert.equal(await $(here+'[data-decision="common.jointPattern"]').inputValue(),'')
    assert.doesNotMatch(await $(here+'.puManual').innerText(),/Sequenza personalizzata attiva/)
  })
  await $('#undo').click()
  await $('#undo').click();await $('#undo').click();await $('#undo').click()
  assert.deepEqual(await project(),essential)
  assert.ok(min)
})
await test('finestra del giunto: «KV/MSV D8» come serraggio generale dà gli stessi essenziali, e lo dice prima di applicarli',async()=>{
  await load(bench('Bancone'))
  await step()
  const before=await project()
  await $(here+'[data-act=editJoints]').click()
  await $(ui+'[name=fastening]').waitFor()
  await $(ui+'[name=fastening]').selectOption('d8')
  const box=$(ui+'.joint-proposal')
  await box.waitFor()
  assert.deepEqual(await project(),before,'la proposta non scrive nulla')
  assert.equal(await box.locator('b').innerText(),'KV/MSV D8 · parte dai meccanici essenziali')
  assert.equal(await $(ui+'.joint-general').isVisible(),false)
  assert.deepEqual((await box.locator('p').allInnerTexts()).slice(0,2).map(t=>t.replace(/\s/g,' ')),
    ['10 KV · 0 MSV · 64 tasselli a secco · 27,90 CHF · 30 min','8 sugli spigoli di scocca · 2 sul divisorio D2'])
  // Annulla lascia il serraggio di prima.
  await $(ui+'[data-ix=cancel-general]').click()
  assert.equal(await box.count(),0)
  assert.equal(await $(ui+'[name=fastening]').inputValue(),'domino')
  assert.match(await $(ui+'.joint-general').innerText(),/^Soli tasselli in legno\./)
  assert.deepEqual(await project(),before)
  await $(ui+'[name=fastening]').selectOption('d8')
  await $(ui+'[data-ix=apply-general]').click()
  const q=await project()
  assert.deepEqual([q.fastening,q.clamping,q.fastenerOverrides],['d8','ess',undefined])
  // Lo stesso progetto che si ottiene dal passo.
  assert.deepEqual(q,essential)
  assert.match(await $(ui+'[data-totals]').innerText(),/^64 tasselli in legno · 10 × KV D8/)
  assert.match(await $(ui+'.joint-general').innerText(),/^Meccanici essenziali: /)
  await $(ui+'[data-ix=done]').click()
  assert.equal(await level('ess').getAttribute('aria-pressed'),'true')
  await $('#undo').click()
  assert.deepEqual(await project(),before,'un solo passaggio anche dalla finestra')
})
await test('file salvato con i connettori e senza livello: resta com’è finché non si sceglie',async()=>{
  await load(bench('Bancone di ieri',q=>{q.fastening='d8'}))
  await step()
  const q=await project()
  assert.deepEqual([q.fastening,q.clamping],['d8',undefined])
  assert.match(await title(),/^72 tasselli .* · 12 KV · 3 MSV$/)
  assert.deepEqual(await asks(),['Il mobile si smonta?','Con che cosa si serra?','Quanti connettori?','Parti da','Cambia più giunti insieme'])
  assert.equal(await $(here+'[data-do=manualJoints]').getAttribute('aria-pressed'),'true')
  assert.equal(await level('ess').getAttribute('aria-pressed'),'false')
  assert.equal(await $(here+'p.puLevel b').innerText(),'Un connettore per giunto · precedente')
  assert.match(await $(here+'p.puLevel small').innerText(),/^12 KV · 3 MSV · 72 tasselli a secco/)
  assert.equal(await $(here+'.puLevel[aria-pressed=true]').count(),1)
  assert.deepEqual(await project(),q)
  await once(()=>level('ess').click(),async p=>{
    assert.equal(p.clamping,'ess')
    assert.match(await title(),/ · 10 KV$/)
  })
  // Con M6 decide l'accesso alla vite: niente terza domanda.
  await $(here+'[data-decision="common.fastening"]').selectOption('m6')
  assert.equal((await project()).fastening,'m6')
  assert.deepEqual(await asks(),['Il mobile si smonta?','Con che cosa si serra?'])
  assert.match(await $(here).innerText(),/Vite M6 × 50 e barilotto Ø10/)
})
await test('telefono: le domande e la scelta dei giunti stanno nella larghezza del pannello',async()=>{
  await load(bench('Bancone'))
  await page.setViewportSize({width:390,height:844})
  await step()
  await answer('mixed')
  await $(here+'[data-do=manualJoints]').click()
  await $(here+'[data-do=pickGroup][data-value=corner]').click()
  const fit=()=>page.evaluate(()=>{
    const body=document.querySelector('#percorso .puBody'),edge=body.getBoundingClientRect().right
    return [...body.querySelectorAll('[data-step-id=joints] *')].filter(e=>e.getClientRects().length&&e.getBoundingClientRect().right>edge+1&&!e.closest('svg,option')).map(e=>e.tagName+'.'+e.className).slice(0,5)
  })
  assert.deepEqual(await fit(),[])
  assert.equal((await apply().innerText()).trim(),'Applica a 4 giunti')
  for(const b of await $(here+'.puAsk .decisionOption, '+here+'.puLevel').all())assert.ok((await b.boundingBox()).height>=44)
  for(const b of await $(here+'.puPick .decisionCmd').all())assert.ok((await b.boundingBox()).height>=36)
  await page.setViewportSize({width:1440,height:900})
})
await test('composizione: le stesse domande per tutti i moduli, la regola modulo per modulo, più giunti in un passaggio',async()=>{
  await load({...kitchenExample(),name:'Cucina sintetica'},'.cucina')
  await step()
  assert.deepEqual(await asks(),['La composizione si smonta?','Con che cosa si serra?'])
  assert.deepEqual([await pressed('dry'),await pressed('wood'),await pressed('mixed')],['true','false','false'])
  assert.match(await $(here).innerText(),/Nessuna regola per tutta la composizione/)
  assert.match((await $(here+'[data-do=assembly][data-value=mixed] small').innerText()).replace(/\s/g,' '),/^Parte da Meccanici essenziali: 42 KV · /)
  const k=await once(()=>answer('mixed'),async q=>{
    assert.deepEqual([q.fastening,q.clamping,q.fastenerOverrides],['d8','ess',undefined])
    assert.deepEqual(await asks(),['La composizione si smonta?','Con che cosa si serra?','Quanti connettori?'])
    assert.match((await lines('ess'))[0],/^42 KV · 0 MSV · 96 tasselli a secco/)
    assert.equal((await lines('ess'))[1],'40 sugli spigoli di scocca · 2 sul ripiano M03-R1.2')
  },kitchen)
  await $(here+'[data-do=manualJoints]').click()
  assert.deepEqual(await kitchen(),k)
  assert.equal(await $(here+'[data-do=pickGroup][data-value=corner]').innerText(),'Spigoli di scocca · 20')
  assert.match(await $(here+'.puPick').innerText(),/Scegli un gruppo o i giunti dall’elenco\./)
  await $(here+'[data-do=pickGroup][data-value=corner]').click()
  assert.equal(await picked(),'20 giunti scelti')
  await $(here+'[data-assembly=solution]').selectOption('domino')
  assert.equal(await effect(),'20 tasselli + 40 KV → 52 tasselli')
  assert.equal((await apply().innerText()).trim(),'Applica a 20 giunti')
  await once(()=>apply().click(),q=>assert.equal(Object.keys(q.fastenerOverrides).length,20),kitchen)
  await once(()=>back().click(),q=>assert.equal(q.fastenerOverrides,undefined),kitchen)
  // Resta solo l'identificatore che la prima scelta per giunto dà a ogni modulo.
  const now=await kitchen()
  assert.deepEqual({...now,modules:now.modules.map(({joinId,...m})=>m)},k)
})
console.log(passed.length+' riuscite');if(failed.length)console.log(failed.length+' fallite\n- '+failed.join('\n- '))
console.log('errori di pagina',errors.length,[...new Set(errors)].slice(0,4).join('\n'))
await browser.close()
process.exitCode=failed.length||errors.length?1:0
