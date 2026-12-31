// Fotografa ogni fase. Uso: node test/percorso-unico-foto.mjs <html> <cartella> [larghezza] [altezza]
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const [file,out,w=1440,h=900]=process.argv.slice(2)
const browser=await chromium.launch({channel:'chrome',headless:true})
const page=await (await browser.newContext({viewport:{width:+w,height:+h},offline:true})).newPage()
const errors=[]
page.on('pageerror',e=>errors.push(e.stack))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
await page.goto(pathToFileURL(resolve(file)).href)
await page.waitForSelector('html[data-ready=true]',{state:'attached'})
await page.locator('#chooseMobile[open]').waitFor()
await page.screenshot({path:out+'/pu-avvio.png'})
await page.locator('#chooseMobile [data-start=design]').click()
await page.locator('#percorso').waitFor()
await page.waitForTimeout(900)
for(const id of await page.locator('#percorso li:not([hidden]) [data-phase]').evaluateAll(l=>l.map(b=>b.dataset.phase))){
  await page.locator('#percorso [data-phase='+id+']').click()
  await page.waitForTimeout(350)
  await page.screenshot({path:out+'/pu-'+id+'.png'})
  for(const s of await page.locator('#percorso [data-fold]').evaluateAll(l=>l.map(b=>b.dataset.fold))){
    const b=page.locator('#percorso [data-fold="'+s+'"]')
    if(await b.getAttribute('aria-expanded')==='false')await b.click()
    const wide=await page.locator('#percorso [data-step-id="'+s+'"]').evaluate(el=>[el.scrollWidth,el.clientWidth])
    console.log(id,s,'|',await b.innerText().then(t=>t.replace(/\n+/g,' → ')),wide[0]>wide[1]?'SFORA '+wide:'')
    await page.locator('#percorso [data-step-id="'+s+'"]').screenshot({path:out+'/pu-'+id+'-'+s+'.png'}).catch(()=>{})
    await b.click()
  }
}
console.log('errori',errors.length,errors.slice(0,5).join('\n'))
await browser.close()
