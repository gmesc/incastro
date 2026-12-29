// Un solo trasporto stdio: nessuna porta, URL, credenziale o servizio di rete.
import {spawnSync} from 'node:child_process'
import {openers,boreSize} from '../src/aperture.js'
import {createHash} from 'node:crypto'
import {constants,existsSync} from 'node:fs'
import {mkdir,open,lstat,realpath} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {join,resolve,dirname} from 'node:path'

const here=dirname(fileURLToPath(import.meta.url))
const php=existsSync('/opt/homebrew/bin/php')?'/opt/homebrew/bin/php':'/usr/local/bin/php'
const app=resolve(here,'../dist/desktop/Incastro.app')
export const draftFolder=resolve(here,'../../Da foto a Incastro/Bozze locali')
const relativeFolder='Da foto a Incastro/Bozze locali/'
const schemaPath=join(here,'spec.php')
const versions=['2025-11-25','2025-06-18','2025-03-26']
function parseSpec(request){
  const cmd=spawnSync(php,['-n','-d','allow_url_fopen=0',schemaPath,...(request?[]:['schema'])],{
    input:request?JSON.stringify(request):'',encoding:'utf8',timeout:18000,maxBuffer:131072,env:{LANG:'C'}})
  if(cmd.status!==0)throw Error('Validatore locale non disponibile. Verifica PHP e la cartella di Incastro.')
  const result=JSON.parse(cmd.stdout)
  if(result.error)throw Error(result.error)
  return result
}
const idPattern=/^(Betulla|Nero)-([0-9]{3,4})x([0-9]{3,4})x([0-9]{3,4})-([a-f0-9]{64})$/
const {instructions,tools}=parseSpec()
const guide=instructions+' Lavori su questo Mac. Usa validate_draft prima di create_draft. Usa open_incastro con il draftId restituito se è richiesta l’apertura. Le modifiche successive in Incastro restano nella sua cronologia. Salva una copia per esportarle.'
for(const tool of tools){
  if(tool.name==='create_draft'||tool.name==='update_draft'){
    tool.annotations.readOnlyHint=false
    tool.description=tool.name==='create_draft'?'Salva una nuova bozza nativa sul Mac. Restituisce draftId e nome del file.':'Crea una variante locale da spec e patch senza sovrascrivere l’originale. Sostituisci per intero la lista modules se la cambi.'
  }
}
tools.push({name:'open_incastro',description:'Apri in Incastro per Mac la bozza locale creata da questo MCP. La composizione precedente rimane nella cronologia.',
  inputSchema:{type:'object',additionalProperties:false,required:['draftId'],properties:{draftId:{type:'string',pattern:idPattern.source}}},
  annotations:{readOnlyHint:false,destructiveHint:false,openWorldHint:false,idempotentHint:false}})
const hash=data=>createHash('sha256').update(data).digest('hex')
const fileName=id=>{
  const [,finish,w,h,d,digest]=idPattern.exec(id)
  return finish+' '+w+' × '+h+' × '+d+' mm - '+digest.slice(0,12)+'.cucina.incastro.json'
}
const result=(data,text)=>({content:[{type:'text',text}],structuredContent:data})
async function makeFolder(folder){
  await mkdir(folder,{mode:0o700,recursive:true})
  const stat=await lstat(folder)
  if(!stat.isDirectory()||stat.uid!==process.getuid()||(stat.mode&0o077)!==0||await realpath(folder)!==folder)
    throw Error('Scegli una cartella locale privata senza collegamenti simbolici per le bozze.')
}
async function verifiedFile(path,id){
  const fd=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK)
  try{
    const stat=await fd.stat()
    if(!stat.isFile()||stat.uid!==process.getuid()||stat.size>1000000||stat.nlink!==1||(stat.mode&0o077)!==0)
      throw Error('Controlla i permessi e il formato della bozza locale.')
    const bytes=await fd.readFile()
    if(hash(bytes)!==id.slice(-64))throw Error('La bozza è stata modificata. Apri la copia manualmente in Incastro.')
    const {readKitchen,assemble}=await import('../src/cucina.js')
    const project=readKitchen(JSON.parse(bytes))
    assemble(project)
    return project
  }finally{await fd.close()}
}
async function macOpen(path){
  const reply=spawnSync('/usr/bin/open',['-a',app,path],{stdio:'ignore',timeout:15000})
  if(reply.status!==0)throw Error('Impossibile avviare Incastro sul Mac. Verifica l’app nella cartella dist/desktop.')
}

// Solo il programma principale sceglie cartella e applicazione. Nessun campo
// del protocollo può contenere un percorso da leggere o un comando da lanciare.
export function localServer({folder=draftFolder,launch=macOpen}={}){
  async function invoke(name,args){
    if(name==='open_incastro'){
      if(!args||Object.keys(args).length!==1||typeof args.draftId!=='string'||!idPattern.test(args.draftId))
        throw Error('Indica soltanto il draftId restituito alla creazione.')
      const {draftId}=args
      await makeFolder(folder)
      const path=join(folder,fileName(draftId))
      const q=await verifiedFile(path,draftId)
      await launch(path)
      return result({draftId,opened:true},'Apertura richiesta in Incastro per Mac · '+q.name)
    }
    const normalized=parseSpec({name,arguments:args})
    if(name==='get_capabilities'){
      const catalogue=Object.values(openers).map(a=>({maker:a.maker,name:a.name,code:a.code,
        fit:a.fit,hinge:a.hinge,mount:boreSize(a),...(a.adapter?{adapter:a.adapter}:{})}))
      return result({...normalized,openers:catalogue,local:true},guide)
    }
    const {spec,summary}=normalized
    const {photoDraft}=await import('../src/bozza-foto.js')
    const {assemble}=await import('../src/cucina.js')
    const {worldId}=await import('../src/quote-modello.js')
    const file=photoDraft(spec)
    const {view,model,conflicts,layout,issues,units}=assemble(file)
    if(conflicts.length||view.w!==spec.width||view.h!==spec.height||view.d!==spec.depth)
      throw Error(conflicts[0]||'Controlla gli ingombri effettivi dei moduli.')
    const poses=units.flatMap(u=>(u.model.openers||[]).map(v=>({
      code:openers[v.product].code,target:worldId(u,v.target),support:worldId(u,v.support),
      kind:v.kind,play:v.play,...(v.extra?{extra:v.extra.code}:{})})))
    if(model.detailIssue&&spec.modules.some(m=>m.openers))throw Error(model.detailIssue)
    summary.panels=model.parts.length
    const warnings=[...issues,...model.hardwareIssues,...model.hardwareWarnings]
    if(layout.unplaced.length)warnings.push('Pezzi fuori formato · '+layout.unplaced.length)
    if(model.connectors?.missing.length)warnings.push('Fissaggi da verificare · '+model.connectors.missing.length)
    const info={spec,summary,warnings,local:true,...(poses.length?{openers:poses}:{})}
    let text=[spec.width,spec.height,spec.depth].join(' × ')+' mm · '+summary.modules+' moduli · '+summary.panels+' pannelli · '+summary.doors+' ante.'
    if(poses.length)text+=' Aperture · '+poses.map(v=>v.target+' '+v.code).join(', ')+'.'
    if(warnings.length)text+=' '+warnings.join(' ')
    if(name==='validate_draft')return result(info,text)
    const bytes=Buffer.from(JSON.stringify(file,null,2))
    if(bytes.length>1000000)throw Error('La bozza supera 1 MB. Riduci il numero di moduli.')
    const dims=[spec.width,spec.height,spec.depth].join('x')
    const draftId=[spec.finish==='black'?'Nero':'Betulla',dims,hash(bytes)].join('-')
    const filename=fileName(draftId)
    await makeFolder(folder)
    const path=join(folder,filename)
    let fd
    try{fd=await open(path,'wx',0o600)}catch(e){if(e.code!=='EEXIST')throw e}
    if(fd){
      try{await fd.writeFile(bytes);await fd.sync()}finally{await fd.close()}
    }
    await verifiedFile(path,draftId)
    return result({...info,draftId,file:relativeFolder+filename},text+'\nFile locale · '+relativeFolder+filename+'\nPer aprire in Incastro usa draftId '+draftId+'.')
  }
  return async rpc=>{
    const fail=(code,message)=>({error:{code,message}})
    if(!rpc||rpc.jsonrpc!=='2.0'||typeof rpc.method!=='string'||rpc.id!==undefined&&typeof rpc.id!=='string'&&!Number.isSafeInteger(rpc.id))
      return fail(-32600,'Richiesta non valida')
    if(rpc.id===undefined)return null
    const params=rpc.params??{}
    switch(rpc.method){
      case 'initialize':return {result:{serverInfo:{name:'incastro-locale',version:'1.0.0'},protocolVersion:versions.includes(params.protocolVersion)?params.protocolVersion:versions[0],instructions:guide,capabilities:{tools:{}}}}
      case 'ping':return {result:{}}
      case 'tools/list':return {result:{tools}}
      case 'tools/call':{
        if(!tools.some(t=>t.name===params.name))return fail(-32602,'Strumento non disponibile')
        if(Buffer.byteLength(JSON.stringify(params.arguments??{}))>30000)return fail(-32602,'Specifica troppo grande')
        try{return {result:await invoke(params.name,params.arguments??{})}}
        catch(e){
          const text=e.code?'Bozza assente o non accessibile nella cartella locale.':e.message
          return {result:{isError:true,content:[{type:'text',text}]}}
        }
      }
      default:return fail(-32601,'Metodo non disponibile')
    }
  }
}
