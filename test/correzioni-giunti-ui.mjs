import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {workbench} from './avvio-ui.mjs'
import {readKitchen,assemble,configure,generateModule} from '../src/cucina.js'
import {joinStructure} from '../src/struttura-comune.js'
import {defaultCover} from '../src/composizione.js'
import {plinthDefaults} from '../src/rinforzi.js'

const base=w=>configure(generateModule('base'),{
  w,h:820,d:580,doors:0,base:30,floorSides:true,plinth:{...plinthDefaults(),front:0,rear:32}
},'outer')
const start={name:'Zoccolo di prova',version:1,format:'incastro-cucina',level:820,fastening:'mixed',
  modules:[base(480),base(800),base(480)]}
const source=readKitchen({...joinStructure(start).file,cover:{...defaultCover('front'),align:'flush',split:'single',t:12}})
source.modules[1].q.groove.offset=24
source.modules[1].q.plinth.rear=20
assert.equal(assemble(source).model.connectors.missing.length,12)

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-sync','--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({offline:true,viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'})
  page.setDefaultTimeout(90000)
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  const ui=q=>page.locator('#ixFasteners '+q)
  const press=cmd=>ui('[data-ix="'+cmd+'"]:visible').first().click()
  const kind=key=>ui('[name=bottomKind]').selectOption(key)
  const pins=k=>ui('.joint-pin[data-type="'+k+'"]:visible').count()
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('incastro.cucina.v1')))
  const plan=async()=>assemble(readKitchen(await read())).model.connectors
  await page.goto(pathToFileURL(process.env.INCASTRO_HTML||'Incastro.html').href)
  await workbench(page)
  await page.locator('#input').setInputFiles({name:'Prova.cucina.incastro.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(source))})
  await page.locator('[data-act=editJoints][data-problem]:visible').first().click()
  const original=await read()
  await press('preview-base')
  assert.equal(await pins('C'),6)
  await kind('cam34')
  assert.equal(await ui('[data-ix=apply-repair]').count(),0)
  await kind('kv')
  assert.equal(await pins('K'),6)
  assert.deepEqual(await read(),original)
  await press('cancel-repair')
  assert.equal(await pins('!'),12)
  await press('preview-base')
  await kind('glued')
  assert.equal(await pins('C'),6)
  await press('apply-repair')
  assert.equal((await plan()).glued.length,6)
  assert.equal((await read()).modules[1].q.plinth.rear,32)
  await press('undo-repair')
  assert.equal((await plan()).missing.length,12)
  await press('manual-repair')
  await ui('[name=repairScope]').selectOption('all')
  await ui('[name=repairNote]').fill('Provare sul banco')
  assert.equal(await pins('A'),12)
  await press('apply-repair')
  assert.equal((await plan()).assembly.length,12)
  await press('done')
  await page.locator('[data-act=editJoints][data-problem]:visible').first().click()
  assert.match(await ui('[data-repair]').innerText(),/Provare sul banco/)
  await ui('[data-repair] [data-kind=auto]').click()
  assert.equal((await plan()).missing.length,1)
  assert.deepEqual(errors,[])
  console.log('Giunti 3D · prova, annullamento, conferma e rinvio al montaggio verificati')
}finally{await browser.close()}
