import * as T from 'three'
import {tenonGeometry} from '../src/incastri.js'
import {arrivo,varco,radiografia} from './pezzi.js'

// Lo stesso profilo oblungo usato per gli innesti visibili. Una seconda
// passata distingue il legno già nella sede dal tratto ancora esposto.
export function raggiX(root,m){
  const tasselli=m.tenons.filter(o=>{
    const j=m.joints[o.joint]
    return j.edge==='R1.2'&&j.face==='F1'
  })
  const g=new T.Group()
  g.name='Dentro il giunto'
  const intensita={value:0},fianco={value:0}
  const overlay=new T.ShaderMaterial({
    uniforms:{intensita,fianco,ripiano:{value:tasselli[0].point[0]}},
    transparent:true,depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec3 N; varying vec3 world; varying vec3 locale;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        N=normalMatrix*normal;
        locale=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      varying vec3 N; varying vec3 world; varying vec3 locale;
      uniform float fianco,ripiano,intensita;
      void main(){
        float libero=step(fianco,world.x)*step(world.x,ripiano);
        float sede=min(abs(world.x-fianco),abs(world.x-ripiano));
        float bordo=1.-abs(normalize(N).z);
        float costa=smoothstep(3.45,4.,abs(locale.y));
        float righe=.068*smoothstep(.71,.88,sin(locale.z*2.28));
        vec3 ambra=mix(vec3(.76,.42,.15),vec3(1.,.77,.41),costa);
        vec3 dentro=mix(vec3(.61,.22,.08),vec3(1.,.66,.23),costa);
        vec3 c=mix(dentro,ambra,libero)*(1.-.33*bordo-righe);
        c=mix(c,vec3(1.,.97,.91),1.-smoothstep(.03,.52,sede));
        gl_FragColor=vec4(c,intensita*mix(.82,.99,libero));
      }`
  })
  const profilo=new T.LineBasicMaterial({color:0xfaf2cc,transparent:true,depthWrite:false,depthTest:false,toneMapped:false})
  for(const o of tasselli){
    const solido=tenonGeometry(o)
    const volume=new T.Mesh(solido,overlay)
    const linea=new T.LineSegments(new T.EdgesGeometry(solido,30),profilo)
    volume.position.fromArray(o.center)
    volume.renderOrder=11;linea.renderOrder=12
    volume.add(linea);g.add(volume)
  }
  root.add(g)
  return t=>{
    const f=radiografia(t)
    g.visible=f>.001
    g.position.x=-arrivo(t)
    fianco.value=tasselli[0].point[0]-varco(t)
    intensita.value=f
    profilo.opacity=f*.85
  }
}
