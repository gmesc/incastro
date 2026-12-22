import * as T from 'three'
import {bottega} from './arredi.js'
import {step} from './regia.js'

// I tre profili telescopici sono una vista illustrativa. Lunghezza, altezza,
// corsa e fissaggi provengono dalla guida nel mobile selezionato.
export function guidaEsplosa(root,m,{g,delta,centro}){
  const b=bottega({}),{gruppo,box,forma}=b
  const guide=gruppo(root)
  guide.name='Guida · '+g.group
  guide.scale.x=g.dir
  const metallo=(v,r)=>{
    const mat=b.mat(v,'metallo')
    mat.roughness=r;mat.userData.kind='acciaio'+r
    return mat
  }
  const chiaro=metallo(0xc8d3d9,.31),acciaio=metallo(0x8b9da4,.34)
  const lucido=metallo(0xe7e8e3,.18),brunito=metallo(0x4d5a60,.4)
  const gomma=b.mat(0x17282a)
  const L=g.length,H=g.height
  const fori=m.holes.filter(h=>h.group===g.group)
  const asse=(parent,x,y,z,r,h,col,n=24)=>{
    const mesh=b.cilindro(parent,col,x,y,z,r,h,r,n)
    mesh.rotation.z=Math.PI*.5
    return mesh
  }
  function vite(parent,x,z,h,verso){
    const d=h.d,faccia=x+verso*2
    asse(parent,x-verso*h.depth*.5,0,z,d*.44,h.depth+2,brunito)
    for(let j=0;j<6;j++)asse(parent,x-verso*h.depth*j/6,0,z,d*.52,.48,acciaio,12)
    asse(parent,x+verso,0,z,d*1.12,2,chiaro)
    asse(parent,faccia,0,z,d*.91,.4,acciaio)
    box(parent,gomma,faccia+verso*.22,0,z,.2,d*.4,d*1.35)
    box(parent,gomma,faccia+verso*.22,0,z,.2,d*1.35,d*.4)
  }
  const profili=[-1,0,1].map(i=>{
    const p=gruppo(guide),l=L-(i===0?14:0),h=H*(i<0?1:i===0?.77:.56)
    const lato=i===1?-1:1
    const met=i<0?acciaio:i===0?brunito:chiaro
    const sagoma=new T.Shape(),r=2.2
    sagoma.moveTo(-l*.5+r,-h*.5)
    for(const s of [1,-1]){
      sagoma.lineTo(s*(l*.5-r),-s*h*.5)
      sagoma.quadraticCurveTo(s*l*.5,-s*h*.5,s*l*.5,-s*(h*.5-r))
      sagoma.lineTo(s*l*.5,s*(h*.5-r))
      sagoma.quadraticCurveTo(s*l*.5,s*h*.5,s*(l*.5-r),s*h*.5)
    }
    sagoma.closePath()
    for(const f of fori){
      if(!i||(i===1?'box':'case')!==f.kind)continue
      const z=f.point[2]-centro.z
      const apertura=new T.Path()
      apertura.absarc(-z,0,f.d*.78,0,Math.PI*2,true)
      sagoma.holes.push(apertura)
      const rondella=forma(p,new T.TorusGeometry(f.d*.91,.54,6,36),lucido,lato*1.1,0,z)
      rondella.rotation.y=Math.PI*.5
      vite(p,lato*14,z,f,lato)
    }
    if(!i){
      // Finestre di accesso al profilo fisso, indipendenti dai fori nel legno.
      for(const s of [-1,1]){
        const X=s*(l*.5-34),f=new T.Path()
        f.moveTo(X-15,-5.5)
        f.lineTo(X+15,-5.5);f.absarc(X+15,0,5.5,-Math.PI/2,Math.PI/2,false)
        f.lineTo(X-15,5.5);f.absarc(X-15,0,5.5,Math.PI/2,3*Math.PI/2,false)
        f.closePath();sagoma.holes.push(f)
      }
    }
    const lamiera=new T.ExtrudeGeometry(sagoma,{depth:1.46,curveSegments:12,
      bevelEnabled:true,bevelSize:.22,bevelThickness:.25,bevelSegments:2})
    forma(p,lamiera,met,-.73,0,0).rotation.y=Math.PI/2
    for(const s of [-1,1]){
      box(p,met,lato*2,s*(h/2-1),0,6,2,l, .72)
      box(p,chiaro,lato*4.4,s*(h/2-2.2),0,1.58,3.5,l-.6,.65)
      box(p,brunito,lato*1.26,s*(h/2-4.7),0,1.07,.79,l-7,.37)
      box(p,met,-lato*.8,s*h*.21,0,1.5,1.28,l-43,.58)
      if(i===0){
        const y=s*(h*.5-1.8)
        const z0=-l*.22,z1=l*.2
        box(p,0x2b393b,3.8,y,(z1+z0)/2,4.4,5.7,z1-z0+6,1.1)
        for(let z=z0;z<z1;z+=9)
          forma(p,new T.SphereGeometry(2.68,14,9),lucido,5.81,y,z)
        box(p,acciaio,4.1,y+s*2.84,(z1+z0)/2,3.8,.75,z1-z0+6,.24)
      }
    }
    if(i<0)box(p,gomma,4,0,-l/2+6,7,h*.63,12,2)
    if(i===1){
      box(p,brunito,1.6,0,l*.19,1,5,48,.45)
      box(p,gomma,2.4,0,l*.19,2,9,19,1)
      box(p,gomma,2.8,2,l*.19+17,1.8,3.4,22,1).rotation.x=-.18
      asse(p,3.3,0,l*.19-5,2.48,1.2,acciaio)
    }
    b.compatta(p)
    return {i,p}
  })
  return (e,f)=>{
    guide.visible=f>.36
    if(!guide.visible)return
    guide.position.copy(centro).addScaledVector(delta,e)
    const k=step(f,.36,.93)
    for(const {i,p} of profili)p.position.set(i*(22+(L*.14-22)*k),-i*L*.076*k,i*g.travel*(.27+.157*k))
  }
}
