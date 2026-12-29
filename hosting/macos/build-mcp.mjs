import {mkdir,mkdtemp,rename,access} from 'node:fs/promises'
import {resolve} from 'node:path'
import {root,compiler} from '../../scripts/cpp.mjs'
if(process.platform!=='darwin')throw Error('Richiede macOS.')
const target=resolve(root,'dist/IncastroMCP')
try{
  await access(target)
  throw Error('Conserva il programma con cui hai creato la voce del Portachiavi.')
}catch(e){if(e.code!=='ENOENT')throw e}
await mkdir(resolve(root,'.build/mac-modules'),{recursive:true})
const stage=await mkdtemp(resolve(root,'.build/mcp-mac-'))
const exe=resolve(stage,'IncastroMCP')
compiler('swiftc',['-swift-version','5','-warnings-as-errors','-parse-as-library','-target',
  (process.arch==='arm64'?'arm64':'x86_64')+'-apple-macos14.0','-module-cache-path','.build/mac-modules',
  '-file-prefix-map',root+'=.','-O','-whole-module-optimization','hosting/macos/IncastroMCP.swift','-o',exe])
compiler('strip',['-x',exe])
compiler('/usr/bin/codesign',['--force','--sign','-','--timestamp=none',exe])
compiler('/usr/bin/codesign',['--verify','--strict',exe])
await mkdir(resolve(root,'dist'),{recursive:true})
await rename(exe,target)
console.log('Incastro MCP · trasporto per Codex pronto')
