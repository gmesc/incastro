import {samplePage} from './importazione.mjs'
import {mkdtemp,copyFile,readFile,readdir,writeFile} from 'node:fs/promises'
import {newProject} from './storico.js'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'

const temp=await mkdtemp(join(tmpdir(),'incastro-mac-'))
const q={...newProject(4),w:620,h:310,t:18,method:'none',topFit:'cover',bottomFit:'cover'}
q.bays[0].n=0
const shelves={format:'incastro-cucina',version:2,fastening:'d8',sharedPanels:{fullTop:true},name:'Prova · libreria',level:1440,
  modules:[0,292].map(rise=>({type:'custom',q,space:0,rise}))}
const original=JSON.stringify(shelves)
const source=join(temp,'Libreria.cucina.incastro.json')
await writeFile(source,original)
const exe=resolve('.build/mac-qa/Incastro.app/Contents/MacOS/Incastro')
const result=spawnSync(exe,[],{env:{...process.env,INCASTRO_QA_PROFILE:temp},input:await samplePage(),stdio:['pipe','inherit','inherit'],timeout:process.env.INCASTRO_QA_BACKGROUND==='1'?195000:75000})
if(result.signal)console.log('Segnale di uscita',result.signal)
assert.equal(result.status,0)
const [version]=await readdir(join(temp,'Risorse'))
assert.deepEqual(await readFile(join(temp,'Risorse',version,'manifest.json')),await readFile('dist/web/manifest.json'))
const file=JSON.parse(await readFile(join(temp,'Progetti/Mobile.incastro.json')))
assert.match(file.name,/Madia/)
const composition=JSON.parse(await readFile(join(temp,'Progetti/Cucina.cucina.incastro.json')))
assert.deepEqual(JSON.parse(await readFile(join(temp,'Cataloghi/Schemi-giunti.json'))),[{name:'Libreria',layout:'DSD'}])
assert.equal(composition.name,shelves.name)
assert.equal(composition.version,2)
assert.deepEqual(composition.sharedPanels,shelves.sharedPanels)
assert.equal(composition.fastening,'domino')
assert.deepEqual(Object.values(composition.fastenerOverrides),['domino','m6'])
assert.deepEqual(composition.modules.map(u=>u.joinId),[1,2])
assert.equal(composition.modules[0].q.backMode,'dominoInner')
assert.equal(composition.modules[0].q.backInset,5)
assert.equal(await readFile(source,'utf8'),original)
const project=JSON.parse(await readFile(join(temp,'Progetto.incastro.json')))
assert.equal(project.name,'Madia con frontale alto')
assert.deepEqual(project.bays[1].drawers.covers,[[0,1]])
const png=await readFile(join(temp,'Export.png'))
assert.equal(png.readUInt32BE(16),640)
assert.equal(png.readUInt32BE(20),480)
await copyFile(join(temp,'test.png'),'.build/mac-nativo.png')
console.log('Archivio locale, risorse e render nativo su WebKit ✓')
