import {readFleet,locations,sawModes,validateBench} from './parco.js'
import {toolDefaults,switchDomino} from './domino.js'
import {exampleRates,checkRates} from './profilo.js'
import {toolParameters} from './utensili.js'

// I profili sono portabili col progetto. La tariffa, il materiale grezzo e
// le quantità dell'ordine corrente non cambiano con il parco macchine.
const times=['tsc','dewalt','csc','rail','benchMax','fence','cross','transfer','setup','mortise','channel','notch','sanding','assembly']
const saw=['tsc','dewalt','saw','csc','cscFence','cscCross']
const fields=(src,keys)=>Object.fromEntries(keys.map(key=>[key,src[key]]))
export const modulesOf=file=>file.format==='incastro-cucina'?file.modules.map(u=>u.q):[file]
export function captureBench(file){
  const q=modulesOf(file)[0]
  return structuredClone({fleet:readFleet(file.fleet),process:file.process,stock:fields(q.stock,saw),
    estimate:fields(q.estimate,times),domino:fields(q.domino,Object.keys(toolDefaults())),bit:q.groove.bit,tools:file.tools||[]})
}
export function readBenches(list,readProcess){
  if(!list||typeof list!=='object'||Array.isArray(list))throw Error('Configurazioni non valide.')
  const result={}
  for(const [id,v] of Object.entries(list)){
    if(!Object.hasOwn(locations,id)||!v?.stock||!v.estimate||!v.domino||!v.process)throw Error('Configurazione sconosciuta.')
    const stock=fields(v.stock,saw),estimate=fields(v.estimate,times),domino=fields(v.domino,Object.keys(toolDefaults()))
    const valid=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max
    if(typeof stock.saw!=='string'||!Object.hasOwn(sawModes,stock.saw)||!valid(v.bit,.1,50)||
      !['tsc','dewalt','csc'].every(k=>valid(stock[k],.1,10))||!valid(stock.cscCross,0,450)||!valid(stock.cscFence,1,280)||
      !['domino','xl'].includes(domino.machine)||!['beech','sipo'].includes(domino.wood)||
      Object.entries(toolDefaults()).some(([k,val])=>typeof val==='boolean'&&typeof domino[k]!=='boolean'))
      throw Error('Dotazione non valida.')
    validateBench(stock)
    checkRates({...exampleRates(),...estimate})
    result[id]={stock,estimate,domino,bit:v.bit,process:readProcess(v.process),fleet:readFleet(v.fleet),tools:toolParameters(v.tools)}
  }
  return result
}
export function applyBench(file,slot){
  const bench=structuredClone(slot)
  Object.assign(file.fleet,bench.fleet)
  Object.assign(file.process,bench.process)
  file.tools=bench.tools
  for(const q of modulesOf(file)){
    Object.assign(q.stock,bench.stock)
    Object.assign(q.estimate,bench.estimate)
    Object.assign(q.domino,bench.domino)
    switchDomino(q.domino,bench.domino.machine)
    q.groove.bit=bench.bit
  }
}

