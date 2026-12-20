import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {machinedGeometry,tenonGeometry} from './incastri.js'
import {wood} from './scena.js'

const V=T.Vector3
// Ritratto locale dell'innesto. La costa è riordinata a sinistra e la
// faccia a destra. Sono rappresentati i limiti reali di un angolo, anche
// quando si invertono testa e fianco. Taglio di dettaglio lungo Z.
export function jointSample(m,index,mark){
  const j=m.joints[index],o=m.tenons.find(q=>q.joint===index&&q.index===mark)
  const pair=m.mortises.filter(q=>q.id===o.id)
  const [a,b]=[j.edge,j.face].map(id=>m.parts.find(v=>v.id===id))
  const top=j.cross??1-o.axis,t=a.t,length=Math.max(42,j.profile.edgeDepth+15)
  const y=j.profile.fromLow
  const low=Math.max(-j.at,-y-20),high=Math.min(b.size[top]-j.at,t-y+20)
  const extent=Math.min(29,j.marks[mark],j.usable-j.marks[mark])
  const parts=[
    {id:a.id,kind:'H',xyz:[-length,-y,-extent],size:[length,t,2*extent]},
    {id:b.id,kind:'V',xyz:[0,low,-extent],size:[b.t,high-low,2*extent]}
  ]
  const local=piece=>({...piece,point:[0,0,0],axis:0,run:2})
  const pockets=pair.map((v,i)=>({...local(v),sign:i?1:-1}))
  const peg={...local(o),sign:1,center:[(j.profile.faceDepth-j.profile.edgeDepth)/2,0,0]}
  return {parts,pockets,peg}
}

// Un solo visualizzatore per tutti i giunti. Riuso il canvas e i controlli
// durante il cambio di fila per non esaurire i contesti WebGL del browser.
export function createInspector(){
  const render=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
  render.setPixelRatio(Math.min(devicePixelRatio||1,2))
  const canvas=render.domElement,scene=new T.Scene(),group=new T.Group()
  canvas.setAttribute('aria-label','Dettaglio DOMINO in 3D. Trascina per ruotare, scorri per ingrandire.')
  const cam=new T.OrthographicCamera(-1,1,1,-1,.1,2000)
  const controls=new OrbitControls(cam,canvas)
  controls.enablePan=false
  controls.minZoom=.2;controls.maxZoom=40
  const tex=wood()
  const light=new T.DirectionalLight(0xfffaf1,2)
  light.position.set(-3,6,4)
  const rim=new T.DirectionalLight(0xffe7b8,.85)
  rim.position.set(4,2,-2)
  scene.add(group,new T.HemisphereLight(0xfff8ef,0xe2e7eb,1.6),light,rim)
  let host,center,size
  function draw(){if(host?.clientWidth)render.render(scene,cam)}
  function fit(){
    if(!host?.clientWidth)return
    const w=host.clientWidth,h=host.clientHeight
    render.setSize(w,h,false)
    cam.left=-w/2;cam.right=w/2;cam.top=h/2;cam.bottom=-h/2
    controls.target.copy(center)
    cam.position.copy(center).add(new V(.13,.45,1).normalize().multiplyScalar(450))
    cam.zoom=Math.max(.2,Math.min((w-32)/(size.x+size.z*.14),(h-22)/(size.y+size.z*.47)))
    cam.updateProjectionMatrix();controls.update();draw()
  }
  const watcher=new ResizeObserver(fit)
  controls.addEventListener('change',draw)
  function release(){
    host=null
    watcher.disconnect()
    canvas.remove()
    group.traverse(n=>{n.geometry?.dispose();n.material?.dispose()})
    group.clear()
  }
  function sample(el,m,index,mark,mode){
    release()
    host=el;host.append(canvas)
    const {parts,pockets,peg}=jointSample(m,index,mark)
    const open=mode==='open',clear=mode==='clear'
    const gap=open?peg.length/2+24:clear?0:peg.length/2+10
    for(const [i,piece] of parts.entries()){
      const dir=i?1:-1
      const geo=machinedGeometry(piece,null,[pockets[i]])
      const {position:q,normal:n,uv,shade}=geo.attributes,colors=[]
      for(let v=0;v<q.count;v++){
        const face=i?n.getY(v):n.getX(v)
        const zSide=Math.abs(n.getZ(v))>.7
        const a=i?q.getY(v):q.getX(v),b=i?q.getX(v):q.getY(v)
        uv.setXY(v,(face&&!zSide?q.getZ(v):a)/620+.24+i*.5,
          (face||zSide?b:q.getZ(v))/310+.51)
        const f=Math.pow(shade.getX(v),1.85)*(face?.85:1)
        colors.push(f,f,f)
      }
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      const mat=new T.MeshStandardMaterial({map:tex,vertexColors:true,roughness:.86,
        color:i?'#e4b477':'#f0c68d',transparent:clear,opacity:clear?.21:1,depthWrite:!clear})
      const mesh=new T.Mesh(geo,mat)
      const pivot=new T.Group()
      pivot.position.x=gap*dir
      if(open)pivot.rotation.y=.74*dir
      mesh.position.fromArray(piece.xyz.map((x,k)=>x+piece.size[k]/2))
      mesh.add(new T.LineSegments(new T.EdgesGeometry(geo,21),new T.LineBasicMaterial({
        transparent:true,opacity:clear?.42:.49,color:'#6b4723',depthWrite:false})))
      pivot.add(mesh);group.add(pivot)
    }
    const tenon=tenonGeometry(peg)
    const dowel=new T.Mesh(tenon,new T.MeshStandardMaterial({color:'#0ea5e9',roughness:.67}))
    dowel.add(new T.LineSegments(new T.EdgesGeometry(tenon,22),new T.LineBasicMaterial({
      color:'#075985',transparent:true,opacity:.79})))
    dowel.position.set(clear?peg.center[0]:0,0,0)
    if(open)dowel.rotation.set(-.15,-.25,.10)
    group.add(dowel)
    if(!clear){
      const axis=new T.Line(new T.BufferGeometry().setFromPoints([new V(-gap,0,0),new V(gap,0,0)]),
        new T.LineDashedMaterial({color:'#63776f',dashSize:2,gapSize:1.7}))
      axis.computeLineDistances()
      group.add(axis)
    }
    const bounds=new T.Box3().setFromObject(group)
    center=bounds.getCenter(new V())
    size=bounds.getSize(new V())
    watcher.observe(host);fit()
  }
  return {sample,fit,release}
}
