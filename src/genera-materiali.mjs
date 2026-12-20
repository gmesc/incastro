// Facoltativo: rigenera le cinque mappe locali (Node e cwebp).
// Lo sviluppo della vena segue U. Lo stesso WebP alimenta il campione e il modello.
import {mkdir,writeFile,readFile,mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
const dest=new URL('./materiali/',import.meta.url)
await mkdir(dest,{recursive:true})
const clamp=x=>Math.max(0,Math.min(255,Math.round(x)))
const mix=(a,b,t)=>a+(b-a)*t*t*(3-2*t)
function grain(seed){
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)-.5
  const f=Float32Array.from({length:512*512},()=>rand()*2)
  function at(x,y){
    const i=Math.floor(x),j=Math.floor(y)
    const a=i&511,b=(i+1)&511,c=(j&511)<<9,d=((j+1)&511)<<9
    return mix(mix(f[a|c],f[b|c],x-i),mix(f[a|d],f[b|d],x-i),y-j)
  }
  return {at,rand}
}
const recipes={
  rovere:{seed:29164,rgb:[212,179,137],ring:104,bend:.7,porosity:1,contrast:1},
  betulla:{seed:8146,rgb:[230,207,167],ring:81,bend:1.05,porosity:.26,contrast:.60},
  noce:{seed:1171,rgb:[139,91,62],ring:82,bend:1.45,porosity:.54,contrast:1.32},
  mdf:{seed:70,rgb:[192,151,106]},bianco:{seed:75,rgb:[242,241,236]}
}
async function bake(name,{seed,rgb,ring,bend,porosity,contrast}){
  const {at,rand}=grain(seed)
  const oak=name==='rovere',walnut=name==='noce',mdf=name==='mdf'
  const w=ring?2560:1024,h=w/2
  const buf=Buffer.alloc(w*h*3)
  const knots=Array.from({length:6},(_,k)=>[rand()*.88+.5,(k+.4+rand()*.5)/6,.028+rand()*.031,.009+rand()*.008])
  let pixel=0
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const s=i/w,t=j/h
    let l=0,tone=0
    if(ring){
      const fibre=t+bend*(.014*at(s*1.5,t*5)+.0024*at(s*5,t*15)+.00054*at(s*17,t*45)+.00012*at(s*90,t*110))
      // L'arco degli anelli si apre e si richiude nella sezione tangenziale.
      let cut=fibre,medulla=0
      for(const [kx,ky,rx,ry] of knots){
        const dx=(s-kx)/rx,dy=(fibre-ky)/ry
        const r2=dx*dx+dy*dy
        if(r2>90)continue
        cut-=ry*dy*.75*Math.exp(-r2*.26)
        medulla+=Math.exp(-r2*2)*(.5+.2*at(s*42,t*100))+.18*Math.exp(-r2*.1)*Math.sin(r2*1.9)
      }
      const a=(s-.36)*1.65+(walnut?-.32:.03)+.018*at(s*4,t*8)
      const v=cut-.30-.03*at(s*1.7,0)
      const v2=cut-.76+.012*at(s*2,23)
      const hollow=Math.exp(-v*v*43)*(.127-.058*a*a)+Math.exp(-v2*v2*47)*(.093-.06*(a-.5)**2)
      const log=cut-hollow*bend
      const q=ring*(log+.0044*at(s*1.6,log*22)+.00074*at(s*4,cut*56))
      const phase=(q+.117*at(s*3,q*.78)+.046*at(s*33,cut*260))*Math.PI*2
      const early=Math.max(0,Math.sin(phase))**3
      const late=Math.max(0,-Math.cos(phase))**5
      const vessel=Math.max(0,at(s*162,cut*1270)-.22)
      const rays=oak?Math.max(0,at(s*43,cut*650)-.44)*Math.max(0,at(s*56,cut*130)+.4):0
      const micro=at(s*101,cut*1500)
      const flecks=at(s*24,cut*840)
      const mottling=10*at(s*2.1,cut*12)+5.6*at(s*5,cut*66)+4.5*at(s*3,log*169)
      const bands=6.7*at(s*2.2,q*.64)+4.4*at(s*2,q*2.4)+4.6*at(s*12,q*.4)
      l=contrast*(mottling+bands+4*flecks+5*micro+2.8*late-8.4*early-56*medulla)
        +porosity*(4-32*vessel-66*vessel*early+39*rays)+rand()*7
      tone=at(s*3,cut*17)*3+bands*.24
      if(walnut)l+=8*at(s*1.25,cut*7)+4*at(s*3,cut*36)
    }else if(mdf){
      const dust=at(i*.19,j*.23)
      const strand=at((i+j*.57)*.22,(j-i*.57)*.96)+at((i-j*.91)*.18,(i*.91+j)*.94)
      l=rand()*20+at(i*.038,j*.038)*4+dust*6+strand*7
      if(strand< -1.43)l-=26
      if(strand>1.4)l+=23
      tone=dust*2
    }else l=at(i*.53,j*.55)*2.6+rand()*2.8+at(i*.059,j*.059)*.7
    buf[pixel++]=clamp(rgb[0]+l*.92+tone*.5)
    buf[pixel++]=clamp(rgb[1]+l)
    buf[pixel++]=clamp(rgb[2]+l*1.01-tone)
  }
  const input=Buffer.concat([Buffer.from(`P6\n${w} ${h}\n255\n`),buf])
  // Due file temporanei evitano lo stallo simultaneo delle pipe di cwebp.
  const tmp=await mkdtemp(join(tmpdir(),'incastro-webp-'))
  try{
    const src=join(tmp,'in.ppm'),out=join(tmp,'out.webp')
    await writeFile(src,input)
    const proc=spawnSync('cwebp',['-quiet','-q',ring?'91':mdf?'87':'91','-m','5','-o',out,'--',src],{timeout:30000})
    if(proc.status!==0)throw Error(proc.error?.message||proc.stderr.toString())
    const bytes=await readFile(out)
    console.log(name, w+' × '+h, Math.round(bytes.length/1024)+' KiB')
    return bytes
  }finally{await rm(tmp,{recursive:true,force:true})}
}
for(const [name,recipe] of Object.entries(recipes)){
  if(process.argv.length>2&&!process.argv.includes(name))continue
  await writeFile(new URL(name+'.webp',dest),await bake(name,recipe))
}
