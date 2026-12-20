import {installEngine} from '../engine/kernel.js'
self.onmessage=async({data:{packet,wasm}})=>{
  try{
    const engine=await installEngine(wasm)
    const job=engine.renderer(packet)
    let last=0
    for(let i=0;i<job.samples;i++){
      for(let r=0;r<job.height;r+=16){
        const end=Math.min(r+16,job.height)
        job.rows(r,end,i)
        const now=performance.now()
        if(end<job.height&&now-last>250){
          last=now
          self.postMessage({progress:(i+end/job.height)/job.samples})
        }
      }
      const pass=i+1,done=pass===job.samples
      if(done||pass<=4||pass%4===0){
        const image=job.image()
        self.postMessage({image,pass,progress:pass/job.samples,done},[image.buffer])
      }
    }
  }catch(e){self.postMessage({error:e.message})}
}
