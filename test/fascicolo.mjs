// node test/fascicolo.mjs [fascicolo.html]
// Le copie, le spunte e gli appunti di prova restano in un profilo temporaneo.
import {createRequire} from 'node:module'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {readFile,writeFile,mkdtemp,unlink,rmdir} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const require=createRequire(import.meta.url)
const {chromium}=require('playwright')
const dir=await mkdtemp(join(tmpdir(),'fascicolo-spazio-'))
const files=[0,1,2].map(i=>join(dir,'schede-'+i+'.html'))
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-sync']})
const errors=[]
try{
  const page=await browser.newPage({locale:'it-IT',offline:true,viewport:{width:927,height:979},reducedMotion:'reduce'})
  page.setDefaultTimeout(4500)
  page.on('request',r=>{if(!/^(file|blob|data):/.test(r.url()))errors.push('richiesta esterna')})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  if(process.argv[2])await writeFile(files[0],await readFile(resolve(process.argv[2])))
  else{
    await page.goto(new URL('../Incastro.html',import.meta.url).href)
    await page.locator('#file').click()
    await page.locator('#dialog [data-act=insetExample]').click()
    await page.locator('#toBench').click()
    const lab=page.frameLocator('#lab')
    const save=lab.locator('#save')
    await save.waitFor()
    assert.equal(await save.getAttribute('aria-label'),'Scarica HTML del laboratorio')
    assert.equal(await lab.locator('#phaseHighlight').count(),1)
    const [download]=await Promise.all([page.waitForEvent('download'),save.click()])
    await download.saveAs(files[0])
  }
  const $=s=>page.locator(s)
  const frame=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  const resize=async(width,height)=>{await page.setViewportSize({width,height});await frame()}
  const open=async i=>{
    await page.goto(pathToFileURL(files[i]).href)
    await page.evaluate(()=>document.fonts.ready)
    await frame()
  }
  const select=async i=>{await $('nav button').nth(i).click();await frame()}
  const trigger=async b=>{await $(b).first().evaluate(el=>el.click());await frame()}
  await open(0)
  const inventory=await page.evaluate(()=>{
    const all=q=>[...document.querySelectorAll(q)]
    return {
      rev:document.body.dataset.rev,
      groups:all('.items').map(g=>g.querySelectorAll('button').length),
      drawings:all('figure>svg').length,
      tasks:all('article input').length,
      unresolved:all('[data-card],[data-go]').filter(b=>!document.getElementById(b.dataset.card||b.dataset.go)).length,
      duplicateIds:all('[id]').length-new Set(all('[id]').map(b=>b.id)).size,
      missingLabels:all('button').filter(b=>!b.textContent.trim()&&!b.getAttribute('aria-label')).length,
      buttonBorder:getComputedStyle(document.getElementById('notes')).borderWidth
    }
  })
  assert.equal(inventory.unresolved+inventory.duplicateIds+inventory.missingLabels,0)
  assert.equal(inventory.buttonBorder,'0px')
  if(!process.argv[2]){
    assert.equal(await $('#project').textContent(),'Madia a filo')
    assert.ok(await $('[id^=hardware-]').count()>0)
    assert.ok(await $('article[id^=part-CR]').count()>0)
  }
  if(inventory.rev==='18B4665'){
    assert.deepEqual(inventory.groups,[3,18,4,18,13])
    assert.equal(inventory.drawings,38)
    assert.equal(inventory.tasks,223)
    assert.equal(await $('.pass').count(),26)
    assert.equal(await $('[id^=pocket-]').count(),144)
  }
  console.log(inventory)
  const sizes=[[320,568],[360,640],[390,844],[428,926],[540,700],[541,700],[670,700],[671,700],[768,1024],[844,390],[890,690],[891,660],[927,979],[1120,840],[1280,720],[1440,900],[1920,1080]]
  let n=0
  for(const [w,h] of sizes){
    await resize(w,h)
    const check=await page.evaluate(()=>{
      const all=(s,base=document)=>[...base.querySelectorAll(s)]
      const problems=[]
      let count=0
      for(const button of all('[data-card]')){
        button.click()
        const card=button.dataset.card
        const article=document.querySelector('article:not([hidden])')
        if(!article||article.id!==card||!article.querySelector('h2')?.innerText)problems.push(card+' visibilità')
        if(document.querySelector('#cardHighlight').parentElement!==button)problems.push(card+' indice')
        if(document.querySelector('#phaseHighlight').parentElement.ariaPressed!=='true')problems.push(card+' fase')
        for(const box of all('body,header,nav,footer,#details,article:not([hidden]),.picker,.items,.pair,.pass,.summary,.surface')){
          if(box.clientWidth&&box.scrollWidth>box.clientWidth+2)problems.push(card+' larghezza '+(box.id||box.className||box.tagName)+' '+box.scrollWidth+'/'+box.clientWidth)
        }
        if(document.querySelector('footer').getBoundingClientRect().bottom>innerHeight+1)problems.push(card+' piè di pagina')
        if(all('button',article).some(b=>b.offsetHeight&&b.offsetHeight<40))problems.push(card+' pulsanti piccoli')
        count++
      }
      return {count,problems:problems.slice(0,5)}
    })
    assert.deepEqual(check.problems,[],w+'×'+h+' '+JSON.stringify(check.problems))
    n+=check.count
  }
  console.log(n+' schede verificate in '+sizes.length+' formati')
  await resize(390,844)
  await select(1)
  await $('.picker').click()
  assert.equal(await $('.picker').getAttribute('aria-expanded'),'true')
  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  assert.equal(await $('.picker').getAttribute('aria-expanded'),'true')
  await page.keyboard.press('Space')
  assert.equal(await $('.picker').getAttribute('aria-expanded'),'false')
  assert.match(await $('article:not([hidden])').getAttribute('id'),/^part-/)
  await $('.picker').click()
  await page.keyboard.press('Escape')
  assert.equal(await $('.picker').getAttribute('aria-expanded'),'false')
  await $('.picker').click()
  await page.mouse.click(1,1)
  assert.equal(await $('.picker').getAttribute('aria-expanded'),'false')
  const current=await $('article:not([hidden])').getAttribute('id')
  await resize(927,979)
  assert.equal(await $('.items [aria-current=true]').getAttribute('data-card'),current)
  assert.equal(await $('.picker').isVisible(),false)
  await page.emulateMedia({reducedMotion:'no-preference'})
  await frame()
  const motion=await page.evaluate(()=>{
    const move=(trigger,selector,axis)=>{
      const mark=document.querySelector(selector)
      const start=mark.getBoundingClientRect()[axis]
      trigger.click()
      const a=mark.getAnimations()[0]
      a.pause();a.currentTime=70
      const mid=mark.getBoundingClientRect()[axis]
      a.finish()
      const end=mark.getBoundingClientRect()[axis]
      return Math.min(start,end)<mid&&mid<Math.max(start,end)&&a.effect.getTiming().duration===250
    }
    return [move(document.querySelector('[data-phase="4"]'),'#phaseHighlight','left'),
            move(document.querySelector('.index:not([hidden]) button'),'#cardHighlight','top')]
  })
  assert.deepEqual(motion,[true,true])
  await page.emulateMedia({reducedMotion:'reduce'})
  await select(0)
  await trigger('[data-card="sheet-0"]')
  assert.deepEqual(await page.evaluate(()=>document.getAnimations().map(a=>[a.playState,a.effect.target.id,a.transitionProperty,a.animationName])),[])
  for(const [w,h] of [[320,568],[844,390],[927,979],[1440,900]]){
    await resize(w,h)
    await $('article:not([hidden]) [data-zoom]').first().click()
    assert.ok(await $('#large').isVisible())
    const before=await $('#large>div>svg').boundingBox()
    await $('.zoomTools [title="Ingrandisci"]').click()
    const after=await $('#large>div>svg').boundingBox()
    assert.ok(after.width>before.width)
    await $('.zoomTools [title="Adatta al riquadro"]').click()
    const overflow=await $('#large>div').evaluate(b=>[b.scrollWidth-b.clientWidth,b.scrollHeight-b.clientHeight])
    assert.ok(Math.max(...overflow)<=1,JSON.stringify({w,overflow}))
    await $('.zoomValue').click()
    assert.equal(await $('.zoomValue').innerText(),'100%')
    await page.keyboard.press('Escape')
    assert.equal(await $('#large').isVisible(),false)
  }
  await page.locator('article:not([hidden]) input').first().check()
  await $('#notes').click()
  const memo='Controllo · 42 < 50 & prova "righello"'
  await $('#text').fill(memo)
  await page.keyboard.press('Escape')
  await page.reload()
  await frame()
  assert.equal(await $('#text').inputValue(),memo)
  for(const i of [1,2]){
    const [d]=await Promise.all([page.waitForEvent('download'),$('#save').click()])
    await d.saveAs(files[i])
    await open(i)
    assert.equal(await $('#text').inputValue(),memo)
    assert.ok(await $('article input:checked').count()>0)
    for(const sel of ['#phaseHighlight','#cardHighlight','.picker','.zoomTools','header .brand']){
      assert.equal(await $(sel).count(),1)
    }
    assert.equal(await $('article input').count(),inventory.tasks)
  }
  assert.deepEqual(errors,[])
  console.log('Menu, tastiera, movimento ridotto, zoom, spunte, note, riapertura e due copie offline verificati')
}finally{
  await browser.close()
  await Promise.all(files.map(f=>unlink(f).catch(e=>{if(e.code!=='ENOENT')throw e})))
  await rmdir(dir)
}
