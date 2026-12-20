// Preparazione esplicita delle risorse. L'app e la compilazione restano offline.
import {createHash} from 'node:crypto'
import {readFile,writeFile,access} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

const local=name=>new URL(name,import.meta.url)
const prefix='https://fonts.gstatic.com/s/atkinsonhyperlegiblenext/v7/NaPNcYPdHfdVxJw0IfIP0lvYFqijb-UxCtm5_wdGsei'
const fonts=[
  ['ext','Hn3q0pkZ_S2Q.woff2','ca1969afa9058a41ced4a08bd54f48835cfe79dc6ccf9050dca7da85c9e0a9d9'],
  ['lat','Jn3q0pkZ_.woff2','1e4cea71d75ec427581d6259fc07148a2e60d60d16cabf4b4f5360487b3f9dc3']
]
for(const [subset,suffix,sha] of fonts){
  const dst=local('../fonti/AHNext-normal-'+subset+'.woff2')
  let bytes,download=false
  try{bytes=await readFile(dst)}catch(err){
    if(err.code!=='ENOENT')throw err
    const response=await fetch(prefix+suffix,{redirect:'error',signal:AbortSignal.timeout(30000)})
    if(!response.ok)throw Error('Atkinson '+subset+' · HTTP '+response.status)
    bytes=Buffer.from(await response.arrayBuffer())
    download=true
  }
  if(createHash('sha256').update(bytes).digest('hex')!==sha)throw Error('Atkinson '+subset+' · impronta non valida')
  if(download)await writeFile(dst,bytes,{flag:'wx'})
  console.log('Atkinson '+subset+' verificato')
}
const missing=[]
for(const key of ['rovere','betulla','noce','mdf','bianco']){
  try{await access(local('materiali/'+key+'.webp'))}
  catch(err){if(err.code!=='ENOENT')throw err;missing.push(key)}
}
if(missing.length){
  execFileSync(process.execPath,[fileURLToPath(local('./genera-materiali.mjs')),...missing],{stdio:'inherit'})
}
