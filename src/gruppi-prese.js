import {design,readProject} from './mobile.js'
import {gripSource} from './trascina-prese.js'
import {catalogueDetails as types,targets,ensure} from './dettagli.js'
import {across,atEdge,effectiveHandle,isUpper,spansLevel} from './posizione-prese.js'

export const faceKey=(u,o)=>u.index+'/'+o.id
export const frontFaces=u=>u.model.parts.filter(o=>['door','drawerFace'].includes(o.role)&&!o.drive&&!o.bevel)
export function groupKeys(units,scope,split,index,bay){
  return new Set(units.flatMap(u=>frontFaces(u).filter(o=>{
    if(scope==='module')return u.index===index
    if(scope==='bay')return u.index===index&&o.bay===bay
    if(scope==='all')return true
    if(scope==='drawers')return o.role==='drawerFace'
    if(o.role!=='door')return false
    if(scope==='tall')return spansLevel(o,u.y,split)
    if(scope!=='doors'&&spansLevel(o,u.y,split))return false
    return scope==='doors'||(scope==='upper'&&isUpper(o,u.y,split))||(scope==='lower'&&!isUpper(o,u.y,split))
  }).map(o=>faceKey(u,o))))
}
// Confronta il modello di maniglia senza includere le coordinate locali dei battenti.
export const byCenter=s=>'x' in s&&'y' in s
function profile(s){
  return [s.id,s.original,...Object.keys(types[s.id].params).filter(k=>k!=='x'&&k!=='y').map(k=>s[k])]
}
export function batches(units){
  const found=new Map()
  for(const u of units)for(const d of u.q.details||[]){
    if(!d.anchor)continue
    const id=d.anchor.batch
    if(!found.has(id))found.set(id,{s:d,keys:new Set()})
    const row=found.get(id)
    if(byCenter(d)&&byCenter(row.s)&&JSON.stringify(profile(d))!==JSON.stringify(profile(row.s)))row.mixed=true
    for(const key of d.target.split('|'))row.keys.add(u.index+'/'+key)
  }
  return found
}
// Una selezione manuale può essere un sottoinsieme di più gruppi salvati.
// Solo il gruppo completo conserva il numero, senza trascinare le ante escluse.
export function groupDrag(units,keys){
  const selected=new Set(keys),all=batches(units)
  const match=[...all].find(([,e])=>e.keys.size===selected.size&&[...selected].every(k=>e.keys.has(k)))
  const batch=match?.[0]??Math.max(0,...all.keys())+1
  const rows=units.filter(u=>frontFaces(u).some(o=>selected.has(faceKey(u,o))))
  const eligible=new Set(rows.flatMap(u=>frontFaces(u).map(o=>faceKey(u,o))))
  ensure([...selected].every(key=>eligible.has(key)),'La selezione delle ante è cambiata. Seleziona di nuovo i frontali.')
  return move=>planHandles(rows,selected,move.s,{...move.a,batch},0,'drag')
}

function ownProfile(u,o,template,prefix,drag){
  const shape=gripSource(u,o)?.s
  if(!shape)return template
  if(byCenter(template)&&byCenter(shape))return shape
  if(drag){
    if(across(template)&&across(shape))return {...shape,shift:template.shift}
    if(template.id==='corner'&&shape.id==='corner')return shape
    if(atEdge(template)&&atEdge(shape)){
      const lateral=s=>s.side==='left'||s.side==='right'
      if(lateral(template)===lateral(shape)&&('start' in template)===('start' in shape))return shape
    }
    throw Error(prefix+o.id+' · Presa incompatibile con questo movimento. Seleziona frontali con lo stesso tipo di posizionamento.')
  }
  throw Error(prefix+o.id+' · Per copiare solo la posizione servono maniglie con centro X/Y. Escludi angoli, profili sul bordo e prese condivise.')
}

// Una singola transazione. Una presa condivisa resta indivisibile, anche in rimozione.
export function planHandles(units,keys,template,anchor,edit=0,positionOnly=false){
  const changed=[],original=edit?batches(units).get(edit)?.keys:null
  ensure(keys.size,'Seleziona almeno un frontale.')
  for(const u of units){
    const faces=frontFaces(u).filter(o=>keys.has(faceKey(u,o)))
    const ids=new Set(faces.map(o=>o.id))
    const relevant=original&&[...original].some(key=>key.startsWith(u.index+'/'))
    if(!ids.size&&!relevant)continue
    const q=structuredClone(u.q)
    const prefix=u.id?u.id+' · ':''
    const retained=(q.details||[]).filter(d=>{
      if(types[d.id].group!==0)return true
      if(edit&&d.anchor?.batch===edit&&template)return false
      const all=d.target.split('|')
      const overlap=all.filter(id=>ids.has(id)).length
      ensure(!overlap||overlap===all.length,prefix+'Seleziona entrambe le ante della presa condivisa '+all.join(' + ')+'.')
      return !overlap
    })
    const before=(q.details||[]).length-retained.length
    const added=[]
    if(template&&faces.length){
      let assignments=faces.map(o=>o.id)
      if(across(template)){
        const candidates=targets(u.model,template).map(([v])=>v.split('|')).filter(a=>a.every(id=>ids.has(id)))
        const byId=id=>faces.find(o=>o.id===id)
        const rank=([a,b])=>Number(byId(a).hand==='sx'&&byId(b).hand==='dx')*2+Number(byId(a).bay===byId(b).bay)
        assignments=[]
        const left=new Set(ids)
        for(const [a,b] of candidates.sort((x,y)=>rank(y)-rank(x))){
          if(left.has(a)&&left.has(b)){assignments.push(a+'|'+b);left.delete(a);left.delete(b)}
        }
        ensure(!left.size,prefix+'Servono due battenti affiancati per ogni sagoma. Controlla '+[...left].join(', ')+'.')
      }
      for(const target of assignments){
        const o=faces.find(o=>o.id===target.split('|')[0])
        const shape=positionOnly?ownProfile(u,o,template,prefix,positionOnly==='drag'):template
        const s={...shape,target,anchor:{...anchor,origin:u.y}}
        try{added.push(effectiveHandle(s,o))}
        catch(error){throw Error(prefix+error.message)}
      }
    }
    q.details=[...retained,...added]
    if(!q.details.length)delete q.details
    const clean=readProject(q),model=design(clean,{...clean,moduleY:u.y})
    ensure(!model.detailIssue,prefix+model.detailIssue)
    changed.push({...u,q:clean,model,before,added})
  }
  ensure(changed.length,'Nessun frontale disponibile nel gruppo.')
  return changed
}
