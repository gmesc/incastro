import {installEngine} from './kernel.js'
import {simulate} from '../collisioni.js'

self.onmessage=async({data:{model,options,wasm}})=>{
  try{
    if(wasm)await installEngine(wasm)
    const result=simulate(model,{...options,progress:value=>self.postMessage({value})})
    result.backend=wasm?'worker-cpp':'worker-js'
    self.postMessage({result})
  }catch{self.postMessage({error:'Verifica interrotta. Riduci il numero di posizioni.'})}
}
