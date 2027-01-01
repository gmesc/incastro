import test from 'node:test'
import assert from 'node:assert/strict'
import {EdgesGeometry, Mesh, Raycaster, Vector3} from 'three'
import {grooveGeometry} from '../src/geometria.js'
import {design} from '../src/mobile.js'
import {newProject} from './storico.js'

const groove={offset:12.5,width:6.3,depth:5.8}
const near=(a,b,tol=1e-4)=>assert.ok(Math.abs(a-b)<tol,`${a} ≠ ${b}`)
const vertex=(positions,i)=>new Vector3().fromBufferAttribute(positions,i)
const panels=[
  ['F1','dx',0,1,[18.3,980,306]],
  ['F2','sx',0,-1,[18.3,980,306]],
  ['C1','sotto',1,-1,[1123.4,18.3,306]],
  ['B1','sopra',1,1,[1123.4,18.3,306]]
]

test('La schiena entra nelle quattro cave anche con cielo o fondo sovrapposti',()=>{
  for(const topFit of ['cover','between'])for(const bottomFit of ['cover','between']){
    const project={...newProject(2),topFit,bottomFit,backMode:'groove',t:18.3}
    const m=design(project), back=m.parts.find(p=>p.id==='S1')
    assert.equal(m.rear,0)
    assert.equal(m.D+project.t,project.d)
    assert.equal(m.parts.filter(p=>p.groove).length,4)
    const center=o=>new Vector3(...o.xyz.map((v,i)=>v+o.size[i]/2))
    for(const [id,face,axis,sign] of panels){
      const p=m.parts.find(o=>o.id===id)
      assert.equal(p.groove.face,face)
      assert.equal(p.groove.length,p.size[1-axis])
      const mesh=new Mesh(grooveGeometry(p,m.groove))
      mesh.position.copy(center(p))
      mesh.updateMatrixWorld()
      // Dal centro della schiena al fondo delle cave resta metà del gioco.
      const origin=center(back)
      const ray=new Raycaster(origin,new Vector3().setComponent(axis,-sign))
      for(const dz of [-project.back/2,0,project.back/2]){
        ray.ray.origin.z=origin.z+dz
        const [hit]=ray.intersectObject(mesh)
        near(hit.distance,(back.size[axis]+m.groove.play)/2)
      }
    }
  }
})

// Si verifica il solido effettivamente passato al renderer, lavorando sui triangoli.
for(const [id,face,axis,sign,size] of panels){
  const length=size[1-axis],t=size[axis],d=size[2],piece={size,groove:{face,length}}
  const {width,depth,offset}=groove
  const section=t*d-depth*width,perimeter=2*(t+d+depth)
  test(id+' · cava passante sulla faccia '+face+', solido chiuso e normali uscenti',()=>{
    const g=grooveGeometry(piece,groove)
    const {position,normal,uv,shade}=g.attributes
    for(const attr of [normal,uv,shade])assert.equal(attr.count,position.count)
    let volume=0,area=0
    const open=new Set()
    for(let i=0;i<g.index.count;i+=3){
      const first=g.index.getX(i)
      const [a,b,c]=[0,1,2].map(k=>vertex(position,g.index.getX(i+k)))
      const n=new Vector3().crossVectors(b.clone().sub(a),c.clone().sub(a))
      area+=n.length()/2
      volume+=n.dot(a)/6
      near(n.normalize().dot(vertex(normal,first)),1)
      for(const [start,end] of [[a,b],[b,c],[c,a]]){
        const edge=start.toArray()+'>'+end.toArray()
        const rev=end.toArray()+'>'+start.toArray()
        assert.ok(!open.has(edge))
        if(!open.delete(rev))open.add(edge)
      }
    }
    assert.equal(open.size,0)
    near(volume/(section*length),1,1e-6)
    near(area/(perimeter*length+2*section),1,1e-6)
    // L'esploso non deve evidenziare linee di costruzione complanari.
    const lines=new EdgesGeometry(grooveGeometry(piece,groove,false)).attributes.position
    let outline=0
    for(let i=0;i<lines.count;i+=2)outline+=vertex(lines,i).distanceTo(vertex(lines,i+1))
    near(outline,8*length+2*perimeter,.001)
  })
  test(id+' · verifica al raggio di larghezza, profondità e distanza dal retro',()=>{
    const mesh=new Mesh(grooveGeometry(piece,groove))
    const direction=new Vector3().setComponent(axis,-sign)
    for(const u of [-length/2+.1,0,length/2-.1]){
      for(const dz of [-.01,.01,width/2,width-.01,width+.01]){
        const origin=new Vector3(0,0,-d/2+offset+dz)
          .setComponent(axis,sign*(t/2+1)).setComponent(1-axis,u)
        const [hit]=new Raycaster(origin,direction).intersectObject(mesh)
        near(hit.distance,1+(dz>0&&dz<width?depth:0))
      }
    }
  })
}
