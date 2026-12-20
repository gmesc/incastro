import {resource,workerFor} from '../runtime/resources.js'
import {engine} from './kernel.js'
import {simulate} from '../collisioni.js'

export function checkMotion(model,options,signal,progress){
  // Le prove brevi danno una risposta immediata, senza costo di avvio.
  if(options.steps<=120&&model.parts.length<=80)return simulate(model,options)
  return background(model,options,signal,progress)
}
async function background(model,options,signal,progress){
  const {parts,drawers,devices,D,rear}=model
  let worker,cancel
  try{
    const wasm=engine()?await resource('kernel',signal):null
    worker=await workerFor('motion-worker',signal)
    signal.throwIfAborted()
    return await new Promise((resolve,reject)=>{
      cancel=()=>reject(signal.reason)
      signal.addEventListener('abort',cancel,{once:true})
      worker.onmessage=({data})=>{
        if(data.error)reject(Error(data.error))
        else if(data.result)resolve(data.result)
        else progress(data.value)
      }
      worker.onmessageerror=worker.onerror=()=>reject(Error('Calcolo non disponibile.'))
      worker.postMessage({model:{parts,drawers,devices,D,rear},options,wasm},wasm?[wasm.buffer]:[])
    })
  }catch(e){
    if(signal.aborted)throw signal.reason
    // Anche con i worker disattivati il medesimo controllo è disponibile.
    return simulate(model,options)
  }finally{
    if(cancel)signal.removeEventListener('abort',cancel)
    worker?.terminate()
  }
}
