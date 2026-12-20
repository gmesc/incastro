import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {mats,fmt,round} from './mobile.js'
import {machinedGeometry,tenonGeometry} from './incastri.js'
import {grooveGeometry} from './geometria.js'

const V=T.Vector3,clamp=(a,l,h)=>Math.max(l,Math.min(h,a))
const views={iso:[.68,.43,1],front:[0,0,1],side:[1,0,0],top:[0,1,.000001]}

// Campione di legno procedurale, venatura parallela all'asse U. L'onda
// principale viene curvata localmente per simulare il taglio tangenziale.
export function wood(){
  let seed=7109
  const random=()=>((seed=Math.imul(16807,seed)>>>0)/4294967296)
  const data=Float32Array.from({length:65536},()=>random()-.5)
  const mix=(a,b,v)=>a+(b-a)*v*v*(3-2*v)
  function noise(x,y){
    const X=Math.floor(x),Y=Math.floor(y)
    const get=(a,b)=>data[(a&255)+(b&255)*256]
    return mix(mix(get(X,Y),get(X+1,Y),x-X),mix(get(X,Y+1),get(X+1,Y+1),x-X),y-Y)
  }
  const w=1536,h=768, canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const ctx=canvas.getContext('2d'), img=ctx.createImageData(w,h)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const s=x/w,t=y/h
    const j=t+noise(s*2,t*5)*.044+noise(s*7,t*17)*.004+noise(s*18,t*31)*.001
    const dx=s-.55,dy=j-.29,dy2=j-.75
    const ring=j+Math.sin(dx*5+1)*.041*Math.exp(-dy*dy*90)+.057*Math.cos(s*6)*Math.exp(-dy2*dy2*110)
    const q=(ring+noise(s*4,ring*26)*.01)*90
    const layer=noise(s*3,q*.32)*.14+noise(s*3,q*1.4)*.10
    const fiber=noise(s*56,j*512)
    const pores=Math.max(0,noise(s*120,j*790)-.21)*.31
    const f=clamp(.922+layer+.082*fiber+.05*(random()-.5)-pores-.073*Math.pow(Math.abs(Math.sin(q*Math.PI)),10),.57,1.0)
    let k=(y*w+x)*4
    img.data[k++]=255*f;img.data[k++]=255*f**1.15;img.data[k++]=255*f**1.32;img.data[k]=255
  }
  ctx.putImageData(img,0,0)
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping;tex.anisotropy=8
  return tex
}
function shadow(){
  const c=document.createElement('canvas')
  c.width=c.height=512
  const ctx=c.getContext('2d')
  for(const [blur,alpha] of [[48,.15],[20,.15],[6,.22]]){
    ctx.fillStyle='rgba(40,31,17,'+alpha+')'
    ctx.filter='blur('+blur+'px)'; ctx.fillRect(90,90,332,332)
  }
  return new T.CanvasTexture(c)
}
const grainAxis={V:1,H:0,T:2,F:1,P:0}
// Ambientazione delle superfici secondo le distanze dai pannelli adiacenti.
// La luce attenua sul fondo di ciascun vano e alle giunzioni reali.
function panelGeometry(p,m,piece,idx,exploded,milled){
  const [w,h,d]=piece.size,axis=grainAxis[piece.kind]
  const g=milled?machinedGeometry(piece,m.groove,milled):piece.groove?grooveGeometry(piece,m.groove):new T.BoxGeometry(w,h,d,...piece.size.map(v=>Math.min(65,Math.ceil(v/22))))
  const {position:q,normal:n,uv,shade}=g.attributes
  const colors=[]
  const others=exploded?[]:m.parts.filter(o=>o!==piece&&o.role!=='door'&&o.xyz.every((x,k)=>x<=piece.xyz[k]+piece.size[k]+1&&x+o.size[k]>=piece.xyz[k]-1))
  for(let i=0;i<q.count;i++){
    const v=[q.getX(i),q.getY(i),q.getZ(i)], a=[n.getX(i),n.getY(i),n.getZ(i)]
    const face=a.map(Math.abs).indexOf(Math.max(...a.map(Math.abs)))
    const u=face===axis?(face+1)%3:axis
    const b=3-u-face
    uv.setXY(i,v[u]/1410+idx*.271+.5,v[b]/705+idx*.613+.5)
    const [x,y,z]=v.map((r,k)=>r+piece.xyz[k]+piece.size[k]/2)
    let light=1.12+a[1]*.18-a[0]*.16+a[2]*.045
    if(face===axis)light*=.89
    if(shade)light*=shade.getX(i)
    const open=piece.role!=='base'&&piece.role!=='door'&&!exploded
    const inner=open&&((face===0&&x>1&&x<p.w-1)||(face===1&&y>p.base+1&&y<p.h-1)||(face===2&&piece.role==='back'&&a[2]>0))
    if(inner){
      const deep=clamp(-z/m.D,0,1)
      light*=1-(p.back?.46:.25)*Math.sqrt(deep)*(p.back?1:Math.sin(Math.PI*deep))
      if(piece.role==='back')light*=1.12
    }
    const coords=[x,y,z]
    for(const o of others){
      if(a[face]>0?o.xyz[face]+o.size[face]<coords[face]+.05:o.xyz[face]>coords[face]-.05)continue
      const du=Math.max(o.xyz[u]-coords[u],coords[u]-o.xyz[u]-o.size[u],0)
      const dv=Math.max(o.xyz[b]-coords[b],coords[b]-o.xyz[b]-o.size[b],0)
      const dist=Math.sqrt(du*du+dv*dv)
      if(dist<170)light*=1-.25*Math.exp(-dist/25)-.18*Math.exp(-dist/75)
    }
    if(!exploded&&piece.role==='base')light*=.54
    colors.push(light,light,light)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return g
}

export function scene3D(host,pick,onOrbit,onMove){
  const r=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
  const canvas=r.domElement
  canvas.setAttribute('aria-label','Vista 3D del mobile. Trascina per ruotare e scorri per ingrandire.')
  host.prepend(canvas)
  const dims=host.querySelector('#dimensions'),axes=host.querySelector('#axes')
  r.setPixelRatio(Math.min(2,devicePixelRatio||1))
  const cam=new T.OrthographicCamera(-1,1,1,-1,.1,150000)
  const controls=new OrbitControls(cam,canvas)
  controls.enablePan=true;controls.zoomToCursor=true
  controls.minZoom=.02; controls.maxZoom=24
  const scene=new T.Scene(),root=new T.Group(),ray=new T.Raycaster()
  const keyLight=new T.DirectionalLight(0xffffff,1.8)
  keyLight.position.set(3,5,4)
  scene.add(root,keyLight,new T.HemisphereLight(0xfff8ed,0xbabcca,1.8))
  const tex=wood(),sh=shadow()
  let p,m,sel='',width,height,center,span,flags={},box,down,auto=true,front=false,drag=null
  const guide=document.createElement('div')
  guide.id='guide'; guide.hidden=true;host.append(guide)
  const project=pos=>{
    const q=pos.clone().project(cam)
    return [(q.x+1)*width/2,(1-q.y)*height/2]
  }
  // Dimensioni, inquadratura e selezione possono cambiare nello stesso evento.
  // Disegna una sola volta, con lo stato definitivo.
  let scheduled=false, fitZoom=1
  function draw(){
    if(scheduled)return
    scheduled=true
    queueMicrotask(render)
  }
  function render(){
    scheduled=false
    if(!p||!host.clientWidth)return
    r.render(scene,cam)
    document.getElementById('scale').textContent=Math.round(cam.zoom/fitZoom*100)+'%'
    const a=cam.quaternion.clone().invert()
    axes.innerHTML=['X','Y','Z'].map((txt,i)=>{
      const q=new V().setComponent(i,1).applyQuaternion(a)
      const color=i===0?'var(--accento)':'#222'
      return '<g stroke="'+color+'"><path stroke-width="1.6" d="M36 36l'+q.x*22+' '+(-q.y*22)+'"/><text x="'+(36+q.x*30)+'" y="'+(39-q.y*30)+'" stroke="none" fill="'+color+'" font-weight="600" font-size="10" text-anchor="middle">'+txt+'</text></g>'
    }).join('')+'<circle cx="36" cy="36" r="2.4" fill="#222"/>'
    dims.innerHTML=''
    if(!flags.dims||flags.explode)return
    const mid=project(center)
    // Trova, per ciascuna quota, lo spigolo esterno più distante dal centro.
    const pts=Array.from({length:8},(_,i)=>project(new V(i&1?p.w:0,i&2?p.h:0,i&4?p.d-m.D-m.rear:-m.D-m.rear)))
    const lines=[]
    for(let k=0;k<3;k++){
      const mask=1<<k,dx=pts[mask][0]-pts[0][0],dy=pts[mask][1]-pts[0][1],l=Math.hypot(dx,dy)
      if(l<32)continue
      let nx=-dy/l,ny=dx/l
      if((k===1&&nx>0)||(k!==1&&ny<0)){nx*=-1;ny*=-1}
      const dist=q=>(q[0]-mid[0])*nx+(q[1]-mid[1])*ny
      let start=pts[0]
      pts.forEach((pt,i)=>{if(!(i&mask)&&dist(pt)>dist(start)+.0001)start=pt})
      // In proiezione ortogonale ometti le quote collineari.
      if(lines.some(t=>Math.abs(t[0]*ny-t[1]*nx)<.015))continue
      lines.push([nx,ny])
      const gap=width<480?22:34
      const x=start[0]+gap*nx,y=start[1]+gap*ny
      const ext=(x,y)=>'M'+(x-nx*(gap-5))+' '+(y-ny*(gap-5))+'l'+nx*(gap+1)+' '+ny*(gap+1)
      const tick=(x,y)=>'M'+(x-nx*4-dx/l*2)+' '+(y-ny*4-dy/l*2)+'l'+(nx*8+dx/l*4)+' '+(ny*8+dy/l*4)
      let deg=Math.atan2(dy,dx)*180/Math.PI
      if(deg>90)deg-=180
      if(deg< -90)deg+=180
      dims.innerHTML+='<g stroke="#333" fill="none"><path opacity=".52" d="'+ext(x,y)+ext(x+dx,y+dy)+'"/><path d="M'+x+' '+y+'l'+dx+' '+dy+tick(x,y)+tick(x+dx,y+dy)+'"/></g><text transform="translate('+(x+dx/2)+' '+(y+dy/2)+') rotate('+deg+')" y="4.5" text-anchor="middle">'+fmt([p.w,p.h,p.d][k])+'</text>'
    }
  }
  function fit(dir,reset=true){
    if(dir)front=dir==='front'
    if(!p||!width||!host.clientWidth)return
    const v=dir?new V(...views[dir]):cam.position.clone().sub(controls.target)
    if(reset){controls.target.copy(center);cam.position.copy(center).addScaledVector(v.normalize(),span*4)}
    cam.lookAt(controls.target)
    const bounds=new T.Box3(),inverse=cam.quaternion.clone().invert()
    for(let i=0;i<8;i++){
      const a=box.min,b=box.max
      bounds.expandByPoint(new V(i&1?b.x:a.x,i&2?b.y:a.y,i&4?b.z:a.z).sub(center).applyQuaternion(inverse))
    }
    const size=bounds.getSize(new V()),margin=flags.dims&&!flags.explode?(width<480?78:128):65
    cam.zoom=fitZoom=Math.min(Math.max(90,width-margin)/size.x,Math.max(85,height-85-margin)/size.y)
    cam.updateProjectionMatrix()
    controls.update();draw();auto=true
  }
  function resize(){
    if(width===host.clientWidth&&height===host.clientHeight)return
    width=host.clientWidth;height=host.clientHeight
    if(!width||!height)return
    r.setSize(width,height,false)
    cam.left=-width/2;cam.right=width/2;cam.top=height/2;cam.bottom=-height/2
    cam.updateProjectionMatrix()
    if(auto)fit();else draw()
  }
  function select(id){
    sel=id
    root.children.forEach(obj=>{
      if(!obj.userData.part)return
      const hit=obj.name===sel
      obj.material.color.set(hit?'#ff5143':mats[p.mat][1])
      const edge=obj.children[0].material
      edge.color.set(hit?'#870103':'#45240c');edge.opacity=hit?.96:flags.xray?.27:.42
    })
    draw()
  }
  function update(project,model,options){
    const first=!p
    p=project;m=model;flags=options
    root.traverse(obj=>{obj.geometry?.dispose();obj.material?.dispose();if(obj.isInstancedMesh)obj.dispose()});root.clear()
    const offsets=new Map()
    m.parts.forEach((o,i)=>{
      if(o.role==='door'&&flags.open)return
      const milled=(flags.explode||flags.xray)&&m.byPart[o.id]
      const geo=panelGeometry(p,m,o,i,flags.explode||flags.xray,milled)
      const mat=new T.MeshBasicMaterial({map:mats[p.mat][2]?tex:null,vertexColors:true,color:mats[p.mat][1],transparent:flags.xray,opacity:flags.xray?.13:1,depthWrite:!flags.xray})
      const mesh=new T.Mesh(geo,mat)
      mesh.position.fromArray(o.xyz.map((v,k)=>v+o.size[k]/2));mesh.name=o.id;mesh.userData.part=true
      if(flags.explode){
        const s=Math.min(p.h,p.w)*.16
        const f={side:[i?1:-1,0,0],top:[0,1,0],bottom:[0,-1,0],divider:[0,.32,0],shelf:[0,0,1.5],door:[0,0,3.6],back:[0,0,-1.45],base:[0,-2,0]}[o.role]
        if(o.role==='shelf')f[1]=(mesh.position.y/p.h-.5)*s/(p.h*.003+1)/120
        if(o.role==='base')f[2]=o.kind==='P'?(o.id==='Z1'?1:-1):0
        const movement=new V(...f).multiplyScalar(s)
        offsets.set(o.id,movement)
        mesh.position.add(movement)
      }
      const e=milled?geo:o.groove?grooveGeometry(o,m.groove,false):new T.BoxGeometry(...o.size)
      mesh.add(new T.LineSegments(new T.EdgesGeometry(e,22),new T.LineBasicMaterial({transparent:true,depthWrite:false})));if(!milled)e.dispose()
      root.add(mesh)
    })
    if(flags.explode||flags.xray){
      // Una sola chiamata di disegno per formato e orientamento. Gli
      // identificatori delle istanze rinviano alle righe di tracciatura.
      const kinds=new Map()
      for(const o of m.tenons){
        const key=[o.d,o.length,o.axis].join('/')
        if(!kinds.has(key))kinds.set(key,[])
        kinds.get(key).push(o)
      }
      for(const list of kinds.values()){
        const mesh=new T.InstancedMesh(tenonGeometry(list[0]),
          new T.MeshStandardMaterial({roughness:.7}),list.length)
        mesh.userData.tenons=list
        for(const [index,o] of list.entries()){
          const center=new V(...o.center)
          if(flags.explode){
            const j=m.joints[o.joint]
            center.addScaledVector(offsets.get(j.edge),.5).addScaledVector(offsets.get(j.face),.5)
          }
          mesh.setMatrixAt(index,new T.Matrix4().makeTranslation(center))
          mesh.setColorAt(index,new T.Color(flags.focus===o.id?'#e30613':'#333333'))
        }
        mesh.instanceMatrix.needsUpdate=true
        root.add(mesh)
      }
    }
    box=new T.Box3().setFromObject(root)
    if(!flags.explode)box=new T.Box3(new V(0,0,-m.D-m.rear),new V(p.w,p.h,p.d-m.D-m.rear))
    center=box.getCenter(new V());span=box.getSize(new V()).length()
    if(!flags.explode){
      const floor=new T.Mesh(new T.PlaneGeometry(p.w*1.6,p.d*1.87),new T.MeshBasicMaterial({map:sh,transparent:true,depthWrite:false}))
      floor.position.set(center.x,-1,center.z)
      floor.rotation.x=-Math.PI/2;root.add(floor)
    }
    select(sel);fit(first?'iso':null)
  }
  controls.addEventListener('start',()=>{auto=false})
  controls.addEventListener('change',draw)
  function hit(e){
    const rect=canvas.getBoundingClientRect()
    ray.setFromCamera(new T.Vector2((e.clientX-rect.left)/width*2-1,1-(e.clientY-rect.top)/height*2),cam)
    const results=ray.intersectObjects(root.children,false)
    const peg=results.find(a=>a.object.userData.tenons)
    if(peg&&(flags.xray||peg===results[0]))return peg.object.userData.tenons[peg.instanceId]
    return results.find(a=>a.object.userData.part)?.object.name||''
  }
  // In proiezione frontale il mouse si converte in millimetri direttamente.
  // Mantieni una sagoma temporanea fino al rilascio per registrare un solo annullamento.
  function editable(e){
    if(!front||flags.explode||flags.xray)return
    const id=hit(e)
    return m.parts.find(o=>o.id===id&&['divider','shelf'].includes(o.role))
  }
  canvas.addEventListener('pointerdown',e=>{
    if(drag){e.stopImmediatePropagation();return}
    down=e.button===0?[e.clientX,e.clientY]:null
    if(!down)return
    const o=editable(e)
    if(!o)return
    e.stopImmediatePropagation()
    canvas.setPointerCapture(e.pointerId)
    const [i,j]=o.id.slice(1).split('.').map(v=>Number(v)-1)
    const shelf=o.role==='shelf',v=m.openings[i],ys=v.ys
    const from=shelf?ys[j]:v.width
    const min=shelf?(j===0?40:ys[j-1]+p.t+40):100
    const max=shelf?((ys[j+1]??m.H)-p.t-40):(v.width+m.openings[i+1].width-100)
    drag={o,i,j,shelf,from,min:round(min),max:round(max),key:e.pointerId}
    controls.enabled=false
  },true)
  canvas.addEventListener('pointermove',e=>{
    if(!down){
      const o=editable(e)
      canvas.style.cursor=o?o.role==='shelf'?'ns-resize':'ew-resize':''
      return
    }
    if(Math.hypot(e.clientX-down[0],e.clientY-down[1])<=3&&!drag?.value)return
    if(!drag){down=null;front=false;onOrbit();return}
    if(e.pointerId!==drag.key)return
    const {o,shelf,from,min,max}=drag
    const delta=(shelf?down[1]-e.clientY:e.clientX-down[0])/cam.zoom
    const value=drag.value=clamp(Math.round(from+delta),min,max)
    const [x,y]=project(new V(o.xyz[0]+(shelf?0:value-from),o.xyz[1]+o.size[1]+(shelf?value-from:0),0))
    guide.hidden=false
    Object.assign(guide.style,{left:x+'px',top:y+'px',width:o.size[0]*cam.zoom+'px',height:o.size[1]*cam.zoom+'px'})
    guide.innerHTML='<b>'+(shelf?'Quota ':'Luce sx ')+fmt(value)+' mm</b>'
  })
  function release(e){
    if(drag&&e.pointerId!==drag.key)return
    const move=drag, click=down
    down=drag=null;controls.enabled=true;guide.hidden=true
    if(e.type!=='pointerup'||!click)return
    if(move?.value)onMove(move)
    else pick(move?.o.id||hit(e))
  }
  canvas.addEventListener('pointerup',release)
  canvas.addEventListener('pointercancel',release)
  canvas.addEventListener('lostpointercapture',e=>{
    if(drag)release(e)
  })
  new ResizeObserver(resize).observe(host)
  resize()
  return {update,fit,select,resize,zoom(n){auto=false;cam.zoom=clamp(cam.zoom*n,.02,24);cam.updateProjectionMatrix();draw()}}
}
