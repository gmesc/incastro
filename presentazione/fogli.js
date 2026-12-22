import * as T from 'three'
import {pianta} from './pezzi.js'
import {finestra,foglioScelto} from './regia.js'

// Il fondo è il grezzo. I rettangoli dei pezzi sono i solidi ruotati della libreria.
export function fogli(scene,{taglio},betulla){
  const fogli=taglio.sheets.map((s,i)=>{
    const center=pianta(i,s)
    const p=new T.Mesh(new T.BoxGeometry(s.w,s.h,1),new T.MeshBasicMaterial({
      color:s.material.startsWith('MDF')?0x79917c:0xe7dbc8,transparent:true,depthWrite:false,toneMapped:false}))
    p.position.copy(center)
    p.position.z-=s.t/2+2
    scene.add(p)
    return {s,p,center,point:(x,y,z=1)=>[center.x-s.w/2+x,center.y+s.h/2-y,center.z+s.t/2+z]}
  })
  function posa(t){
    fogli.forEach(({p},i)=>{
      p.material.opacity=.76*finestra(t,29.2,30.8,i===foglioScelto?34.2:32.15,i===foglioScelto?34.48:34.45)
      p.visible=p.material.opacity>.001
    })
  }
  return {fogli,posa,betulla}
}
