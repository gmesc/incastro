import assert from 'node:assert/strict'
import {randomBytes,createHash} from 'node:crypto'
import {writeFile,readFile,mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {photoDraft} from '../../src/bozza-foto.js'
import {assemble} from '../../src/cucina.js'

export async function testMcp({browser,origin,pass,localData}){
  assert.ok(localData&&origin.startsWith('https://127.0.0.1:'))
  const token=randomBytes(32).toString('hex')
  const settings={digest:createHash('sha256').update(token).digest('hex'),key:randomBytes(32).toString('hex')}
  await writeFile(join(localData,'mcp.json'),JSON.stringify(settings),{flag:'wx',mode:0o600})
  const ctx=await browser.newContext({locale:'it-IT',ignoreHTTPSErrors:true,viewport:{width:1440,height:960}})
  const page=await ctx.newPage(),http=ctx.request,endpoint=origin+'/mcp'
  page.setDefaultTimeout(18000)
  const headers={'X-Incastro-Mcp':token,Accept:'application/json, text/event-stream'}
  const send=(data,extra={})=>http.post(endpoint,{data,headers:{...headers,...extra},maxRedirects:0})
  const rpc=async(method,params={})=>{
    const response=await send({jsonrpc:'2.0',id:7,method,params})
    assert.equal(response.status(),200)
    assert.equal(response.headers()['set-cookie'],undefined)
    const result=await response.json()
    assert.equal(result.id,7)
    assert.ok(!result.error)
    return result.result
  }
  const call=(name,args)=>rpc('tools/call',{name,arguments:args})
  assert.equal((await http.post(endpoint,{data:{}})).status(),401)
  assert.equal((await send({},{'X-Incastro-Mcp':'0'.repeat(64)})).status(),401)
  assert.equal((await send({},{Origin:'https://example.invalid'})).status(),403)
  assert.equal((await send({},{'MCP-Protocol-Version':'1'})).status(),400)
  assert.equal((await http.get(endpoint,{headers})).status(),405)
  assert.equal((await send({x:'x'.repeat(33000)})).status(),413)
  assert.equal((await send('x',{'Content-Type':'application/json'})).status(),400)
  assert.equal((await rpc('initialize',{protocolVersion:'2025-06-18'})).protocolVersion,'2025-06-18')
  assert.equal((await send({jsonrpc:'2.0',method:'notifications/initialized'})).status(),202)
  assert.equal((await rpc('tools/list')).tools.length,5)
  assert.equal((await call('get_capabilities',{})).structuredContent.units,'mm')
  const single={width:800,height:400,depth:320}
  const bad={...single,height:800,modules:[{x:0,y:0,w:800,h:400},{x:0,y:400,w:800,h:400}]}
  assert.match((await call('validate_draft',bad)).content[0].text,/382/)
  for(const args of [{...single,notes:'x'},{...single,pattern:'DDD'},{...single,depth:null},
    {...single,modules:[{x:0,y:0,w:800,h:400,clear:[750]}]}]){
    assert.equal((await call('create_draft',args)).isError,true)
  }
  const variant=await call('update_draft',{spec:single,patch:{depth:400,pattern:'DSD'}})
  assert.equal(variant.structuredContent.spec.depth,400)
  assert.equal(photoDraft(variant.structuredContent.spec).jointPattern.layout,'DSD')
  assert.ok((await call('open_incastro',single)).structuredContent.url)
  assert.equal((await http.post(origin+'/bozza',{data:'x'})).status(),401)
  const errors=[]
  page.on('pageerror',()=>errors.push('errore JS'))
  const samples=[{...bad,height:782,modules:[bad.modules[0],{...bad.modules[1],y:382,clear:[320],fronts:'L-',backs:[2]}]}]
  if(process.env.INCASTRO_TEST_FOTO==='1'){
    for(const n of ['01','02'])samples.push(JSON.parse(await readFile('.build/mcp/'+n+'.json')))
  }
  samples.push({width:538,height:910,depth:420,fastening:'domino',grip:'none',
    modules:[{x:0,y:0,w:538,h:910,fronts:'L',doorFit:'overlay',openers:['956.1004']}]})
  await mkdir('.build/mcp',{recursive:true})
  const keys=['incastro.cucina.v1','incastro.progetto.v1','incastro.cronologia.v2']
  const untouched=()=>page.evaluate(names=>names.every(k=>localStorage.getItem(k)==='originale'),keys)
  for(const [i,args] of samples.entries()){
    const output=await call('create_draft',args)
    assert.ok(!output.isError,output.content[0].text.slice(0,120))
    const {url,spec}=output.structuredContent
    assert.ok(url.startsWith(origin+'/app#bozza=1.'))
    const code=new URL(url).hash.slice(7)
    const key='incastro.bozza.'+code.slice(2,34)+'.incastro.cucina.v1'
    await page.goto(url)
    if(i===0){
      await page.waitForSelector('#password')
      await page.evaluate(names=>names.forEach(k=>localStorage.setItem(k,'originale')),keys)
      await page.fill('#password',pass.toString('utf8'))
      await page.click('#login')
    }
    await page.waitForSelector('html[data-ready=true][data-draft=true]',{state:'attached'})
    assert.ok(page.url()===url)
    assert.ok(await untouched())
    const file=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
    const model=assemble(file)
    assert.deepEqual(file,JSON.parse(JSON.stringify(photoDraft(spec))))
    assert.equal(model.conflicts.length,0)
    assert.deepEqual([model.view.w,model.view.h,model.view.d],[args.width,args.height,args.depth])
    if(args.modules.some(m=>m.openers)){
      const [pose]=model.units[0].model.openers
      assert.equal(pose.product,'blum956')
      assert.equal(pose.kind,'bore')
      assert.ok(await page.locator('link[rel=stylesheet][href^="assets/stile."]').evaluate(el=>!!el.sheet))
      await page.keyboard.press('Control+k')
      await page.fill('#findText','956.1004')
      await page.press('#findText','Enter')
      assert.equal(await page.inputValue('#ixOpener [name=product]'),'blum956')
      await page.keyboard.press('Escape')
      assert.ok(await untouched())
    }else if(i){
      assert.equal(model.model.parts.length,[0,46,49][i])
      assert.equal(model.model.connectors.missing.length,0)
      await page.waitForTimeout(800)
      await page.screenshot({path:'.build/mcp/0'+i+'.png'})
      const [download]=await Promise.all([
        page.waitForEvent('download'),page.locator('header [data-act="save"]').click()
      ])
      assert.equal(download.suggestedFilename().endsWith('.cucina.incastro.json'),true)
      assert.deepEqual(JSON.parse(await readFile(await download.path())),file)
      await download.delete()
    }
    console.log('Bozza',i,'·',file.modules.length,'moduli ·',model.model.parts.length,'pannelli')
    if(i===0){
      await page.evaluate(k=>{
        const file=JSON.parse(localStorage.getItem(k))
        file.name='Modificata'
        localStorage.setItem(k,JSON.stringify(file))
      },key)
      await page.reload()
      await page.waitForSelector('html[data-ready=true][data-draft=true]',{state:'attached'})
      assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).name,key),'Modificata')
      assert.equal((await http.post(endpoint,{data:{}})).status(),401)
      const corrupt=code.slice(0,10)+(code[10]==='A'?'B':'A')+code.slice(11)
      assert.equal((await http.post(origin+'/bozza',{data:corrupt,headers:{'X-Incastro-Azione':'bozza'}})).status(),400)
      assert.equal((await http.post(origin+'/bozza',{data:code})).status(),403)
      assert.ok(await untouched())
    }
    await page.goto('about:blank')
  }
  assert.deepEqual(errors,[])
  await ctx.close()
}
