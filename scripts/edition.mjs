import {decorativo,faviconLinks} from './favicon-links.mjs'
import {catalogues} from './catalogues.mjs'
import {assetStore,sri} from './resources.mjs'
import {kernel,hash} from './cpp.mjs'
import {mats} from '../src/mobile.js'
import {icon} from '../src/icons.js'
import {build} from 'esbuild'
import {gzipSync} from 'node:zlib'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
const path=s=>fileURLToPath(new URL('../src/'+s,import.meta.url))
const read=s=>readFile(path(s),'utf8')
const version=JSON.parse(await read('../package.json')).version
export async function buildEdition({format='portable',local=false,empty=false,session=false}={}){
  const external=format==='web',lite=format==='lite'
  if(session&&(!external||local||empty))throw Error('Accesso riservato alla versione web con cataloghi di distribuzione.')
  if(local&&format!=='portable')throw Error('I dati personali sono riservati alla copia privata.')
  const {files,nodes,resource,image,script,stylesheet}=assetStore(external)
  resource('shop-seed',await catalogues({local,empty}))
  resource('kernel',await kernel())
  resource('detail-engine',await readFile(new URL(import.meta.resolve('manifold-3d/manifold.wasm'))))
  for(const [name,file] of [['render-worker','render/worker.js'],['motion-worker','engine/motion-worker.js'],['import-worker','import/worker.js']]){
    const {outputFiles}=await build({entryPoints:[path(file)],bundle:true,write:false,minify:true,format:'iife',target:'es2022'})
    resource(name,outputFiles[0].text)
  }
  const brand=(await read('marchio.svg')).trim()
  const labIcons=Object.fromEntries(['cut','layers','groove','joint','cube','down','list','check','warning','save','minus','plus','fit','edit'].map(key=>[key,icon(key)]))
  labIcons.brand=brand
  const labBundle=await build({entryPoints:[path('banco.js')],define:{LAB_ICONS:JSON.stringify(labIcons)},bundle:true,write:false,minify:true,format:'iife',target:'es2022'})
  const lab={
    css:[await read('comandi.css'),await read('spazio-base.css'),await read('vista-base.css'),await read('fascicolo.css')].join('\n'),
    script:labBundle.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script'),
    license:await read('../Panelizer-LICENSE.txt')+'\n'+await read('fonti/OFL-Atkinson.txt')
  }
  lab.integrity=sri(lab.script)
  const {outputFiles}=await build({entryPoints:[path(session?'runtime/hosted.js':'runtime/start.js')],external:['node:module'],define:{'globalThis.process':'undefined','import.meta.url':'"file:///manifold.js"',INCASTRO_SESSION:JSON.stringify(session),LAB_ASSETS:JSON.stringify(lab)},bundle:true,write:false,minify:true,format:'iife',target:'es2022'})
  const coreFile=name=>readFile(new URL(name,import.meta.resolve('tesseract.js-core')))
  const pdfFile=file=>readFile(new URL(file,import.meta.resolve('pdfjs-dist')),'utf8')
  if(!lite){
    const pdfModules=await Promise.all(['pdf.min.mjs','pdf.worker.min.mjs'].map(pdfFile))
    // L'ambiente virtuale Emscripten del worker usa la propria radice.
    // Nessun percorso di home nel pacchetto, nemmeno quello di esempio.
    pdfModules[1]='/* PDF.js worker modified by Incastro: virtual HOME set to filesystem root. */\n'+
      pdfModules[1].replace(/\bHOME:"[^"]*"/,'HOME:"/"')
    resource('pdf-modules',pdfModules)
    const ocrWorker=await build({entryPoints:[path('ocrworker.js')],bundle:true,write:false,minify:true,format:'iife',target:'es2022'})
    const tess='tesseract-core-simd-lstm'
    const runtime=(await coreFile(tess+'.js')).toString()
    const virtualHome=runtime.match(/\bHOME:("[^"]+")/)?.[1]
    if(!virtualHome)throw Error('Verifica il filesystem virtuale di Tesseract.')
    const glue=runtime.replaceAll(virtualHome,'"/work"')
    const ocrCode='/* Tesseract.js-core modified by Incastro: virtual work directory changed to /work. */\n'+glue+'\n'+ocrWorker.outputFiles[0].text
    resource('ocr-worker',ocrCode)
    resource('ocr-wasm',gzipSync(await coreFile(tess+'.wasm'),{level:9}))
    for(const lang of ['ita','eng','deu']){
      const file=new URL('4.0.0_best_int/'+lang+'.traineddata.gz',import.meta.resolve('@tesseract.js-data/'+lang))
      resource('ocr-'+lang,await readFile(file))
    }
  }
  const licenses=await Promise.all([read('../node_modules/manifold-3d/LICENSE'),read('fonti/OFL-Atkinson.txt'),read('ocr-notices.txt'),coreFile('LICENSE'),pdfFile('../LICENSE'),readFile(new URL('../LICENSE',import.meta.resolve('three')),'utf8'),read('../Panelizer-LICENSE.txt')])
  const layers=['swiss','comandi','stile','officina','assistente','riferimento','giunti','stampa','tavole','cucina',
    'comune','spazio-base','spazio','pannelli','frontali','moduli','integrazione','shop','strumenti','runtime/history','engine/bending','render/studio','vista-base','uniforme','progetti','composizione','percorso-progetto','ferramenta-ui','avvio','progetto','quote','azioni-modello','ricerca-tecnica','aperture','percorso-unico']
  let css=(await Promise.all(layers.map(name=>read(name+'.css')))).join('\n')
  const fontRule=/@font-face\s*\{[^}]*\}/g
  let fonts=css.match(fontRule).join('\n')
  css=css.replace(fontRule,'')
  const base64=async file=>(await readFile(path(file))).toString('base64')
  for(const subset of ['lat','ext'])
    fonts=fonts.replace('ATKINSON-'+subset,'data:font/woff2;base64,'+await base64('fonti/AHNext-normal-'+subset+'.woff2'))
  const finishes=await Promise.all(['rovere','betulla','noce','mdf','bianco'].map(async(key,i)=>{
    const short=['Rovere','Betulla','Noce','MDF','Bianco'][i],full=mats[key][0]
    const data=image(key,await readFile(path('materiali/'+key+'.webp')))
    return '<button data-wood="'+key+'" aria-pressed="false" aria-label="'+full+'" title="'+full+'"><i><img alt="" loading="lazy" src="'+data+'"></i><span>'+full+'</span><small>'+short+'</small></button>'
  }))
  const icons=await faviconLinks('webapp')
  const bundle=('/*\n'+licenses.join('\n')+'\n*/\n'+outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script')).replace(/\r\n?/g,'\n')
  const self=external?"'self' ":''
  const csp=[
    "default-src 'none'", "base-uri 'none'", "object-src 'none'", "form-action 'none'",
    "script-src '"+sri(bundle)+"' '"+lab.integrity+"' 'wasm-unsafe-eval' blob:",
    "worker-src blob:", "frame-src 'self' blob:", "style-src "+self+"'unsafe-inline'", "font-src data:",
    "img-src "+self+"data: blob:", "connect-src "+self+"blob: data:"
  ].join('; ')
  if(lite)css+='\n[data-hw=pdf],[data-wall-pdf]{display:none!important}'
  const html=(await read('pagina.html')).replace('<!--FAVICON-->',()=>icons)
    .replace('<!--MARCHIO-->',()=>decorativo(brand))
    .replace('/*CSP*/',()=>csp)
    .replace('<html lang="it">',()=>'<html lang="it" data-edition="'+format+'" data-version="'+version+'">')
    .replace('<!--shop-data-->',()=>nodes.join('\n')).replace('/*FONTS*/',()=>fonts)
    .replace('<!--finishes-->',()=>finishes.join('\n')).replace('<style>/*STYLE*/</style>',()=>stylesheet(css))
    .replace('<script>/*BUNDLE*/</script>',()=>script(bundle))
  const entry=external?'index.html':'Incastro.html'
  files.set(entry,Buffer.from(html))
  const assets=Object.fromEntries([...files].sort(([a],[b])=>a<b?-1:1).map(([name,bytes])=>[name,{bytes:bytes.length,sha256:hash(bytes)}]))
  const manifest={product:'Incastro',version,edition:local?'personale':format,assets}
  if(external)files.set('manifest.json',Buffer.from(JSON.stringify(manifest,null,2)+'\n'))
  return {files,manifest,entry}
}
