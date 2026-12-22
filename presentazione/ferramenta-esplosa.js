import * as T from 'three'
import {hardwareMeshes} from '../src/ferramenta3d.js'
import {guidaEsplosa} from './guida-esplosa.js'
import {cerniera} from './cerniera.js'
import {step} from './regia.js'

const V=T.Vector3
// Ogni gruppo resta fra i due pezzi che lo sostengono. Seguiamo i fori
// reali anche per le viti delle due parti della guida e per il lato B di Piega.
export function gruppiFerramenta(m,pezzi){
  const gruppi=new Map()
  for(const g of [...m.hinges,...m.slides]){
    const fisso=pezzi.get(g.wall),mobile=pezzi.get(g.door||g.board)
    const guida=!!g.board
    const lato=new V(g.dir,0,0)
    const perno=guida?new V(g.x,g.y,g.z-g.length/2):new V(...g.mount)
    const presa=guida?perno.clone().addScaledVector(lato,g.gap):new V(...g.cup)
    const delta=fisso.delta.clone().lerp(mobile.delta,guida?.52:.5)
    const centro=perno.clone().lerp(presa,.5)
    gruppi.set(g.group,{g,guida,fisso,mobile,lato,perno,presa,centro,delta})
  }
  return gruppi
}
function modelloCerniera(root,m,dati){
  // La ferramenta di dettaglio è disegnata per la mano sinistra. Le
  // coordinate e il telaio locale vengono riflessi insieme per la destra.
  const {g,delta}=dati
  const specchio=([x,y,z])=>[x*g.dir,y,z]
  const gruppo=new T.Group()
  gruppo.name='Cerniera · '+g.group
  const h={...g,mount:specchio(g.mount),cup:specchio(g.cup)}
  const holes=m.holes.filter(o=>o.group===g.group).map(o=>({...o,point:specchio(o.point)}))
  cerniera(gruppo,{holes},h)
  gruppo.scale.x=g.dir
  root.add(gruppo)
  return (e,f)=>{
    gruppo.visible=f>.36
    if(!gruppo.visible)return
    gruppo.position.copy(delta).multiplyScalar(e)
    gruppo.children[0].position.x=h.mount[0]-34*step(f,.36,.95)
  }
}
export function ferramentaEsplosa(root,m,pezzi,ritorno){
  const gruppo=new T.Group()
  gruppo.name='Ferramenta in esploso'
  const dati=gruppiFerramenta(m,pezzi)
  const prima=dati.get(m.hinges.filter(h=>h.door===m.hinges[0].door).at(-1).group)
  const guida=dati.get(m.slides[0]?.group)
  const istanze=new T.Group()
  hardwareMeshes(istanze,m,new Map())
  gruppo.add(istanze);root.add(gruppo)
  gruppo.visible=false
  const lotti=istanze.children.map(mesh=>{
    mesh.castShadow=mesh.receiveShadow=true
    mesh.material.roughness=.32;mesh.material.metalness=.48
    const items=mesh.userData.hardware.map(o=>{
      const r=dati.get(o.group)
      const vite=['drive','head','shank'].includes(o.role)
      const scarto=new V()
      if(r.guida){
        const stadio=o.role==='intermediate'?0:o.part===r.g.board?1:-1
        scarto.x=r.g.dir*stadio*(vite?39:20)
        scarto.z=stadio*r.g.travel*.27
      }else{
        const tazza=o.part===r.g.door
        const basetta=['plate','shoe','wing'].includes(o.role)||vite||o.role==='seat'
        if(tazza)scarto.z=vite?4:19
        else if(basetta)scarto.x=-r.g.dir*(vite?3:19)
      }
      return {o,r,scarto}
    })
    return {mesh,items}
  })
  // Gli assi collegano le sedi di fissaggio alla ferramenta. Sono distinti
  // per colore dalle linee degli innesti in legno.
  const geo=new T.BufferGeometry(),punti=new T.BufferAttribute(new Float32Array(dati.size*12),3)
  geo.setAttribute('position',punti)
  const assi=new T.LineSegments(geo,new T.LineDashedMaterial({color:0x345c5b,
    dashSize:11,gapSize:9,transparent:true,opacity:.64,depthWrite:false}))
  assi.frustumCulled=false;gruppo.add(assi)
  const a=new V(),b=new V(),matrix=new T.Matrix4()
  let mostraCerniera,mostraGuida
  function posa(e,nascondi,f,g){
    const dettaglio=Math.max(f,g)
    gruppo.visible=e>.001&&nascondi<.48&&(!ritorno||dettaglio<.36)
    if(!gruppo.visible)return
    const isola=dettaglio>.36
    const s=step(e,.03,.93)
    if(!ritorno&&f>.36&&!mostraCerniera)mostraCerniera=modelloCerniera(gruppo,m,prima)
    if(!ritorno&&guida&&g>.36&&!mostraGuida)mostraGuida=guidaEsplosa(gruppo,m,guida)
    mostraCerniera?.(e,f)
    mostraGuida?.(e,g)
    istanze.visible=assi.visible=!isola
    if(isola)return
    for(const {mesh,items} of lotti){
      for(const [i,{o,r,scarto}] of items.entries()){
        matrix.copy(o.base)
        a.setFromMatrixPosition(matrix).addScaledVector(r.delta,e)
        a.addScaledVector(scarto,s*(r.guida?1+g*.68:1))
        matrix.setPosition(a)
        mesh.setMatrixAt(i,matrix)
      }
      mesh.instanceMatrix.needsUpdate=true;mesh.boundingSphere=null
    }
    assi.visible=e>.16
    if(!assi.visible)return
    let j=0
    for(const r of dati.values()){
      for(const lato of [0,1]){
        const punto=lato?r.presa:r.perno
        a.copy(punto).addScaledVector(lato?r.mobile.delta:r.fisso.delta,e)
        b.copy(punto).addScaledVector(r.delta,e)
        if(r.guida)b.addScaledVector(r.lato,(lato?20:-20)*s)
        else if(lato)b.z+=19*s
        else b.addScaledVector(r.lato,-19*s)
        punti.setXYZ(j++,a.x,a.y,a.z);punti.setXYZ(j++,b.x,b.y,b.z)
      }
    }
    punti.needsUpdate=true;assi.computeLineDistances()
    assi.material.opacity=.65*step(e,.16,.84)
  }
  function fuoco(g){
    const r=g?guida:prima
    if(!r)return
    const {centro,delta,lato,perno,presa}=r
    const mondo=p=>root.localToWorld(p.clone().add(delta))
    const target=mondo(centro)
    const dir=lato.clone().transformDirection(root.matrixWorld)
    const yaw=T.MathUtils.radToDeg(Math.atan2(dir.x,dir.z))+(g?-24:34)*r.g.dir
    const w=g?r.g.length*1.96:160
    const p1=g?centro.clone().addScaledVector(lato,-r.g.length*.14):perno.clone().addScaledVector(lato,-34)
    const p2=g?centro.clone().addScaledVector(lato,r.g.length*.14):presa
    if(g){p1.z-=r.g.travel*.427;p2.z+=r.g.travel*.427;p1.y+=r.g.length*.076;p2.y-=r.g.length*.076}
    else target.addScaledVector(dir,-11)
    return {vista:[...target.toArray(),yaw,g?31:23,w*2.05,w,w*.69],
      punti:[mondo(p1),mondo(p2)],guida:g,dir:r.g.dir,id:r.g.group}
  }
  function richiami(){
    // Sul davanti del mobile la guida destra è più leggibile.
    const destra=dati.get(m.slides[1]?.group)||guida
    return [prima,destra].filter(Boolean).map(r=>{
      const pos=r.centro.clone().add(r.delta)
      if(r.guida)pos.addScaledVector(r.lato,20).add(new V(0,0,r.g.travel*.27))
      return root.localToWorld(pos)
    })
  }
  return {posa,fuoco,richiami,dati}
}
