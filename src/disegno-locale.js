import {localPDF,inspectPage} from './pdfimport.js'
import {rasterShapes,assignShapes} from './pdfsagome.js'
import {whenClosed} from './runtime/dialog.js'

// Un’immagine rimane nel documento di lavoro, senza percorso locale, URL
// persistente o copia nel catalogo. Le scansioni non hanno una scala implicita.
async function scanSheet(file,canvas){
  const img=await createImageBitmap(file).catch(()=>null)
  if(!img)throw Error('Scansione non leggibile. Prova a salvarla come PNG o JPEG.')
  try{
    const {width,height}=img
    if(!(width&&height)||width*height>48000000)throw Error('Riduci la scansione a meno di 48 megapixel.')
    const scale=Math.min(1,4200/Math.max(width,height),Math.sqrt(5000000/(width*height)))
    canvas.width=Math.ceil(width*scale);canvas.height=Math.ceil(height*scale)
    const ctx=canvas.getContext('2d',{willReadFrequently:true})
    ctx.fillStyle='#fff'
    ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.drawImage(img,0,0,canvas.width,canvas.height)
    const view={width:canvas.width,height:canvas.height,transform:[1,0,0,1,0,0]}
    const shapes=rasterShapes(ctx.getImageData(0,0,canvas.width,canvas.height),1)
    return {view,content:{items:[]},lines:[],labels:[],arrows:[],hasImages:true,...assignShapes(shapes,view)}
  }finally{img.close()}
}

export function drawingSource(form,{reset,ready,status}){
  let seq=0,timer,task,doc,lib
  const dialog=form.closest('dialog')
  const current=t=>seq===t&&form.isConnected&&dialog.open
  function release(){
    seq++;clearTimeout(timer)
    task?.destroy().catch(()=>{})
    task=doc=lib=null
    if(dialog.open&&form.isConnected)reset()
  }
  whenClosed(form,release)
  function start(){
    clearTimeout(timer)
    const t=++seq
    timer=setTimeout(()=>{
      if(!current(t))return
      release()
      status('Lettura troppo lunga. Prova a ridurre il documento.',true)
    },30000)
    return t
  }
  async function page(n){
    if(!doc||!Number.isInteger(n)||n<1||n>doc.numPages)return
    const token=start()
    reset()
    status('Lettura pagina '+n+'…')
    try{
      const data=await doc.getPage(n)
      if(!current(token))return
      const canvas=document.createElement('canvas')
      const sheet=await inspectPage(data,lib,canvas)
      if(!current(token))return
      data.cleanup()
      ready({sheet,canvas,n,pages:doc.numPages})
    }catch(e){
      if(current(token))status('Pagina non leggibile. '+(e.message?.includes('complessa')?e.message:'Prova un estratto o una scansione.'),true)
    }finally{if(current(token))clearTimeout(timer)}
  }
  async function open(file){
    if(!file)return
    if(!file.size||file.size>32*1024*1024)return status('Usa un PDF o una scansione non vuoti, fino a 32 MB.',true)
    const scan=/\.(png|jpe?g|webp)$/i.test(file.name)||/^image\/(png|jpeg|webp)$/.test(file.type)
    if(!scan&&!/\.pdf$/i.test(file.name)&&file.type!=='application/pdf')
      return status('Scegli un PDF o una scansione in PNG, JPEG o WebP.',true)
    if(!scan&&!document.getElementById('pdf-modules'))return status('Per i PDF apri l’edizione completa o importa la pagina come immagine.',true)
    release()
    const token=start()
    status('Lettura del disegno sul dispositivo…')
    try{
      if(scan){
        const canvas=document.createElement('canvas'),sheet=await scanSheet(file,canvas)
        if(current(token))ready({sheet,canvas,n:1,pages:0})
        return
      }
      const data=new Uint8Array(await file.arrayBuffer())
      if(!current(token))return
      const opened=await localPDF(data,()=>current(token))
      if(!opened||!current(token)){opened?.task.destroy().catch(()=>{});return}
      task=opened.task;lib=opened.lib
      const pdf=await task.promise
      if(!current(token))return
      if(pdf.numPages>2500)throw Error('Scegli un estratto di massimo 2.500 pagine.')
      doc=pdf
      await page(1)
    }catch(e){
      if(!current(token))return
      release()
      status(e.name==='PasswordException'?'PDF protetto. Scegli una copia accessibile.':
        scan||/estratto|riconoscibile/.test(e.message)?e.message:'PDF non leggibile. Prova una scansione in PNG o JPEG.',true)
    }finally{if(current(token))clearTimeout(timer)}
  }
  return {open,page,release}
}
