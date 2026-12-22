import * as T from 'three'
import {panelCache} from '../src/engine/panels.js'
import {bottega} from './arredi.js'
import {creaDF500} from './df500.js'
import {idFianco,cicloFori,corsaCava} from './lavorazione.js'
import {step,mix,finestra} from './regia.js'
import {sfuma} from './ambiente.js'

function appoggi(g,o){
  const b=bottega({}),{box,cilindro}=b
  const acciaio=b.mat(0xb8c1bd,'metallo'),gomma=b.mat(0x182321)
  // Piano forato, con lo sbalzo necessario a lasciare la costa sgombra.
  const top=new T.Shape()
  top.moveTo(-120,-330);top.lineTo(1830,-330);top.lineTo(1830,330)
  top.lineTo(-120,330);top.closePath()
  for(let i=0;i<20;i++)for(let j=-3;j<=3;j++){
    const foro=new T.Path()
    foro.absarc(-57+i*96,96*j,10,0,Math.PI*2,true)
    top.holes.push(foro)
  }
  const piano=new T.ExtrudeGeometry(top,{depth:26,curveSegments:12,
    bevelSegments:2,bevelSize:.85,bevelThickness:.8})
  const lastra=b.forma(g,piano,0xbca98b,0,-27,0)
  lastra.rotation.x=-Math.PI/2
  box(g,0x383e3b,855,-39,0,1947,21,658,2)
  for(const z of [-330,330]){
    box(g,acciaio,855,-45,z,1950,39,5,2.3)
    box(g,0x484f4d,855,-45,z+Math.sign(z)*2.7,1940,8,1)
  }
  // Due pressori a vite passano per i fori del banco ai lati del ripiano.
  for(const [x,s] of [[327,-1],[1479,1]]){
    const z=s*288,presa=s*158
    cilindro(g,acciaio,x,19,z,9,140)
    cilindro(g,0x1c2827,x,4,z,16,8)
    box(g,gomma,x,67,s*225,24,18,162,6)
    box(g,0x34413d,x,76,s*226,10,4,117,1.5)
    cilindro(g,gomma,x,63,z,19,27)
    cilindro(g,acciaio,x,63,presa,6,60)
    for(let i=0;i<9;i++)cilindro(g,0x8d9694,x,39+i*2.2,presa,6.4,1)
    cilindro(g,0x151d1d,x,o.t+3,presa,19,6)
    cilindro(g,0x779833,x,o.t+7,presa,16,3)
    cilindro(g,0x151d1d,x,93,presa,15,26)
    cilindro(g,0x283732,x,112,presa,15,23,13)
    cilindro(g,0x85ad40,x,123,presa,13,3)
    cilindro(g,0x283732,x,126,presa,12,4,13)
  }
  b.compatta(g)
  const materiali=[...new Set(g.children.map(mesh=>mesh.material))]
  return f=>{
    g.visible=f>.002
    if(!g.visible)return
    for(const m of materiali)sfuma(m,f)
    for(const mesh of g.children)mesh.castShadow=f>.75
  }
}

async function immagine(svg){
  const img=new Image()
  const [, , w,h]=svg.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number)
  const vettore=svg.replace(/<svg\b[^>]*>/,tag=>tag.replace(/ (width|height)="[^"]*"/g,'')
    .replace('<svg','<svg width="2500" height="'+Math.round(2500*h/w)+'"'))
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(vettore)
  await img.decode()
  return img
}

// Mandrino, pinza e taglienti elicoidali. La punta si posa sulla quota
// del foro indicata dalla tavola, con il suo diametro e il suo arresto.
function utensile(scene,d,lunghezza,passate){
  const b=bottega({}),g=b.gruppo(scene),r=d/2
  const acciaio=b.mat(0xc4cbcb,'metallo'),scuro=b.mat(0x465354,'metallo')
  b.cilindro(g,acciaio,0,lunghezza/2,0,r*.82,lunghezza)
  for(let i=0;i<passate;i++){
    const path=new T.CatmullRomCurve3(Array.from({length:38},(_,j)=>{
      const a=i*2*Math.PI/passate+j*.2
      return new T.Vector3(.78*r*Math.cos(a),j/37*lunghezza*.77+.13,.78*r*Math.sin(a))
    }))
    b.forma(g,new T.TubeGeometry(path,46,r*.22,6,false),scuro,0,0,0)
  }
  b.cilindro(g,acciaio,0,lunghezza+4,0,9,9,5)
  b.cilindro(g,scuro,0,lunghezza+12,0,12,11,9)
  for(let i=0;i<7;i++)b.cilindro(g,acciaio,0,lunghezza+8+1.32*i,0,10+i*.38,.69)
  b.cilindro(g,acciaio,0,lunghezza+23,0,14,12,12)
  b.cilindro(g,0x23302f,0,lunghezza+43,0,20,28,16)
  b.cilindro(g,0x8ca945,0,lunghezza+32,0,17.2,3)
  b.cilindro(g,scuro,0,lunghezza+55,0,19.5,5)
  b.cilindro(g,acciaio,0,lunghezza+61,0,22,8,19)
  b.cilindro(g,scuro,0,lunghezza+65,0,22.3,1.6)
  b.cilindro(g,acciaio,0,lunghezza+76,0,21,20,22)
  b.cilindro(g,0x27302d,0,lunghezza+88,0,20,6,21)
  b.cilindro(g,0x354640,0,lunghezza+93,0,17,5,20)
  b.cilindro(g,scuro,0,lunghezza+96,0,12,2)
  b.cilindro(g,0x172521,0,lunghezza+99,0,6,5)
  for(let i=0;i<28;i++){
    const a=i/28*Math.PI*2
    b.box(g,0x101818,18.5*Math.sin(a),lunghezza+45,18.5*Math.cos(a),1.8,16,2.2,.6).rotation.y=a
  }
  b.compatta(g)
  return (t,visibile,x,y,z)=>{
    g.visible=visibile
    g.position.set(x,y,z)
    g.rotation.y=t*90
  }
}

function riscontro(scene,fila,h){
  const b=bottega({}),g=b.gruppo(scene),x=fila.at-10
  // Il bordo rettificato del regolo coincide con la suola della macchina.
  b.box(g,0x536660,x-26,h+11,0,52,22,535,1.2)
  b.box(g,0xb4beb9,x-26,h+22,0,46,1,531,.4)
  for(const s of [-1,1]){
    b.box(g,0x364944,x-26,h+27,239*s,36,12,53,3)
    b.cilindro(g,0x657471,x-26,21,239*s,7,72)
    b.cilindro(g,0x1f2a27,x-26,h+37,239*s,14,14)
    b.cilindro(g,0x78983a,x-26,h+45,239*s,12,2)
  }
  b.compatta(g)
  return t=>{
    const f=finestra(t,38.29,38.66,41.39,41.69)
    g.visible=f>.001
    if(g.visible){
      g.position.y=37*(1-f)
      for(const o of g.children)sfuma(o.material,f)
    }
  }
}
export async function laboratorio(scene,data,parts){
  const {laboratorio:libro,p,m}=data
  const {fila,gruppi}=libro
  const immagini={}
  await Promise.all(['piano','tagli','fori','mortase'].map(async k=>immagini[k]=await immagine(libro[k])))
  const supporto=new T.Group()
  supporto.name='Banco di lavoro'
  scene.add(supporto)
  const {mesh,o,work}=parts.get(idFianco),canale=o.routes[0]
  const tavolo=appoggi(supporto,o),regolo=riscontro(scene,fila,o.t)
  const df=creaDF500(scene,fila,o.t)
  const originale=mesh.geometry,indice=m.parts.findIndex(x=>x.id===idFianco)
  const fori=libro.ordineFori.map(id=>m.holesByPart[idFianco].find(h=>h.id===id))
  const domino=m.byPart[idFianco]
  const punta=utensile(scene,fori[0].d,24,2),fresa=utensile(scene,canale.bit,27,2)
  const serie=fila.centers.map(centro=>domino.find(f=>f.id===centro.id))
  const altri=domino.filter(f=>!serie.includes(f))
  const geometrie=new Map()
  function lavorato(t,ciclo,trapano,progresso){
    const lunghezza=Math.round(progresso*80)*canale.length/80
    const n=trapano.i,d=Math.round(trapano.scavo*2)*.5
    const profondita=Math.round(ciclo.scavo*2)*.5
    const resto=Math.round(step(t,41.53,41.85)*3)*3
    if(resto===altri.length)return originale
    const key=[lunghezza,n,d,ciclo.i,profondita,resto].join('/')
    if(geometrie.has(key))return geometrie.get(key)
    const sedi=fori.slice(0,n)
    if(d>0)sedi.push({...fori[n],depth:d})
    sedi.push(...serie.slice(0,ciclo.i),...altri.slice(0,resto))
    if(profondita>0)sedi.push({...serie[ciclo.i],depth:profondita})
    const pezzo={...o,routes:lunghezza?[{...canale,length:lunghezza}]:[]}
    const cache=panelCache()
    cache.begin()
    const {geo,edges}=cache.panel(p,m,pezzo,indice,true,sedi.length?sedi:null,true)
    cache.finish();edges.dispose()
    // Limite anche dopo molti passaggi di andata e ritorno sulla barra.
    if(geometrie.size>47){
      const prima=geometrie.keys().next().value
      geometrie.get(prima).dispose();geometrie.delete(prima)
    }
    geometrie.set(key,geo)
    return geo
  }
  const sulBanco=new T.Vector3(o.a*.5,o.t*.5,0)
  const faccia=new T.Quaternion().setFromAxisAngle(new T.Vector3(-1,-1,0).normalize(),Math.PI)
  const diritto=new T.Quaternion()
  const betulla=new T.Color(0xfff0d8),tinta=new T.Color(0xd47540)
  let prima=false,ciclo,trapano
  function posa(t){
    const presente=t>=35.18&&t<43.16
    ciclo=df.posa(t)
    regolo(t)
    trapano=cicloFori(t,fori)
    punta(t,trapano.visibile,trapano.x,o.t+trapano.y,trapano.u-o.b/2)
    const progresso=corsaCava(t)
    const f=finestra(t,36.08,36.19,36.74,36.84)
    fresa(t,f>.001,canale.start+canale.bit/2+(canale.length-canale.bit)*progresso,
      o.t-canale.depth+(1-f)*217,o.b/2-canale.offset-canale.width/2)
    tavolo(finestra(t,35.93,36.24,41.58,41.88))
    if(!presente&&!prima)return
    const unisci=presente?step(t,42.36,43.1):1
    for(const r of parts.values()){
      if(r.o===o||r.o.drawer||r.o.role==='door')continue
      if(presente&&unisci<.001)r.mesh.visible=false
      if(t>=42||!presente)sfuma(r.mesh.material,unisci,r.o.id==='R1.2'&&t>=19.95&&t<=22.37)
    }
    mesh.geometry=presente?lavorato(t,ciclo,trapano,progresso):originale
    prima=presente
    if(!presente)return
    mesh.visible=t>=35.55
    const rientro=step(t,42,43.16)
    mesh.position.copy(sulBanco).lerp(work,step(t,42.06,43.16))
    mesh.quaternion.copy(faccia).slerp(diritto,rientro)
    mesh.children[0].visible=false
    mesh.material.color.copy(betulla).lerp(tinta,rientro)
    sfuma(mesh.material,step(t,35.55,35.79))
  }
  function luci(t,sun,sky){
    const f=finestra(t,35.36,35.69,42,42.78)
    if(!f)return
    const radius=mix(sun.shadow.camera.right,1140,f)
    sun.shadow.camera.left=sun.shadow.camera.bottom=-radius
    sun.shadow.camera.top=sun.shadow.camera.right=radius
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.radius=2.3;sun.shadow.normalBias=.13;sun.shadow.bias=-.00004
    sun.position.lerp(new T.Vector3(-420,2190,1180),f)
    sun.target.position.lerp(new T.Vector3(782,18,0),f)
    sun.intensity=mix(sun.intensity,2.12,f)
    sky.intensity=mix(sky.intensity,.76,f)
  }
  return {posa,luci,immagini,fila,gruppi,o,canale,fori,df,get ciclo(){return ciclo},get trapano(){return trapano}}
}
