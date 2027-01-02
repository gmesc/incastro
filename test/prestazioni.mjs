import {workbench,openStep} from './avvio-ui.mjs'
// Profilo ripetibile. La misura FPS conta frame con comandi WebGL durante
// l'orbita e la modifica della profondità. La presentazione sul monitor può variare.
import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const file=resolve(process.argv[2]||'Incastro.html')
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-sync']})
const errors=[],output={tests:[],drag:[],warnings:[]}
const twoFrames=()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))
try{
  const page=await browser.newPage({offline:true,viewport:{width:1400,height:900},deviceScaleFactor:1,locale:'it-IT'})
  page.setDefaultTimeout(11000)
  page.on('request',r=>{if(!/^(file|blob|data):/.test(r.url()))errors.push('rete esterna')})
  page.on('pageerror',err=>errors.push(err.message.slice(0,120)))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,120))})
  await page.addInitScript(()=>{
    const gl=WebGL2RenderingContext.prototype
    window.counter={buffers:0,textures:0,programs:0}
    window.links=0
    const link=gl.linkProgram
    gl.linkProgram=function(...args){
      if(this.canvas===window.watchCanvas)window.links++
      return link.apply(this,args)
    }
    for(const type of ['Buffer','Texture','Program']){
      const prop=type.toLowerCase()+'s'
      const items=new WeakSet()
      const allocate=gl['create'+type],free=gl['delete'+type]
      gl['create'+type]=function(...args){
        const v=allocate.apply(this,args)
        if(v){items.add(v);window.counter[prop]++}
        return v
      }
      gl['delete'+type]=function(v){
        if(items.delete(v))window.counter[prop]--
        return free.call(this,v)
      }
    }
    const clear=gl.clear
    gl.clear=function(...args){
      if(this.canvas===window.watchCanvas)window.submitted=true
      return clear.apply(this,args)
    }
  })
  const cdp=await page.context().newCDPSession(page)
  const memory=async()=>{
    await cdp.send('HeapProfiler.collectGarbage')
    const {usedSize,backingStorageSize}=await cdp.send('Runtime.getHeapUsage')
    const mb=n=>+(n/1048576).toFixed(2)
    return {heap_MiB:mb(usedSize),buffers_MiB:mb(backingStorageSize),...await page.evaluate(()=>window.counter)}
  }
  const orbit=async selector=>{
    const canvas=page.locator(selector).first()
    await canvas.waitFor()
    const b=await canvas.boundingBox()
    const x=b.x+b.width*.72,y=b.y+b.height*.4
    await page.mouse.move(x,y)
    await canvas.evaluate(c=>c.addEventListener('pointerdown',e=>window.pointerId=e.pointerId,{once:true}))
    await page.mouse.down()
    const metrics=await canvas.evaluate(async(c,[x,y])=>{
      window.watchCanvas=c
      if(!window.pointerId)throw Error('La vista è coperta.')
      const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
      let count=0
      const times=[]
      for(let i=0;i<100;i++){
        const t=await frame()
        if(i>=10)times.push(t)
        if(i>10&&window.submitted)count++
        window.submitted=false
        const clientX=x+Math.sin(i/16)*92,clientY=y+Math.cos(i/12)*30
        c.dispatchEvent(new PointerEvent('pointermove',{buttons:1,pointerId:window.pointerId,pointerType:'mouse',clientX,clientY,bubbles:true}))
      }
      window.watchCanvas=null
      window.pointerId=null
      const gaps=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b)
      return {fps:+(count*1000/(times.at(-1)-times[0])).toFixed(1),p95_ms:+gaps[Math.floor(gaps.length*.95)].toFixed(2),submitted:count}
    },[x,y])
    await page.mouse.up()
    assert.ok(metrics.submitted>30,'Nessun movimento della vista misurabile')
    return metrics
  }
  await page.goto(pathToFileURL(file).href)
  await page.waitForSelector('html[data-ready=true]')
  await workbench(page)
  await page.evaluate(twoFrames)
  output.open_ms=Math.round(await page.evaluate(()=>performance.now()))
  if(output.open_ms>=1000)output.warnings.push('Apertura sopra un secondo')
  for(const [name,selector] of [['Libreria DOMINO','#host canvas'],['Cucina lineare.cucina','#kStage canvas']]){
    const path=resolve('Esempi',name+'.incastro.json')
    const example=JSON.parse(await readFile(path))
    await page.locator('#input').setInputFiles(path)
    await page.waitForFunction(({name,key})=>JSON.parse(localStorage.getItem(key))?.name===name,
      {name:example.name,key:example.modules?'incastro.cucina.v1':'incastro.progetto.v1'})
    await page.evaluate(twoFrames)
    const metrics={name,...await orbit(selector)}
    output.tests.push(metrics)
    if(metrics.fps<30)output.warnings.push(name+' sotto i 30 FPS')
    console.log(metrics)
    if(example.modules)continue
    await openStep(page,'ingombro','sizes')
    const edit=async count=>page.evaluate(async n=>{
      const field=()=>document.querySelector('#pu-sizes [data-decision=w]')
      const base=Number(field().value.replace(',','.'))
      const duration=[]
      for(let i=0;i<n;i++){
        const el=field(),start=performance.now()
        el.value=String(base+(i%2===0?1:0))
        el.dispatchEvent(new Event('change',{bubbles:true}))
        await new Promise(done=>requestAnimationFrame(done))
        if(Number(field().value.replace(',','.'))!==base+(i%2===0?1:0))throw Error('Modifica non applicata')
        duration.push(performance.now()-start)
      }
      return duration
    },count)
    await edit(10)
    const before=await memory()
    const times=(await edit(100)).sort((a,b)=>a-b)
    const after=await memory()
    output.edits={before,after,p50_ms:+times[49].toFixed(1),p95_ms:+times[94].toFixed(1)}
    console.log('100 variazioni',output.edits)
    assert.ok(after.buffers<=before.buffers+15&&after.textures<=before.textures+2,'Risorse WebGL non rilasciate')
    if(after.heap_MiB-before.heap_MiB>12||after.buffers_MiB-before.buffers_MiB>24)
      output.warnings.push('Crescita memoria dopo 100 modifiche')
    await page.keyboard.press('Escape')
  }
  // Misura un gesto reale sulla freccia con coordinate lungo l'asse
  // della quota. Il primo intervallo scalda la vista e i programmi WebGL.
  for(const [name,host,pick] of [
    ['Madia con interni su misura','#host','R1.1'],
    ['Moduli in appoggio.cucina','.k-view','M01-R1.1']
  ]){
    const key=host==='#host'?'incastro.progetto.v1':'incastro.cucina.v1'
    const path=resolve('Esempi',name+'.incastro.json')
    const example=JSON.parse(await readFile(path))
    await page.locator('#input').setInputFiles(path)
    await page.waitForFunction(({name,key})=>JSON.parse(localStorage.getItem(key))?.name===name,{name:example.name,key})
    await page.locator('#findControl').click()
    await page.locator('#findText').fill(pick)
    await page.locator('#findText').press('Enter')
    await page.evaluate(twoFrames)
    const arrow=page.locator(host+' .dq-arrow')
    await arrow.hover()
    const saved=()=>page.evaluate(k=>localStorage.getItem(k),key)
    const baseline=await saved(),before=await memory()
    await arrow.evaluate(el=>el.addEventListener('pointerdown',e=>{
      window.dragStart={pointerId:e.pointerId,x:e.clientX,y:e.clientY}
    },{once:true}))
    await page.mouse.down()
    const metrics=await arrow.evaluate(async el=>{
      const {x,y,pointerId}=window.dragStart,angle=parseFloat(el.style.getPropertyValue('--angle'))
      const layer=el.closest('.direct-quote'),card=layer.querySelector('.dq-card')
      const canvas=layer.parentElement.querySelector('canvas')
      if(!canvas||!Number.isFinite(angle))throw Error('Freccia senza asse o scena')
      window.watchCanvas=canvas
      const times=[],values=new Set()
      let submitted=0,links=0
      for(let i=0;i<111;i++){
        const now=await new Promise(ok=>requestAnimationFrame(ok))
        if(i===10)links=window.links
        if(i>=10){
          if(!card.hasAttribute('data-preview'))throw Error('Manca una bozza durante il trascinamento')
          times.push(now)
          values.add(layer.querySelector('.dq-chip').textContent)
          if(i>10&&window.submitted)submitted++
        }
        window.submitted=false
        const distancePx=-8-2*Math.abs(i%30-15)
        el.dispatchEvent(new PointerEvent('pointermove',{pointerId,buttons:1,pointerType:'mouse',isPrimary:true,bubbles:true,
          clientX:x+distancePx*Math.cos(angle),clientY:y+distancePx*Math.sin(angle)}))
      }
      window.watchCanvas=null
      window.dragStart=null
      const gaps=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b)
      return {submitted,values:values.size,programsLinked:window.links-links,
        fps:+(1000*submitted/(times.at(-1)-times[0])).toFixed(1),p95_ms:+gaps[94].toFixed(1)}
    })
    assert.equal(await saved(),baseline)
    await page.keyboard.press('Escape')
    await page.mouse.up()
    await page.evaluate(twoFrames)
    assert.equal(await saved(),baseline)
    const after=await memory()
    assert.ok(metrics.values>5&&metrics.submitted>30,'Trascinamento non misurabile')
    assert.ok(metrics.programsLinked<5,'Programmi WebGL ricompilati durante il gesto')
    assert.ok(after.buffers<=before.buffers+15&&after.textures<=before.textures+2&&after.programs<=before.programs+2,'Risorse non rilasciate al ripristino')
    if(metrics.fps<30)output.warnings.push(name+' sotto i 30 FPS durante il trascinamento')
    console.log('Trascinamento',name,metrics)
    output.drag.push({name,metrics,before,after})
  }
  output.errors=errors.length
  assert.deepEqual(errors,[])
  console.log('Apertura',output.open_ms,'ms',output.warnings)
  await mkdir('.build/reports',{recursive:true})
  await writeFile('.build/reports/prestazioni.json',JSON.stringify(output,null,2)+'\n')
}finally{await browser.close()}
