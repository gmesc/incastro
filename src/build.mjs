import {resolve,dirname} from 'node:path'
import {readFile,writeFile,mkdir,mkdtemp,rename,stat,chmod} from 'node:fs/promises'
import {parseArgs} from 'node:util'
import {randomUUID} from 'node:crypto'
import {buildEdition} from '../scripts/edition.mjs'
import {buildReport,baseline} from '../scripts/report.mjs'
import {root} from '../scripts/cpp.mjs'
const {values:opts}=parseArgs({options:{
  'senza-cataloghi':{type:'boolean'},personale:{type:'boolean'},out:{type:'string'},
  web:{type:'boolean'},lite:{type:'boolean'},all:{type:'boolean'}
}})
if([opts.web,opts.lite,opts.all,opts.personale].filter(Boolean).length>1 ||
  opts.out&&(opts.web||opts.all||opts.personale||!opts.out.endsWith('.html')))
  throw Error('Scegli una sola edizione. --out è riservato alle copie HTML di prova.')
async function atomic(path,data,mode=0o644){
  await mkdir(dirname(path),{recursive:true})
  const temp=path+'.'+randomUUID()+'.tmp'
  await writeFile(temp,data,{flag:'wx',mode})
  await rename(temp,path)
}
async function exists(path){
  try{await stat(path);return true}catch(e){if(e.code!=='ENOENT')throw e;return false}
}
async function site(dir,files){
  await mkdir(dirname(dir),{recursive:true})
  const stage=await mkdtemp(dir+'-')
  for(const [name,data] of files)await atomic(resolve(stage,name),data)
  await chmod(stage,0o755)
  let backup
  if(await exists(dir)){
    const previous=JSON.parse(await readFile(resolve(dir,'manifest.json'),'utf8'))
    if(previous.product!=='Incastro')throw Error('La destinazione contiene file non riconosciuti.')
    backup=resolve(root,'.build/web-'+randomUUID())
    await mkdir(dirname(backup),{recursive:true})
    await rename(dir,backup)
  }
  try{await rename(stage,dir)}
  catch(e){if(backup)await rename(backup,dir);throw e}
}
for(const format of opts.all?['portable','lite','web']:[opts.web?'web':opts.lite?'lite':'portable']){
  const {entry,files,manifest}=await buildEdition({format,empty:opts['senza-cataloghi'],local:opts.personale})
  const output=opts.out?resolve(opts.out):resolve(root,opts.personale?'dist/personale/Incastro.html':
    format==='lite'?'dist/lite/Incastro.html':format==='web'?'dist/web':'Incastro.html')
  if(format==='web')await site(output,files)
  else await atomic(output,files.get(entry),opts.personale?0o600:0o644)
  const report=buildReport({entry,files,manifest},baseline[manifest.edition])
  console.log('Incastro '+manifest.version+' · '+manifest.edition+' · '+report.bytes+' byte · '+files.size+' file')
  for(const message of report.warnings)console.warn(message)
  const label=manifest.edition+(opts['senza-cataloghi']?'-vuota':'')+(opts.out?'-prova':'')
  await atomic(resolve(root,'.build/reports/'+label+'.json'),JSON.stringify(report,null,2)+'\n',0o600)
}
