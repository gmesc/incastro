// Modelli sintetici ricostruibili. Nessuna mesh o informazione dell'utente.
import {mkdir,writeFile} from 'node:fs/promises'
import {newProject,design,dominoExample} from './mobile.js'
import {mortiseRows} from './scheda.js'
import {exportOBJ,encodeCSV} from './scambio.js'
import {kitchenExample,assemble,batchDrawings} from './cucina.js'
import {strips,standaloneStrips} from './riscontri.js'
import {drawingBook,standaloneDrawings} from './tavole.js'
import {bores} from '../test/campione.js'

const dir=new URL('../Esempi/',import.meta.url)
await mkdir(dir,{recursive:true})
const write=(name,data)=>writeFile(new URL(name,dir),data,'utf8')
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
