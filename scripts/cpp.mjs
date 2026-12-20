// Binario riproducibile freestanding. Non dipende da WASI, rete o filesystem.
import {createHash} from 'node:crypto'
import {existsSync} from 'node:fs'
import {readFile,writeFile,readdir,mkdir} from 'node:fs/promises'
import {spawnSync} from 'node:child_process'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

export const root=fileURLToPath(new URL('../',import.meta.url))
export const zig=process.env.ZIG || (existsSync(resolve(root,'.tools/ziglang'))?
  resolve(root,'.tools/ziglang',process.platform==='win32'?'zig.exe':'zig'):'zig')
export function compiler(bin,args){
  const out=spawnSync(bin,args,{cwd:root,stdio:'inherit',env:{...process.env,
    ZIG_GLOBAL_CACHE_DIR:resolve(root,'.build/zig'),ZIG_LOCAL_CACHE_DIR:resolve(root,'.build/cache')}})
  if(out.error||out.status!==0)throw Error('Compilazione fallita · '+(out.error?.message||out.status))
}
export const hash=b=>createHash('sha256').update(b).digest('hex')
export async function kernel(force=false){
  const sha=createHash('sha256')
  const inputs=(await readdir(resolve(root,'native'))).filter(f=>/\.(hpp|cpp)$/.test(f)&&f!=='desktop.cpp').sort()
  for(const f of inputs)sha.update(f).update(await readFile(resolve(root,'native',f)))
  const flags=['c++','-target','wasm32-freestanding','-nostdlib','-ffreestanding','-std=c++17','-O3','-fno-exceptions','-fno-rtti','-fno-math-errno','-ffp-contract=off',
    '-Werror','-Wall','-Wextra','-Wl,--no-entry','-Wl,--export=__heap_base','-Wl,--export-memory','-Wl,--max-memory=402653184','-Wl,--strip-all','native/engine.cpp']
  const source=sha.update(JSON.stringify(flags)).digest('hex')
  const file=resolve(root,'src/engine/incastro.wasm'),stamp=file+'.json'
  if(!force&&existsSync(stamp)&&existsSync(file)){
    const old=JSON.parse(await readFile(stamp))
    const bytes=await readFile(file)
    if(old.source===source&&old.sha256===hash(bytes))return bytes
  }
  await mkdir(resolve(root,'.build'),{recursive:true})
  compiler(zig,[...flags,'-o','.build/incastro.wasm'])
  const bytes=await readFile(resolve(root,'.build/incastro.wasm'))
  const mod=await WebAssembly.compile(bytes)
  if(WebAssembly.Module.imports(mod).length)throw Error('Dipendenze WebAssembly non previste.')
  await writeFile(file,bytes)
  await writeFile(stamp,JSON.stringify({source,sha256:hash(bytes)},null,2)+'\n')
  console.log('Motore C++ · '+bytes.length+' byte')
  return bytes
}
if(process.argv[1]===fileURLToPath(import.meta.url))await kernel(true)
