import {tableKinds} from './famiglie.js'
import {frontZones} from './spazi.js'
import {readInserts} from './inserti.js'
import {fmt} from './misure.js'
import {localTone,resolveZones,planeAxes} from './zone-colore.js'

export const mats={
  rovere:['Rovere naturale','#dcb47e',true],
  betulla:['Multistrato di betulla','#f0d8ac',true],
  noce:['Noce americano','#98623f',true],
  bianco:['Nobilitato bianco','#f5f3ee',false],
  mdf:['MDF grezzo','#bf9567',false]
}
// Materiale e spessore con cui nasce ogni mobile nuovo. È una costante del
// programma: i file salvati portano i propri valori e non la leggono mai.
export const predefinito=Object.freeze({mat:'betulla',t:18})
// Valori delle prime versioni. Li chiedono in modo esplicito gli esempi
// documentati da file, che devono continuare a uscire uguali.
export const storico=Object.freeze({mat:'rovere',t:20})
// Spessori di listino in mm, per materiale. Un materiale senza elenco non
// propone nulla: resta il campo libero.
// lista provvisoria: sostituire con quella dell'utente
export const spessori={betulla:[4,6.5,9,12,15,18,21,24,27,30]}
// La scocca accetta da 8 a 50 mm (validate); le schiene leggere arrivano a 12.
export const spessoriScocca=mat=>(spessori[mat]||[]).filter(t=>t>=8&&t<=50)
export const spessoriSchiena=mat=>(spessori[mat]||[]).filter(t=>t<=12)

// Nomi della gamma MDF-Color Valchromat nel listino svizzero Steiner,
// aprile 2026. Le tinte sRGB sono simulazioni, non campioni colorimetrici.
export const palette=[
  ['Grezzo',''],['Antracite','#363737'],['Blu','#2d5578'],['Cioccolato','#60453d'],
  ['Giallo','#d2a637'],['Grigio','#747575'],['Verde menta','#679b80'],['Grigio chiaro','#a2a19c'],
  ['Arancio','#cc7136'],['Rosso','#ac4239'],['Viola','#664764'],['Cachi','#87825c'],['Grigio bianco','#d4d2c6']
]
export const toneName=c=>palette.find(x=>x[1]===c)?.[0]||c?.toUpperCase()
// Colori con cui nascono alcuni modelli: hanno un nome solo nell'elenco dei colori e nelle note di finitura.
const modelTones={'#35675f':'Verde bosco','#363c3a':'Grafite','#b35c36':'Terracotta','#d1a046':'Ocra'}
export const colourName=c=>palette.find(x=>x[1]&&x[1]===c)?.[0]||modelTones[c]||c?.toUpperCase()||''
// Campioni proposti dove si sceglie un colore: la gamma dell'MDF e i toni dei modelli.
// Il Grafite dei modelli è quasi l'Antracite: resta un solo scuro.
export const tones=[...palette.slice(1).map(a=>a[1]),...Object.keys(modelTones).filter(c=>c!=='#363c3a')]
// Il colore si applica in due modi distinti.
//   dal foglio  il materiale arriva già finito: `mdfTint` o `sheetTint` per il mobile,
//               `finishes[id].tint` per il pezzo. Il colore resta nella chiave del piano di taglio.
//   a mano      `paint[id]={lo?,hi?,edge?}`: il pezzo si taglia dal foglio grezzo e si
//               dipinge dopo. `lo` e `hi` sono le due facce sull'asse dello spessore
//               (sinistra/destra, sotto/sopra, dietro/davanti), `edge` le quattro coste.
export const faceKeys=['lo','hi','edge']
export const thicknessAxis=o=>({V:0,T:0,H:1,F:2,P:2})[o.kind]
// Mappe con chiave il codice del pezzo: seguono insieme ogni rinumerazione.
export const partMaps=['finishes','paint']
export const sheetColour=p=>(p.mat==='mdf'?p.mdfTint:p.sheetTint)||''
// La vernice a mano vale solo per i pezzi che esistono: tolto il pezzo, la voce
// esce dal progetto e non torna su un pezzo nuovo con lo stesso codice. `ids`
// sono i codici del modello; se non c'è nulla da togliere torna lo stesso progetto.
export function livePaint(p,ids){
  const rows=Object.entries(p.paint||{})
  if(rows.every(([id])=>ids.has(id)))return p
  const keep=rows.filter(([id])=>ids.has(id)),next={...p}
  if(keep.length)next.paint=Object.fromEntries(keep)
  else delete next.paint
  return next
}
const sides=[['sinistra','destra'],['sotto','sopra'],['dietro','davanti']]
// Nome della faccia per chi legge la distinta: interno ed esterno dove il ruolo lo dice, altrimenti il lato.
export function faceLabel(o,key){
  if(key==='edge')return 'coste'
  const hi=key==='hi'
  if(o.role==='door'||o.role==='drawerFace')return hi?'esterno':'interno'
  if(o.role==='back')return hi?'interno':'retro'
  if(o.role==='top')return hi?'sopra':'interno'
  if(o.role==='bottom')return hi?'interno':'sotto'
  if(o.role==='side'&&/(^|-)F[12]$/.test(o.id))return hi===o.id.endsWith('F1')?'interno':'esterno'
  // Il divisorio del retro si vede solo da dietro, dove sinistra e destra si scambiano: la faccia prende il nome del vano che guarda.
  if(o.role==='rearDivider')return 'verso il vano retro '+(+o.id.slice(o.id.lastIndexOf('DT')+2)+(hi?0:1))
  return sides[thicknessAxis(o)??2][+hi]
}
// «interno + coste · Verde bosco»: le facce dipinte di un pezzo, per colore.
export function paintFaces(o,paint){
  const keys=faceKeys.filter(k=>paint[k])
  if(keys.some(k=>localTone(paint[k]))){
    const axes=planeAxes(thicknessAxis(o)).map(j=>['da sinistra','dal basso','dal fronte'][j])
    return keys.map(k=>{
      const c=paint[k],side=faceLabel(o,k)
      if(!localTone(c))return side+' · '+colourName(c)
      return side+(c.base?' · resto '+colourName(c.base):'')+' · '+c.zones.map(({bay,rect,hex,unit})=>{
        const bounds=rect?axes.map((name,i)=>name+' '+fmt(rect[i])+'–'+fmt(rect[i+2])+' mm').join(', '):''
        return (unit?unit+' · ':'')+'vano '+(bay+1)+(bounds?' · '+bounds:'')+' · '+(hex?colourName(hex):'grezzo')
      }).join(' / ')
    }).join(' / ')
  }
  if(keys.length===3&&new Set(keys.map(k=>paint[k])).size===1)return 'tutto il pezzo · '+colourName(paint.lo)
  const groups=new Map()
  for(const k of keys)groups.set(paint[k],[...(groups.get(paint[k])||[]),faceLabel(o,k)])
  return [...groups].map(([c,names])=>names.join(' + ')+' · '+colourName(c)).join(' / ')
}
export const paintNote=(o,paint)=>'Da dipingere · '+paintFaces(o,paint)
export const colourOf=(o,p)=>o.tint||mats[o.mat||p.mat][1]
export const plyCount=t=>Math.max(3,Math.round((t/1.45-1)/2)*2+1)
export const materialSummary=m=>{
  const set=new Set(m.parts.map(o=>o.material))
  return set.size===1?[...set][0]:set.size+' materiali'
}
export const grainSummary=m=>m.parts.every(o=>o.grain)?'Vena su A':m.parts.some(o=>o.grain)?'Vena per pannello':'Vena libera'
export const materialKinds=['hinge','guide','hanger','rail','peg','connector','pin','flap','woodScrew','machineScrew','appliance','hood','sink','tap',...Object.keys(tableKinds),'other']
export const validTint=v=>typeof v==='string'&&(!v||/^#[\da-f]{6}$/i.test(v))
export const validPart=id=>typeof id==='string'&&/^[A-Z]{1,3}\d{1,3}(\.\d{1,3})?$/.test(id)
const plain=v=>v&&typeof v==='object'&&!Array.isArray(v)
const text=(v,n)=>typeof v==='string'&&v.length<=n&&!/[<>\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(v)
const number=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max
const fail=()=>{throw Error('Controlla i materiali e gli articoli assegnati al progetto.')}
const common=a=>{
  if(!plain(a)||!text(a.id,124)||!a.id||!text(a.name,90)||!a.name||!text(a.maker,80)||!text(a.code,80)||
    (a.price!==null&&!number(a.price,0,1000000)))fail()
  const {id,name,maker,code,price}=a
  const row={id,name,maker,code,price}
  for(const k of ['seller','sku'])if(a[k]!=null){if(!text(a[k],100))fail();row[k]=a[k]}
  return row
}
function cleanPaint(a){
  if(!plain(a))fail()
  const keys=Object.keys(a)
  if(!keys.length||!keys.every(k=>faceKeys.includes(k)))fail()
  return Object.fromEntries(faceKeys.filter(k=>Object.hasOwn(a,k)).map(k=>{
    const c=a[k]
    if(c&&validTint(c))return [k,c.toLowerCase()]
    if(k==='edge'||!plain(c)||!validTint(c.base)||!Array.isArray(c.zones)||!c.zones.length||c.zones.length>78)fail()
    const seen=new Set(),zones=c.zones.map(z=>{
      if(!plain(z)||!Number.isInteger(z.bay)||z.bay<0||z.bay>=78||seen.has(z.bay)||!validTint(z.hex))fail()
      seen.add(z.bay)
      return {bay:z.bay,hex:z.hex.toLowerCase()}
    }).sort((a,b)=>a.bay-b.bay)
    return [k,{base:c.base.toLowerCase(),zones}]
  }))
}
function cleanFinish(a){
  if(!plain(a)||!Object.hasOwn(mats,a.mat)||typeof a.mat!=='string'||typeof a.grain!=='boolean'||
    a.tint!==undefined&&!validTint(a.tint)||a.layers!==undefined&&(!Number.isInteger(a.layers)||!number(a.layers,0,55)))fail()
  const f={mat:a.mat,grain:a.grain}
  if(a.tint)f.tint=a.tint.toLowerCase()
  if(a.layers!=null)f.layers=a.layers
  if(a.offer!==undefined){
    const b=common(a.offer),{w,h,t,rho}=a.offer
    if(!number(w,10,20000)||!number(h,10,20000)||!number(t,.1,150)||!number(rho,0,3000))fail()
    f.offer={...b,w,h,t,rho}
    if(a.offer.solid===true)f.offer.solid=true
  }
  return f
}

// I file di progetto portano le specifiche di acquisto utilizzate, anche
// quando un articolo scompare dal catalogo del dispositivo.
// Le righe manuali possono comprendere ricambi. Solo le righe create
// scegliendo un profilo seguono la quantità di ante o di casse del vano.
export function syncProfileOrders(p){
  if(!p.fittings?.some(a=>a.byProfile===true))return p
  const fittings=[]
  let changed=false
  for(const row of p.fittings){
    if(row.byProfile!==true){fittings.push(row);continue}
    const {kind,target}=row
    const b=/^vano[1-9]\d?$/.test(target)?p.bays[+target.slice(4)-1]:null
    let qty=0
    if(kind==='hinge'&&b?.hinge&&!p.sliding)
      qty=frontZones(b).reduce((n,z)=>n+(z.doors||0)*b.hinge.count,0)
    if(kind==='guide'&&b?.drawers)
      qty=frontZones(b).reduce((n,z)=>n+(z.count||0),0)
    if(['hanger','rail'].includes(kind)&&target==='mobile'&&p.hanging?.mode==='rail')qty=row.qty
    if(qty!==row.qty)changed=true
    if(qty)fittings.push(qty===row.qty?row:{...row,qty})
  }
  if(!changed)return p
  const q={...p,fittings}
  if(!fittings.length)delete q.fittings
  return q
}
export function readFinishes(p){
  const data={}
  if(p.mdfTint!==undefined){
    if(!validTint(p.mdfTint))fail()
    if(p.mdfTint)data.mdfTint=p.mdfTint.toLowerCase()
  }
  if(p.sheetTint!==undefined){
    if(!validTint(p.sheetTint))fail()
    if(p.sheetTint)data.sheetTint=p.sheetTint.toLowerCase()
  }
  if(p.paint!==undefined){
    if(!plain(p.paint)||Object.keys(p.paint).length>700)fail()
    const rows=Object.entries(p.paint).map(([id,a])=>{
      if(!validPart(id))fail()
      return [id,cleanPaint(a)]
    })
    if(rows.length)data.paint=Object.fromEntries(rows)
  }
  if(p.finishes!==undefined){
    if(!plain(p.finishes)||Object.keys(p.finishes).length>700)fail()
    data.finishes=Object.fromEntries(Object.entries(p.finishes).map(([id,a])=>{
      if(!validPart(id))fail()
      return [id,cleanFinish(a)]
    }))
  }
  if(p.fittings!==undefined){
    if(!Array.isArray(p.fittings)||p.fittings.length>350)fail()
    let seats=0
    data.fittings=p.fittings.map(a=>{
      const b=common(a),{kind,unit,qty,target}=a
      if(!materialKinds.includes(kind)||!text(unit,110)||!Number.isInteger(qty)||!number(qty,1,100000)||
        !text(target,32)||!(validPart(target)||target==='mobile'||/^vano[1-6]$/.test(target)||p.rows&&/^vano[1-9]\d?$/.test(target)&&+target.slice(4)<=p.bays.length))fail()
      const row={...b,kind,unit,qty,target}
      if(a.byProfile===true&&['guide','hinge','hanger','rail'].includes(kind))row.byProfile=true
      if(row.byProfile&&a.provisional===true)row.provisional=true
      if(a.inserts!==undefined){
        if(kind!=='connector'||target!=='mobile')fail()
        row.inserts=readInserts(a.inserts)
        seats+=row.inserts.seats.length
        if(seats>500)fail()
      }
      if(a.mount!==undefined){
        const types=kind==='hinge'?['inset','overlay']:kind==='guide'?['concealed','lateral']:[]
        if(!types.includes(a.mount))fail()
        row.mount=a.mount
      }
      if(a.size!==undefined){
        if(!Array.isArray(a.size)||a.size.length!==(['peg','hinge'].includes(kind)?2:1)||!a.size.every(n=>number(n,.001,20000)))fail()
        row.size=[...a.size]
      }
      return row
    })
  }
  return data
}

export function finishPart(p,o,m){
  const f=p.finishes?.[o.id]??(o.role==='back'&&p.smartBack&&p.finishes?.S1?.offer?.t===o.t?p.finishes.S1:null)
  if(f){
    o.mat=f.mat
    o.grain=f.grain
    if(f.layers!=null)o.layers=f.layers
    if(f.offer){
      o.offer=f.offer
      if(f.offer.rho)o.rho=f.offer.rho
      if(f.offer.t!==o.t)o.stockIssue=o.id+' · Spessore '+fmt(o.t)+' mm, articolo da '+fmt(f.offer.t)+' mm.'
    }
  }
  const key=o.mat||p.mat
  // Senza finitura propria il pezzo segue il foglio del mobile, colore compreso.
  // Il massello non si taglia da un foglio: non ne prende il colore. I listelli
  // della sospensione nello stesso materiale del mobile vengono dallo stesso foglio.
  const tint=f?f.tint:key==='mdf'?p.mdfTint:key===p.mat&&!o.solid?p.sheetTint:null
  if(tint)o.tint=tint
  if(f||tint){
    const base=f?.offer?.name||(tint&&key==='mdf'?'MDF':mats[key][0])
    // Lo stesso nome del colore che portano l'elenco e la nota di finitura.
    o.material=base+(tint?' · '+colourName(tint):'')
  }
  // Dipinto a mano: il foglio resta quello grezzo, in distinta va la nota per faccia.
  const paint=resolveZones(p.paint?.[o.id],o,thicknessAxis(o),p,m)
  if(paint&&Object.keys(paint).length){
    o.paint=paint
    o.finishNote=paintNote(o,paint)
  }
  return o
}
export function materialFor(o,p){
  return {mat:o.mat||p.mat,grain:o.grain,...(o.tint?{tint:o.tint}:{}),...(o.layers!=null?{layers:o.layers}:{}),...(o.offer?{offer:o.offer}:{})}
}
export function setFinish(p,ids,value){
  const next=structuredClone(p)
  next.finishes??={}
  for(const id of ids){
    if(!validPart(id))fail()
    if(value)next.finishes[id]=cleanFinish(value)
    else delete next.finishes[id]
  }
  if(!Object.keys(next.finishes).length)delete next.finishes
  return next
}
export const fitsCleat=(o,mat)=>o.role!=='cleat'||['betulla','rovere','noce'].includes(mat)
export const targetsFor=(m,o,group)=>group==='all'?m.parts:group==='role'?m.parts.filter(a=>a.role===o.role):[o]
