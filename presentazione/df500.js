import * as T from 'three'
import {bottega} from './arredi.js'
import {cicloDF} from './lavorazione.js'

const pi=Math.PI
const V=T.Vector3
// Carene a sezione variabile. I semiraggi sono misurati sui due piani
// ortogonali all'asse di avanzamento, orientato lungo X.
function carena(anelli,potenza=.76){
  const n=44,vertici=[],triangoli=[],uv=[]
  const f=u=>Math.sign(u)*Math.abs(u)**potenza
  for(const [i,[x,y,ry,rz]] of anelli.entries()){
    for(let j=0;j<n;j++){
      const a=2*pi*j/n
      vertici.push(x,y+ry*f(Math.sin(a)),rz*f(Math.cos(a)))
      uv.push(i/(anelli.length-1),j/n)
      if(i){
        const a=(i-1)*n+j,b=(i-1)*n+(j+1)%n
        triangoli.push(a,a+n,b,b,a+n,b+n)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertici,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(triangoli);g.computeVertexNormals()
  return g
}
function targhetta(p,x,y,z,w,h,s,colore,alto=false){
  const c=document.createElement('canvas')
  c.width=512;c.height=Math.round(512*h/w)
  const ctx=c.getContext('2d')
  ctx.fillStyle=colore
  ctx.font='900 '+Math.floor(c.height*.9)+'px Arial, sans-serif'
  ctx.textBaseline='middle';ctx.textAlign='center'
  ctx.fillText(s,c.width/2,c.height*.55,c.width*.97)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({
    map,alphaTest:.4,transparent:true,depthWrite:false,toneMapped:false}))
  m.position.set(x,y,z)
  if(alto)m.rotation.x=-pi/2
  p.add(m)
}
function tuboCurvo(p,mat,pts,r,segmenti=32){
  const path=new T.CatmullRomCurve3(pts.map(a=>new V(...a)))
  const o=new T.Mesh(new T.TubeGeometry(path,segmenti,r,14,false),mat)
  o.castShadow=o.receiveShadow=true
  p.add(o)
  return o
}

// Modello illustrativo della DF 500 Q. Il piano della battuta è X=0,
// l'origine è il centro della fresa. La piastra resta sulla costa mentre
// l'unità motore si sposta sulle due colonne.
export function creaDF500(parent,fila,spessore){
  const b=bottega({}),{gruppo,box,tubo,cilindro,forma}=b
  const macchina=gruppo(parent),ferma=gruppo(macchina),motore=gruppo(macchina)
  macchina.name='DOMINO DF 500 Q'
  ferma.name='Battuta e squadra a 90°'
  motore.name='Corpo motore su guide'
  const telaio=gruppo(ferma),guscio=gruppo(motore)
  const metallo=(col,ruv=.34)=>{
    const m=b.mat(col,'metallo')
    m.roughness=ruv
    m.userData.kind='metallo'+ruv
    return m
  }
  const al=metallo(0xd6d7d3,.31),ferro=metallo(0x626c6e,.38)
  const fusione=metallo(0x949d9e,.49),inox=metallo(0xd9e0e0,.21)
  const nero=b.mat(0x14191c),gomma=b.mat(0x0b1012),carbone=b.mat(0x222b2d)
  const verde=b.mat(0x83c634),verdeScuro=b.mat(0x519e2c)
  const asseX=(p,m,x,y,z,r,d,r2=r)=>{
    const v=cilindro(p,m,x,y,z,r,d,r2)
    v.rotation.z=-pi/2
    return v
  }
  function vite(g,x,y,z,asse='z',r=3){
    const segno=z<0?-1:1
    const o=gruppo(g,x,y,z)
    if(asse==='z')o.rotation.x=segno*pi/2
    cilindro(o,ferro,0,0,0,r,1.4)
    cilindro(o,gomma,0,.82,0,r*.54,.45,r*.54,6)
  }
  // Semigusci del motore, raccordo posteriore e feritoie di raffreddamento.
  forma(guscio,carena([
    [-341,30,.2,.2],[-341,30,19,20],[-337,30,23,24],[-331,30,26,29],
    [-323,30,28,31],[-300,30,29,32],[-282,30,30,32],[-278,30,30,32],
    [-277,30,27,30],[-273,30,28,30],[-271,30,30,32],
    [-231,30,32,34],[-207,30,36,36],[-195,30,40,40],
    [-173,30,42,43],[-159,30,42,43],[-158,30,3,3]
  ]),carbone,0,0,0)
  forma(guscio,carena([
    [-281,30,28,31],[-280,30,31,33],[-275,30,31,33],[-273,30,31,33],
    [-272,30,28,30]
  ]),nero,0,0,0)
  forma(guscio,carena([
    [-166,29,40,41],[-163,29,43,44],[-156,29,43,44],
    [-154,29,39,40],[-153,29,34,37]
  ]),gomma,0,0,0)
  for(const s of [-1,1]){
    for(let i=0;i<7;i++){
      const vent=box(guscio,gomma,-325+5.7*i,29,s*(30.8+i*.32),3.1,30,2,1)
      vent.rotation.z=-.23
    }
    for(let i=0;i<5;i++){
      const vent=box(guscio,gomma,-190+i*5,28,s*(41.4+i*.48),2.85,33,1.6,.6)
      vent.rotation.z=-.18
    }
    for(let i=0;i<4;i++)box(guscio,nero,-239,15+i*2.3,s*(31.9+i*.36),61,1.2,2,.46)
    vite(guscio,-282,34,32.2*s)
    vite(guscio,-197,48,37*s)
    box(guscio,nero,-238,33,s*33.7,78,20,6,2.9)
  }
  // Interruttore a slitta e ghiera verde di regolazione della larghezza.
  box(guscio,gomma,-222,62.5,0,54,9,28,4.3)
  box(guscio,verdeScuro,-209,68,0,32,10,21,4.4)
  for(let i=0;i<6;i++)box(guscio,verde,-221+i*4,73,0,1.35,1.3,19,.5)
  cilindro(guscio,gomma,-140,69,0,24,8)
  cilindro(guscio,nero,-140,74,0,20,8)
  cilindro(guscio,verde,-140,78,0,17,6)
  for(let j=0;j<24;j++){
    const a=pi*j/12
    cilindro(guscio,verdeScuro,-140+Math.sin(a)*17,78,Math.cos(a)*17,1,5,1,8)
  }
  box(guscio,verde,-140,83,0,9,6,34,2).rotation.y=.59
  box(guscio,nero,-140,86,0,1.4,.55,26,.2).rotation.y=.59
  // Carter in lega, cuscinetti della slitta e battuta di profondità.
  forma(guscio,carena([[-160,29,38,41],[-155,29,41,43],[-128,29,40,44],
    [-113,27,36,40],[-102,24,32,35],[-97,21,31,33],[-96,21,.1,.1]],.52),fusione,0,0,0)
  box(guscio,nero,-107,25,0,55,62,70,10)
  box(guscio,carbone,-86,25,0,38,62,75,9)
  for(const s of [-1,1]){
    asseX(guscio,ferro,-105,5,44*s,13,66)
    asseX(guscio,nero,-79,5,44*s,14,11)
    asseX(telaio,inox,-42,5,44*s,8,74)
    box(guscio,ferro,-134,28,43.4*s,39,16,2,.75)
    vite(guscio,-151,10,43.5*s,undefined,3.2)
    for(let i=0;i<5;i++)box(guscio,nero,-144+i*6.6,31,s*44.7,1.2,6,.7,.3)
    box(guscio,verde,-131,21,s*46,11,12,7,2.7)
    box(guscio,verdeScuro,-131,21,s*50,7,2,1,.4)
    box(guscio,nero,-100,35,s*37,31,5,2,.8)
    for(let i=0;i<3;i++)box(guscio,fusione,-102+i*5,48,s*35.3,1.8,8,2,.9)
  }
  // Piastra di appoggio, con bocca centrale aperta per la corsa della fresa.
  box(telaio,fusione,-43,-7,0,86,6,145,2)
  box(telaio,al,-50,-9,0,79,2,141,.8)
  box(telaio,al,-6,35,0,12,54,154,2)
  for(const s of [-1,1]){
    box(telaio,al,-6,1,47*s,12,15,60,1)
    box(telaio,fusione,-35,4,66*s,67,18,13,3)
    box(telaio,al,-37,16,56*s,14,53,17,3)
    cilindro(telaio,inox,-37,44,56*s,5.3,53)
    box(telaio,ferro,-29,57,56*s,29,14,18,3)
    box(telaio,fusione,-35,73,56*s,19,12,17,2)
    vite(telaio,-35,79,56*s,'y',3.4)
    box(telaio,nero,-36,11,71*s,37,4,5,1)
    vite(telaio,-59,5,72*s)
    vite(telaio,-16,5,72*s)
  }
  // Per la mortasa sulla faccia la squadra è ribaltata a filo della piastra.
  // L'intero telaio è dietro X=0. Solo il tagliente può attraversare il legno.
  macchina.rotation.z=-pi/2
  ferma.name='Piastra di appoggio e squadra ribaltata'
  for(const s of [-1,1]){
    box(telaio,al,-4,64,44*s,8,69,63,1.8)
    box(telaio,fusione,-15,59,62*s,14,68,13,2.8)
    for(let j=0;j<6;j++)box(telaio,ferro,-8.2,82,(21+j*8)*s,.5,j%2?7:13,.82)
    box(telaio,ferro,-13,33,67*s,18,31,14,3)
    tubo(telaio,al,[-28,39,67*s],[-14,82,67*s],5)
    const pivot=cilindro(telaio,nero,-15,34,76*s,10,9)
    pivot.rotation.x=pi/2
    const leva=gruppo(telaio,-15,34,82*s)
    leva.rotation.z=1.92
    box(leva,verde,13,0,0,38,10,6,2.8)
    vite(leva,0,0,3*s,'z',4)
    box(telaio,ferro,-17,32,14*s,11,37,8,1.4)
  }
  box(telaio,al,-4,92,0,8,13,33,1.4)
  box(telaio,nero,-8.1,92,0,.6,11,1.1)
  box(telaio,nero,-9,39,0,3,18,32,1.25)
  box(telaio,verde,-10.65,40,0,.35,15,1.4)
  // Impugnatura a pomolo, con piede rialzato e guancette laterali.
  box(telaio,fusione,-32,60,0,33,28,81,4)
  cilindro(telaio,gomma,-36,77,0,22,18,18)
  const manico=forma(telaio,new T.LatheGeometry([
    [0,77],[21,77],[22,84],[30,89],[33,94],[33,102],[31,108],
    [26,113],[18,116],[0,117]
  ].map(([x,y])=>new T.Vector2(x,y)),44),nero,-7,0,0)
  manico.scale.z=1.21;manico.position.x=-36
  for(let i=0;i<3;i++){
    const anello=forma(telaio,new T.TorusGeometry(33,.95,7,56),gomma,-36,95+i*3.2,0)
    anello.rotation.x=pi/2;anello.scale.y=1.21
  }
  // Tubo di aspirazione e cavo plug-it seguono la parte a cui sono collegati.
  tubo(telaio,nero,[-36,22,-38],[-78,35,-100],16,14)
  tubo(telaio,gomma,[-78,35,-100],[-102,41,-130],17)
  const tuboPunti=[[-102,41,-130],[-149,43,-180],[-259,38,-220],[-380,22,-251],[-540,-8,-228]]
  tuboCurvo(telaio,carbone,tuboPunti,13.6,78)
  const curva=new T.CatmullRomCurve3(tuboPunti.map(p=>new V(...p)))
  const cerchio=new T.TorusGeometry(13.8,.96,5,18)
  for(let i=0;i<100;i++){
    const f=i/100
    const ring=forma(telaio,cerchio,nero,...curva.getPointAt(f).toArray())
    ring.quaternion.setFromUnitVectors(new V(0,0,1),curva.getTangentAt(f))
  }
  asseX(guscio,gomma,-350,34,0,10,24)
  asseX(guscio,verdeScuro,-357,34,0,10.3,5)
  asseX(guscio,gomma,-371,34,0,6,23,8)
  tuboCurvo(guscio,gomma,[[-380,34,0],[-456,30,18],[-563,12,48],[-722,-60,82],[-920,-154,175]],3.4)
  b.compatta(telaio);b.compatta(guscio)
  targhetta(motore,-238,33,36.82,68,14,'FESTOOL','#93d132')
  targhetta(motore,-134,38,44.75,36,6,'DF 500 Q','#f3f2e6')
  targhetta(ferma,-36,117.15,0,39,10,'DOMINO','#c9d5ca',true)
  const albero=gruppo(motore)
  albero.name='Fresa pendolare'
  asseX(albero,inox,-19,0,0,fila.d/2,38)
  for(const s of [-1,1])box(albero,ferro,-5,1.4*s,0,10,fila.d*.5,3,.65).rotation.x=.42
  const posa=t=>{
    const ciclo=cicloDF(t,fila,spessore)
    macchina.visible=ciclo.visibile
    macchina.position.set(ciclo.x,ciclo.y,ciclo.z)
    motore.position.x=ciclo.profondita
    albero.position.z=ciclo.oscillazione
    albero.rotation.x=(t-39)*140
    return ciclo
  }
  return {macchina,ferma,motore,albero,posa}
}
