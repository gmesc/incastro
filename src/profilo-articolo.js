import {checkedProfile} from './catalogo.js'
import {readNum,parsePattern} from './quoteprofilo.js'
import {ensureHinge,drawerDefaults,concealedDefaults} from './ferramenta.js'
import {copyHanging,setHanging} from './sospensioni.js'
import {frontDefaults} from './posa.js'

// Un profilo descrive un articolo. Numero di cassetti, posizioni delle
// cerniere e mano dell'anta sono proprietà del vano di destinazione.
export function applyProfile(q,i,raw){
  const p=checkedProfile(raw),b=q.bays[i],{type,spec}=p
  let parts,owner
  if(type==='hinge'){
    if(!b?.doors)throw Error('Scegli prima un’anta.')
    owner=ensureHinge(b)
    parts={h:owner}
  }else if(type==='guide'){
    if(!b?.drawers)throw Error('Scegli prima una cassettiera.')
    owner=b.drawers={...drawerDefaults(),...b.drawers}
    if(p.hidden)owner.concealed=concealedDefaults()
    else delete owner.concealed
    parts={r:owner,c:owner.concealed}
  }else{
    if(q.base)throw Error('Un pensile con binario richiede un mobile senza zoccolo.')
    q.hanging=copyHanging(q.hanging||{})
    setHanging(q,'mode','rail')
    q.hanging.kitPrice=0
    q.hanging[type+'Spec']=structuredClone(spec)
    parts={a:q.hanging}
  }
  if(owner){
    owner.spec=structuredClone(spec)
    if(spec.mount){
      b.fronts??=frontDefaults()
      b.fronts[type==='hinge'?'door':'drawer']=spec.mount
    }
  }
  for(const [name,raw] of Object.entries(p.values)){
    const [part,prop]=name.split('.'),key=prop==='railHoles'?'railPoints':prop
    const value=prop.endsWith('Holes')?parsePattern(raw):readNum(raw)
    parts[part][key]=value
    if(Array.isArray(value)&&value.length&&['caseHoles','boxHoles','clipHoles'].includes(key))
      parts[part][key.slice(0,-5)+'N']=value.length
  }
  return q
}
