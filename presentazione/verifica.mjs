import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {checkIcons} from '../test/favicon-ui.mjs'
import {readFile,access,readdir,mkdir} from 'node:fs/promises'
import {resolve,dirname} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {modelli} from './modelli.mjs'
import {cicloDF,istanti,cicloFori,corsaCava,idFianco} from './lavorazione.js'
import {disposizione} from './pezzi.js'
import {scene,mobili,durata,inquadratura,aperture,orologio,foglioScelto,poseCerniera,fasiBanco,faseBanco,indice,primaPosa} from './regia.js'
import {controllaEsploso} from './verifica-esplosi.mjs'
import {controllaAngolo} from './piega.mjs'
import {readKitchen,assemble} from '../src/cucina.js'
import {readProject,design} from '../src/mobile.js'

const src=dirname(fileURLToPath(import.meta.url)),repo=resolve(src,'..')
const board=resolve(src,'../../Anteprime Incastro 2.0/Presentazione 02/Regia.html')
const production=resolve(repo,'dist/presentazione-02')
const out=resolve(repo,'.build/regia')
await mkdir(out,{recursive:true})
const models=modelli()
assert.equal(models.length,5)
for(const model of models)controllaEsploso(model)
const angolare=models[4]
assert.equal(angolare.p.bays.at(-1).hinge.hand,'dx')
assert.equal(angolare.ritorno.p.bays[0].hinge.hand,'sx')
assert.ok(angolare.p.h>angolare.ritorno.p.h)
assert.ok(angolare.m.drawers.length>0)
for(const {p,m} of [angolare,angolare.ritorno]){
  const pezzi=m.parts.filter(o=>o.role==='base')
  assert.equal(p.base,35)
  assert.ok(pezzi.length>=4&&pezzi.every(o=>o.xyz[1]===0&&o.size[1]===35))
  assert.equal(Math.min(...pezzi.map(o=>o.xyz[0])),20)
  assert.equal(Math.max(...pezzi.map(o=>o.xyz[0]+o.size[0])),p.w-20)
  assert.equal(Math.min(...pezzi.map(o=>o.xyz[2])),20-p.d)
  assert.equal(Math.max(...pezzi.map(o=>o.xyz[2]+o.size[2])),-20)
}
assert.deepEqual(controllaAngolo(angolare),{esclusivo:true})
const {p,m,taglio}=models[0]
const progetti=[...models,models[4].ritorno]
assert.deepEqual([p.w,p.h,p.d,p.plinth.mode],[3000,1800,400,'flush'])
assert.deepEqual([m.parts.length,m.tenons.length,taglio.sheets.length],[44,130,6])
assert.ok(m.tenons.every(o=>o.d===8&&o.length===40))
const face=m.parts.filter(o=>o.role==='drawerFace'||o.role==='door')
assert.equal(face.length,6)
assert.ok(face.every(o=>o.mat==='mdf'&&o.recess.type==='slot'&&o.t===19))
for(const {group} of m.hinges){
  const viti=m.holes.filter(h=>h.group===group&&h.kind==='plate')
  assert.equal(new Set(viti.map(h=>h.point.join(','))).size,4,'Quattro fori distinti per la basetta '+group)
}
const rivaModello=models[2].m
const bordo=o=>o.xyz[2]+o.size[2]
const piano=rivaModello.parts.find(o=>o.role==='worktop')
for(const o of rivaModello.parts.filter(o=>['door','drawerFace'].includes(o.role))){
  assert.equal(bordo(piano)-bordo(o),25,'Sporgenza del piano sul lato del lavello')
  assert.equal(o.mat,'mdf')
}
for(const {p,m} of progetti)assert.ok(m.parts.every(o=>['betulla','mdf'].includes(o.mat||p.mat)),p.name)
for(const {p,m} of progetti){
  const backs=m.parts.filter(o=>o.role==='back'||o.role==='drawerBack')
  assert.ok(backs.every(o=>(o.mat||p.mat)==='betulla'),'Schiene e retro dei cassetti in multistrato · '+p.name)
}
const base=orologio()
assert.equal(base.secondi,142)
assert.equal(base.tempo(2),5)
assert.equal(base.tempo(4),7.7)
for(const abitata of [false,true]){
  const angolo=s=>inquadratura(base.posa(s),abitata)[3]
  assert.ok(Math.abs(angolo(.5)-angolo(0))>.1,'Il modello deve muoversi nel primo mezzo secondo')
  assert.ok(Math.abs(angolo(5.01)-2*angolo(5)+angolo(4.99))<.001,'Scatto verso il prospetto')
  assert.ok(Math.abs(angolo(7.7))<1e-6)
}
assert.ok(inquadratura(orologio(undefined,{manuale:true}).posa(.4))[3]<26)
assert.equal(base.tempo(42)-base.tempo(33.5),37)
assert.equal(fasiBanco.taglio.nomi[2],'Fresa')
// Continuità dello zoom fra ante e disegno, anche nel cambio di capitolo.
const campo=s=>Math.log(inquadratura(base.posa(s))[6])
const aZoom=base.tempo(13.72),bZoom=base.tempo(15.55)
assert.ok(Math.abs(bZoom-aZoom-3.66)<1e-6)
let precedente=0
for(let i=1;i<=110;i++){
  const s=aZoom+(bZoom-aZoom)*i/110
  const velocita=campo(s)-campo(s-(bZoom-aZoom)/110)
  assert.ok(velocita<0&&Math.abs(velocita-precedente)<.002,'Zoom irregolare al fotogramma '+i)
  precedente=velocita
}
assert.ok(orologio('l'.repeat(16)).secondi>base.secondi)
assert.ok(orologio('v'.repeat(16)).secondi<base.secondi)
for(const [i,s] of scene.entries()){
  const start=i?(s.t+scene[i-1].t)/2:0
  const end=i===scene.length-1?s.t:(s.t+scene[i+1].t)/2
  assert.ok(base.tempo(end)-base.tempo(start)>=(i===0?5:6)-1e-6,s.id)
}
for(const [a,b] of [[4,5.15],[7.72,9.15],[13.55,13.72],[15.55,15.94],[16.47,17.08],
  [17.65,18.02],[21.27,21.95],[25.5,26.3],[31,32],[35.56,35.79],[36.96,37.055],
  [38,38.21],[41.88,42],[57.7,59.4],[64.24,65]]){
  assert.ok(base.tempo(b)-base.tempo(a)>=2-1e-6,'Tempo di lettura alla posa '+a)
}
for(const clock of [orologio(),orologio('nlvlvnvlvnnnnnvn'),orologio(undefined,{manuale:true})]){
  for(let i=0;i<651;i++)assert.ok(Math.abs(clock.posa(clock.tempo(i/10))-i/10)<1e-6)
}
assert.equal(foglioScelto,0)
assert.ok(taglio.sheets[foglioScelto].items.some(o=>o.id===idFianco))
for(const [id,f] of Object.entries(fasiBanco)){
  assert.equal(f.tempi.length,f.viste.length)
  for(const [i,t] of f.tempi.entries()){
    assert.equal(faseBanco(id,t),i)
    assert.equal(scene[indice(t)].id,id)
    assert.ok(Math.abs(t-orologio().posa(orologio().tempo(t)))<1e-6)
  }
}
const rows=disposizione(models[0])
for(const {o,item,q,home} of rows.values()){
  const s=home.clone().fromArray(o.size).applyQuaternion(q)
  assert.ok(Math.abs(Math.abs(s.x)-item.w)<.001&&Math.abs(Math.abs(s.y)-item.h)<.001&&Math.abs(Math.abs(s.z)-o.t)<.001,o.id)
}
for(const t of Array.from({length:durata*10+1},(_,i)=>i/10)){
  assert.ok(inquadratura(t).every(Number.isFinite))
  assert.ok(inquadratura(t,true).every(Number.isFinite))
  assert.ok([...aperture(t).values()].every(f=>f>=0&&f<=1))
}
const nido=models[3],zoccolo=nido.m.parts.filter(o=>o.role==='base')
assert.equal(nido.p.base,30)
assert.equal(nido.p.plinth.rails,1)
assert.equal(zoccolo.length,3)
assert.ok(zoccolo.every(o=>o.size[1]===30&&o.xyz[1]===0))
const [traversa]=zoccolo.filter(o=>o.size[0]>o.size[2])
const fianchi=zoccolo.filter(o=>o!==traversa).sort((a,b)=>a.xyz[0]-b.xyz[0])
assert.equal(fianchi[0].xyz[0]+fianchi[0].size[0],traversa.xyz[0])
assert.equal(traversa.xyz[0]+traversa.size[0],fianchi[1].xyz[0])
for(const o of fianchi)assert.equal(o.xyz[2]+o.size[2]/2,traversa.xyz[2]+traversa.size[2]/2)
const files=await readdir(production,{recursive:true})
assert.ok(!files.some(f=>/(^|\/)modelli($|\/)|\.(?:obj|json|stl|glb)$/i.test(f)),'Disegni nella distribuzione')
const pagina=await readFile(resolve(production,'index.html'),'utf8')
const guide=await readFile(resolve(production,'guida/index.html'),'utf8')
assert.doesNotMatch(pagina+guide,/<a\b[^>]*\bdownload\b|\/modelli\/|\.incastro\.json|esercizio-[\w.-]+\.png|data:application\/json/i)
assert.equal((guide.match(/<article /g)||[]).length,35)
for(const n of [1,2,3,4,5]){
  for(const prefisso of ['modello-','esploso-','domino-','cerniera-',...(models[n-1].m.slides.length?['guida-']:[])])assert.ok(files.includes('viste/'+prefisso+n+'.webp'))
}
assert.ok(files.includes('viste/nido-h.webp'))
const pubblici=JSON.parse(pagina.match(/id="progetti">([^<]+)<\/script>/)[1])
const {laboratorio}=pubblici[0]
assert.match(laboratorio.piano,/data-piece="F1"/)
for(const tipo of ['tagli','fori','mortase'])assert.match(laboratorio[tipo],/F1\s+Fianco sinistro/)
for(const {viste} of Object.values(fasiBanco))for(const nome of viste)assert.ok(files.includes('viste/'+nome+'.webp'))
const fianco=m.parts.find(o=>o.id===idFianco),fila=laboratorio.fila
assert.deepEqual([fianco.a,fianco.b,fianco.t],[1710,400,25])
const canale=fianco.routes[0]
assert.deepEqual([canale.source,canale.length,canale.width,canale.depth,canale.offset],['S1',755,6.3,8,28])
assert.deepEqual(laboratorio.gruppi.map(g=>g.other),['B1','R1.1','R1.2','C1'])
assert.deepEqual(fila.centers.map(c=>c.z),[50,200,350])
assert.deepEqual([fila.code,fila.d,fila.depth,fila.at],['G13',8,20,777.5])
assert.match(laboratorio.mortase,/Cava per la schiena · vedi tavola Fresature/)
const fori=laboratorio.ordineFori.map(id=>m.holesByPart[idFianco].find(h=>h.id===id))
assert.deepEqual(fori.map(h=>[h.v,h.u]),[[102,44],[102,68],[134,44],[134,68],[656,44],[656,68],[688,44],[688,68]])
assert.deepEqual([...laboratorio.fori.matchAll(/data-hole="([^"]+)"/g)].map(m=>m[1]),laboratorio.ordineFori)
assert.equal(fori.length,8)
assert.equal(m.byPart[idFianco].length,12)
assert.deepEqual([corsaCava(36),corsaCava(36.8)],[0,1])
const toccati=new Set()
for(let i=0;i<900;i++){
  const t=37+i*.001,a=cicloFori(t,fori)
  if(a.y<0){
    const h=fori[a.i]
    assert.ok(Math.abs(a.x-h.v)<.001&&Math.abs(a.u-h.u)<.001&&-a.y<=h.depth)
    assert.equal(h.d,2.5)
    if(a.y===-h.depth)toccati.add(h.id)
  }
}
assert.equal(toccati.size,8)
for(const [i,t] of istanti.entries()){
  const posa=cicloDF(t,fila)
  assert.deepEqual([posa.x,posa.y,posa.z,posa.profondita,posa.n],[fila.at,25,-150+i*150,20,i+1])
  const h=m.byPart[idFianco].find(o=>o.id===fila.centers[i].id)
  assert.deepEqual(h.point,[fianco.t,fianco.xyz[1]+posa.x,-posa.z-200])
}
for(let k=0;k<=350;k++){
  const t=38.30+k/100
  const posa=cicloDF(t,fila)
  if(posa.profondita>0){
    assert.equal(posa.x,fila.at)
    assert.equal(posa.y,fianco.t)
    assert.equal(posa.distanza,fila.centers[posa.i].z)
    assert.ok(Math.abs(posa.oscillazione)<=6.5&&posa.profondita<=20)
  }
  assert.deepEqual(cicloDF(t,fila),posa)
}
console.log('F1 · Tre tavole, cava per S1, otto prefori, tre affondi DF 500 e dodici mortase.')
for(const [i,{p,m,file}] of progetti.entries()){
  const web=i===5?pubblici[4].ritorno:pubblici[i]
  assert.ok(!web.file&&!web.p.bays&&!web.p.stock&&!web.p.modules,'Il sito deve contenere solo i dati di scena')
  assert.deepEqual(web.m.tenons.map(t=>[t.center,t.joint]),m.tenons.map(t=>[t.center,t.joint]))
  assert.deepEqual(web.m.joints,m.joints.map(({edge,face})=>({edge,face})))
  assert.ok(m.tenons.length>0&&m.tenons.every(o=>[m.joints[o.joint].edge,m.joints[o.joint].face].every(id=>m.parts.some(part=>part.id===id))))
  const data=JSON.parse(JSON.stringify(file||p))
  if(data.modules){
    const d=assemble(readKitchen(data))
    const basi=d.model.parts.filter(o=>o.role==='base')
    assert.equal(basi.filter(o=>o.id.startsWith('CZ')).length,4)
    assert.ok(basi.every(o=>o.mat==='betulla'&&!o.tint))
    assert.equal(d.seats.count,2)
    assert.equal(d.seats.clearance,360)
    assert.deepEqual(d.model.devices.map(o=>o.kind),['sink','tap'])
    assert.deepEqual(d.model.devices[0].cut,[640,380,22])
    assert.deepEqual(d.model.devices[1].cut,[35,35,17.5])
    assert.deepEqual([...d.issues,...d.model.fitIssues,...d.conflicts,...d.model.hardwareIssues,...d.layout.unplaced],[])
  }else{
    const progetto=readProject(data)
    if(p.name.startsWith('Piega ')){
      const {front,rear,left,right,mode}=progetto.plinth
      assert.deepEqual([progetto.base,front,rear,left,right,mode],[35,20,20,20,20,'inset'])
    }
    const m=design(progetto)
    assert.deepEqual([...m.issues,...m.hardwareIssues,...(m.recessIssues||[])],[])
  }
}
console.log('Progetti riaperti · Selva con 44 pannelli e 130 tasselli · Riva con due posti e sporgenza di 25 mm.')
console.log('Piega A e B · Otto elementi dello zoccolo, altezza 35 mm, rientri 20 mm. Nido con zoccolo a H da 30 mm. Nessun file di progetto nel sito.')
if(process.argv.includes('--solo-dati'))process.exit()
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-sync','--enable-unsafe-swiftshader']})
const errors=[]
const path=pathToFileURL(resolve(production,'index.html')).href
const getPage=async(opts={})=>{
  const page=await browser.newPage({viewport:{width:1440,height:900},...opts})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250))})
  page.on('requestfailed',r=>{if(r.failure()?.errorText!=='net::ERR_ABORTED')errors.push(r.url().slice(-60))})
  await page.route(/^https?:/,r=>{errors.push(r.request().url().slice(-70));return r.abort()})
  page.setDefaultTimeout(10000)
  return page
}
const ready=page=>page.waitForFunction(()=>document.documentElement.dataset.ready==='true')
const shot=(page,id)=>page.screenshot({path:resolve(out,'qa-'+id+'.jpg'),quality:91})
const download=async(page,el)=>{
  const [d]=await Promise.all([page.waitForEvent('download'),el.click()])
  return {name:d.suggestedFilename(),content:await readFile(await d.path(),'utf8')}
}
const waitAt=(page,v)=>page.waitForFunction(t=>Math.abs(+document.querySelector('#cursore input').value-t)<.05,orologio().tempo(v))
try{
  const b=await getPage()
  await b.goto(pathToFileURL(board).href)
  await b.evaluate(()=>document.fonts.ready.then(()=>null))
  await shot(b,'regia')
  await checkIcons(b,'sito')
  assert.equal(await b.locator('.art').count(),16)
  assert.equal(await b.locator('#mobili article').count(),5)
  assert.equal(await b.locator('[download], a[href*="/modelli/"]').count(),0)
  const diretti=await b.locator('#mobili [data-esploso]').evaluateAll(items=>items.map(a=>a.href))
  assert.equal(diretti.length,5)
  assert.equal(await b.locator('#tempo').innerText(),'Riproduzione · 142 s')
  assert.equal(await b.locator('#r-struttura').inputValue(),'n')
  assert.equal(await b.locator('#r-inizio').inputValue(),'n')
  assert.equal(await b.locator('[data-passo]').count(),3)
  assert.equal(await b.locator('[data-piega]').count(),4)
  assert.equal(await b.locator('[data-banco]').count(),7)
  assert.equal(await b.locator('[data-macro]').count(),8)
  const lavoro=await b.locator('[data-banco="taglio"][data-fase="3"]').evaluate(a=>a.href)
  assert.ok(await b.evaluate(()=>[...document.images].every(i=>i.complete&&i.naturalWidth)))
  for(const u of await b.locator('a[href]').evaluateAll(links=>links.map(a=>a.href)))await access(fileURLToPath(u))
  await b.locator('nav a[href="#piega"]').click()
  await b.locator('#piega').screenshot({path:resolve(out,'qa-regia-piega.jpg'),quality:92})
  const zoom=await b.locator('[data-piega="4"]').evaluate(a=>a.href)
  const riporto=await b.locator('[data-passo="1"]').evaluate(a=>a.href)
  await b.locator('[value=casa]').check()
  await b.locator('#note-piega').fill('Verifica specifica per angolo')
  await b.locator('#r-giunto').selectOption('l')
  await b.locator('#note-isola').fill('Revisione di prova')
  await b.reload()
  const {content}=await download(b,b.locator('#esporta'))
  assert.ok(content.includes('Revisione di prova')&&content.includes('Verifica specifica per angolo')&&content.includes('Più lenta'))
  const link=await b.locator('#vedi-isola').getAttribute('href')
  await b.goto(new URL(link,b.url()).href)
  await ready(b)
  await shot(b,'isola')
  assert.equal(await b.locator('#scelte [aria-pressed=true]').innerText(),'Isola Riva')
  for(const [index,url] of diretti.entries()){
    assert.equal(new URL(url).searchParams.get('mobile'),mobili[index])
    await b.goto(url)
    await ready(b)
    await waitAt(b,65)
    assert.equal(await b.locator('#esploso').getAttribute('aria-pressed'),'true')
    const {m,ritorno}=models[index]
    const q=m.parts.length+(ritorno?.m.parts.length||0)
    const d=m.tenons.length+(ritorno?.m.tenons.length||0)
    assert.ok((await b.locator('#testo').innerText()).startsWith(q+' pannelli e '+d+' DOMINO.'))
    const richiami=b.locator('#richiami button:visible')
    assert.equal(await richiami.count(),m.slides.length?2:1)
    await shot(b,'esploso-'+(index+1))
    if(index===2||index===3){
      const comando=index===2?'guida':'cerniera'
      await richiami.nth(index===2?1:0).click()
      await b.waitForSelector('#richiami',{state:'hidden'})
      assert.equal(await b.locator('#dettaglio-'+comando).getAttribute('aria-pressed'),'true')
      await b.waitForTimeout(2500)
      await shot(b,'clic-'+comando)
    }
  }
  await b.goto(zoom)
  await ready(b)
  await waitAt(b,65)
  assert.equal(await b.locator('#angolo [aria-pressed=true]').innerText(),'Zoccolo')
  assert.ok((await b.locator('#testo').innerText()).includes('20 mm'))
  await b.goto(riporto)
  await ready(b)
  await waitAt(b,poseCerniera[1])
  assert.equal(await b.locator('#passaggi [aria-pressed=true]').innerText(),'Fori')
  await b.goto(lavoro)
  await ready(b)
  await waitAt(b,fasiBanco.taglio.tempi[3])
  assert.equal(await b.locator('#passaggi [aria-pressed=true]').innerText(),'Fori')
  await b.close()
  const page=await getPage()
  await page.goto(path)
  await ready(page)
  await checkIcons(page,'sito')
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.modalita),undefined)
  assert.equal(await page.locator('#entra').getAttribute('href'),'https://incastro.insegnai.ch/app')
  await page.mouse.wheel(0,1150)
  await page.waitForFunction(()=>document.querySelector('#numero').innerText==='02')
  await page.getByRole('button',{name:'Scena successiva'}).click()
  await waitAt(page,8)
  await page.keyboard.press('ArrowLeft')
  await waitAt(page,4)
  assert.equal(await page.inputValue('#velocita'),'1')
  const posizione=()=>page.evaluate(()=>[document.documentElement.scrollHeight-innerHeight,scrollY])
  const [percorso,y]=await posizione()
  await page.selectOption('#velocita','0.5')
  const [rallentato,y2]=await posizione()
  assert.ok(Math.abs(rallentato-2*percorso)<=1&&Math.abs(y2-2*y)<=2)
  await waitAt(page,4)
  await page.click('#play')
  const avanzamento=()=>page.evaluate(async()=>{
    const cursore=document.querySelector('#cursore input')
    const prima=+cursore.value
    await new Promise(done=>setTimeout(done,1400))
    return +cursore.value-prima
  })
  const lento=await avanzamento()
  await page.selectOption('#velocita','1.5')
  const rapido=await avanzamento()
  assert.ok(lento>.23&&lento<1&&rapido>lento*1.45&&rapido<2.8,[lento,rapido])
  await page.selectOption('#velocita','1')
  await page.click('#play')
  const prev=await page.locator('input').inputValue()
  await page.waitForTimeout(250)
  assert.equal(await page.locator('input').inputValue(),prev)
  await page.click('#capitolo')
  await page.click('#indice a[href="#ferramenta"]')
  for(const [i,t] of poseCerniera.entries()){
    if(i)await page.locator('#passaggi button').nth(i).click()
    await waitAt(page,t)
    assert.equal(await page.locator('#passaggi button').nth(i).getAttribute('aria-pressed'),'true')
    await shot(page,'cerniera-'+i)
  }
  for(const [id,stadi] of Object.entries(fasiBanco)){
    await page.click('#capitolo')
    await page.click('#indice a[href="#'+id+'"]')
    await waitAt(page,primaPosa(scene.find(s=>s.id===id)))
    for(const [j,t] of stadi.tempi.entries()){
      await page.locator('#passaggi button').nth(j).click()
      await waitAt(page,t)
      assert.equal(await page.locator('#passaggi [aria-pressed=true]').innerText(),stadi.nomi[j])
      if(id==='taglio'&&j===2){
        const didascalia=await page.innerText('#testo')
        assert.match(didascalia,/fresa/i)
        assert.doesNotMatch(didascalia,/\bcava\b/i)
      }
      await shot(page,'banco-'+id+'-'+j)
    }
  }
  await page.locator('#ripeti').click()
  await page.waitForFunction(()=>document.querySelector('#ripeti').innerText==='Pausa')
  await page.waitForFunction(()=>document.querySelector('#ripeti').innerText==='Rivedi',null,{timeout:34000})
  await waitAt(page,41.94)
  await page.click('#capitolo')
  await page.click('#indice a[href="#showroom"]')
  await waitAt(page,65)
  await page.locator('#scelte button').nth(2).click()
  await page.waitForTimeout(2200)
  await page.locator('#isola button').nth(2).click()
  await page.waitForTimeout(2500)
  await shot(page,'retro')
  assert.equal(await page.locator('[download], a[href*="modelli/"]').count(),0)
  await page.locator('#scelte button').nth(4).click()
  await page.waitForTimeout(2200)
  for(const [i,t] of [[1,1280],[2,2050],[3,1280],[4,1280]]){
    await page.locator('#angolo button').nth(i).click()
    await page.waitForTimeout(t*2)
    assert.equal(await page.locator('#angolo button').nth(i).getAttribute('aria-pressed'),'true')
    await shot(page,'piega-'+i)
  }
  await page.click('#esploso')
  await page.waitForTimeout(4100)
  assert.match(await page.locator('#testo').innerText(),/55 pannelli e 84 DOMINO/)
  await page.locator('#scelte button').nth(3).click()
  assert.equal(await page.locator('#esploso').getAttribute('aria-pressed'),'true')
  await page.waitForTimeout(2200)
  await page.locator('#base-h').focus()
  await page.keyboard.press('Enter')
  await page.waitForTimeout(2500)
  assert.match(await page.locator('#testo').innerText(),/30 mm/)
  await shot(page,'h')
  await page.click('#domino')
  await page.waitForTimeout(4250)
  assert.match(await page.locator('#testo').innerText(),/8 × 40 mm/)
  await shot(page,'dettaglio')
  await page.keyboard.press('ArrowLeft')
  await waitAt(page,58)
  await shot(page,'ritorno-a-casa')
  await page.keyboard.press('ArrowRight')
  await waitAt(page,65)
  assert.equal(await page.locator('#schema').isHidden(),true)
  await page.click('#guida')
  await page.waitForLoadState()
  assert.ok(page.url().endsWith('/guida/index.html'))
  await checkIcons(page,'sito')
  await page.evaluate(async()=>{for(const img of document.images)img.loading='eager';await Promise.all(Array.from(document.images,i=>i.decode()))})
  await page.close()
  console.log('Indice, tastiera, rotella, riproduzione, pausa, appunti, esplosi, guida e accesso verificati.')
  const phone=await getPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'})
  await phone.goto(path)
  await ready(phone)
  const issues=[]
  for(const [width,height] of [[390,844],[320,568],[768,1024],[844,390],[1366,768]]){
    await phone.setViewportSize({width,height})
    const comandi=await phone.evaluate(()=>['#play','#capitolo','#cursore','#velocita','#freccia'].map(id=>{
      const r=document.querySelector(id).getBoundingClientRect()
      return [r.left,r.right,r.width]
    }))
    assert.ok(comandi.every(([x,y,w],i)=>x>=0&&y<=width&&w>=28&&(!i||x>=comandi[i-1][1])),JSON.stringify(comandi))
    for(const s of scene){
      await phone.evaluate(id=>{location.hash=id},s.id)
      await waitAt(phone,primaPosa(s))
      const result=await phone.evaluate(()=>{
        const rect=q=>document.querySelector(q).getBoundingClientRect()
        const copy=rect('#copia'),head=rect('header'),foot=rect('#controlli')
        return [Math.round(copy.top-head.bottom),Math.round(foot.top-copy.bottom),document.body.scrollWidth-innerWidth,Math.round(copy.bottom/innerHeight*100)]
      })
      if(result[0]<-1||result[1]<0||result[2]>0||width<height&&result[3]>50)issues.push([width,s.id,...result])
      if(fasiBanco[s.id]){
        for(const [j,fase] of fasiBanco[s.id].tempi.entries()){
          await phone.locator('#passaggi button').nth(j).tap()
          await waitAt(phone,fase)
          const pos=await phone.evaluate(()=>{
            const rect=q=>document.querySelector(q).getBoundingClientRect()
            return [rect('#copia').top-rect('header').bottom,rect('#controlli').top-rect('#copia').bottom,
              rect('#ripeti').right-innerWidth,rect('#copia').bottom/innerHeight]
          })
          if(pos[0]<-1||pos[1]<-1||pos[2]>1||width<height&&pos[3]>.50)issues.push([width,s.id,j,...pos])
        }
      }
      if(width===390&&['inizio','taglio','casa','showroom'].includes(s.id))await shot(phone,'mobile-'+s.id)
    }
    await phone.locator('#scelte button').nth(2).click()
    await phone.locator('#isola button').nth(2).click()
    await shot(phone,'riva-'+width)
    await phone.locator('#scelte button').nth(4).click()
    await phone.locator('#angolo button').nth(4).click()
    await shot(phone,'piega-'+width)
    const ingombro=await phone.evaluate(()=>{
      const r=s=>document.querySelector(s).getBoundingClientRect()
      return [r('#copia').top-r('header').bottom,r('#controlli').top-r('#copia').bottom,r('#angolo').right-innerWidth,r('#copia').bottom/innerHeight]
    })
    if(ingombro[0]<-1||ingombro[1]<-1||ingombro[2]>1||width<height&&ingombro[3]>.50)issues.push([width,'angolo',...ingombro])
    for(const j of [3,2,4,0,1]){
      if((await phone.locator('#scelte button').nth(j).getAttribute('aria-pressed'))!=='true')await phone.locator('#scelte button').nth(j).click()
      for(const k of ['esploso','domino',...(j===3?['base-h']:[]),'dettaglio-cerniera',...(models[j].m.slides.length?['dettaglio-guida']:[]),'montato']){
        await phone.locator('#'+k).tap()
        assert.equal(await phone.locator('#'+k).getAttribute('aria-pressed'),'true')
        if(k==='esploso'){
          // Il pulsante si aggiorna al tocco. Le coordinate dei richiami
          // sono calcolate nel fotogramma successivo dalla camera 3D.
          await phone.locator('#richiami button').first().waitFor({state:'visible'})
          const altri=await phone.locator('#richiami button:visible').evaluateAll(els=>els.map(el=>{
            const r=el.getBoundingClientRect()
            const copia=document.querySelector('#copia').getBoundingClientRect()
            const colonna=innerWidth>innerHeight
            const alto=colonna?document.querySelector('header').getBoundingClientRect().bottom:copia.bottom
            const basso=document.querySelector('#controlli').getBoundingClientRect().top
            return [r.left-(colonna?copia.right:0)-7,r.top-alto-7,r.right-innerWidth+7,r.bottom-basso+7,
              document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===el]
          }))
          if(altri.length!==(models[j].m.slides.length?2:1)||altri.some(([x,y,l,r,ok])=>x<0||y<0||l>0||r>0||!ok))issues.push([width,j,'richiami',...altri])
          if(j===0&&width===844)await shot(phone,'richiami-orizzontale')
        }
        const ingombro=await phone.evaluate(()=>{
          const r=s=>document.querySelector(s).getBoundingClientRect()
          return [r('#copia').top-r('header').bottom,r('#controlli').top-r('#copia').bottom,r('#schema').right-innerWidth,r('#copia').bottom/innerHeight]
        })
        if(ingombro[0]<-1||ingombro[1]<-1||ingombro[2]>1||width<height&&ingombro[3]>.50)issues.push([width,j,k,...ingombro])
      }
    }
  }
  console.log('Verifica degli ingombri',JSON.stringify(issues))
  await phone.close()
  const flat=await getPage({reducedMotion:'reduce'})
  await flat.addInitScript(()=>{
    const old=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(type,...args){return type.startsWith('webgl')?null:old.call(this,type,...args)}
  })
  await flat.goto(path+'?apertura=casa')
  await ready(flat)
  assert.equal(await flat.evaluate(()=>document.documentElement.dataset.modalita),'fotogrammi')
  for(const s of scene){
    await flat.evaluate(id=>location.hash=id,s.id)
    await waitAt(flat,primaPosa(s)).catch(async e=>{
      console.error('Scena attesa e vista attuale',s.id,await flat.locator('#categoria').innerText())
      throw e
    })
    await flat.evaluate(()=>document.querySelector('#statica').decode())
    if(fasiBanco[s.id]){
      for(const [i,nome] of fasiBanco[s.id].viste.entries()){
        await flat.locator('#passaggi button').nth(i).click()
        await flat.waitForFunction(k=>document.querySelector('#statica').src.endsWith('/'+k+'.webp'),nome)
        await flat.evaluate(()=>document.querySelector('#statica').decode())
      }
    }
  }
  await flat.locator('#scelte button').nth(4).click()
  for(let i=1;i<5;i++){
    await flat.locator('#angolo button').nth(i).click()
    await flat.waitForFunction(n=>document.querySelector('#statica').src.endsWith('piega-'+n+'.webp'),i)
    await flat.evaluate(()=>document.querySelector('#statica').decode())
  }
  await flat.locator('#scelte button').nth(2).click()
  await flat.locator('#isola button').nth(1).click()
  await flat.evaluate(()=>document.querySelector('#statica').decode())
  await shot(flat,'fallback')
  for(const j of [1,2,3,4,5]){
    await flat.locator('#scelte button').nth(j-1).click()
    const viste=[['esploso','esploso-'+j],['domino','domino-'+j]]
    if(j===4)viste.push(['base-h','nido-h'])
    viste.push(['dettaglio-cerniera','cerniera-'+j])
    if(models[j-1].m.slides.length)viste.push(['dettaglio-guida','guida-'+j])
    viste.push(['montato','modello-'+j])
    for(const [id,key] of viste){
      await flat.click('#'+id)
      await flat.waitForFunction(k=>document.querySelector('#statica').src.endsWith('/'+k+'.webp'),key)
      await flat.evaluate(()=>document.querySelector('#statica').decode())
    }
  }
  await flat.close()
  assert.deepEqual(errors,[])
  assert.deepEqual(issues,[])
  console.log('16 scene verificate a cinque risoluzioni, inclusi telefono e tablet. Funziona anche senza WebGL.')
}finally{await browser.close()}
