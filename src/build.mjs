import {build} from 'esbuild'
import {readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
const path=s=>fileURLToPath(new URL(s,import.meta.url))
const read=s=>readFile(path(s),'utf8')
const {outputFiles}=await build({entryPoints:[path('app.js')],bundle:true,write:false,minify:true,format:'iife',target:'es2022'})
const licenses=await Promise.all([readFile(new URL('../LICENSE',import.meta.resolve('three')),'utf8'),read('../Panelizer-LICENSE.txt')])
const css=(await Promise.all(['stile.css','officina.css','assistente.css','riferimento.css','giunti.css','tavole.css','moduli.css','stampa.css'].map(read))).join('\n')
const html=(await read('pagina.html')).replace('/*STYLE*/',()=>css).replace('/*BUNDLE*/',()=> '/*\n'+licenses.join('\n')+'\n*/\n'+outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script'))
await writeFile(path('../Incastro.html'),html)
