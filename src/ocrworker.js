import {readWords} from './ocrrighe.js'

// Un worker per lettura. Riceve i pixel della vista e le risorse già
// incorporate, non il PDF. Nessun caricamento esterno o cache su disco.
async function unpack(bytes){
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}
function grayscale(rgba,w,h){
  // PGM binario, letto direttamente nel filesystem virtuale di Tesseract.
  const header=new TextEncoder().encode('P5\n'+w+' '+h+'\n255\n')
  const data=new Uint8Array(header.length+w*h),gray=data.subarray(header.length)
  data.set(header)
  for(let i=0,j=0;i<gray.length;i++,j+=4)gray[i]=(77*rgba[j]+150*rgba[j+1]+29*rgba[j+2])>>8
  return {data,gray}
}
self.onmessage=async({data:{pixels,width,height,language,models,wasm,dpi,layout}})=>{
  try{
    if(!pixels||width*height>8000000||pixels.length!==width*height*4)throw Error()
    const wasmBinary=await unpack(wasm)
    const core=await TesseractCore({
      wasmBinary,printErr:()=>{},
      // Emscripten chiede il nome del modulo anche se i byte sono in memoria.
      locateFile:()=>'memory:ocr',
      TesseractProgress:p=>self.postMessage({progress:Math.min(99,Math.max(1,Math.round(p)))})
    })
    for(const lang of language.split('+')){
      const trained=await unpack(models[lang])
      core.FS.writeFile('/'+lang+'.traineddata',trained,{canOwn:true})
    }
    const {data,gray}=grayscale(pixels,width,height)
    const api=new core.TessBaseAPI()
    try{
      if(api.Init('/',language,1)!==0)throw Error()
      core.FS.writeFile('/input',data)
      if(api.SetImageFile(1,0)!==0)throw Error()
      // 11 per disegni con testo sparso, 6 per una tabella, 7 per
      // una singola riga isolata, anche dopo la rotazione della vista.
      api.SetPageSegMode(layout)
      api.SetSourceResolution(dpi)
      if(api.Recognize(null)!==0)throw Error()
      self.postMessage({words:readWords(api.GetTSVText(0),gray,width,height)})
    }finally{api.End();core.destroy(api)}
  }catch{self.postMessage({failed:true})}
}
