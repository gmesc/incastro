import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {readFile,mkdir} from 'node:fs/promises'
import {workbench,reach,enterDecision,decision} from './avvio-ui.mjs'
import {photoDraft} from '../src/bozza-foto.js'
import {assemble,readKitchen,configure,generateModule} from '../src/cucina.js'
import {doorCount} from '../src/frontali-composizione.js'
import {tableProject} from '../src/mobile.js'
import {newProject} from './storico.js'
import {drawerDefaults} from '../src/ferramenta.js'
import {frontDefaults} from '../src/posa.js'

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-sync','--enable-unsafe-swiftshader']})
const page=await browser.newPage({offline:true,locale:'it-IT',viewport:{width:1360,height:840}})
page.setDefaultTimeout(6500)
const errors=[]
page.on('pageerror',e=>{errors.push(e.message);console.log(e.message,e.stack?.slice(0,200))})
const get=s=>page.locator(s),action=async id=>{
  const step={kIsolate:'moduli',kCovers:'cover',kUnify:'unione',kHardware:'hardware',kClearDoors:'hardware'}[id]
  if(step){
    if(!await get('#percorso').isVisible())await get('#work [data-act=kModel]').click()
    await reach(page,step)
    if(id==='kIsolate')await get('#pu-moduli details:has([data-act=kIsolate]) summary').click()
    return get('#pu-'+step+' [data-act="'+id+'"]:visible:enabled').first().click()
  }
  return get('[data-act="'+id+'"]:visible').first().click()
}
const set=(key,v)=>enterDecision(page,key,v)
const kind=async(k,options={})=>{
  await reach(page,'hardware')
  await get('#fittingChoice [data-front="'+k+'"]').click()
  for(const [name,value] of Object.entries(options))await get('#fittingChoice [name="'+name+'"]').selectOption(String(value))
  await get('#fittingChoice [type=submit]').click()
}
const stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('incastro.cucina.v1')))
const snap=name=>page.screenshot({path:'.build/frontali/'+name+'.png'})
const canvas=get('#kStage canvas')
async function frontPoints({view,model}){
  await action('kFront')
  const bounds=await canvas.boundingBox()
  const zoom=Math.min((bounds.width-128)/view.w,(bounds.height-134)/view.h)
  return ({xyz:[x,y],size:[w,h]})=>({x:bounds.width/2+(x+(w-view.w)/2)*zoom,
    y:bounds.height/2-(y+h/2-model.originY-view.h/2)*zoom})
}
const pixel=point=>canvas.evaluate((el,{x,y})=>{
  const gl=el.getContext('webgl2'),rgb=new Uint8Array(4)
  gl.readPixels(Math.floor(x*el.width/el.clientWidth),el.height-1-Math.floor(y*el.height/el.clientHeight),1,1,gl.RGBA,gl.UNSIGNED_BYTE,rgb)
  return Array.from(rgb)
},point)
// L’antialiasing può variare leggermente i canali anche sul pannello non selezionato.
const sameColour=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<=2)
const fixture=photoDraft({width:800,height:782,depth:320,thickness:18,grip:'round',finish:'birch',fullTop:false,fastening:'mixed',
  modules:[0,382].map(y=>({x:0,y,w:800,h:400,clear:[340],fronts:'-L',backs:[]}))})
try{
  await mkdir('.build/frontali',{recursive:true})
  const files=process.argv.slice(2)
  await page.goto(pathToFileURL(process.env.INCASTRO_HTML||'Incastro.html').href)
  await workbench(page)
  const support=tableProject(fixture.modules[0].q)
  const furniture={format:'incastro-cucina',version:1,name:'Mobile con basamento',level:1440,
    modules:[support,fixture.modules[0].q].map(q=>({q,type:'custom',space:0}))}
  const standalone=await page.evaluate(()=>localStorage.getItem('incastro.progetto.v1'))
  await get('#input').setInputFiles({name:'Mobile.incastro.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(furniture))})
  await get('#work .km-view').waitFor()
  await action('kStructure')
  await get('#work [data-act=kPatterns]').waitFor()
  await get('header nav [data-tab=model]').click()
  assert.equal(await get('#work .km-view').count(),1,'Modello deve riportare al mobile intero')
  await action('kStructure')
  await action('kEdit')
  assert.equal(await get('#work .km-view').count(),1,'La modifica deve mantenere il mobile intero')
  await reach(page,'table')
  const legWidth=decision(page,'table.width')
  await legWidth.fill('115')
  await legWidth.press('Enter')
  assert.equal((await stored()).modules[0].q.table.width,115)
  assert.deepEqual((await stored()).modules[1].q,readKitchen(furniture).modules[1].q)
  assert.equal(await page.evaluate(()=>localStorage.getItem('incastro.progetto.v1')),standalone)
  await action('kStructure')
  await action('kIsolate')
  assert.equal(await get('#app').getAttribute('data-tab'),'model')
  await get('header nav [data-tab=model]').click()
  assert.equal(await get('#work .km-view').count(),1,'Modello deve riportare anche dal modulo isolato')
  assert.equal(await get('#projectName').textContent(),furniture.name)
  const cabinet={...newProject(4),w:800,h:500,d:420,base:0,mat:'betulla',topFit:'cover',bottomFit:'cover',method:'none'}
  const fit={...frontDefaults(),door:'inset',drawer:'inset'}
  const bay={n:0,levels:[],doors:0,fronts:fit}
  const stacked={...furniture,name:'Cassettiera e vano a due ante',modules:[
    {type:'custom',space:0,q:{...cabinet,h:600,base:200,bays:[{...bay,drawers:{...drawerDefaults(),count:1}}]}},
    {type:'custom',space:0,rise:600,q:{...cabinet,bays:[{...bay,doors:2}]}},
  ]}
  await get('#input').setInputFiles({name:'Armadio.incastro.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(stacked))})
  await page.waitForFunction(name=>document.getElementById('projectName').textContent===name,stacked.name)
  const initialStack=assemble(readKitchen(stacked))
  await reach(page,'appoggio')
  const at=await frontPoints(initialStack),part=id=>initialStack.model.parts.find(o=>o.id===id)
  const plinth=at(part('M01-Z1')),drawer=at(initialStack.model.parts.find(o=>o.role==='drawerFace'))
  const originalPlinth=await pixel(plinth),originalDrawer=await pixel(drawer)
  await canvas.click({position:plinth})
  assert.ok(sameColour(await pixel(drawer),originalDrawer),'La scelta dello zoccolo non evidenzia il cassetto')
  const highlight={plinth:!sameColour(await pixel(plinth),originalPlinth),drawer:await get('#kStage [data-outline^="M01-CF"]').count()>0,
    bay:await get('#kStage [data-active-vano]').count()}
  await page.keyboard.press('Escape')
  const baseHeight=decision(page,'base')
  await baseHeight.fill('50');await baseHeight.press('Enter')
  const adjusted=await stored()
  assert.deepEqual({highlight,base:adjusted.modules[0].q.base,lower:adjusted.modules[0].q.h,upper:adjusted.modules[1].rise},
    {highlight:{plinth:true,drawer:false,bay:0},base:50,lower:450,upper:450})
  await get('#undo').click()
  assert.equal((await stored()).modules[1].rise,600)
  await get('#redo').click()
  assert.deepEqual(await stored(),adjusted)
  await reach(page,'sizes')
  await set('measure','shell')
  const shellHeight=decision(page,'shell.h')
  await shellHeight.fill('550');await shellHeight.press('Enter')
  assert.equal((await stored()).modules[1].rise,600)
  await get('#undo').click()
  await set('measure','outer')
  for(const height of [600,490]){
    await set('h',height)
    assert.equal((await stored()).modules[1].rise,height)
    assert.equal(assemble(readKitchen(await stored())).view.h,height+500)
  }
  await get('#undo').click()
  await get('#undo').click()
  assert.deepEqual(await stored(),adjusted)
  await reach(page,'drawers')
  const sideH=decision(page,'box.0.height')
  await sideH.fill('140');await sideH.press('Enter')
  const side=get('#pu-drawers [data-side-height] rect')
  const side140=Number(await side.getAttribute('height'))
  await sideH.fill('100')
  assert.equal((await stored()).modules[0].q.bays[0].drawers.height,140)
  await sideH.press('Enter')
  assert.ok(Math.abs(Number(await side.getAttribute('height'))/side140-100/140)<.001)
  assert.equal((await stored()).modules[0].q.bays[0].drawers.height,100)
  await action('kHardware')
  if(!await get('#hardware [name="r.height"]').isVisible())await get('#hw-box > summary').click()
  await get('#hardware [name="r.height"]').fill('110')
  await get('#hw-side-view [data-side-height="110"]').waitFor()
  await get('#hw-apply').click()
  await reach(page,'drawers')
  await get('#pu-drawers [data-side-height="110"]').waitFor()
  for(let i=0;i<3;i++)await get('#undo').click()
  assert.deepEqual(await stored(),adjusted)
  await reach(page,'sizes')
  await set('pickModule',0)
  const updatedStack=assemble(readKitchen(adjusted))
  const upperAt=await frontPoints(updatedStack)
  const [left,right]=updatedStack.model.parts.filter(o=>o.role==='door').map(upperAt)
  const leftColour=await pixel(left),rightColour=await pixel(right)
  await canvas.click({position:left})
  await get('.km-selected').waitFor()
  assert.match(await get('.km-selected').innerText(),/M02-A1.1/)
  assert.ok(!sameColour(await pixel(left),leftColour),'Misure evidenzia l’anta scelta')
  assert.ok(sameColour(await pixel(right),rightColour),'L’altro battente conserva la sua finitura')
  await reach(page,'hardware')
  assert.equal(await decision(page,'pickModule').inputValue(),'1')
  await canvas.click({position:left})
  assert.ok(!sameColour(await pixel(left),leftColour)&&!sameColour(await pixel(right),rightColour),'Frontali evidenzia entrambe le ante del vano')
  assert.equal(await get('#kStage [data-active-vano]').count(),0,'Le ante visibili hanno la propria evidenziazione')
  await action('kOpen')
  await canvas.click({position:left})
  assert.equal(await get('#kStage [data-active-vano]').count(),1,'Quando le ante sono nascoste si può selezionare il vano aperto')
  for(const [index,path] of (files.length?files:[null]).entries()){
    const doc=path?JSON.parse(await readFile(path)):fixture
    const initial=readKitchen(doc)
    const n=doorCount(initial)
    await get('#input').setInputFiles({name:'Libreria.cucina.incastro.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))})
    await page.waitForFunction(name=>document.getElementById('projectName').textContent===name,doc.name)
    await get('.composition3D #kStage canvas').waitFor()
    assert.equal(await get('#work [data-act=kPatterns]:visible').count(),0)
    assert.equal(await get('#pu-moduli [data-act=kPatterns]').count(),1)
    await page.waitForTimeout(500)
    await snap('modello-'+index)
    await reach(page,'hardware')
    await action('kFront')
    const bounds=await get('#kStage canvas').boundingBox()
    const {view,model}=assemble(initial)
    const zoom=Math.min((bounds.width-128)/view.w,(bounds.height-134)/view.h)
    const clickAt=async(x,y)=>page.mouse.click(bounds.x+bounds.width/2+(x-view.w/2)*zoom,bounds.y+bounds.height/2-(y-view.h/2)*zoom)
    const target=model.parts.filter(o=>o.role==='door').at(-1)
    const remaining=n-model.parts.filter(o=>o.role==='door'&&o.module===target.module&&o.bay===target.bay&&o.space===target.space).length
    await clickAt(target.xyz[0]+target.size[0]/2,target.xyz[1]+target.size[1]/2)
    assert.equal(await decision(page,'pickModule').inputValue(),String(target.module))
    if(initial.modules[target.module].q.bays.length>1)assert.equal(await decision(page,'pickBay').inputValue(),String(target.bay))
    await reach(page,'fronte')
    const gap=decision(page,'front.bottomGap')
    await set('front.bottomGap',4)
    assert.equal((await stored()).modules[target.module].q.bays[target.bay].fronts.bottomGap,4)
    assert.ok(await gap.isVisible())
    await get('#undo').click()
    assert.equal(await gap.inputValue(),'2')
    await kind('drawers')
    const bay=async()=>(await stored()).modules[target.module].q.bays[target.bay]
    assert.equal((await bay()).drawers.count,1)
    assert.equal(doorCount(await stored()),remaining)
    if(await get('#fittingChoice [name=count] option[value="2"]:not([disabled])').count()){
      await kind('drawers',{count:2})
      assert.equal((await bay()).drawers.count,2)
    }
    await snap('cassetti-'+index)
    if(remaining){
      await action('kClearDoors')
      await get('#dialog [data-act="close"]').first().click()
      assert.equal(doorCount(await stored()),remaining)
      await action('kClearDoors')
      await action('kConfirmDoors')
      assert.equal(doorCount(await stored()),0)
      assert.ok((await bay()).drawers)
      await get('#undo').click()
      assert.equal(doorCount(await stored()),remaining)
    }
    await kind('open')
    assert.ok(!(await bay()).drawers&&!(await bay()).doors)
    await set('pickModule',0)
    await clickAt(target.xyz[0]+target.size[0]/2,target.xyz[1]+target.size[1]/2)
    assert.equal(await decision(page,'pickModule').inputValue(),String(target.module))
    await kind('double')
    assert.equal((await bay()).doors,2)
    await kind('single',{hand:'dx'})
    assert.equal((await bay()).hand,'dx')
    await reach(page,'fronte')
    await get('#pu-fronte input[type=color]').fill('#457789')
    await action('kHardware')
    await get('#hw-apply').click()
    await get('#dialog').waitFor({state:'hidden'})
    await action('kStructure')
    await get('#work [data-act=kPatterns]').waitFor()
    await action('kModel')
    await get('.composition3D #kStage canvas').waitFor()
    await page.setViewportSize({width:390,height:844})
    await snap('telefono-'+index)
    assert.ok(await page.evaluate(()=>document.querySelector('#work').scrollWidth<=document.querySelector('#work').clientWidth+1))
    await reach(page,'hardware')
    assert.ok(await get('#fittingChoice').isVisible())
    assert.ok(await get('#kStage canvas').isVisible())
    await page.setViewportSize({width:1360,height:840})
    const [download]=await Promise.all([page.waitForEvent('download'),get('header [data-act=save]').click()])
    const file=JSON.parse(await readFile(await download.path()))
    assert.deepEqual(file,await stored())
    assert.equal(assemble(readKitchen(file)).conflicts.length,0)
    console.log('Modello',index+1,'· selezione 3D, cassetti, frontali, rimozione, annullamento ed esportazione verificati')
  }
  // Un solo comando per la struttura, uno per il rivestimento.
  await page.setViewportSize({width:1360,height:840})
  const base=()=>configure(generateModule('base'),{floorSides:true,base:80,doors:0})
  const pair={format:'incastro-cucina',version:1,name:'Due basi',level:1350,modules:[base(),base()]}
  const openFile=async data=>{
    await get('#input').setInputFiles({name:'Basi.cucina.incastro.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
    await get('.composition3D .km-view #kStage canvas').waitFor()
    await reach(page,'cover')
    await get('#pu-cover [data-act=kCovers]').waitFor()
    assert.equal(await get('#work [data-act=kPatterns]').count(),0)
  }
  await action('kStructure')
  await openFile(pair)
  await action('kUnify')
  await get('#ixUnify button[type=submit]').click()
  assert.equal((await stored()).sharedPanels.joined,true)
  await get('#undo').click()
  assert.ok(!(await stored()).sharedPanels)
  await get('#redo').click()
  await action('kCovers')
  const coverField=k=>get('#ixCover [name="'+k+'"]')
  await coverField('mode').selectOption('front')
  await coverField('align').selectOption('flush')
  await coverField('t').fill('16')
  await get('#ixCover [data-preview]').getByText(/1 scass.*16 × 80/).waitFor()
  await coverField('split').selectOption('split')
  assert.equal(await get('#ixCover [data-preview] tbody tr').count(),2)
  await get('#ixCover button[type=submit]').click()
  const g=await stored()
  assert.equal(g.cover.t,16)
  await get('#undo').click()
  assert.ok(!(await stored()).cover)
  await openFile(g)
  assert.deepEqual((await stored()).cover,g.cover)
  assert.equal(assemble(readKitchen(g)).covers.length,2)
  console.log('Fusione, posa a filo, scassi, cronologia e riapertura del modello · OK')
  assert.deepEqual(errors,[])
}catch(e){
  console.log((await get('#toast').innerText()).slice(0,160))
  await snap('errore')
  throw e
}finally{await browser.close()}
