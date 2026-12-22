import {build} from 'esbuild'
import {decorativo,faviconLinks,sitoIcone} from '../scripts/favicon-links.mjs'
import {readFile,writeFile,mkdir,copyFile,readdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {resolve,dirname} from 'node:path'
import {pianoEsploso} from './esploso.js'
import {panelPages,pageSVG} from '../src/tavole.js'
import {drawing} from '../src/tavola.js'
import {foglioScelto} from './regia.js'
import {idFianco} from './lavorazione.js'
import {modelli} from './modelli.mjs'
import {controllaAngolo} from './piega.mjs'
const src=dirname(fileURLToPath(import.meta.url)),repo=resolve(src,'..')
// L'hosting compila nella cartella vuota della transazione. Non eredita
// copie precedenti, viste obsolete o una guida esterna di prova.
const hosting=process.argv[2]==='--hosting'
const out=hosting?resolve(process.argv[3]):resolve(repo,'dist/presentazione-02')
if(hosting&&(!out.startsWith(resolve(repo,'.build')+'/accesso-')||!out.endsWith('/release/site')))throw Error('Destinazione non valida.')
const app='https://incastro.insegnai.ch/app'
const guida=resolve(src,hosting?'guida':process.env.INCASTRO_GUIDA||'guida')
const demo=process.argv.includes('--prove')
const leggi=path=>readFile(resolve(src,path),'utf8')
await mkdir(out,{recursive:true})
const models=modelli()
// Solo le informazioni necessarie per disegnare, animare e contare i pezzi.
// I progetti completi restano nel laboratorio locale.
const campi=(v,nomi)=>Object.fromEntries(nomi.map(k=>[k,v[k]]))
function esempio(data){
  const {giunto,serie,pezzi}=pianoEsploso(data)
  const {d,length}=serie[0]
  return {numero:serie.length,spessore:d,lunghezza:length,bordo:giunto.edge,faccia:giunto.face,
    supporto:pezzi.get(giunto.face).o.role==='side'?'fianco':'divisore'}
}
const perSito=({p,m,taglio,seats,stima,angolo,ritorno},i)=>({
  p:campi(p,['name','w','h','d','base','back','mat','t','plinth']),
  seats,stima,angolo,esempio:esempio({p,m,angolo,seats}),ritorno:ritorno?perSito(ritorno,1):undefined,
  m:{...campi(m,['devices','parts','D','groove','holes','hinges','slides','drawers','byPart','holesByPart']),
    joints:m.joints.map(({edge,face})=>({edge,face})),
    tenons:m.tenons.map(o=>campi(o,['axis','run','d','length','width','center','joint','point']))},
  taglio:i?undefined:{sheets:taglio.sheets.map(({material,t,w,h,items,cuts,offcuts})=>
    ({material,t,w,h,items,cuts:cuts.map(({x,y,length,axis})=>({x,y,length,axis})),offcuts}))}
})
const data=models.map(perSito)
// I tre fogli sono quelli generati dalla webapp per lo stesso fianco.
const selva=models[0],fianco=selva.m.parts.find(o=>o.id===idFianco)
const pagine=panelPages(selva.p,selva.m,fianco)
const mortase=pagine.find(s=>s.groups.length),fori=pagine.find(s=>s.holes),cava=pagine.find(s=>s.routes)
const fila=mortase.groups.find(r=>r.other==='R1.1')
const sheet=selva.taglio.sheets[foglioScelto]
const grezzo=sheet.items.find(item=>item.id===fianco.id)
if(!grezzo||grezzo.rotated||!cava.face.down||!fila?.face||fila.side!=='dx')throw Error('Controlla il riferimento di F1.')
data[0].laboratorio={
  piano:drawing(sheet,{selected:fianco.id}).replaceAll('#e0f2fe','#f6dcc5').replaceAll('#0ea5e9','#b14e2e'),
  tagli:pageSVG(cava),fori:pageSVG(fori),mortase:pageSVG(mortase),fila,gruppi:mortase.groups,
  ordineFori:fori.holes.map(h=>h.id)
}
const piega=models.find(o=>o.angolo)
controllaAngolo(piega)
const bundle=await build({
  absWorkingDir:src,entryPoints:['interazione.js'],target:'es2022',minify:true,format:'iife',
  legalComments:'inline',charset:'utf8',write:false,bundle:true,define:{__PROVE__:String(demo)},
  loader:{'.wasm':'binary','.webp':'dataurl'}
})
const font=await readFile(resolve(repo,'src/fonti/AHNext-normal-lat.woff2'))
const css=(await leggi('stile.css')).replace('url(FONT)','url(data:font/woff2;base64,'+font.toString('base64')+')')
const logo=decorativo(await leggi('../src/marchio-sito.svg'))
const page=(await leggi('index.html'))
  .replace('<!--FAVICON-->',await faviconLinks('sito'))
  .replace('MARCHIO',logo).replace('APPONLINE',app).replace('/*STILE*/',()=>css)
  .replace('MODELLI',()=>JSON.stringify(data).replaceAll('<','\\u003c'))
  .replace('/*BUNDLE*/',()=>bundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
const file=demo?resolve(repo,'.build/regia/prove.html'):resolve(out,'index.html')
await mkdir(dirname(file),{recursive:true})
await writeFile(file,page)
for(const name of sitoIcone)await copyFile(resolve(repo,'src/favicon/sito',name),resolve(dirname(file),name))
if(!demo){
  await mkdir(resolve(out,'viste'),{recursive:true})
  for(const name of await readdir(resolve(src,'risorse/viste'))){
    if(/^[\w-]+\.webp$/.test(name))await copyFile(resolve(src,'risorse/viste',name),resolve(out,'viste',name))
  }
  await mkdir(resolve(out,'guida/viste'),{recursive:true})
  const help=(await readFile(resolve(guida,'Guida.html'),'utf8')).replace('../../Falegnameria/Incastro.html',app)
    .replace('<title>',await faviconLinks('sito','../')+'\n<title>')
  if(/<a\b[^>]*\bdownload\b|\.incastro\.json|data:application\/json|esercizio-[\w.-]+\.png/i.test(help))throw Error('La guida pubblica non deve contenere allegati o disegni scaricabili.')
  const images=new Set(Array.from(help.matchAll(/(?:href|src)="(viste\/[\w.-]+\.png)"/g),m=>m[1]))
  for(const path of images)await copyFile(resolve(guida,path),resolve(out,'guida',path))
  await writeFile(resolve(out,'guida/index.html'),help)
  await copyFile(resolve(repo,'src/fonti/OFL-Atkinson.txt'),resolve(out,'OFL-Atkinson.txt'))
  await copyFile(resolve(repo,'node_modules/three/LICENSE'),resolve(out,'LICENSE-three.txt'))
  console.log(images.size+' immagini della guida, '+models.length+' modelli.')
}
console.log('Incastro · '+file.split('/').slice(-2).join('/')+' · '+(Buffer.byteLength(page)/1048576).toFixed(2)+' MiB')
