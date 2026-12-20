import {tableKinds} from './famiglie.js'
import {readInserts} from './inserti.js'
import {fmt} from './misure.js'

export const mats={
  rovere:['Rovere naturale','#dcb47e',true],
  betulla:['Multistrato di betulla','#f0d8ac',true],
  noce:['Noce americano','#98623f',true],
  bianco:['Nobilitato bianco','#f5f3ee',false],
  mdf:['MDF grezzo','#bf9567',false]
}

// Nomi della gamma MDF-Color Valchromat nel listino svizzero Steiner,
// aprile 2026. Le tinte sRGB sono simulazioni, non campioni colorimetrici.
export const palette=[
  ['Grezzo',''],['Antracite','#363737'],['Blu','#2d5578'],['Cioccolato','#60453d'],
  ['Giallo','#d2a637'],['Grigio','#747575'],['Verde menta','#679b80'],['Grigio chiaro','#a2a19c'],
  ['Arancio','#cc7136'],['Rosso','#ac4239'],['Viola','#664764'],['Cachi','#87825c'],['Grigio bianco','#d4d2c6']
]
export const toneName=c=>palette.find(x=>x[1]===c)?.[0]||c?.toUpperCase()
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
export function readFinishes(p){
  const data={}
  if(p.mdfTint!==undefined){
    if(!validTint(p.mdfTint))fail()
    if(p.mdfTint)data.mdfTint=p.mdfTint.toLowerCase()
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
        !text(target,32)||!(validPart(target)||/^(mobile|vano[1-6])$/.test(target)))fail()
      const row={...b,kind,unit,qty,target}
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

export function finishPart(p,o){
  const f=p.finishes?.[o.id]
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
  const tint=f?f.tint:key==='mdf'?p.mdfTint:null
  if(tint)o.tint=tint
  if(f||tint){
    const base=f?.offer?.name||(tint&&key==='mdf'?'MDF':mats[key][0])
    o.material=base+(tint?' · '+toneName(tint):'')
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
