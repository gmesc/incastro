import {phases} from '../src/percorso-unico.js'

export async function workbench(page){
  await page.waitForSelector('html[data-ready=true]',{state:'attached'})
  if(await page.locator('#chooseMobile').isVisible())await page.locator('#chooseMobile .launchTools [data-start=exit]').click()
}
export async function openStep(page,phase,section){
  const root=page.locator('#percorso')
  await root.waitFor()
  const tab=root.locator('[data-phase="'+phase+'"]')
  if(await tab.getAttribute('aria-current')!=='step')await tab.click()
  const fold=root.locator('[data-fold="'+section+'"]')
  if(await fold.getAttribute('aria-expanded')==='false')await fold.click()
  await root.locator('#pu-'+section).waitFor()
}
export async function launchWindow(page){
  await page.waitForSelector('html[data-ready=true]',{state:'attached'})
  if(!await page.locator('#chooseMobile').isVisible())await page.locator('#file').click()
  await page.locator('#chooseMobile[open]').waitFor()
}
export async function fileTools(page){
  await launchWindow(page)
  await page.locator('#chooseMobile [data-start=manage]').click()
  await page.locator('#dialog[open]').waitFor()
}
export async function pickModel(page,id,family='cabinet',action='adapt',name){
  await launchWindow(page)
  await page.locator('#chooseMobile [data-family="'+family+'"]').click()
  await page.locator('#chooseMobile [data-item="'+id+'"]').click()
  if(name!=null)await page.locator('#startName').fill(name)
  const start=action==='adapt'?'design':action
  await page.locator('#chooseMobile [data-start="'+start+'"]').click()
  await page.locator('#chooseMobile').waitFor({state:'hidden'})
  if(start==='design')await page.locator('#percorso').waitFor()
}
export async function resumeKitchen(page){
  await workbench(page)
  if(await page.locator('#app').getAttribute('data-tab')==='kitchen')return
  await fileTools(page)
  await page.locator('#dialog [data-act=toKitchen]').click()
  await page.locator('#app[data-tab=kitchen]').waitFor()
}
const paths=new Map(phases.flatMap(p=>p.steps.map(s=>[s.id,p.id])))
export const decision=(page,key)=>page.locator('#percorso [data-decision="'+key+'"]:visible').first()
export const command=(page,key,value)=>page.locator('#percorso [data-do="'+key+'"]'+(value==null?'':'[data-value="'+value+'"]')+':visible').first()
export const currentStep=page=>page.locator('#percorso [aria-current=step]').getAttribute('data-phase')
export async function reach(page,goal){
  if(!paths.has(goal))throw Error('Sezione sconosciuta '+goal)
  await openStep(page,paths.get(goal),goal)
}
export async function confirmProject(page){
  const wait=page.waitForEvent('download')
  await page.locator('header [data-act=save]').click()
  return await wait
}
export async function enterDecision(page,key,n){
  const nested=page.locator('#percorso details:not([open])').filter({has:page.locator('[data-decision="'+key+'"]')})
  while(await nested.count())await nested.first().locator('summary').first().click()
  const f=decision(page,key)
  const kind=await f.evaluate(el=>el.type)
  if(kind==='checkbox')return f.setChecked(!!n)
  if(kind==='select-one')return f.selectOption(String(n))
  await f.fill(String(n));await f.press('Enter')
}
export async function findItem(page,text){
  await page.locator('#findControl').click()
  await page.locator('#findText').fill(text)
  await page.locator('#findList [role=option]').first().click()
}
