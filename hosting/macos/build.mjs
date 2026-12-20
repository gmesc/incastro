import {copyFile,writeFile,mkdir,mkdtemp,rename,access} from 'node:fs/promises'
import {resolve} from 'node:path'
import {root,compiler} from '../../scripts/cpp.mjs'

if(process.platform!=='darwin')throw Error('Richiede macOS.')
const target=resolve(root,'dist/Chiave Incastro.app')
let existing=false
try{await access(target);existing=true}catch(e){if(e.code!=='ENOENT')throw e}
if(existing)throw Error('Chiave Incastro esiste già. Conserva l’app con cui hai creato la voce del Portachiavi.')
await mkdir(resolve(root,'.build/mac-modules'),{recursive:true})
const stage=await mkdtemp(resolve(root,'.build/chiave-'))
const app=resolve(stage,'Chiave Incastro.app')
const contents=resolve(app,'Contents'),exe=resolve(contents,'MacOS/Chiave')
await mkdir(resolve(contents,'MacOS'),{recursive:true})
await mkdir(resolve(contents,'Resources'),{recursive:true})
await copyFile(resolve(root,'desktop/Incastro.icns'),resolve(contents,'Resources/Incastro.icns'))
compiler('swiftc',['-swift-version','5','-warnings-as-errors','-target',
  (process.arch==='arm64'?'arm64':'x86_64')+'-apple-macos14.0','-module-cache-path','.build/mac-modules',
  '-file-prefix-map',root+'=.','-O','-whole-module-optimization','hosting/macos/Chiave.swift','-o',exe])
compiler('strip',['-x',exe])
await writeFile(resolve(contents,'Info.plist'),[
  '<?xml version="1.0" encoding="UTF-8"?>','<plist version="1.0"><dict>',
  '<key>CFBundleName</key><string>Chiave Incastro</string>',
  '<key>CFBundleExecutable</key><string>Chiave</string>',
  '<key>CFBundleIdentifier</key><string>ch.insegnai.incastro.chiave</string>',
  '<key>CFBundleIconFile</key><string>Incastro.icns</string>',
  '<key>CFBundleDevelopmentRegion</key><string>it</string>',
  '<key>CFBundlePackageType</key><string>APPL</string>',
  '<key>CFBundleShortVersionString</key><string>1.0</string>',
  '<key>CFBundleVersion</key><string>1</string>',
  '<key>LSMinimumSystemVersion</key><string>14.0</string>',
  '<key>LSUIElement</key><true/>','</dict></plist>'
].join('\n'))
compiler('/usr/bin/codesign',['--force','--sign','-','--timestamp=none',app])
compiler('/usr/bin/codesign',['--verify','--strict','--deep',app])
await mkdir(resolve(root,'dist'),{recursive:true})
await rename(app,target)
console.log('Chiave Incastro · app locale pronta')
