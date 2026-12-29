import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,writeFile,readdir,symlink,unlink,realpath} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,basename} from 'node:path'
import {existsSync} from 'node:fs'
import {assemble,readKitchen} from '../src/cucina.js'
import {changeFront,withoutDoors,doorCount,frontTargets,frontAt} from '../src/frontali-composizione.js'

const spec={width:800,height:782,depth:320,finish:'black',modules:[
  {x:0,y:0,w:800,h:400,clear:[340],fronts:'R-'},{x:0,y:382,w:800,h:400,fronts:'L',backs:[1]}]}
const call=(run,name,args)=>run({jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}}).then(r=>r.result)
const draftDir=async()=>realpath(await mkdtemp(join(tmpdir(),'incastro-mcp-')))
const hasValidator=process.platform==='darwin'&&(existsSync('/opt/homebrew/bin/php')||existsSync('/usr/local/bin/php'))
test('Incastro locale · valida, crea in privato, conserva le versioni e limita le aperture',{skip:!hasValidator},async()=>{
  const {localServer}=await import('../mcp/local.mjs')
  const folder=await draftDir()
  const opened=[]
  const run=localServer({folder,launch:file=>opened.push(file)})
  const valid=await call(run,'validate_draft',spec)
  assert.equal(valid.structuredContent.summary.doors,2)
  assert.deepEqual(await readdir(folder),[])
  const draft=(await call(run,'create_draft',spec)).structuredContent
  const {draftId}=draft
  assert.ok(draftId&&!draft.url&&draft.local)
  assert.equal((await call(run,'create_draft',spec)).structuredContent.draftId,draftId)
  assert.equal((await readdir(folder)).length,1)
  assert.equal((await call(run,'update_draft',{spec,patch:{depth:350}})).structuredContent.spec.depth,350)
  assert.equal((await readdir(folder)).length,2)
  assert.equal(opened.length,0)
  assert.equal((await call(run,'open_incastro',{draftId})).structuredContent.opened,true)
  const path=join(folder,basename(draft.file))
  assert.deepEqual(opened,[path])
  assert.equal(assemble(readKitchen(JSON.parse(await readFile(path)))).view.d,320)
  for(const args of [{path},{draftId:'../file'},{draftId,url:'file:///test'},{draftId:'0'.repeat(64)}]){
    assert.equal((await call(run,'open_incastro',args)).isError,true)
  }
  await writeFile(path,'{}')
  assert.equal((await call(run,'open_incastro',{draftId})).isError,true)
  assert.equal((await call(run,'create_draft',spec)).isError,true)
  assert.equal(await readFile(path,'utf8'),'{}')
  await unlink(path)
  await symlink('inesistente',path)
  assert.equal((await call(run,'open_incastro',{draftId})).isError,true)
  assert.equal(opened.length,1)
  const bad={...spec,modules:[spec.modules[0],{...spec.modules[1],y:400}]}
  assert.match((await call(run,'validate_draft',bad)).content[0].text,/doppio ripiano/)
  assert.equal((await call(run,'create_draft',{...spec,photo:'x'})).isError,true)
})
test('Composizione · selezione spaziale, aspetto del frontale e rimozione dei battenti',async()=>{
  const {photoDraft}=await import('../src/bozza-foto.js')
  const file=photoDraft({...spec,thickness:18,grip:'round',fullTop:false,fastening:'mixed',
    modules:spec.modules.map(m=>({clear:[],backs:[],...m}))})
  const targets=frontTargets(assemble(file))
  const ray={origin:{x:600,y:100,z:200},direction:{x:0,y:0,z:-1}}
  assert.equal(frontAt(targets,ray).bay,1)
  assert.equal(frontAt(targets,ray,180),undefined)
  const q=file.modules[0].q
  const resized=changeFront(q,0,0,'bottomGap',6,true)
  const edited=assemble({...file,modules:[{...file.modules[0],q:resized},file.modules[1]]})
  const heights=r=>r.model.parts.filter(o=>o.role==='door').map(o=>o.size[1])
  const [first,other]=heights(assemble(file))
  assert.deepEqual(heights(edited),[first-4,other])
  assert.equal(q.bays[0].fronts.bottomGap,2)
  const updated=changeFront(q,0,0,'type','drawers',true)
  file.modules[0].q=changeFront(updated,0,0,'count',2,true)
  assert.equal(q.bays[0].doors,1)
  assert.equal(doorCount(file),1)
  const cleared=withoutDoors(file)
  const result=assemble(readKitchen(cleared))
  assert.equal(doorCount(cleared),0)
  assert.equal(doorCount(file),1)
  assert.equal(result.model.drawers.length,2)
  assert.equal(result.model.parts.find(o=>o.role==='drawerFace').tint,'#434b58')
  assert.equal(result.model.parts.filter(o=>o.role==='back').length,1)
  assert.equal(result.view.d,320)
  assert.equal(result.conflicts.length,0)
})

test('MCP locale · sette inserti riconosciuti per codice, dima, foro o supporto e nessun cambio delle vecchie bozze',
  {skip:!hasValidator},async()=>{
    const {openers}=await import('../src/aperture.js')
    const {localServer}=await import('../mcp/local.mjs')
    const folder=await draftDir()
    const run=localServer({folder,launch:()=>{throw Error('Nessuna apertura automatica')}})
    const capabilities=(await call(run,'get_capabilities',{})).structuredContent
    const catalogue=Object.values(openers).map(v=>v.code)
    const items=capabilities.schema.properties.modules.items.properties.openers.items
    assert.deepEqual(items.enum,['-',...catalogue])
    assert.deepEqual(capabilities.openers.map(v=>v.code),catalogue)
    for(const [product,a] of Object.entries(openers)){
      const mode=['blum956a','ikeaKomplement','ikeaUtrusta'].includes(product)?'inset':'overlay'
      const request=withOpener(a.code,mode)
      const valid=await call(run,'validate_draft',request)
      assert.ok(!valid.isError,valid.content[0].text)
      assert.deepEqual(valid.structuredContent.openers.map(v=>v.code),[a.code])
      const [pose]=valid.structuredContent.openers
      assert.equal(pose.target,'M01-A1.1')
      assert.equal(pose.kind,!a.depth?'template':a.adapter&&mode==='inset'?'adapter':'bore')
      assert.equal(pose.play,a.min||3)
      assert.deepEqual(await readdir(folder),[])
    }
    const original=structuredClone(spec)
    const before=(await call(run,'create_draft',original)).structuredContent
    const after=(await call(run,'create_draft',original)).structuredContent
    assert.equal(before.draftId,after.draftId)
    assert.equal(before.openers,undefined)
    assert.ok(!before.spec.modules.some(m=>m.doorFit||m.openers))
  })

const withOpener=(code,doorFit='inset',fronts='L')=>({
  width:538,height:910,depth:420,fastening:'domino',grip:'none',
  modules:[{x:0,y:0,w:538,h:910,fronts,doorFit,openers:[code]}]
})
test('MCP locale · rifiuta inserto senza anta, incompatibilità, codice ignoto e numero errato di vani',
  {skip:!hasValidator},async()=>{
    const {localServer}=await import('../mcp/local.mjs')
    const folder=await draftDir(),run=localServer({folder})
    const duplicate=withOpener('802.302.24')
    duplicate.modules[0].openers.push('802.302.24')
    for(const [args,pattern] of [
      [withOpener('956.1004'),/sormonto|956A/],
      [withOpener('802.302.24','inset','-'),/aperto|senza anta/],
      [withOpener('9089631'),/sormonto/],
      [withOpener('DPMSNG'),/sormonto/],
      [withOpener('Altro'),/openers/],
      [withOpener('802.302.24','sconosciuto'),/doorFit/],
      [duplicate,/vano|vani/]
    ]){
      const error=await call(run,'create_draft',args)
      assert.ok(error.isError,error.content[0].text)
      assert.match(error.content[0].text,pattern)
    }
    assert.deepEqual(await readdir(folder),[])
  })

test('MCP locale · crea e riapre un mobile misto, toglie una sola apertura e salva una variante', {skip:!hasValidator},async()=>{
  const {localServer}=await import('../mcp/local.mjs')
  const {editContext}=await import('../src/quote-modello.js')
  const {removalDraft}=await import('../src/rimozione.js')
  const folder=await draftDir(),opened=[]
  const run=localServer({folder,launch:file=>opened.push(file)})
  const mod={x:0,y:0,w:1040,h:910,fronts:'LR',clear:[490],openers:['956A1004','-']}
  const input={width:1040,height:910,depth:420,fastening:'domino',modules:[mod]}
  const draft=(await call(run,'create_draft',input)).structuredContent
  const path=join(folder,basename(draft.file)),bytes=await readFile(path)
  await call(run,'open_incastro',{draftId:draft.draftId})
  assert.deepEqual(opened,[path])
  const file=readKitchen(JSON.parse(bytes)),source={...assemble(file),file}
  const [a,b]=source.units[0].model.parts.filter(o=>o.role==='door')
  assert.equal(a.recess,undefined)
  assert.ok(b.recess.through)
  const removed=removalDraft(editContext(source,0),'detail:0')
  assert.ok(!removed.unit.q.details?.length)
  assert.ok(removed.unit.model.parts.filter(o=>o.role==='door').every(o=>o.recess.through))
  const patch={modules:[{...mod,openers:['802.302.24','802.302.24']}]}
  const second=await call(run,'update_draft',{spec:draft.spec,patch})
  assert.ok(!second.isError,second.content[0].text)
  assert.notEqual(second.structuredContent.draftId,draft.draftId)
  assert.equal(second.structuredContent.openers.length,2)
  assert.deepEqual(await readFile(path),bytes)
})

test('MCP locale · le due aperture sui fianchi in comune indicano il montante fisico', {skip:!hasValidator},async()=>{
  const {localServer}=await import('../mcp/local.mjs')
  const folder=await draftDir()
  const run=localServer({folder})
  const m={y:0,w:538,h:900,openers:['956A1004']}
  const input={width:1058,height:900,depth:420,fastening:'domino',fullTop:true,
    modules:[{...m,x:0,fronts:'L'},{...m,x:520,fronts:'R'}]}
  const result=await call(run,'validate_draft',input)
  assert.ok(!result.isError,result.content[0].text)
  assert.deepEqual(result.structuredContent.openers.map(v=>[v.target,v.support,v.extra]),[
    ['M01-A1.1','MP1','956A1201'],['M02-A1.1','MP1','956A1201']])
  assert.deepEqual(await readdir(folder),[])
})
