import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const V=T.Vector3
const metallo=(color,roughness=.32,metalness=.76)=>new T.MeshStandardMaterial({color,roughness,metalness})
const gruppo=(parent,nome,pos=[0,0,0])=>{
  const g=new T.Group()
  g.name=nome;g.position.set(...pos);parent.add(g)
  return g
}
function solido(o,geo,m,x=0,y=0,z=0){
  const a=new T.Mesh(geo,m)
  a.position.set(x,y,z)
  o.add(a)
  return a
}
const blocco=(o,m,x,y,z,w,h,d,r=.55)=>solido(o,new RoundedBoxGeometry(w,h,d,2,r),m,x,y,z)
function perno(o,m,x,y,z,r,h,rb=r){
  return solido(o,new T.CylinderGeometry(r,rb,h,32),m,x,y,z)
}
function disco(o,m,x,y,z,r,h,rb=r){
  const s=perno(o,m,x,y,z,r,h,rb)
  s.rotation.x=Math.PI/2
  return s
}
function bordo(o,m,x,y,z,r,b){
  return solido(o,new T.TorusGeometry(r,b,8,42),m,x,y,z)
}
function estrudi(o,forma,m,da,a,smusso=.24){
  const geo=new T.ExtrudeGeometry(forma,{depth:a-da-2*smusso,bevelThickness:smusso,
    bevelSize:smusso,bevelSegments:3,curveSegments:14,bevelEnabled:smusso>0})
  return solido(o,geo,m,0,0,da+smusso)
}
function foro(forma,x,y,r){
  const path=new T.Path()
  path.absarc(x,y,r,0,Math.PI*2,false)
  forma.holes.push(path)
}
// Un'unica geometria per finitura in ciascun corpo rigido. I giunti conservano
// pivot indipendenti, anche quando si scorre la sequenza al contrario.
function compatta(g){
  const lotti=new Map()
  g.traverse(o=>{
    if(!o.isMesh)return
    o.updateWorldMatrix(true,false)
    const locale=g.matrixWorld.clone().invert().multiply(o.matrixWorld)
    const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry
    geo.applyMatrix4(locale)
    const pezzi=lotti.get(o.material)||[]
    pezzi.push(geo);lotti.set(o.material,pezzi)
    if(o.geometry!==geo)o.geometry.dispose()
  })
  g.clear()
  for(const [m,pezzi] of lotti){
    const mesh=solido(g,mergeGeometries(pezzi),m)
    mesh.castShadow=mesh.receiveShadow=true
    for(const t of pezzi)t.dispose()
  }
}

// Il primo piano corrisponde alla cerniera alta dell'anta sinistra. La basetta
// e la tazza usano i fori del progetto. Il profilo della ferramenta è illustrativo.
export function cerniera(parent,m,h){
  const nichel=metallo(0xa6afb2,.31),chiaro=metallo(0xdce1e3,.23)
  const scuro=metallo(0x566169,.37),interno=metallo(0x20272a,.44,.41)
  const ombra=metallo(0x101613,.45,.27)
  const fori=m.holes.filter(o=>o.group===h.group)
  const monta=new V(...h.mount),centro=new V(...h.cup)
  const fissa=gruppo(parent,'Basetta · '+h.wall,h.mount)
  const mobile=gruppo(parent,'Tazza · '+h.door)
  const piatto=gruppo(fissa,'Piastrina')
  piatto.rotation.y=Math.PI/2
  const tazza=gruppo(mobile,'Flangia',h.cup)
  tazza.rotation.y=Math.PI
  const foroTazza=fori.find(o=>o.kind==='cup')
  const schema=fori.filter(o=>o.kind==='plate').map(({point:[,y,z]})=>[monta.z-z,y-monta.y])
  if(![2,4].includes(schema.length))throw Error('Basetta del primo piano incompleta.')
  const fissaggi=fori.filter(o=>o.kind==='fix').map(({point:[x,y]})=>[centro.x-x,y-centro.y])
  const vite=(p,x,y,z,giro,r=3.7)=>{
    const testa=gruppo(p,'Vite',[x,y,z])
    testa.rotation.z=giro
    disco(testa,scuro,0,0,-.35,r+1,.65)
    bordo(testa,chiaro,0,0,-.03,r+.72,.23)
    disco(testa,nichel,0,0,.34,r-.27,.9,r)
    disco(testa,chiaro,0,0,.9,r-.8,.24,r-.27)
    // Impronta a croce con smusso, non stampata sulla texture.
    const face=new T.Shape()
    face.absarc(0,0,r-.95,0,2*Math.PI,false)
    const ph=new T.Path()
    const a=.48,l=r-1.54
    ph.moveTo(-a,-l)
    for(const [u,v] of [[a,-l],[a,-a],[l,-a],[l,a],[a,a],[a,l],[-a,l],[-a,a],[-l,a],[-l,-a],[-a,-a]])ph.lineTo(u,v)
    ph.closePath()
    face.holes.push(ph)
    disco(testa,ombra,0,0,1.03,r-1.16,.11)
    estrudi(testa,face,nichel,1.05,1.49,.1)
  }
  // Le basette di Riva hanno due viti in linea. La flangia lascia
  // materiale anche intorno a questi due fori centrali.
  const plaque=new T.Shape()
  if(schema.length===2){
    plaque.moveTo(-12,22).quadraticCurveTo(-19,22,-19,15).lineTo(-19,-15)
    plaque.quadraticCurveTo(-19,-22,-12,-22).lineTo(12,-22)
    plaque.quadraticCurveTo(19,-22,19,-15).lineTo(19,15)
    plaque.quadraticCurveTo(19,22,12,22).closePath()
  }else{
    plaque.moveTo(-13.4,22)
    plaque.quadraticCurveTo(-18.6,22,-18.6,16.5).lineTo(-18.6,-16.5)
    plaque.quadraticCurveTo(-18.6,-22,-13.4,-22)
    plaque.lineTo(-8,-22).bezierCurveTo(-4,-22,-5,-17,0,-17).bezierCurveTo(5,-17,4,-22,8,-22)
    plaque.lineTo(13.4,-22).quadraticCurveTo(18.6,-22,18.6,-16.5).lineTo(18.6,16.5)
    plaque.quadraticCurveTo(18.6,22,13.4,22)
    plaque.lineTo(8,22).bezierCurveTo(4,22,5,17,0,17).bezierCurveTo(-5,17,-4,22,-8,22).closePath()
  }
  for(const [x,y] of schema)foro(plaque,x,y,3.1)
  estrudi(piatto,plaque,nichel,.02,2.24,.35)
  for(const [i,[x,y]] of schema.entries())vite(piatto,x,y,2.72,i*.83+.1)
  blocco(piatto,scuro,0,0,3.02,37.2,19,2,1)
  blocco(piatto,nichel,.5,0,5.32,33,17.7,4,1)
  blocco(piatto,interno,-1,0,7.12,33.5,14,2.2,.87)
  for(const s of [-1,1]){
    blocco(piatto,chiaro,.6,s*8.65,6.65,32.8,1.4,5.9,.53)
    blocco(piatto,scuro,.8,s*8.65,7.78,24,1.7,1.3,.44)
  }
  blocco(piatto,scuro,14,0,10.3,9,14.6,6.8,1.2)
  blocco(piatto,chiaro,18,0,11,6.5,13,4,1.2)
  for(const dy of [-3,0,3])blocco(piatto,scuro,18,dy,13,3,.85,.29,.1)
  vite(piatto,10.7,0,13.3,-.22,3.52)

  const flangia=new T.Shape()
  flangia.moveTo(-18.4,-7.4).lineTo(-16.3,-22)
  flangia.bezierCurveTo(-15,-31,-4,-30,-2,-23)
  flangia.lineTo(-.7,-20).bezierCurveTo(10,-19,19.4,-11,19.4,0)
  flangia.bezierCurveTo(19.4,11,10,19,-.7,20)
  flangia.lineTo(-2,23).bezierCurveTo(-4,30,-15,31,-16.3,22)
  flangia.lineTo(-18.4,7.4).quadraticCurveTo(-20,0,-18.4,-7.4)
  foro(flangia,0,0,16.6)
  for(const [x,y] of fissaggi)foro(flangia,x,y,3.25)
  estrudi(tazza,flangia,nichel,.02,1.8,.26)
  for(const [i,[x,y]] of fissaggi.entries())vite(tazza,x,y,2.2,-.3+i*.92)
  const d=foroTazza.depth,r=foroTazza.d/2
  const sezione=[[0,-d+.5],[r-3,-d+.5],[r-.05,-d+1.9],[r,-1],[r+.15,1.7],
    [r-.1,2.1],[r-.85,2.22],[r-1.8,1.55],[r-2.05,-d+3.75],[r-3.5,-d+2.6],[0,-d+2.6]]
  solido(tazza,new T.LatheGeometry(sezione.map(v=>new T.Vector2(...v)),48),scuro).rotation.x=Math.PI/2
  bordo(tazza,chiaro,0,0,1.94,r-.2,.6)
  bordo(tazza,interno,0,0,-3.6,r-2.54,.48)
  disco(tazza,interno,0,0,-d+2.82,12.2,.45)
  blocco(tazza,scuro,-7.6,0,-1.42,7.2,19.3,9.22,1.6)
  blocco(tazza,interno,-7.6,0,2.2,6.8,15.4,3.5,1.4)
  for(const s of [-1,1]){
    blocco(tazza,nichel,7.5,s*8.3,2.7,10.8,3.6,15.5,1.5)
    perno(tazza,chiaro,7.5,s*8.3,8,4.2,3.5)
  }
  perno(tazza,scuro,7.5,0,8,2.6,21.55)
  for(const s of [-1,1])perno(tazza,chiaro,7.5,s*10.83,8,2.2,.35)
  // Due bielle di lunghezza fissa. La posa del gomito si ricava intersecando
  // le circonferenze centrate sui due assi. Nessuno stiramento durante la corsa.
  const origine=monta.clone().add(new V(11,0,1))
  const aggancio=centro.clone().add(new V(-7.5,0,-8))
  const A=38.5,B=34.8
  const lungo=gruppo(parent,'Cerniera · braccio esterno')
  const corto=gruppo(parent,'Cerniera · biella interna')
  blocco(lungo,scuro,0,0,A*.36,7.6,14,A*.79,1.6)
  blocco(lungo,nichel,3.3,0,A*.35,5.9,15.1,A*.83,1.63)
  blocco(lungo,chiaro,6.28,0,A*.37,.88,12.6,A*.71,.43)
  const eccentrico=gruppo(lungo,'Regolazione',[6.8,0,11.3])
  eccentrico.rotation.y=Math.PI/2
  disco(eccentrico,scuro,0,0,.28,5.18,.6)
  vite(eccentrico,0,0,.8,.55,3.73)
  for(const s of [-1,1]){
    blocco(lungo,nichel,.47,s*7.87,A/2,9.8,2.62,A+1,1.2)
    perno(lungo,nichel,0,s*7.87,A,4.54,2.7)
    perno(lungo,chiaro,0,s*9.43,A,3.16,.52)
    perno(lungo,scuro,0,s*9.81,A,1.76,.37)
    blocco(corto,chiaro,0,s*4.46,B/2,7.65,2.2,B+1,.99)
    perno(corto,scuro,0,s*4.46,B,3.83,2.2)
  }
  perno(lungo,scuro,0,0,0,3.55,19.8)
  perno(lungo,scuro,0,0,A,3.81,15.78)
  blocco(corto,scuro,0,0,B*.48,4.48,7.32,B*.91,1.14)
  blocco(corto,nichel,2.31,0,B*.4,3.4,8.79,B*.58,1.1)
  blocco(corto,interno,4.07,0,B*.43,.3,3.3,B*.34,.14)
  // La tavola piana riusa i profili delle estrusioni, in millimetri.
  parent.userData.tavola={piastra:plaque.getPoints(18),flangia:flangia.getPoints(18),h,fori}
  for(const g of [fissa,mobile,lungo,corto])compatta(g)
  mobile.matrixAutoUpdate=false
  const fine=new V(),normale=new V(),snodo=new V(),delta=new V()
  const posa=pose=>{
    const tr=pose.get(h.door)
    if(tr)mobile.matrix.copy(tr)
    else mobile.matrix.identity()
    mobile.matrixWorldNeedsUpdate=true
    fine.copy(aggancio).applyMatrix4(mobile.matrix)
    delta.copy(fine).sub(origine)
    const l=delta.length(),a=(A*A-B*B+l*l)/(2*l)
    if(l>A+B+.001||l<Math.abs(A-B))throw Error('Posa cerniera fuori corsa')
    normale.set(delta.z,0,-delta.x).normalize()
    snodo.copy(origine).addScaledVector(delta,a/l).addScaledVector(normale,Math.sqrt(Math.max(0,A*A-a*a)))
    lungo.position.copy(origine)
    lungo.rotation.y=Math.atan2(snodo.x-origine.x,snodo.z-origine.z)
    corto.position.copy(snodo)
    corto.rotation.y=Math.atan2(fine.x-snodo.x,fine.z-snodo.z)
  }
  posa(new Map())
  return posa
}
