import {samplePage} from './importazione.mjs'
import {mkdtemp,copyFile,readFile,readdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'

const temp=await mkdtemp(join(tmpdir(),'incastro-mac-'))
const exe=resolve('.build/mac-qa/Incastro.app/Contents/MacOS/Incastro')
const result=spawnSync(exe,[],{env:{...process.env,INCASTRO_QA_PROFILE:temp},input:await samplePage(),stdio:['pipe','inherit','inherit'],timeout:75000})
if(result.signal)console.log('Segnale di uscita',result.signal)
assert.equal(result.status,0)
const [version]=await readdir(join(temp,'Risorse'))
assert.deepEqual(await readFile(join(temp,'Risorse',version,'manifest.json')),await readFile('dist/web/manifest.json'))
const file=JSON.parse(await readFile(join(temp,'Progetti/Mobile.incastro.json')))
assert.match(file.name,/Madia/)
const project=JSON.parse(await readFile(join(temp,'Progetto.incastro.json')))
assert.equal(project.name,'Madia con frontale alto')
assert.deepEqual(project.bays[1].drawers.covers,[[0,1]])
const png=await readFile(join(temp,'Export.png'))
assert.equal(png.readUInt32BE(16),640)
assert.equal(png.readUInt32BE(20),480)
await copyFile(join(temp,'test.png'),'.build/mac-nativo.png')
console.log('Archivio locale, risorse e render nativo su WebKit ✓')
