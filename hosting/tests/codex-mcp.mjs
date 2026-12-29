// Prova del trasporto nel client Codex, senza turni di modello.
// L'ingresso è una lista JSON di sole specifiche v1 già verificate.
// Gli indirizzi di apertura restano in una cartella locale privata.
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {mkdir,mkdtemp,writeFile,readFile} from 'node:fs/promises'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {strict as assert} from 'node:assert'
import {photoDraft} from '../../src/bozza-foto.js'
import {assemble} from '../../src/cucina.js'

const local=process.argv.includes('--local')
const launch=process.argv.includes('--open')
if(launch&&!local)throw Error('Apertura disponibile solo nella modalità locale.')
const specs=[]
if(process.argv.includes('--stdin')){
  let text=''
  for await(const chunk of process.stdin)text+=chunk
  specs.push(...JSON.parse(text))
}else specs.push({width:800,height:782,depth:320,modules:[
  {x:0,y:0,w:800,h:400,fronts:'R'},{x:0,y:382,w:800,h:400,clear:[340],fronts:'--'}]})
assert.ok(specs.length>0&&specs.length<=5)
await mkdir('.build/mcp',{recursive:true})
const folder=await mkdtemp('.build/mcp/codex-')
const cli=spawn('codex',['app-server'],{stdio:['pipe','pipe','ignore']})
const pending=new Map()
let sequence=0
function send(packet){cli.stdin.write(JSON.stringify(packet)+'\n')}
function call(method,params){
  return new Promise((resolve,reject)=>{
    const id=++sequence
    const timeout=setTimeout(()=>reject(Error('Timeout · '+method)),90000)
    pending.set(id,packet=>{
      clearTimeout(timeout)
      if(packet.error){
        const reason=String(packet.error.message).replace(/[\w-]{25,}/g,'…').slice(0,200)
        reject(Error(method+' · '+packet.error.code+' · '+reason))
      }else resolve(packet.result)
    })
    send({id,method,params})
  })
}
createInterface({input:cli.stdout}).on('line',line=>{
  let packet
  try{packet=JSON.parse(line)}catch{return}
  if(packet.method){
    if('id' in packet)send({id:packet.id,error:{code:-32601,message:'Unsupported'}})
    return
  }
  pending.get(packet.id)?.(packet)
  pending.delete(packet.id)
})
cli.on('exit',()=>{
  for(const finish of pending.values())finish({error:{code:-1,message:'Codex terminato'}})
})
try{
  await call('initialize',{clientInfo:{name:'incastro_test',version:'1.0.0'},capabilities:{experimentalApi:true}})
  send({method:'initialized'})
  const result=await call('thread/start',{cwd:process.cwd(),ephemeral:true,sandbox:'read-only'})
  const threadId=result.thread.id,server='incastro'
  console.log('Codex · sessione di prova effimera')
  const inventory=await call('mcpServerStatus/list',{serverName:server,threadId,detail:'full'})
  const found=inventory.data.find(s=>s.name===server)
  assert.ok(found,'Connessione a Incastro assente')
  const tools=Object.keys(found.tools).sort()
  console.log('Strumenti rilevati ·',tools.join(', '))
  assert.deepEqual(tools,['create_draft','get_capabilities','open_incastro','update_draft','validate_draft'])
  const invoke=async(tool,args)=>{
    const response=await call('mcpServer/tool/call',{server,threadId,tool,arguments:args})
    if(response.isError)throw Error('Richiesta rifiutata · '+tool+' · '+response.content[0].text.slice(0,125))
    return response.structuredContent
  }
  const caps=await invoke('get_capabilities',{})
  assert.equal(caps.units,'mm')
  assert.equal(Boolean(caps.local),local,'Trasporto inatteso. Controlla la configurazione MCP prima di inviare quote.')
  console.log(local?'MCP locale · nessuna chiamata al sito':'MCP remoto')
  const saved=[]
  for(const [i,args] of specs.entries()){
    const valid=await invoke('validate_draft',args)
    const draft=await invoke('create_draft',args)
    assert.deepEqual(draft.spec,valid.spec)
    const {url,spec,summary}=draft
    if(!local)assert.ok(/^https:\/\/incastro\.insegnai\.ch\/app#bozza=1\.[a-zA-Z0-9_-]{54,8190}$/.test(url))
    const project=photoDraft(spec)
    const {model,view,conflicts}=assemble(project)
    assert.deepEqual([view.w,view.h,view.d],[args.width,args.height,args.depth])
    assert.equal(conflicts.length,0)
    assert.equal(model.connectors?.missing?.length??0,0)
    if(local){
      assert.ok(draft.local&&!url&&/^[a-zA-Z0-9-]+-[a-f0-9]{64}$/.test(draft.draftId))
      const disk=await readFile(join('..',draft.file))
      assert.deepEqual(JSON.parse(disk),JSON.parse(JSON.stringify(project)))
      saved.push({draft,project})
    }
    const path=folder+'/'+String(i+1).padStart(2,'0')
    await writeFile(path+'.json',JSON.stringify(draft),{mode:0o600})
    await writeFile(path+'.cucina.incastro.json',JSON.stringify(project,null,2),{mode:0o600})
    console.log('Bozza',i+1,view.w,view.h,view.d,summary,model.parts.length,'pannelli')
  }
  const trial=await invoke('update_draft',{spec:specs[0],patch:{fastening:'mixedD8',pattern:'DSD'}})
  assert.equal(trial.spec.fastening,'mixedD8')
  assert.equal(trial.spec.pattern,'DSD')
  if(!local)assert.ok((await invoke('open_incastro',trial.spec)).url)
  if(launch){
    for(const {draft,project} of saved.reverse()){
      const response=await invoke('open_incastro',{draftId:draft.draftId})
      assert.equal(response.opened,true)
      const active=join(homedir(),'Library/Application Support/Incastro/Progetti/Cucina.cucina.incastro.json')
      let ready=false
      for(let j=0;j<90;j++){
        const raw=await readFile(active,'utf8').catch(()=>'')
        if(raw&&JSON.parse(raw).name===project.name){
          assert.ok(JSON.stringify(JSON.parse(raw))===JSON.stringify(project),'Progetto diverso dopo apertura')
          ready=true
          break
        }
        await delay(1000)
      }
      assert.ok(ready,'Incastro non ha confermato il progetto entro il tempo previsto')
      console.log('Apertura verificata in Incastro per Mac ·',project.name)
    }
  }
  console.log('Variante verificata ·',folder)
}finally{
  cli.stdin.end()
  cli.kill()
}
