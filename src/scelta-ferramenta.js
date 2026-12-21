import {readProject,design} from './mobile.js'
import {frontDefaults} from './posa.js'
import {zoneAt} from './spazi.js'
import {ensureHinge} from './ferramenta.js'
import {allSpaces,assignFronts,frontAt} from './gruppi-frontali.js'
export {frontAt,whichFront} from './gruppi-frontali.js'
import {applyProfile} from './profilo-articolo.js'
import {associate,orderQty} from './shop-progetto.js'
import {shopProfile} from './inventario-ferramenta.js'
import {setHanging} from './sospensioni.js'

// La scelta in un vano non modifica lo Shop. Si aggiorna l'acquisto
// generato dalla scelta, lasciando intatte le righe aggiunte a mano.
function purchases(q,target,types,chosen){
  const check=readProject(q)
  const result=[]
  for(const row of check.fittings||[]){
    if(!row.byProfile||!types.includes(row.kind)||row.target!==target){result.push(row);continue}
    if(!Object.hasOwn(chosen,row.kind))result.push(row)
  }
  if(result.length)check.fittings=result
  else delete check.fittings
  let next=check,model
  for(const article of Object.values(chosen)){
    if(!article||result.some(r=>r.target===target&&r.id===article.id&&!r.byProfile))continue
    model??=design(check)
    const qty=orderQty(article,check,model,target)
    next=associate(next,article,qty,target)
    const row=next.fittings.at(-1)
    row.byProfile=true
    if(!article.raw.profilo_incastro||article.raw.profilo_da_verificare)row.provisional=true
  }
  return readProject(next)
}

export function placeHardware(p,i,j,opts){
  const q=structuredClone(p),b=q.bays[i],{front,pose,count=1,article,profile}=opts
  if(q.family||q.sliding||q.builtin||!b)throw Error('Scegli un vano e una zona valida.')
  const sliding=front==='drawers',doors=front==='single'||front==='double'
  const many=Array.isArray(j),whole=!many&&j===-1
  if(whole&&b.n&&sliding&&!opts.replaceShelves)throw Error('Conferma la rimozione dei ripiani o scegli una sola zona.')
  const same=!many&&!whole&&frontAt(b,j)===front&&(!sliding||zoneAt(b,j)?.count===count&&!opts.covers)
  assignFronts(b,whole?allSpaces(b):many?j:[j],{...opts,keepFronts:opts.keepFronts??same})
  const chosen={}
  if(sliding||doors){
    const type=sliding?'guide':'hinge',next=article?shopProfile(article):profile
    if(next){
      if(next.type!==type)throw Error('Il profilo non è compatibile con il frontale.')
      applyProfile(q,i,next)
      chosen[type]=article
    }else if(doors&&opts.noDrill){
      if(b.hinge?.hand==='dx')b.hand='dx'
      delete b.hinge
      chosen.hinge=null
    }
    if(doors&&!opts.noDrill&&opts.positions){
      const h=ensureHinge(b)
      for(const key of ['count','low','high','centers'])if(key in opts.positions)h[key]=structuredClone(opts.positions[key])
    }
    if(pose){
      const key=sliding?'drawer':'door'
      if((b.fronts?.[key]||'overlay')!==pose)(b.fronts??=frontDefaults())[key]=pose
    }
  }
  return purchases(q,'vano'+(i+1),['hinge','guide'],chosen)
}

export function placeSuspension(p,mode,selection={}){
  if(!['none','rail','cleat'].includes(mode)||p.base||p.family||p.builtin)throw Error('Scegli un pensile senza zoccolo.')
  if((p.hanging?.mode||'none')===mode&&(mode!=='rail'||!Object.keys(selection).length))return readProject(p)
  const q=structuredClone(p),chosen={}
  setHanging(q,'mode',mode)
  if(mode==='rail')for(const type of ['hanger','rail']){
    const entry=selection[type]
    if(!entry)continue
    const profile=entry.article?shopProfile(entry.article):entry.profile
    if(profile?.type!==type)throw Error('Controlla la coppia attaccaglia e binario.')
    applyProfile(q,0,profile)
    chosen[type]=entry.article
  }
  return purchases(q,'mobile',['hanger','rail'],chosen)
}
