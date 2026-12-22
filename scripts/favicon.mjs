// Generatore dei file sorgente. La compilazione ordinaria legge gli asset verificati.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {mkdir,writeFile} from 'node:fs/promises'

// Grey-800 per telaio, montante e ripiani. Solo il riempimento dei vani
// dipende dall'ambiente in cui compare il marchio.
const telaio='#1f2937'
const temi={
  sito:['#fbf2dc','#a8c5a0'],
  webapp:['#f5fbff','#29b6f0']
}

// Proporzioni del marchio 03A1. Lo sfondo pieno evita fessure fra i tracciati.
function marchio([luce,frontali]){
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" role="img" aria-label="Incastro">'+
    '<path fill="'+telaio+'" d="M8 10.5H92V89.5H8Z"/>'+
    '<path fill="'+luce+'" d="M17 19.5H57V56.5H17ZM17 65.5H57V80.5H17Z"/>'+
    '<path fill="'+frontali+'" d="M66 19.5H83V36.5H66ZM66 45.5H83V80.5H66Z"/></svg>\n'
}

// Griglia da 16 px. I divisori e i due ripiani occupano due pixel interi.
// Sulla schermata Home la piattaforma applica una propria maschera.
function disegno([luce,frontali],lato,home=false){
  const fondo=home?'<rect x="-2" y="-2" width="20" height="20"':'<rect width="16" height="16" rx="2.5"'
  const vista=home?'-2 -2 20 20':'0 0 16 16'
  return '<svg xmlns="http://www.w3.org/2000/svg" width="'+lato+'" height="'+lato+'" viewBox="'+vista+'">\n'+
    '  '+fondo+' fill="'+telaio+'"/>\n'+
    '  <path fill="'+luce+'" d="M2 2h7v7H2zM2 11h7v3H2z"/>\n'+
    '  <path fill="'+frontali+'" d="M11 2h3v3h-3zM11 7h3v7h-3z"/>\n</svg>\n'
}
async function raster(colori,n){
  const svg=disegno(colori,n,n===180)
  const canvas=createCanvas(n,n)
  const image=await loadImage(Buffer.from(svg))
  canvas.getContext('2d').drawImage(image,0,0,n,n)
  return canvas
}
// DIB a 32 bit, leggibile anche dai client ICO che non supportano PNG
// incorporati. La maschera monocromatica ha righe allineate a 32 bit.
function bitmap(canvas){
  const n=canvas.width,passo=4*Math.ceil(n/32),fine=40+n*n*4
  const px=canvas.getContext('2d').getImageData(0,0,n,n).data
  const bytes=Buffer.alloc(fine+n*passo)
  bytes.writeUInt32LE(40)
  bytes.writeUInt32LE(n,4)
  bytes.writeUInt32LE(2*n,8)
  bytes.writeUInt16LE(1,12)
  bytes.writeUInt16LE(32,14)
  bytes.writeUInt32LE(n*n*4,20)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const src=((n-y-1)*n+x)*4,dst=40+(y*n+x)*4
    bytes[dst]=px[src+2]
    bytes[dst+1]=px[src+1]
    bytes[dst+2]=px[src]
    bytes[dst+3]=px[src+3]
    if(!px[src+3])bytes[fine+y*passo+(x>>3)]|=128>>(x%8)
  }
  return bytes
}
function contenitore(immagini){
  const indice=Buffer.alloc(6+16*immagini.length)
  indice.writeUInt16LE(1,2)
  indice.writeUInt16LE(immagini.length,4)
  let posizione=indice.length
  for(const [i,bytes] of immagini.entries()){
    const o=6+i*16
    indice[o]=bytes.readUInt32LE(4)
    indice[o+1]=bytes.readUInt32LE(8)/2
    indice.writeUInt16LE(1,o+4)
    indice.writeUInt16LE(32,o+6)
    indice.writeUInt32LE(bytes.length,o+8)
    indice.writeUInt32LE(posizione,o+12)
    posizione+=bytes.length
  }
  return Buffer.concat([indice,...immagini])
}
for(const [tipo,colori] of Object.entries(temi)){
  const nome=tipo==='sito'?'marchio-sito.svg':'marchio.svg'
  await writeFile(new URL('../src/'+nome,import.meta.url),marchio(colori))
  const dir=new URL('../src/favicon/'+tipo+'/',import.meta.url)
  await mkdir(dir,{recursive:true})
  const scrivi=(nome,dati)=>writeFile(new URL(nome,dir),dati)
  await scrivi('favicon.svg',disegno(colori,32))
  const taglie=[16,32,48],immagini=[]
  for(const n of taglie){
    const canvas=await raster(colori,n)
    immagini.push(bitmap(canvas))
    await scrivi('favicon-'+n+'.png',canvas.toBuffer('image/png'))
  }
  await scrivi('favicon.ico',contenitore(immagini))
  await scrivi('apple-touch-icon.png',(await raster(colori,180)).toBuffer('image/png'))
  console.log(tipo+' · SVG, ICO, PNG 16/32/48 e schermata Home 180')
}
