import {workbench} from './avvio-ui.mjs'
// Profilo ripetibile. La misura FPS conta frame con comandi WebGL durante
// l'orbita, non i fotogrammi fisicamente presentati dal monitor.
import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const file=resolve(process.argv[2]||'Incastro.html')
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-sync']})
const errors=[],output={tests:[],warnings:[]}
const twoFrames=()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))
try{
  const page=await browser.newPage({offline:true,viewport:{width:1400,height:900},deviceScaleFactor:1,locale:'it-IT'})
  page.setDefaultTimeout(11000)
  page.on('request',r=>{if(!/^(file|blob|data):/.test(r.url()))errors.push('rete esterna')})
  page.on('pageerror',err=>errors.push(err.message.slice(0,120)))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,120))})
  await page.addInitScript(()=>{
    const gl=WebGL2RenderingContext.prototype
    window.counter={buffers:0,textures:0}
    for(const type of ['Buffer','Texture']){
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
    await page.click('#tools [data-tool=sizes]')
    const edit=async count=>page.evaluate(async n=>{
      const field=()=>document.querySelector('#settings [data-field=w]')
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
  output.errors=errors.length
  assert.deepEqual(errors,[])
  console.log('Apertura',output.open_ms,'ms',output.warnings)
  await mkdir('.build/reports',{recursive:true})
  await writeFile('.build/reports/prestazioni.json',JSON.stringify(output,null,2)+'\n')
}finally{await browser.close()}
