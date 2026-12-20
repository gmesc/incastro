import {Vector3,Color,Matrix3,Matrix4} from 'three'
import {lightPresets} from './look.js'

// Formato privato per il passaggio al renderer, non contiene nomi o percorsi.
// Intestazione di 32 float, triangoli di 33 float, livelli RGBA8 delle sole texture usate.
export async function packScene({root,camera,floor,wall},{width,height,samples,preset,exposure=1},signal){
  const layerWidth=1024,layerHeight=512
  const textures=[],jobs=[]
  let count=0
  root.traverseVisible(o=>{
    if(!o.isMesh||o.material.visible===false||o.material.opacity<.1)return
    const g=o.geometry
    if(!g.attributes.position||!g.attributes.normal)return
    const vertices=g.index?.count||g.attributes.position.count
    const instances=o.isInstancedMesh?o.count:1
    if(!instances)return
    count+=vertices/3*instances
    const image=o.material.map?.image
    if(image&&!textures.includes(image))textures.push(image)
    const id=image?textures.indexOf(image):-1
    const tex=id!==-1&&o.userData.mat==='mdf'&&o.userData.tint?-2-id:id
    jobs.push({o,vertices,instances,tex})
  })
  if(!Number.isInteger(count)||count<1||count>500000||textures.length>5)throw Error('Scena fuori limite. Riduci i moduli o il dettaglio.')
  const header=32,atlasOffset=4*(header+count*33)
  const packet=new Uint8Array(atlasOffset+textures.length*layerWidth*layerHeight*4)
  const data=new Float32Array(packet.buffer,0,atlasOffset/4)
  const {angle,back,tone,exposure:gain}=lightPresets[preset]
  // Scena v2. Atlante fisso da 1024 × 512. Il campo di vista è nelle
  // basi ottiche, in mm per l'ortogonale e a distanza 1 per la prospettiva.
  const mode=(camera.isPerspectiveCamera?1:0)+(Number.isFinite(wall)?2:0)
  data.set([7222,2,width,height,samples,preset,count,textures.length,mode,wall??0,floor,gain*exposure])
  const right=new Vector3(),up=new Vector3(),forward=new Vector3()
  camera.matrixWorld.extractBasis(right,up,forward)
  camera.position.toArray(data,12)
  const scale=camera.isPerspectiveCamera
    ?Math.tan(camera.fov*Math.PI/360)*Math.max(camera.aspect/width,1/height)/camera.zoom
    :Math.max((camera.right-camera.left)/width,(camera.top-camera.bottom)/height)/(2*camera.zoom)
  right.multiplyScalar(width*scale).toArray(data,15)
  up.multiplyScalar(height*scale).toArray(data,18)
  forward.negate().toArray(data,21)
  new Color(back).toArray(data,24)
  new Vector3(...angle).normalize().toArray(data,27)
  data[30]=tone&255;data[31]=(tone>>8)&255
  const v=new Vector3(),mat=new Matrix4(),normalMatrix=new Matrix3()
  const c=new Color(),cc=new Color()
  let offset=header
  for(const {o,vertices,instances,tex} of jobs){
    signal?.throwIfAborted()
    const {geometry:g,material}=o
    const {position,normal,uv,ply}=g.attributes
    for(let j=0;j<instances;j++){
      c.copy(material.color)
      if(o.isInstancedMesh){
        o.getMatrixAt(j,mat)
        mat.premultiply(o.matrixWorld)
        if(o.instanceColor){o.getColorAt(j,cc);c.multiply(cc)}
      }else mat.copy(o.matrixWorld)
      normalMatrix.getNormalMatrix(mat)
      for(let i=0;i<vertices;i+=3,offset+=33){
        for(let k=0;k<3;k++){
          const p=g.index?g.index.getX(i+k):i+k
          v.fromBufferAttribute(position,p).applyMatrix4(mat).toArray(data,offset+3*k)
          v.fromBufferAttribute(normal,p).applyNormalMatrix(normalMatrix).toArray(data,offset+9+3*k)
          if(uv){
            data[offset+18+2*k]=uv.getX(p)
            data[offset+19+2*k]=uv.getY(p)
          }
          if(ply)data[offset+30+k]=ply.getX(p)
        }
        c.toArray(data,offset+24)
        data[offset+27]=tex;data[offset+28]=material.roughness??.6;data[offset+29]=material.metalness??0
      }
    }
  }
  for(const [i,image] of textures.entries()){
    if(image.decode)await image.decode()
    signal?.throwIfAborted()
    const canvas=document.createElement('canvas')
    canvas.width=layerWidth;canvas.height=layerHeight
    const ctx=canvas.getContext('2d')
    ctx.drawImage(image,0,0,layerWidth,layerHeight)
    packet.set(ctx.getImageData(0,0,layerWidth,layerHeight).data,atlasOffset+layerWidth*layerHeight*4*i)
    canvas.width=0
  }
  return packet
}
