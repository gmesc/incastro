import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {compiler,root} from '../scripts/cpp.mjs'

// Il marchio è la stessa grafica vettoriale usata dal pulsante Progetto.
export async function icon(dir){
  const svg=await readFile(resolve(root,'src/marchio.svg'),'utf8')
  const logo=await loadImage(Buffer.from(svg.replace('<svg ','<svg width="1024" height="1024" ')))
  const canvas=createCanvas(1024,1024)
  const c=canvas.getContext('2d')
  c.shadowColor='rgba(0,25,45,.21)'
  c.shadowBlur=38;c.shadowOffsetY=14
  c.beginPath();c.roundRect(90,90,844,844,186)
  const paint=c.createLinearGradient(0,90,0,934)
  paint.addColorStop(0,'#ffffff');paint.addColorStop(1,'#e3eef4')
  c.fillStyle=paint;c.fill()
  c.shadowColor='transparent'
  c.drawImage(logo,137,137,750,750)
  const base=resolve(dir,'Incastro')
  await writeFile(base+'.png',canvas.toBuffer('image/png'))
  if(process.platform!=='darwin')return base+'.png'
  const set=base+'.iconset'
  await mkdir(set)
  for(const n of [16,32,128,256,512])for(const k of [1,2]){
    const mini=createCanvas(n*k,n*k),ctx=mini.getContext('2d')
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(canvas,0,0,n*k,n*k)
    await writeFile(resolve(set,'icon_'+n+'x'+n+(k===2?'@2x':'')+'.png'),mini.toBuffer('image/png'))
  }
  compiler('iconutil',['-c','icns',set,'-o',base+'.icns'])
  return base+'.icns'
}
