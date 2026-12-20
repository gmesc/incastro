// Dalla radice del repository, dopo aver generato Spazio: node Spazio/strumenti/transizioni.mjs
// Campioni del progetto predefinito, in un contesto locale vuoto senza dati utente.
import {createRequire} from 'node:module'
import {readFile,writeFile} from 'node:fs/promises'
import {icon} from '../src/icons.js'
import {newProject,design,stockOf,fmt} from '../src/mobile.js'
import {plan} from '../src/tagli.js'

const file=name=>new URL(name,import.meta.url)
const read=name=>readFile(file(name),'utf8')
const require=createRequire(import.meta.url)
const {chromium}=require('playwright')
const samples=[],centers=[]
let phases,filters,recognition
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-networking','--disable-sync']})
try{
  const page=await browser.newPage({viewport:{width:1250,height:840},deviceScaleFactor:2,locale:'it-IT',offline:true})
  page.setDefaultTimeout(8000)
  const click=s=>page.locator(s).click()
  const buttons=el=>[...el.querySelectorAll('button')].map(b=>b.textContent.trim())
  await page.goto(file('../Incastro - Spazio.html').href)
  await page.evaluate(()=>document.fonts.ready)
  await page.addStyleTag({content:'#dfViewport{flex:none;width:364px;height:174px}'})
  await click('[aria-controls="shopMenu"]')
  await click('nav [data-tab=joint]')
  for(const mode of ['open','axis','clear','section']){
    await click('.dfTabs [data-mode='+mode+']')
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
    const image=mode==='section'
      ?await page.locator('#dfViewport svg').evaluate(e=>e.outerHTML)
      :'<img alt="" width="364" height="174" src="'+await page.locator('#dfViewport canvas').evaluate(c=>c.toDataURL('image/webp',.94))+'">'
    samples.push(image)
  }
  const marks=page.locator('.dfMarks button')
  for(const b of await marks.all()){
    await b.click()
    centers.push({label:await b.innerText(),diagram:await page.locator('.dfStrip>svg').evaluate(el=>el.outerHTML)})
  }
  await click('[aria-controls="shopMenu"]')
  await click('nav [data-tab=lab]')
  phases=await page.frameLocator('#lab').locator('nav').evaluate(e=>[...e.querySelectorAll('button')].map(b=>b.childNodes[1].textContent))
  await click('[aria-controls="testMenu"]')
  await click('nav [data-tab=assist]')
  filters=await page.locator('.filterbar').evaluate(e=>[...e.querySelectorAll('button')].map(b=>[b.firstChild.textContent.trim(),b.querySelector('span').textContent]))
  await click('#file')
  await click('.exchange summary')
  await click('[data-act=tryRecognition]')
  await page.locator('.ref-bar .ref-total').filter({hasText:/\d/}).waitFor()
  recognition=await page.locator('.ref-bar').evaluate(buttons)
}finally{await browser.close()}

const p=newProject(),model=design(p),layout=plan(model.parts,stockOf(p))
const opt=(label,text)=>'<button data-note="'+text+'"><span>'+label+'</span></button>'
const sheetButtons=layout.sheets.map(({items,t,yield:ratio},i)=>opt('Foglio '+(i+1)+' <b>'+t+' mm</b>',items.length+(items.length===1?' pezzo':' pezzi')+' · Resa '+fmt(Math.round(1000*ratio)/10)+'%')).join('')
const diagrams=layout.sheets.map((s,i)=>{
  const k=300/s.w
  const boxes=s.items.map(d=>{
    const fill=({C:'#eac394',F:'#dfb789',B:'#eac394',D:'#f1d6b1',R:'#f3dfbe',Z:'#dcb98f',S:'#e9c496'})[d.id[0]]
    const label=d.h*k>=13&&d.w*k>=28?'<text x="'+(d.x+d.w/2)*k+'" y="'+(d.y+d.h/2)*k+'">'+d.id+'</text>':''
    return '<rect x="'+d.x*k+'" y="'+d.y*k+'" width="'+d.w*k+'" height="'+d.h*k+'" fill="'+fill+'"/>'+label
  }).join('')
  return `<svg class="sheet" viewBox="-1 -1 302 152"><defs><pattern id="hatch${i}" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 4L4 0" stroke="#c5cfd6" stroke-width=".55"/></pattern></defs><rect width="300" height="150" fill="url(#hatch${i})"/>${boxes}</svg>`
})
function frames(views){
  return views.map((img,n)=>'<div'+(n?' hidden':'')+'>'+img+'</div>').join('')
}
const doors=(await read('spazio.html')).match(/<button data-doors=.*?<\/button>/g).map(b=>b.replace(/data-doors="\d"/,'data-note="'+b.match(/title="([^"]+)"/)[1]+'"')).join('')
const app=await read('../Incastro - Spazio.html')
const fonts=app.match(/<style id="fonts">([\s\S]*?)<\/style>/)[1]
const brand=app.match(/<button class="brand"[^>]*>(.*?)<\/button>/)[1]
const motion=await read('selezione.js')
const counts=filters.map(([label,n],i)=>opt(label+' <small>'+n+'</small>',n+' '+['soluzioni totali','soluzioni confrontabili','soluzioni più efficienti','soluzioni con avvisi'][i])).join('')
const data={
  fonts:'/* '+await read('../fonti/OFL-Atkinson.txt')+' */\n'+fonts,
  brand,motion,doors,counts,
  joints:frames(samples),sheets:frames(diagrams),sheetButtons,
  phases:phases.map((x,i)=>opt('<b>0'+(i+1)+'</b> '+x,['Sequenza dei tagli','Schede dei pannelli','Fresature previste','Mortase e tasselli','Passaggi di montaggio'][i])).join(''),
  reference:recognition.map((x,i)=>opt(x,['Pannelli riconosciuti','Contatti tra i pannelli','Piano di taglio del modello importato'][i])).join(''),
  imprints:frames(centers.map(x=>x.diagram)),
  marks:centers.map(({label},i)=>opt(label,'Tassello '+(i+1)+' · '+label+' dal fronte')).join('')
}
const html=(await read('transizioni.html')).replace(/\{\{(\w+)\}\}/g,(_,key)=>Object.hasOwn(data,key)?data[key]:icon(key,21))
if(html.includes('d="undefined"'))throw Error('Verificare le icone')
await writeFile(file('../Incastro - Transizioni.html'),html)
