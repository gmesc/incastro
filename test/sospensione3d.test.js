import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Color,Group,Mesh,Raycaster,Scene,Vector3} from 'three'
import {cleatGeometry} from '../src/geometria.js'
import {faceCamera,sectionAt,sectionStops} from '../src/sezione.js'
import {sectionRenderer} from '../src/sezione3d.js'
import {mountColors,mountMeshes,mountOffset,wallMarkers} from '../src/sospensione3d.js'
import {exportOBJ} from '../src/scambio.js'

const s=18.5,w=524.5
const cleat=(id,y,h,bevel)=>({id,bevel,role:'cleat',kind:'P',xyz:[19,y,-310.5],size:[w,h,s]})
const frame={parts:[cleat('L1',603.5,63,'bottom'),cleat('L2',550,72,'top')],byPart:{},tenons:[]}
const rail={parts:[],byPart:{},tenons:[],mountBoxes:[
  {id:'M02-B',kind:'rail',xyz:[565,1810,-310],size:[526,40,7]},
  {id:'M02-G1',kind:'hook',xyz:[565,1819,-303],size:[24,38,16]},
  {id:'M02-G2',kind:'hook',xyz:[1067,1819,-303],size:[24,38,16]}
]}

function volume(triangles){
  const edges=new Set()
  let sum=0
  for(const [a,b,c] of triangles){
    const normal=b.clone().sub(a).cross(c.clone().sub(a))
    assert.ok(normal.lengthSq()>0)
    sum+=a.dot(normal)/6
    for(const [from,to] of [[a,b],[b,c],[c,a]]){
      const forward=from.toArray()+'>'+to.toArray(),reverse=to.toArray()+'>'+from.toArray()
      assert.ok(!edges.has(forward))
      if(!edges.delete(reverse))edges.add(forward)
    }
  }
  assert.equal(edges.size,0)
  return sum
}

test('Sospensione · sezioni a 45° chiuse con normali opposte e spigolo in comune',()=>{
  for(const a of frame.parts){
    const geo=cleatGeometry(a),{position,normal}=geo.attributes
    const vector=(arr,i)=>new Vector3().fromBufferAttribute(arr,i)
    const triangles=[]
    for(let i=0;i<geo.index.count;i+=3){
      const [p,q,r]=[0,1,2].map(j=>vector(position,geo.index.getX(i+j)))
      const n=q.clone().sub(p).cross(r.clone().sub(p)).normalize()
      assert.ok(n.distanceTo(vector(normal,geo.index.getX(i)))<1e-6)
      triangles.push([p,q,r])
    }
    assert.ok(Math.abs(volume(triangles)-w*s*(a.size[1]-s/2))<1e-6)
    const dir=a.bevel==='bottom'?-1:1
    assert.ok(Array.from({length:normal.count},(_,i)=>vector(normal,i))
      .some(n=>n.distanceTo(new Vector3(0,dir,-dir).normalize())<1e-6))
    assert.deepEqual(faceCamera(a,'endFirst'),[-1,0,0])
    assert.equal(Math.sign(faceCamera(a,'piece')[1]),dir)
    geo.dispose()
  }
  assert.ok(mountOffset(frame.parts[0])[1]>mountOffset(frame.parts[1])[1])
})

test('Sospensione · i grezzi si sovrappongono, le sezioni reali dei listelli combaciano',()=>{
  assert.deepEqual(sectionStops(frame),[{at:301.25,name:'Listelli a 45°'}])
  for(const u of [.1,s/2,s-.1]){
    const {pieces}=sectionAt(frame,310.5-u)
    const [cabinet,wall]=pieces.map(o=>o.outline)
    assert.equal(cabinet[1],wall[3])
    assert.equal(cabinet[1],603.5+u)
    assert.equal(cabinet[3],666.5)
    assert.equal(wall[1],550)
  }
  assert.equal(sectionAt(frame,291).pieces.length,0)
})

test('Sospensione · tutti gli OBJ mantengono il taglio obliquo e omettono gli ingombri metallici',()=>{
  for(const mode of ['panels','mortises','assembly']){
    const raw=exportOBJ({...frame,mountBoxes:rail.mountBoxes},mode)
    const points=[null],groups=[]
    for(const row of raw.split('\n')){
      const [key,...data]=row.split(' ')
      if(key==='o')groups.push({id:data[0],triangles:[]})
      if(key==='v')points.push(new Vector3(...data.map(Number)))
      if(key==='f')groups.at(-1).triangles.push(data.map(i=>points[i]))
    }
    assert.deepEqual(groups.map(g=>g.id),['L1','L2'])
    for(const [i,g] of groups.entries()){
      const h=frame.parts[i].size[1]
      assert.ok(Math.abs(volume(g.triangles)-w*s*(h-s/2))<1e-6)
    }
    assert.ok(points.some(p=>p?.y===603.5&&p.z===-310.5))
    assert.ok(points.some(p=>p?.y===622&&p.z===-292))
  }
})

test('Binario e ganci · coordinate assolute, colori e sezioni coerenti in vista tecnica',()=>{
  const root=new Group()
  mountMeshes(root,rail,{technical:true,open:true})
  assert.equal(root.children.length,3)
  for(const [i,obj] of root.children.entries()){
    const part=rail.mountBoxes[i],box=new Box3().setFromObject(obj)
    assert.deepEqual(box.min.toArray(),part.xyz)
    assert.deepEqual(box.getSize(new Vector3()).toArray(),part.size)
    assert.equal(obj.material.color.getHex(),mountColors[part.kind])
    assert.ok(!obj.userData.part)
  }
  const marks=sectionStops(rail)
  assert.deepEqual(marks.map(q=>q.at),[295,306.5])
  assert.notEqual(mountColors.rail,mountColors.hook)
  const scene=new Scene(),renderer=sectionRenderer(scene)
  renderer.apply(root,true)
  for(const {at} of marks){
    renderer.update(rail,at)
    const {mounts}=sectionAt(rail,at)
    const {position,color}=scene.children[0].children[0].geometry.attributes
    assert.equal(position.count,6*mounts.length)
    assert.equal(position.getZ(0),-at)
    assert.equal(new Color().fromBufferAttribute(color,0).getHex(),mountColors[mounts[0].mount.kind])
  }
  assert.equal(sectionAt(rail,295).mounts.length,2)
  assert.deepEqual(sectionAt(rail,306.5).mounts[0].cut,[565,1810,1091,1850])
  renderer.apply(root,false)
  assert.equal(scene.children[0].children.length,0)
})

test('Binario e ganci · nessun metallo sul pezzo isolato o a forature sospese',()=>{
  const blocked={...rail,hardwareIssues:['Verifica profilo']},root=new Group()
  mountMeshes(root,rail,{single:'F1'})
  mountMeshes(root,blocked,{})
  assert.equal(root.children.length,0)
  assert.deepEqual(sectionStops(blocked),[])
  assert.deepEqual(sectionAt(blocked,295).mounts,[])
  mountMeshes(root,rail,{explode:true},100)
  assert.ok(root.children[1].position.z>root.children[0].position.z+100)
})

test('Punti a muro · croce e cerchio leggibili dal retro di L2 e del binario senza variare gli ingombri',()=>{
  for(const part of [frame.parts[1],rail.mountBoxes[0]]){
    const o={...part,wallPoints:[[53,30],[423,28]]},root=new Group()
    if(o.bevel){
      const mesh=new Mesh(cleatGeometry(o))
      mesh.position.fromArray(o.xyz.map((v,i)=>v+o.size[i]/2))
      root.add(mesh)
      const size=new Box3().setFromObject(root)
      wallMarkers(mesh,o,{hardwareIssues:['Verifica profilo']})
      assert.equal(mesh.children.length,0)
      wallMarkers(mesh,o,frame)
      assert.deepEqual(new Box3().setFromObject(root),size)
      assert.equal(exportOBJ({...frame,parts:[frame.parts[0],o]}),exportOBJ(frame))
    }else mountMeshes(root,{mountBoxes:[o]},{technical:true})
    root.updateMatrixWorld(true)
    const markers=root.children[0].children.at(-1)
    const [x,y,z]=o.xyz
    for(const [u,v] of o.wallPoints){
      const hit=(dx,dy,sign=1)=>new Raycaster(
        new Vector3(x+u+dx,y+o.size[1]-v+dy,z-sign*10),new Vector3(0,0,sign)
      ).intersectObject(markers)
      assert.equal(hit(0,2)[0].point.z,z)
      assert.equal(hit(2,0)[0].point.z,z)
      assert.equal(hit(5,5)[0].point.z,z)
      assert.equal(hit(3,3).length,0)
      assert.equal(hit(0,2,-1).length,0)
    }
  }
})
