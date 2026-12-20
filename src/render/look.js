import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {engine} from '../engine/kernel.js'

const finishes={rovere:[.59,1.45],noce:[.49,1.2],betulla:[.61,.95],mdf:[.68,.6],bianco:[.36,.18]}
export const lightPresets=[
  {name:'Luce naturale',angle:[-3.8,5,3.4],tone:0xfff3df,back:0xeeeae2,exposure:1},
  {name:'Pomeriggio',angle:[4.8,2.8,2.5],tone:0xffd6ab,back:0xf3e4d0,exposure:1.05},
  {name:'Studio scuro',angle:[-2.4,4.6,1.6],tone:0xe2edff,back:0x303941,exposure:1.15}
]
export function finishMaps(){
  const textures=new Map()
  function add(material,key,img,redraw){
    const [roughness,amount]=finishes[key]||finishes.rovere
    material.roughness=roughness
    if(!engine()||!img)return
    if(!textures.has(key)){
      const map=new T.DataTexture(new Uint8Array([128,128,255,236]),1,1)
      map.wrapS=map.wrapT=T.MirroredRepeatWrapping
      map.flipY=true;map.generateMipmaps=true
      map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
      map.needsUpdate=true
      textures.set(key,map)
      const generate=()=>{
        if(!textures.has(key))return
        const canvas=document.createElement('canvas')
        const w=canvas.width=1024,h=canvas.height=512,ctx=canvas.getContext('2d')
        ctx.drawImage(img,0,0,w,h)
        const pixels=ctx.getImageData(0,0,w,h).data
        map.image={data:engine().relief(pixels,w,h,amount),width:w,height:h}
        map.needsUpdate=true;redraw()
      }
      if(img.complete&&img.naturalWidth)generate()
      else img.addEventListener('load',generate,{once:true})
    }
    material.normalMap=textures.get(key)
    const previous=material.onBeforeCompile
    material.onBeforeCompile=function(shader,renderer){
      previous.call(this,shader,renderer)
      shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\n#ifdef USE_NORMALMAP\nroughnessFactor*=texture2D(normalMap,vNormalMapUv).a;\n#endif')
    }
    material.customProgramCacheKey=()=>key+previous.toString()
  }
  return {add,dispose(){for(const map of textures.values())map.dispose();textures.clear()}}
}
export function studioLighting(scene,renderer,mainLight,hemisphere){
  const pm=new T.PMREMGenerator(renderer),room=new RoomEnvironment()
  const env=pm.fromScene(room,.04)
  scene.environment=env.texture
  pm.dispose();room.dispose()
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
  renderer.toneMapping=T.ACESFilmicToneMapping
  mainLight.castShadow=true
  mainLight.shadow.mapSize.set(2048,2048)
  mainLight.shadow.bias=-.00015
  mainLight.shadow.normalBias=.7
  mainLight.shadow.radius=3
  const bounce=new T.DirectionalLight(0xeaf2ff,1.05)
  const floor=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShadowMaterial({opacity:.21,depthWrite:false}))
  floor.receiveShadow=true;floor.rotation.x=-Math.PI/2
  const wall=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshStandardMaterial({roughness:.94}))
  wall.receiveShadow=true
  scene.add(floor,wall,mainLight.target,bounce)
  function set(preset,box,root,wallEnabled=false){
    const {angle,tone,back,exposure}=lightPresets[preset]
    const mid=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3()).length()
    root.traverse(o=>{
      if(o.isMesh){o.castShadow=true;o.receiveShadow=true}
      if(o.isLineSegments||o.isLine)o.visible=false
    })
    renderer.toneMappingExposure=exposure*.82
    scene.background=new T.Color(back)
    scene.environmentIntensity=preset===2?.27:.34
    hemisphere.intensity=preset===2?.38:.56
    mainLight.color.set(tone)
    mainLight.intensity=preset===1?2.55:2.25
    mainLight.target.position.copy(mid)
    mainLight.position.fromArray(angle).multiplyScalar(size).add(mid)
    bounce.position.fromArray([-angle[0],1.8,-2])
    const half=size*.72
    Object.assign(mainLight.shadow.camera,{left:-half,right:half,top:half,bottom:-half,near:.1,far:size*15})
    mainLight.shadow.camera.updateProjectionMatrix()
    wall.visible=wallEnabled
    wall.scale.set(size*16,size*8,1)
    wall.position.set(mid.x,box.min.y+size*4,box.min.z-4)
    wall.material.color.set(back).multiplyScalar(.76)
    floor.scale.set(size*16,size*16,1)
    floor.position.set(mid.x,box.min.y-.35,mid.z)
  }
  return {set,dispose(){env.dispose();mainLight.shadow.dispose();floor.geometry.dispose();floor.material.dispose();wall.geometry.dispose();wall.material.dispose()}}
}
