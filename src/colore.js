import {paintZone,tonesOf,groundTone} from './zone-colore.js'
import {faceKeys,thicknessAxis,sheetColour,paintFaces,mats,validPart} from './finiture.js'

// Colore delle parti: la logica, senza interfaccia.
//   dal foglio  il colore è del materiale e resta nella chiave del piano di taglio
//   a mano      `q.paint`: il pezzo resta sul foglio grezzo e riceve la nota di finitura
// Le pennellate lavorano su una copia della mappa `paint`; il progetto cambia
// solo quando chi le raccoglie le conferma.

// Faccia toccata nel modello: `axis` è la normale, `side` il suo verso.
// `lo` e `hi` sono del pezzo nel suo mobile: un modulo della fila posteriore è
// girato di mezzo giro, e il verso letto nel modello si ribalta su x e su z.
export const turnedSide=(o,axis,side)=>o.turned&&axis!==1?-side:side
export const faceKey=(o,axis,side)=>axis>=0&&axis===thicknessAxis(o)?(turnedSide(o,axis,side)<0?'lo':'hi'):'edge'

// Scatola del vano nelle coordinate del suo mobile: dalla faccia a vista
// della schiena al filo anteriore della cassa.
export function bayBox(q,m,bay){
  const o=m.openings?.[bay]
  if(!o)return null
  const y=o.y??q.base+q.t,height=o.height??m.H
  return {min:[o.x,y,-m.D],max:[o.x+o.width,y+height,0]}
}
// Il vano in cui cade un punto del fronte, oppure -1.
export function bayAt(q,m,[x,y]){
  for(let i=0;i<(m.openings?.length||0);i++){
    const b=bayBox(q,m,i)
    if(x>=b.min[0]&&x<=b.max[0]&&y>=b.min[1]&&y<=b.max[1])return i
  }
  return -1
}
// Tutte le facce che guardano dentro la scatola: i pezzi che la chiudono danno
// la faccia rivolta all'interno; ripiani e separatori che le stanno dentro, tutte e due.
const shell=new Set(['side','top','bottom','divider','shelf','partition','back'])
export function facesInside(box,parts,tol=.6){
  const faces=[]
  for(const o of parts){
    const k=thicknessAxis(o)
    if(!shell.has(o.role)||o.drawer||k==null)continue
    const lo=o.xyz[k],hi=lo+o.size[k]
    if(![0,1,2].every(j=>j===k||Math.min(o.xyz[j]+o.size[j],box.max[j])-Math.max(o.xyz[j],box.min[j])>1))continue
    // La schiena può stare in cava, più avanti del filo posteriore dei fianchi.
    if(o.role==='back'){if(hi<box.max[2]-1)faces.push({id:o.id,face:'hi'})}
    else if(Math.abs(lo-box.max[k])<=tol)faces.push({id:o.id,face:'lo'})
    else if(Math.abs(hi-box.min[k])<=tol)faces.push({id:o.id,face:'hi'})
    else if(['shelf','partition'].includes(o.role)&&lo>box.min[k]+tol&&hi<box.max[k]-tol)faces.push({id:o.id,face:'lo'},{id:o.id,face:'hi'})
  }
  return faces
}
export const facesOfBay=(q,m,bay,parts=m.parts)=>{
  const box=bayBox(q,m,bay)
  return box?facesInside(box,parts):[]
}

// Una pennellata: colora (o, senza colore, ripulisce) le facce indicate.
// Restituisce una mappa nuova; le voci rimaste vuote spariscono.
export function brush(paint,faces,hex){
  const next=structuredClone(paint||{})
  for(const {id,face,bay,base} of faces){
    const c=hex?.toLowerCase()||''
    const value=bay==null?c:paintZone(next[id]?.[face]??base,bay,c)
    if(value)(next[id]??={})[face]=value
    else if(next[id]){
      delete next[id][face]
      if(!Object.keys(next[id]).length)delete next[id]
    }
  }
  return next
}
export const wholePiece=id=>faceKeys.map(face=>({id,face}))
// Quante facce e quanti pezzi distinguono due mappe.
export function paintDiff(before={},after={}){
  let faces=0
  const pieces=new Set()
  for(const id of new Set([...Object.keys(before),...Object.keys(after)]))for(const k of faceKeys)
    if(JSON.stringify(before[id]?.[k])!==JSON.stringify(after[id]?.[k])){faces++;pieces.add(id)}
  return {faces,pieces:pieces.size}
}
// La mappa scritta nel progetto: solo pezzi che esistono, in ordine stabile.
export function withPaint(q,paint,known){
  const next=structuredClone(q),rows=Object.keys(paint||{}).filter(id=>validPart(id)&&(!known||known.has(id))&&faceKeys.some(k=>paint[id][k])).sort()
  if(rows.length)next.paint=Object.fromEntries(rows.map(id=>[id,Object.fromEntries(faceKeys.filter(k=>paint[id][k]).map(k=>[k,paint[id][k]]))]))
  else delete next.paint
  return next
}
// Colore del foglio del mobile: per l'MDF è la tinta in massa già prevista.
export function setSheet(q,hex){
  const next=structuredClone(q),key=q.mat==='mdf'?'mdfTint':'sheetTint'
  if(hex)next[key]=hex.toLowerCase()
  else delete next[key]
  return next
}

// Ciò che è colorato in un mobile, una riga per voce. `find` dà il pezzo dal
// suo codice: in composizione un fianco in comune vive fuori dal modulo.
export function colouredRows(q,m,find=id=>m.parts.find(o=>o.id===id)){
  const rows=[],sheet=sheetColour(q)
  if(sheet){
    const n=m.parts.filter(o=>o.tint===sheet&&!q.finishes?.[o.id]).length
    rows.push({via:'sheet',key:'sheet',title:'Foglio del mobile',detail:mats[q.mat][0]+' · '+n+(n===1?' pezzo':' pezzi'),colours:[sheet]})
  }
  for(const [id,f] of Object.entries(q.finishes||{})){
    const o=f.tint&&find(id)
    if(o)rows.push({via:'sheet',key:'tint:'+id,id,title:id+' · '+o.name,detail:f.offer?f.offer.name+' · articolo dello Shop':mats[f.mat][0],colours:[f.tint],fixed:!!f.offer})
  }
  for(const [id,a] of Object.entries(q.paint||{})){
    const o=find(id),colours=tonesOf(a)
    rows.push(o?{via:'hand',key:'paint:'+id,id,title:id+' · '+o.name,detail:paintFaces(o,o.paint||a),colours}:
      {via:'idle',key:'paint:'+id,id,title:id+' · pezzo non presente',detail:'colore a mano rimasto nel progetto',colours})
  }
  // Una tinta annotata che il materiale di adesso non usa resta in vista, e si può togliere.
  const spare=q.mat==='mdf'?q.sheetTint:q.mdfTint
  if(spare)rows.push({via:'idle',key:'spare',title:q.mat==='mdf'?'Colore del foglio non in uso':'Colore MDF ricordato',
    detail:q.mat==='mdf'?'con l’MDF vale la tinta dell’MDF':'in uso solo se il mobile torna in MDF',colours:[spare]})
  return rows
}
// Toglie una voce dell'elenco. Il materiale del pezzo resta quello che era.
export function dropColour(q,key){
  const next=structuredClone(q),[kind,id]=key.split(':')
  if(kind==='sheet')delete next[q.mat==='mdf'?'mdfTint':'sheetTint']
  else if(kind==='spare')delete next[q.mat==='mdf'?'sheetTint':'mdfTint']
  else if(kind==='tint'&&next.finishes?.[id])delete next.finishes[id].tint
  else if(kind==='paint'&&next.paint){
    delete next.paint[id]
    if(!Object.keys(next.paint).length)delete next.paint
  }
  return next
}
// Toglie tutti i colori di un mobile. Gli articoli dello Shop nati colorati restano: il colore è il loro.
export function clearUnit(q){
  const next=structuredClone(q)
  delete next.mdfTint;delete next.sheetTint;delete next.paint
  for(const f of Object.values(next.finishes||{}))if(!f.offer)delete f.tint
  return next
}
export const hasColours=q=>!!(q.mdfTint||q.sheetTint||q.paint&&Object.keys(q.paint).length||Object.values(q.finishes||{}).some(f=>f.tint&&!f.offer))
// Mobile singolo o composizione: un solo progetto nuovo, oppure null se non c'è nulla da togliere.
export function clearColours(file){
  if(!file.modules)return hasColours(file)?clearUnit(file):null
  const cover=file.cover&&file.cover.mode!=='none'&&!!file.cover.tint
  if(!cover&&!file.modules.some(a=>hasColours(a.q)))return null
  const next=structuredClone(file)
  for(const a of next.modules)a.q=clearUnit(a.q)
  if(next.cover?.tint)next.cover.tint=''
  return next
}
// Superficie da dipingere a mano, in m² per colore: facce A × B, coste sul perimetro.
export function paintedArea(parts){
  const area=new Map()
  for(const o of parts)for(const k of faceKeys){
    const tone=o.paint?.[k],base=groundTone(tone)
    let rest=k==='edge'?2*(o.a+o.b)*o.t:o.a*o.b
    for(const {rect:[x,y,x1,y1],hex} of tone?.zones||[]){
      const mm2=(x1-x)*(y1-y)
      if(hex)area.set(hex,(area.get(hex)||0)+mm2/1e6)
      rest-=mm2
    }
    if(base&&rest>1e-5)area.set(base,(area.get(base)||0)+rest/1e6)
  }
  return [...area].map(([colour,m2])=>({colour,m2:Math.round(m2*100)/100}))
}
