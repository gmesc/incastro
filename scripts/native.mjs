import {mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {root,zig,compiler} from './cpp.mjs'

export const nativeName='incastro-render'+(process.platform==='win32'?'.exe':'')
export async function buildNative({sanitize=false}={}){
  const file=resolve(root,'.build',nativeName+(sanitize?'-san':''))
  await mkdir(resolve(root,'.build'),{recursive:true})
  const useZig=!process.env.CXX&&process.platform==='win32'
  const cxx=useZig?zig:process.env.CXX||'c++'
  const flags=sanitize?['-O1','-g','-fsanitize=address,undefined','-fno-sanitize-recover=all']:
    ['-O3','-DNDEBUG',...(process.platform==='darwin'?['-Wl,-S,-x']:['-s'])]
  compiler(cxx,[...(useZig?['c++']:[]),'-std=c++17','-pthread','-Wall','-Wextra','-Werror',
    '-ffp-contract=off','-fno-math-errno','-fno-strict-aliasing',...flags,'native/desktop.cpp','-o',file])
  return file
}

if(process.argv[1]===fileURLToPath(import.meta.url))await buildNative({sanitize:process.argv.includes('--sanitize')})
