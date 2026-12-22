import * as T from 'three'
import {centro} from './pezzi.js'
import {ferramentaEsplosa} from './ferramenta-esplosa.js'
import {step} from './regia.js'

// La distanza fra i pezzi cambia per rendere leggibili i vani. Le dimensioni
// dei pannelli, le mortase e la sezione dei DOMINO restano quelle del progetto.
const V=T.Vector3
function scarto({p,angolo,seats},o,{x,y,z},ritorno){
  const dx=x-p.w/2,dz=z+p.d/2
  const v=new V(dx*.46,0,0)
  const alza=465
  if(seats){
    // Riva ha tre moduli sul fronte, una fila sul retro e un coprizoccolo.
    const modulo=o.id.split('-')[0]
    const retro=modulo==='M04'
    const offset=({M01:-495,M02:15,M03:500,M04:0})[modulo]
    if(o.role==='worktop')return v.set(0,1200,0)
    if(offset==null)return o.kind==='T'?v.set(Math.sign(dx)*790,0,0):v.set(0,0,(z < -p.d/2?-1190:870))
    v.set(offset,0,retro?-920:120)
    if(retro)v.x=dx*.3
    const lato=x-({M01:386,M02:1198,M03:1892,M04:1080})[modulo]
    switch(o.role){
      case 'side':v.x+=Math.sign(lato)*155;break
      case 'bottom':v.y-=165;break
      case 'top':case 'brace':v.y+=235;break
      case 'door':v.z+=600;v.x+=Math.sign(lato)*60;break
      case 'base':
        v.y=-alza
        if(o.kind==='P')v.z+=Math.sign(z+(retro?705:325))*105
        else v.x+=Math.sign(lato)*75
        break
      case 'back':v.z+=retro?335:-385;break
      default:
        if(o.drawer){
          v.z+=765+(z+270)*.38+(o.role==='drawerFace'?195:0)
          v.y+=(y-460)*.41-(o.role==='drawerBottom'?35:0)
          if(o.role==='drawerSide')v.x+=Math.sign(lato)*75
        }
    }
  }else{
    const esterno=Math.sign(dx)
    switch(o.role){
      case 'side':v.x+=esterno*150;break
      case 'top':v.y=298;break
      case 'bottom':v.y=-210;break
      case 'back':v.z=-485;break
      case 'door':v.z=665;break
      case 'base':
        v.set(0,-alza,0)
        if(o.kind==='T')v.x=esterno*97
        else if(p.plinth?.rails!==1)v.z=Math.sign(dz)*116
        break
      default:
        if(o.drawer){
          v.z=760+(z+150)*.48+(o.role==='drawerFace'?192:0)
          v.x=dx*.30
          v.y+=(y-335)*.15-(o.role==='drawerBottom'?48:0)
        }
    }
    // I due lati si separano uscendo dall’angolo. Gli assi locali di B
    // sono ruotati di 90° rispetto a quelli di A.
    if(angolo){v.x-=712;v.z-=168}
    if(ritorno){v.x+=507;v.z-=790}
  }
  v.y+=alza
  return v
}

export function pianoEsploso(data,ritorno=false){
  const {m}=data,pezzi=new Map()
  for(const o of m.parts){
    const home=centro(o)
    pezzi.set(o.id,{o,home,delta:scarto(data,o,home,ritorno)})
  }
  // Il primo piano segue il primo giunto sul bordo sinistro di un ripiano
  // libero. La coordinata di ciascun tassello proviene dal motore.
  const esempio=m.joints.findIndex(({edge,face})=>{
    const a=pezzi.get(edge),b=pezzi.get(face)
    return a.o.role==='shelf'&&a.home.x>b.home.x&&a.o.id.endsWith('.2')
  })
  const indice=esempio<0?m.joints.findIndex(j=>pezzi.get(j.edge).o.role==='shelf'):esempio
  const giunto=m.joints[indice]
  const serie=m.tenons.filter(t=>t.joint===indice)
  const coppie=m.joints.map(({edge,face})=>[pezzi.get(edge),pezzi.get(face)])
  return {pezzi,indice,giunto,serie,coppie}
}

export function vistaCostruttiva(data,corpo,lab,ritorno=false){
  const {m}=data,{root,ferramenta,lavello,sedute}=corpo
  const piano=pianoEsploso(data,ritorno)
  const {pezzi,indice,giunto,serie,coppie}=piano
  for(const [id,riga] of pezzi){
    riga.mesh=corpo.pezzi.get(id)
    riga.originale=riga.mesh.material
    riga.actual=new V()
  }
  const velature=new Map()
  function visibile(r,alpha){
    const {mesh,originale}=r
    mesh.visible=alpha>.002
    if(!mesh.visible||alpha>.998){mesh.material=originale;return}
    // Il materiale di scocca è condiviso. Solo i pannelli fuori dal dettaglio
    // usano la variante trasparente durante l’avvicinamento della camera.
    if(!velature.has(originale)){
      const copia=originale.clone()
      copia.onBeforeCompile=originale.onBeforeCompile
      copia.customProgramCacheKey=originale.customProgramCacheKey
      copia.transparent=true;copia.depthWrite=false
      velature.set(originale,copia)
    }
    mesh.material=velature.get(originale)
    mesh.material.opacity=originale.opacity*alpha
  }
  const accessori=ferramentaEsplosa(root,m,pezzi,ritorno)
  const gruppi=lab.domino(m,root)
  for(const {mesh} of gruppi){
    mesh.name='DOMINO · '+data.p.name
    mesh.visible=false
    mesh.material.color.set(0xdb672b)
  }
  const linee=new T.BufferGeometry()
  const punti=new T.BufferAttribute(new Float32Array(m.tenons.length*6),3)
  punti.setUsage(T.DynamicDrawUsage)
  linee.setAttribute('position',punti)
  const guide=new T.LineSegments(linee,new T.LineDashedMaterial({
    color:0x9b421e,dashSize:12,gapSize:8,transparent:true,opacity:.64,depthWrite:false
  }))
  guide.name='Assi delle mortase'
  guide.frustumCulled=false
  guide.visible=false
  root.add(guide)
  const matrix=new T.Matrix4(),q=new V(),a=new V(),b=new V()
  let attivo=false
  function ripristinaMateriali(){
    if(!attivo)return
    for(const r of pezzi.values())r.mesh.material=r.originale
  }
  function posa(e,macro=0,h=0,cerniera=0,guida=0){
    if(e===0&&!attivo)return
    attivo=e>0
    const zoom=Math.max(cerniera,guida)
    if(sedute)sedute.visible=e<.18
    if(lavello){lavello.position.y=e*1470;lavello.visible=Math.max(macro,zoom)<.4}
    ferramenta.visible=e<=.001
    accessori.posa(e,Math.max(macro,h),cerniera,guida)
    for(const [id,r] of pezzi){
      const {mesh,o,home,delta}=r
      const selezionato=!ritorno&&(giunto.edge===id||giunto.face===id)
      r.alpha=1-step(Math.max(zoom,selezionato?0:macro,o.role==='base'?0:h),.12,.59)
      visibile(r,r.alpha)
      mesh.quaternion.identity()
      mesh.position.copy(home).addScaledVector(delta,e)
      if(macro&&selezionato){
        const medio=coppie[indice][0].delta.clone().lerp(coppie[indice][1].delta,.5)
        medio.x+=id===giunto.edge?98:-98
        mesh.position.lerp(medio.add(home),macro)
      }
      if(h&&o.role==='base')mesh.position.lerp(home,h)
      r.actual.subVectors(mesh.position,home)
    }
    let i=0
    const scala=step(e,.015,.18)
    for(const {mesh,items} of gruppi){
      let n=0
      for(const t of items){
        const [bordo,faccia]=coppie[t.joint]
        if(!attivo||!bordo.mesh.visible||!faccia.mesh.visible)continue
        q.fromArray(t.center).addScaledVector(bordo.actual,.5).addScaledVector(faccia.actual,.5)
        const alpha=Math.min(bordo.alpha,faccia.alpha)
        const f=scala*alpha
        matrix.makeScale(f,f,f).setPosition(q)
        mesh.setMatrixAt(n++,matrix)
        a.fromArray(t.point).add(bordo.actual).lerp(q,1-alpha)
        b.fromArray(t.point).add(faccia.actual).lerp(q,1-alpha)
        punti.setXYZ(i++,a.x,a.y,a.z)
        punti.setXYZ(i++,b.x,b.y,b.z)
      }
      mesh.count=n
      mesh.visible=n>0
      mesh.instanceMatrix.needsUpdate=true
      mesh.boundingSphere=null
    }
    guide.visible=i>0&&e>.16
    if(guide.visible){
      punti.needsUpdate=true
      linee.setDrawRange(0,i)
      guide.computeLineDistances()
      guide.material.dashSize=12-5*macro
      guide.material.gapSize=8-3*macro
      guide.material.opacity=(.52+macro*.2)*step(e,.16,.78)
    }
  }
  function dettaglio(){
    const [bordo,faccia]=coppie[indice]
    const world=v=>root.localToWorld(v)
    const punti=serie.map(t=>world(new V(...t.center).addScaledVector(bordo.actual,.5).addScaledVector(faccia.actual,.5)))
    const target=punti[0].clone().lerp(punti.at(-1),.4)
    const sedi=[faccia,bordo].map(({o,actual})=>({
      pos:world(new V(...serie[0].point).add(actual)),id:o.id,
      profondita:m.byPart[o.id].find(foro=>foro.joint===indice).depth
    }))
    return {target,punti,serie,sedi}
  }
  return {posa,dettaglio,root,accessori,ripristinaMateriali}
}
