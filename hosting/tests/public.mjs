// Collaudo dopo l'aggiornamento. Nessuna password o sessione preesistente.
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
const origin='https://incastro.insegnai.ch'
const local=path=>readFile(new URL('../../.build/sito-protetto/'+path,import.meta.url))
async function read(url){
  const result=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(12000)})
  return {headers:result.headers,status:result.status,data:Buffer.from(await result.arrayBuffer())}
}
async function verify(){
  const redirect=await read('http://incastro.insegnai.ch/')
  assert.ok([301,302,307,308].includes(redirect.status)&&redirect.headers.get('location')===origin+'/')
  const home=await read(origin+'/')
  assert.ok(home.status===200&&home.data.equals(await local('site/index.html')))
  assert.equal(home.headers.get('set-cookie'),null)
  assert.ok(home.data.includes('href="'+origin+'/app"'))
  const files=await readdir(new URL('../../.build/sito-protetto/site/',import.meta.url),{recursive:true})
  const publicFiles=files.filter(name=>name.includes('.'))
  for(let i=0;i<publicFiles.length;i+=4){
    await Promise.all(publicFiles.slice(i,i+4).map(async name=>{
      const file=await read(origin+'/'+name)
      assert.ok(file.status===200&&file.data.equals(await local('site/'+name)))
    }))
  }
  const mcp=await read(origin+'/mcp')
  assert.ok(mcp.status===401&&mcp.headers.get('set-cookie')===null)
  assert.equal((await fetch(origin+'/bozza',{method:'POST',redirect:'error'})).status,401)
  const page=await read(origin+'/app')
  assert.ok(page.status===200&&page.data.includes('Accedi a Incastro')&&!page.data.includes('__CSRF__'))
  assert.ok(page.headers.get('cache-control')?.includes('no-store'))
  for(const asset of ['accesso.css','accesso.js','madia.webp','marchio.svg','carattere.woff2']){
    const online=await read(origin+'/'+asset)
    assert.ok(online.status===200&&online.data.equals(await local('login/'+asset)))
  }
  const {assets}=JSON.parse(await local('app/manifest.json'))
  const sample=['manifest.json','sessione',...['.wasm','.js','.json','.webp','.bin','.css'].map(ext=>Object.keys(assets).find(k=>k.endsWith(ext)))]
  for(const path of sample){
    assert.ok(path)
    const res=await read(origin+'/'+path)
    assert.ok(res.status===401&&res.data.length===0)
  }
}
try{
  await verify()
  console.log('HTTPS, presentazione, guida, modulo di accesso e risorse riservate verificati.')
}catch{
  console.error('Controllo pubblico non concluso.')
  process.exitCode=1
}
