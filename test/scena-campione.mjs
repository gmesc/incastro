import {BoxGeometry,Group,InstancedMesh,Matrix4,Mesh,MeshStandardMaterial,OrthographicCamera} from 'three'
import {studioCamera} from '../src/render/camera.js'
import {Vector3} from 'three'
import {packScene} from '../src/render/scene-file.js'

export function sample({perspective=false,wall}={}){
  const root=new Group(),camera=new OrthographicCamera(-100,100,75,-75,1,1000)
  camera.position.set(0,0,300);camera.lookAt(0,0,0);camera.updateMatrixWorld()
  const material=new MeshStandardMaterial({color:0xc63825})
  const cube=new Mesh(new BoxGeometry(100,100,20),material)
  root.add(cube)
  const handles=new InstancedMesh(new BoxGeometry(5,10,10),new MeshStandardMaterial({color:0x222222}),2)
  handles.setMatrixAt(0,new Matrix4().makeTranslation(-30,0,15))
  handles.setMatrixAt(1,new Matrix4().makeTranslation(30,0,15))
  root.add(handles)
  root.updateMatrixWorld()
  const lens=studioCamera(camera,new Vector3(),perspective)
  return packScene({root,camera:lens,floor:-50,wall},{width:96,height:72,samples:4,preset:0})
}
