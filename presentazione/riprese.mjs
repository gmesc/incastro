import {chromium} from 'playwright'
import {mkdir,writeFile,rename} from 'node:fs/promises'
import {resolve,dirname} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {once} from 'node:events'
import {spawnSync,spawn} from 'node:child_process'
import {scene,orologio,poseCerniera,fasiBanco,durataShowroom,rallentamentoShowroom} from './regia.js'
const src=dirname(fileURLToPath(import.meta.url)),repo=resolve(src,'..')
const out=resolve(src,'../../Anteprime Incastro 2.0/Presentazione 02')
const stills=resolve(out,'Fotogrammi')
const clock=orologio()
const test=pathToFileURL(resolve(repo,'.build/regia/prove.html')).href
const cerniera=process.argv.includes('--cerniera'),showroom=process.argv.includes('--showroom')
const laboratorio=process.argv.includes('--laboratorio')
const film=cerniera||showroom||laboratorio||process.argv.includes('--film')
const width=Number(process.env.LARGHEZZA||(film?1728:1440)),height=Math.round(width*5/16)*2
const fps=Number(process.env.FPS||30)
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-sync','--enable-unsafe-swiftshader']})
const errori=[]
const log=e=>{console.error(e);errori.push(e)}
const punto={materiali:8.24,guide:11.04,ferramenta:poseCerniera[2],giunto:21.39,taglio:fasiBanco.taglio.tempi[0],scocca:48.5}
try{
  await mkdir(stills,{recursive:true})
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
  page.on('pageerror',log)
  page.on('console',m=>{if(m.type()==='error')log(m.text().slice(0,500))})
  page.on('request',r=>{if(/^http/.test(r.url()))log('Risorsa esterna inattesa')})
  async function apri(alt=false){
    await page.goto(test+(alt?'?apertura=casa':''))
    await page.waitForFunction(()=>!!window.prova)
    if(await page.evaluate(()=>!prova.controller.renderer))throw Error('Vista WebGL assente.')
    await page.evaluate(()=>document.fonts.ready.then(()=>1))
  }
  await apri()
  if(film){
    const titolo=cerniera?'Cerniera':showroom?'Showroom':laboratorio?'Laboratorio':'Sequenza'
    const durata=cerniera?16:showroom?durataShowroom:laboratorio?41:clock.secondi
    const inizioCerniera=clock.tempo(14.82),fineCerniera=clock.tempo(18.02)
    const path=resolve(repo,'.build/regia/'+titolo+'-02.mp4')
    const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate',String(fps),'-i','pipe:0',
      '-an','-c:v','libx264','-threads','5','-preset','medium','-crf','16','-pix_fmt','yuv420p',
      '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-vf','scale=out_color_matrix=bt709:out_range=tv',
      '-movflags','+faststart',path],{stdio:['pipe','inherit','inherit']})
    const exit=once(ff,'exit')
    const N=durata*fps
    try{
      let frame,prev
      for(let i=0;i<N;i++){
        const v=i/fps
        const t=cerniera?clock.posa(inizioCerniera+(fineCerniera-inizioCerniera)*Math.min(1,v/14.5)):
          showroom?v/rallentamentoShowroom:clock.posa(v+(laboratorio?clock.tempo(33.5):0))
        if(t!==prev){
          await page.evaluate(({t,showroom})=>showroom?prova.finale(t):prova.disegna(t),{t,showroom})
          frame=await page.screenshot({type:'jpeg',quality:96})
        }
        if(!ff.stdin.write(frame))await once(ff.stdin,'drain')
        prev=t
        if(i%(5*fps)===0)console.log(titolo+' '+Math.floor(v)+' s / '+durata)
      }
    }finally{ff.stdin.end()}
    if((await exit)[0]||errori.length)throw Error('Esportazione video non riuscita.')
    await rename(path,resolve(out,'Incastro - '+titolo+'.mp4'))
  }else{
    await mkdir(resolve(src,'risorse/viste'),{recursive:true})
    const click=async(s,model=0,view=0,mode=0)=>{
      await page.evaluate(({v,model,view,mode})=>model?prova.mostraModello(model,view,mode):prova.disegna(v),{v:punto[s.id]||s.t,model,view,mode})
      const name=s.id
      const snap=await page.screenshot({type:'jpeg',quality:92})
      await writeFile(resolve(stills,s.photo||name+'.jpg'),snap)
      if(s.soloFoto||process.argv.includes('--solo-foto'))return
      // I richiami interattivi non vanno stampati nella vista alternativa.
      // I comandi per accedere ai dettagli rimangono nella pagina.
      const ui='header,#controlli,#copia,#velo,#richiami'+(mode===1?',#segni':'')
      await page.evaluate(q=>{for(const o of document.querySelectorAll(q))o.style.visibility='hidden'},ui)
      const clip={x:Math.round(width*.355),y:Math.round(height*.085),width:Math.round(width*.64),height:Math.round(height*.83)}
      const png=await page.screenshot({type:'png',clip})
      await page.evaluate(q=>{for(const o of document.querySelectorAll(q))o.style.visibility=''},ui)
      const temp=resolve(repo,'.build/regia/ritaglio.png')
      await writeFile(temp,png)
      const convert=spawnSync('cwebp',['-quiet','-q','87','-metadata','none','-o',resolve(src,'risorse/viste',name+'.webp'),temp])
      if(convert.status)throw Error(convert.stderr.toString())
      if(errori.length)throw Error('Verificare la scena '+name)
    }
    for(const s of scene)await click(s)
    for(const [id,banco] of Object.entries(fasiBanco)){
      for(const [i,vista] of banco.viste.entries()){
        if(id!==vista)await click({id:vista,t:banco.tempi[i]})
      }
    }
    await click({id:'innesto',soloFoto:true,t:21.68})
    await click({id:'disegno-cerniera',t:15.91})
    await click({id:'fori-cerniera',t:poseCerniera[1]})
    for(let i=1;i<=5;i++){
      await click({id:'modello-'+i,t:65},i)
      await click({id:'esploso-'+i,t:65},i,0,1)
      await click({id:'domino-'+i,t:65},i,0,2)
      await click({id:'cerniera-'+i,t:65},i,0,4)
      if(await page.evaluate(j=>prova.models[j-1].m.slides.length,i))await click({id:'guida-'+i,t:65},i,0,5)
    }
    await click({id:'nido-h',t:65},4,0,3)
    for(const i of [1,2])await click({id:'isola-'+i,t:65},3,i)
    for(const i of [1,2,3,4])await click({id:'piega-'+i,t:65},5,i)
    await apri(true)
    await click({id:'apertura-casa',t:0})
    console.log('16 scene, 7 viste di laboratorio, 5 mobili con esploso, giunto, cerniera e 3 guide, base a H, 3 fasi cerniera, 3 viste isola e 5 viste angolari.')
  }
}finally{await browser.close()}
if(errori.length)throw Error('Controllare i messaggi del browser.')
