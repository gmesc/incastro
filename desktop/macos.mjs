import {copyFile,writeFile,mkdir,mkdtemp,readdir,rename,lstat,rmdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {root,compiler} from '../scripts/cpp.mjs'
import {buildNative} from '../scripts/native.mjs'
import {stageWeb,desktopPackage} from './stage.mjs'

if(process.platform!=='darwin')throw Error('Questa compilazione richiede macOS.')
const test=process.argv.includes('--test')
const renderer=await buildNative()
const stage=await mkdtemp(resolve(root,'.build/mac-'))
const app=resolve(stage,'Incastro.app'),contents=resolve(app,'Contents')
const files=resolve(contents,'Resources'),bin=resolve(contents,'MacOS')
const directory=resolve(root,'desktop/macos')
const version=desktopPackage.version
await mkdir(bin,{recursive:true})
await stageWeb(resolve(files,'web'))
for(const name of ['desktop/Incastro.icns','desktop/slots.json','desktop/macos/bridge.js','LICENSE'])
  await copyFile(resolve(root,name),resolve(files,name.split('/').at(-1)))
await copyFile(renderer,resolve(files,'incastro-render'))
const sources=(await readdir(directory)).filter(f=>f.endsWith('.swift')).sort().map(f=>'desktop/macos/'+f)
const target=(process.arch==='arm64'?'arm64':'x86_64')+'-apple-macos14.0'
const exe=resolve(bin,'Incastro')
await mkdir(resolve(root,'.build/mac-modules'),{recursive:true})
compiler('swiftc',['-swift-version','5','-warnings-as-errors','-target',target,
  '-module-cache-path','.build/mac-modules','-file-prefix-map',root+'=.',
  '-O','-whole-module-optimization',...sources,...(test?['-D','QA','test/macos/Smoke.swift']:[]),'-o',exe])
compiler('strip',['-x',exe])
await writeFile(resolve(contents,'Info.plist'),[
  '<?xml version="1.0" encoding="UTF-8"?>','<plist version="1.0"><dict>',
  '<key>CFBundleName</key><string>Incastro</string>',
  '<key>CFBundleExecutable</key><string>Incastro</string>',
  '<key>CFBundleIdentifier</key><string>it.incastro.mac'+(test?'.qa':'')+'</string>',
  '<key>CFBundleIconFile</key><string>Incastro.icns</string>',
  '<key>CFBundleDevelopmentRegion</key><string>it</string>',
  '<key>CFBundlePackageType</key><string>APPL</string>',
  '<key>CFBundleShortVersionString</key><string>'+version+'</string>',
  '<key>CFBundleVersion</key><string>'+version+'</string>',
  // Finder può proporre Incastro senza rivendicare tutti i JSON del Mac.
  ...(test?[]:[
    '<key>CFBundleDocumentTypes</key><array><dict>',
    '<key>CFBundleTypeName</key><string>Progetto Incastro</string>',
    '<key>CFBundleTypeRole</key><string>Editor</string>',
    '<key>LSHandlerRank</key><string>Alternate</string>',
    '<key>LSItemContentTypes</key><array><string>public.json</string></array>',
    '</dict></array>'
  ]),
  '<key>LSMinimumSystemVersion</key><string>14.0</string>',
  '<key>LSMultipleInstancesProhibited</key><true/>',
  '<key>NSHighResolutionCapable</key><true/>',
  '<key>NSPrincipalClass</key><string>NSApplication</string>',
  '</dict></plist>'
].join('\n'))
compiler('/usr/bin/codesign',['--force','--sign','-','--timestamp=none',app])
compiler('/usr/bin/codesign',['--verify','--strict','--deep',app])
const output=resolve(root,test?'.build/mac-qa':'dist/desktop')
await mkdir(output,{recursive:true})
const final=resolve(output,'Incastro.app')
// Il Dock segue la cartella .app anche se si sposta. Mantieni la stessa
// cartella e archivia solo il contenuto, senza una seconda app avviabile.
const current=await lstat(final).catch(e=>{if(e.code!=='ENOENT')throw e})
if(!current)await rename(app,final)
else{
  const installed=resolve(final,'Contents'),backup=resolve(stage,'precedente')
  if(!current.isDirectory()||!(await lstat(installed)).isDirectory())
    throw Error('Controlla la cartella di destinazione di Incastro.')
  await rename(installed,backup)
  try{await rename(contents,installed)}catch(e){await rename(backup,installed);throw e}
  await rmdir(app) // Involucro vuoto della nuova compilazione.
}
console.log('Incastro per macOS · '+(test?'collaudo':'dist/desktop/Incastro.app'))
