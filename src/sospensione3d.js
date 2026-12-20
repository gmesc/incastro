import {BackSide,BoxGeometry,BufferGeometry,EdgesGeometry,Float32BufferAttribute,LineBasicMaterial,LineSegments,Mesh,MeshBasicMaterial,MeshStandardMaterial} from 'three'

import {finish} from './ferramenta3d.js'

export const mountColors={rail:0x597e96,hook:0xdb873e}
export const visibleMounts=m=>m.hardwareIssues?.length?[]:m.mountBoxes||[]

// Nell'esploso il supporto della parete si separa dal gancio del mobile.
// La stessa direzione vale per i due listelli con taglio a 45°.
export function mountOffset(o){
  return o.kind==='rail'||o.bevel==='top'?[0,-.7,-3.6]:[0,.3,-2.4]
}

// Segni sul piano posteriore, senza spessore o forature. L'origine resta
// in alto a sinistra guardando il mobile di fronte, anche nella vista retro.
export function wallMarkers(mesh,o,m){
  if(!o.wallPoints?.length||m.hardwareIssues?.length)return
  const rail=o.kind==='rail'
  if(!rail&&o.bevel!=='top')return
  const [w,h,s]=o.size,vertices=[]
  const quad=(a,b,c,d)=>vertices.push(...a,...b,...c,...a,...c,...d)
  for(const [u,v] of o.wallPoints){
    // Sul retro del listello inclinato il legno inizia sotto lo smusso.
    const r=Math.min(10,u,w-u,v-(rail?0:s),h-v)
    if(!(r>0))continue
    const p=(x,y)=>[u-w/2+x*r,h/2-v+y*r,-s/2]
    const arc=(k,a)=>p(a*Math.cos(k*Math.PI/16),a*Math.sin(k*Math.PI/16))
    for(let i=0;i<32;i++)quad(arc(i,.6),arc(i,.8),arc(i+1,.8),arc(i+1,.6))
    quad(p(-1,-.09),p(1,-.09),p(1,.09),p(-1,.09))
    quad(p(-.09,-1),p(.09,-1),p(.09,1),p(-.09,1))
  }
  if(!vertices.length)return
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(vertices,3))
  const mat=new MeshBasicMaterial({color:rail?0xfff5db:0x941d15,side:BackSide,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4})
  mesh.add(new Mesh(g,mat))
}

export function mountMeshes(root,m,flags,spread=0,articles=new Map()){
  if(flags.single)return
  for(const o of visibleMounts(m)){
    const group=o.id.slice(0,-1),article=articles.get(group)
    if(flags.install&&(flags.install!==article||flags.mountKey&&flags.mountKey!==group))continue
    const geometry=new BoxGeometry(...o.size)
    const color=article?finish(article).metal:mountColors[o.kind]
    const material=new MeshStandardMaterial({color,roughness:flags.technical?1:.48,metalness:flags.technical?0:.28})
    const mesh=new Mesh(geometry,material)
    mesh.name=o.id
    if(article)mesh.userData.fitting={group,article}
    const shift=mountOffset(o)
    mesh.position.fromArray(o.xyz.map((v,k)=>v+o.size[k]/2+shift[k]*spread))
    mesh.add(new LineSegments(new EdgesGeometry(geometry),new LineBasicMaterial({color:0x263b48})))
    wallMarkers(mesh,o,m)
    root.add(mesh)
  }
}
