import test from 'node:test'
import assert from 'node:assert/strict'
import {design,hardwareExample,readProject} from '../src/mobile.js'
import {assemble,kitchenExample} from '../src/cucina.js'
import {catalogueDetails as types,initialDetail} from '../src/dettagli.js'
import {groupKeys,planHandles,batches,groupDrag} from '../src/gruppi-prese.js'
import {dragPlacement,gripSource} from '../src/trascina-prese.js'
import {anchors,effectiveHandle} from '../src/posizione-prese.js'
import {handleParts} from '../src/maniglie.js'
import {setRecess,recessDefaults,gripJobs} from '../src/prese.js'
import {detailSVG,detailPages,profileRows} from '../src/tavola-dettagli.js'

const unit=q=>({q,index:0,y:0,id:'',model:design(q)})
const panel=(u,id='A2.1')=>u.model.parts.find(v=>v.id===id)
const grip=(u,id)=>gripSource(u,panel(u,id))
const both=new Set(['0/A2.1','0/A2.2'])
const apply=(u,d,keys=new Set(d.keys))=>planHandles([u],keys,d.s,d.a)[0]

test('Trascinamento delle varianti su anta, bordo, vertice e fuga senza perdere il profilo',()=>{
  const base=unit(hardwareExample())
  for(const t of Object.values(types).filter(t=>t.group===0)){
    const [u]=planHandles([base],both,initialDetail(t.id,''),anchors())
    const source=grip(u),move=dragPlacement(source,-18,-26)
    const result=apply(u,move,both)
    assert.equal(result.q.details[0].id,t.id)
    assert.equal(result.model.detailIssue,undefined,t.id)
    const placed=grip(result)
    if(t.id==='corner')assert.equal(placed.s.angle,'tr')
    else{
      assert.ok(Math.abs(placed.x-move.x)<.01,t.id+' X')
      assert.ok(Math.abs(placed.y-move.y)<.01,t.id+' Y')
    }
  }
})

test('Un trascinamento misura dalla costa più vicina e specchia su un’anta di larghezza diversa',()=>{
  const [u]=planHandles([unit(hardwareExample())],both,initialDetail('knob',''),anchors())
  const g=grip(u),[w,h]=g.o.size
  const d=dragPlacement(g,-34.2,-42.2)
  assert.deepEqual([d.a.horizontal,d.a.vertical,d.a.dx,d.a.dy],['free','auto',119,107])
  const v=apply(u,d,both)
  assert.equal(grip(v).x,w-119)
  assert.equal(grip(v,'A2.2').x,119)
  const resized=effectiveHandle(v.q.details[0],{...g.o,size:[620,805,18]})
  assert.deepEqual([resized.x,resized.y],[501,698])
  const f=dragPlacement(g,96-g.x,140-g.y),rev=apply(u,f,both)
  assert.equal(f.a.horizontal,'hinge')
  assert.equal(grip(rev,'A2.2').x,w-96)
  assert.equal(grip(rev).y,140)
  const center=dragPlacement(g,w/2-g.x+1,h/2-g.y-1)
  assert.deepEqual([center.a.horizontal,center.a.vertical],['center','center'])
  assert.deepEqual([grip(u).x,grip(u).y],[w-85,h-65])
})

test('Su basi e pensili conserva le quote speculari e sposta i fori insieme alla maniglia',()=>{
  const units=assemble(kitchenExample()).units
  const doors=groupKeys(units,'doors',1050)
  const src=planHandles(units,doors,initialDetail('rod',''),anchors())
  const d=dragPlacement(grip(src[0],'A1.1'),-25,-35)
  const changed=planHandles(src,doors,d.s,d.a)
  for(const u of changed)for(const detail of u.q.details){
    const g=grip(u,detail.target),{o}=g
    assert.equal(g.x,o.hand==='sx'?o.size[0]-110:110)
    assert.equal(g.y,u.wall?100:u.index===2?1050-o.xyz[1]:o.size[1]-100)
    const holes=o.operations[0].solids.filter(v=>v.kind==='remove')
    assert.equal(holes.length,2)
    assert.equal((holes[0].loop[0][1]+holes[1].loop[0][1])/2,g.y)
    assert.ok(profileRows(u.model).length>2)
  }
  const upper=grip(changed[4],'A1.2')
  assert.equal(dragPlacement(upper,7,10).a.vertical,'auto')
  const single=apply(changed[4],dragPlacement(upper,18,12))
  assert.equal(grip(single,'A1.1').y,100)
  assert.equal(grip(single,'A1.2').y,112)
})

test('Presa condivisa trascinata dall’anta destra, senza separare la coppia',()=>{
  const q=hardwareExample()
  q.details=[initialDetail('circle','A2.1|A2.2')]
  const u=unit(q),g=grip(u,'A2.2')
  const d=dragPlacement(g,12,52)
  assert.deepEqual(d.keys,[...both])
  assert.equal(d.s.shift,12)
  const v=apply(u,d)
  assert.equal(grip(v).y,grip(v,'A2.2').y)
  assert.equal(v.q.details.length,1)
  assert.throws(()=>apply(u,d,new Set(['0/A2.2'])),/entrambe/)
  assert.ok(dragPlacement(g,3000,0).s.shift<36)
  assert.equal(q.details[0].shift,0)
})

test('Cambio di vertice, di costa e limite della maniglia applicata',()=>{
  const setup=id=>planHandles([unit(hardwareExample())],both,initialDetail(id,''),anchors())[0]
  const u=setup('corner')
  const v=apply(u,dragPlacement(grip(u),-400,-700),both)
  assert.deepEqual(v.added.map(d=>d.angle),['bl','br'])
  const e=setup('profile')
  const edge=dragPlacement(grip(e),35,-750)
  assert.equal(grip(apply(e,edge)).s.side,'bottom')
  const bar=setup('bridge')
  const g=grip(bar),d=dragPlacement(g,500,500)
  assert.equal(d.a.dx,g.s.length/2)
  assert.equal(d.a.dy,g.s.height/2)
})

test('Profili di base riposizionabili senza aggiungere forature né cambiare utensili',()=>{
  for(const type of ['bar','knob','edge','round','slot','pocket','tray','lip']){
    const q=hardwareExample()
    const hardware=['bar','knob','edge'].includes(type)
    if(hardware)q.handle=type
    else setRecess(q,recessDefaults(type))
    const u=unit(q),g=grip(u)
    const v=apply(u,dragPlacement(g,-11,48))
    const loaded=unit(readProject(JSON.parse(JSON.stringify(v.q))))
    const o=panel(loaded)
    assert.equal(loaded.model.detailIssue,undefined,type)
    if(hardware){
      assert.equal(o.handle,type)
      assert.equal(o.operations[0].solids.length,0)
      assert.match(o.operations[0].note,/dima/)
      assert.doesNotMatch(detailSVG(o,detailPages(o)[0]),/NaN|Infinity/)
      assert.equal(handleParts(o).at(-1).xyz[1],handleParts(g.o).at(-1).xyz[1]+48)
    }else{
      assert.equal(o.recess.type,type)
      assert.deepEqual(gripJobs(o.recess),gripJobs(g.o.recess))
      assert.equal(o.recess.y,g.o.recess.y+(type==='lip'?0:48))
    }
    assert.equal(panel(loaded,'A2.2').handlePose,undefined)
  }
})

test('L’asola del cassetto e quella del controfrontale restano allineate in officina',()=>{
  const q=hardwareExample()
  setRecess(q,recessDefaults('slot'))
  const u=unit(q),g=grip(u,'CF1.1')
  const {model}=apply(u,dragPlacement(g,-48,-15))
  const o=model.parts.find(o=>o.id===g.o.id)
  const inner=model.parts.find(v=>v.drawer===o.drawer&&v.role==='drawerInner')
  assert.equal(o.xyz[0]+o.recess.x,inner.xyz[0]+inner.recess.x)
  assert.equal(o.xyz[1]+o.recess.y,inner.xyz[1]+inner.recess.y)
  assert.equal(o.recess.x,Math.round(g.o.recess.x-48))
})

test('Solo posizione conserva varianti e forature distinte anche riaprendo il gruppo',()=>{
  const q=hardwareExample()
  q.handle='bar'
  q.details=[initialDetail('knob','A2.1')]
  const u=unit(q),g=grip(u),d=dragPlacement(g,108,231)
  const [v]=planHandles([u],both,d.s,d.a,0,true)
  const reopened=unit(readProject(JSON.parse(JSON.stringify(v.q))))
  const batch=batches([reopened]).get(1)
  assert.ok(batch.mixed)
  assert.deepEqual(batch.keys,both)
  const [a,b]=['A2.1','A2.2'].map(id=>grip(reopened,id))
  assert.equal(a.x,b.o.size[0]-b.x)
  assert.equal(a.y,b.y)
  assert.equal(a.s.id,'knob')
  assert.equal(b.s.original,'bar')
  assert.equal(b.o.operations[0].solids.length,0)
  assert.equal(a.o.operations[0].solids.filter(o=>o.kind==='remove').length,1)
  q.details.push(initialDetail('corner','A2.2'))
  assert.throws(()=>planHandles([unit(q)],both,d.s,d.a,0,true),/centro X\/Y/)
})

test('Il gruppo temporaneo si muove dal punto iniziale e lascia intatto il gruppo escluso',()=>{
  const units=assemble(kitchenExample()).units
  const doors=groupKeys(units,'doors',1050)
  const saved=planHandles(units,doors,initialDetail('knob',''),anchors())
  const snapshot=jsonSafe(saved)
  const keys=new Set(['0/A1.1','1/A1.2','3/A1.1'])
  const drag=groupDrag(saved,keys),g=grip(saved[1],'A1.2')
  const a=drag(dragPlacement(g,10,-10)),b=drag(dragPlacement(g,25,-20))
  assert.equal(grip(a[0],'A1.1').s.anchor.dx,95)
  assert.equal(grip(b[0],'A1.1').s.anchor.dx,110)
  assert.equal(grip(b[2],'A1.1').y,85)
  assert.equal(grip(b[1],'A1.1').s.anchor.batch,1)
  assert.equal(grip(b[1],'A1.2').s.anchor.batch,2)
  assert.deepEqual(jsonSafe(saved),snapshot)
  assert.equal(groupDrag(saved,doors)(dragPlacement(g,25,-20))[0].added[0].anchor.batch,1)
  assert.throws(()=>groupDrag(saved,new Set([...keys,'2/INCOMPATIBILE'])),/selezione/)
  function jsonSafe(rows){return JSON.stringify(rows.map(u=>u.q))}
})

test('Un errore su un solo frontale non applica pose parziali e si può tornare a una quota valida',()=>{
  const u=unit({...hardwareExample(),handle:'knob'}),source=grip(u)
  const drag=groupDrag([u],new Set(['0/A2.1','0/CF1.3']))
  assert.throws(()=>drag(dragPlacement(source,-96,80)),/CF1.3.*mm/)
  assert.equal(u.q.details,undefined)
  const [v]=drag(dragPlacement(source,-96,310))
  assert.equal(v.added.length,2)
  assert.equal(grip(v,'CF1.3').s.anchor.dy,68)
  assert.equal(v.model.detailIssue,undefined)
})

test('Le coppie spostate condividono la fuga, conservano le dimensioni e restano una lavorazione per modulo',()=>{
  const units=assemble(kitchenExample()).units
  const keys=new Set(['1/A1.1','1/A1.2','4/A1.1','4/A1.2'])
  const pairs=planHandles(units,keys,initialDetail('circle',''),anchors())
  pairs[1].q.details[0].diam=82
  const g=grip(pairs[0],'A1.2')
  const changed=groupDrag(pairs,keys)(dragPlacement(g,8,-30))
  assert.deepEqual(changed.map(v=>v.added.length),[1,1])
  assert.deepEqual(changed.map(v=>v.added[0].shift),[8,8])
  assert.deepEqual(changed.map(v=>v.added[0].diam),[72,82])
  assert.equal(grip(changed[0],'A1.1').y+grip(changed[1],'A1.1').y,716)
})
