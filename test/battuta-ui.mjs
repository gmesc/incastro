import assert from 'node:assert/strict'
import {browser,errors,launch,page,loc,click,esc,tick,project,kitchen,load,tool,quote,enter} from './banco-modello.mjs'
import {design} from '../src/mobile.js'
import {newProject} from './storico.js'
import {frontDefaults} from '../src/posa.js'
import {newKitchen} from '../src/cucina.js'

const q={...newProject(),name:'Ante contigue',w:1000,h:1200,d:500,t:18,base:0,gap:2,
  bays:['sx','dx'].map(hand=>({n:0,levels:[],doors:1,hand,
    fronts:{...frontDefaults(),door:'inset',hingeGap:hand==='sx'?3:0}}))}
const file={...newKitchen(),name:'Vani affiancati',modules:[{type:'custom',space:0,q}]}
const f=k=>loc('#ixMeeting [name="'+k+'"]')
const act=k=>click('[data-act="'+k+'"]:visible')
const apply='#ixMeeting [type=submit]'
const find=async word=>{
  await page.keyboard.press('Control+k')
  await loc('#findText').fill(word)
  await loc('#findText').press('Enter')
  await tick()
}
const widths=q=>design(q).parts.filter(o=>o.role==='door').map(o=>o.size[0])
try{
  await launch()
  await load(q)
  const owners=new Map()
  async function checkPanel(key){
    const fields=await loc('#settings [data-field]').evaluateAll(list=>list.map(o=>o.dataset.field))
    for(const field of fields){
      assert.ok(!owners.has(field),field+' duplicato tra '+owners.get(field)+' e '+key)
      owners.set(field,key)
    }
  }
  for(const name of ['sizes','material','build','bays']){
    if(!await loc('#workspace[data-tool='+name+']').count())await tool(name)
    await checkPanel(name)
  }
  for(const name of ['plinth','cut','joint','groove','analysis','assist']){
    await loc('header [data-tab='+name+']').first().evaluate(button=>button.click())
    await tick()
    await checkPanel(name)
  }
  assert.equal(owners.get('load.kg'),'analysis')
  assert.equal(owners.get('grain'),'material')
  assert.equal(owners.get('topFit'),'build')
  assert.equal(owners.get('stock.tsc'),'cut')
  await click('nav [data-tab=model]')
  await tool('shelves')
  const original=await project()
  await act('meeting')
  assert.match(await loc('.meet-view').innerText(),/22 → 2 mm/)
  assert.equal(await f('left').inputValue(),'479')
  await f('right').fill('503')
  await tick()
  assert.ok(await loc(apply).isDisabled())
  assert.deepEqual(await project(),original)
  await f('right').fill('476')
  await tick()
  assert.equal(await f('left').inputValue(),'482')
  await click(apply)
  assert.deepEqual(widths(await project()),[482,476])
  await click('#undo')
  assert.deepEqual(await project(),original)
  await click('#redo')
  await find('A2.1 larghezza')
  await quote().waitFor()
  assert.equal(await quote().inputValue(),'476')
  await enter('480')
  assert.deepEqual(widths(await project()),[478,480])
  await esc()
  await click('nav [data-tab=board]')
  await loc('[data-tq-select]').selectOption('A1.1')
  const measure=code=>loc('.tq-sheet [data-tq-mode="doorWidth.'+code+'"] text')
  assert.equal(await measure('A2.1').textContent(),'480')
  await measure('A2.1').click()
  await quote().fill('481');await tick()
  assert.equal(await measure('A1.1').textContent(),'477')
  assert.equal(await measure('A2.1').textContent(),'481')
  assert.deepEqual(widths(await project()),[478,480])
  await esc()
  await click('nav [data-tab=model]')
  await find('maniglie')
  await loc('#ixHandles').waitFor()
  await loc('#ixHandles [name=base]').selectOption('knob')
  await click('#ixHandles [type=submit]')
  assert.equal((await project()).handle,'knob')
  await find('spessore ante')
  await loc('#hardware').waitFor()
  assert.equal(await loc('#hardware [name=handle]').count(),0)
  assert.ok(await loc('#hardware [name=frontT]').isVisible())
  await esc()

  const attached=structuredClone(file)
  attached.name='Separatore con ripiani'
  attached.modules[0].q.details=[{id:'sideShelves',target:'V1.1',length:420,thick:18,depth:280,edge:'right',start:280,step:298,count:2,setback:60}]
  await load(attached)
  await act('kMeeting')
  await f('mount').selectOption('inside')
  await click(apply)
  const supporting=await kitchen()
  await act('kInsideRemove')
  await loc('.cm-layer:visible [data-cm=apply]').waitFor()
  assert.match(await loc('.cm-layer:visible').innerText(),/ripiani laterali/i)
  assert.deepEqual(await kitchen(),supporting)
  await click('.cm-layer:visible [data-cm=apply]')
  assert.ok(!(await kitchen()).modules[0].q.details)
  await click('#undo')
  assert.deepEqual((await kitchen()).modules,supporting.modules)
  await load(file)
  const before=await kitchen()
  await act('kMeeting')
  await f('mount').selectOption('inside')
  await click(apply)
  const converted=(await kitchen()).modules[0].q
  assert.equal(converted.bays.length,1)
  assert.deepEqual(widths(converted),[479,479])
  assert.equal(converted.bays[0].partitions[0].space,0)
  await act('kInsideRemove')
  assert.ok(!(await kitchen()).modules[0].q.bays[0].partitions)
  await act('kInsideAdd')
  assert.deepEqual((await kitchen()).modules[0].q,converted)
  await esc()
  for(let i=0;i<3;i++)await click('#undo')
  assert.deepEqual((await kitchen()).modules,before.modules)

  for(const [width,height] of [[390,844],[320,568]]){
    await page.setViewportSize({width,height})
    await find('fuga centrale')
    await loc('#ixMeeting').waitFor()
    assert.equal(await loc('#dialog .modalbody').evaluate(o=>o.scrollWidth-o.clientWidth),0)
    await click('#ixMeeting [data-ix=cancel]')
    assert.deepEqual((await kitchen()).modules,before.modules)
  }
  assert.deepEqual(errors,[])
  console.log('Ante e divisore · battuta, quota da destra, conversione, separatore, maniglie, ricerca, telefono e cronologia')
}finally{await browser.close()}
