import {workerFor,resource} from '../runtime/resources.js'

// Lo stesso pacchetto binario è consumato dal processo C++ locale o da
// un worker isolato. Nessuna trasmissione dei dati del progetto al server.
export async function renderPacket(packet,signal,update){
  signal.throwIfAborted()
  if(window.incastroDesktop?.render){
    const bridge=window.incastroDesktop
    const cancel=()=>bridge.cancel()
    signal.addEventListener('abort',cancel,{once:true})
    try{await bridge.render(packet,frame=>{if(!signal.aborted)update(frame)})}
    finally{signal.removeEventListener('abort',cancel)}
    return
  }
  const wasm=await resource('kernel',signal)
  const worker=await workerFor('render-worker',signal)
  let cancel
  try{
    signal.throwIfAborted()
    await new Promise((resolve,reject)=>{
      cancel=()=>reject(signal.reason)
      signal.addEventListener('abort',cancel,{once:true})
      worker.onmessage=({data})=>{
        if(data.error){reject(Error(data.error));return}
        try{update(data)}catch(e){reject(e);return}
        if(data.done)resolve()
      }
      worker.onerror=worker.onmessageerror=()=>reject(Error('Calcolo interrotto. Prova una risoluzione minore.'))
      worker.postMessage({packet,wasm},[packet.buffer,wasm.buffer])
    })
  }finally{
    if(cancel)signal.removeEventListener('abort',cancel)
    worker.terminate()
  }
}
