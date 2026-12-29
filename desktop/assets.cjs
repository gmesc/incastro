'use strict'
const {join,extname}=require('node:path')
const {createHash}=require('node:crypto')
const {atomic,folder,readBounded}=require('./disk.cjs')
const digest=b=>createHash('sha256').update(b).digest('hex')
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8','.json':'application/json','.wasm':'application/wasm','.bin':'application/octet-stream','.webp':'image/webp'}

async function installAssets(home,bundle){
  const source=await readBounded(join(bundle,'manifest.json'),1024*1024)
  const {product,version,edition,assets}=JSON.parse(source.toString())
  if(product!=='Incastro'||edition!=='web'||!/^\d+\.\d+\.\d+$/.test(version)||!assets?.['index.html'])
    throw Error('Distribuzione non valida.')
  const id=version+'-'+digest(source).slice(0,16)
  const root=await folder(home,'Risorse',id)
  await folder(root,'assets')
  const files=new Map(Object.entries(assets))
  async function verified(key){
    const meta=files.get(key)
    const path=join(root,key)
    const valid=b=>b&&b.length===meta.bytes&&digest(b)===meta.sha256
    const local=await readBounded(path,meta.bytes).catch(()=>null)
    if(valid(local))return local
    const clean=await readBounded(join(bundle,key),meta.bytes).catch(()=>null)
    if(!valid(clean))throw Error('Verifica di integrità fallita. Ripristina l’applicazione.')
    await atomic(path,clean)
    return clean
  }
  for(const [key,meta] of files){
    if(key!=='index.html'&&!/^assets\/[a-z0-9-]+\.[0-9a-f]{16}\.(js|json|wasm|bin|webp|css)$/.test(key)||
      !Number.isSafeInteger(meta.bytes)||meta.bytes<1||meta.bytes>32*1024*1024||
      !/^[a-f0-9]{64}$/.test(meta.sha256))throw Error('Elenco risorse non valido.')
    await verified(key)
  }
  const manifest=join(root,'manifest.json')
  const current=await readBounded(manifest,source.length).catch(()=>null)
  if(!current?.equals(source))await atomic(manifest,source)

  async function respond(url){
    const key=url.startsWith('incastro://app/')?url.slice('incastro://app/'.length):''
    if(!files.has(key))return new Response(null,{status:404})
    try{
      const bytes=await verified(key)
      return new Response(bytes,{headers:{'Content-Type':types[extname(key)],
        'X-Content-Type-Options':'nosniff','Cache-Control':'no-store',
        'Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin'}})
    }catch{return new Response(null,{status:500})}
  }
  return {respond,folder:root}
}

module.exports={installAssets}
