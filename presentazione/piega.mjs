import {Matrix4} from 'three'
import {obb,separation} from '../src/collisioni.js'
import {motions,openings} from '../src/ferramenta3d.js'

// Controllo degli ingombri a 90°, con Y verticale e asse Z verso chi guarda.
const posa=([x,y,z,rot])=>new Matrix4().makeRotationY(rot).setPosition(x,y,z)
export function controllaAngolo(data){
  const {angolo,ritorno}=data
  function volumi({m},base,frazione){
    const spostamenti=motions(m,openings(m,frazione))
    return m.parts.map(o=>{
      const tr=spostamenti.get(o.id)
      return obb(o,tr?base.clone().multiply(tr):base)
    })
  }
  const a=posa(angolo.a),b=posa(angolo.b)
  const verifica=(sx,dx,insieme=false)=>{
    let collisione=false
    for(const u of sx)for(const v of dx){
      if(separation(u,v,0)>=-.01)continue
      if(insieme&&u.o.role==='door'&&v.o.role==='door'){
        collisione=true
        continue
      }
      throw Error('Interferenza fra Piega A '+u.o.id+' e B '+v.o.id)
    }
    return collisione
  }
  const chiusaA=volumi(data,a,0),chiusaB=volumi(ritorno,b,0),apertaA=volumi(data,a,1)
  verifica(chiusaA,chiusaB)
  let esclusivo=false
  for(let t=1;t<=90;t++){
    // Controlla entrambi i lati e individua le aperture incompatibili.
    const sx=volumi(data,a,t/90),dx=volumi(ritorno,b,t/90)
    verifica(sx,chiusaB)
    verifica(chiusaA,dx)
    if(verifica(apertaA,dx,true)||verifica(sx,dx,true))esclusivo=true
  }
  return {esclusivo}
}
