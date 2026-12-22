import * as T from 'three'
import {installEngine} from '../src/engine/kernel.js'
import bytes from '../src/engine/incastro.wasm'
import {panelCache} from '../src/engine/panels.js'
import {tenonGeometry} from '../src/incastri.js'
import {allPockets} from '../src/ferramenta.js'
import {birchEdges,tintedMDF} from '../src/superfici.js'
import {finishMaps} from '../src/render/look.js'
import {hardwareMeshes} from '../src/ferramenta3d.js'
import betulla from '../src/materiali/betulla.webp'
import mdf from '../src/materiali/mdf.webp'
import {lavaggio,sgabelli} from './lavello.js'
import {centro} from './pezzi.js'
import {cerniera} from './cerniera.js'

export async function falegnameria(){
  const loader=new T.TextureLoader()
  const maps={},materials=new Map(),finishes=finishMaps()
  await Promise.all([installEngine(bytes),...Object.entries({betulla,mdf}).map(async([key,url])=>{
    const map=await loader.loadAsync(url)
    map.colorSpace=T.SRGBColorSpace
    map.wrapS=map.wrapT=T.MirroredRepeatWrapping
    map.anisotropy=8
    maps[key]=map
  })])
  const raggi={value:0},xGiunto={value:25},ink={value:0},assembly={value:1},flat={value:0}
  const pen=new T.LineBasicMaterial({color:0x143d34,transparent:true,opacity:0,depthWrite:false})
  const material=(key,tint,main,queue)=>{
    const id=[key,tint,main,queue].join('-')
    if(materials.has(id))return materials.get(id)
    const mat=new T.MeshStandardMaterial({map:maps[key],color:tint||0xffffff,polygonOffset:true,
      polygonOffsetUnits:1,polygonOffsetFactor:1})
    if(key==='betulla')mat.color.set(0xfff0d8)
    if(key==='mdf')mat.color.multiplyScalar(.86)
    const filtered=key==='mdf'?tintedMDF:key==='betulla'?birchEdges:()=>{}
    mat.onBeforeCompile=shader=>{
      filtered(shader)
      if(!main)return
      Object.assign(shader.uniforms,{ink,assembly,raggi,xGiunto,flatWood:flat})
      shader.vertexShader='varying vec3 pWood; varying vec3 nWood;\n'+shader.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\npWood = (modelMatrix*vec4(position,1.)).xyz; nWood = mat3(modelMatrix) * normal;')
      shader.fragmentShader='varying vec3 pWood; varying vec3 nWood; uniform float ink, assembly, flatWood, raggi, xGiunto;\n'+shader.fragmentShader
        .replace('#include <opaque_fragment>',[
          'float x=pWood.x, y=pWood.y, z=pWood.z;',
          'float innerZ = smoothstep(1.,200.,-z) * (1.-smoothstep(245.,416.,-z)*.47);',
          'float inside = step(1.,x)*step(x,2999.)*step(110.,y)*step(y,1799.);',
          'float edge=min(abs(x-25.),abs(x-2975.));',
          'edge=min(edge,abs(abs(x-573.5)-12.5));',
          'edge=min(edge,abs(abs(x-1118.5)-12.5));',
          'edge=min(edge,abs(abs(x-1861.5)-12.5));',
          'edge=min(edge,abs(abs(x-2418.5)-12.5));',
          'float dy=min(abs(y-115.),abs(y-1775.));',
          'if(x<562. || x>2430.) dy=min(dy,min(abs(abs(y-867.5)-12.5),abs(abs(y-1287.5)-12.5)));',
          'else if(x>1130. && x<1850.) dy=min(dy,min(abs(abs(y-667.5)-12.5),abs(abs(y-1287.5)-12.5)));',
          'else {dy=min(dy,min(abs(abs(y-502.5)-12.5),abs(abs(y-932.5)-12.5)));',
          'if(x<1110.) dy=min(dy,abs(abs(y-1337.5)-12.5));}',
          'float corner=abs(nWood.y)*exp(-edge/37.) + abs(nWood.x)*exp(-dy/32.);',
          'float insideShade = .51*innerZ + .38*corner + .25*step(z,-20.)*abs(nWood.z);',
          // La schiena ha già l’ombra dei ripiani. Conserva la luce riflessa
          // della betulla e una sola attenuazione locale lungo il perimetro.
          ...(queue==='back'||queue==='drawerBack'?[
            'float bordoSchiena = exp(-min(edge,dy)/34.);',
            'vec3 luceBetulla = mix(outgoingLight, diffuseColor.rgb, .38);',
            'outgoingLight = mix(outgoingLight, luceBetulla*(1.-.26*bordoSchiena), assembly*inside*abs(nWood.z));'
          ]:[
            'outgoingLight *= 1.-assembly*inside*min(.72,insideShade);',
            'outgoingLight *= 1.-.70*assembly*step(z,-360.)*abs(nWood.z)*inside;'
          ]),
          'outgoingLight = mix(outgoingLight, diffuseColor.rgb*.91, flatWood*.86);',
          'outgoingLight = mix(outgoingLight, vec3(.88,.88,.80)*(1.-.14*innerZ-.11*corner), ink);',
          'if(raggi>0.001){',
          'vec3 vista=normalize(cameraPosition-pWood);',
          'float rad=200.;',
          'for(int j=0;j<3;j++){',
          '  vec3 q=pWood-vec3(xGiunto,1287.5,-50.-150.*float(j));',
          '  vec3 asse=vec3(1.,0.,0.)-vista.x*vista;',
          '  vec3 p=q-vista*dot(q,vista);',
          '  rad=min(rad,length(p-asse*clamp(dot(p,asse)/max(dot(asse,asse),.001),-15.,15.)));',
          '}',
          'float mixX=raggi*(1.-smoothstep(12.,34.,rad));',
          'vec3 colorX=vec3(.067,.197,.165)*(.41+.65*abs(nWood.y));',
          'outgoingLight=mix(outgoingLight,colorX,mixX*.96);',
          'outgoingLight+=vec3(.23,.34,.24)*raggi*(1.-smoothstep(.05,.52,abs(rad-26.)));',
          'diffuseColor.a*=1.-mixX*.26;',
          '}',
          '#include <opaque_fragment>'
        ].join('\n'))
    }
    finishes.add(mat,key,maps[key].image,()=>{})
    mat.customProgramCacheKey=()=>id
    materials.set(id,mat)
    return mat
  }

  function costruisci({p,m,seats},main=false){
    const cache=panelCache(),root=new T.Group(),pezzi=new Map()
    cache.begin()
    for(const [i,o] of m.parts.entries()){
      const cuts=allPockets(m,o.id)
      const milled=cuts.length||o.recess||o.notches?.length||o.cutouts?.length?cuts:null
      const {geo,edges}=cache.panel(p,m,o,i,true,milled,true)
      const key=o.mat||p.mat
      const queue=o.id==='F1'||o.id==='R1.2'?o.id:
        ['back','drawerBack','door'].includes(o.role)?o.role:o.drawer?'drawer':''
      const mesh=new T.Mesh(geo,material(key,o.tint,main,main?queue:p.name))
      mesh.name=o.id
      mesh.userData={mat:key,tint:o.tint}
      mesh.receiveShadow=mesh.castShadow=true
      mesh.position.copy(centro(o))
      root.add(mesh)
      if(main){
        const lines=new T.LineSegments(edges,pen)
        lines.visible=false
        mesh.add(lines)
      }
      pezzi.set(o.id,mesh)
    }
    cache.finish()
    const ferramenta=new T.Group()
    root.add(ferramenta)
    const dettaglio=main&&m.hinges.find(o=>o.group==='A1.1-2')
    const generiche=dettaglio?{...m,hinges:m.hinges.filter(h=>h!==dettaglio)}:m
    const mostra=hardwareMeshes(ferramenta,generiche,new Map())
    for(const c of ferramenta.children){
      c.castShadow=c.receiveShadow=true
      c.material.roughness=.31;c.material.metalness=.6
    }
    const primoPiano=dettaglio?new T.Group():null
    if(primoPiano)ferramenta.add(primoPiano)
    const muovi=dettaglio&&cerniera(primoPiano,m,dettaglio)
    const posa=pose=>{mostra?.(pose);if(muovi)muovi(pose)}
    let lavello,sedute
    if(seats){
      lavello=new T.Group();sedute=new T.Group()
      root.add(lavello,sedute)
      lavaggio(lavello,m);sgabelli(sedute,seats,maps)
    }
    return {root,pezzi,ferramenta,posa,primoPiano,lavello,sedute}
  }

  function domino(m,root){
    const groups=new Map()
    const mat=new T.MeshStandardMaterial({map:maps.betulla,color:0xe4a159,roughness:.61})
    for(const o of m.tenons){
      const id=[o.axis,o.run,o.d,o.width,o.length].join('/')
      if(!groups.has(id))groups.set(id,[])
      groups.get(id).push(o)
    }
    return Array.from(groups.values(),items=>{
      const o=items[0],g=tenonGeometry(o),P=g.attributes.position,uv=[]
      for(let i=0;i<P.count;i++){
        uv.push(.42+P.getComponent(i,o.axis)/210,.6+P.getComponent(i,o.run??2)/95)
      }
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      const mesh=new T.InstancedMesh(g,mat,items.length)
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.receiveShadow=mesh.castShadow=true
      root.add(mesh)
      return {mesh,items}
    })
  }
  return {ink,raggi,xGiunto,assembly,flat,pen,maps,costruisci,domino}
}

// Ombra morbida di contatto, allargata gradualmente oltre il perimetro della base.
export function ombra(parent,x,z,w,d,y=0,diffusa=false){
  const c=document.createElement('canvas')
  c.width=512;c.height=192
  const ctx=c.getContext('2d')
  if(diffusa){
    ctx.scale(512,192)
    const gradient=ctx.createRadialGradient(.5,.5,.02,.5,.5,.5)
    gradient.addColorStop(0,'#32231361')
    gradient.addColorStop(.45,'#33200f39')
    gradient.addColorStop(1,'#23150900')
    ctx.fillStyle=gradient;ctx.fillRect(0,0,1,1)
  }else for(const [blur,op] of [[21,.35],[7,.35],[3,.42]]){
    ctx.filter='blur('+blur+'px)'
    ctx.fillStyle='rgba(46,32,15,'+op+')'
    ctx.fillRect(43,49,426,94)
  }
  const tex=new T.CanvasTexture(c)
  const mesh=new T.Mesh(new T.PlaneGeometry(w*512/426,d*192/94),
    new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,toneMapped:false}))
  mesh.rotation.x=-Math.PI/2
  mesh.position.set(x,y+.3,z)
  parent.add(mesh)
  return mesh
}
