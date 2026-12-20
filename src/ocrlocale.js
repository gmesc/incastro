import {resource,workerFor} from './runtime/resources.js'
import {ocrRows} from './ocrrighe.js'

// Il rettangolo è nello spazio della pagina a scala 1 di PDF.js.
// La lettura di un'area può usare più pixel per mm rispetto all'anteprima.
function frameFor(view,rect,turn,scale){
  const {x,y,w,h}=rect||{x:0,y:0,w:view.width,h:view.height}
  const pad=18,vertical=turn===90||turn===270
  const width=Math.ceil((vertical?h:w)*scale)+pad*2,height=Math.ceil((vertical?w:h)*scale)+pad*2
  if(width*height>8000000||Math.max(width,height)>6400)throw Error()
  return {x,y,w,h,scale,turn,pad,width,height}
}
function orientation({turn,pad,w,h,scale}){
  if(turn===90)return [0,1,-1,0,pad+h*scale,pad]
  if(turn===180)return [-1,0,0,-1,pad+w*scale,pad+h*scale]
  if(turn===270)return [0,-1,1,0,pad,pad+w*scale]
  return [1,0,0,1,pad,pad]
}
async function readPixels({canvas,view,doc,area,turn,signal}){
  const original=Math.min(canvas.width/view.width,canvas.height/view.height)
  const scale=area?Math.min(7,5400/Math.max(area.w,area.h),Math.sqrt(6000000/(area.w*area.h))):original
  const frame=frameFor(view,area,turn,scale)
  const surface=document.createElement('canvas')
  const {width,height,x,y,w,h}=frame
  surface.width=width;surface.height=height
  const ctx=surface.getContext('2d',{alpha:false,willReadFrequently:true})
  try{
    ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height)
    ctx.setTransform(...orientation(frame))
    if(area&&scale>original*1.15){
      const page=await doc.getPage(+canvas.dataset.page)
      signal.throwIfAborted()
      ctx.beginPath();ctx.rect(0,0,w*scale,h*scale);ctx.clip()
      const viewport=page.getViewport({scale,offsetX:-x*scale,offsetY:-y*scale})
      const render=page.render({canvasContext:ctx,viewport,annotationMode:0,intent:'print',background:'#fff'})
      const cancel=()=>render.cancel()
      signal.addEventListener('abort',cancel,{once:true})
      try{await render.promise}finally{
        signal.removeEventListener('abort',cancel)
        page.cleanup()
      }
    }else{
      ctx.drawImage(canvas,x*original,y*original,w*original,h*original,0,0,w*scale,h*scale)
    }
    return {pixels:ctx.getImageData(0,0,width,height).data,frame}
  }finally{surface.width=0}
}

export async function readScan(options){
  const {language,layout,signal,onProgress}=options
  const {pixels,frame}=await readPixels(options)
  signal.throwIfAborted()
  const names=language.split('+')
  const [wasm,...trained]=await Promise.all(['wasm',...names].map(k=>resource('ocr-'+k,signal)))
  const models=Object.fromEntries(names.map((name,i)=>[name,trained[i]]))
  let worker,timer,stop
  try{
    worker=await workerFor('ocr-worker',signal)
    signal.throwIfAborted()
    const words=await new Promise((resolve,reject)=>{
      stop=()=>reject(new Error('Lettura interrotta'))
      signal.addEventListener('abort',stop,{once:true})
      timer=setTimeout(stop,90000)
      worker.onerror=worker.onmessageerror=stop
      worker.onmessage=({data})=>{
        if(data.failed)stop()
        else if(data.words)resolve(data.words)
        else onProgress(data.progress)
      }
      const {width,height,scale}=frame
      worker.postMessage({pixels,width,height,language,layout,models,wasm,
        dpi:Math.max(70,Math.round(scale*72))},[pixels.buffer,wasm.buffer,...trained.map(t=>t.buffer)])
    })
    return ocrRows(words,frame)
  }finally{
    if(stop)signal.removeEventListener('abort',stop)
    clearTimeout(timer)
    worker?.terminate()
  }
}

// Ingrandimento della riga sorgente. La rotazione riguarda soltanto
// questo dettaglio e la lettura, mai il sistema di riferimento del pezzo.
export function linePreview(canvas,view,rect,turn){
  const scale=Math.min(canvas.width/view.width,canvas.height/view.height)
  const {x,y,w,h}=rect,detail=document.createElement('canvas')
  const s=Math.min(scale,1450/Math.max(w,h))
  const frame=frameFor(view,rect,turn,s)
  detail.width=frame.width;detail.height=frame.height
  const ctx=detail.getContext('2d')
  ctx.fillStyle='#fff';ctx.fillRect(0,0,detail.width,detail.height)
  ctx.setTransform(...orientation(frame))
  ctx.drawImage(canvas,(x-1)*scale,(y-1)*scale,(w+2)*scale,(h+2)*scale,-s,-s,(w+2)*s,(h+2)*s)
  detail.setAttribute('aria-label','Dettaglio della scansione originale')
  return detail
}
