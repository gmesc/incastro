// Solo una build locale per la piattaforma corrente. Nessun servizio di firma
// o pubblicazione. Gli asset vengono ricontrollati prima della copia.
import {packager} from '@electron/packager'
import {flipFuses,FuseVersion,FuseV1Options as Fuse} from '@electron/fuses'
import {access,mkdir,mkdtemp,copyFile,writeFile,rename} from 'node:fs/promises'
import {resolve,basename} from 'node:path'
import {root,compiler} from '../scripts/cpp.mjs'
import {buildNative} from '../scripts/native.mjs'

import {stageWeb,desktopPackage} from './stage.mjs'
const {name,main,productName,description,license,devDependencies,version}=desktopPackage
const output=resolve(root,'.build/electron')
const executable=await buildNative()
const stage=await mkdtemp(resolve(root,'.build/desktop-'))
const sources=resolve(stage,'app'),site=resolve(stage,'web')
await mkdir(sources)
await stageWeb(site)
await writeFile(resolve(sources,'package.json'),JSON.stringify({name,main,productName,version,description,license}))
for(const f of ['main.cjs','preload.cjs','disk.cjs','assets.cjs','documents.cjs','render.cjs','slots.json'])
  await copyFile(resolve(root,'desktop',f),resolve(sources,f))
await copyFile(resolve(root,'LICENSE'),resolve(sources,'LICENSE'))
const platform=process.platform,arch=process.arch
const appIcon=resolve(root,'desktop/Incastro.icns')
const [dir]=await packager({
  name:productName,dir:sources,platform,arch,out:resolve(stage,'out'),
  appBundleId:'it.incastro.progettazione',electronVersion:devDependencies.electron,
  appVersion:version,prune:false,asar:false,extraResource:[site,executable],
  ...(platform==='darwin'?{icon:appIcon,appCategoryType:'public.app-category.productivity'}:{}),
  ...(process.env.ELECTRON_ZIP_DIR?{electronZipDir:process.env.ELECTRON_ZIP_DIR}:{})
})
const app=resolve(dir,platform==='darwin'?'Incastro.app':platform==='win32'?'Incastro.exe':'Incastro')
await flipFuses(app,{
  version:FuseVersion.V1,
  [Fuse.RunAsNode]:false,[Fuse.EnableNodeOptionsEnvironmentVariable]:false,
  [Fuse.EnableNodeCliInspectArguments]:false,[Fuse.GrantFileProtocolExtraPrivileges]:false
})
// Firma ad hoc necessaria sul Mac ARM dopo aver modificato il runtime. Non usa
// certificati personali o timestamp remoti, non produce un installer.
if(platform==='darwin'){
  compiler('/usr/bin/codesign',['--force','--deep','--sign','-','--timestamp=none',app])
  compiler('/usr/bin/codesign',['--verify','--deep','--strict',app])
}
await mkdir(output,{recursive:true})
const final=resolve(output,basename(dir))
let previous
try{await access(final);previous=resolve(stage,'precedente')}catch(e){if(e.code!=='ENOENT')throw e}
if(previous)await rename(final,previous)
try{await rename(dir,final)}catch(e){if(previous)await rename(previous,final);throw e}
console.log('Desktop locale · .build/electron/'+basename(dir)+'/'+basename(app))
