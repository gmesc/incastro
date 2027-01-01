import {trimMeetings} from './posa.js'
import {frontZones,doorHand} from './spazi.js'
import {partMaps} from './finiture.js'

export const changed=(ids,id)=>ids.has(id)?ids.get(id):id
// La rinumerazione non deve assegnare al ripiano superstite il materiale
// del pezzo rimosso o il serraggio di un altro accoppiamento.
function mapObject(o,field,transform){
  if(!o[field])return
  const entries=[]
  for(const [key,value] of Object.entries(o[field])){
    const id=transform(key)
    if(id)entries.push([id,value])
  }
  if(entries.length)o[field]=Object.fromEntries(entries)
  else delete o[field]
}
export function links(file,ids,prefix='',join=''){
  const translated=(s,p)=>s.startsWith(p)?changed(ids,s.slice(p.length))?p+changed(ids,s.slice(p.length)):null:s
  mapObject(file,'fastenerOverrides',key=>{
    let missing=false
    const mapped=key.replace(/[^|+]+/g,s=>{
      const id=translated(s,join)
      if(!id)missing=true
      return id
    })
    return missing?null:mapped
  })
  if(file.matching)file.matching.ids=file.matching.ids.map(id=>translated(id,prefix)).filter(Boolean)
}

export function partLinks(q,ids){
  if(q.corrections){
    for(const k of ['depths','joints'])mapObject(q.corrections,k,key=>{
      const parts=key.split('-').map(id=>changed(ids,id))
      return parts.every(Boolean)?parts.join('-'):null
    })
    if(!Object.keys(q.corrections).length)delete q.corrections
  }
  for(const key of partMaps)mapObject(q,key,id=>changed(ids,id))
  links(q,ids)
}

// Una sola mappa per le assegnazioni di Ripiani e frontali, Posa e
// ferramenta e Struttura. Le ante si identificano per vano e spazio,
// quindi per cerniera se si passa da una a due ante o viceversa.
const code=(b,i,z,j)=>(i+1)+'.'+((b.zones?10*z.first:0)+j+1)
const covered=(z,k)=>z?.covers?.some(([a,b])=>k>a&&k<=b)
function bayChanges(previous,next,i,ids){
  const zones=next?frontZones(next):[]
  const remap=(key,value)=>{if(key!==value)ids.set(key,value)}
  for(const z of frontZones(previous)){
    const candidates=zones.filter(v=>v.first<=z.last&&v.last>=z.first)
    if(z.doors){
      const door=candidates.find(v=>v.doors&&v.first===z.first)||candidates.find(v=>v.doors)
      for(let j=0;j<z.doors;j++){
        const side=z.doors===1?doorHand(previous,z):j?'dx':'sx'
        let idx=j
        if(door&&door.doors!==z.doors)idx=door.doors===2?(side==='dx'?1:0):side===doorHand(next,door)?0:-1
        remap('A'+code(previous,i,z,j),door&&idx>=0?'A'+code(next,i,door,idx):null)
      }
    }else{
      const stack=candidates.find(v=>v.count&&v.first===z.first)
      for(let j=0;j<z.count;j++){
        const kept=stack&&j<stack.count,from=code(previous,i,z,j)
        for(const key of ['CF','CI','CS','CD','CB','CR']){
          if(key==='CF'&&covered(z,j))continue
          remap(key+from,kept&&(key!=='CF'||!covered(stack,j))?key+code(next,i,stack,j):null)
        }
      }
    }
  }
}

export function frontChanges(previous,q,bay){
  const ids=new Map()
  if(bay==null)previous.bays.forEach((b,i)=>bayChanges(b,q.bays[i],i,ids))
  else bayChanges(previous.bays[bay],q.bays[bay],bay,ids)
  return ids
}

export function frontLinks(previous,q,bay){
  trimMeetings(q)
  const ids=frontChanges(previous,q,bay)
  if(ids.size){
    if(q.details){
      q.details=q.details.flatMap(s=>{
        const target=s.target.split('|').map(id=>changed(ids,id))
        return target.every(Boolean)?[{...s,target:target.join('|')}]:[]
      })
      if(!q.details.length)delete q.details
    }
    partLinks(q,ids)
  }
  return ids
}
