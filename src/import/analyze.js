import {workerFor} from '../runtime/resources.js'

export async function analyze(payload){
  if(payload.file&&(!payload.file.size||payload.file.size>32*1024*1024))
    throw Error('Scegli un modello non vuoto fino a 32 MiB.')
  if(document.getElementById('lettura3d'))throw Error('Una lettura è già in corso.')
  const progress=document.createElement('dialog')
  progress.id='lettura3d'
  progress.setAttribute('aria-label','Lettura del modello')
  progress.innerHTML='<div class="modalbody"><p role="status">Analizzo i pannelli e le lavorazioni…</p>'+
    '<button type="button" class="outline">Interrompi</button></div>'
  document.body.append(progress)
  const controller=new AbortController(),{signal}=controller
  const stop=()=>controller.abort(Error('Lettura del modello interrotta.'))
  progress.querySelector('button').onclick=stop
  progress.oncancel=stop
  let worker
  const limit=setTimeout(()=>controller.abort(Error('Tempo esaurito. Riduci la complessità del modello.')),30000)
  try{
    progress.showModal()
    worker=await workerFor('import-worker',signal)
    signal.throwIfAborted()
    return await new Promise((resolve,reject)=>{
      signal.addEventListener('abort',()=>reject(signal.reason),{once:true})
      worker.onmessage=({data})=>data.error?reject(Error(data.error)):resolve(data)
      worker.onmessageerror=worker.onerror=()=>reject(Error('Impossibile analizzare il modello 3D.'))
      worker.postMessage(payload)
    })
  }finally{
    clearTimeout(limit)
    worker?.terminate()
    progress.close();progress.remove()
  }
}
