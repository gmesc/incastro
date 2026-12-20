import {createRequire} from 'node:module'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const require=createRequire(import.meta.url)
const {chromium}=require('playwright')
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-networking','--disable-sync']})
import assert from 'node:assert/strict'
import {readFile,mkdtemp,unlink,rmdir} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
const directory=await mkdtemp(join(tmpdir(),'spazio-'))
const localCopy=join(directory,'laboratorio.html')
const problems=[]
function listen(page){
  page.on('pageerror',e=>{console.error(e.stack?.slice(0,360));problems.push(e.message)})
  page.on('console',e=>{if(e.type()==='error')problems.push(e.text())})
  page.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))problems.push(r.url())})
  page.setDefaultTimeout(6500)
}
try{
  const page=await browser.newPage({viewport:{width:950,height:979},locale:'it-IT',offline:true})
  listen(page)
  const goto=async()=>{await page.goto(pathToFileURL(join(process.cwd(),'Incastro.html')).href);await page.evaluate(()=>document.fonts.ready)}
  await goto()
  const $=s=>page.locator(s)
  const click=s=>$(s).click(),resize=(width,height)=>page.setViewportSize({width,height})
  const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('incastro.progetto.v1')))
  const tick=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
  const tool=name=>click('#tools [data-tool='+name+']')
  const escape=()=>page.keyboard.press('Escape')
  const visible=s=>$(s).isVisible()
  const rect=s=>$(s).boundingBox()
  const style=(s,k)=>$(s).evaluateAll((els,k)=>els.map(el=>getComputedStyle(el)[k]),k)
  const checkStyles=async(s,k,val)=>{
    const values=await style(s,k)
    assert.ok(values.length>0 && values.every(x=>x===val),s+' '+k+' '+[...new Set(values)])
  }
  const set=async(s,value)=>{await $(s).fill(value);await $(s).press('Enter');await tick()}
  const checkNav=async()=>{
    const result=await $('header nav').evaluate(async nav=>{
      const [line,...duplicates]=nav.querySelectorAll('#navHighlight')
      const selected=nav.querySelector('button[aria-pressed=true]')
      const trigger=selected.closest('.dropdown')?.querySelector('.drop')
      const target=nav.querySelector('.drop[aria-expanded=true]')||trigger||selected
      await Promise.all(line.getAnimations().map(a=>a.finished))
      const r=line.getBoundingClientRect(),b=target.getBoundingClientRect()
      return !duplicates.length&&line.parentElement===target&&nav.querySelector('.drop[aria-current=true]')===(trigger||null)&&
        getComputedStyle(target,'::after').content==='none'&&r.height===3&&r.left===b.left&&r.right===b.right&&r.bottom===b.bottom+1
    })
    assert.ok(result,'Indicatore di navigazione a '+page.viewportSize().width+' px')
  }
  const gotoTab=async name=>{
    if(name==='kitchen'){
      await click('#file');await click('#dialog [data-family=kitchen]');await click('#dialog [data-act=toKitchen]')
      assert.equal(await $('#app').getAttribute('data-tab'),'kitchen')
      assert.equal(await $('#file').getAttribute('aria-current'),'page')
      assert.equal(await $('#shopMenu [data-tab=kitchen]').count(),0)
      return tick()
    }
    const button=$('nav [data-tab='+name+']')
    if(!await button.isVisible())await click('nav .dropdown:has([data-tab='+name+']) .drop')
    await button.click()
    assert.equal(await $('#app').getAttribute('data-tab'),name)
    await checkNav()
    await tick()
  }
  const checkLayout=async(label='')=>{
    const out=await page.evaluate(()=>{
      const sel='header #file,header #projectName,header nav>button,header nav .drop,header .actions,#cam,#options,#zoom,#tools,#side,#measurements button,#pins button,footer>#status,footer>#totals,footer>#hint,#toBench,footer>.iconButton'
      const items=[...document.querySelectorAll(sel)].filter(el=>el.offsetWidth&&getComputedStyle(el).visibility==='visible')
      const out=[]
      const id=el=>el.id||el.dataset.size||el.dataset.tab||el.className
      for(const [i,a] of items.entries()){
        const r=a.getBoundingClientRect()
        if(r.left< -1||r.right>innerWidth+1||r.top< -1||r.bottom>innerHeight+1)out.push(id(a)+' fuori')
        if(a.id==='side'&&a.scrollWidth>a.clientWidth+1)out.push('larghezza laterale +'+(a.scrollWidth-a.clientWidth))
        for(const b of items.slice(i+1)){
          const q=b.getBoundingClientRect()
          if(Math.min(r.right,q.right)-Math.max(r.left,q.left)>1&&Math.min(r.bottom,q.bottom)-Math.max(r.top,q.top)>1)out.push(id(a)+'/'+id(b))
        }
      }
      return out.length?innerWidth+'×'+innerHeight+' '+out.join(', '):''
    })
    if(out)problems.push(label+' '+out)
  }
  // Verifica il mobile disegnato, non soltanto il centro del canvas.
  // La soglia alfa elimina l'ombra a terra. In 3D lo zoccolo rientrante
  // non raggiunge lo spigolo inferiore del volume di ingombro.
  const centers=[]
  const checkCenter=async (name,iso=true)=>{
    const offset=await page.evaluate(()=>{
      const canvas=document.querySelector('#host canvas')
      const region=document.querySelector('#workspace').getBoundingClientRect()
      const pos=canvas.getBoundingClientRect()
      const c=document.createElement('canvas')
      const W=c.width=canvas.width,H=c.height=canvas.height
      const ctx=c.getContext('2d',{willReadFrequently:true})
      ctx.drawImage(canvas,0,0)
      const pixels=ctx.getImageData(0,0,W,H).data
      let l=W,r=-1,t=H,b=-1
      for(let y=0,i=3;y<H;y++)for(let x=0;x<W;x++,i+=4)if(pixels[i]>195){
        if(x<l)l=x
        if(x>r)r=x
        if(y<t)t=y
        if(y>b)b=y
      }
      const cx=pos.x+(l+r+1)*pos.width/(2*W),cy=pos.y+(t+b+1)*pos.height/(2*H)
      return {x:cx-region.x-region.width/2,y:cy-region.y-region.height/2,w:r-l+1,h:b-t+1}
    })
    const {x,y,w,h}=offset
    centers.push(offset)
    assert.ok(w>0&&h>0&&Math.abs(x)<=1&&Math.abs(y)<=(iso?1+h*.009:1),
      name+' · '+page.viewportSize().width+' px · '+JSON.stringify(offset))
  }
  // Confronto del canvas e della proiezione SVG con la stessa orbita, anche a zoom manuale.
  let checks=0
  const checkFrame=async(label,record=false)=>{
    await tick()
    const changed=await page.evaluate(record=>{
      const el=document.querySelector('#host canvas')
      const {x,y,width,height}=el.getBoundingClientRect()
      const current={
        viewport:[x,y,width,height,el.width,el.height].join(','),
        zoom:document.querySelector('#scale').textContent,
        quote:document.querySelector('#dimensions').innerHTML,
        pins:Array.from(document.querySelectorAll('#bayKeys button'),b=>b.style.cssText).join(),
        immagine:el.toDataURL()
      }
      if(record){window.frameTest=current;return []}
      return Object.keys(current).filter(key=>current[key]!==window.frameTest[key])
    },record)
    if(!record)checks++
    assert.deepEqual(changed,[],label+' a '+page.viewportSize().width)
  }
  const checkMenus=async()=>{
    for(const id of ['shopMenu','testMenu']){
      const selector='.drop[aria-controls='+id+']'
      await click(selector)
      const btn=await rect(selector),box=await rect('#'+id),bar=await rect('header')
      assert.ok(box.x>=bar.x&&box.x+box.width<=bar.x+bar.width)
      const anchor=Math.max(bar.x+8,Math.min(btn.x,bar.x+bar.width-8-box.width))
      assert.ok(Math.abs(box.x-anchor)<1.1,'Allineamento '+id)
      const sizing=await $('#'+id).evaluate(menu=>{
        const style=getComputedStyle(menu)
        const sides=menu.offsetWidth-menu.clientWidth+parseFloat(style.paddingLeft)+parseFloat(style.paddingRight)
        const range=document.createRange()
        const rows=[...menu.children].map(button=>{
          range.selectNodeContents(button)
          const content=range.getBoundingClientRect(),bounds=button.getBoundingClientRect()
          const padding=getComputedStyle(button)
          return {
            width:content.width+parseFloat(padding.paddingLeft)+parseFloat(padding.paddingRight),
            fits:content.left>=bounds.left&&content.right<=bounds.right
          }
        })
        return {max:Math.max(205,sides+Math.max(...rows.map(row=>row.width))),fits:rows.every(row=>row.fits)}
      })
      assert.ok(sizing.fits&&box.width<=sizing.max+1,'Larghezza del menu '+id)
      await checkNav()
      await checkFrame(id)
      await escape()
      assert.ok(!await visible('#'+id))
      await checkFrame('Chiusura '+id)
    }
  }
  const svg=await readFile(join(process.cwd(),'src','marchio.svg'),'utf8')
  assert.deepEqual(await $('#file.brand svg path').evaluateAll(els=>els.map(b=>b.getAttribute('d'))),Array.from(svg.matchAll(/ d="([^"]+)"/g),m=>m[1]))
  assert.equal((await $('#file.brand').textContent()).trim(),'')
  assert.equal(await $('#file.brand').getAttribute('aria-label'),'Progetto')
  await $('#host canvas').waitFor()
  // Il menu chiuso non richiede la decodifica dei campioni non usati.
  // Attivali esplicitamente prima dei confronti grafici di tutte le essenze.
  await page.evaluate(()=>Promise.race([
    Promise.all(Array.from(document.images,el=>{el.loading='eager';return el.decode()})),
    new Promise((_,reject)=>setTimeout(()=>reject(Error('Decodifica campioni incompleta')),8000))
  ]))
  assert.equal(await $('#compare,#raffronto,#samples,.rfLine,#file [data-i=down],#projectName svg,nav .drop svg').count(),0)
  assert.deepEqual(await $('#tools [data-tool]').allTextContents(),['Misure','Vani','Ripiani','Struttura','Pannelli','Materiali'])
  assert.equal(await $('#toolbox #side :is(#bayDock,#finishes)').count(),2)
  assert.equal(await $('#file+#projectName+.sep').count(),1)
  assert.ok(!await visible('#bayDock')&&!await visible('#finishes'))
  assert.deepEqual(await $('#finishes img').evaluateAll(els=>els.map(el=>el.naturalWidth)),[2560,2560,2560,1024,1024])
  const formats=[[320,480],[320,568],[360,640],[375,667],[390,650],[412,732],[450,500],[518,550],[520,491],[560,490],[568,320],[667,375],[844,390],[915,412],[360,740],[390,844],[412,915],[480,800],[519,650],[520,552],[520,560],[600,900],[768,540],[768,580],[800,630],[699,880],[700,800],[760,920],[800,880],[810,960],[820,900],[821,900],[821,491],[821,630],[850,950],[910,975],[950,979],[959,860],[960,860],[980,844],[981,940],[1080,780],[1081,810],[1121,812],[1123,979],[1251,902],[1280,740],[1366,768],[1440,900],[1920,1080]]
  for(const [w,h] of formats){
    await resize(w,h);await tick()
    await checkLayout('chiuso')
    assert.equal(await $('#bayKeys button:visible').count(),0,'Modello senza numeri a strumenti chiusi')
    await checkCenter('Vista 3D')
    if(w>820){
      const sep=await rect('.titlebar .sep'),first=await rect('nav [data-tab=model]')
      assert.ok(first.x>sep.x&&first.x-sep.x<40,'Navigazione a sinistra '+w)
    }
    if(![320,390,520,568,768,820,821,950,1123,1440].includes(w))continue
    await checkFrame('',true)
    for(const name of ['sizes','bays','shelves','material','build','parts']){
      await tool(name)
      assert.equal(await $('#workspace').getAttribute('data-tool'),name)
      assert.equal(await visible('#bayDock'),name==='shelves')
      assert.equal(await visible('#bayKeys'),name==='bays','Numeri sul modello · '+name+' a '+w+' px')
      assert.equal(await visible('#finishes'),name==='material')
      assert.equal(await $('#tools [aria-expanded=true]').count(),1)
      await checkFrame(name)
      await checkLayout(name)
      if(w===390&&h===844&&['shelves','material'].includes(name)){
        await $('#toolbox').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)))
        assert.ok(await $('#side').evaluate(b=>b.scrollHeight<=b.clientHeight+1),'Pannello '+name+' interamente visibile')
      }
    }
    await escape()
    assert.ok(!await visible('#side'))
    await checkFrame('Chiusura strumenti')
    await checkMenus()
  }
  if(problems.length)console.error('Verifiche preliminari',problems)
  console.log('Formati',formats.length,'· Proiezioni',checks)
  await resize(1123,979);await tick()
  // Invertendo la direzione, entrambi i bordi ripartono dalla posizione raggiunta.
  for(const [id,dest,home] of [['navHighlight','[data-tab=board]','[data-tab=model]'],['viewHighlight','[data-view=top]','[data-view=iso]']]){
    const slide=await $('#'+id).evaluate((bg,[dest,home])=>{
      const rect=el=>{const {left,width}=el.getBoundingClientRect();return {left,width}}
      const go=selector=>{
        document.querySelector('button'+selector).click()
        const [motion]=bg.getAnimations()
        motion.pause()
        return motion
      }
      const start=rect(bg),out=go(dest),end=rect(bg.parentElement)
      out.currentTime=65
      const mid=rect(bg),back=go(home)
      back.currentTime=0
      const restart=rect(bg)
      back.finish()
      return {start,end,mid,restart,duration:back.effect.getTiming().duration}
    },[dest,home])
    assert.equal(slide.duration,250)
    assert.ok(slide.start.left<slide.mid.left&&slide.mid.left<slide.end.left)
    assert.ok(slide.start.width>slide.mid.width&&slide.mid.width>slide.end.width)
    for(const key of ['left','width'])assert.ok(Math.abs(slide.mid[key]-slide.restart[key])<.1)
  }
  await checkNav()
  for(const id of ['shopMenu','testMenu']){
    const slide=await $('#navHighlight').evaluate((line,id)=>{
      const trigger=document.querySelector('.drop[aria-controls='+id+']')
      const before=line.getBoundingClientRect().left
      trigger.click()
      const [motion]=line.getAnimations()
      if(!motion)return false
      motion.pause()
      motion.currentTime=0
      const start=line.getBoundingClientRect().left
      motion.currentTime=70
      const middle=line.getBoundingClientRect().left
      motion.finish()
      const end=line.getBoundingClientRect().left
      return motion.effect.getTiming().duration===250&&Math.abs(start-before)<.1&&
        start<middle&&middle<end&&line.parentElement===trigger
    },id)
    assert.ok(slide,'Transizione all’apertura di '+id)
    await checkNav()
    await escape()
    await checkNav()
  }
  for(const key of ['front','side','top','iso']){
    await click('#cam [data-view='+key+']');await tick()
    await $('#viewHighlight').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)))
    assert.deepEqual(await rect('#viewHighlight'),await rect('#cam [data-view='+key+']'))
    await checkCenter('Vista '+key,key==='iso')
    await checkFrame('',true)
    await tool('shelves')
    await checkCenter('Ripiani '+key,key==='iso')
    await checkLayout(key+' · Ripiani')
    await checkFrame(key+' · Ripiani')
    await tool('material')
    await checkLayout(key+' · Materiali')
    await checkFrame(key+' · Materiali')
    await escape()
  }
  console.log('Centraggio',centers.length,'· Scarto orizzontale massimo',Math.max(...centers.map(e=>Math.abs(e.x))),'px')
  await click('#zoom [data-act=less]')
  const canvas=await rect('#host canvas')
  const x=canvas.x+canvas.width*.81,y=canvas.y+canvas.height*.61
  await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x-23,y+11,{steps:4});await page.mouse.up()
  assert.notEqual(await $('#scale').textContent(),'100%')
  assert.equal(await $('#cam [aria-pressed=true]').count(),0)
  assert.ok(!await visible('#viewHighlight'))
  await checkFrame('',true)
  for(const name of ['sizes','bays','shelves','material','build','parts']){
    await tool(name);await checkFrame('Orbita e zoom · '+name)
    await tool(name);await checkFrame('Secondo clic · '+name)
  }
  await checkMenus()
  await click('[data-act=expand]');await checkFrame('Nascondi strumenti')
  await click('[data-act=expand]');await checkFrame('Mostra strumenti')
  await click('#cam [data-view=iso]')
  // La bolla è svincolata dalla proiezione e si muove solo se aperta.
  const dragFrom=async(s,dx,dy,button='left')=>{
    const r=await rect(s),x=r.x+r.width/2,y=r.y+r.height/2
    await page.mouse.move(x,y);await page.mouse.down({button})
    await page.mouse.move(x+dx,y+dy,{steps:6});await page.mouse.up({button})
    await tick()
    assert.equal(await $('#toolbox[data-dragging]').count(),0)
  }
  const home=await rect('#toolbox')
  assert.ok(Math.abs(home.width-76*1.15)<.1)
  assert.ok(!await visible('#collapseTools'))
  assert.equal(await $('#tools #collapseTools:first-child + [data-tool=sizes]').count(),1)
  assert.equal(await $('#toolbox [data-i=close]').count(),0)
  // Campiona istanti precisi per controllare il movimento anche su macchine lente.
  const motion=await $('#toolbox').evaluate(box=>{
    const surface=box.querySelector('#toolSurface'),highlight=box.querySelector('#toolHighlight')
    const r=el=>el.getBoundingClientRect()
    const show=name=>box.querySelector('[data-tool='+name+']').click()
    const seek=(el,ms)=>{
      const [a]=el.getAnimations()
      if(!a)throw Error('Transizione assente su '+el.id)
      a.pause()
      a.currentTime=ms
    }
    const finish=()=>box.getAnimations({subtree:true}).forEach(a=>a.finish())
    const icons=[...box.querySelectorAll('[data-tool] svg')]
    const sample=()=>{
      const first=r(icons[0]),last=r(icons.at(-1))
      return {width:r(surface).width,dx:last.x-first.x,dy:last.y-first.y}
    }
    finish()
    const closed=sample()
    show('sizes')
    const duration=surface.getAnimations()[0].effect.getTiming().duration
    for(const el of [surface,...icons])seek(el,85)
    const moving=sample()
    show('material')
    const interrupted=sample()
    seek(box,85)
    const partial=r(box).height
    finish()
    const tall=r(box).height,open=sample()
    const x=()=>r(highlight).left
    const slide={right:x()}
    show('sizes')
    seek(box,65)
    seek(highlight,65)
    slide.shrinking=x()
    const shrinking=r(box).height
    show('material')
    seek(box,0)
    seek(highlight,0)
    slide.restart=x()
    const restart=r(box).height
    seek(box,85)
    seek(highlight,85)
    slide.growing=x()
    const growing=r(box).height
    finish()
    show('sizes')
    finish()
    const short=r(box).height
    slide.left=x()
    box.querySelector('#collapseTools').click()
    const back=surface.getAnimations()[0].effect.getTiming().duration
    finish()
    return {closed,moving,interrupted,open,partial,short,tall,shrinking,restart,growing,duration,back,slide}
  })
  const {closed,moving,interrupted,open:horizontal,partial,short,tall,shrinking,restart,growing}=motion
  assert.equal(motion.duration,motion.back)
  assert.ok(closed.width<moving.width&&moving.width<horizontal.width)
  assert.ok(closed.dx<moving.dx&&moving.dx<horizontal.dx)
  assert.ok(closed.dy>moving.dy&&moving.dy>horizontal.dy)
  assert.deepEqual(interrupted,moving)
  assert.ok(short<partial&&partial<tall)
  assert.ok(short<shrinking&&shrinking<tall)
  assert.ok(Math.abs(restart-shrinking)<.1&&restart<growing&&growing<tall)
  const {slide}=motion
  assert.ok(slide.left<slide.shrinking&&slide.shrinking<slide.right)
  assert.ok(Math.abs(slide.restart-slide.shrinking)<.1,'Inversione senza scatti')
  assert.ok(Math.abs((slide.shrinking-slide.left)/(slide.right-slide.left)-(shrinking-short)/(tall-short))<.001)
  assert.ok(Math.abs((slide.growing-slide.restart)/(slide.right-slide.restart)-(growing-restart)/(tall-restart))<.001)
  assert.ok(!await visible('#toolHighlight'))
  assert.deepEqual(await rect('#toolbox'),home)
  await checkFrame('',true)
  await tool('shelves')
  const open=await rect('#toolbox')
  const arrow=await rect('#collapseTools'),sizes=await rect('#tools [data-tool=sizes]')
  assert.ok(arrow.x+arrow.width<=sizes.x+.1&&arrow.y===sizes.y)
  await dragFrom('#moveTools',786,-82)
  const moved=await rect('#toolbox')
  assert.ok(Math.abs(moved.x-open.x-786)<1&&Math.abs(moved.y-open.y+82)<1)
  await dragFrom('#tools [data-tool=material]',-20,20)
  assert.equal(await $('#workspace').getAttribute('data-tool'),'shelves')
  const parked=await rect('#toolbox')
  assert.ok(Math.abs(parked.x-moved.x+20)<1)
  await checkFrame('Spostamento pannello')
  for(const key of ['front','side','top','iso']){
    await click('#cam [data-view='+key+']');await tick()
    assert.equal(await $('#workspace').getAttribute('data-tool'),'shelves')
    assert.deepEqual(await rect('#toolbox'),parked)
    await checkCenter('Cambio vista con pannello '+key,key==='iso')
  }
  await tool('bays')
  const pin=await rect('#pins [data-index="0"]')
  await dragFrom('#host canvas',32,-14,'right')
  const translated=await rect('#pins [data-index="0"]')
  assert.ok(Math.abs(translated.x-pin.x-32)<1&&Math.abs(translated.y-pin.y+14)<1)
  await tool('shelves')
  await $('#toolbox').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)))
  assert.deepEqual(await rect('#toolbox'),parked)
  await dragFrom('#host canvas',-50,20)
  assert.equal(await $('#cam [aria-pressed=true]').count(),0)
  await click('#zoom [data-act=less]')
  assert.deepEqual(await rect('#toolbox'),parked)
  await checkFrame('',true)
  await escape()
  assert.equal(await page.locator(':focus').getAttribute('data-tool'),'shelves')
  await checkStyles('#tools :focus','outlineStyle','none')
  await $('#toolSurface').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)))
  assert.deepEqual(await rect('#toolbox'),home)
  await checkFrame('Esc dopo orbita e zoom')
  await page.keyboard.press('Tab')
  await checkStyles('#tools :focus','outlineStyle','solid')
  await tool('sizes')
  await dragFrom('#toolTitle',385,40)
  await click('#collapseTools')
  assert.ok(!await visible('#side'))
  await checkStyles('#tools :focus','outlineStyle','none')
  await $('#toolSurface').evaluate(async el=>{
    const [motion]=el.getAnimations()
    if(!motion)throw Error('Rientro senza transizione')
    await motion.finished
  })
  assert.deepEqual(await rect('#toolbox'),home)
  await checkFrame('Rientro con chevron')
  await page.emulateMedia({reducedMotion:'reduce'})
  await click('#cam [data-view=iso]')
  await click('#cam [data-view=front]')
  assert.equal(await $('#viewHighlight').evaluate(el=>el.getAnimations().length),0)
  assert.deepEqual(await rect('#viewHighlight'),await rect('#cam [data-view=front]'))
  await checkFrame('',true)
  await tool('material')
  assert.equal(await $('#toolSurface').evaluate(el=>el.getAnimations().length),0)
  await tool('sizes')
  assert.equal(await $('#toolbox').evaluate(el=>el.getAnimations().length),0)
  assert.equal(await $('#toolHighlight').evaluate(el=>el.getAnimations().length),0)
  assert.deepEqual(await rect('#toolHighlight'),await rect('#tools [data-tool=sizes]'))
  await page.keyboard.press('ArrowRight')
  assert.ok(Math.abs((await rect('#toolbox')).x-home.x-10)<1)
  await $('#settings [data-field=w]').fill('870')
  await escape()
  assert.equal(await $('#toolSurface').evaluate(el=>el.getAnimations().length),0)
  assert.deepEqual(await rect('#toolbox'),home)
  await checkFrame('Esc su misura non confermata')
  await click('#totals [data-act=toParts]')
  assert.equal(await $('#navHighlight').evaluate(el=>el.getAnimations().length),0)
  await checkNav()
  await gotoTab('model')
  await page.emulateMedia({reducedMotion:'no-preference'})
  await tool('sizes')
  await dragFrom('#toolHead',999,750)
  await tool('parts')
  for(const [w,h] of [[1123,979],[390,844],[844,390],[1123,979]]){
    await resize(w,h);await tick()
    const r=await rect('#toolbox'),d=await rect('#workspace')
    assert.ok(r.x>=d.x&&r.x+r.width<=d.x+d.width&&r.y>=d.y&&r.y+r.height<=d.y+d.height)
    assert.equal(await $('#workspace').getAttribute('data-tool'),'parts')
    await $('#toolHighlight').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)))
    assert.deepEqual(await rect('#toolHighlight'),await rect('#tools [data-tool=parts]'))
  }
  await escape()
  await click('#cam [data-view=iso]')
  console.log('Bolla, trascinamento, rotazione, cambio vista e rientro verificati.')
  // Attivazione da tastiera e ritorno al comando dopo Esc.
  const shelves=$('#tools [data-tool=shelves]')
  await shelves.focus()
  await page.keyboard.press('Enter')
  assert.ok(!await visible('#bayDock'))
  await page.keyboard.press('Space')
  assert.ok(await visible('#bayDock'))
  assert.equal(await page.locator(':focus').getAttribute('id'),'moveTools')
  await page.keyboard.press('Tab')
  assert.equal(await page.locator(':focus').getAttribute('id'),'bayPick')
  await page.keyboard.press('Space')
  assert.ok(await visible('#bayList'))
  assert.equal(await page.locator(':focus').getAttribute('data-act'),'bay')
  await escape()
  assert.equal(await page.locator(':focus').getAttribute('id'),'bayPick')
  await escape()
  assert.equal(await page.locator(':focus').getAttribute('data-tool'),'shelves')
  assert.ok(!await visible('#side'))
  await tool('bays')
  assert.equal(await $('#bayKeys button:visible').count(),3)
  await click('#pins [data-index="1"]')
  assert.equal(await $('#bayKeys button:visible').count(),0,'Passaggio da Vani a Ripiani')
  assert.equal(await $('#bayPick b').textContent(),'Vano 2')
  await click('#bayDock [data-act=inc]')
  assert.equal((await state()).bays[1].n,2)
  await click('#fronts [data-doors="2"]')
  assert.equal((await state()).bays[1].doors,2)
  await click('#setLevels')
  assert.equal(await $('#dialog').getAttribute('aria-label'),'Ripiani del vano 2')
  await escape()
  await click('#undo');await click('#undo')
  assert.equal((await state()).bays[1].n,1)
  await click('#redo');assert.equal((await state()).bays[1].n,2)
  await click('#undo')
  await click('#bayPick');await escape()
  assert.ok(await visible('#bayDock')&&!await visible('#bayList'))
  await click('#bayPick');await click('#bayList [data-index="2"]')
  assert.equal(await $('#bayPick b').textContent(),'Vano 3')
  await tool('bays');await click('.widthList [data-index="0"]')
  assert.equal(await $('#bayPick b').textContent(),'Vano 1')
  await escape()
  await click('[data-size=w]');await set('#valueMM','1240')
  assert.ok(await visible('#editMeasure'))
  assert.notEqual((await state()).w,1240)
  await click('#editMeasure button')
  assert.equal((await state()).w,1240)
  await click('[data-size=h]');await set('#valueMM','3')
  await click('#editMeasure button')
  assert.equal((await state()).h,1040)
  await $('#valueMM').press('Escape')
  await click('#undo')
  await tool('material')
  await checkFrame('',true)
  for(const k of ['noce','bianco','mdf','betulla']){
    await click('[data-wood='+k+']')
    await tick()
    assert.equal((await state()).mat,k)
    assert.ok(await page.evaluate(()=>document.querySelector('#host canvas').toDataURL()!==window.frameTest.immagine),'Texture '+k)
    await checkFrame('',true)
  }
  await escape()
  for(const k of ['xray','explode']){
    await click('#options [data-act='+k+']')
    await checkFrame('',true)
    await tool('material')
    await checkFrame('Betulla · '+k)
    await escape()
    await click('#options [data-act='+k+']')
  }
  await click('[data-act=expand]');await resize(810,960)
  await $('#tools').waitFor({state:'visible'})
  await resize(390,844);await tick()
  await tool('shelves');await click('#bayPick');await click('#bayList [data-index="2"]')
  await click('#fronts [data-doors="1"]')
  assert.equal((await state()).bays[2].doors,1)
  await click('#toBench')
  await checkNav()
  const lab=page.frameLocator('#lab')
  await lab.locator('#save').waitFor()
  const [download]=await Promise.all([page.waitForEvent('download'),lab.locator('#save').click()])
  const copy=await browser.newPage({locale:'it-IT',offline:true})
  listen(copy)
  await download.saveAs(localCopy)
  await copy.goto(pathToFileURL(localCopy).href)
  assert.ok((await copy.locator('nav [data-phase]').count())>=5)
  assert.match(await copy.locator('header .identity').innerText(),/betulla/i)
  const phaseMotion=await copy.locator('nav').evaluate(nav=>{
    const line=nav.querySelector('#phaseHighlight')
    const target=nav.querySelector('[data-phase="4"]')
    const from=line.getBoundingClientRect().left
    target.click()
    const [motion]=line.getAnimations()
    motion.pause()
    motion.currentTime=0
    const start=line.getBoundingClientRect().left
    motion.currentTime=65
    const middle=line.getBoundingClientRect().left
    motion.finish()
    const end=line.getBoundingClientRect().left
    return {from,start,middle,end,duration:motion.effect.getTiming().duration,
      selected:line.parentElement===target&&target.ariaPressed==='true'}
  })
  assert.ok(phaseMotion.selected&&phaseMotion.duration===250&&Math.abs(phaseMotion.from-phaseMotion.start)<.1&&
    phaseMotion.start<phaseMotion.middle&&phaseMotion.middle<phaseMotion.end,'Transizione nel fascicolo scaricato')
  await copy.close()
  await resize(950,979)
  // Tra due pagine di Officina la sezione rimane la stessa.
  await click('.drop[aria-controls=shopMenu]')
  await click('#shopMenu [data-tab=joint]')
  assert.equal(await $('#navHighlight').evaluate(el=>el.getAnimations().length),0)
  await checkNav()
  for(const name of ['.dfTabs','.exportGroup','.exportGroup [data-act=mortiseCSV]','.exportGroup [data-act=print]'])assert.equal((await rect(name)).height,40)
  await page.reload();await $('#host canvas').waitFor()
  assert.equal((await state()).mat,'betulla')
  assert.equal(await $('[data-wood=betulla]').getAttribute('aria-pressed'),'true')
  console.log('Ripiani, ante, materiali, cronologia, laboratorio e DOMINO verificati.')
  await click('#file svg')
  assert.equal(await $('#dialog').getAttribute('aria-label'),'Progetto')
  assert.ok(await $('#dialog [data-act=new]').count()>=5)
  await click('#dialog button[data-act=new][data-index="3"]')
  assert.equal(await $('#projectName').textContent(),'Colonna')
  await click('#file')
  await set('#rename input','Libreria per lo studio con due vani esterni e uno centrale')
  assert.equal(await $('#projectName').textContent(),'Colonna')
  await click('#rename button')
  await escape()
  await click('#cam [data-view=iso]')
  for(const w of [320,390,820,821,950,960,1081,1123,1440]){
    await resize(w,979);await tick();await checkLayout('nome esteso')
  }
  await click('#file');await click('#dialog [data-act=ofExample]')
  await gotoTab('model')
  await tool('material')
  await click('[data-wood=mdf]')
  await set('#settings [data-field=t]','18')
  assert.equal((await state()).t,18)
  await resize(1123,979)
  await gotoTab('cut')
  const thickness='.sheetbar button small',stats='.card.sheet>.line>span'
  assert.ok((await $(thickness).allTextContents()).includes('18 mm')&&(await $(thickness).allTextContents()).includes('6 mm'))
  for(const w of [1123,390,1440]){
    await resize(w,979);await tick()
    await checkStyles(thickness,'fontSize','14px')
    await checkStyles(thickness,'fontWeight','800')
    await checkStyles('.routing>span','fontSize','14px')
    await checkStyles(stats,'fontSize','14px')
    await $('.sheetbar button').last().click()
    await checkStyles(stats,'fontSize','14px')
    await $('.sheetbar button').first().click()
    if(w===390){
      await click('#work .mobileOnly')
      assert.ok(await visible('#side #settings'))
      await click('#settings .sideClose')
      assert.ok(!await visible('#side'))
    }
  }
  await gotoTab('assist')
  const bg='rgb(222, 243, 255)'
  for(const w of [1600,1123,390]){
    await resize(w,979);await tick()
    await checkStyles('#work button.link[data-act=reviewChoice]','backgroundColor',bg)
    if(w===390)await click('#work .mobileOnly')
    for(const k of ['fits','backs','saws','thickness']){
      const s='#settings [data-field="estimate.'+k+'"]'
      if(!await $(s).isChecked())await click(s)
      await checkStyles(s,'backgroundColor',bg)
    }
    if(w===390)await click('#settings .sideClose')
    assert.ok(await page.evaluate(()=>document.querySelector('#work').scrollWidth<=document.querySelector('#work').clientWidth+1))
  }
  await $('button.link[data-act=reviewChoice]').first().click()
  assert.ok(await visible('dialog[open]'))
  await escape()
  await resize(1123,979)
  for(const name of ['parts','board','groove','analysis','draw','kitchen','model'])await gotoTab(name)
  await resize(390,844)
  await tool('shelves')
  await click('#hardwareTools')
  assert.ok(await visible('#hardware'))
  await escape()
  await escape()
  await click('#moreViews')
  assert.ok(await visible('#extraViews [data-act=section]'))
  await escape()
  assert.ok(!await visible('#extraViews [data-act=section]'))
  assert.deepEqual(problems,[])
  console.log('Spazio · '+formats.length+' formati, '+checks+' confronti pixel per pixel, marchio e Progetto, 9 annotazioni, schede operative e navigazione offline verificati.')
}finally{
  await browser.close()
  await unlink(localCopy).catch(e=>{if(e.code!=='ENOENT')throw e})
  await rmdir(directory)
}
