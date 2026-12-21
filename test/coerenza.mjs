import {fileTools,workbench} from './avvio-ui.mjs'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:'chrome',headless:true,ignoreDefaultArgs:['--hide-scrollbars'],
  args:['--disable-background-networking','--disable-sync','--enable-unsafe-swiftshader']})
const page=await browser.newPage({locale:'it-IT',offline:true,viewport:{width:1440,height:900}})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
const $=s=>page.locator(s).first(),click=s=>$(s).click()
page.setDefaultTimeout(4500)
const tick=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
let menuFor={}
const tab=async name=>{
  const btn=$('header [data-tab="'+name+'"]')
  if(!await btn.isVisible())await click('[aria-controls='+menuFor[name]+']')
  await btn.click()
  await tick()
}
try{
  await page.goto(pathToFileURL(resolve(process.argv[2]||'Incastro.html')).href)
  await page.waitForSelector('html[data-ready=true]')
  await workbench(page)
  await page.evaluate(()=>document.fonts.ready)
  await fileTools(page)
  const rename=$('#rename input')
  await rename.fill('Verifica Invio')
  await rename.press('Enter')
  if(!await $('#dialog').isVisible()||await $('#projectName').textContent()==='Verifica Invio')errors.push('Invio ha confermato il nome')
  if(await $('#dialog').isVisible())await page.keyboard.press('Escape')
  if(await $('#shopMenu [data-tab=kitchen]').count())errors.push('Composizione cucina in Officina')
  // Il menu effettivamente distribuito è l'inventario delle viste da verificare.
  const entries=await page.locator('header nav button[data-tab],header nav button[data-act]').evaluateAll(
    buttons=>buttons.map(b=>({key:b.dataset.tab||b.dataset.act,tab:!!b.dataset.tab,menu:b.closest('.menu')?.id})))
  assert.equal(new Set(entries.map(o=>o.key)).size,entries.length,'Una voce compare in più punti della navigazione')
  menuFor=Object.fromEntries(entries.map(o=>[o.key,o.menu]))
  const allPages=['shop',...entries.filter(o=>o.tab&&!['shop','model'].includes(o.key)).map(o=>o.key)]
  const dialogs=entries.filter(o=>!o.tab).map(o=>o.key)
  const sizes=[]
  for(const name of ['shop','parts','board','cut','groove','plinth','joint','draw','analysis','assist','optimize']){
    await tab(name)
    const v=await page.evaluate(()=>{
      const title=document.querySelector('#work h1')
      const body=document.querySelector('#shPage')||document.querySelector('#work > .page')
      if(!title||!body)return null
      const box=title.getBoundingClientRect(),frame=body.getBoundingClientRect()
      const workspace=document.querySelector('#workspace').getBoundingClientRect()
      const side=document.querySelector('#side').getBoundingClientRect()
      return {font:getComputedStyle(title).fontSize,y:Math.round(box.y),x:Math.round(box.x),width:Math.round(frame.width),
        workspace:Math.round(workspace.width),sidebar:Math.round(side.width),
        scroll:document.querySelector('#work').scrollHeight>document.querySelector('#work').clientHeight}
    })
    sizes.push({name,...v})
    if(!v||v.font!==sizes[0].font||Math.abs(v.y-sizes[0].y)>1)errors.push('Intestazione '+name)
    if(['cut','groove','plinth','joint','analysis','assist','optimize'].includes(name)){
      const btn=$('#settings [data-section]')
      const mark=()=>btn.evaluate(b=>[b.getAttribute('aria-expanded'),b.querySelector('svg')?.innerHTML||b.querySelector('[data-fold]')?.textContent,
        getComputedStyle(b.closest('.block').querySelector('.params')).display])
      const before=await mark()
      await btn.click()
      const after=await mark()
      if(before[0]===after[0]||before[1]===after[1]||before[2]===after[2])errors.push('Segno invariato in '+name)
      await btn.click()
    }
  }
  const [shop,parts,board]=sizes
  const cut=sizes.find(v=>v.name==='cut'),optimizer=sizes.find(v=>v.name==='optimize')
  assert.ok(optimizer.sidebar>0)
  for(const key of ['sidebar','x','width'])assert.equal(optimizer[key],cut[key],'Layout della barra laterale · '+key)
  assert.equal(parts.x,board.x)
  assert.equal(parts.width,board.width)
  for(const v of sizes){
    assert.equal(v.workspace,shop.workspace,v.name)
    assert.ok(Math.abs(v.x+v.width-shop.x-shop.width)<=1,v.name)
  }
  console.table(sizes)
  const testKey=async(name,value)=>{
    const el=$('#settings .optimizer-settings [name="'+name+'"]')
    await el.fill(value)
    await el.press('Enter')
    assert.equal(await el.evaluate(e=>document.activeElement===e),false)
    assert.ok(await $('#ixOptimize').isVisible())
  }
  const setImport=(file,content)=>$('#settings [data-tool-file]').setInputFiles({name:file,mimeType:'text/csv',buffer:Buffer.from(content)})
  assert.ok(await $('#settings .optimizer-settings').isVisible())
  assert.ok(!await $('#dialog').isVisible())
  await click('#settings [name=mitre]')
  const mitreReport=()=>$('#ixOptimize [data-mitre]').textContent()
  assert.match(await mitreReport(),/solco misurato/)
  await click('#settings [data-ix=ks-spec]')
  await testKey('ksKerf','1,8')
  assert.match(await mitreReport(),/[1-9]\d* di \d+ tagli/)
  assert.ok(await $('#ixOptimize option[value=mitre]').count())
  await click('#ixOptimize [data-ix=ks-list]')
  assert.equal(await $('#ixOptimize [name=machineFilter]').inputValue(),'mitre')
  await testKey('ksKerf','70')
  assert.ok(await $('#ixOptimize [data-ix=csv]').isDisabled())
  assert.ok(!await $('#ixOptimize [data-jobs]').isVisible())
  await testKey('ksKerf','3,2')
  assert.ok(await $('#ixOptimize [data-ix=csv]').isEnabled())
  assert.match(await mitreReport(),/diverso/)
  assert.equal(await $('#ixOptimize option[value=mitre]').count(),0)
  await testKey('ksKerf','1,8')
  await setImport('binari.csv','tipo;nome;corsa\nbinario;Binario prova;2230')
  await click('#settings [data-ix=tool-accept]')
  await click('#settings [data-ix=tool-use]')
  assert.equal(await $('#settings [name="estimate.rail"]').inputValue(),'2230')
  await setImport('errore.csv','tipo;nome;corsa\nbinario;Errato;40300')
  await $('#settings [data-tool-status] .ix-warn').waitFor()
  await click('#ixOptimize [type=submit]')
  await tick()
  assert.match(await $('#settings [data-library]').textContent(),/Binario prova/)
  assert.equal(await $('#settings [name="estimate.rail"]').inputValue(),'2230')
  if(process.env.CAPTURE)await page.screenshot({path:'.build/ottimizza.png'})
  await page.setViewportSize({width:390,height:844})
  assert.ok(!await $('#side').isVisible())
  await click('#ixOptimize [data-act=settings]')
  assert.ok(await $('#settings .optimizer-settings').isVisible())
  await testKey('estimate.rail','2200')
  await click('#settings .sideClose')
  assert.ok(!await $('#side').isVisible())
  await click('#ixOptimize [data-act=settings]')
  assert.equal(await $('#settings [name="estimate.rail"]').inputValue(),'2200')
  await page.keyboard.press('Escape')
  assert.ok(!await $('#side').isVisible())
  await click('#ixOptimize [type=submit]')
  await page.setViewportSize({width:1440,height:900})
  await tab('cut')
  await tab('optimize')
  assert.equal(await $('#settings [name="estimate.rail"]').inputValue(),'2200')
  await click('header [aria-controls=shopMenu]')
  await click('header [data-act=production]')
  const gap=await page.evaluate(()=>{
    const center=k=>{const r=document.querySelector('[name='+k+']').getBoundingClientRect();return r.y+r.height/2}
    return Math.max(...['unfinished','notesOnly'].map(id=>Math.round(Math.abs(center(id)-center('machineFilter')))))
  })
  if(gap>2)errors.push('Postazione · disallineamento '+gap+' px')
  await page.keyboard.press('Escape')
  for(const name of dialogs){
    await click('header [aria-controls='+menuFor[name]+']')
    await click('header [data-act='+name+']')
    await tick()
    const dialog=$('#dialog')
    if(!await dialog.isVisible()){errors.push('Finestra mancante · '+name);continue}
    assert.equal((await dialog.boundingBox()).width,1440,name)
    const title=await $('#dialog .modalhead h2').evaluate(el=>({font:getComputedStyle(el).fontSize,y:el.getBoundingClientRect().y}))
    assert.equal(title.font,shop.font,name)
    assert.ok(Math.abs(title.y-shop.x)<=1,name)
    if(name==='guided'){
      for(const [width,height] of [[390,844],[1024,768],[1280,720],[1440,900]]){
        await page.setViewportSize({width,height})
        await tick()
        const box=await $('#ixAssembly [data-ix=next]').boundingBox()
        if(box.y+box.height>height)errors.push('Avanti fuori vista · '+width+' × '+height)
      }
    }
    const size=$('#dialog [data-act=sizeWindow]')
    await size.press('Enter')
    assert.equal(await size.getAttribute('aria-pressed'),'true')
    await size.click()
    assert.ok((await dialog.boundingBox()).width<1440)
    await size.click()
    assert.equal((await dialog.boundingBox()).width,1440)
    if(process.env.CAPTURE)await page.screenshot({path:'.build/'+name+'.png'})
    await page.keyboard.press('Escape')
  }
  await tab('shop')
  await click('#shPage [data-sh=more]')
  await click('#shPage [data-sh=shopping]')
  assert.equal((await $('#dialog').boundingBox()).width,1440)
  assert.equal(await $('#dialog h2').evaluate(e=>getComputedStyle(e).fontSize),shop.font)
  await page.keyboard.press('Escape')
  const layoutCases=[[320,568],[390,844],[768,1024],[1024,768],[1280,800],[1440,900],[1920,1080],[2560,1200]]
  for(const [width,height] of layoutCases){
    await page.setViewportSize({width,height})
    await tick()
    let reference,partsRect
    for(const name of allPages){
      await tab(name)
      if(name==='lab')await page.frameLocator('#lab').locator('.embedded h1').waitFor()
      const measurement=await page.evaluate(()=>{
        const frame=document.querySelector('#lab'),work=document.querySelector('#work')
        const title=frame?frame.contentDocument.querySelector('h1'):work.querySelector('h1')
        const workspace=document.querySelector('#workspace').getBoundingClientRect()
        const offset=frame?.getBoundingClientRect(),heading=title.getBoundingClientRect()
        const element=frame||work.querySelector('#shPage,.page'),box=element.getBoundingClientRect()
        return {y:Math.round((offset?.top||0)+heading.top),font:title.ownerDocument.defaultView.getComputedStyle(title).fontSize,
          x:Math.round((offset?.left||0)+heading.left),workspace:Math.round(workspace.width),
          right:Math.round(box.right-parseFloat(getComputedStyle(element).paddingRight)-(offset?heading.left:0)),
          overflow:work.scrollWidth-work.clientWidth}
      })
      if(name==='shop')reference=measurement
      if(name==='parts')partsRect=measurement
      if(name==='board'&&partsRect.x!==measurement.x)errors.push('Distinta e tavole si spostano a '+width)
      if(measurement.font!==reference.font||measurement.workspace!==reference.workspace||
         Math.abs(measurement.y-reference.y)>1||Math.abs(measurement.right-reference.right)>1||measurement.overflow>1)
        errors.push([width,name,measurement,reference])
    }
  }
  console.log('Allineamento di '+allPages.length+' viste su '+layoutCases.length+' schermi, '+(dialogs.length+1)+' finestre e importazione utensili.')
  if(errors.length)console.log(JSON.stringify(errors.slice(0,12)))
  assert.deepEqual(errors,[])
}finally{await browser.close()}
