import {pickModel} from './avvio-ui.mjs'
import {checkIcons} from './favicon-ui.mjs'
import {checkPDF} from './importazione.mjs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {readFile} from 'node:fs/promises'
import {createServer} from 'node:http'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {once} from 'node:events'

const mime={css:'text/css',js:'text/javascript',html:'text/html',json:'application/json',webp:'image/webp',wasm:'application/wasm'}
const {assets}=JSON.parse(await readFile('dist/web/manifest.json'))
let damage=''
const server=createServer(async(req,res)=>{
  const key=req.url==='/prova/'?'index.html':req.url.slice('/prova/'.length)
  if(!req.url.startsWith('/prova/')||!Object.hasOwn(assets,key)){
    res.writeHead(404);res.end();return
  }
  res.setHeader('Content-Type',mime[key.split('.').pop()]||'application/octet-stream')
  const body=await readFile('dist/web/'+key)
  if(damage&&key.startsWith('assets/'+damage+'.'))body[body.length-1]^=1
  res.end(body)
})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const origin='http://127.0.0.1:'+server.address().port
const portable=pathToFileURL(resolve(process.argv[2]||'Incastro.html')).href
const lite=pathToFileURL(resolve('dist/lite/Incastro.html')).href
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-sync']})
const issues=[]
try{
  for(const [edition,url] of [['portable',portable],['web',origin+'/prova/'],['lite',lite]]){
    const ctx=await browser.newContext({locale:'it-IT',offline:edition!=='web',viewport:{width:1280,height:840}})
    const page=await ctx.newPage(),requested=[]
    page.on('request',r=>{
      const u=r.url()
      if(!/^(blob|file|data):/.test(u)&&!u.startsWith(origin+'/'))issues.push('Rete esterna')
      if(u.startsWith(origin))requested.push(u.slice(origin.length))
    })
    page.on('pageerror',e=>issues.push(e.message.slice(0,300)))
    page.on('console',m=>{if(m.type()==='error')issues.push(m.text().slice(0,260))})
    page.setDefaultTimeout(5500)
    await page.goto(url)
    await page.waitForSelector('html[data-ready=true]')
    assert.equal(await page.locator('html').getAttribute('data-engine'),'cpp')
    assert.equal(await page.locator('html').getAttribute('data-edition'),edition)
    await checkIcons(page,'webapp')
    await page.locator('#host canvas').first().waitFor()
    assert.ok(!requested.some(s=>/ocr-|pdf-modules|render-worker|motion-worker/.test(s)))
    const perf=await page.evaluate(()=>({
      ms:Math.round(performance.now()),
      kb:Math.ceil([performance.getEntriesByType('navigation')[0],...performance.getEntriesByType('resource')].reduce((n,e)=>n+e.encodedBodySize,0)/1000)
    }))
    console.log(edition,perf,requested.map(n=>n.split('.')[0]).join(' '))
    await pickModel(page,'flush')
    await checkPDF(page,edition==='lite')
    if(edition==='web'){
      assert.ok(requested.some(path=>path.includes('ocr-ita.')))
      assert.ok(!requested.some(path=>/ocr-(deu|eng)\./.test(path)))
    }
    await page.locator('#toBench').click()
    await page.frameLocator('#lab').locator('#phaseHighlight').waitFor({state:'attached'})
    await ctx.close()
  }
  // Le risorse alterate provocano intenzionalmente errori di integrità
  // nel browser. Questi due contesti non condividono la cache né i progetti.
  for(const name of ['kernel','shop-seed']){
    damage=name
    const ctx=await browser.newContext()
    const page=await ctx.newPage()
    page.setDefaultTimeout(7500)
    await page.goto(origin+'/prova/')
    if(name==='kernel'){
      await page.waitForSelector('html[data-ready=true][data-engine=js]')
      await page.locator('#host canvas').first().waitFor()
      await pickModel(page,'hardware')
      await page.waitForFunction(()=>JSON.parse(localStorage.getItem('incastro.progetto.v1')).name.includes('Madia'))
      assert.match(await page.locator('html').getAttribute('data-engine'),/^js$/)
    }else{
      await page.waitForSelector('body > [role=alert]')
      assert.match(await page.locator('body > [role=alert]').textContent(),/Catalogo mancante o modificato/)
      assert.equal(await page.evaluate(()=>localStorage.length),0)
    }
    await ctx.close()
  }
  console.log('Risorse alterate · geometria JavaScript di riserva e protezione del catalogo verificate')
}finally{
  await browser.close()
  server.close()
  if(issues.length)console.log(issues)
}
assert.deepEqual(issues,[])
