import {fileTools} from './avvio-ui.mjs'
import assert from 'node:assert/strict'

import {chromium} from 'playwright'

// Documento generato al volo. La cartella di test e gli artefatti non
// contengono schede o documenti PDF. La pagina non usa risorse di rete.
export async function samplePage(){
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-sync']})
  try{
    const page=await browser.newPage({offline:true})
    await page.setContent('<html lang="it"><style>body{padding:30px;font:32px Arial}</style><p>FORO 35 mm</p></html>')
    return await page.pdf({width:'400px',height:'220px'})
  }finally{await browser.close()}
}
export async function checkPDF(page,lite=false){
  await fileTools(page)
  await page.click('#dialog [data-act=hardware]')
  const pick=page.locator('#dialog [data-hw=pdf]')
  if(lite){
    assert.equal(await pick.isVisible(),false)
    await page.keyboard.press('Escape')
    return
  }
  await pick.click()
  const pdf=page.locator('#hw-pdf')
  await pdf.locator('[data-pdf]').setInputFiles({name:'Prova.pdf',mimeType:'application/pdf',buffer:await samplePage()})
  try{
    await pdf.locator('[data-ocr-read]').waitFor({timeout:10000})
    assert.match(await pdf.locator('[data-lines]').textContent(),/35/)
    await pdf.locator('[data-ocr-lang]').selectOption('ita')
    await pdf.locator('[data-ocr-layout]').selectOption('6')
    await pdf.locator('[data-ocr-read]').click()
    await page.waitForFunction(()=>/OCR locale|non riuscito|Nessuna cifra/.test(document.querySelector('[data-ocr-state]').textContent),null,{timeout:35000})
    const result=await pdf.locator('[data-ocr-state]').textContent()
    assert.match(result,/OCR locale/)
    assert.match(await pdf.locator('[data-ocr-text]').textContent(),/35/)
    console.log('Lettura locale della quota 35 mm con testo e OCR ✓')
  }catch(e){
    console.log('Esito pagina di prova',await pdf.locator('[data-status]').textContent(),await pdf.locator('[data-ocr-state]').textContent())
    throw e
  }
  await pdf.locator('[data-clear]').click()
  assert.equal(await pdf.locator('canvas').evaluate(el=>el.width),0)
  await page.keyboard.press('Escape')
}
