import {bounds} from './dettagli.js'
import {returns} from './profilo-presa.js'
import {plane} from './engine/detail-solids.js'

// Se una sede fallisce, restituisci anche l’ingombro dell’ostacolo
// in coordinate del modulo. Non inserire mai un foro sospeso nel piano.
function blocked(message,range,hole){
  const error=new Error(message)
  error.obstacle=range
  // Il connettore che occupa la sede: chi dispone i serraggi può spostarlo.
  if(hole?.kit)error.fixing=[hole.part,...hole.other.split(' + ')]
  throw error
}
function checkSeats(m,o,op,previous){
  const next=[]
  for(const solid of op.solids){
    if(solid.kind!=='remove')continue
    const {axis,lo,hi,loop}=solid,[u,v]=plane(axis),[x,y,X,Y]=bounds(loop)
    const min=[],max=[]
    min[axis]=lo;min[u]=x;min[v]=y;max[axis]=hi;max[u]=X;max[v]=Y
    for(const other of previous){
      if(min.every((l,j)=>l<other.max[j]-.001&&max[j]>other.min[j]+.001))
        blocked(o.id+' · Profili sovrapposti tra '+op.title+' e '+other.title+'. Controlla posizione e profondità.',
          o.xyz.map((start,j)=>[start+other.min[j],start+other.max[j]]))
    }
    next.push({min,max,title:op.title})
    for(const h of [...m.byPart?.[o.id]||[],...m.holesByPart?.[o.id]||[],...m.connectors?.byPart?.[o.id]||[]]){
      const range=j=>{
        const c=h.point[j],b=c+(j===h.axis?h.sign*h.depth:0)
        const r=j===h.axis?0:Math.max(h.run==null||j===h.run?h.width||0:0,h.d||0,h.flare||0)/2
        return [Math.min(c,b)-r,Math.max(c,b)+r]
      }
      const collision=min.every((l,j)=>{
        const [start,end]=range(j)
        return start-o.xyz[j]<max[j]-.001&&end-o.xyz[j]>l+.001
      })
      if(collision)blocked(o.id+' · '+op.title+' interferisce con '+h.id+(h.label?' ('+h.label+')':'')+
        '. Sposta il dettaglio o scegli un’altra costa.',[0,1,2].map(range),h)
    }
  }
  previous.push(...next)
}

export function checkOperations(m,parts,extra){
  for(const o of parts){
    const cuts=[]
    if(o.recess&&o.operations?.length){
      const r=o.recess,rim=r.type==='lip'?0:returns(r)
      cuts.push({min:[r.x-r.w/2-rim,r.y-r.h/2-rim,r.through?0:o.t-r.depth],max:[r.x+r.w/2+rim,r.y+r.h/2+rim,o.t],title:'Presa fresata'})
    }
    for(const op of o.operations||[])checkSeats(m,o,op,cuts)
    if(extra)checkSeats(m,o,extra,cuts)
  }
}
