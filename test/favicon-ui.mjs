import assert from 'node:assert/strict'

// Verifica la decodifica nel documento vero e con le sue regole di caricamento.
export async function checkIcons(page,tipo){
  // Controlla i colori effettivi anche dopo la cascata CSS e nelle copie
  // del marchio che compaiono nelle finestre di avvio e progettazione.
  const marchi=page.locator('header #logo>svg,header .brand>svg,.launchIdentity>svg')
  const logo=await marchi.evaluateAll(items=>items.map(svg=>Array.from(svg.querySelectorAll('path'),el=>getComputedStyle(el).fill)))
  if(tipo==='webapp'||!page.url().endsWith('/guida/index.html'))assert.ok(logo.length)
  for(const colori of logo)assert.deepEqual(colori,[
    'rgb(31, 41, 55)',...(tipo==='sito'?['rgb(251, 242, 220)','rgb(168, 197, 160)']:['rgb(245, 251, 255)','rgb(41, 182, 240)'])
  ])
  const links=await page.locator('link[rel="icon"],link[rel="apple-touch-icon"]').evaluateAll(list=>Promise.all(list.map(async el=>{
    const img=new Image()
    img.src=el.href
    await img.decode()
    return {type:el.type,role:el.rel,width:img.naturalWidth,height:img.naturalHeight,inline:el.href.startsWith('data:')}
  })))
  assert.equal(links.length,tipo==='webapp'?3:6)
  assert.ok(links.every(icon=>icon.width>0&&icon.height===icon.width&&icon.inline===(tipo==='webapp')))
  assert.equal(links.find(icon=>icon.role==='apple-touch-icon')?.width,180)
  assert.equal(links.filter(icon=>icon.type==='image/svg+xml').length,1)
  assert.deepEqual(links.filter(icon=>icon.type==='image/png').map(icon=>icon.width),tipo==='webapp'?[32]:[16,32,48])
  if(tipo==='sito')assert.ok(links.some(icon=>icon.type==='image/x-icon'))
}
