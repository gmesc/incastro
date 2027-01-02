// Esempi sintetici, profili separati. Il secondo HTML (facoltativo) è la versione precedente.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {conRetro,bancone} from './retro-esempio.js'
import {newKitchen,generateModule,readKitchen,assemble} from '../src/cucina.js'
import {readProject,design} from '../src/mobile.js'
import {withPaint,setSheet} from '../src/colore.js'
import {chooseAssembly} from '../src/montaggio-automatico.js'
import {sharePlan} from '../src/unione.js'

const browser=await chromium.launch({channel:'chrome',headless:true})
const [current='Incastro.html',previous]=process.argv.slice(2)
const errors=[]
async function cycle(html,doc,reject=false){
  const ctx=await browser.newContext({offline:true,viewport:{width:1440,height:900},locale:'it-IT'})
  try{
    const page=await ctx.newPage(),$=s=>page.locator(s)
    page.setDefaultTimeout(30000)
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(pathToFileURL(resolve(html)).href)
    await page.waitForSelector('html[data-ready=true]',{state:'attached'})
    if(await $('#chooseMobile').isVisible())await $('#chooseMobile [data-start=exit]').first().click()
    const first=await $('#projectName').textContent()
    const store=()=>page.evaluate(k=>localStorage.getItem('incastro.'+k+'.v1'),doc.modules?'cucina':'progetto')
    const raw=await store()
    await $('input[type=file]').first().setInputFiles({name:doc.modules?'Prova.cucina.incastro.json':'Prova.incastro.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))})
    if(reject){
      await page.waitForFunction(()=>/versione più recente|File non valido/.test(document.querySelector('#toast').textContent))
      assert.equal(await $('#projectName').textContent(),first)
      assert.equal(await store(),raw)
      return
    }
    await page.waitForFunction(n=>document.querySelector('#projectName').textContent===n,doc.name)
    const download=page.waitForEvent('download')
    await $('[data-act=save]:visible').first().click()
    const result=JSON.parse(await readFile(await (await download).path(),'utf8'))
    assert.deepEqual(result,JSON.parse(await store()))
    return result
  }finally{await ctx.close()}
}
try{
  const p=chooseAssembly(setSheet(withPaint(conRetro(),{S1:{lo:'#ae3e24',hi:{base:'',zones:[{bay:2,hex:'#363737'},{bay:3,hex:'#35675f'}]}},'RT1.1':{hi:'#464caf'}}),'#ababab'),'mixed')
  const k={...newKitchen(),name:'Bancone e base',modules:[{type:'custom',q:p,space:0},{...generateModule('base'),space:100}]}
  const pair=readKitchen({...newKitchen(),name:'Fianco comune',modules:[generateModule('base'),generateModule('base')]})
  const joined=sharePlan(pair,{file:pair,...assemble(pair)}).file
  joined.modules[0].q=withPaint(joined.modules[0].q,{F1:{lo:'#464caf'}})
  for(const sample of [p,chooseAssembly(k,'mixed'),chooseAssembly(joined,'mixed'),bancone()]){
    const saved=await cycle(current,sample),v=saved.version||saved.v
    const model=file=>file.modules?assemble(readKitchen(file)).model:design(readProject(file))
    const counts=file=>{const m=model(file);return [m.parts.length,m.connectors?.groups.length||0,m.tenons.length,m.parts.filter(o=>o.paint).length]}
    assert.deepEqual(counts(saved),counts(sample))
    const notes=file=>model(file).parts.filter(o=>o.paint).map(o=>[o.id,o.finishNote])
    assert.deepEqual(notes(saved),notes(sample))
    assert.equal(v,sample.modules?3:sample.rearSide?2:1)
    assert.deepEqual(await cycle(current,saved),saved)
    if(previous&&v>1)await cycle(previous,saved,true)
    console.log('OK',sample.name,v,counts(saved))
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
