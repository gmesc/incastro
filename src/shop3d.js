import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {tenonGeometry} from './incastri.js'
import {mats,plyCount} from './finiture.js'
import {superfici,birchEdges,tintedMDF} from './superfici.js'
import {applianceMeshes} from './cucina3d.js'
import {family,thread} from './fissaggi.js'
import {openerKey,openers} from './aperture.js'
import {camSample} from './eccentrici.js'
import {connectorGeometry} from './connettori3d.js'
import {tableKey} from './famiglie.js'
import {cupPattern} from './shop-progetto.js'

// Campioni illustrativi. Nessuna delle quote di disegno di questi solidi
// sintetici è usata per calcolare fori, lavorazioni o disponibilità.
const finite=(v,d,max=5000)=>Number.isFinite(v)&&v>0&&v<=max?v:d
export function sample3D(a,coat){
  const group=new T.Group(),d=a.raw.dimensioni||{},metal=0xb5c1c9,dark=0x55626e,light=0xe5ebed
  const plastic=0x38414b
  function add(label,geo,x,y,z,color=metal,edge=true){
    const mat=color?.isMaterial?color:new T.MeshStandardMaterial({color,roughness:.43,metalness:.25})
    const o=new T.Mesh(geo,mat)
    o.name=label;o.position.set(x,y,z)
    if(edge)o.add(new T.LineSegments(new T.EdgesGeometry(geo,34),new T.LineBasicMaterial({transparent:true,opacity:.33,color:0x293e4d})))
    group.add(o)
    return o
  }
  const box=(name,w,h,l,x,y,z,c)=>add(name,new T.BoxGeometry(w,h,l),x,y,z,c)
  const tube=(name,r,h,x,y,z,c)=>add(name,new T.CylinderGeometry(r,r,h,48),x,y,z,c)
  const ring=(name,r,t,h,x,y,z,c)=>{
    const shape=new T.Shape()
    shape.absarc(0,0,r,0,Math.PI*2,false)
    const cut=new T.Path()
    cut.absarc(0,0,r-t,0,Math.PI*2,true)
    shape.holes.push(cut)
    const g=new T.ExtrudeGeometry(shape,{depth:h,curveSegments:36,bevelEnabled:false})
    g.rotateX(-Math.PI/2)
    return add(name,g,x,y,z,c)
  }
  // Sagome di riconoscimento, prive di quote di foratura.
  function plate(width,length,holes){
    const shape=new T.Shape(),w=width/2,l=length/2
    shape.moveTo(-w,-l);shape.lineTo(w,-l);shape.lineTo(w,l);shape.lineTo(-w,l);shape.closePath()
    for(const [x,z,r,travel=0] of holes){
      const path=new T.Path()
      path.absarc(x+travel/2,z,r,-Math.PI/2,Math.PI/2,false)
      path.absarc(x-travel/2,z,r,Math.PI/2,Math.PI*1.5,false)
      path.closePath()
      shape.holes.push(path)
    }
    const g=new T.ExtrudeGeometry(shape,{depth:2,curveSegments:24,bevelEnabled:false})
    g.rotateX(-Math.PI/2)
    return g
  }
  switch(a.kind){
    case 'topFix':{
      const key=tableKey(a.id)
      if(key==='otto'){
        for(const x of [-8,8])ring('Occhiello',8,5,2,x,0,0,metal)
        box('Unione',6,2,9,0,1,0,metal)
      }else if(key==='clip'){
        add('Ala di fissaggio',plate(24,20,[[0,0,3]]),0,5,0)
        box('Piega',2,7,20,11,3.5,0)
        box('Linguetta',13,2,20,17.5,1,0)
      }else{
        add('Ala con asola',plate(40,24,[[0,0,3,19]]),0,0,0)
        add('Risvolto',plate(40,17,[[-11,0,2.4],[11,0,2.4]]),0,-8,-10).rotation.x=-Math.PI/2
      }
      break
    }
    case 'frameFix':{
      if(tableKey(a.id)==='inserto'){
        ring('Boccola',7,3,16,-11,-8,0,0xc5a172)
        for(let i=0;i<6;i++)ring('Filetto',8,1.2,1,-11,i*2.5-7,0,0xb79360)
        tube('Gambo',3.8,26,11,1,0)
        tube('Testa',7,5,11,16,0,dark)
      }else{
        add('Base della squadra',plate(32,30,[[0,0,3]]),0,0,0)
        add('Ala verticale',plate(32,32,[[-7,0,2.5],[7,0,2.5]]),0,16,-13).rotation.x=-Math.PI/2
      }
      break
    }
    case 'tableFoot':
      tube('Stelo',4.8,36,0,13,0)
      tube('Piede',17,7,0,-8,0,plastic)
      tube('Rondella',12,2,0,-4,0,light)
      add('Controdado',new T.CylinderGeometry(9,9,6,6),0,5,0,dark)
      break
    case 'plankJoin':
      if(tableKey(a.id)==='spina'){
        tube('Spina',4,36,0,0,0,0xe9bc83)
        for(let i=0;i<12;i++)tube('Rigatura',.34,34,4*Math.sin(i*Math.PI/6),0,4*Math.cos(i*Math.PI/6),0xbb905c)
      }else{
        const biscuit=tube('Lamella',13,4,0,0,0,0xe5bc8a)
        biscuit.scale.x=2.1
        for(let i=-5;i<=5;i++)box('Trama',.42,.2,22*Math.sqrt(1-i*i/36),i*4.5,2,0,0xc89f71).rotation.y=.4
      }
      break
    case 'board':{
      const w=Math.min(165,a.w||165),l=Math.min(108,a.h||108),t=a.t||19
      const g=new T.BoxGeometry(w,t,l),{position,normal}=g.attributes
      const layers=a.layers??(a.mat==='betulla'?plyCount(t):0)
      const mat=new T.MeshStandardMaterial({color:a.tint||mats[a.mat][1],roughness:.81})
      if(layers){
        const ply=new Float32Array(position.count)
        for(let i=0;i<ply.length;i++)if(!normal.getY(i))ply[i]=1+layers*(position.getY(i)/t+.5)
        g.setAttribute('ply',new T.BufferAttribute(ply,1))
        mat.onBeforeCompile=birchEdges
      }else if(a.mat==='mdf'&&a.tint)mat.onBeforeCompile=tintedMDF
      if(coat)coat(mat,a.mat,false,{},a.tint)
      add('Campione',g,0,0,0,mat)
      break
    }
    case 'opener':{
      const k=openerKey(a.id),item=openers[k],length=item?.depth
      if(length){
        const barrel=(name,r,h,x,color)=>{tube(name,r,h,x,0,0,color).rotation.z=Math.PI/2}
        const coat=k==='blum956a'?light:k==='salicePush'?metal:plastic
        barrel('Corpo da incasso',5,length,0,coat)
        for(let i=1;i<=5;i++)barrel('Nervatura',5.14,1,length/2-3*i,coat)
        barrel('Battuta',5.65,1,length/2+.5,dark)
        barrel('Puntale',4.2,8,length/2+5,metal)
        barrel('Magnete',3.3,1,length/2+9.5,plastic)
        if(k==='salicePush')box('Controcricchetto adesivo',1,14,20,length/2+15,0,0,metal)
        else barrel('Piastrina',7,1,length/2+15,metal)
      }else{
        // Pittogramma tridimensionale della posa interna, privo di forature.
        const wide=k==='ikeaUtrusta'
        box('Supporto indicativo',62,2,wide?30:20,0,-8,0,metal)
        box('Corpo applicato',60,14,16,0,0,0,wide?metal:light)
        box('Cursore',22,9,10,39,0,0,dark)
        tube('Punto di pressione',6,3,51,0,0,plastic).rotation.z=Math.PI/2
      }
      break
    }
    case 'hinge':{
      const r=finite(d.diametro_scodellino_mm,35,100)/2,h=finite(d.profondita_scodellino_mm,13,50)
      const black=/nero/i.test(a.name),coat=black?dark:metal
      const {pitch,offset}=cupPattern(a)||{pitch:45,offset:9.5}
      ring('Tazza',r,Math.min(1.4,r/2),h,0,-h,0,coat)
      tube('Fondo',r,.9,0,.5-h,0,black?plastic:dark)
      ring('Bordo',r+1.8,2.5,1.5,0,0,0,coat)
      for(const s of [-1,1]){
        const z=s*pitch/2
        box('Ala',10,1.2,Math.max(2,Math.abs(z)-r+5),-offset,.6,(z+s*(r-4))/2,coat)
        ring('Fissaggio',5.5,3.1,1.5,-offset,0,z,coat)
        box('Leva',19,5,2,11,4,s*6,dark).rotation.z=.4
        box('Fianco del braccio',34,9,1.8,34,9,s*7.5,coat)
      }
      box('Braccio',35,2,17,34,14,0,coat)
      box('Basetta',28,2,31,44,1,0,dark)
      box('Innesto',15,4,16,44,4,0,coat)
      for(const x of [27,41])tube('Registro',3.2,1.3,x,15.4,0,plastic)
      break
    }
    case 'guide':{
      const l=finite(d.lunghezza_nominale_NL_mm,400)
      const len=l*.92
      box('Staffa',l,26,2,0,8,-12,metal)
      box('Base',l,2,32,0,-4,3,dark)
      box('Profilo intermedio',len,12,21,l*.08,3,4,metal)
      box('Profilo mobile',len,9,18,l*.18,12,5,light)
      box('Fermo',19,17,18,l*.18+len/2-9,8,5,plastic)
      box('Innesto posteriore',8,21,10,l*.18-len/2,16,4,dark)
      break
    }
    case 'peg':{
      const dia=finite(d.spessore_mm,6),len=finite(d.lunghezza_mm,40)
      const width=Math.max(dia,finite(d.larghezza_nominale_mm,dia+13))
      const g=tenonGeometry({d:dia,width,length:len,axis:0})
      g.rotateX(Math.PI/2)
      add('Tassello DOMINO',g,0,0,0,/sipo/i.test(a.name)?0x905336:0xe2b981)
      for(const s of [-1,1])for(let i=-2;i<=2;i++){
        const slot=box('Rilievo',len*.61,.36,.16,0,i*width*.12,s*dia/2,/sipo/i.test(a.name)?0x73432c:0xc59863)
        slot.rotation.z=-.09
      }
      break
    }
    case 'rail':{
      // Mostriamo un tratto del profilo lungo, in modo che le pieghe
      // restino leggibili. La lunghezza di vendita compare sulla scheda.
      const l=Math.min(250,finite(d.lunghezza_mm||d.larghezza_binario_mm,220))
      const height=finite(d.altezza_mm||d.larghezza_altezza_mm,36),z=finite(d.profondita_mm||d.profondita_sistema_mm,9)
      box('Schiena del binario',l,height,finite(d.spessore_acciaio_mm,2),0,0,0,metal)
      box('Piega',l,2,z,0,height/2-2,z/2,light)
      box('Labbro',l,9,1.6,0,height/2+1,z,dark)
      break
    }
    case 'hanger':{
      if(d.diametro_mm){
        const r=finite(d.diametro_mm,30)/2,h=finite(d.altezza_profondita_mm,12)
        ring('Sede incassata',r,r*.22,h,0,-h/2,0,metal)
        tube('Fondo',r,1,0,-h/2,0,dark)
        box('Aggancio',r*1.8,2,r*.37,0,h/2,0,metal)
      }else{
        box('Corpo',39,48,16,0,0,0,/bianc/i.test(a.name)?light:metal)
        box('Gancio',25,6,10,30,14,0,dark)
        box('Dente',6,13,10,42,10,0,dark)
        box('Base di fissaggio',38,55,2,0,0,-9,dark)
        tube('Regolazione',4,14,6,24,0,metal)
      }
      break
    }
    case 'pin':{
      const r=finite(d.diametro_perno_mm,5)/2,l=finite(d.lunghezza_perno_inserimento_mm,7)
      tube('Perno',r,l,-l/2,0,0,metal).rotation.z=Math.PI/2
      tube('Spalla',r*1.55,1.25,0,0,0,dark).rotation.z=Math.PI/2
      box('Appoggio',10,3,7,5,0,0,metal)
      break
    }
    case 'appliance':case 'sink':case 'tap':case 'hood':{
      const kind=a.raw.categoria_incastro
      if(!['fridge','dishwasher','oven','hob','sink','tap','hood'].includes(kind))return null
      const w=finite(d.larghezza_mm,kind==='tap'?35:560),h=finite(d.altezza_mm,kind==='tap'?335:420),depth=finite(d.profondita_mm,440)
      const model={kind,id:'shop',name:a.name,xyz:[0,0,-depth],size:[w,h,depth],faceT:18,opening:h,
        core:[w/2,w*.91,depth/2,depth*.9],duct:[w/2,depth/2,0,h],cut:[w*.92,depth*.92],reach:finite(d.profondita_mm,190)}
      applianceMeshes(group,{parts:[],devices:[model]})
      if(kind==='fridge'||kind==='dishwasher'){
        const n=a.raw.incasso?.porte===2?2:1
        for(let i=0;i<n;i++){
          const y=n===1?0:i?h*.35:0,H=n===1?h:i?h*.65:h*.35
          box('Sportello',w-2,H-4,21,w/2,y+H/2,-11,kind==='fridge'?light:metal)
          box('Presa',w*.69,4,4,w/2,y+H-25,0,dark)
        }
      }
      break
    }
    case 'woodScrew':case 'machineScrew':
    case 'connector':{
      const type=family(a)
      const sample=camSample(a.id)
      if(sample){
        add(a.name,connectorGeometry(sample),0,0,0)
        break
      }
      const metric=finite(Number(thread(a).slice(1)),6,100)
      const diam=finite(d.diametro_mm,metric+6,100)
      const len=finite(d.lunghezza_mm,18,600)
      if(['insert','expansion','sleeve','tNut'].includes(type)){
        const info=a.raw.specifiche_tecniche||{},brass=/ottone/i.test(info.materiale),body=brass?0xc79550:metal
        const r=Math.max(diam/2,metric/2+.5),wall=Math.max(.3,r-metric*.425)
        ring('Corpo filettato',r,wall,len,0,-len/2,0,body)
        if(info.collare!==false&&type!=='expansion')ring('Collare',finite(d.flangia_mm,(r+1.4)*2,200)/2,1.5,1.1,0,len/2-1,0,brass?body:light)
        if(type==='insert'){
          for(let i=1;i<=7;i++)ring('Filetto esterno',r+.27,Math.min(.85,wall),.5,0,len/2-i*len/8,0,brass?0x907035:dark).rotation.z=-.12
          if(info.impronta==='Taglio')for(const side of [-1,1])box('Taglio',wall,.15,1,side*(r-wall/2),len/2,0,dark)
        }
        if(type==='expansion'){
          for(const side of [-1,1])box('Spacco',.25,len*.75,.6,0,-len*.125,side*(r-.25),dark)
          for(let i=0;i<4;i++)ring('Nervatura',r+.2,.45,.35,0,len/2-1-i*len/5,0,body)
        }
        if(type==='tNut')for(const [x,z] of [[1,0],[0,1],[-1,0],[0,-1]])box('Griffa',1,len*.55,1,x*(r+4),len*.23,z*(r+4),metal)
        break
      }
      if(['metric','wood','stud','joinBolt','confirmat','pin','doublePin'].includes(type)){
        const r=finite(d.diametro_mm,metric,100)/2
        tube('Gambo',r*.88,len,0,0,0)
        if(type!=='stud'&&type!=='doublePin'){
          tube('Testa',r*1.76,r,0,(len+r)/2,0)
          tube('Impronta',r*.8,.15,0,len/2+r,0,dark)
        }
        const n=Math.max(5,Math.min(24,Math.ceil(len/r)))
        for(let i=1;i<n;i++)tube('Filetto',r*1.04,.25,0,i*len/n-len/2,0,dark).rotation.z=.12
        break
      }
      if(type==='sleeveKit'||type==='magnetic'||type==='press'){
        const force=type==='press',magnet=type==='magnetic'
        const body=magnet?len:force?12:26,sleeve=finite(d.lunghezza_bussola_mm,force?12:22)
        tube(magnet?'Corpo magnetico':force?'Duplo':'Vite',magnet?6:3,body,0,-body/2,0)
        if(!magnet)tube(force?'Rondella':'Testa',6,2,0,-body,0,dark)
        const rr=magnet||force?6:4.5
        ring('Bussola',rr,rr-2.6,sleeve,0,6,0,force?light:metal)
        if(force)ring('Seconda bussola',rr,rr-2.6,sleeve,0,-body-sleeve-6,0,light)
        if(magnet)tube('Perno',2.5,7,0,2,0,dark)
        break
      }
      if(type==='mitre'){
        for(const side of [-1,1]){
          const body=tube('Tirante snodato',diam/2,len/2,side*len/4,0,0)
          body.rotation.z=Math.PI/2
          tube('Testa',diam*.6,4,side*(len/2-2),0,0).rotation.z=Math.PI/2
        }
        tube('Perno di rotazione',diam*.43,diam+1,0,0,0,dark).rotation.x=Math.PI/2
        break
      }
      if(type==='trapezoid'){
        box('Base dentata',36,2,18,0,0,0)
        box('Corpo',32,12,13,0,7,-1)
        tube('Vite obliqua',4,9,0,13,1,dark).rotation.x=.52
        for(const x of [-11,11])tube('Fissaggio',2,2,x,13,0,light)
        break
      }
      if(type==='tableLock'){
        for(const x of [-23,23])box('Piastra',36,3,32,x,0,0)
        box('Gancio',30,5,12,3,4,0,dark);box('Leva',32,3,15,-17,7,0).rotation.z=-.18
        break
      }
      if(type==='cross'){
        tube('Barilotto',diam/2,len,0,0,0)
        tube('Sede trasversale',metric/2,diam+.2,0,0,0,dark).rotation.x=Math.PI/2
        box('Impronta',diam*.7,.15,1,0,len/2,0,dark);break
      }
      if(['bracket','plate','tee','flatAngle','legPlate','hook'].includes(type)){
        const w=finite(d.larghezza_mm,40),t=finite(d.spessore_mm,2),h=finite(d.altezza_mm,30)
        if(type==='hook'){
          box('Piastra',20,len,t,0,0,0)
          for(const y of a.raw.specifiche_tecniche?.ganci===2?[-len*.28,len*.28]:[-len*.32,0,len*.32])box('Gancio',6,16,14,0,y,6).rotation.x=-.36
        }else if(type==='flatAngle'||type==='tee'){
          box('Ala 1',len,t,h,0,0,0);box('Ala 2',h,t,w,type==='tee'?0:(len-h)/2,0,(w-h)/2)
        }else{
          box('Piastra',w,t,type==='legPlate'?40:len,0,0,0)
          if(type==='bracket')box('Ala',w,h,t,0,h/2,-(len-t)/2)
          if(type==='legPlate')tube('Perno',metric/2,22,0,11,0)
        }
        break
      }
      if(type==='topTie'){
        tube('Tirante',3,len,0,0,0).rotation.z=Math.PI/2
        for(const s of [-1,1])tube('Corpo',17,16,s*(len-28)/2,0,0,metal)
        break
      }
      if(type==='detachable'){
        tube('Corpo di serraggio',7,11,0,0,0);box('Tassello',19,8,24,0,0,24,dark)
        tube('Tirante',2,40,0,0,20).rotation.x=Math.PI/2;break
      }
      if(type==='slider'){
        box('Profilo',92,7,14,0,0,0);box('Slitta',55,4,9,30,5,0,dark);break
      }
      if(!d.diametro_barilotto_mm&&!['cam','camKit'].includes(type))return null
      const r=finite(d.diametro_barilotto_mm||d.diametro_mm,15)/2,h=finite(a.raw.lavorazioni_montaggio?.foro_barilotto_profondita_mm,13)
      if(type==='camKit')tube('Tirante',3,40,0,0,r+20).rotation.x=Math.PI/2
      tube('Eccentrico',r,h,0,0,0,metal)
      box('Impronta',r,.12,1,0,h/2,0,dark);box('Impronta trasversale',1,.12,r,0,h/2,0,dark)
      tube('Sede del perno',r*.5,1.4,0,0,r-.5,plastic).rotation.x=Math.PI/2
      break
    }
    case 'flap':{
      if(/fissaggio|attacco/i.test(a.name))return null
      tube('Cilindro',8,118,-24,0,0,metal).rotation.z=Math.PI/2
      tube('Stelo',3,68,62,0,0,dark).rotation.z=Math.PI/2
      for(const x of [-89,99])ring('Snodo',8,4,8,x,-4,0,plastic)
      break
    }
    default:return null
  }
  return group
}

// L'anteprima condivide un solo contesto WebGL per tutte le schede.
// Disegno su richiesta e smaltimento dei solidi alla selezione successiva.
export function shopViewer(){
  let renderer,camera,scene,controls,coat,host,item,radius,observer
  const draw=()=>{if(item&&host)renderer.render(scene,camera)}
  function size(){
    const w=host?.clientWidth,h=host?.clientHeight
    if(!w||!h||!item)return
    renderer.setSize(w,h,false)
    const scale=Math.max(radius.y,radius.x*h/w)
    camera.left=-scale*w/h;camera.right=scale*w/h
    camera.top=scale;camera.bottom=-scale
    camera.updateProjectionMatrix()
    draw()
  }
  function init(){
    const canvas=document.createElement('canvas')
    canvas.setAttribute('role','img')
    renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true})
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2))
    scene=new T.Scene()
    scene.add(new T.HemisphereLight(0xf9feff,0xe0d8cc,1.82))
    const sun=new T.DirectionalLight(0xfffaf4,2.2)
    sun.position.set(3,6,4)
    scene.add(sun)
    const fill=new T.DirectionalLight(0xdce8ff,1)
    fill.position.set(-4,2,-4);scene.add(fill)
    camera=new T.OrthographicCamera(-1,1,1,-1,.01,30000)
    controls=new OrbitControls(camera,canvas)
    controls.enablePan=false;controls.minZoom=.42;controls.maxZoom=5
    controls.addEventListener('change',draw)
    canvas.addEventListener('dblclick',reset)
    observer=new ResizeObserver(size)
    coat=superfici(renderer,draw)
  }
  function release(){
    if(host)observer?.unobserve(host)
    host=null
    renderer?.domElement.remove()
    if(!item)return
    scene.remove(item)
    item.traverse(c=>{c.geometry?.dispose();c.material?.dispose()})
    item=null
  }
  function reset(){
    if(!item)return
    camera.position.set(.65,.62,1).normalize().multiplyScalar(radius.z*3)
    camera.up.set(0,1,0)
    camera.zoom=1;controls.target.set(0,0,0)
    controls.update()
    size()
  }
  function show(el,a){
    release()
    try{
      if(!renderer)init()
      item=sample3D(a,coat)
      if(!item){el.textContent='Forma non documentata. Consulta la scheda.';return false}
      const box=new T.Box3().setFromObject(item),sz=box.getSize(new T.Vector3())
      item.position.sub(box.getCenter(new T.Vector3()))
      radius={x:(sz.x*.85+sz.z*.55)*.58,y:(sz.y*.89+sz.x*.25+sz.z*.4)*.6,z:sz.length()}
      scene.add(item)
      host=el
      renderer.domElement.setAttribute('aria-label','Modello 3D indicativo · '+a.name)
      host.replaceChildren(renderer.domElement)
      observer.observe(host)
      reset()
      return true
    }catch{
      release()
      el.textContent='Anteprima 3D non disponibile. La scheda resta consultabile.'
      return false
    }
  }
  return {show,release,reset,rotate(x,y){
    if(!item)return
    const s=new T.Spherical().setFromVector3(camera.position)
    s.theta+=x;s.phi+=y;s.makeSafe()
    camera.position.setFromSpherical(s);controls.update();draw()
  }}
}
