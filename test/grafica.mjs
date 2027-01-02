import {workbench} from './avvio-ui.mjs'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:'chrome',headless:true,
  args:['--disable-background-networking','--disable-sync','--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:1280,height:820},offline:true})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,96))})
const click=selector=>page.locator(selector).first().click()
const frame=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
const snap=async name=>{
  if(process.env.CAPTURE)await page.screenshot({path:'.build/'+name+'.png'})
}
const transform=()=>page.locator('.simple-view>div').evaluate(model=>model.style.transform)
const barRect=async()=>page.locator('.hover-slide').evaluate(async marker=>{
  await Promise.allSettled(marker.getAnimations().map(a=>a.finished))
  const b=marker.getBoundingClientRect(),t=document.querySelector('[data-hovered]').getBoundingClientRect()
  return [t.x-b.x,b.width-t.width,t.y-b.y,b.height-t.height].map(Math.round)
})
async function glide(from,to,extra=0){
  await page.hover(from)
  await barRect()
  await page.hover(to)
  // Campiona l’animazione effettiva anche se Chrome salta un fotogramma.
  const travel=await page.locator('.hover-slide').evaluate(el=>{
    const [animation]=el.getAnimations()
    if(!animation)return 0
    animation.pause()
    const points=new Set(),duration=animation.effect.getTiming().duration
    for(const fraction of [0,.15,.35,.7,1]){
      animation.currentTime=duration*fraction
      const {x,y}=el.getBoundingClientRect()
      points.add(Math.round(x)+'/'+Math.round(y))
    }
    animation.finish()
    return points.size
  })
  assert.ok(travel>=3,'Movimento mancante da '+from+' a '+to+' · '+travel)
  assert.deepEqual(await barRect(),[extra,extra*2,0,0])
}
try{
  page.setDefaultTimeout(5000)
  // Solo nella pagina di collaudo. Simula un contesto rifiutato e poi il
  // ritorno del driver, mantenendo la stessa scheda e lo stesso progetto.
  await page.addInitScript(()=>{
    const getContext=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(kind,...args){
      if(kind==='webgl2'&&!window.allow3D)return null
      return getContext.call(this,kind,...args)
    }
  })
  await page.goto(pathToFileURL('Incastro.html').href)
  await page.waitForSelector('html[data-ready=true]')
  await workbench(page)
  await frame()
  assert.ok(await page.locator('#cam').isVisible(),'Bolla delle viste assente')
  assert.ok(await page.locator('#zoom').isVisible())
  await snap('compatibile')
  const views=new Set()
  for(const name of ['front','side','top','iso']){
    await click('#cam [data-view='+name+']')
    views.add(await transform())
    assert.equal(await page.getAttribute('#cam [data-view='+name+']','aria-pressed'),'true')
  }
  assert.equal(views.size,4)
  await page.mouse.move(600,440)
  await page.mouse.down()
  await page.mouse.move(700,495,{steps:6})
  await page.mouse.up()
  assert.ok(!views.has(await transform()))
  await click('#zoom [data-act=more]')
  assert.ok(parseInt(await page.textContent('#scale'))>100)
  await click('#zoom [data-act=fit]')
  await click('#cam [data-view=front]')
  await page.mouse.click(640,410)
  const selection=await page.locator('#selected b').textContent()
  assert.ok(selection)
  await click('#retry3D button')
  assert.ok(await page.locator('.simple-view').isVisible())
  for(const [width,height] of [[320,480],[568,320],[390,844]]){
    await page.setViewportSize({width,height})
    await frame()
    for(const key of ['#retry3D button','#host .dq-chip','#host .dq-arrow']){
      const reachable=await page.locator(key).evaluate(el=>{
        const rect=el.getBoundingClientRect()
        return el.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2))
      })
      assert.ok(reachable,key+' non raggiungibile a '+width+' × '+height)
    }
  }
  await snap('compatibile-mobile')
  const project=()=>page.evaluate(()=>localStorage.getItem('incastro.progetto.v1'))
  const saved=await project()
  await page.evaluate(()=>{window.allow3D=true})
  await click('#retry3D button')
  await page.waitForSelector('#host canvas')
  assert.equal(await page.locator('.simple-view').count(),0)
  assert.ok(await page.locator('#options').isVisible())
  assert.equal(await project(),saved)
  assert.equal(await page.locator('#selected b').textContent(),selection)
  await page.setViewportSize({width:1280,height:820})
  await click('#selected [data-act=unpick]')
  await glide('header [data-tab=model]','header [data-tab=board]',10)
  await glide('header [data-tab=board]','[aria-controls=shopMenu]',10)
  await glide('header [data-act=open]','header [data-act=save]')
  await glide('#cam [data-view=top]','#cam [data-view=front]')
  await glide('#zoom [data-act=less]','#zoom [data-act=more]')
  await glide('#options [data-act=dims]','#options [data-act=explode]')
  await click('[aria-controls=shopMenu]')
  await glide('#shopMenu [data-tab=cut]','#shopMenu [data-tab=lab]')
  await page.keyboard.press('Escape')
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.hover('header [data-tab=model]')
  await page.hover('header [data-tab=board]')
  assert.equal(await page.locator('.hover-slide').evaluate(el=>el.getAnimations().length),0)
  assert.deepEqual(await barRect(),[10,20,0,0])
  for(const width of [320,390,821,1280]){
    await page.setViewportSize({width,height:760})
    await page.hover('header [aria-controls=testMenu]')
    await frame()
    assert.deepEqual(await barRect(),[10,20,0,0])
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  }
  await page.mouse.move(800,390)
  await frame()
  assert.equal(await page.locator('.hover-slide').count(),0)
  assert.deepEqual(errors,[])
  console.log('3D semplificato, ripresa WebGL, selezione, zoom e sfondi mobili delle barre verificati')
}finally{await browser.close()}

