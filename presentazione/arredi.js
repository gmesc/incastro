import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

export function bottega(maps){
  let n=1576
  const rand=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}
  const scegli=a=>a[Math.floor(rand()*a.length)]
  const tutti=new Map()
  const mat=(c,kind='opaco')=>{
    if(c?.isMaterial)return c
    const key=c+'/'+kind
    if(!tutti.has(key)){
      const m=new T.MeshStandardMaterial({color:c,roughness:kind==='metallo'?.33:.77,
        metalness:kind==='metallo'?.69:0,map:maps[kind]||null})
      m.userData.kind=kind
      tutti.set(key,m)
    }
    return tutti.get(key)
  }
  function gruppo(parent,x=0,y=0,z=0,yaw=0){
    const g=new T.Group()
    parent.add(g);g.position.set(x,y,z);g.rotation.y=yaw
    return g
  }
  function forma(parent,geo,c,x,y,z){
    const mesh=new T.Mesh(geo,mat(c))
    mesh.position.set(x,y,z)
    mesh.receiveShadow=mesh.castShadow=true
    parent.add(mesh)
    return mesh
  }
  const box=(p,c,x,y,z,w,h,d,r=0)=>forma(p,r?new RoundedBoxGeometry(w,h,d,3,r):new T.BoxGeometry(w,h,d),c,x,y,z)
  const cilindro=(p,c,x,y,z,r,h,r2=r,N=36)=>forma(p,new T.CylinderGeometry(r,r2,h,N),c,x,y,z)
  function tubo(p,c,a,b,r,r2=r){
    const da=new T.Vector3(...a),aB=new T.Vector3(...b)
    const mid=da.clone().lerp(aB,.5)
    const mesh=cilindro(p,c,...mid.toArray(),r,da.distanceTo(aB),r2,12)
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),aB.sub(da).normalize())
    return mesh
  }
  function vaso(p,x,y,z,h,r,c,profile=0){
    const sagome=[
      [[0,0],[.64,0],[.9,.07],[1,.29],[.97,.45],[.8,.61],[.41,.76],[.38,.98],[.39,1],[.31,1],[.29,.83],[0,.72]],
      [[0,0],[.76,0],[.9,.03],[.89,.5],[1,.93],[.94,1],[.84,1],[.82,.92],[.7,.68],[0,.65]],
      [[0,0],[.45,0],[.64,.04],[.78,.13],[.92,.44],[1,.92],[1,1],[.94,1],[.88,.53],[.75,.25],[.56,.15],[0,.14]],
      [[0,0],[.51,0],[.57,.15],[.86,.27],[1,.51],[.89,.72],[.6,.93],[.7,1],[.61,1],[.45,.91],[0,.64]]
    ]
    const points=sagome[profile].map(([a,b])=>new T.Vector2(a*r,b*h))
    return forma(p,new T.LatheGeometry(points,42),c,x,y,z)
  }
  function foglia(p,origin,angle,len,w,dy,flex,c){
    const positions=[],uv=[],index=[]
    for(let i=0;i<=12;i++){
      const t=i/12
      const k=Math.sin(t*Math.PI)**.8
      const l=len*t
      for(let j=-1;j<=1;j++){
        const side=w*k*j
        positions.push(Math.sin(angle)*l+Math.cos(angle)*side,dy*t+flex*k-Math.abs(side)*.31,
          Math.cos(angle)*l-Math.sin(angle)*side)
        uv.push(t,(1+j)/2)
      }
      if(i<12)for(const j of [0,1]){
        const a=i*3+j
        index.push(a,a+3,a+1,a+1,a+3,a+4)
      }
    }
    const geo=new T.BufferGeometry()
    geo.setIndex(index)
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.computeVertexNormals()
    const m=mat(c,'foglia')
    m.side=T.DoubleSide
    forma(p,geo,m,...origin)
  }
  function pianta(parent,x,y,z,h,color,alta=false){
    const p=gruppo(parent,x,y,z)
    const r=h*(alta?.106:.24),base=alta?h*.208:h*.39
    vaso(p,0,0,0,base,r,color,1)
    cilindro(p,0x41392c,0,base*.9,0,r*.93,4)
    const colori=[0x485a33,0x354b2d,0x657a41,0x273e2b,0x819357]
    for(let k=0;k<(alta?5:3);k++){
      const a=k*2.4,lung=(.54+rand()*.45)*h
      const px=Math.sin(a)*h*(alta?.16:.14),pz=Math.cos(a)*h*.12
      const start=[px*.13,base*.85,pz*.13]
      tubo(p,0x65543a,start,[px,lung,pz],h*.002,h*.005)
      for(let j=0;j<(alta?13:7);j++){
        const u=rand()*.73+.25,rot=a+j*2.4
        const point=[mix(start[0],px,u),mix(start[1],lung,u),mix(start[2],pz,u)]
        const l=(alta?.118:.23)*h*(1+rand()*.59)
        foglia(p,point,rot,l,l*(.20+rand()*.14),l*(rand()-.44),l*.27,scegli(colori))
      }
    }
  }
  const mix=(a,b,t)=>a+(b-a)*t
  const colori=[0xe8e2d6,0xcabfa9,0x48554f,0x1a2425,0xeae7dc,0x9e9b92,0x485354,0xe8e6d8,0x91533e,0xdad3c7]
  function volumi(p,x,y,z,n,maxH){
    let x0=x
    for(let i=0;i<n;i++){
      const dx=rand()*22+17,h=maxH*(.71+rand()*.28),d=h*.68
      const dz=z-rand()*20,c=scegli(colori),light=new T.Color(c).getHSL({}).l>.6
      box(p,c,x0+dx/2,y+h/2,dz-d/2,dx-1,h,d)
      box(p,0xe1d6c0,x0+dx/2,y+h-1,dz-d/2-3,dx-4,3,d-11)
      const mark=light?0x554733:0xeadabb
      box(p,mark,x0+dx/2,y+h*.82,dz+.1,dx*.56,3,1)
      box(p,mark,x0+dx/2,y+h*.14,dz+.1,dx*.58,5,1)
      if(i%3)box(p,mark,x0+dx/2,y+h*.61,dz+.2,3,rand()*44+21,1)
      x0+=dx
    }
    return x0
  }
  function pila(p,x,y,z,n=3,w=266){
    for(let i=0;i<n;i++){
      const book=gruppo(p,x+i*3,y+i*30,z,(rand()-.5)*.22)
      box(book,scegli(colori),0,15,0,w-i*6,29,w*.69)
      box(book,0xe8d9b9,0,15,1,w+1-i*6,23,w*.69-4)
      box(book,scegli(colori),0,15,w*.34,w-i*6,29,4)
    }
  }
  function riempi(p){
    // Libri, gres e spazio libero. I piani di appoggio sono quelli di Selva.
    volumi(p,52,880,-63,7,338)
    vaso(p,312,1300,-176,234,91,0xe4ded2,3)
    pila(p,878,115,-189,3,307)
    volumi(p,621,1350,-89,9,311)
    volumi(p,1152,680,-93,6,353)
    pila(p,1625,680,-177,3,278)
    vaso(p,1580,1300,-187,129,122,0x293532,2)
    volumi(p,2126,515,-78,7,320)
    vaso(p,2127,115,-193,265,117,0xd4c7ae,1)
    pila(p,2708,880,-183,3,278)
    volumi(p,2465,1300,-74,4,339)
  }

  // Raggruppa libri, foglie e oggetti fissi per finitura. Una chiamata di disegno per lotto.
  function compatta(parent){
    parent.updateWorldMatrix(true,true)
    const inv=parent.matrixWorld.clone().invert(),batches=new Map()
    parent.traverse(o=>{
      if(!o.isMesh)return
      const m=o.material,kind=m.userData.kind||'opaco'
      const k=kind+'_'+m.side
      const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
      g.applyMatrix4(inv.clone().multiply(o.matrixWorld))
      const colors=new Float32Array(g.attributes.position.count*3)
      for(let i=0;i<colors.length;i+=3)m.color.toArray(colors,i)
      g.setAttribute('color',new T.BufferAttribute(colors,3))
      if(!batches.has(k))batches.set(k,{mat:m,geo:[]})
      batches.get(k).geo.push(g)
    })
    parent.clear()
    for(const {mat:source,geo} of batches.values()){
      const m=source.clone()
      m.color.set(0xffffff);m.vertexColors=true
      const g=mergeGeometries(geo)
      forma(parent,g,m,0,0,0)
      for(const piece of geo)piece.dispose()
    }
  }
  return {mat,gruppo,forma,box,cilindro,tubo,vaso,pianta,pila,riempi,compatta,rand}
}
