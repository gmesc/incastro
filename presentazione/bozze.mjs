import {mkdir,readFile,writeFile,cp,copyFile} from 'node:fs/promises'
import {dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import {scene,mobili} from './regia.js'
import {decorativo,faviconLinks} from '../scripts/favicon-links.mjs'
import {modelli} from './modelli.mjs'
const src=dirname(fileURLToPath(import.meta.url))
const out=resolve(src,'../../Anteprime Incastro 2.0/Presentazione 02')
const font=(await readFile(resolve(src,'../src/fonti/AHNext-normal-lat.woff2'))).toString('base64')
const logo=decorativo(await readFile(resolve(src,'../src/marchio-sito.svg'),'utf8'))
await mkdir(out,{recursive:true})
await cp(resolve(src,'../dist/presentazione-02'),resolve(out,'Sito'),{recursive:true})
await copyFile(resolve(src,'risorse/selva.webp'),resolve(out,'Selva 300.webp'))
await copyFile(resolve(src,'risorse/materiali.webp'),resolve(out,'Dettaglio.webp'))
const note=[
  'La camera passa dalla vista di tre quarti al prospetto. L’apertura B parte invece dal soggiorno.',
  'La venatura si ritira. Le quote complessive lasciano spazio alle cinque larghezze utili.',
  'Avvicinamento all’asola. Il render del motore C++ si sovrappone alla vista 3D con la stessa focale.',
  'Il cassetto superiore si muove verso la camera. La guida si estende in due tempi.',
  'La camera arretra. Le ante ruotano in successione, poi si vede la corsa di entrambi i cassetti.',
  'Il disegno quotato lascia i centri di foratura su anta e fianco. Entra la cerniera completa con quattro viti sulla basetta.',
  'I DOMINO entrano in R1.2, poi il fianco F1 si chiude. La vista a raggi X mostra i 20 mm di presa per lato.',
  'L’inquadratura si allarga fino a mostrare l’esploso di tutta la libreria.',
  'Ogni pannello ruota e raggiunge la propria posizione sul foglio di materiale.',
  'Dal primo foglio di betulla passa a F1. La tavola diventa un pannello sul banco. La riga evidenziata segue la fresa lungo la schiena S1, poi il trapano sugli otto prefori delle due basette.',
  'La fila G13 passa dalla carta al fianco. La DF 500 entra tre volte a 20 mm. La sezione segue la fresa e la vista finale riassume le quattro file.',
  'Il fianco F1 resta evidenziato mentre ripiani, schiene e divisori tornano in posizione.',
  'Fondo, cielo e fianchi chiudono la scocca. Lo zoccolo sale a filo del mobile.',
  'I cassetti rientrano nelle guide e le ante ruotano fino alla chiusura.',
  'La stanza si compone intorno alla libreria, che resta ferma. Entrano luce, libri, ceramiche e arredi.',
  'Il soggiorno sfuma. Accanto a Selva compaiono la madia, la colonna, l’isola Riva e la libreria angolare Piega. La parete è liscia. L’esploso mostra pannelli, DOMINO e ferramenta con dettagli separati per cerniere e guide.'
]
const page=(await readFile(resolve(src,'tavola.html'),'utf8')).replace('<!--FAVICON-->',await faviconLinks('sito','Sito/'))
const models=modelli().map(({p,angolo,m},i)=>{
  const {w,h,d}=angolo||p
  return {name:angolo?.nome||p.name.split(' · ')[0],tipo:angolo?.tipo||p.name.split(' · ')[1],
    src:'modello-'+(i+1),slug:mobili[i],
    size:[w,h,d].join(' × '),angolo:!!angolo,guida:m.slides.length>0}
})
const js=(await build({absWorkingDir:src,entryPoints:['appunti.js'],target:'es2022',bundle:true,
  minify:true,format:'iife',write:false,charset:'utf8'})).outputFiles[0].text
const data={scenes:scene.map((s,i)=>({...s,nota:note[i]})),models}
await writeFile(resolve(out,'Regia.html'),page.replace('/*SCRIPT*/',()=>'const DATISCENE='+JSON.stringify(data).replaceAll('<','\\u003c')+';'+js).replace('MARCHIO',logo).replace('FONTBASE64',font))
console.log('Pronta la tavola di revisione locale con '+data.scenes.length+' scene e '+models.length+' modelli.')
