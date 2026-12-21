import {pickModel,workbench} from './avvio-ui.mjs'
import {checkPDF} from './importazione.mjs'
import {_electron as electron} from 'playwright'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {mkdtemp,readdir,readFile,writeFile,realpath} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {tmpdir} from 'node:os'
import {performance} from 'node:perf_hooks'

const dev=createRequire(new URL('../desktop/package.json',import.meta.url))
const packaged=process.argv[2]
const home=await mkdtemp(join(tmpdir(),'incastro-desktop-'))
const errors=[]
async function run(fn){
  const begin=performance.now()
  const program=await electron.launch({executablePath:packaged?resolve(packaged):dev('electron'),
    args:['--user-data-dir='+home,...(packaged?[]:[resolve('desktop')])],timeout:20000})
  try{
    console.log('Processo avviato')
    const page=await program.firstWindow({timeout:10000})
    page.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,300))})
    page.on('console',msg=>{if(msg.type()==='error'){errors.push(msg.text().slice(0,300));console.log(errors.at(-1))}})
    page.on('request',r=>{if(/^(https?|file):/.test(r.url()))errors.push('Richiesta esterna')})
    page.setDefaultTimeout(10000)
    assert.equal(await realpath(await program.evaluate(({app})=>app.getPath('userData'))),await realpath(home))
    await page.waitForSelector('html[data-ready=true]',{state:'attached'})
    await workbench(page)
    assert.equal(page.url(),'incastro://app/index.html')
    assert.equal(await page.locator('html').getAttribute('data-engine'),'cpp')
    assert.deepEqual(await page.evaluate(()=>[typeof window.require,typeof process,typeof window.incastroDesktop?.render]),
      ['undefined','undefined','function'])
    assert.equal(await program.evaluate(({BrowserWindow})=>{
      const w=BrowserWindow.getAllWindows()[0],p=w.webContents.getLastWebPreferences()
      return p.contextIsolation&&p.sandbox&&!p.nodeIntegration&&p.webSecurity
    }),true)
    console.log('Apertura desktop',Math.round(performance.now()-begin),'ms')
    await fn(page,program)
  }catch(err){console.error(err.message.slice(0,600));throw err}finally{await program.close()}
}
const openStudio=async page=>{
  await page.click('[aria-controls=shopMenu]')
  await page.click('#shopMenu [data-act=studio]')
  await page.locator('#studio .studio-host canvas').waitFor()
  await page.locator('#studio [name=samples]').selectOption('4')
  await page.locator('#studio [name=pixels]').selectOption('640')
}
await run(async page=>{
  await checkPDF(page)
  await openStudio(page)
  await page.click('#studioStart')
  await page.waitForFunction(()=>document.querySelector('#studio').getAttribute('aria-busy')==='false',null,{timeout:90000})
  const result=await page.locator('#studio [role=status]').innerText()
  console.log('Rendering nativo',result)
  assert.match(result,/Pronto/)
  assert.match(await page.locator('#studio .studio-help').innerText(),/nativo/)
  await page.locator('.studio-photo').screenshot({path:'.build/desktop.png'})
  await page.click('#studioStart')
  await page.locator('#studio [name=samples]').selectOption('64')
  await page.click('#studioStart')
  await page.waitForFunction(()=>document.querySelector('#studio progress').value>0)
  await page.click('#studioStart')
  await page.waitForFunction(()=>document.querySelector('#studio [role=status]').textContent.includes('interrotto'))
  await page.keyboard.press('Escape')
  await pickModel(page,'hardware')
  await page.waitForFunction(()=>localStorage.getItem('incastro.progetto.v1')?.includes('Madia'))
})
const versions=await readdir(join(home,'Risorse'))
assert.equal(versions.length,1)
const root=join(home,'Risorse',versions[0])
const manifest=JSON.parse(await readFile(join(root,'manifest.json')))
for(const [key,info] of Object.entries(manifest.assets)){
  assert.equal((await readFile(join(root,key))).length,info.bytes)
}
await writeFile(join(root,'index.html'),'danneggiato')
const file=join(home,'Progetti/Mobile.incastro.json')
assert.match(JSON.parse(await readFile(file)).name,/Madia/)
await run(async page=>{
  assert.match(await page.evaluate(()=>JSON.parse(localStorage.getItem('incastro.progetto.v1')).name),/Madia/)
})
assert.equal((await readFile(join(root,'index.html'))).length,manifest.assets['index.html'].bytes)
assert.deepEqual(errors,[])
console.log('Risorse verificate, annullamento, salvataggio e ripresa dopo il riavvio ✓')
