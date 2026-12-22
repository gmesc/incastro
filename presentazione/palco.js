import {occlusione} from './occlusione.js'
import * as T from 'three'
import {studioLighting} from '../src/render/look.js'
import {motions} from '../src/ferramenta3d.js'
import {falegnameria,ombra} from './legno.js'
import {disposizione,statoPezzo,tasselli,luceFerramenta,radiografia,arrivo} from './pezzi.js'
import {inquadratura,aperture,mostraCerniera,foglioScelto,finestra,step,mix,luceCasa,galleria,dettaglio} from './regia.js'
import {scenografia,sfuma} from './ambiente.js'
import {raggiX} from './raggi.js'
import {fogli} from './fogli.js'
import {laboratorio} from './banco.js'
import {disegna} from './segni.js'
import studioCloseup from './risorse/materiali.webp'

const deg=T.MathUtils.degToRad
export async function palco(canvas,models,abitata){
  const lab=await falegnameria()
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1,1,180000)
  const sun=new T.DirectionalLight(),light=new T.HemisphereLight(0xfffefa,0xffe9cd,.7)
  scene.add(sun,light)
  const contatto=occlusione(scene,camera,renderer)
  const studio=studioLighting(scene,renderer,sun,light)
  const tinta=new T.Color(0xd47540)
  const data=models[0],{m}=data
  const hero=lab.costruisci(data,true)
  const {root,ferramenta}=hero
  const parts=disposizione(data)
  for(const [id,row] of parts)row.mesh=hero.pezzi.get(id)
  const groups=lab.domino(m,root)
  const raggi=raggiX(root,m)
  scene.add(root)
  studio.set(0,new T.Box3(new T.Vector3(0,0,-400),new T.Vector3(3000,1800,0)),root)
  scene.background=null
  const floor=scene.children.find(o=>o.material?.isShadowMaterial)
  floor.material.color.set(0x382419)
  const contact=ombra(scene,1500,-200,3000,400)
  const env=scenografia(scene,models,lab,hero)
  const carta=fogli(scene,data,lab.maps.betulla.image)
  const banco=await laboratorio(scene,data,parts)
  const velo=document.querySelector('#velo'),overlay=document.querySelector('#segni')
  const pen=overlay.getContext('2d')
  const render=new Image()
  render.src=studioCloseup
  render.id='fotogramma'
  render.alt=''
  render.hidden=true
  canvas.after(render)
  await render.decode()
  let W,H,portrait,pixel,ultimo=-1,ultimaVista
  const layout=()=>{
    W=canvas.clientWidth;H=canvas.clientHeight
    portrait=W<=H
    pixel=Math.min(devicePixelRatio,Math.sqrt(4000000/W/H),2)
    renderer.setPixelRatio(pixel)
    renderer.setSize(W,H,false)
    overlay.width=Math.round(W*pixel);overlay.height=Math.round(H*pixel)
    pen.setTransform(pixel,0,0,pixel,0,0)
    const res=portrait||W<800?1024:2048
    if(sun.shadow.mapSize.x!==res){
      sun.shadow.mapSize.set(res,res)
      sun.shadow.map?.dispose()
      sun.shadow.map=null
    }
    ultimo=-1
  }
  layout()
  function disegnaScena(t,focus=0,pan=0,island={retro:0,macro:0}){
    const casa=luceCasa(t,abitata),show=galleria(t),macro=dettaglio(t)
    const flat=finestra(t,27,30,34.48,34.88),penna=finestra(t,1.15,3.9,5.25,6.9)
    const muro=Math.max(casa,macro,step(t,54,56.6),finestra(t,31.72,32.8,34.5,35.45),finestra(t,35.8,36.16,42.55,43.54),portrait?finestra(t,31.7,32.95,42.2,43.1):0)
    velo.style.opacity=String(muro)
    env.ripristina(focus,island,pan)
    const mov=(t<19.34||t>47)?motions(m,aperture(t)):new Map()
    lab.ink.value=penna*.97
    lab.flat.value=flat
    lab.pen.opacity=penna*.92+flat*.62
    lab.assembly.value=1-finestra(t,18.5,22,47,49)
    const visiblePen=lab.pen.opacity>.001
    for(const k of parts.values()){
      const mesh=statoPezzo(t,k,k.mesh,mov)
      mesh.children[0].visible=visiblePen
      mesh.visible=(k.i===foglioScelto&&t<34.48)||t<34.42||t>42.35
      if(k.o.drawer||k.o.role==='door'){
        const fade=1-(k.o.drawer?finestra(t,40.1,40.68,48.56,49.4):finestra(t,40.1,40.68,49.45,50.81))
        mesh.visible=mesh.visible&&fade>.005
        mesh.castShadow=fade>.7
        sfuma(mesh.material,fade)
      }
    }
    lab.raggi.value=radiografia(t)
    lab.xGiunto.value=25-arrivo(t)
    const ripiano=parts.get('R1.2').mesh.material
    sfuma(ripiano,1,lab.raggi.value>.001)
    sfuma(parts.get('F1').mesh.material,1,lab.raggi.value>.001)
    parts.get('F1').mesh.material.color.set(0xfff0d8).lerp(tinta,finestra(t,42,43.16,46.24,47.94))
    tasselli(t,m,parts,groups)
    raggi(t)
    const f=luceFerramenta(t)
    ferramenta.visible=f>.003
    if(ferramenta.visible){
      hero.posa(mov)
      const innesto=mostraCerniera(t)
      hero.primoPiano.visible=innesto>.001
      hero.primoPiano.position.x=t>=17?16*(1-innesto):0
      ferramenta.traverse(c=>{
        if(!c.material)return
        const alpha=c.parent.parent===hero.primoPiano?f*innesto:f
        sfuma(c.material,alpha)
      })
    }
    const posa=env.posa(casa,show,focus,pan,island)
    ultimaVista=posa||inquadratura(t,abitata)
    const [x,y,z,yaw,pitch,r,w,h]=ultimaVista
    const F=portrait?0:.365
    const areaW=(portrait?.948:1-F-.018)*W
    const areaH=(portrait?.445:.744)*H
    const cx=W*(portrait?.5:.674),cy=H*(portrait?(H<670?.674:.634):.499)
    const zoom=Math.min(areaW/w,areaH/h)
    const target=new T.Vector3(x,y,z)
    camera.position.setFromSphericalCoords(r,deg(90-pitch),deg(yaw)).add(target)
    camera.lookAt(target)
    camera.fov=2*Math.atan(H/(2*zoom*r))*180/Math.PI
    camera.near=Math.max(.65,r/750)
    camera.aspect=W/H
    camera.setViewOffset(W,H,W/2-cx,H/2-cy,W,H)
    camera.updateMatrixWorld()
    // Il fotogramma del tracciatore C++ si sovrappone soltanto durante la sosta
    // della camera. L'ingombro resta identico anche con schermi verticali.
    const sviluppo=finestra(t,7.73,8.02,8.74,9.14)
    render.hidden=sviluppo<.002
    if(!render.hidden)Object.assign(render.style,{
      opacity:sviluppo,left:cx+'px',top:cy+'px',width:1372*zoom+'px',height:1078*zoom+'px'
    })
    lab.assembly.value*=1-env.esploso
    carta.posa(t)
    const alpha=env.isola(t,pan)
    banco.posa(t)
    const trans=Math.max(env.esploso,finestra(t,22,24,47.2,49.2))
    floor.material.opacity=.048*(1-Math.max(casa,penna,trans))
    floor.visible=floor.material.opacity>.001
    contact.material.opacity=(1-trans)*.95*alpha
    contact.visible=contact.material.opacity>.001
    const primo=finestra(t,13.83,15.45,18.08,19.26)
    const radius=mix(mix(2440,5380,show)+casa*950,184,primo)
    sun.shadow.camera.left=sun.shadow.camera.bottom=-radius
    sun.shadow.camera.top=sun.shadow.camera.right=radius
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.radius=mix(3,1.5,casa)+primo*3
    sun.shadow.normalBias=.7-primo*.55
    sun.shadow.bias=-.00015+primo*.000147
    sun.position.set(-6100+primo*12100,9050-casa*4250-primo*4060,6450-casa*4120+primo*1470)
    sun.target.position.set(1500-1460*primo,670+92*primo,-16*primo)
    sun.intensity=2.08+.72*casa-.58*primo
    light.intensity=.76-.1*casa
    scene.environmentIntensity=.39
    renderer.toneMappingExposure=.935-.05*casa
    banco.luci(t,sun,light)
    renderer.shadowMap.autoUpdate=true
    if(t!==ultimo||show>0){
      renderer.render(scene,camera)
      const officina=finestra(t,36,36.23,41.51,41.88)
      contatto(Math.max(.46*step(casa,.6,1),.47*step(show,.6,1),.35*primo,.62*officina),mix(mix(234,16,primo),45,officina))
      ultimo=t
    }
    const project=v=>{
      const p=Array.isArray(v)?new T.Vector3(...v):v.clone()
      p.project(camera)
      return [(p.x+1)*W/2,(1-p.y)*H/2]
    }
    pen.clearRect(0,0,W,H)
    disegna({pen,project,t,parts,models,W,H,portrait,abitata,focus,pan,carta,banco,area:{cx,cy,areaW,areaH},env,tavola:hero.primoPiano.userData.tavola})
  }
  return {layout,disegnaScena,renderer,camera,root,scene,parts,banco,get vista(){return ultimaVista}}
}
