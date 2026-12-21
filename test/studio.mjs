import {pickModel,workbench} from './avvio-ui.mjs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {mkdir,readFile} from 'node:fs/promises'

const file=process.argv[2]||'Incastro.html'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-sync']})
await mkdir('.build',{recursive:true})
try{
  const page=await browser.newPage({viewport:{width:1380,height:895},locale:'it-IT',offline:true})
  const fail=[]
  page.on('pageerror',e=>{fail.push(e.message);console.log(e.message.slice(0,450))})
  page.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,560));fail.push('errore console')}})
  page.on('request',r=>{if(!/^(file|blob|data):/.test(r.url()))fail.push('rete esterna')})
  page.setDefaultTimeout(8000)
  const el=s=>page.locator(s).first(),click=s=>el(s).click()
  await page.goto(pathToFileURL(resolve(file)).href)
  await page.waitForSelector('html[data-ready=true]')
  await workbench(page)
  async function studio(){
    await click('[aria-controls=shopMenu]')
    await click('#shopMenu [data-act=studio]')
    await el('#studio .studio-host canvas').waitFor()
    await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))))
    assert.equal(await el('#studioStart').isEnabled(),true)
  }
  async function trace(name,samples='4'){
    await el('#studio [name=samples]').selectOption(samples)
    await el('#studio [name=pixels]').selectOption('640')
    await click('#studioStart')
    await page.waitForFunction(()=>document.querySelector('#studio').getAttribute('aria-busy')==='false',null,{timeout:125000})
    const text=await el('#studio [role=status]').innerText()
    console.log(name,text)
    assert.match(text,/Pronto/)
    if(name==='libreria'){
      const bottom=await el('#studioSave').evaluate(button=>button.getBoundingClientRect().bottom)
      assert.ok(bottom<page.viewportSize().height-20,'Esportazione fuori dalla finestra')
    }
    await page.screenshot({path:'.build/'+name+'-studio.png'})
    const [download]=await Promise.all([page.waitForEvent('download'),click('#studioSave')])
    const dest='.build/'+name+'.png'
    await download.saveAs(dest)
    const img=await readFile(dest)
    assert.equal(img.readUInt32BE(16),640);assert.equal(img.readUInt32BE(20),480)
    assert.ok(img.length>10000)
    await click('#studioStart')
  }
  await studio()
  await page.screenshot({path:'.build/anteprima-studio.png'})
  await trace('libreria','16')
  await page.keyboard.press('Escape')
  await pickModel(page,'hardware')
  await studio()
  await el('.studio-range input').fill('50')
  await click('#studio label:has(.sw-1)')
  await page.screenshot({path:'.build/madia-anteprima.png'})
  await trace('madia')
  await page.setViewportSize({width:390,height:844})
  await el('#studio [name=projection]').selectOption('ortho')
  await el('#studio [name=room]').selectOption('wall')
  await click('#studio label:has(.sw-2)')
  await page.screenshot({path:'.build/telefono.png'})
  assert.ok(await el('#studioStart').evaluate(el=>el.getBoundingClientRect().bottom<innerHeight),'Comando mobile fuori dalla finestra')
  assert.ok(await el('#studio').evaluate(e=>e.scrollWidth<=e.clientWidth+2))
  await el('#studio [name=samples]').selectOption('64')
  await click('#studioStart')
  await click('#studioStart')
  assert.match(await el('#studio [role=status]').innerText(),/interrotto/)
  await page.keyboard.press('Escape')
  await page.setViewportSize({width:1380,height:895})
  const path=resolve('Esempi/Cucina con incassi.cucina.incastro.json')
  const {name}=JSON.parse(await readFile(path,'utf8'))
  await page.locator('#input').setInputFiles(path)
  await page.waitForFunction(name=>JSON.parse(localStorage.getItem('incastro.cucina.v1'))?.name===name,name)
  await studio()
  assert.equal(await el('#studio .studio-tools b').textContent(),name)
  await trace('cucina')
  await page.keyboard.press('Escape')
  assert.deepEqual(fail,[])
}finally{await browser.close()}
