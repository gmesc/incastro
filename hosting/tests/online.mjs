import {verify} from './verify.mjs'

// Il processo di pubblicazione passa il dato direttamente dalla memoria.
if(process.stdin.isTTY)process.exit(2)
const chunks=[]
for await(const chunk of process.stdin)chunks.push(chunk)
const pass=Buffer.concat(chunks)
for(const chunk of chunks)chunk.fill(0)
try{
  if(pass.length!==24||!/^[a-zA-Z0-9_-]{24}$/.test(pass.toString('ascii')))throw Error()
  const origin='https://incastro.insegnai.ch'
  const redirect=await fetch('http://incastro.insegnai.ch/',{method:'GET',redirect:'manual',signal:AbortSignal.timeout(12000)})
  if(![301,302,307,308].includes(redirect.status)||redirect.headers.get('location')!==origin+'/')
    throw Object.assign(new Error(),{safeReason:'Reindirizzamento HTTPS da verificare'})
  await redirect.body?.cancel()
  console.log('Passaggio automatico da HTTP a HTTPS verificato')
  await verify({origin,pass})
}catch(e){
  console.error(e.safeReason||'Collaudo online interrotto')
  process.exitCode=1
}finally{pass.fill(0)}
