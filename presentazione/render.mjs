// Render di studio alla stessa focale della scena WebGL. Solo in locale, in fase di produzione.
import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {spawn,spawnSync} from 'node:child_process'
import {once} from 'node:events'
import {readFile,writeFile} from 'node:fs/promises'
const shot=process.argv[2]||'materiali'
const width=Number(process.argv[3]||1280),samples=Number(process.argv[4]||12)
const box=shot==='materiali'?[8,1450,1372,1078]:[0,7490,3690,2460]
const height=Math.round(width*box[3]/box[2]/2)*2
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-sync','--enable-unsafe-swiftshader']})
const output=resolve('.build/regia',shot)
const chunks=[]
try{
  const page=await browser.newPage({viewport:{width:1120,height:780}})
  page.on('pageerror',e=>console.error(e))
  await page.exposeFunction('storeChunk',s=>{chunks.push(Buffer.from(s,'base64'))})
  await page.goto(pathToFileURL(resolve('.build/regia/prove.html')).href)
  await page.waitForFunction(()=>window.prova)
  await page.evaluate(async({box,width,height,samples})=>{
    const {controller,disegna,packScene}=prova
    disegna(box[0])
    const camera=controller.camera.clone()
    camera.clearViewOffset()
    camera.aspect=width/height
    camera.fov=2*Math.atan(box[3]/(2*box[1]))*180/Math.PI
    camera.updateProjectionMatrix();camera.updateMatrixWorld()
    const root=controller.root
    root.updateMatrixWorld(true)
    const packet=await packScene({root,camera,floor:0},{width,height,samples,preset:0,exposure:1.08})
    for(let i=0;i<packet.length;i+=393216){
      const chunk=packet.subarray(i,i+393216)
      let s=''
      for(let j=0;j<chunk.length;j+=16384)s+=String.fromCharCode(...chunk.subarray(j,j+16384))
      await storeChunk(btoa(s))
    }
  },{box,width,height,samples})
}finally{await browser.close()}
const packet=Buffer.concat(chunks)
// Stesso solido e stesso verso. Parti dal vertice opposto al lato più lungo
// per evitare prodotti fra due lati quasi paralleli attorno ai bordi fresati.
const data=new Float32Array(packet.buffer,packet.byteOffset)
for(let i=0;i<data[6];i++){
  const off=32+i*33
  const tri=data.subarray(off,off+33)
  const opposite=[0,1,2].map(i=>{
    const j=((i+1)%3)*3,k=((i+2)%3)*3
    return Math.hypot(tri[j]-tri[k],tri[j+1]-tri[k+1],tri[j+2]-tri[k+2])
  })
  const n=opposite.indexOf(Math.max(...opposite))
  if(!n)continue
  for(const [start,stride] of [[0,3],[9,3],[18,2],[30,1]]){
    const copy=tri.slice(start,start+3*stride)
    for(let j=0;j<3*stride;j++)tri[start+j]=copy[(j+n*stride)%(3*stride)]
  }
}
const header=Buffer.alloc(4)
header.writeUInt32LE(packet.length)
const renderer=spawn(resolve('.build/incastro-render'),[],{stdio:['pipe','pipe','inherit']})
const exited=once(renderer,'exit')
renderer.stdin.write(header)
renderer.stdin.end(packet)
let buf=Buffer.alloc(0),n=0,pass=0
const image=Buffer.alloc(width*height*4)
console.log(shot,width,height,samples,packet.length)
let expected=0
for await(const chunk of renderer.stdout){
  let c=chunk
  while(c.length){
    if(!expected){
      const l=Math.min(8-buf.length,c.length)
      buf=Buffer.concat([buf,c.subarray(0,l)])
      c=c.subarray(l)
      if(buf.length<8)continue
      pass=buf.readUInt32LE(0);expected=buf.readUInt32LE(4)
      buf=Buffer.alloc(0);n=0
      if(!expected)continue
    }
    const l=Math.min(expected-n,c.length)
    image.set(c.subarray(0,l),n)
    c=c.subarray(l);n+=l
    if(n===expected){
      if(pass===1||pass===samples||pass%16===0){
        const out=spawnSync('ffmpeg',['-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgba','-s',width+'x'+height,'-i','pipe:0','-frames:v','1','-q:v','1',output+'.jpg'],{input:image})
        if(out.status)throw Error(out.stderr.toString())
        console.log(shot+' · '+pass+'/'+samples)
      }
      if(pass===samples)await writeFile(output+'.rgba',image)
      expected=0
    }
  }
}
const [code]=await exited
if(code||pass!==samples)throw Error('Render incompleto · '+code)
