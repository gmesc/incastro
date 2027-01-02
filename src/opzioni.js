import {readPattern} from './catalogo-schemi.js'
import {readFasteners} from './giunti-locali.js'
import {readClamping} from './regola-serraggio.js'
import {fasteningModes} from './serraggio.js'
import {camProfile} from './eccentrici.js'
import {readFleet,readOrder} from './parco.js'
import {readBenches} from './dotazioni.js'
import {fmt} from './misure.js'
import {toolParameters} from './utensili.js'
import {clean} from './shop-dati.js'

function range(v,label,lo=0,max=100){
  if(!Number.isFinite(v)||v<lo||v>max)throw Error(label+' da '+fmt(lo)+' a '+fmt(max)+'.')
  return v
}
const settings=(source,shape,limits)=>Object.fromEntries(Object.entries(shape).map(([k,value])=>{
  const n=source[k]??value
  if(typeof value==='number')return [k,range(n,...(limits[k]||[k,0,1000]))]
  if(typeof n!=='boolean')throw Error('Opzione di laboratorio non valida.')
  return [k,n]
}))
export const roomTypes={wall:'Pilastro o sporgenza',door:'Porta · area libera',window:'Finestra · area libera',heater:'Termosifone',pipe:'Impianto',island:'Altro mobile',socket:'Presa · accesso',other:'Ostacolo'}
export const newRoom=(p,top=0)=>({w:Math.max(3600,p.w+400),d:Math.max(2600,p.d+1200),h:Math.max(2500,p.h+top+100),x:200,y:0,z:0,left:0,right:0,slope:0,items:[]})
export function readRoom(v){
  if(!v||!Array.isArray(v.items)||v.items.length>80)throw Error('Rilievo non valido. Sono ammessi fino a 80 ostacoli.')
  const room={}
  for(const k of ['w','d','h'])room[k]=range(v[k],'Dimensione locale',100,200000)
  for(const k of ['x','y','z'])room[k]=range(v[k],'Posizione del mobile',-200000,200000)
  for(const k of ['left','right','slope'])room[k]=range(v[k],'Fuori squadra',-20000,20000)
  if(room.h+v.slope<=0||room.w+v.right-v.left<=0)throw Error('Le pareti si incrociano. Verifica larghezza e fuori squadra.')
  room.items=v.items.map(o=>{
    if(!Object.hasOwn(roomTypes,o?.type)||typeof o.type!=='string'||typeof o.name!=='string'||!o.name.trim()||clean(o.name,48)!==o.name)
      throw Error('Indica un nome valido per ciascun ostacolo.')
    const row={type:o.type,name:o.name}
    for(const k of ['x','y','z'])row[k]=range(o[k],'Posizione ostacolo',-200000,200000)
    for(const k of ['w','h','d'])row[k]=range(o[k],'Dimensioni ostacolo',.1,200000)
    return row
  })
  return room
}
export const toleranceDefaults=()=>({saw:.3,bore:.25,router:.15,stock:.2,edge:0,paint:0,square:1,runout:.2,travel:1,wall:10,web:25})
export const processDefaults=()=>({machine:true,ksKerf:0,sand:true,plane:false,mitre:false,cutout:true,planeTime:2,mitreMax:0,mitreDepth:0,mitreTime:1,curve:4,route:5,gripTime:5,drill:.5})
export const glueDefaults=()=>({diag1:0,diag2:0,span:0,clamps:0,needed:2,minutes:0,available:0})
export function readOptions(p){
  const data={}
  if(p.eccentric!==undefined){
    const {housing,bolt}=camProfile(p)
    data.eccentric={housing,bolt}
  }
  if(p.jointPattern!==undefined)data.jointPattern=readPattern(p.jointPattern)
  if(p.clamping!==undefined)data.clamping=readClamping(p.clamping)
  if(p.fastenerOverrides!==undefined)data.fastenerOverrides=readFasteners(p.fastenerOverrides)
  if(p.fastening!==undefined){
    if(!fasteningModes.some(([key])=>key===p.fastening))throw Error('Scegli un sistema di serraggio valido.')
    data.fastening=p.fastening
    if(p.legacyD8===true&&['d8','mixedD8'].includes(p.fastening)&&!p.clamping&&!p.jointPattern)data.legacyD8=true
  }
  if(p.fleet!==undefined)data.fleet=readFleet(p.fleet)
  if(p.order!==undefined)data.order=readOrder(p.order)
  if(p.benches!==undefined)data.benches=readBenches(p.benches,process=>readOptions({process}).process)
  if(p.tools!==undefined)data.tools=toolParameters(p.tools)
  if(p.room!==undefined)data.room=readRoom(p.room)
  for(const [key,shape] of [['tolerances',toleranceDefaults],['process',processDefaults],['glue',glueDefaults]]){
    const v=p[key]
    if(v===undefined)continue
    if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Parametri di laboratorio non validi.')
    data[key]=settings(v,shape(),{diag1:['Prima diagonale',0,200000],diag2:['Seconda diagonale',0,200000],
      span:['Apertura morsetto',0,200000],mitreMax:['Larghezza KS',0,305],mitreDepth:['Spessore KS',0,88],ksKerf:['Solco KS',0,10],needed:['Morsetti richiesti',1,1000]})
  }
  if(data.glue){
    const {measuredFor,frames}=p.glue
    if(!Number.isInteger(data.glue.needed)||!Number.isInteger(data.glue.clamps))throw Error('Indica un numero intero di morsetti.')
    if(measuredFor!==undefined){
      if(typeof measuredFor!=='string'||!/^\d{1,10}\.\d{1,9}$/.test(measuredFor))throw Error('Revisione della prova non valida.')
      data.glue.measuredFor=measuredFor
    }
    if(frames!==undefined){
      if(!Array.isArray(frames)||frames.length>24)throw Error('Elenco delle prove a secco non valido.')
      data.glue.frames=frames.map(o=>({diag1:range(o?.diag1,'Prima diagonale',0,200000),diag2:range(o?.diag2,'Seconda diagonale',0,200000)}))
    }
  }
  return data
}

// Identificatore locale della configurazione, esclusi i valori della prova.
export function workshopRevision(file,extra){
  const signature=JSON.stringify([{...file,glue:undefined},extra])
  let id=0
  for(let i=0;i<signature.length;i++)id=(Math.imul(31,id)+signature.charCodeAt(i))>>>0
  return id+'.'+signature.length
}
