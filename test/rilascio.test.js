import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,rm,writeFile,symlink} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {buildReport,checkFiles} from '../scripts/report.mjs'

test('Rapporto · dimensione HTML, impronta e crescita rispetto alla versione stabile',()=>{
  const files=new Map([['index.html',Buffer.alloc(1100)],['assets/dati.json',Buffer.alloc(500)]])
  const distribution={files,entry:'index.html',manifest:{version:'2.0.0',edition:'web'}}
  const result=buildReport(distribution,{bytes:1400})
  assert.equal(result.files,2)
  assert.equal(result.bytes,1600)
  assert.equal(result.entryBytes,1100)
  assert.equal(result.warnings.length,1)
  assert.match(result.sha256,/^[0-9a-f]{64}$/)
  const original=result.sha256
  files.get('assets/dati.json')[0]=5
  assert.notEqual(buildReport(distribution).sha256,original)
  assert.equal(buildReport(distribution).warnings.length,0)
  assert.equal(buildReport({...distribution,files:new Map([['index.html',Buffer.alloc(25000001)]])}).warnings.length,1)
})

test('Confronto · file alterati, mancanti, imprevisti e collegamenti fanno fallire la verifica',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'incastro-sito-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const files=new Map([['index.html',Buffer.from('ok')],['assets/dati.json',Buffer.from('[]')]])
  await mkdir(join(dir,'assets'))
  await writeFile(join(dir,'index.html'),'ok')
  await assert.rejects(checkFiles(dir,files))
  await writeFile(join(dir,'assets/dati.json'),'{}')
  await assert.rejects(checkFiles(dir,files))
  await writeFile(join(dir,'assets/dati.json'),'[]')
  await checkFiles(dir,files)
  await writeFile(join(dir,'altro.txt'),'dato')
  await assert.rejects(checkFiles(dir,files))
  if(process.platform==='win32')return
  await rm(join(dir,'altro.txt'))
  await rm(join(dir,'assets/dati.json'))
  await symlink('../index.html',join(dir,'assets/dati.json'))
  await assert.rejects(checkFiles(dir,files),/collegamento/i)
})
