import {pickModel,workbench} from './avvio-ui.mjs'
// Esecuzione dell'applicazione già impacchettata, senza il debugger Node.
import {chromium} from 'playwright'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtemp,readFile,readdir} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {tmpdir} from 'node:os'
import assert from 'node:assert/strict'
import {setTimeout as later} from 'node:timers/promises'

const {platform,arch}=process
const dir=resolve('.build/electron/Incastro-'+platform+'-'+arch)
const exe=join(dir,platform==='darwin'?'Incastro.app/Contents/MacOS/Incastro':platform==='win32'?'Incastro.exe':'Incastro')
const home=await mkdtemp(join(tmpdir(),'incastro-pacchetto-'))
const app=spawn(exe,['--user-data-dir='+home,'--remote-debugging-address=127.0.0.1','--remote-debugging-port=0'],{stdio:['ignore','ignore','pipe']})
let browser
const exited=once(app,'exit')
try{
  const url=await new Promise((resolve,reject)=>{
    const limit=setTimeout(()=>reject(Error('Porta locale di collaudo non disponibile.')),10000)
    app.stderr.on('data',b=>{
      const match=b.toString().match(/DevTools listening on (ws:\/\/127\.0\.0\.1:\d+\/[^\s]+)/)
      if(match){clearTimeout(limit);resolve(match[1])}
    })
    app.on('exit',()=>{clearTimeout(limit);reject(Error('Chiusura prematura.'))})
  })
  browser=await chromium.connectOverCDP(url,{timeout:8000})
  const [ctx]=browser.contexts()
  const page=ctx.pages()[0]??await ctx.waitForEvent('page',{timeout:10000})
  page.setDefaultTimeout(12000)
  await page.waitForSelector('html[data-ready=true][data-edition=desktop][data-engine=cpp]',{state:'attached'})
  await workbench(page)
  assert.equal(page.url(),'incastro://app/index.html')
  await pickModel(page,'hardware')
  await page.click('[aria-controls=shopMenu]')
  await page.click('#shopMenu [data-act=studio]')
  await page.locator('#studio .studio-host canvas').waitFor()
  await page.locator('#studio [name=samples]').selectOption('4')
  await page.locator('#studio [name=pixels]').selectOption('640')
  await page.click('#studioStart')
  await page.waitForFunction(()=>document.querySelector('#studio').getAttribute('aria-busy')==='false',null,{timeout:60000})
  assert.match(await page.locator('#studio [role=status]').innerText(),/Pronto/)
  assert.match(await page.locator('#studio .studio-help').innerText(),/nativo/)
  await page.screenshot({path:'.build/app-mac.png'})
  const [version]=await readdir(join(home,'Risorse'))
  const installed=await readFile(join(home,'Risorse',version,'manifest.json'))
  assert.deepEqual(installed,await readFile('dist/web/manifest.json'))
  assert.match(JSON.parse(await readFile(join(home,'Progetti/Mobile.incastro.json'))).name,/Madia/)
  console.log('App locale → cataloghi e risorse identici alla versione web, JSON e render C++ nativo verificati.')
  await page.close()
}finally{
  await browser?.close()
  if(app.exitCode===null)await Promise.race([exited,later(1500)])
  if(app.exitCode===null&&app.signalCode===null){app.kill();await exited}
}
