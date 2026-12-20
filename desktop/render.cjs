'use strict'
const {spawn}=require('node:child_process')

// I campi sono controllati qui prima dell'avvio e di nuovo dal binario C++.
function validate(packet){
  if(!(packet instanceof Uint8Array)||packet.byteLength<128||packet.byteLength>84*1024*1024)
    throw Error('Dimensioni della scena non valide.')
  const f=new DataView(packet.buffer,packet.byteOffset,128)
  const read=i=>f.getFloat32(i*4,true)
  const width=read(2),height=read(3),passes=read(4),faces=read(6),layers=read(7)
  const inRange=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi
  if(read(0)!==7222||read(1)!==2||!inRange(read(8),0,3)||!inRange(width,16,4096)||!inRange(height,16,4096)||
    width*height>8400000||!inRange(passes,1,128)||!inRange(faces,1,500000)||!inRange(layers,0,5)||
    packet.byteLength!==128+faces*132+layers*1024*512*4)throw Error('Scena non valida.')
  return {size:width*height*4,passes}
}

function startJob(executable,packet,preview){
  const {size,passes}=validate(packet)
  const child=spawn(executable,[],{stdio:['pipe','pipe','ignore'],windowsHide:true,
    env:process.platform==='win32'?{SystemRoot:process.env.SystemRoot}:{}})
  let error
  function stop(message){
    error??=Error(message)
    child.kill()
  }
  const result=new Promise((resolve,reject)=>{
    const header=Buffer.alloc(8)
    let bytes=0,image,pass=0,last
    child.once('error',()=>stop('Il motore nativo non è disponibile.'))
    child.stdin.on('error',()=>{/* Il codice di uscita distingue scena errata e annullamento. */})
    child.stdout.on('error',()=>stop('Connessione al renderer interrotta.'))
    child.stdout.on('data',chunk=>{
      let i=0
      while(i<chunk.length&&!error){
        const target=image||header
        const end=Math.min(chunk.length,i+target.length-bytes)
        bytes+=chunk.copy(target,bytes,i,end)
        i=end
        if(bytes!==target.length)continue
        bytes=0
        if(!image){
          const length=header.readUInt32LE(4)
          if(header.readUInt32LE(0)!==++pass||pass>passes||
            (length!==0&&length!==size)||(pass===passes&&length!==size)){
            stop('Fotogramma non valido.');return
          }
          if(length)image=Buffer.alloc(length)
          continue
        }
        const frame={pass,progress:pass/passes,image:new Uint8Array(image.buffer,image.byteOffset,image.length),done:pass===passes}
        image=null
        if(frame.done)last=frame
        else try{preview(frame)}catch{stop('Anteprima interrotta.')}
      }
    })
    child.once('close',code=>{
      if(!error&&code===0&&last&&!bytes&&!image)resolve(last)
      else reject(error||Error(code===2?'Scena non valida.':'Il motore non ha completato il render.'))
    })
    const length=Buffer.alloc(4)
    length.writeUInt32LE(packet.byteLength)
    child.stdin.write(length)
    child.stdin.end(packet)
  })
  return {result,cancel:()=>stop('Render interrotto.')}
}

module.exports={startJob}
