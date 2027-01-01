// Modelli sintetici ricostruibili. Nessuna mesh o informazione dell'utente.
import {interiorExample,stackedExample,contentsExample,openerExample} from './esempi-quote.mjs'
import {writeDetails} from './esempi-dettagli.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import {volumeProject,tableProject,newProject as create,design,dominoExample,hardwareExample,concealedExample,insetExample} from './mobile.js'
import {storico} from './finiture.js'
import {toolExamples,toolFile} from './utensili.js'
import {mitreOptions} from './coste.js'
import {setHanging} from './sospensioni.js'
import {setSupport} from './rinforzi.js'
import {mixedExample} from './scelta-spazi.js'
import {mortiseRows} from './scheda.js'
import {exportOBJ,encodeCSV} from './scambio.js'
import {kitchenExample,assemble,batchDrawings} from './cucina.js'
import {strips,drillStrips,standaloneStrips} from './riscontri.js'
import {drawingBook,standaloneDrawings} from './tavole.js'
import {genericCatalog,wallCatalog} from './catalogo.js'
import {hardwareRows} from './ferramenta.js'
import {bores} from '../test/campione.js'
import {kitExamples} from './esempi-kit.mjs'
import {mixedWardrobe,openBookcase,largeWardrobe} from './scelta-mobile.js'
import {sideboardExample,backComparison,frontExample} from './esempi-schiena.js'

// Esempi documentati da file: materiale storico dichiarato, così i file non cambiano.
const newProject=k=>create(k,{},storico)
const dir=new URL('../Esempi/',import.meta.url)
await mkdir(dir,{recursive:true})
const write=(name,data)=>writeFile(new URL(name,dir),data,'utf8')
await kitExamples(write)
await writeDetails(write)
for(const file of [interiorExample(),stackedExample(),contentsExample(),openerExample(),sideboardExample(),backComparison(),frontExample(),mixedWardrobe(),openBookcase(),largeWardrobe()])await write(file.name+(file.modules?'.cucina':'')+'.incastro.json',JSON.stringify(file,null,2)+'\n')
const mixed=mixedExample()
await write(mixed.name+'.incastro.json',JSON.stringify(mixed,null,2)+'\n')
await write('Profili generici.ferramenta.json',genericCatalog()+'\n')
await write('Profili pensili.ferramenta.json',wallCatalog()+'\n')
const libreria={...newProject(),backMode:'groove',bottomFit:'cover'}
await write('Libreria con scanalature.obj',exportOBJ(design(libreria)))
await write('Giunto con asole.obj',bores(6.5))
const studio={...newProject(4),name:'Ripiani lunghi',w:1180,h:1420,d:365,t:20,back:6}
studio.bays[0].n=3
studio.load.kg=24
studio.estimate.split=true
await write('Ripiani lunghi.incastro.json',JSON.stringify(studio,null,2)+'\n')

const giunti=dominoExample()
await write('Libreria DOMINO.incastro.json',JSON.stringify(giunti,null,2)+'\n')
const assemblato=design(giunti)
await write('Libreria DOMINO.obj',exportOBJ(assemblato,'assembly'))
await write('Tracciatura DOMINO.csv',encodeCSV(mortiseRows(giunti,assemblato)))
await write('Tavole libreria.html',standaloneDrawings(giunti,drawingBook(giunti,assemblato)))
await write('Riscontri F1.html',standaloneStrips(giunti,strips(giunti,assemblato,assemblato.parts[0])))
const cucina=kitchenExample()
await write('Cucina lineare.cucina.incastro.json',JSON.stringify(cucina,null,2)+'\n')
await write('Tavole cucina.html',standaloneDrawings(cucina,batchDrawings(assemble(cucina))))

const madia=hardwareExample(),mobile=design(madia)
await write('Madia con cassetti e ante.incastro.json',JSON.stringify(madia,null,2)+'\n')
await write('Madia con cassetti e ante.obj',exportOBJ(mobile,'assembly'))
await write('Tavole madia.html',standaloneDrawings(madia,drawingBook(madia,mobile)))
await write('Forature madia.csv',encodeCSV(hardwareRows(mobile)))
await write('Riscontri anta A2.2.html',standaloneStrips(madia,drillStrips(madia,mobile,mobile.parts.find(o=>o.id==='A2.2'))))

const interna=insetExample(),modello=design(interna)
if(modello.hardwareIssues.length||modello.issues.length)throw Error([...modello.hardwareIssues,...modello.issues].join(' '))
await write('Profili a filo.ferramenta.json',genericCatalog(true)+'\n')
await write('Madia a filo.incastro.json',JSON.stringify(interna,null,2)+'\n')
await write('Tavole madia a filo.html',standaloneDrawings(interna,drawingBook(interna,modello)))

const terra={...interna,name:'Madia con fianchi a terra',floorSides:true},aTerra=design(terra)
if(aTerra.hardwareIssues.length||aTerra.issues.length)throw Error([...aTerra.hardwareIssues,...aTerra.issues].join(' '))
await write('Madia con fianchi a terra.incastro.json',JSON.stringify(terra,null,2)+'\n')
await write('Tavole madia con fianchi a terra.html',standaloneDrawings(terra,drawingBook(terra,aTerra)))

const rinforzata={...terra,name:'Madia con supporti interni'}
setSupport(rinforzata,'mode','dividers')
const pensile={...newProject(2),name:'Pensile con scassi S1'}
setHanging(pensile,'mode','rail')
Object.assign(pensile.hanging,{
  plateHoles:[[26,45],[40,61],[26,77]],plateD:5,plateDepth:11,
  cutW:40,cutH:65,cutSide:12,cutTop:18,railHeight:38,railDepth:11,railTop:66,railD:6
})
for(const p of [rinforzata,pensile,...['cleat','rail'].map(mode=>{
  const q=newProject(2)
  q.name=mode==='cleat'?'Pensile French cleat':'Pensile con binario metallico'
  setHanging(q,'mode',mode)
  return q
})]){
  const m=design(p)
  if(m.hardwareIssues.length||m.issues.length)throw Error([...m.hardwareIssues,...m.issues].join(' '))
  if(p===pensile)await write('Forature pensile.csv',encodeCSV(hardwareRows(m)))
  await write(p.name+'.incastro.json',JSON.stringify(p,null,2)+'\n')
  await write('Tavole '+p.name+'.html',standaloneDrawings(p,drawingBook(p,m)))
}

const hidden=concealedExample(),drawerModel=design(hidden)
if(drawerModel.hardwareIssues.length)throw Error(drawerModel.hardwareIssues.join(' '))
await write('Cassettiera con guide a scomparsa.incastro.json',JSON.stringify(hidden,null,2)+'\n')
await write('Tavole guide a scomparsa.html',standaloneDrawings(hidden,drawingBook(hidden,drawerModel,'hardware')))
await write('Ferramenta guide a scomparsa.csv',encodeCSV(hardwareRows(drawerModel)))

// Esempi di geometria e di importazione. I parametri macchina e di
// movimento stagionale vanno misurati sul banco e sulla ferramenta reale.
const contenitore=volumeProject(newProject(),6,'top',true,storico)
contenitore.name='Contenitore con coperchio'
contenitore.mitres=['F1:V1','F1:V2','F2:V1','F2:V2','CO:fronte']
const tavolo=tableProject(newProject(),'scatola',storico)
tavolo.name='Tavolo in massello'
Object.assign(tavolo.table,{top:'solid',wood:'noce',joining:'lamella',fixing:'otto',feet:true})
tavolo.mitres=mitreOptions(tavolo).map(o=>o.key)
const zoccolo={...newProject(),name:'Zoccolo con DOMINO',baseToBottom:true,mitres:['C1:F1','C1:F2']}
for(const project of [contenitore,tavolo,zoccolo]){
  const m=design(project)
  if(m.issues.length||m.hardwareIssues.length||m.alerts.length)throw Error([...m.issues,...m.hardwareIssues,...m.alerts].join(' '))
  await write(project.name+'.incastro.json',JSON.stringify(project,null,2)+'\n')
  await write('Tavole '+project.name+'.html',standaloneDrawings(project,drawingBook(project,m)))
}
await write('Esempio utensili.json',toolFile(toolExamples)+'\n')
await write('Esempio utensili.csv','tipo;nome;corsa;diametro\nbinario;Guida esempio;1250;\nfresa;Fresa esempio;;6\n')
