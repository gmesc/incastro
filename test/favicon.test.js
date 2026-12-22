import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {buildEdition} from '../scripts/edition.mjs'
import {faviconLinks} from '../scripts/favicon-links.mjs'

const leggi=(tipo,nome)=>readFile(new URL('../src/favicon/'+tipo+'/'+nome,import.meta.url))
const png=Buffer.from('89504e470d0a1a0a','hex')
const telaio='#1f2937'
const palette={sito:[telaio,'#fbf2dc','#a8c5a0'],webapp:[telaio,'#f5fbff','#29b6f0']}
const colori=svg=>[...svg.matchAll(/fill="(#[a-f0-9]{6})"/ig)].map(m=>m[1].toLowerCase())
const marchio=tipo=>readFile(new URL('../src/'+(tipo==='sito'?'marchio-sito':'marchio')+'.svg',import.meta.url),'utf8')
test('Marchio · telaio grey-800 e geometrie identiche, cambiano soltanto i quattro vani',async()=>{
  const [sito,app]=await Promise.all(['sito','webapp'].map(marchio))
  assert.deepEqual(colori(sito),palette.sito)
  assert.deepEqual(colori(app),palette.webapp)
  assert.equal(sito.replace(/#[0-9a-f]{6}/ig,'#'),app.replace(/#[0-9a-f]{6}/ig,'#'))
})
for(const tipo of ['sito','webapp']){
  test('Favicon · '+tipo+' · 16, 32 e 48 pixel e icona per la schermata Home',async()=>{
    const svg=(await leggi(tipo,'favicon.svg')).toString()
    assert.match(svg,/viewBox="0 0 16 16"/)
    assert.deepEqual(colori(svg),palette[tipo])
    assert.doesNotMatch(svg,/script|<image|<foreignObject|href|url\(/i)
    const ico=await leggi(tipo,'favicon.ico')
    assert.equal(ico.subarray(0,6).toString('hex'),'000001000300')
    let start=54
    for(const [i,n] of [16,32,48,180].entries()){
      const bytes=await leggi(tipo,n===180?'apple-touch-icon.png':'favicon-'+n+'.png')
      assert.deepEqual(bytes.subarray(0,8),png)
      assert.equal(bytes.readUInt32BE(16),n)
      assert.equal(bytes.readUInt32BE(20),n)
      if(n===180)continue
      const off=6+i*16
      assert.equal(ico[off],n)
      assert.equal(ico[off+1],n)
      assert.equal(ico.readUInt16LE(off+6),32)
      const size=40+n*n*4+4*n*Math.ceil(n/32)
      assert.equal(ico.readUInt32LE(off+8),size)
      assert.equal(ico.readUInt32LE(off+12),start)
      assert.equal(ico.readUInt32LE(start),40)
      assert.equal(ico.readUInt32LE(start+4),n)
      assert.equal(ico.readUInt32LE(start+8),n*2)
      assert.equal(ico.readUInt16LE(start+14),32)
      assert.equal(ico.readUInt32LE(start+16),0)
      const pixel=(x,y)=>ico.readUInt32LE(start+40+4*((n-1-y)*n+x))
      const scala=n/16
      assert.equal(pixel(4*scala,3*scala),tipo==='sito'?0xfffbf2dc:0xfff5fbff)
      assert.equal(pixel(12*scala,9*scala),tipo==='sito'?0xffa8c5a0:0xff29b6f0)
      for(const [x,y] of [[1,8],[10,4],[6,10],[13,6],[14,9],[3,15]]){
        assert.equal(pixel(x*scala,y*scala),0xff1f2937,'Telaio e ripiani a '+n+' px')
      }
      assert.equal(pixel(4*scala,12*scala),pixel(4*scala,3*scala))
      assert.equal(pixel(12*scala,3*scala),pixel(12*scala,9*scala))
      start+=size
    }
    assert.equal(start,ico.length)
  })
}
test('Favicon · le edizioni dell’app incorporano lo stesso disegno e non richiedono rete',async()=>{
  const links=await faviconLinks('webapp')
  for(const [mime,name] of [['image/png','favicon-32.png'],['image/svg+xml','favicon.svg'],['image/png','apple-touch-icon.png']]){
    const bytes=await leggi('webapp',name)
    const href=mime==='image/png'?'data:image/png;base64,'+bytes.toString('base64'):'data:image/svg+xml,'+encodeURIComponent(bytes.toString().trim())
    assert.ok(links.includes('href="'+href+'"'))
  }
  for(const opts of [{format:'web'},{format:'web',session:true},{format:'portable'},{format:'lite'}]){
    const {files,entry}=await buildEdition(opts)
    const html=files.get(entry).toString()
    assert.ok(html.includes(links))
    const pulsante=html.match(/id="file"[^>]*>([\s\S]*?)<\/button>/)[1]
    assert.deepEqual(colori(pulsante),palette.webapp)
    assert.match(pulsante,/aria-hidden="true"/)
    assert.equal((html.match(/rel="icon"/g)||[]).length,2)
    if(opts.format!=='web')assert.equal(files.size,1)
  }
})
