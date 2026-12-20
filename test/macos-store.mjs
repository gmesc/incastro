import {spawnSync} from 'node:child_process'
import {compiler,root} from '../scripts/cpp.mjs'
compiler('swiftc',['-swift-version','5','-warnings-as-errors','-module-cache-path','.build/mac-modules',
  'desktop/macos/Store.swift','test/macos/StoreTest.swift','-o','.build/prova-archivio'])
const result=spawnSync('.build/prova-archivio',[],{cwd:root,encoding:'utf8',timeout:30000})
console.log(result.stdout.trim())
if(result.status!==0)throw Error('Archivio macOS · '+result.stderr.split('\n')[0].slice(0,140))
