// I flussi in Modello condividono un browser offline. Ogni avvio usa
// un profilo temporaneo senza i dati locali dell’utente.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {workbench,reach,findItem} from './avvio-ui.mjs'

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-sync','--enable-unsafe-swiftshader']})
const desktop={width:1360,height:840}
const url=pathToFileURL(process.env.INCASTRO_HTML||'Incastro.html').href
const errors=[]
async function launch(fallback=false,hasTouch=false){
  page=await browser.newPage({offline:true,hasTouch,viewport:desktop,locale:'it-IT',reducedMotion:'reduce'})
  page.setDefaultTimeout(7500)
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,320))})
  page.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))errors.push(r.url())})
  if(fallback)await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      return type==='webgl2'?null:original.call(this,type,...args)
    }
  })
  await page.goto(url)
  await workbench(page)
  return page
}
let page
const loc=s=>page.locator(s),click=s=>loc(s).first().click(),esc=()=>page.keyboard.press('Escape')
const tick=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
const get=key=>page.evaluate(k=>JSON.parse(localStorage.getItem('incastro.'+k+'.v1')),key)
const project=()=>get('progetto'),kitchen=()=>get('cucina')
async function load(file){
  await loc('#input').setInputFiles({name:'Prova.incastro.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(file))})
  const key=file.modules?'cucina':'progetto'
  await page.waitForFunction(([k,name])=>JSON.parse(localStorage.getItem('incastro.'+k+'.v1'))?.name===name,[key,file.name])
  await tick()
}
const field=key=>loc('#percorso:visible [data-decision="'+key+'"],#side:visible #settings [data-field="'+key+'"]').first()
const tool=k=>reach(page,k)
const part=id=>findItem(page,id)
const quote=()=>loc('.direct-quote:visible [data-direct-value]:visible')
const value=async n=>{await quote().fill(String(n));await tick()}
const enter=async n=>{if(n!==undefined)await value(n);await quote().press('Enter');await tick()}
const label=async s=>loc(s).innerText()
const center=async s=>{
  const b=await loc(s).boundingBox()
  assert.ok(b&&b.width>0&&b.height>0,s)
  return [b.x+b.width/2,b.y+b.height/2]
}
const mode=k=>click('.direct-quote:visible [data-mode='+k+']')

export {browser,desktop,errors,launch,page,loc,click,esc,tick,get,project,kitchen,load,field,tool,part,quote,value,enter,label,center,mode}
