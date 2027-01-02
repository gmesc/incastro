import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {workbench,openStep} from './avvio-ui.mjs'
import {assemble,readKitchen} from '../src/cucina.js'
import {design,hardwareExample} from '../src/mobile.js'
import {handleParts} from '../src/maniglie.js'

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-sync','--enable-unsafe-swiftshader']})
const page=await browser.newPage({offline:true,viewport:{width:1360,height:845},hasTouch:true})
const errors=[]
page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,320))})
page.setDefaultTimeout(7500)
const $=s=>page.locator(s),click=s=>$(s+':visible').first().click(),action=k=>click('[data-act="'+k+'"]')
const shot=name=>page.screenshot({path:'.build/details-live-'+name+'.png'})
const read=async(type='cucina')=>page.evaluate(t=>JSON.parse(localStorage.getItem('incastro.'+t+'.v1')),type)
const frames=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
async function upload(p){
  await $('#input').setInputFiles({name:'Test.incastro.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(p))})
  await page.waitForFunction(name=>document.getElementById('projectName').textContent===name,p.name)
  await frames()
}
const count=async n=>assert.equal(await $('.hp-select-bar:visible strong').innerText(),n===1?'1 anta selezionata':n+' ante selezionate')
const pixel=async(canvas,[x,y])=>canvas.evaluate((el,[x,y])=>{
  const b=el.getBoundingClientRect(),gl=el.getContext('webgl2'),rgb=new Uint8Array(4)
  gl.readPixels(Math.floor((x-b.x)*el.width/b.width),el.height-1-Math.floor((y-b.y)*el.height/b.height),1,1,gl.RGBA,gl.UNSIGNED_BYTE,rgb)
  return Array.from(rgb).join(',')
},[x,y])
async function project(canvas,view,model,single=false){
  const b=await canvas.boundingBox()
  let zoom=Math.min((b.width-128)/view.w,(b.height-134)/view.h)
  if(single){
    const {edge,panel}=await page.evaluate(()=>({
      edge:parseFloat(getComputedStyle(document.getElementById('cam')).left),
      panel:document.getElementById('host').clientWidth<1000?33:38
    }))
    zoom=Math.min((b.width-2*(edge+panel+14))/view.w,(b.height-2*(edge+56+panel))/view.h)
  }
  return (id,handle=false,dx=0,dy=0)=>{
    const o=model.parts.find(o=>o.id===id)
    const {xyz:[x,y],size:[w,h]}=handle?handleParts(o).at(-1):o
    return [b.x+b.width/2+(x+(w-view.w)/2+dx)*zoom,b.y+b.height/2-(y+h/2-(model.originY||0)-view.h/2+dy)*zoom]
  }
}
try{
  await page.goto(pathToFileURL(process.argv[2]||'Incastro.html').href)
  await workbench(page)
  const p={...hardwareExample(),handle:'knob'}
  await upload(p)
  await click('#cam [data-view=front]')
  const at=await project($('#host canvas'),p,design(p),true)
  await page.mouse.click(...at('A2.1',false,-70))
  assert.ok(await $('#host[data-measuring]').count())
  await page.keyboard.down('Shift')
  await page.mouse.click(...at('A2.1',false,-70))
  await page.keyboard.up('Shift')
  await count(1)
  assert.equal(await $('#host[data-measuring]').count(),0)
  await page.touchscreen.tap(...at('A2.2',false,80))
  await count(2)
  await page.mouse.move(...at('A2.1',true))
  await page.mouse.down()
  await page.mouse.move(...at('A2.1',true,-82,160),{steps:3})
  await frames()
  await shot('single')
  await page.mouse.up()
  await count(2)
  const q=await read('progetto')
  assert.equal(q.details.length,2)
  assert.equal(q.details[0].x+q.details[1].x,design(p).parts.find(o=>o.id==='A2.1').size[0])
  assert.equal(q.details[0].y,q.details[1].y)
  await click('#host [data-hp=done]')
  assert.equal(await $('#selectHandles').getAttribute('aria-pressed'),'false')
  await click('#undo')
  assert.equal((await read('progetto')).details,undefined)
  await openStep(page,'frontali','handles')
  await action('selectHandles')
  await click('#host [data-hp=all]')
  await count(2)
  // Una sola destinazione troppo bassa rende non valida tutta la posa.
  await page.mouse.click(...at('CF1.3',false,-70))
  const original=await read('progetto')
  await page.mouse.move(...at('A2.1',true))
  await page.mouse.down()
  await page.mouse.move(...at('A2.1',true,-96,80),{steps:3})
  await frames()
  assert.match(await $('#host .hp-drag-label.hp-invalid:visible').innerText(),/CF1.3/)
  await page.mouse.up()
  assert.deepEqual(await read('progetto'),original)
  await page.keyboard.press('Escape')
  assert.equal(await $('#host[data-hp-selecting]').count(),0)
  const shared=JSON.parse(await readFile('Esempi/Madia con presa condivisa.incastro.json','utf8'))
  await upload(shared)
  await click('#cam [data-view=front]')
  const sharedAt=await project($('#host canvas'),shared,design(shared),true)
  await openStep(page,'frontali','handles')
  await action('selectHandles')
  await page.mouse.click(...sharedAt('A2.1'))
  await count(2)
  assert.match(await $('#host .hp-select-bar small').innerText(),/Coppia/)
  await page.mouse.click(...sharedAt('A2.2'))
  assert.equal(await $('#host [data-hp=all]').innerText(),'Tutte le ante')
  await click('#host [data-hp=done]')
  const blank=hardwareExample()
  await upload(blank)
  await click('#cam [data-view=front]')
  await openStep(page,'frontali','handles')
  await action('selectHandles')
  await click('#host [data-hp=all]')
  await click('#host [data-hp=add]')
  await $('.hp-stage canvas').waitFor()
  assert.equal(await $('#ixHandleGroups [data-total]').innerText(),'Frontali selezionati · 2')
  await click('#ixHandleGroups [data-ix=cancel]')
  assert.equal((await read('progetto')).details,undefined)
  await click('#host [data-hp=done]')

  const file=JSON.parse(await readFile('Esempi/Maniglie su basi e pensili.cucina.incastro.json','utf8'))
  await upload(file)
  const {view,model}=assemble(readKitchen(file))
  const canvas=$('#kStage canvas')
  await openStep(page,'frontali','handles')
  await action('kFront')
  const point=await project(canvas,view,model)
  const ids=['M01-A1.1','M02-A1.1','M02-A1.2','M04-A1.1','M05-A1.2']
  const fixed='M05-A1.1'
  await action('kSelectHandles')
  for(const id of [...ids,fixed,fixed])await page.mouse.click(...point(id))
  await count(5)
  await frames()
  const before=await read(),initial=await Promise.all([...ids,fixed].map(id=>pixel(canvas,point(id,true))))
  const destinations=ids.map((id,i)=>point(id,true,[2,4].includes(i)?92:-92,i>=3?64:-64))
  const start=async()=>{
    await page.mouse.move(...point(ids[0],true))
    await page.mouse.down()
    await page.mouse.move(...destinations[0],{steps:5})
    await frames()
    await $('#kStage .hp-drag-label:visible').waitFor()
    assert.equal(await $('#kStage .hp-invalid:visible').count(),0)
  }
  await start()
  await shot('group')
  assert.deepEqual(await read(),before)
  for(const [i,id] of ids.entries()){
    assert.notEqual(await pixel(canvas,point(id,true)),initial[i],'Sede iniziale occupata su '+id)
    // Lo stesso cilindro cambia lievemente luminosità al variare della posizione subpixel.
    const color=(await pixel(canvas,destinations[i])).split(',').map(Number)
    const previous=initial[i].split(',').map(Number)
    assert.ok(color.every((v,k)=>Math.abs(v-previous[k])<=25),'Presa fuori posizione su '+id+' · '+color+' / '+previous)
  }
  assert.equal(await pixel(canvas,point(fixed,true)),initial.at(-1))
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await frames()
  await count(5)
  for(const [i,id] of ids.entries())assert.equal(await pixel(canvas,point(id,true)),initial[i])
  assert.deepEqual(await read(),before)
  // Perdita di cattura e cambio di inquadratura annullano l'intero gesto.
  await canvas.evaluate(el=>el.addEventListener('gotpointercapture',e=>el.dataset.captured=e.pointerId,{once:true}))
  await start()
  await canvas.evaluate(el=>el.releasePointerCapture(+el.dataset.captured))
  await page.mouse.move(...destinations[1])
  await page.mouse.up()
  await frames()
  await count(5)
  assert.deepEqual(await read(),before)
  await start()
  await $('[data-act=kFront]:visible').first().evaluate(el=>el.click())
  await page.mouse.up()
  await frames()
  assert.deepEqual(await read(),before)
  await page.keyboard.press('Escape')
  assert.equal(await $('.hp-select-bar:visible').count(),0)
  await action('kSelectHandles')
  for(const id of ids)await page.mouse.click(...point(id))
  await start()
  await page.mouse.up()
  await frames()
  await count(5)
  const saved=await read()
  const [left,right]=saved.modules[1].q.details
  assert.ok(Math.abs(left.anchor.dx-147)<2)
  assert.equal(left.x+right.x,397)
  assert.equal(left.y+saved.modules[4].q.details.find(d=>d.target==='A1.2').y,716)
  assert.deepEqual(saved.modules[4].q.details.find(d=>d.target==='A1.1'),before.modules[4].q.details[0])
  assert.equal(await $('#dialog:visible').count(),0)
  await click('#undo')
  assert.deepEqual((await read()).modules,before.modules)
  await click('#redo')
  assert.deepEqual((await read()).modules,saved.modules)
  assert.deepEqual(errors,[])
  console.log('OK · selezione 3D e touch, 5 ante di 4 moduli, pixel speculari prima del rilascio, esclusione, Esc, annulla e ripeti')
}catch(e){
  await shot('error')
  throw e
}finally{await browser.close()}
