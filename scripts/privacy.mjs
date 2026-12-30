// Il controllo è solo locale. Non legge valori dei riscontri nei log di build.
// Un controllo di sorgenti non equivale a quello degli oggetti raggiungibili in Git.
import {homedir} from 'node:os'
import {resolve} from 'node:path'
import {access} from 'node:fs/promises'
import {spawnSync} from 'node:child_process'
import {root} from './cpp.mjs'

const guard=resolve(homedir(),'.codex/publication-guard/guard.py')
const register=resolve(root,'docs/media-verificati.sha256')
const targets={
  html:['Incastro.html','dist/lite'],
  web:['dist/web'],
  mac:['dist/desktop'],
  electron:['.build/electron']
}
const scopes=process.argv.length>2?process.argv.slice(2):['html','web']
if(scopes.includes('source')){
  const list=spawnSync('git',['ls-files','-c','-o','--exclude-standard','-z'],{cwd:root,encoding:'utf8'})
  const files=list.stdout?.split('\0').filter(Boolean)
  if(list.status!==0||!files?.length)throw Error('Impossibile identificare i sorgenti. Rilascio bloccato.')
  targets.source=files
}
if(scopes.some(name=>!Object.hasOwn(targets,name)))throw Error('Destinazione sconosciuta. Rilascio bloccato.')
const names=[...new Set(scopes.flatMap(name=>targets[name]))]
const paths=names.map(name=>resolve(root,name))
try{await Promise.all([guard,register,...paths].map(p=>access(p)))}
catch{throw Error('Verificatore, registro o input mancante. Rilascio bloccato.')}
const check=spawnSync(process.platform==='win32'?'python':'python3',
  [guard,'--project','gmesc/incastro','--reviewed-media',register,'scan',...paths],
  {cwd:root,encoding:'utf8',maxBuffer:8*1024*1024,timeout:600000})
// Filtra solo righe di riepilogo, mai contenuto o nomi dei file segnalati.
const summary=[check.stdout,check.stderr].join('\n').split('\n')
for(const line of summary){
  if(/^(Controllo superato|Pubblicazione bloccata|Totale per regola|Lettori completati|Falsi positivi riconosciuti per progetto, SHA-256 e riscontro): /.test(line))
    console.log(line.replace(': ',' · ').replace(/[a-f\d]{32,}/gi,'[impronta]').slice(0,190))
}
if(check.error||check.status!==0||!summary.some(line=>/^Controllo superato: \d+ payload, [1-9]\d* file o membri\./.test(line))){
  console.error('Nessun trasferimento. Correggi la causa, rigenera e ricontrolla tutti i byte.')
  process.exitCode=1
}
