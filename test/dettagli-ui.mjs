import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {workbench,openStep} from './avvio-ui.mjs'
import assert from 'node:assert/strict'
import {hardwareExample} from '../src/mobile.js'
import {newProject} from './storico.js'
import {initialDetail} from '../src/dettagli.js'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-sync','--enable-unsafe-swiftshader']})
const page=await browser.newPage({offline:true,viewport:{width:1360,height:845}})
const errors=[]
page.on('pageerror',e=>{errors.push(e.message);console.error(e.message,e.stack?.slice(0,200))})
page.on('console',e=>{if(e.type()==='error')console.error(e.text().slice(0,220))})
page.setDefaultTimeout(18000)
const $=s=>page.locator(s),click=s=>$(s+':visible').first().click()
const local=async()=>{
  await openStep(page,'frontali','handles')
  await click('[data-act=handles]')
  await click('#ixHandles [data-ix=local]')
}
const open=async()=>{
  await openStep(page,'giunti','accessori')
  await click('[data-act=details]')
  await $('#ixDetails').waitFor()
}
const save=async()=>{
  await click('#ixDetails button[type=submit]')
  if(await $('#ixDetails').isVisible())throw Error(await $('#ixDetails').innerText())
}
const snap=name=>page.screenshot({path:'.build/details-'+name+'.png'})
const stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('incastro.progetto.v1')))
try{
  await page.goto(pathToFileURL(process.argv[2]||'Incastro.html').href)
  await workbench(page)
  const cabinet=hardwareExample()
  await $('#input').setInputFiles({name:'Prova.incastro.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(cabinet))})
  await page.waitForFunction(name=>document.getElementById('projectName').textContent===name,cabinet.name)
  await local()
  await $('#ixDetails [aria-label="Ante chiuse, dettaglio sulla fuga"]').waitFor()
  await snap('dialog')
  await save()
  assert.equal((await stored()).details[0].id,'circle')
  await snap('circle')
  await local()
  await $('#ixDetails [name=edit]').selectOption('0')
  await $('#ixDetails [name=id]').selectOption('corner')
  await save()
  assert.equal((await stored()).details[0].id,'corner')
  await snap('corner')
  await open()
  await $('#ixDetails [name=group]').selectOption('1')
  await $('#ixDetails [name=id]').selectOption('finger')
  await save()
  assert.equal((await stored()).details[1].id,'finger')
  await snap('finger')
  const q=newProject()
  q.name='Prova accessori'
  q.details=[initialDetail('hidden','V1.1'),initialDetail('vent','S1'),initialDetail('cable','R3.1')]
  await $('#input').setInputFiles({name:'Prova.incastro.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(q))})
  await page.waitForFunction(()=>document.getElementById('projectName').textContent==='Prova accessori')
  await openStep(page,'ingombro','appoggio')
  await click('#pu-appoggio [data-do=support][data-value=wheels]')
  await save()
  assert.equal((await stored()).details[3].id,'casters')
  if(!await $('[data-act=aperture]:visible').count())await click('#moreViews')
  await click('[data-act=aperture]')
  await page.waitForFunction(()=>document.querySelector('[data-act=aperture]').textContent.includes('Chiudi'))
  await snap('wheels')
  await page.reload()
  await workbench(page)
  assert.equal((await stored()).details.length,4)
  await snap('reload')
  await click('header [aria-controls=shopMenu]')
  await click('#shopMenu [data-tab=groove]')
  await $('[data-act=detailsCSV]').waitFor()
  const download=page.waitForEvent('download')
  await click('[data-act=detailsCSV]')
  assert.match((await download).suggestedFilename(),/Sagome\.csv/)
  await click('[data-act=drawing][data-detail][data-id="S1"]')
  await $('#work svg[aria-label="Asole di ventilazione"]').first().waitFor()
  await snap('vent')
  assert.deepEqual(errors,[])
  console.log('OK · sagome, giunti, apertura, ruote, cronologia locale')
} catch(err){await snap('error');throw err}finally{await browser.close()}
