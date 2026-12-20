import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'

const V=T.Vector3
const baseColors={back:0xe3bd87,door:0xe9cfaa,base:0xd6a467}
const timber=[0xd5a46b,0xe1b77f,0xe4caa1]
const colors=[0x0ea5e9,0x454545]
const find=(stage,name)=>stage.querySelector('.ref-'+name)
function tint(o,i,marked){
  if(!o)return 0xadb5ba
  const j=marked.indexOf(i)
  if(j!==-1)return colors[j]
  return marked.length?0xcccccc:baseColors[o.role]||timber[o.axis]
}

function flatView(stage,pick){
  const host=document.createElement('div')
  host.className='ref-flat'
  stage.prepend(host)
  find(stage,'iso').hidden=true
  find(stage,'fit').hidden=true
  find(stage,'separate').disabled=true
  find(stage,'hint').textContent='Vista frontale dei pannelli · 3D disponibile con WebGL 2'
  host.onclick=e=>{
    const index=e.target.getAttribute('data-index')
    if(index!==null)pick(+index)
  }
  function show(result,marked,isolate){
    const [w,h]=result.frame.size
    host.innerHTML='<svg role="img" aria-label="Vista dei pannelli" viewBox="0 0 '+(w||1)+' '+(h||1)+'">'+
      result.panels.map((o,i)=>({o,i})).sort((a,b)=>a.o.hi[2]-b.o.hi[2]).map(({o,i})=>{
        if(isolate&&!marked.includes(i))return ''
        return '<rect x="'+o.lo[0]+'" y="'+(h-o.hi[1])+'" width="'+o.size[0]+'" height="'+o.size[1]+
          '" fill="#'+tint(o,i,marked).toString(16).padStart(6,'0')+'" stroke="#846a48" stroke-width="'+Math.max(w,h)/800+
          '" opacity="'+(marked.length&&!marked.includes(i)?.45:1)+'" data-index="'+i+'"/>'
      }).join('')+'</svg>'
  }
  return {show,release(){}}
}

export function viewer(stage,model,pick){
  let renderer
  try{renderer=new T.WebGLRenderer({alpha:true,antialias:true})}
  catch{return flatView(stage,pick)}
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,20)
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1))
  const canvas=renderer.domElement
  canvas.setAttribute('aria-label','Modello importato. Frecce per ruotare. Seleziona un pannello nella vista o nell’elenco.')
  canvas.tabIndex=0
  stage.prepend(canvas)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(model.positions,3))
  geometry.computeVertexNormals()
  const tintData=new Float32Array(model.positions.length)
  geometry.setAttribute('color',new T.BufferAttribute(tintData,3))
  const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({
    side:T.DoubleSide,vertexColors:true,roughness:.92,flatShading:true
  }))
  scene.add(mesh)
  let lines
  if(model.positions.length<90000){
    lines=new T.LineSegments(new T.EdgesGeometry(geometry,26),
      new T.LineBasicMaterial({transparent:true,opacity:.32,color:0x4b321e}))
    mesh.add(lines)
  }
  const key=new T.DirectionalLight(0xfff9ed,2.1)
  key.position.set(-3,5,2)
  scene.add(key,new T.HemisphereLight(0xfffcf5,0xd9dfdc,1.7))
  const draw=()=>renderer.render(scene,camera)
  const controls=new OrbitControls(camera,canvas)
  controls.minZoom=.3;controls.maxZoom=35
  controls.addEventListener('change',draw)
  function fit(direction=camera.position.clone().sub(controls.target)){
    const w=stage.clientWidth,h=stage.clientHeight
    if(!w||!h)return
    renderer.setSize(w,h,false)
    controls.target.set(0,0,0)
    camera.position.copy(direction).setLength(4);camera.lookAt(controls.target)
    const r=1.05/Math.max(10,Math.min(w-34,h-100))
    camera.left=-w*r;camera.right=w*r;camera.top=h*r;camera.bottom=-h*r
    camera.zoom=1;camera.updateProjectionMatrix()
    controls.update();draw()
  }
  const iso=()=>fit(new V(.62,.42,1))
  canvas.onkeydown=e=>{
    const step=Math.PI/12
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return
    e.preventDefault()
    const p=new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target))
    if(e.key==='ArrowLeft'||e.key==='ArrowRight')p.theta+=e.key==='ArrowLeft'?-step:step
    else p.phi=T.MathUtils.clamp(p.phi+(e.key==='ArrowUp'?-step:step),.01,Math.PI-.01)
    camera.position.setFromSpherical(p).add(controls.target);controls.update()
  }
  let current,down
  const ray=new T.Raycaster()
  canvas.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY]})
  canvas.addEventListener('pointerup',e=>{
    if(!current||!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>4||!current.panels.length)return
    const b=canvas.getBoundingClientRect()
    ray.setFromCamera({x:(e.clientX-b.left)*2/b.width-1,y:1-(e.clientY-b.top)*2/b.height},camera)
    const hit=ray.intersectObject(mesh,false)[0]
    if(!hit)return pick(-1)
    const tri=geometry.index?geometry.index.array[hit.faceIndex*3]/3:hit.faceIndex
    pick(current.byFace[tri])
  })
  find(stage,'fit').onclick=()=>fit()
  find(stage,'iso').onclick=iso
  find(stage,'front').onclick=()=>fit(new V(0,0,1))
  const observer=new ResizeObserver(()=>fit())
  observer.observe(stage)
  const basePosition=geometry.attributes.position
  let exploded
  function show(result,marked,isolate,separation){
    const first=!current
    current=result
    const {frame,panels,byFace}=result
    mesh.rotation.set(frame.up==='Z'?-Math.PI/2:0,frame.angle,0,'YXZ')
    if(separation){
      // Copia dedicata alla vista. Gli scavi e le quote rimangono quelli
      // rilevati sul modello intatto, anche ruotando o cambiando il fronte.
      if(!exploded)exploded=basePosition.clone()
      exploded.array.set(model.positions)
      const move=new V().setComponent(separation.axis,.115*separation.sign)
        .applyQuaternion(mesh.quaternion.clone().invert()).toArray()
      marked.forEach((k,i)=>{
        for(const t of panels[k].triangles)for(let j=0;j<9;j++)
          exploded.array[t*9+j]+=(i?1:-1)*move[j%3]
      })
      exploded.needsUpdate=true
      geometry.setAttribute('position',exploded)
    }else geometry.setAttribute('position',basePosition)
    const palette=panels.map((o,i)=>new T.Color(tint(o,i,marked)))
    const insertColor=new T.Color('#0ea5e9')
    const rest=new T.Color(panels.length?0xabb4b2:0xddc3a3)
    for(let i=0;i<byFace.length;i++){
      const color=byFace[i]<-1?insertColor:palette[byFace[i]]||rest
      for(let j=0;j<3;j++)color.toArray(tintData,i*9+j*3)
    }
    if(isolate&&marked.length){
      const indices=[]
      for(const k of marked)for(const t of panels[k].triangles)indices.push(3*t,3*t+1,3*t+2)
      if(marked.length===2){
        const joint=result.joints.find(j=>marked.every(k=>j.a===panels[k]||j.b===panels[k]))
        for(const pair of joint?.pairs||[])for(const t of pair.insert?.triangles||[])indices.push(3*t,3*t+1,3*t+2)
      }
      geometry.setIndex(indices)
    }else geometry.setIndex(null)
    if(exploded)geometry.computeBoundingSphere()
    geometry.attributes.color.needsUpdate=true
    if(lines)lines.visible=!isolate
    if(first)iso()
    else draw()
  }
  function release(){
    observer.disconnect();controls.dispose()
    scene.traverse(obj=>{obj.geometry?.dispose();obj.material?.dispose()})
    renderer.dispose();renderer.forceContextLoss()
  }
  return {show,release}
}
