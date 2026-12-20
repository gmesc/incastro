import {readReference} from './read3d.js'
import {recognize} from '../riconoscimento.js'

self.onmessage=async({data:{file,model,source,opts}})=>{
  try{
    const geometry=file?await readReference(file):model
    const options=opts||{unit:geometry.unit,up:geometry.up,swap:false,reverse:false,align:true,tol:.2}
    const initial=recognize(geometry,options,source)
    // La trasformazione usata dal riconoscitore non serve alla vista.
    delete initial.frame.point
    const transfer=[initial.byFace.buffer]
    if(file)transfer.push(geometry.positions.buffer)
    self.postMessage({initial,model:file?geometry:null},transfer)
  }catch(e){self.postMessage({error:e.message||'Modello non valido.'})}
}
