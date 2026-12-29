// Edizione con sessione. Non sostituisce dist/web, il file portatile o l'app Mac.
import {mkdir,mkdtemp,copyFile,writeFile,readFile,rename,access,rm} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {buildEdition} from '../scripts/edition.mjs'
import {root,hash} from '../scripts/cpp.mjs'

const edition=await buildEdition({format:'web',session:true})
const dir=resolve(root,'.build')
await mkdir(dir,{recursive:true})
const stage=await mkdtemp(join(dir,'accesso-'))
const folder=join(stage,'release')
const source=resolve(root,'hosting')
execFileSync(process.execPath,['presentazione/build.mjs','--hosting',join(folder,'site')],{cwd:root,stdio:'inherit'})
for(const f of ['app/assets','server','login'])await mkdir(join(folder,f),{recursive:true,mode:0o700})
for(const [name,buffer] of edition.files)await writeFile(join(folder,'app',name),buffer,{mode:0o600})
const copy=async(src,dst)=>copyFile(resolve(source,src),join(folder,dst))
for(const file of ['index.php','access.php','mcp.php','limits.php','htaccess'])await copy('server/'+file,'server/'+file)
for(const file of ['accesso.js','accesso.css','madia.webp'])await copy('login/'+file,'login/'+file)
await copy('../src/fonti/AHNext-normal-lat.woff2','login/carattere.woff2')
await copy('../src/fonti/OFL-Atkinson.txt','login/OFL.txt')
await copy('../src/marchio.svg','login/marchio.svg')
const id=hash(Buffer.concat(await Promise.all(['accesso.js','accesso.css'].map(k=>readFile(join(folder,'login',k)))))).slice(0,14)
const login=(await readFile(join(source,'login/index.html'),'utf8')).replaceAll('__ASSET_ID__',id).replaceAll('__VERSION__',edition.manifest.version)
await writeFile(join(folder,'login/index.html'),login,{mode:0o600})
const output=resolve(dir,'sito-protetto')
let old=false
try{await access(output);old=true}catch(e){if(e.code!=='ENOENT')throw e}
if(old)await rename(output,resolve(stage,'precedente'))
try{await rename(folder,output)}
catch(e){if(old)await rename(resolve(stage,'precedente'),output);throw e}
// Elimina solo l'area temporanea di questa compilazione dopo lo scambio.
await rm(stage,{recursive:true})
console.log('Edizione con accesso riservato ·',edition.manifest.version,'·',edition.files.size,'risorse riservate')

