// Esempi sintetici, profilo isolato e rete disattivata.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {newProject} from '../src/mobile.js'
import {makePattern} from '../src/modelli-modulari.js'
import {bancone} from './retro-esempio.js'
const browser=await chromium.launch({channel:'chrome',headless:true})
const context=await browser.newContext({viewport:{width:1440,height:900},offline:true,locale:'it-IT'})
const page=await context.newPage()
page.setDefaultTimeout(18000)
const errors=[]
page.on('pageerror',e=>errors.push(e.stack))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
await page.addInitScript(v=>{if(!sessionStorage.seeded){localStorage['incastro.progetto.v1']=v;sessionStorage.seeded='1'}},JSON.stringify({...newProject(),name:'Sintetico'}))
await page.goto(pathToFileURL(resolve(process.argv[2]||'Incastro.html')).href)
await page.waitForSelector('html[data-ready=true]',{state:'attached'})
const $=s=>page.locator(s),root='#percorso '
const frames=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
const load=async(q,kind='')=>{
  if(await $('#dialog[open]').count())await page.keyboard.press('Escape')
  if(await $('#chooseMobile').isVisible())await $('#chooseMobile [data-start=exit]').first().click()
  await $('input[type=file]').first().setInputFiles({name:'prova'+kind+'.incastro.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(q))})
  await page.waitForFunction(n=>document.querySelector('#projectName')?.textContent===n,q.name)
  await $('#percorso').waitFor()
  await frames()
}
const phase=async id=>{await $(root+'[data-phase='+id+']').click();await frames()}
const current=()=>$(root+'[aria-current=step]').getAttribute('data-phase')
const section=async(p,s)=>{
  if(await current()!==p)await phase(p)
  const b=$(root+'[data-fold="'+s+'"]')
  if(await b.getAttribute('aria-expanded')==='false')await b.click()
  await frames()
}
const framesOfWood=()=>$('#host canvas').first().evaluate(canvas=>{
  const c=document.createElement('canvas'),w=c.width=canvas.width,h=c.height=canvas.height,ctx=c.getContext('2d')
  ctx.drawImage(canvas,0,0)
  const {data}=ctx.getImageData(0,0,w,h)
  let x0=w,x1=0,y0=h,y1=0
  for(let i=0;i<data.length;i+=4)if(data[i+3]>100&&data[i]>data[i+2]+24&&data[i+1]>data[i+2]+10){
    const x=(i/4)%w,y=Math.floor(i/4/w)
    x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1)
  }
  return [Math.round((x1-x0+1)*canvas.clientWidth/w),Math.round((y1-y0+1)*canvas.clientHeight/h)]
})
const sizes=[[320,640],[360,800],[390,844],[430,932],[768,1024],[820,900],[821,860],[1024,768],[1280,800],[1440,900],[2560,1440]]
const failed=[]
async function resize(width,height){
  await page.setViewportSize({width,height})
  await page.mouse.move(1,height-1)
  await frames()
  await $('#cam [data-view=iso]').click()
  await page.mouse.move(1,height-1)
  await page.waitForTimeout(380)
}
try{
  await section('ingombro','sizes')
  for(const [w,h] of sizes){
    await resize(w,h)
    const [x,y]=await framesOfWood()
    const cut=await $('#pu-sizes input').evaluateAll(list=>list.filter(f=>f.clientWidth&&f.scrollWidth>f.clientWidth+1).map(f=>f.value))
    console.log(w,x+' × '+y,cut)
    if(process.env.INCASTRO_SHOTS&&[320,390,1024,1440].includes(w))await page.screenshot({path:process.env.INCASTRO_SHOTS+'/vista-'+w+'.png'})
    if(cut.length||x<(w===320?76:w===390?175:w>=1024?300:115))failed.push({w,x,y,cut})
  }
  const field=k=>$(root+'[data-decision="'+k+'"]').first()
  const project=()=>page.evaluate(()=>JSON.parse(localStorage['incastro.progetto.v1']))
  const start=await project()
  for(const [key,value] of [['w','1190'],['h','1100']]){
    await field(key).fill(value)
    await field(key).press('Enter')
  }
  const changed=await project()
  assert.equal(changed.w,1190)
  assert.equal(changed.h,1100)
  await phase('tipo')
  await $(root+'[data-do=restoreTrial]').click()
  assert.deepEqual(await project(),start)
  await $('#undo').click()
  assert.deepEqual(await project(),changed)
  const p=bancone()
  for(const b of p.bays)delete b.drawers
  await load(p)
  await section('scocca','smart')
  await $(root+'[data-do=centerBack]').click()
  assert.equal((await project()).backInset,416)
  await $('#undo').click()
  assert.equal((await project()).backInset,425)
  for(const [w,h] of [[390,844],[1024,768],[1440,900]]){
    for(const [phase,id] of [['interni','separatori'],['frontali','hardware']]){
      await section(phase,id)
      await resize(w,h)
      const pick=$('#pu-'+id+' [data-decision=pickBay]').first()
      for(let i=0;i<5;i++){
        await pick.selectOption(String(i))
        await frames()
        const box=await $('#targetBay path').first().boundingBox()
        assert.ok(box,'Contorno del vano '+(i+1))
        await pick.selectOption(String((i+1)%5))
        await frames()
        await page.mouse.click(box.x+box.width/2,box.y+box.height/2)
        await frames()
        const picked=+await pick.inputValue()
        if(picked!==i)failed.push({w,phase,i,picked})
      }
      console.log(w,phase,'5 vani')
    }
  }
  await load({...bancone(),name:'Bancone con cassetti'})
  await section('scocca','smart')
  await $(root+'[data-do=centerBack]').click()
  assert.equal((await project()).backInset,407)
  await $(root+'[data-do=rear][data-value=on]').click()
  assert.equal(await $('.puDepth [data-measure]').count(),4)
  await load({...newProject(),name:'Giunti sospesi',t:12,fastening:'mixedD8',clamping:'ess',fastenerOverrides:{'C1|F1':'glued'}})
  await section('verifica','controlli')
  const rows=$('#pu-controlli .puProblems li')
  assert.equal(await rows.count(),1)
  await rows.locator('summary').click()
  assert.match(await rows.innerText(),/22 giunti sospesi/)
  assert.match(await rows.innerText(),/C1 ↔ F1/)
  await rows.getByRole('button',{name:'Rivedi spessore'}).click()
  assert.equal(await current(),'scocca')
  assert.equal(await field('t').inputValue(),'12')
  await load(makePattern('atlante'),'.cucina')
  await section('verifica','controlli')
  await $('.puProblems [data-cut-slot="1"]').click()
  await frames()
  assert.equal(await current(),'scocca')
  assert.equal(await $('#pu-cutouts [data-decision=chooseCut]').inputValue(),'1')
  assert.deepEqual(errors,[])
  assert.deepEqual(failed,[])
}finally{
  if(failed.length||errors.length)console.error({failed,errors})
  await browser.close()
}
