// Collaudo dopo l'aggiornamento. Nessuna password o sessione preesistente.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const origin='https://incastro.insegnai.ch'
const local=path=>readFile(new URL('../../.build/sito-protetto/'+path,import.meta.url))
async function read(url){
  const result=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(12000)})
  return {headers:result.headers,status:result.status,data:Buffer.from(await result.arrayBuffer())}
}
async function verify(){
  const redirect=await read('http://incastro.insegnai.ch/')
  assert.ok([301,302,307,308].includes(redirect.status)&&redirect.headers.get('location')===origin+'/')
  const page=await read(origin+'/')
  assert.ok(page.status===200&&page.data.includes('Accedi a Incastro')&&!page.data.includes('__CSRF__'))
  assert.ok(page.headers.get('cache-control')?.includes('no-store'))
  for(const asset of ['accesso.css','accesso.js','madia.webp','marchio.svg','carattere.woff2']){
    const online=await read(origin+'/'+asset)
    assert.ok(online.status===200&&online.data.equals(await local('login/'+asset)))
  }
  const {assets}=JSON.parse(await local('app/manifest.json'))
  const sample=['manifest.json','sessione',...['.wasm','.js','.json','.webp','.bin'].map(ext=>Object.keys(assets).find(k=>k.endsWith(ext)))]
  for(const path of sample){
    assert.ok(path)
    const res=await read(origin+'/'+path)
    assert.ok(res.status===401&&res.data.length===0)
  }
}
try{
  await verify()
  console.log('HTTPS, modulo di accesso e risorse riservate verificati.')
}catch{
  console.error('Controllo pubblico non concluso.')
  process.exitCode=1
}
