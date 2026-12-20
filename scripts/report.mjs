import {readFile,lstat,readdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {hash} from './cpp.mjs'

export const baseline=JSON.parse(await readFile(new URL('baseline.json',import.meta.url)))

export function buildReport({entry,files,manifest:{edition,version}},reference){
  const items=[...files].map(([name,data])=>[name,data.length,hash(data)]).sort(([a],[b])=>a<b?-1:1)
  const bytes=items.reduce((n,item)=>n+item[1],0)
  const entryBytes=files.get(entry).length
  const warnings=[]
  const growth=reference?.bytes>0 ? (bytes-reference.bytes)/reference.bytes : null
  if(entryBytes>25_000_000)warnings.push('L’HTML supera 25 MB.')
  if(growth!==null&&growth>0.1)warnings.push('Crescita superiore al 10% rispetto al riferimento.')
  return {edition,version,entry,entryBytes,files:items.length,bytes,
    sha256:items.length===1?items[0][2]:hash(JSON.stringify(items)),
    baseline:reference??null,growthPercent:growth===null?null:+(growth*100).toFixed(2),warnings}
}

// Il confronto include anche i file aggiunti dopo la build. Un collegamento
// esterno o un percorso imprevisto rendono l'intero risultato non verificato.
export async function checkFiles(directory,files){
  if(!(await lstat(directory)).isDirectory())throw Error('Cartella non verificabile.')
  const missing=new Set(files.keys())
  const parents=new Set([...files.keys()].flatMap(key=>key.split('/').slice(0,-1).map((_,i)=>key.split('/').slice(0,i+1).join('/'))))
  async function visit(prefix){
    for(const dirent of await readdir(resolve(directory,prefix),{withFileTypes:true})){
      const name=prefix+dirent.name
      if(dirent.isSymbolicLink())throw Error('Collegamento non ammesso nella distribuzione.')
      if(dirent.isDirectory()&&parents.has(name))await visit(name+'/')
      else if(!dirent.isFile()||!missing.delete(name))throw Error('Contenuto imprevisto nella distribuzione.')
      else if(!(await readFile(resolve(directory,name))).equals(files.get(name)))throw Error('Rigenera i file di '+name+'.')
    }
  }
  await visit('')
  if(missing.size)throw Error('Risorse mancanti. Ripeti la compilazione pulita.')
}

export async function checkFile(file,expected){
  if(!(await lstat(file)).isFile()||!(await readFile(file)).equals(expected))
    throw Error('File non allineato ai sorgenti. Ripeti la compilazione pulita.')
}
