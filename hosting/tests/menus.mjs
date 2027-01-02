import assert from 'node:assert/strict'
import {devices} from 'playwright'
import {workbench} from '../../test/avvio-ui.mjs'

// Misura in fotogrammi reali la linea dell'intestazione. La posizione finale
// da sola non consente di distinguere lo scorrimento da un salto istantaneo.
async function slide(page,target,action,reduced=false){
  await page.evaluate(()=>{
    const line=document.querySelector('#navHighlight')
    const frames=window.navFrames={left:line.getBoundingClientRect().left,steps:[],times:[]}
    function sample(){
      frames.steps.push(line.getBoundingClientRect().left)
      for(const a of line.getAnimations())frames.times.push(a.effect.getTiming().duration)
      if(!frames.stop)requestAnimationFrame(sample)
    }
    sample()
  })
  await action()
  const info=await page.evaluate(async selector=>{
    await new Promise(done=>requestAnimationFrame(done))
    const line=document.querySelector('#navHighlight'),goal=document.querySelector(selector)
    await Promise.all(line.getAnimations().map(a=>a.finished))
    const f=window.navFrames
    f.stop=true
    const box=line.getBoundingClientRect(),button=goal.getBoundingClientRect()
    const low=Math.min(f.left,button.left),high=Math.max(f.left,button.left)
    return {
      aligned:document.querySelectorAll('#navHighlight').length===1&&line.parentElement===goal&&
        Math.abs(box.left-button.left)<.5&&Math.abs(box.right-button.right)<.5&&box.height===3&&
        Math.abs(box.bottom-button.bottom-1)<.5&&getComputedStyle(line).backgroundColor==='rgb(14, 165, 233)',
      distance:high-low,intermediate:f.steps.filter(x=>x>low+.1&&x<high-.1).length,
      duration:Math.max(...f.times,0)
    }
  },target)
  assert.ok(info.aligned,'Linea disallineata · '+target)
  assert.ok(info.distance>1,'Manca lo spostamento · '+target)
  if(reduced)assert.equal(info.duration,0)
  else assert.ok(info.duration>0&&info.intermediate>0,'Movimento assente · '+target)
  return info
}

async function readable(menu,count){
  const result=await menu.evaluate(panel=>{
    const rows=[...panel.querySelectorAll(':scope > button')]
    const failures=[]
    const box=panel.getBoundingClientRect()
    const inside=(r,b)=>r.left>=b.left-.5&&r.top>=b.top-.5&&r.right<=b.right+.5&&r.bottom<=b.bottom+.5
    const view={left:0,top:0,right:innerWidth,bottom:innerHeight}
    if(box.left<0||box.right>view.right||panel.scrollWidth>panel.clientWidth+1)failures.push('bordo')
    // Sui dispositivi bassi il pannello scorre. Ogni voce deve poter essere
    // portata interamente in vista e raggiunta senza scorrere in orizzontale.
    for(const row of rows){
      panel.scrollTop=row.offsetTop-(panel.clientHeight-row.offsetHeight)/2
      const range=document.createRange()
      range.selectNodeContents(row)
      const content=range.getBoundingClientRect(),rect=row.getBoundingClientRect()
      if(!row.innerText.trim()||!content.width||!inside(content,rect)||!inside(content,box)||
        !inside(content,view)||!row.contains(document.elementFromPoint(content.x+content.width/2,content.y+content.height/2)))
        failures.push(row.innerText.trim())
    }
    panel.scrollTop=0
    return {total:rows.length,failures}
  })
  assert.equal(result.total,count)
  assert.deepEqual(result.failures,[],'Voce tagliata o coperta · '+result.failures.join(', '))
  return result.total
}

export async function verifyMenus({page,origin,local}){
  const browser=page.context().browser()
  const model='header nav [data-tab=model]',current='header nav [data-tab=parts]'
  let rows=0,tests=0,animations=0,minFrames=Infinity
  const profiles=[
    {touch:false,sizes:[[1440,900],[1366,768],[1024,768],[821,800],[820,800]]},
    {touch:true,sizes:[[390,844],[320,568],[360,640],[412,915],[768,1024],[844,390],[568,320]]}
  ]
  for(const {touch,sizes} of profiles){
    const ctx=await browser.newContext({...(touch?devices['Pixel 5']:{}),locale:'it-IT',ignoreHTTPSErrors:local,
      viewport:{width:sizes[0][0],height:sizes[0][1]},deviceScaleFactor:touch?2:1,reducedMotion:'no-preference'})
    try{
      await ctx.route('**/*',route=>{
        const url=route.request().url()
        return url.startsWith(origin+'/')||/^(data|blob):/.test(url)?route.continue():route.abort()
      })
      await ctx.addCookies(await page.context().cookies(origin))
      const test=await ctx.newPage()
      const press=target=>touch?test.tap(target):test.click(target)
      test.setDefaultTimeout(8000)
      await test.goto(origin+'/app')
      await workbench(test)
      await test.waitForSelector('html[data-ready=true] #navHighlight')
      await test.evaluate(()=>document.fonts.ready)
      assert.equal(await test.evaluate(()=>navigator.maxTouchPoints>0),touch)
      let label=''
      try{
        for(const [width,height] of sizes){
          await test.setViewportSize({width,height})
          await test.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
          assert.equal(await test.evaluate(()=>innerWidth),width)
          for(const [name,id,count] of [['officina','shopMenu',11],['verifiche','testMenu',7]]){
            label=name+'-'+width+'x'+height
            const trigger='header .drop[aria-controls='+id+']',panel=test.locator('#'+id)
            const start=await slide(test,trigger,()=>press(trigger))
            assert.equal(await test.locator(trigger).getAttribute('aria-expanded'),'true')
            assert.equal(await test.locator('#app').getAttribute('data-tab'),'model')
            rows+=await readable(panel,count)
            if(local&&(width===390||width===1440))await test.screenshot({path:'.build/menu-'+label+'.png',scale:'css'})
            const close=touch?()=>press(name==='officina'?trigger:'#status'):
              name==='officina'?()=>test.keyboard.press('Escape'):()=>press('#status')
            const back=await slide(test,model,close)
            minFrames=Math.min(minFrames,start.intermediate,back.intermediate)
            assert.equal(await test.locator(trigger).getAttribute('aria-expanded'),'false')
            assert.equal(await panel.isVisible(),false)
            assert.equal(await test.locator('#app').getAttribute('data-tab'),'model')
            animations+=2
          }
          tests++
        }
        await test.setViewportSize({width:sizes[0][0],height:sizes[0][1]})
        label='ritorno-distinta'
        await slide(test,current,()=>press(current))
        const trigger='header .drop[aria-controls=testMenu]'
        await slide(test,trigger,()=>press(trigger))
        await slide(test,current,()=>press(trigger))
        assert.equal(await test.locator('#app').getAttribute('data-tab'),'parts')
        animations+=3
        // Una pagina raggiunta da un sottomenu mantiene il suo gruppo attivo.
        const workshop='header .drop[aria-controls=shopMenu]'
        for(const [section,group,other] of [['cut',workshop,trigger],['analysis',trigger,workshop]]){
          label='ritorno-'+section
          await slide(test,group,()=>press(group))
          await press('header nav [data-tab='+section+']')
          assert.equal(await test.locator('#app').getAttribute('data-tab'),section)
          assert.equal(await test.locator(group).getAttribute('aria-current'),'true')
          await slide(test,other,()=>press(other))
          assert.equal(await test.locator(group).getAttribute('aria-current'),'true')
          await slide(test,group,()=>press('#status'))
          assert.equal(await test.locator('#app').getAttribute('data-tab'),section)
          animations+=3
        }
        label='movimento-ridotto'
        await test.emulateMedia({reducedMotion:'reduce'})
        await slide(test,current,()=>press(current),true)
        await slide(test,trigger,()=>press(trigger),true)
        await slide(test,model,()=>press('#projectName'),true)
        assert.equal(await test.locator('#app').getAttribute('data-tab'),'model')
        assert.ok(await test.locator('#percorso').isVisible())
      }catch(e){
        if(local){
          console.error('Prova menu ·',label,e.name,e.code==='ERR_ASSERTION'?e.message.slice(0,110):'')
          await test.screenshot({path:'.build/menu-anomalia.png',scale:'css'}).catch(()=>{})
        }
        throw e
      }
    }finally{await ctx.close()}
  }
  console.log('Menu verificati · '+tests+' formati · '+rows+' voci controllate · '+animations+
    ' transizioni · almeno '+minFrames+' fotogrammi intermedi nelle aperture e chiusure')
}
