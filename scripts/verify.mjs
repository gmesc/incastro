// Collaudo locale senza scritture Git o pubblicazione. Ogni fase deve
// riuscire. La mancanza dello strumento privacy blocca la verifica di rilascio.
import {spawnSync} from 'node:child_process'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {root,kernel} from './cpp.mjs'
const {values:{mac,release}}=parseArgs({options:{mac:{type:'boolean'},release:{type:'boolean'}}})
if(mac&&process.platform!=='darwin')throw Error('La verifica Mac richiede macOS.')
if(!process.env.npm_execpath)throw Error('Usa npm run verify.')
const dir=resolve(root,'.build/reports')
await mkdir(dir,{recursive:true})
const phases=[]
const output=resolve(dir,'verifica.json')
const record=status=>writeFile(output,JSON.stringify({status,mac:!!mac,release:!!release,phases},null,2)+'\n')
await record('in corso')
function step(...args){
  const start=Date.now()
  const run=args[0].endsWith('.mjs')?args:[process.env.npm_execpath,'run',...args]
  const result=spawnSync(process.execPath,run,{cwd:root,stdio:'inherit'})
  const ok=result.status===0
  phases.push({command:args.join(' '),ok,ms:Date.now()-start})
  if(!ok)throw Error('Verifica interrotta · '+args[0])
}
try{
  await kernel()
  for(const task of ['typecheck','test','test:cpp','build:all','test:browser','benchmark'])step(task)
  if(mac){
    step('desktop/macos.mjs')
    step('test:native')
    step('test:mac')
  }
  step('scripts/check-build.mjs',...(mac?['--mac']:[]))
  if(release){
    step('scripts/privacy.mjs','html','web',...(mac?['mac']:[]))
    step('scripts/privacy.mjs','source')
  }
  await record('superata')
}catch(e){await record('interrotta');throw e}
console.log('Verifiche locali completate. Nessun trasferimento eseguito.')
