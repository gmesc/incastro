import {workbench,pickModel,fileTools} from './avvio-ui.mjs'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:'chrome',headless:true,ignoreDefaultArgs:['--hide-scrollbars'],
  args:['--disable-background-networking','--disable-sync','--enable-unsafe-swiftshader']})
const page=await browser.newPage({locale:'it-IT',offline:true,viewport:{width:1440,height:900}})
const errors=[]
page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,160))})
page.on('pageerror',e=>{errors.push(e.message);console.error(e.message,e.stack?.split('\n').slice(1,4).join('\n').slice(0,250))})
const $=s=>page.locator(s).first(),click=s=>$(s).click()
page.setDefaultTimeout(3600)
const tick=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
const choose=k=>click('#chooseMobile [data-family="'+k+'"]')
const snap=async(name)=>{
  if(process.env.CAPTURE){await tick();await page.screenshot({path:'.build/'+name+'.png'})}
}
const tab=async name=>{
  const btn=$('header [data-tab="'+name+'"]')
  if(!await btn.isVisible())await click('[aria-controls='+(['assist','analysis'].includes(name)?'testMenu':'shopMenu')+']')
  await btn.click()
  await tick()
}
const dialogs=async type=>{
  for(const name of ['guided','matching','production','tolerances','preGlue','substitute','survey','collisions','studio']){
    const menu=['tolerances','preGlue','substitute','survey','collisions'].includes(name)?'testMenu':'shopMenu'
    await click('header [aria-controls='+menu+']')
    await click('header [data-act='+name+']')
    await tick()
    const content=await $('#dialog').textContent()
    if(!await $('#dialog').isVisible()||/undefined|NaN|Infinity/.test(content))errors.push(type+' · '+name+' · '+content.slice(0,80))
    if(type==='table'&&['guided','matching','preGlue','tolerances'].includes(name))await snap(type+'-'+name)
    await page.keyboard.press('Escape')
  }
}
const sections=['parts','board','cut','groove','joint','lab','draw','analysis','assist','optimize','shop','model']
const field=key=>$('#settings [data-field="'+key+'"]')
const stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('incastro.progetto.v1')))
const edit=async()=>{
  if(!await $('#workspace[data-tool=build]').count())await click('#tools [data-tool=build]')
  await tick()
}
const selectEdges=async keys=>{
  await edit()
  await click('#settings [data-act=editEdges]')
  await click('[data-none]')
  for(const key of keys)await click('#edgeForm [value="'+key+'"]')
  await snap('coste')
  await click('#edgeForm [type=submit]')
  assert.deepEqual((await stored()).mitres.sort(),keys.sort())
}
try{
  await page.goto(pathToFileURL(resolve(process.argv[2]||'Incastro.html')).href)
  await page.waitForSelector('html[data-ready=true]')
  await workbench(page)
  await selectEdges(['C1:F1','B1:F2'])
  await snap('armadio')
  await click('#file')
  assert.equal(await page.locator('#chooseMobile [data-family]').count(),4)
  assert.equal(await page.locator('#dialog [data-act=toKitchen]').count(),0)
  await choose('volume')
  await snap('volumi')
  await pickModel(page,'vol-2','volume')
  await edit()
  assert.equal((await stored()).volume.faces,5)
  await field('volume.lid').check()
  assert.equal((await stored()).volume.faces,6)
  await selectEdges(['F1:V1','F2:V2'])
  await snap('volume')
  for(const name of sections)await tab(name)
  await dialogs('volume')
  await click('#file')
  await choose('table')
  await snap('tavoli')
  await pickModel(page,'table-elle','table')
  await edit()
  await field('table.top').selectOption('solid')
  await field('table.wood').selectOption('noce')
  await field('table.legs').selectOption('scatola')
  await field('table.fixing').selectOption('otto')
  await selectEdges(['G1.1:G1.3','P:fronte','P:dx'])
  await snap('tavolo')
  await click('#settings [data-act=tableShop]')
  for(const kind of ['frameFix','topFix','plankJoin','tableFoot']){
    await $('#shKind').selectOption(kind)
    assert.ok(await $('#shList [aria-pressed]').count(),kind)
  }
  await snap('shop-tavolo')
  for(const name of sections){
    await tab(name)
    if(name==='draw'){
      await $('#tp-panel').selectOption('P1')
      await click('#work [data-act=drawingPage][data-index="1"]')
      await tick()
      assert.match(await $('#work').textContent(),/45°/)
    }
    if(name==='assist'){
      await click('#work [data-act=reviewChoice]')
      assert.doesNotMatch(await $('#dialog').textContent(),/undefined|NaN|ripian[io]|schiena/i)
      await page.keyboard.press('Escape')
    }
    if(['analysis','groove','assist'].includes(name))assert.doesNotMatch(await $('#work').textContent(),/undefined|NaN|Infinity/)
    await snap('table-'+name)
  }
  await dialogs('table')
  await page.reload()
  await page.waitForSelector('html[data-ready=true]')
  assert.equal((await stored()).table.wood,'noce')
  assert.equal((await stored()).table.fixing,'otto')
  assert.equal((await stored()).mitres.length,3)
  await click('#file')
  await choose('kitchen')
  await snap('cucina')
  await fileTools(page)
  await click('#dialog [data-act=toKitchen]')
  await page.waitForSelector('#app[data-tab=kitchen]')
  await click('#settings [data-act=kEditEdges]')
  await click('#edgeForm [value="C1:F1"]')
  await click('#edgeForm [type=submit]')
  assert.match(await $('#settings [data-act=kEditEdges]').textContent(),/1 di/)
  await tab('optimize')
  await click('#file')
  await fileTools(page)
  await click('#dialog [data-act=toKitchen]')
  await page.waitForSelector('#app[data-tab=kitchen]')
  await click('#file')
  await choose('cabinet')
  await pickModel(page,'case-4')
  assert.equal((await stored()).name,'Scaffale aperto')
  for(const [width,height] of [[320,568],[390,844],[512,780],[768,1024]]){
    await page.setViewportSize({width,height})
    await click('#file')
    for(const name of ['volume','cabinet','kitchen','table']){
      await choose(name)
      await tick()
      const clip=await $('#chooseMobile').evaluate(d=>[d,...d.querySelectorAll('button,[data-item] span')]
        .filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.id||el.innerText.slice(0,44)))
      assert.deepEqual(clip,[],name+' · '+width+' px · '+clip.join(', '))
    }
    await page.keyboard.press('Escape')
  }
  assert.deepEqual(errors,[])
  console.log('Categorie, persistenza, coste e lavorazioni verificate.')
}catch(err){
  await snap('errore-progetti')
  throw err
}finally{await browser.close()}
