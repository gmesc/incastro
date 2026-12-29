import {testMcp} from './mcp.mjs'
import {chromium} from 'playwright'
import {readFile,writeFile,readdir} from 'node:fs/promises'
import {createHash,randomUUID} from 'node:crypto'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
import {verifyMenus} from './menus.mjs'
import {checkIcons} from '../../test/favicon-ui.mjs'
import {pickModel,workbench} from '../../test/avvio-ui.mjs'

export async function verify({origin,pass,localData}){
  const local=!!localData
  if(!local)assert.equal(origin,'https://incastro.insegnai.ch')
  const web=JSON.parse(await readFile('.build/sito-protetto/app/manifest.json'))
  const key=Object.keys(web.assets).find(s=>s.startsWith('assets/kernel.'))
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-sync']})
  let step
  function phase(text){step=text;console.log(text)}
  let diagnostics=[]
  try{
    if(local){
      phase('MCP riservato, link cifrati, login e bozze isolate')
      await testMcp({browser,origin,pass,localData})
    }
    const ctx=await browser.newContext({locale:'it-IT',viewport:{width:1440,height:900},ignoreHTTPSErrors:local})
    await ctx.route('**/*',route=>{
      const url=route.request().url()
      if(url.startsWith(origin+'/')||/^(data|blob):/.test(url))return route.continue()
      diagnostics.push('Destinazione non ammessa')
      return route.abort()
    })
    const page=await ctx.newPage(),http=ctx.request
    page.setDefaultTimeout(12000)
    page.on('pageerror',()=>diagnostics.push('Errore JavaScript'))
    page.on('response',res=>{if(res.status()>=400&&res.request().method()==='GET')diagnostics.push(res.status()+' '+new URL(res.url()).pathname.slice(0,60))})
    page.on('request',r=>{if(!r.url().startsWith(origin+'/')&&!/^(data|blob):/.test(r.url()))diagnostics.push('Richiesta esterna')})
    const status=async path=>(await http.get(origin+path,{maxRedirects:0})).status()
    const checkLayout=async()=>{
      const dims=await page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth,document.getElementById('login').getBoundingClientRect().bottom,innerHeight])
      assert.ok(dims[1]<=dims[0]+1&&dims[2]<=dims[3]+1,dims.join(' / '))
    }
    phase('Presentazione pubblica, guida e collegamento alla postazione')
    const home=await page.goto(origin+'/')
    assert.equal(home.status(),200)
    assert.ok((await home.body()).equals(await readFile('.build/sito-protetto/site/index.html')))
    assert.equal(home.headers()['set-cookie'],undefined)
    await page.waitForSelector('html[data-ready=true]',{state:'attached'})
    await checkIcons(page,'sito')
    assert.equal(await page.locator('#entra').getAttribute('href'),'https://incastro.insegnai.ch/app')
    assert.equal(await page.locator('#guida').getAttribute('href'),'./guida/index.html')
    await page.click('#guida')
    await page.waitForURL(origin+'/guida/index.html')
    await checkIcons(page,'sito')
    assert.equal(await page.locator('a[href="https://incastro.insegnai.ch/app"]').count(),1)
    assert.equal((await ctx.cookies()).length,0)
    if(local){
      for(const file of await readdir('.build/sito-protetto/site',{recursive:true})){
        if(!file.includes('.'))continue
        const r=await http.get(origin+'/'+file,{maxRedirects:0})
        assert.equal(r.status(),200)
        assert.ok((await r.body()).equals(await readFile('.build/sito-protetto/site/'+file)),file)
      }
      for(const path of ['/guida/','/index.php'])assert.equal(await status(path),200)
      for(const path of ['/app/','/guida'])assert.equal(await status(path),308)
      for(const path of ['/site/index.html','/viste/index.html','/guida/viste/manifest.json','/guida/app','/viste/.env','/Regia.html'])
        assert.equal(await status(path),404)
      assert.equal((await http.post(origin+'/')).status(),405)
    }
    phase('Pagina riservata')
    const entry=await page.goto(origin+'/app')
    assert.equal(page.url(),origin+'/app')
    assert.equal(entry.status(),200)
    assert.match(entry.headers()['cache-control'],/no-store/)
    assert.ok(!(await entry.text()).includes('shop-seed'))
    await page.waitForSelector('#password')
    await page.evaluate(()=>document.fonts.ready)
    assert.equal(await page.title(),'Accedi a Incastro')
    const csrf=await page.locator('[name=csrf]').inputValue()
    assert.ok(/^[0-9a-f]{64}$/.test(csrf))
    const template=await readFile('.build/sito-protetto/login/index.html','utf8')
    assert.ok(await entry.text()===template.replace('__CSRF__',csrf).replace('__MESSAGE__',''))
    assert.deepEqual(await page.locator('form').evaluate(f=>[f.action,f.method]),[origin+'/accedi','post'])
    for(const file of ['accesso.js','accesso.css','marchio.svg','carattere.woff2','madia.webp','OFL.txt']){
      const received=await http.get(origin+'/'+file,{maxRedirects:0})
      assert.equal(received.status(),200)
      assert.ok((await received.body()).equals(await readFile('.build/sito-protetto/login/'+file)))
    }
    await checkLayout()
    const prefix=local?'locale':'online'
    await page.screenshot({path:'.build/'+prefix+'-accesso.png'})
    for(const [w,h] of [[390,844],[320,568],[768,1024],[1024,768]]){
      await page.setViewportSize({width:w,height:h})
      await checkLayout()
      if(w===390)await page.screenshot({path:'.build/'+prefix+'-telefono.png'})
    }
    await page.setViewportSize({width:1440,height:900})
    await page.click('#reveal')
    assert.equal(await page.locator('#password').getAttribute('type'),'text')
    await page.click('#reveal')
    phase('Risorse protette e cookie')
    for(const path of ['/app/index.html','/login/index.html','/data/access.json','/server/access.php','/.incastro-private/data/access.json']){
      assert.ok([403,404].includes(await status(path)))
    }
    for(const path of [key,'manifest.json',...Object.keys(web.assets).filter(s=>s.includes('shop-seed.')||s.endsWith('.js'))]){
      assert.equal(await status('/'+path),401)
    }
    const pre=(await ctx.cookies()).find(c=>c.name==='__Host-Incastro')
    assert.ok(pre?.secure&&pre.httpOnly&&pre.sameSite==='Strict'&&pre.path==='/')
    const send=async password=>{
      assert.equal(new URL(page.url()).origin,origin)
      assert.equal(await page.locator('form').evaluate(f=>f.action),origin+'/accedi')
      assert.equal(await page.locator('#password').getAttribute('type'),'password')
      await page.locator('#password').focus()
      await page.keyboard.insertText(password)
      const [post]=await Promise.all([
        page.waitForResponse(r=>r.request().method()==='POST'&&r.url()===origin+'/accedi'),page.click('#login')
      ])
      return post.status()
    }
    if(local){
      phase('Controlli degli invii e rifiuto della password errata')
      const bogus=await http.post(origin+'/accedi',{form:{password:randomUUID()},maxRedirects:0})
      assert.equal(bogus.status(),403)
      const wrong=await send(randomUUID())
      assert.equal(wrong,401)
      await page.getByRole('alert').waitFor()
      assert.match(await page.locator('#message').innerText(),/Password errata/)
      assert.equal(await page.locator('#password').inputValue(),'')
    }
    phase('Accesso alla postazione')
    assert.equal(await send(pass.toString('utf8')),303)
    await page.locator('html[data-ready=true][data-engine=cpp]').waitFor({state:'attached'})
    assert.equal(page.url(),origin+'/app')
    if(local)await checkIcons(page,'webapp')
    await workbench(page)
    await page.locator('#host canvas').first().waitFor()
    const granted=(await ctx.cookies()).find(c=>c.name===pre.name)
    assert.ok(granted?.value!==pre.value&&granted?.httpOnly&&granted.secure)
    assert.equal(await status('/sessione'),204)
    const manifest=await http.get(origin+'/manifest.json')
    assert.equal(manifest.status(),200)
    assert.deepEqual(await manifest.json(),web)
    assert.equal(await page.locator('#incastroSignOut').count(),1)
    await page.screenshot({path:'.build/'+prefix+'-app.png'})
    phase('Barra dei menu e uscita su telefono, tablet e computer')
    for(const width of [320,360,390,430,768,820,821,830,840,850,900,1024,1090,1100,1200,1440]){
      await page.setViewportSize({width,height:width===1440?900:800})
      const fits=await page.evaluate(async()=>{
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
        const items=[...document.querySelectorAll('header #file,header #projectName,header nav>button,header nav .drop,header .actions button')]
          .map(e=>e.getBoundingClientRect()).filter(r=>r.width>0&&r.height>0)
        const exit=document.querySelector('#incastroSignOut')
        const r=exit.getBoundingClientRect()
        return !!r.width&&document.querySelector('#app>header').getBoundingClientRect().right<=innerWidth+1&&
          exit.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
          &&items.every((a,i)=>a.left>=-1&&a.right<=innerWidth+1&&items.slice(i+1).every(b=>
            a.right<=b.left+1||b.right<=a.left+1||a.bottom<=b.top+1||b.bottom<=a.top+1))
      })
      if(width===390||!fits)await page.screenshot({path:'.build/'+prefix+'-barra-'+width+'.png'})
      if(!fits)console.log('Larghezza da correggere',width)
      assert.ok(fits)
      if([320,390,821,1440].includes(width)){
        for(const menu of ['shopMenu','testMenu']){
          const button=page.locator('header .drop[aria-controls='+menu+']')
          await button.click()
          const panel=page.locator('#'+menu)
          const bounds=await panel.boundingBox()
          assert.ok(bounds&&bounds.x>=0&&bounds.x+bounds.width<=width+1)
          assert.equal(await button.getAttribute('aria-expanded'),'true')
          await page.keyboard.press('Escape')
          await panel.waitFor({state:'hidden'})
        }
      }
    }
    phase('Voci dei menu e scorrimento della linea di navigazione')
    await verifyMenus({page,origin,local})
    phase('Integrità delle risorse dopo il login')
    for(const [name,meta] of Object.entries(web.assets)){
      const response=await http.get(origin+'/'+(name==='index.html'?'app':name))
      assert.equal(response.status(),200)
      assert.match(response.headers()['cache-control'],/no-store/)
      assert.equal(createHash('sha256').update(await response.body()).digest('hex'),meta.sha256)
    }
    phase('Apertura del laboratorio e render C++')
    await page.click('#toBench')
    await page.frameLocator('#lab').locator('#phaseHighlight').waitFor({state:'attached'})
    await page.goto(origin+'/app')
    await workbench(page)
    await page.click('[aria-controls=shopMenu]')
    await page.click('#shopMenu [data-act=studio]')
    await page.locator('#studio .studio-host canvas').waitFor()
    await page.locator('#studio [name=samples]').selectOption('4')
    await page.locator('#studio [name=pixels]').selectOption('640')
    await page.click('#studioStart')
    await page.waitForFunction(()=>document.querySelector('#studio')?.getAttribute('aria-busy')==='false',null,{timeout:65000})
    assert.match(await page.locator('#studio [role=status]').innerText(),/Pronto/)
    await page.keyboard.press('Escape')
    const other=await ctx.newPage()
    other.setDefaultTimeout(8500)
    if(local){
      await other.addInitScript(()=>{
        const original=HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext=function(kind,...args){
          if(kind==='webgl2'&&!window.allow3D)return null
          return original.call(this,kind,...args)
        }
      })
    }
    await other.goto(origin+'/app')
    await workbench(other)
    if(local){
      phase('Accesso senza WebGL')
      await other.waitForSelector('.simple-view [data-panel]>div')
      await other.click('#cam [data-view=side]')
      assert.equal(await other.getAttribute('#cam [data-view=side]','aria-pressed'),'true')
      phase('Madia con ante e cassetti nella vista compatibile')
      await pickModel(other,'mixed')
      await other.click('#tools [data-tool=shelves]')
      await other.selectOption('#shelfSpace','1')
      assert.equal(await other.inputValue('#spaceCount'),'2')
      await other.selectOption('#shelfSpace','0')
      await other.click('#spaceHand')
      assert.match(await other.innerText('#spaceHand'),/destra/)
      await other.click('#hardwareTools')
      assert.equal(await other.inputValue('#hardware [name="h.hand"]'),'dx')
      await other.selectOption('#hw-space','1')
      assert.equal(await other.inputValue('#hardware [name="r.count"]'),'2')
      await other.keyboard.press('Escape')
      await other.click('#undo')
      assert.match(await other.innerText('#spaceHand'),/sinistra/)
      phase('Ripristino di WebGL')
      await other.evaluate(()=>{window.allow3D=true})
      await other.click('#retry3D button')
      await other.waitForSelector('#host canvas')
      assert.equal(await other.locator('.simple-view').count(),0)
      console.log('Vista senza WebGL e ripristino nella stessa sessione verificati.')
    }
    phase('Uscita da tutte le schede')
    if(local)assert.equal((await http.post(origin+'/esci')).status(),403)
    page.once('dialog',d=>d.accept())
    await page.click('#incastroSignOut')
    await page.waitForSelector('#password')
    await other.waitForSelector('#password')
    const after=(await ctx.cookies()).find(c=>c.name===pre.name)
    assert.ok(after&&after.value!==granted.value)
    assert.ok((await page.locator('[name=csrf]').inputValue())===(await other.locator('[name=csrf]').inputValue()))
    if(local){
      const expired=await browser.newContext({ignoreHTTPSErrors:true})
      await expired.addCookies([granted])
      assert.equal((await expired.request.get(origin+'/sessione')).status(),401)
      await expired.close()
    }
    assert.equal(await status('/'+key),401)
    assert.equal(await status('/sessione'),401)
    assert.equal(await status('/manifest.json'),401)
    await other.close()
    if(local){
      phase('Scadenza, controllo degli URL e limite dei tentativi')
      assert.equal(await send(pass.toString('utf8')),303)
      await page.waitForSelector('html[data-ready=true]')
      const current=(await ctx.cookies()).find(c=>c.name===pre.name)
      const session=join(localData,'sessions','sess_'+current.value)
      assert.ok((await readdir(join(localData,'sessions'))).includes('sess_'+current.value))
      const data=await readFile(session,'utf8')
      await writeFile(session,data.replace(/until\|i:\d+;/,'until|i:1;'))
      assert.equal(await status('/sessione'),401)
      await page.goto(origin+'/app')
      await page.waitForSelector('#password')
      for(const path of ['/.user.ini','/.htaccess','/login/index.html','/server/access.php','/data/access.json','/app/index.html','/non-esiste']){
        assert.equal(await status(path),404)
      }
      for(let i=0;i<6;i++)assert.equal(await send(randomUUID()),401)
      assert.equal(await send(randomUUID()),429)
      assert.match(await page.locator('#message').innerText(),/Troppi tentativi/)
    }
    assert.deepEqual(diagnostics,[])
    console.log('Accesso, '+(Object.keys(web.assets).length+1)+' risorse e uscita verificati. Nessuna richiesta esterna.')
  }catch(e){
    console.log('Fase da verificare · '+step,diagnostics.slice(-5))
    if(e.code==='ERR_ASSERTION')console.log('Confronto',e.operator,typeof e.actual==='number'?e.actual:'',typeof e.expected==='number'?e.expected:'')
    const error=new Error()
    error.safeReason=step+' · '+e.name
    throw error
  }finally{await browser.close()}
}
