import {frameOf,solids} from './solidi.js'
import {reconstruct} from './ricostruzione.js'
import {round,fmt} from './mobile.js'

export const axisName=['X','Y','Z']
export const surface=[['sinistra','destra'],['inferiore','superiore'],['posteriore','anteriore']]
export const face=(axis,sign)=>surface[axis][sign>0?1:0]
const eps=.003
const close=(a,b)=>Math.abs(a-b)<=eps
const axes=[0,1,2]
export const featureName={notch:'Scasso passante',groove:'Scanalatura',bore:'Foro',rect:'Tasca rettangolare',slot:'Asola',pocket:'Tasca'}
export const relationName={
  groove:'Inserimento in cava',bore:'Fori allineati',slot:'Asole allineate',pocket:'Scavi allineati',
  corner:'Angolo costa–faccia',tee:'Innesto a T',face:'Faccia–faccia',edge:'Costa–costa',
  overlap:'Interferenza',gap:'Gioco',door:'Battuta anta',rear:'Battuta schiena',base:'Appoggio zoccolo'
}
function openings(p,axis,sign){
  return p.features.filter(f=>f.type!=='groove'&&f.type!=='notch'&&f.axis===axis&&(f.through||f.sign===sign))
}
function matches(a,b,axis,sign){
  const targets=openings(b,axis,-sign)
  const plane=axes.filter(k=>k!==axis),out=[]
  for(const f of openings(a,axis,sign)){
    const candidates=targets.filter(t=>t.type===f.type&&plane.every(i=>Math.abs(f.center[i]-t.center[i])<=.02))
    // Un'asola può essere più lunga sulla faccia. Considera il gioco
    // solo con stesso asse, stesso diametro, centri coincidenti e un
    // incremento osservabile di 6 o 10 mm. Non inferire la ferramenta.
    const same=candidates.find(t=>plane.every(i=>Math.abs(f.size[i]-t.size[i])<=.02))
    const [minor,major]=[...plane].sort((i,k)=>f.size[i]-f.size[k])
    const loose=!same&&f.type==='slot'&&candidates.find(t=>
      Math.abs(f.size[minor]-t.size[minor])<=.02&&t.size[major]>t.size[minor]&&
      [6,10].some(n=>Math.abs(Math.abs(f.size[major]-t.size[major])-n)<=.02))
    const g=same||loose
    if(g){
      targets.splice(targets.indexOf(g),1)
      out.push({f,g,...(loose?{play:round(Math.abs(f.size[major]-g.size[major]))}:{})})
    }
  }
  return out
}
function inChannel(edge,receiver,lo,hi){
  for(const g of receiver.features){
    if(g.type!=='groove'||g.cross!==edge.axis)continue
    if(!axes.every(k=>lo[k]>=g.lo[k]-eps&&hi[k]<=g.hi[k]+eps))continue
    if(edge.lo[g.cross]<g.lo[g.cross]-eps||edge.hi[g.cross]>g.hi[g.cross]+eps)continue
    const a=g.axis
    if(g.sign>0?edge.hi[a]<=receiver.hi[a]+eps:edge.lo[a]>=receiver.lo[a]-eps)continue
    return {type:'groove',a:edge,b:receiver,axis:a,sign:-g.sign,g,
      length:round(hi[g.run]-lo[g.run]),depth:round(hi[a]-lo[a]),play:round(g.width-edge.t),lo,hi}
  }
}

// L'intersezione fra i grezzi della schiena e delle spalle è voluta solo
// dove esiste realmente uno scavo compatibile. Le scatole da sole non
// provano mai la presenza di un sistema di fissaggio.
export function jointOf(a,b,tol=.2){
  const lo=axes.map(k=>Math.max(a.lo[k],b.lo[k])),hi=axes.map(k=>Math.min(a.hi[k],b.hi[k]))
  const span=hi.map((v,k)=>round(v-lo[k]))
  if(span.some(n=>n< -tol-eps))return
  const near=axes.filter(k=>span[k]<=eps)
  if(!near.length){
    const groove=inChannel(a,b,lo,hi)||inChannel(b,a,lo,hi)
    if(groove)return groove
    return {type:'overlap',a,b,lo,hi,span}
  }
  if(near.length!==1)return
  const k=near[0],plane=axes.filter(x=>x!==k)
  if(a.axis===k&&b.axis!==k)[a,b]=[b,a]
  const sign=close(hi[k],a.hi[k])?1:-1
  const area=round(span[plane[0]]*span[plane[1]])
  if(area<.01)return
  const join={a,b,axis:k,sign,lo,hi,area,length:Math.max(...plane.map(j=>span[j]))}
  if(span[k]<-eps)return {...join,type:'gap',gap:-span[k]}
  if(b.axis!==k)join.type='edge'
  else if(a.axis===k)join.type='face'
  else{
    const j=a.axis
    join.length=span[3-k-j]
    join.at=round((hi[j]+lo[j])/2-b.lo[j])
    join.cross=j
    join.type=close(lo[j],b.lo[j])||close(hi[j],b.hi[j])?'corner':'tee'
  }
  if(a.role==='door'||b.role==='door')join.type='door'
  else if(a.role==='back'||b.role==='back')join.type='rear'
  // Il traverso sostiene il fondo lungo Y. L'incontro laterale con un
  // fianco a terra resta un accostamento costa–faccia.
  else if(k===1&&(a.role==='base')!==(b.role==='base'))join.type='base'
  const pairs=matches(a,b,k,sign)
  if(pairs.length){
    join.contact=join.type
    join.type=pairs.every(o=>o.f.type==='bore')?'bore':pairs.every(o=>o.f.type==='slot')?'slot':'pocket'
    join.pairs=pairs
  }
  return join
}
export function describeJoin(o){
  if(o.type==='overlap')return 'Sovrapposizione '+o.span.map(fmt).join(' × ')+' mm. Verifica se manca uno scavo.'
  const path=face(o.axis,o.sign)+' → '+face(o.axis,-o.sign)
  const mm=v=>fmt(v)+' mm'
  if(o.type==='groove')return path+' · presa '+mm(o.depth)+' · gioco '+mm(o.play)+' · tratto '+mm(o.length)
  if(o.type==='gap')return path+' · distanza '+mm(o.gap)
  if(o.pairs)return path+' · '+o.pairs.length+(o.pairs.length===1?' coppia':' coppie')+' · profondità '+mm(o.pairs[0].f.depth)+' / '+mm(o.pairs[0].g.depth)+(o.pairs.some(r=>r.play)?' · aperture di lunghezza diversa':'')
  return path+' · tratto '+mm(o.length)+(o.at!=null?' · asse '+axisName[o.cross]+' a '+mm(o.at)+' su '+o.b.id:'')
}

function matchInserts(joints,prisms,byFace){
  const pool=new Set(prisms),inserts=[]
  if(!pool.size)return inserts
  const same=(a,b)=>Math.abs(a-b)<=.02
  for(const [index,j] of joints.entries()){
    if(j.type!=='slot')continue
    for(const pair of j.pairs){
      const {f,g}=pair
      if(f.through||g.through)continue
      for(const peg of pool){
        const fits=peg.axis===j.axis&&axes.every(k=>k===peg.axis?
          same(peg.lo[k],Math.min(f.lo[k],g.lo[k]))&&same(peg.hi[k],Math.max(f.hi[k],g.hi[k])):
          same(peg.center[k],f.center[k])&&same(peg.center[k],g.center[k])&&
          same(peg.size[k],Math.min(f.size[k],g.size[k])))
        if(!fits)continue
        pair.insert=peg
        for(const id of peg.triangles)byFace[id]=-2-index
        inserts.push(peg)
        pool.delete(peg)
        break
      }
    }
  }
  return inserts
}

export function recognize(model,options={},project){
  const frame=frameOf(model,options)
  const result=solids(model,frame),{panels}=result
  let {unknown}=result
  const kits=result.kits||[]
  const rebuild=unknown||kits.length?{reason:result.reason||'Alcune superfici non sono attribuibili a pannelli. Esporta i soli solidi per ricostruire il mobile.'}:reconstruct(panels,frame.size,project)
  const byFace=new Int32Array(model.positions.length/9).fill(-1)
  panels.sort((a,b)=>rebuild.labels?rebuild.labels.get(a).order-rebuild.labels.get(b).order:
    a.axis-b.axis||a.lo[0]-b.lo[0]||a.lo[1]-b.lo[1]||a.lo[2]-b.lo[2])
  for(const [i,p] of panels.entries()){
    const dims=axes.filter(k=>k!==p.axis).map(k=>p.size[k])
    if(p.axis===2)dims.sort((a,b)=>b-a)
    Object.assign(p,rebuild.labels?.get(p)??{id:'P'+String(i+1).padStart(2,'0'),
      name:['Verticale','Orizzontale','Frontale o retro'][p.axis],a:dims[0],b:dims[1],role:'unknown'})
    for(const j of p.triangles)byFace[j]=i
  }
  const joints=[]
  const tol=Number.isFinite(options.tol)?Math.min(2,Math.max(0,options.tol)):.2
  for(let i=0;i<panels.length;i++)for(let j=i+1;j<panels.length;j++){
    const relation=jointOf(panels[i],panels[j],tol)
    if(relation)joints.push(relation)
  }
  const priority={overlap:0,groove:1,bore:1,slot:1,pocket:1,corner:2,tee:3,gap:5}
  joints.sort((a,b)=>(priority[a.type]??4)-(priority[b.type]??4))
  const inserts=matchInserts(joints,result.prisms,byFace)
  unknown-=inserts.reduce((s,o)=>s+o.triangles.length,0)
  if(inserts.length&&!unknown)rebuild.reason='Tasselli e mortase modellati. Il piano dei pannelli esclude gli inserti. Per modificare le lavorazioni riapri il progetto originale.'
  if(kits.length&&!unknown)rebuild.reason='Sedi e connettori inclusi. Il piano di taglio comprende solo i pannelli. Per modificare i kit riapri il progetto Incastro.'
  const collisions=joints.filter(j=>j.type==='overlap').length
  const gaps=joints.filter(j=>j.type==='gap').length
  const machined=joints.filter(j=>j.type==='groove'||j.pairs).length
  if(collisions){delete rebuild.project;rebuild.reason='Risolvi le interferenze nel modello di origine.'}
  return {frame,panels,unknown,joints,inserts,kits,byFace,collisions,gaps,machined,project:rebuild.project,reason:rebuild.reason,error:rebuild.error}
}
