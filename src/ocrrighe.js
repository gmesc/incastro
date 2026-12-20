// Le stringhe delle coordinate TSV restano separate dal contenuto del
// documento. Ogni parola mantiene il rettangolo e il punteggio del motore.
export function readWords(tsv,gray,width,height){
  const words=[]
  for(const row of tsv.split('\n')){
    if(!row.startsWith('5\t'))continue
    const parts=row.split('\t'),[x,y,w,h,c]=parts.slice(6,11).map(Number)
    const raw=(parts[11]||'').trim().slice(0,256)
    if(!raw||![x,y,w,h,c].every(Number.isFinite)||x<0||y<0||w<=0||h<=0||x+w>width||y+h>height)continue
    const line=parts.slice(1,5).join('.')
    const word={raw,text:raw,x,y,w,h,confidence:Math.round(c),line}
    if(gray&&h>=8&&w*h<400000&&/\d/.test(raw))inspectNumber(word,gray,width,words.at(-1))
    words.push(word)
    if(words.length>=5000)break
  }
  return words
}

// Ricontrollo delle cifre sui pixel della scansione. Ogni intervallo
// corrisponde a colonne connesse da inchiostro, senza forzare una spaziatura.
function glyphs(gray,width,x,y,w,h){
  const runs=[]
  for(let i=x;i<x+w;i++){
    let top=Infinity,bottom=-1
    for(let j=y;j<y+h;j++)if(gray[j*width+i]<138){top=Math.min(top,j);bottom=j}
    if(bottom<0)continue
    const last=runs.at(-1)
    if(!last||i>last.end+1)runs.push({start:i,end:i,top,bottom})
    else{last.end=i;last.top=Math.min(last.top,top);last.bottom=Math.max(last.bottom,bottom)}
  }
  return runs
}

// Verifica che il primo carattere sia un anello barrato, anche quando
// il riconoscitore ha unito il simbolo del diametro alla prima cifra.
function slashedRing(g,gray,width){
  const {start,top,end,bottom}=g,w=end-start+1,h=bottom-top+1
  if(h<11||w<h*.78||w>h*1.14)return false
  const dark=(u,v)=>gray[(top+Math.round((h-1)*v))*width+start+Math.round((w-1)*u)]<152
  let diagonal=0,ring=0,voids=0
  for(let i=0;i<=10;i++){
    const t=.27+.046*i
    if([-.075,-.035,0,.035,.075].some(k=>dark(1-t+k,t)))diagonal++
    for(const k of [.08,.92])ring+=+dark(k,t)+ +dark(t,k)
    if(t<.45){voids+=+!dark(t,t)+ +!dark(1-t,1-t)}
  }
  return diagonal>=10&&ring>=22&&voids>=6
}

function inspectNumber(word,gray,width,previous){
  const {raw,x,y,w,h,confidence}=word
  const runs=glyphs(gray,width,x,y,w,h)
  if(!runs.length)return
  const height=r=>r.bottom-r.top+1
  const minHeight=h*.62
  if(/^\d{5,16}$/.test(raw)&&runs.length===raw.length&&runs.every(g=>height(g)>minHeight)){
    // Il centro ottico considera anche i margini della cifra 1, più
    // stretta delle altre. Un divario ordinario non crea un nuovo foro.
    const gap=runs.slice(1).map((g,i)=>g.start-runs[i].end-1)
    const median=gap.slice().sort((a,b)=>a-b)[Math.floor((gap.length-1)/2)]
    word.text=[...raw].map((digit,i)=>{
      const a=runs[i],b=runs[i+1]
      const far=b&&(b.start+b.end-a.start-a.end)/2>h*.94
      return digit+(far&&gap[i]>=Math.max(3,.26*h,1.9*median)?' ':'')
    }).join('')
  }
  // Separatore decimale presente sotto il corpo delle cifre e perso
  // nella trascrizione. Richiede un solo segno isolato fra due cifre.
  const number=/^(\d{2,4})(mm)?$/i.exec(raw)
  if(number&&runs.length===raw.length+1){
    const comma=runs.findIndex(g=>height(g)<.42*h&&g.top>y+.54*h&&g.end-g.start<.27*h)
    if(comma>0&&comma<number[1].length&&runs.every((g,i)=>i===comma||height(g)>.48*h))
      word.text=raw.slice(0,comma)+','+raw.slice(comma)
  }
  // In schemi U/V l'OCR può duplicare una sottile asta verticale.
  // Correggi solo un doppio 1 con un unico glifo stretto ben separato.
  if(confidence<75&&/^\d{1,4}\/\d{1,4}$/.test(raw)&&runs.length===raw.length-1){
    const at=raw.indexOf('11'),g=runs[at]
    if(g&&at===raw.lastIndexOf('11')&&g.end-g.start+1<h*.48&&runs.every(r=>height(r)>.65*h&&r.end-r.start<h*.83))
      word.text=raw.slice(0,at)+raw.slice(at+1)
  }
  const boundary=runs[raw.length]
  const separate=runs.length===raw.length||boundary&&boundary.start-runs[raw.length-1].end-1>.35*h
  if(/^\d{2,3}$/.test(raw)&&separate&&slashedRing(runs[0],gray,width)){
    word.text='Ø '+raw.slice(1)
    return
  }
  if(!/^\d/.test(raw)||!previous||previous.line!==word.line||h>300)return
  // Reintegra un Ø completamente omesso fra due parole solo se presente
  // nei pixel. Estendi anche la zona mostrata all'utilizzatore.
  const start=Math.max(previous.x+previous.w,x-Math.ceil(2.4*h))
  if(x-start<.9*h)return
  const between=glyphs(gray,width,start,y,x-start,h).filter(g=>height(g)>h*.65)
  if(between.length===1&&slashedRing(between[0],gray,width)){
    word.text='Ø '+word.text
    word.x=between[0].start
    word.w+=x-word.x
  }
}

// Rettangoli OCR in pixel (ruotati per la lettura) → punti PDF della
// pagina originale, indipendentemente dallo zoom della finestra.
export function pageRect(rect,frame){
  const {x,y,w,h,scale,pad,turn}=frame
  const u=(rect.x-pad)/scale,v=(rect.y-pad)/scale,a=rect.w/scale,b=rect.h/scale
  if(turn===90)return {x:x+v,y:y+h-u-a,w:b,h:a}
  if(turn===180)return {x:x+w-u-a,y:y+h-v-b,w:a,h:b}
  if(turn===270)return {x:x+w-v-b,y:y+u,w:b,h:a}
  return {x:x+u,y:y+v,w:a,h:b}
}

export function normalizeOCR(text){
  // Non interpretare una data di copyright come un diametro. Il testo
  // non normalizzato resta a disposizione per il riscontro sull'immagine.
  return text.normalize('NFKC').replace(/[−–—]/g,'-')
    .replace(/(^|\s)(?:[@©⊘∅⌀Øø]+[&%]?|Q@|[QO])(?=\s*\d{1,2}(?:[.,]\d+)?(?:mm\b|\b|[x×]))/gi,'$1Ø ')
    .replace(/(\d)\s*([.,])\s*(?=\d)/g,'$1$2')
    .replace(/(\d)\s*\/\s*(?=[+-]?\d)/g,'$1/')
    .replace(/(\d)\s*(?:x|X|×|✕|\*)\s*(?=\d)/g,'$1 × ')
    .replace(/\b([XU])\s*([+-]?\d+(?:[.,]\d+)?)\s*([YV])\s*(?=[+-]?\d)/gi,'$1 $2 $3 ')
    .replace(/(\d)(mm|kg)\b/gi,'$1 $2')
    .replace(/\s+/g,' ').trim()
}
const bounds=words=>{
  const x=Math.min(...words.map(w=>w.x)),y=Math.min(...words.map(w=>w.y))
  return {x,y,w:Math.max(...words.map(w=>w.x+w.w))-x,h:Math.max(...words.map(w=>w.y+w.h))-y}
}

export function ocrRows(words,frame){
  const groups=new Map()
  for(const word of words){
    if(!groups.has(word.line))groups.set(word.line,[])
    groups.get(word.line).push(word)
  }
  const lines=[]
  for(const list of groups.values()){
    const raw=list.map(w=>w.raw).join(' '),text=normalizeOCR(list.map(w=>w.text).join(' '))
    const nums=list.filter(w=>/\d/.test(w.raw))
    const confidence=Math.min(...(nums.length?nums:list).map(w=>w.confidence))
    lines.push({raw,text,rect:pageRect(bounds(list),frame),confidence,check:confidence<75||raw!==text})
  }
  return lines
}
