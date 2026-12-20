import {resolve} from 'node:path'
import {readFile} from 'node:fs/promises'
import {buildEdition} from './edition.mjs'
import {root,compiler} from './cpp.mjs'
import {checkFiles,checkFile,buildReport} from './report.mjs'

const mac=process.argv.includes('--mac')
const webOnly=process.argv.includes('--web')
for(const format of webOnly?['web']:['portable','lite','web']){
  const build=await buildEdition({format})
  const {files,entry}=build
  if(format==='web'){
    await checkFiles(resolve(root,'dist/web'),files)
    if(mac){
      const app=resolve(root,'dist/desktop/Incastro.app')
      const resources=resolve(app,'Contents/Resources')
      await checkFiles(resolve(resources,'web'),files)
      for(const name of ['desktop/Incastro.icns','desktop/slots.json','desktop/macos/bridge.js','LICENSE'])
        await checkFile(resolve(resources,name.split('/').at(-1)),await readFile(resolve(root,name)))
      compiler('/usr/bin/codesign',['--verify','--deep','--strict',app])
      console.log('macOS · firma locale e copia delle risorse verificate')
    }
  }else if(format==='portable')await checkFile(resolve(root,entry),files.get(entry))
  else await checkFiles(resolve(root,'dist/lite'),files)
  console.log(format,'· file identici alla ricompilazione ·',buildReport(build).sha256)
}
