import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'

export const decorativo=svg=>svg.trim().replace('role="img" aria-label="Incastro"','aria-hidden="true"')
export const sitoIcone=['favicon.ico','favicon-16.png','favicon-32.png','favicon-48.png','apple-touch-icon.png','favicon.svg']

// La presentazione è una cartella statica. La webapp mantiene il documento
// autosufficiente e i percorsi delle risorse protette restano invariati.
export async function faviconLinks(tipo,prefisso='./'){
  if(tipo==='sito')return (await Promise.all(sitoIcone.map(async nome=>{
    const file=new URL('../src/favicon/sito/'+nome,import.meta.url)
    const versione=createHash('sha256').update(await readFile(file)).digest('hex').slice(0,12)
    const url=prefisso+nome+'?v='+versione
    if(nome==='apple-touch-icon.png')return '<link rel="apple-touch-icon" sizes="180x180" href="'+url+'">'
    const lato=nome.match(/-(\d+)\.png$/)?.[1]
    const mime=lato?'image/png':nome.endsWith('.ico')?'image/x-icon':'image/svg+xml'
    const sizes=lato?lato+'x'+lato:nome.endsWith('.ico')?'16x16 32x32 48x48':'any'
    return '<link rel="icon" type="'+mime+'" sizes="'+sizes+'" href="'+url+'">'
  }))).join('\n')
  if(tipo!=='webapp')throw Error('Icone non disponibili per '+tipo)
  const leggi=nome=>readFile(new URL('../src/favicon/webapp/'+nome,import.meta.url))
  const png=async nome=>'data:image/png;base64,'+(await leggi(nome)).toString('base64')
  const svg='data:image/svg+xml,'+encodeURIComponent((await leggi('favicon.svg')).toString().trim())
  return [
    '<link rel="icon" type="image/png" sizes="32x32" href="'+await png('favicon-32.png')+'">',
    '<link rel="icon" type="image/svg+xml" sizes="any" href="'+svg+'">',
    '<link rel="apple-touch-icon" sizes="180x180" href="'+await png('apple-touch-icon.png')+'">'
  ].join('\n')
}
