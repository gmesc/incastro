import {Vector3 as V,Quaternion as Q,Matrix4} from 'three'
import {step,finestra,mix,foglioScelto,centroFoglio,scenaFoglio} from './regia.js'

// Orientamento del rettangolo nel piano di taglio, incluso il verso delle fibre.
const assi={V:[1,2],T:[2,1],H:[0,2],P:[0,1],F:[1,0]}
const unita=[new V(1,0,0),new V(0,1,0),new V(0,0,1)]
export function rotazione(o,item){
  const [a,b]=assi[o.kind].map(i=>unita[i])
  const u=a.clone(),v=b.clone()
  if(o.kind==='H'||o.kind==='T'||o.kind==='F')v.negate()
  const q=new Q().setFromRotationMatrix(new Matrix4().makeBasis(u,v,u.clone().cross(v))).invert()
  return item.rotated?q.premultiply(new Q().setFromAxisAngle(unita[2],-Math.PI/2)):q
}
export const centro=o=>new V(...o.xyz.map((x,i)=>x+o.size[i]/2))
export const pianta=(i,s)=>new V(...centroFoglio(i,s.w,s.h))
export function disposizione({m,taglio}){
  const out=new Map()
  taglio.sheets.forEach((sheet,i)=>{
    const mid=pianta(i,sheet)
    sheet.items.forEach((item,j)=>{
      const o=m.parts.find(o=>o.id===item.id)
      const x=item.x+item.w/2,y=item.y+item.h/2
      const sheetPos=mid.clone().add(new V(x-sheet.w/2,sheet.h/2-y,0))
      const loose=sheetPos.clone().add(new V((x-sheet.w/2)*.16,(sheet.h/2-y)*.19,60+j*8))
      const home=centro(o)
      const offset=esploso(o,home)
      const dest=home.clone().add(offset)
      const work=banco(o,home)
      out.set(item.id,{o,i,j,home,dest,sheetPos,loose,work,q:rotazione(o,item),item})
    })
  })
  return out
}

function esploso(o,{x,y,z}){
  const offset=new V((x-1500)*.48,(y-900)*.14,0)
  switch(o.role){
    case 'side':offset.x*=1.32;offset.y=0;break
    case 'bottom':offset.set(0,-210,0);break
    case 'top':offset.set(0,420,0);break
    case 'shelf':offset.z=90;break
    case 'divider':offset.y=0;break
    case 'back':offset.z=-690;break
    case 'door':offset.z=780;break
    case 'base':
      offset.set(0,-530,(z+200)*.65)
      if(o.kind==='T')offset.x=x<1500?-140:140
      break
    default:
      if(o.drawer){
        offset.z=905+(z+200)*.52
        offset.x=(x-1500)*.28
        offset.y=(y-380)*.5
        if(o.role==='drawerFace')offset.z+=205
        if(o.role==='drawerBottom')offset.y-=60
      }
  }
  return offset
}
function banco(o,home){
  const v=home.clone()
  if(o.role==='base'){
    v.y-=425
    v.z+=o.id==='Z1'?170:o.id==='Z2'?-170:0
  }
  if(o.role==='side')v.x+=home.x<1500?-530:530
  if(o.role==='bottom')v.y-=240
  if(o.role==='top')v.y+=375
  if(o.role==='back'||o.role==='shelf'||o.role==='divider'){
    // I ripiani di ogni campata traslano insieme lungo l'asse degli innesti.
    const i=o.role==='divider'?+o.id.slice(1)-.5:+o.id.slice(1,2)-1
    v.x+=(i-2)*164
    if(o.role==='back')v.z-=390
  }
  if(o.drawer||o.role==='door'){
    v.z+=o.drawer?650:495
    v.x+=o.role==='door'?(home.x-1500)*.08:0
    if(o.role==='drawerFace')v.z+=180
  }
  return v
}
const zero=new Q()
export const varco=t=>116*finestra(t,18.98,19.66,19.73,21.27)
export const arrivo=t=>58*finestra(t,18.98,19.66,19.78,20.75)
export const radiografia=t=>finestra(t,19.95,20.7,21.95,22.37)
function quart(t,k){
  switch(k.o.role){
    case 'base':return step(t,46.8,48.95)
    case 'bottom':return step(t,44.6,46.1)
    case 'top':return step(t,45.2,46.95)
    case 'side':return step(t,46.35,48.15)
    case 'back':case 'shelf':case 'divider':return step(t,43.2,45.2)
    case 'door':return step(t,49.5+(k.o.bay%2)*.45,51.55+(k.o.bay%2)*.45)
    default:return step(t,48.3+(k.o.drawer?.endsWith('2')?.42:0),50.2+(k.o.drawer?.endsWith('2')?.42:0))
  }
}
export function statoPezzo(t,k,mesh,mov){
  const {o,i,j,home,dest,work,loose,sheetPos,q}=k
  const pos=mesh.position,rot=mesh.quaternion
  rot.identity()
  const delay=(j*7+i*11)%17/17
  if(t<26.4){
    pos.copy(home)
    if(t>=18){
      const b=step(t,22.37,25.4)
      if(o.id==='F1')pos.x-=varco(t)
      pos.lerp(dest,b)
    }
  }else if(t<32){
    const f=step(t,26.45+delay,29.9+delay)
    pos.copy(dest).lerp(sheetPos,f)
    pos.z+=Math.sin(f*Math.PI)*((i-2)*130+j*40)
    rot.slerp(q,f)
  }else if(t<=40){
    const f=i===foglioScelto?step(t,37.2+j*.118,38.9+j*.118):0
    pos.copy(sheetPos).lerp(loose,f)
    if(i!==foglioScelto)pos.addScaledVector(sheetPos.clone().sub(new V(...scenaFoglio)),step(t,32,34.5)*.86)
    rot.copy(q)
  }else if(t<43.2){
    const f=step(t,40+delay*.66,42.5+delay*.66)
    pos.copy(i===foglioScelto?loose:sheetPos)
    if(i!==foglioScelto)pos.addScaledVector(sheetPos.clone().sub(new V(...scenaFoglio)),.86)
    pos.lerp(work,f)
    pos.z+=Math.sin(f*Math.PI)*(i*80+j*20)
    rot.copy(q).slerp(zero,f)
  }else{
    pos.copy(work).lerp(home,quart(t,k))
    if(o.role==='back')pos.z=mix(work.z,home.z,step(t,42.8,43.95))
    if(o.role==='base'&&o.kind==='P')pos.z=mix(work.z,home.z,step(t,43.6,45.55))
  }
  const transform=mov.get(o.id)
  if(transform){
    const d=pos.clone().sub(home)
    pos.copy(home).applyMatrix4(transform).add(d)
    rot.setFromRotationMatrix(transform)
  }
  return mesh
}

export function tasselli(t,m,pezzi,batches){
  const a=finestra(t,18.5,19.8,26.5,27.8),b=finestra(t,42.64,43.2,48.7,49.15)
  const factor=Math.max(a,b),matrix=new Matrix4()
  for(const {mesh,items} of batches){
    mesh.visible=factor>.001
    if(!mesh.visible)continue
    // I tasselli seguono il punto medio delle due sedi fino all'innesto.
    let count=0
    for(const item of items){
      const j=m.joints[item.joint],edge=pezzi.get(j.edge),face=pezzi.get(j.face)
      const delta=edge.mesh.position.clone().sub(edge.home)
      const other=face.mesh.position.clone().sub(face.home)
      const primo=t>=18.45&&t<=22.37&&j.face==='F1'&&j.edge==='R1.2'
      if(!primo&&delta.distanceToSquared(other)<.1)continue
      const c=new V(...item.center)
      if(primo)c.x-=arrivo(t)
      else c.add(delta.lerp(other,.5))
      matrix.makeScale(factor,factor,factor).setPosition(c)
      mesh.setMatrixAt(count++,matrix)
    }
    mesh.count=count
    mesh.instanceMatrix.needsUpdate=true
    mesh.boundingSphere=null
  }
}
export function luceFerramenta(t){
  return 1-finestra(t,18.72,19.28,50.4,51.95)
}
