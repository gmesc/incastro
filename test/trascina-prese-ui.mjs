import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {workbench,openStep} from './avvio-ui.mjs'
import assert from 'node:assert/strict'
import {hardwareExample,design} from '../src/mobile.js'
import {readFile} from 'node:fs/promises'
import {handleParts} from '../src/maniglie.js'
import {initialDetail} from '../src/dettagli.js'
import {planHandles} from '../src/gruppi-prese.js'
import {anchors} from '../src/posizione-prese.js'
import {assemble,readKitchen} from '../src/cucina.js'

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-sync','--enable-unsafe-swiftshader']})
const page=await browser.newPage({offline:true,viewport:{width:1360,height:845}})
const errors=[]
page.on('pageerror',e=>{errors.push(e.message);console.error(e.message,e.stack?.slice(0,200))})
page.setDefaultTimeout(18000)
const $=s=>page.locator(s),click=s=>$(s+':visible').first().click(),action=k=>click('[data-act="'+k+'"]')
const store=async(type='progetto')=>page.evaluate(t=>JSON.parse(localStorage.getItem('incastro.'+t+'.v1')),type)
const snap=name=>page.screenshot({path:'.build/details-'+name+'.png'})
const upload=async p=>$('#input').setInputFiles({name:'Test.incastro.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(p))})
const field=k=>$('#dialog [name="'+k+'"]')
const save=async()=>{
  await click('#dialog button[type=submit]')
  if(await $('#dialog .ix-error').isVisible())throw Error(await $('#dialog .ix-error').innerText())
}
async function singleDrag(p,o,a,b,dx,dy,iso=false){
  await openStep(page,'frontali','handles')
  await click('#cam [data-view='+(iso?'iso':'front')+']')
  const box=await $('#host canvas').boundingBox()
  const {edge,panel}=await page.evaluate(()=>({
    edge:parseFloat(getComputedStyle(document.getElementById('cam')).left),
    panel:document.getElementById('host').clientWidth<1000?33:38
  }))
  const m=design(p),w=p.w,h=p.h,d=p.d
  const side=iso?.62:0,up=iso?.42:0,length=Math.hypot(1,side),dist=Math.hypot(length,up)
  const project=(x,y,z)=>[(x-side*z)/length,(y*length-up*(side*x+z)/length)/dist]
  const [,H]=project(-w,h,-d)
  const zoom=Math.min((box.width-2*(edge+panel+14))/((w+d*side)/length),(box.height-2*(edge+56+panel))/H)
  const [px,py]=project(o.xyz[0]+a-w/2,o.xyz[1]+b-h/2,o.xyz[2]+o.size[2]+m.D+m.rear-d/2)
  const cx=box.x+box.width/2+px*zoom,cy=box.y+box.height/2-py*zoom
  const [vx,vy]=project(dx,dy,0)
  await page.mouse.move(cx,cy)
  await page.mouse.down()
  await page.mouse.move(cx+vx*zoom,cy-vy*zoom,{steps:5})
  const label=$('#host .hp-drag-label:visible')
  await label.waitFor({timeout:2600})
  assert.equal(await label.evaluate(el=>el.classList.contains('hp-invalid')),false,await label.innerText())
  await snap(iso?'drag-iso':'drag-cut')
  await page.mouse.up()
}
async function drag(canvas,view,model,id,mx,my,margin){
  const front=model.parts.find(o=>o.id===id)
  const {xyz:[x,y],size:[w,h]}=handleParts(front).at(-1)
  await canvas.scrollIntoViewIfNeeded()
  const b=await canvas.boundingBox()
  const zoom=Math.min((b.width-margin)/view.w,(b.height-margin-6)/view.h)
  const cx=b.x+b.width/2+(x+(w-view.w)/2)*zoom
  const cy=b.y+b.height/2-(y+h/2-(model.originY||0)-view.h/2)*zoom
  await page.mouse.move(cx,cy)
  await page.mouse.down()
  await page.mouse.move(cx+mx*zoom,cy-my*zoom,{steps:5})
  const label=$('.hp-drag-label:visible')
  await label.waitFor({timeout:2600})
  assert.equal(await label.evaluate(el=>el.classList.contains('hp-invalid')),false,await label.innerText())
  return label.innerText()
}
try{
  await page.goto(pathToFileURL(process.argv[2]||'Incastro.html').href)
  await workbench(page)
  const p=hardwareExample()
  await upload(p)
  await page.waitForFunction(name=>document.getElementById('projectName').textContent===name,p.name)
  await openStep(page,'frontali','handles')
  await action('handles');await click('#ixHandles [data-ix=groups]')
  await click('[data-ix=space]')
  await click('[data-ix=front]')
  const [u]=planHandles([{q:p,model:design(p),index:0,y:0,id:''}],new Set(['0/A2.1','0/A2.2']),initialDetail('knob',''),anchors())
  await drag($('.hp-stage canvas'),u.q,u.model,'A2.1',-35,-40,65)
  await snap('draft')
  await page.mouse.up()
  assert.equal(await field('horizontal').inputValue(),'free')
  assert.ok(Math.abs(+((await field('dx').inputValue()).replace(',','.'))-120)<2)
  await save()
  const saved=await store()
  assert.equal(saved.details.length,2)
  assert.equal(saved.details[1].x,saved.details[0].anchor.dx)
  const mixed={...p,name:'Test prese diverse',handle:'bar',details:[initialDetail('knob','A2.1')]}
  await upload(mixed)
  await page.waitForFunction(name=>document.getElementById('projectName').textContent===name,mixed.name)
  const knob=design(mixed).parts.find(o=>o.id==='A2.1')
  await singleDrag(mixed,knob,knob.size[0]/2,knob.size[1]/2,90,163)
  await field('scope').selectOption('doors')
  await field('copy').selectOption('position')
  await save()
  const [a,b]=(await store()).details
  assert.equal(a.id,'knob')
  assert.equal(b.original,'bar')
  assert.equal(b.x,knob.size[0]-a.x)
  assert.equal(b.y,a.y)
  const sample=JSON.parse(await readFile('Esempi/Madia con presa condivisa.incastro.json','utf8'))
  await upload(sample)
  await page.waitForFunction(name=>document.getElementById('projectName').textContent===name,sample.name)
  const door=design(sample).parts.find(o=>o.id==='A2.2')
  await singleDrag(sample,door,20,260,-6,82,true)
  assert.equal(await $('#ixHandleGroups [data-total]').innerText(),'Frontali selezionati · 2')
  await save()
  const modified=await store()
  const cut=modified.details.find(v=>v.id==='circle')
  assert.equal(cut.shift,0)
  assert.ok(Math.abs(cut.y-342)<2)
  await click('#undo')
  assert.equal((await store()).details[0].y,260)
  const drawer=design(sample).parts.find(o=>o.id==='CF1.3')
  await singleDrag(sample,drawer,drawer.size[0]-14,drawer.size[1]-14,-380,-120)
  await save()
  assert.equal((await store()).details.find(v=>v.id==='corner').angle,'bl')
  const file=JSON.parse(await readFile('Esempi/Maniglie su basi e pensili.cucina.incastro.json','utf8'))
  await upload(file)
  const {view,model}=assemble(readKitchen(file))
  const canvas=$('#kStage canvas')
  await canvas.waitFor()
  await openStep(page,'frontali','handles')
  await action('kFront')
  const before=await store('cucina')
  const move=()=>drag(canvas,view,model,'M01-A1.1',-92,-64,128)
  await move()
  await page.keyboard.press('Escape')
  await page.mouse.up()
  assert.equal(await $('#ixHandleGroups:visible').count(),0)
  assert.deepEqual(await store('cucina'),before)
  await move()
  await snap('drag')
  await page.mouse.up()
  assert.equal(await field('scope').inputValue(),'source')
  await click('#ixHandleGroups [data-ix=cancel]')
  assert.deepEqual(await store('cucina'),before)
  await move()
  await page.mouse.up()
  await field('scope').selectOption('group-1')
  await snap('drop')
  assert.equal(await $('#ixHandleGroups [data-total]').innerText(),'Frontali selezionati · 7')
  await click('[data-ix=space]')
  await $('.hp-stage canvas').waitFor()
  await snap('preview')
  await save()
  const k=await store('cucina')
  const [left,right]=k.modules[1].q.details
  assert.ok(Math.abs(left.anchor.dx-147)<2)
  assert.ok(Math.abs(left.anchor.dy-169)<2)
  assert.equal(left.x,397-right.x)
  assert.equal(left.y,716-k.modules[4].q.details[0].y)
  assert.equal(left.anchor.batch,1)
  await click('#undo')
  assert.deepEqual((await store('cucina')).modules,before.modules)
  await click('#redo')
  assert.deepEqual((await store('cucina')).modules,k.modules)
  assert.deepEqual(errors,[])
  console.log('OK · posa 3D, solo posizione, incavo condiviso, angolo, Esc, annulla e ripeti, gruppo, simmetria e pensili')
}catch(e){
  await snap('drag-error')
  console.log((await $('#dialog').innerText()).slice(-400))
  throw e
}finally{await browser.close()}
