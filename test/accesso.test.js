import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildEdition} from '../scripts/edition.mjs'
import {sri} from '../scripts/resources.mjs'

const bundle=files=>[...files].find(([key])=>key.startsWith('assets/incastro.'))[1].toString()
test('Accesso al sito · solo la build per sessioni usa credenziali per le risorse interne',async()=>{
  const plain=await buildEdition({format:'web'})
  const hosted=await buildEdition({format:'web',session:true})
  const js=bundle(hosted.files)
  assert.match(js,/credentials:"same-origin"/)
  assert.match(js,/\/esci/)
  assert.match(js,/\/sessione/)
  assert.ok(hosted.files.get('index.html').toString().includes(sri(js)))
  assert.match(bundle(plain.files),/credentials:"omit"/)
  assert.doesNotMatch(bundle(plain.files),/\/sessione/)
  assert.equal(hosted.files.size,plain.files.size)
  for(const [name,file] of plain.files)if(!/^(manifest.json|index.html|assets\/incastro\.)/.test(name))
    assert.ok(file.equals(hosted.files.get(name)),name)
})

test('La build con login esclude configurazioni personali e portatili',async()=>{
  for(const options of [{},{format:'lite'},{format:'web',local:true},{format:'web',empty:true}]){
    await assert.rejects(buildEdition({session:true,...options}),/accesso/i)
  }
})
