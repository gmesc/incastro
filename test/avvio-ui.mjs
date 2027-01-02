import assert from 'node:assert/strict'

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
export const decision=(page,key)=>page.locator('#projectPath [data-decision="'+key+'"]')
export const command=(page,key)=>page.locator('#projectPath [data-do="'+key+'"]')
export const currentStep=page=>page.locator('#projectPath').getAttribute('data-step')
export async function reach(page,goal,back=false){
  for(let i=0;i<30;i++){
    const now=await currentStep(page)
    if(now===goal)return
    if(!now||!back&&now==='summary')throw Error('Passaggio '+goal+' non trovato, arrivo '+now)
    const btn=command(page,back?'prev':'next')
    assert.ok(await btn.isEnabled(),now+' · '+await page.locator('#flowFeedback').textContent())
    await btn.click()
  }
  throw Error('Passaggio '+goal+' non raggiunto.')
}
export async function confirmProject(page){
  await reach(page,'summary')
  const wait=page.waitForEvent('download')
  await command(page,'next').click()
  await page.locator('#projectPath').waitFor({state:'hidden'})
  return await wait
}
export async function enterDecision(page,key,n){
  const f=decision(page,key)
  await f.fill(String(n));await f.press('Enter')
}
