import {test} from 'node:test'
import assert from 'node:assert/strict'
import {catalogues} from '../scripts/catalogues.mjs'
import {readShop} from '../src/shop-dati.js'
import {mkdtemp,writeFile,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'

test('La distribuzione contiene legno e ferramenta, senza dati della postazione',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'incastro-prova-shop-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const personal=join(dir,'Shop.json')
  await writeFile(personal,JSON.stringify([{id:'PERSONALE',nome_modello:'Piastra del banco'}]))
  const stock=readShop(await catalogues({personal}))
  assert.ok(stock.filter(x=>x.kind==='board').length>=20)
  assert.ok(stock.some(x=>x.kind==='hinge')&&stock.some(x=>x.kind==='guide')&&stock.some(x=>x.kind==='woodScrew'))
  assert.ok(!stock.some(x=>x.id==='PERSONALE'))
  assert.equal(readShop(await catalogues({personal,local:true})).length,stock.length+1)
  assert.deepEqual(await catalogues({empty:true}),[])
})

import {buildEdition} from '../scripts/edition.mjs'
import {createHash} from 'node:crypto'
test('Host statico · index piccolo, risorse locali con impronta e nessun codice OCR nel documento',async()=>{
  const {files}=await buildEdition({format:'web'})
  const index=files.get('index.html').toString()
  assert.ok(Buffer.byteLength(index)<400000)
  assert.ok(!index.includes('TesseractCore'))
  const link=index.match(/<link rel="stylesheet" href="(assets\/stile\.[a-f0-9]{16}\.css)" integrity="([^"]+)">/)
  assert.ok(link)
  const style=files.get(link[1])
  assert.match(style.toString(),/\.direct-quote/)
  assert.equal(link[2],'sha256-'+createHash('sha256').update(style).digest('base64'))
  const scripts=index.match(/script-src ([^;]+)/)[1]
  assert.doesNotMatch(scripts,/'unsafe-inline'|'unsafe-eval'/)
  for(const name of ['shop-seed','ocr-worker','ocr-ita','pdf-modules','kernel']){
    const match=index.match(new RegExp('id="'+name+'" data-src="([^"]+)" data-integrity="([^"]+)"'))
    assert.ok(match,name)
    assert.equal(match[2],'sha256-'+createHash('sha256').update(files.get(match[1])).digest('base64'))
  }
  assert.equal([...files.keys()].filter(x=>x.endsWith('.webp')).length,5)
})
