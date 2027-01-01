import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Matrix4,Vector3,Box3,Object3D} from 'three'
import {readProject,hardwareExample,insetExample,design,validate} from '../src/mobile.js'
import {newProject} from './storico.js'
import {setHanging} from '../src/sospensioni.js'
import {assemble,newKitchen} from '../src/cucina.js'
import {itemOf} from '../src/shop-dati.js'
import {associate,unlink,hardwareDraft} from '../src/shop-progetto.js'
import {installations,installedMap} from '../src/shop-montaggi.js'
import {hardwareMeshes,motions,openings,finish} from '../src/ferramenta3d.js'
import {movement,fittingFrame,travelBox} from '../src/movimento3d.js'
import {mountMeshes} from '../src/sospensione3d.js'

const article=(kind,name,dimensioni={},extra={})=>itemOf({
  id:kind+'-01',tipo_shop:kind,nome_modello:name,produttore:'Officina',
  codice_produttore_mpn:kind+'A',dimensioni,...extra
})
const hinge=article('hinge','Cerniera nera',{diametro_scodellino_mm:35,profondita_scodellino_mm:13})
const guide=article('guide','Guida',{lunghezza_nominale_NL_mm:450})
const wall=article('hanger','Attaccaglia')
const rail=article('rail','Binario',{lunghezza_mm:2800})
const supplied=p=>associate(associate(p,hinge,54,'vano2'),guide,11,'vano1')
const near=(v,w)=>assert.ok(Math.abs(v-w)<.0003,v+' diverso da '+w)
const instances=root=>root.children.flatMap(obj=>(obj.userData.hardware||[]).map((entry,i)=>{
  const matrix=new Matrix4()
  obj.getMatrixAt(i,matrix)
  return {...entry,matrix,center:new Vector3().setFromMatrixPosition(matrix)}
}))
function centers(m,items,transforms){
  const fasteners=items.filter(o=>['cup','shank','hook','insert'].includes(o.role))
  assert.equal(fasteners.length,m.holes.length)
  for(const h of m.holes){
    const item=fasteners.find(o=>o.hole===h.id)
    assert.ok(item,h.id)
    assert.equal(item.part,h.part)
    assert.equal(item.group,h.group)
    const axis=new Vector3().setComponent(h.axis,h.sign)
    const center=new Vector3(...h.point).addScaledVector(axis,h.depth/2)
    const tr=transforms.get(h.part)
    if(tr){center.applyMatrix4(tr);axis.transformDirection(tr)}
    near(center.distanceTo(item.center),0)
    near(new Vector3(0,0,1).transformDirection(item.matrix).dot(axis),1)
  }
}

for(const inset of [false,true])test('Posa '+(inset?'a filo con guide nascoste':'a sormonto con guide laterali')+' · centri, versi e perni durante il moto',()=>{
  const p=supplied(inset?insetExample():hardwareExample())
  if(!inset){
    const {hinge:h}=p.bays[1],d=p.bays[0].drawers
    h.fixHoles=[[8,-23],[9,25]]
    h.plateHoles=[[3,-17],[-2,16]]
    d.caseHoles=[[60,9],[200,-3],[410,5]]
    d.boxHoles=[[40,-6],[250,8],[430,1]]
  }
  validate(p)
  const m=design(p),rows=installations(p,m,[hinge,guide]),articles=installedMap(rows)
  assert.deepEqual(m.hardwareIssues,[])
  assert.equal(rows[0].places.length,m.hinges.length)
  assert.equal(rows[1].places.length,m.drawers.length*2)
  assert.match(rows[0].note,/13 mm/)
  const root=new Group(),pose=hardwareMeshes(root,m,new Map(),false,articles)
  const initial=instances(root)
  assert.equal(root.children.length,2)
  for(const t of [0,.17,.5,1,.8,0]){
    const tr=motions(m,t)
    pose(tr)
    const items=instances(root)
    centers(m,items,tr)
    for(const [i,o] of items.entries()){
      assert.ok(o.matrix.elements.every(Number.isFinite))
      assert.equal(o.article,articles.get(o.group))
      if(o.role==='arm'||o.role==='lever')near(new Vector3().setFromMatrixScale(o.matrix).z,new Vector3().setFromMatrixScale(initial[i].matrix).z)
      if(['fixed','runner','intermediate'].includes(o.role)){
        const g=m.slides.find(g=>g.group===o.group)
        near(o.center.z-initial[i].center.z,g.travel*t*({fixed:0,runner:1,intermediate:.5})[o.role])
      }
    }
  }
  const pose1=openings(m,.5,['A2.1','CS1.2'])
  assert.equal(pose1.get('A2.2'),0)
  assert.equal(pose1.get('A2.1'),.5)
  assert.equal(pose1.get('CF1.2'),.5)
  assert.equal(pose1.get('CF1.1'),0)
  pose(motions(m,pose1));centers(m,instances(root),motions(m,pose1))
})

test('Profilo, varianti e misure salvate · una sola rappresentazione per gruppo anche con più confezioni',()=>{
  const p=hardwareExample(),m=design(p)
  const {q}=hardwareDraft(p,m,hinge,1)
  delete q.fittings
  const profile=installations(q,design(q),[hinge])
  assert.equal(profile.length,1)
  assert.equal(profile[0].profile,true)
  assert.ok(profile[0].places.length)
  const other=article('hinge','Cerniera nichelata',{}, {id:'hinge-02',codice_produttore_mpn:'alt'})
  const next=readProject(associate(supplied(p),other,7,'vano2'))
  const rows=installations(next,m)
  assert.notEqual(finish(rows[0]).metal,finish(rows[2]).metal)
  const map=installedMap(rows)
  assert.equal(map.size,m.hinges.length+m.slides.length)
  for(const h of m.hinges)assert.equal(map.get(h.group).id,other.id)
  const after=unlink(next,other,'vano2')
  assert.equal(installedMap(installations(after,m)).get(m.hinges[0].group).id,hinge.id)
  assert.throws(()=>readProject({...next,fittings:[{...next.fittings[0],size:[35,Infinity]}]}))
  assert.deepEqual(design(next).holes,m.holes)
  assert.deepEqual(design(next).parts,m.parts)
})

test('Nessuna sede presunta in un vano errato o per una guida incompatibile, una ribalta o fori sospesi',()=>{
  let q=associate(hardwareExample(),hinge,1,'vano1')
  q=associate(q,article('flap','Ribalta'),1,'vano2')
  q=associate(q,article('guide','Guida corta',{lunghezza_nominale_NL_mm:300}),5,'vano1')
  const rows=installations(readProject(q),design(q))
  assert.ok(rows.every(o=>o.reason&&!o.places.length))
  assert.equal(installedMap(rows).size,0)
  const f=article('guide','Guida a scomparsa')
  assert.equal(installations(associate(q,f,1,'vano1'),design(q)).at(-1).places.length,0)
  const p=supplied(hardwareExample())
  p.bays[1].hinge.cupDepth=25
  const m=design(p),root=new Group()
  assert.ok(m.hardwareIssues.length)
  assert.equal(installedMap(installations(p,m)).size,0)
  hardwareMeshes(root,m,new Map())
  assert.equal(root.children.length,0)
})

test('Isolamento esatto nel mobile e camera estesa alla corsa della guida',()=>{
  const p=supplied(insetExample()),m=design(p),rows=installations(p,m)
  const [r]=rows.filter(o=>o.kind==='guide'),pick=r.places[1],root=new Group()
  const pose=hardwareMeshes(root,m,new Map(),true,installedMap(rows),r,pick.key)
  assert.ok(instances(root).every(o=>o.group===pick.key))
  const start=fittingFrame(root,m,r,pick,0)
  assert.ok(start.size.z>m.slides[0].length)
  pose(motions(m,.6,pick.part))
  const half=fittingFrame(root,m,r,pick,.6)
  near(start.center.distanceTo(half.center),0)
  near(start.size.distanceTo(half.size),0)
  const closed=new Box3(new Vector3(0,0,-m.D),new Vector3(p.w,p.h,p.frontT||p.t))
  const end=travelBox(m,closed,pick.part)
  assert.ok(end.max.z>closed.max.z)
})

test('Pensile, binario e attaccaglie · concentricità con i fianchi e punti a muro separati',()=>{
  let p=newProject();p.base=0;setHanging(p,'mode','rail')
  p=associate(associate(p,rail,1),wall,2)
  const m=design(p),rows=installations(p,m),map=installedMap(rows),root=new Group()
  assert.deepEqual(m.hardwareIssues,[])
  assert.deepEqual([...map.keys()],['BM','AS','AD'])
  hardwareMeshes(root,m,new Map(),false,map);mountMeshes(root,m,{},0,map)
  centers(m,instances(root),new Map())
  const blocks=root.children.filter(o=>o.userData.fitting)
  assert.equal(blocks.length,m.mountBoxes.length)
  assert.equal(blocks.find(o=>o.name==='BM1').userData.fitting.article.kind,'rail')
  assert.equal(blocks.find(o=>o.name==='AS1').userData.fitting.article.kind,'hanger')
  assert.equal(rows[0].places[0].holes.length,0)
})

test('DOMINO · solo mortase della misura scelta, anche riaprendo senza libreria',()=>{
  const p=newProject(),m=design(p),{d,length}=m.tenons[0]
  const a=article('peg','DOMINO Sipo',{spessore_mm:d,lunghezza_mm:length})
  const q=readProject(JSON.parse(JSON.stringify(associate(p,a,1))))
  const [r]=installations(q,m,[])
  assert.deepEqual(r.places.map(c=>c.key),m.tenons.filter(t=>t.d===d&&t.length===length).map(t=>t.id))
  assert.equal(installations(q,{...m,tenons:[]})[0].places.length,0)
})

test('Cucina · la seconda cassa mantiene il proprio riferimento per la cinematica',()=>{
  const p=supplied(hardwareExample()),k=newKitchen(newProject())
  k.modules.push({type:'custom',space:20,q:p})
  const {model:m,units}=assemble(k),root=new Group(),unit=units[1]
  const map=installedMap(installations(unit.q,unit.model),unit.id+'-')
  const tr=motions(m,.73,'M02-CF1.3')
  hardwareMeshes(root,m,tr,false,map)
  const items=instances(root)
  centers(m,items,tr)
  assert.ok(items.filter(o=>o.group.startsWith('M02-')).every(o=>o.article))
})

test('Apertura interrotta · inversione, posizione intermedia e movimento ridotto',()=>{
  const p=insetExample(),m=design(p),frames=new Map()
  const door=m.parts.find(o=>o.role==='door'),mesh=new Object3D()
  mesh.name=door.id
  mesh.position.fromArray(door.xyz).addScaledVector(new Vector3(...door.size),.5)
  const home=mesh.position.clone(),key=door.id
  let serial=0,reduced=false,latest
  const advance=ms=>{
    assert.equal(frames.size,1)
    const [id,tick]=Array.from(frames)[0]
    frames.delete(id)
    tick(ms)
  }
  const old={requestAnimationFrame:global.requestAnimationFrame,cancelAnimationFrame:global.cancelAnimationFrame,matchMedia:global.matchMedia}
  try{
    global.requestAnimationFrame=f=>{frames.set(++serial,f);return serial}
    global.cancelAnimationFrame=id=>frames.delete(id)
    global.matchMedia=()=>({matches:reduced})
    const controller=movement(m,[mesh],tr=>{latest=tr.get(key)},openings(m,0),()=>{})
    const check=t=>{
      const expected=home.clone().applyMatrix4(motions(m,t,key).get(key))
      near(mesh.position.distanceTo(expected),0)
      near(home.clone().applyMatrix4(latest).distanceTo(expected),0)
    }
    controller.to(1,key,true,()=>{})
    advance(0);advance(340);check(.5)
    controller.to(0,key,true,()=>{})
    advance(400);check(.5)
    advance(570);check(.25)
    advance(740);check(0)
    assert.equal(frames.size,0)
    controller.to(.3,key,false,()=>{});check(.3)
    reduced=true
    controller.to(1,key,true,()=>{});check(1)
    assert.equal(frames.size,0)
  }finally{
    for(const [name,value] of Object.entries(old)){
      if(value===undefined)delete global[name]
      else global[name]=value
    }
  }
})
