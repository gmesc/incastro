import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,writeFile,symlink,mkdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {installAssets} from '../desktop/assets.cjs'
import {documents} from '../desktop/documents.cjs'

async function profile(){
  const home=await mkdtemp(join(tmpdir(),'incastro-fs-'))
  const bundle=join(home,'web')
  await mkdir(bundle)
  const data='<!doctype html><title>Incastro</title>'
  const assets={'index.html':{bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')}}
  await writeFile(join(bundle,'manifest.json'),JSON.stringify({product:'Incastro',edition:'web',version:'2.0.0',assets}))
  await writeFile(join(bundle,'index.html'),data)
  return {home,bundle,data}
}

test('Desktop · la copia verificata sul disco si autoripara e il protocollo serve solo i file in elenco',async()=>{
  const {home,bundle,data}=await profile()
  const assets=await installAssets(home,bundle)
  const file=join(assets.folder,'index.html')
  await writeFile(file,'copia danneggiata')
  assert.equal(await (await assets.respond('incastro://app/index.html')).text(),data)
  assert.equal(await readFile(file,'utf8'),data)
  for(const url of ['incastro://altri/index.html','file:///index.html','incastro://app/../secret','incastro://app/%2e%2e%2fsecret','incastro://app/secret','incastro://app/index.html?x=y','incastro://a@app/index.html']){
    assert.equal((await assets.respond(url)).status,404)
  }
  await writeFile(file,'eliminato')
  await writeFile(join(bundle,'index.html'),'codice alterato')
  await assert.rejects(installAssets(home,bundle),/integrità/)
})

test('Desktop · serve il foglio di stile verificato con il tipo CSS',async()=>{
  const {home,bundle}=await profile()
  const css='.prova{display:grid}'
  const sha256=createHash('sha256').update(css).digest('hex')
  const name='assets/stile.'+sha256.slice(0,16)+'.css'
  const manifest=join(bundle,'manifest.json')
  const data=JSON.parse(await readFile(manifest,'utf8'))
  data.assets[name]={bytes:css.length,sha256}
  await mkdir(join(bundle,'assets'))
  await writeFile(join(bundle,name),css)
  await writeFile(manifest,JSON.stringify(data))
  const {respond}=await installAssets(home,bundle)
  const response=await respond('incastro://app/'+name)
  assert.equal(response.headers.get('Content-Type'),'text/css; charset=utf-8')
  assert.equal(await response.text(),css)
  assert.equal((await respond('incastro://app/assets/stile.css')).status,404)
})

test('Desktop · rifiuta la deviazione dei percorsi con collegamenti simbolici',async()=>{
  const {home,bundle}=await profile()
  await symlink(bundle,join(home,'Risorse'),'dir')
  await assert.rejects(installAssets(home,bundle))
  await symlink(bundle,join(home,'Progetti'),'dir')
  const docs=documents(home)
  await assert.rejects(docs.save('incastro.progetto.v1','{}'))
})

test('Desktop · scritture asincrone ordinate, copia precedente e ripresa del dato più recente',async()=>{
  const {home}=await profile()
  const docs=documents(home),key='incastro.progetto.v1'
  const writes=[1,2,3].map(i=>docs.save(key,JSON.stringify({version:1,n:i})))
  await Promise.all(writes)
  await docs.flush()
  const saved=await documents(home).load()
  assert.equal(JSON.parse(saved[key]).n,3)
  const file=join(home,'Progetti','Mobile.incastro.json')
  assert.equal(JSON.parse(await readFile(file,'utf8')).n,3)
  assert.equal(JSON.parse(await readFile(file+'.precedente','utf8')).n,2)
  await writeFile(file,'{')
  assert.equal(JSON.parse((await docs.load())[key]).n,2)
  for(const text of ['{','1','null','[]','"abc"'])await assert.rejects(docs.save(key,text))
  await assert.rejects(docs.save('../arbitrario','{}'))
  await assert.rejects(docs.save(key,'x'.repeat(3000000)))
  await docs.save('incastro.shop.v1','[{"id":"rovere"}]')
  assert.equal(JSON.parse(await readFile(join(home,'Cataloghi','Shop.json'),'utf8'))[0].id,'rovere')
})


test('Desktop · archivia anche il documento illeggibile quando riprende dal precedente',async()=>{
  const {home}=await profile()
  const docs=documents(home),key='incastro.progetto.v1'
  const file=join(home,'Progetti','Mobile.incastro.json')
  await docs.save(key,'{"n":1}')
  await docs.save(key,'{"n":2}')
  await writeFile(file,'{"n":')
  assert.equal((await docs.load())[key],'{"n":1}')
  await docs.save(key,'{"n":3}')
  assert.equal(await readFile(file+'.danneggiato','utf8'),'{"n":')
  assert.equal(await readFile(file+'.precedente','utf8'),'{"n":1}')
  assert.equal(await readFile(file,'utf8'),'{"n":3}')
})
