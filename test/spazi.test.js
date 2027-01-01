import test from 'node:test'
import assert from 'node:assert/strict'
import {readProject,design} from '../src/mobile.js'
import {newProject} from './storico.js'
import {drawerDefaults,hingeDefaults,concealedDefaults} from '../src/ferramenta.js'
import {assignSpace,drawerLimit,mixedExample} from '../src/scelta-spazi.js'
import {handleList} from '../src/maniglie.js'
import {editBay} from '../src/frontali.js'
import {frontDefaults} from '../src/posa.js'
import {motions} from '../src/ferramenta3d.js'
import {Vector3} from 'three'
import {handleParts} from '../src/maniglie.js'
import {montaggio} from '../src/montaggio.js'

function sample(){
  const p=newProject(4)
  Object.assign(p,{w:600,h:1000,d:430,base:60})
  p.bays=[{n:2,levels:[200,520],doors:2,hinge:hingeDefaults(),drawers:{...drawerDefaults(),count:2},
    zones:[{first:1,last:1,count:2,heights:[]},{first:2,last:2,doors:2}]}]
  return p
}
test('Spazio sopra il primo ripiano con due cassetti, doppia anta sopra il secondo e fondo libero',()=>{
  const q=readProject(JSON.parse(JSON.stringify(sample())))
  const m=design(q)
  const faces=m.parts.filter(o=>o.role==='drawerFace'),doors=m.parts.filter(o=>o.role==='door')
  assert.deepEqual(faces.map(o=>[o.xyz[1],o.size[1]]),[[291,158],[451,158]])
  assert.deepEqual(doors.map(o=>[o.xyz[1],o.size[1]]),[[611,387],[611,387]])
  assert.deepEqual(m.hardwareIssues,[])
  assert.equal(m.hinges.length,4)
  assert.equal(m.slides.length,4)
  assert.equal(m.drawers.length,2)
  assert.ok(m.slides.every(o=>o.y>300&&o.y<600))
  assert.equal(new Set(m.parts.map(o=>o.id)).size,m.parts.length)
})

test('Il limite valuta la guida e i giochi nella luce del piano, anche a filo, senza eliminare altri frontali',()=>{
  const p=sample()
  assert.equal(drawerLimit(p,0,1),3)
  const q=assignSpace(p,0,1,'drawers',8)
  const m=design(q)
  assert.equal(m.drawers.length,3)
  assert.equal(p.bays[0].drawers.count,2)
  assert.deepEqual(m.hardwareIssues,[])
  assert.equal(m.hinges.length,4)
  q.bays[0].fronts={...frontDefaults(),door:'inset',drawer:'inset'}
  assert.equal(drawerLimit(q,0,0),2)
  const r=assignSpace(q,0,0,'drawers',8)
  const n=design(readProject(r))
  assert.equal(n.drawers.length,5)
  assert.deepEqual(n.hardwareIssues,[])
  assert.deepEqual(n.parts.filter(o=>o.role==='shelf').map(o=>o.size[2]),[430,430])
  assert.ok(n.parts.filter(o=>o.role==='drawerFace'||o.role==='door').every(o=>o.inset))
  assert.deepEqual(n.parts.filter(o=>o.role==='drawerFace').map(o=>o.id),['CF1.1','CF1.2','CF1.11','CF1.12','CF1.13'])
  assert.equal(design(assignSpace(r,0,1,'open')).drawers.length,2)
  assert.equal(design(assignSpace(r,0,2,'single')).hinges.length,2)
  const small=sample()
  small.bays[0].levels=[85,520]
  assert.equal(drawerLimit(small,0,0),0)
  assert.throws(()=>assignSpace(small,0,0,'drawers',1),/gioc|spazio|Spazio|luce/)
})

test('Un cassetto divide l’anta continua solo ai due bordi interessati e mantiene il rientro dei ripiani coperti',()=>{
  const p=newProject(3)
  p.bays[0].fronts={...frontDefaults(),door:'inset'}
  const next=assignSpace(p,0,1,'drawers',2),b=next.bays[0],m=design(readProject(next))
  assert.deepEqual(b.zones,[{first:0,last:0,doors:1},{first:1,last:1,count:2,heights:[]},{first:2,last:4,doors:1}])
  assert.deepEqual(m.parts.filter(o=>o.role==='shelf').map(o=>m.innerD-o.size[2]),[0,0,22,22])
  assert.deepEqual(m.parts.filter(o=>o.role==='door').map(o=>o.space),[0,2])
  assert.deepEqual(m.hardwareIssues,[])
  assert.equal(p.bays[0].zones,undefined)
  const copy=readProject(next)
  copy.bays[0].zones[1].heights.push(100)
  assert.deepEqual(b.zones[1].heights,[])
})

test('Gli spazi sovrapposti, mancanti o incompatibili con il profilo vengono rifiutati prima del disegno',()=>{
  for(const patch of [{first:1},{first:2,last:3},{doors:0},{doors:3},{count:4},{heights:[90]}]){
    const p=sample()
    Object.assign(p.bays[0].zones[1],patch)
    assert.throws(()=>readProject(p))
  }
  const p=sample()
  p.bays[0].drawers.count=3
  assert.throws(()=>readProject(p),/spazi/)
})

test('Limite per le guide a scomparsa con gioco sotto, fondo rialzato e ganci',()=>{
  const p=sample(),r=p.bays[0].drawers
  r.concealed=concealedDefaults()
  const max=drawerLimit(p,0,1)
  assert.ok(max>1&&max<8)
  const m=design(assignSpace(p,0,1,'drawers',8))
  assert.equal(m.drawers.length,max)
  assert.deepEqual(m.hardwareIssues,[])
  r.concealed.notchW=1
  assert.equal(drawerLimit(p,0,1),0)
})

test('La madia a spazi misti riaperta conserva ferramenta, maniglie e traversi senza interferenze di foratura',()=>{
  const p=readProject(JSON.parse(JSON.stringify(mixedExample()))),m=design(p)
  assert.equal(m.parts.length,44)
  assert.equal(m.parts.filter(o=>o.innerRail).length,1)
  assert.equal(m.parts.filter(o=>o.support).length,4)
  assert.equal(m.drawers.length,3)
  assert.equal(m.hinges.length,8)
  assert.equal(m.holes.length,64)
  assert.equal(handleList(m)[0].ids.length,7)
  assert.deepEqual([...m.issues,...m.hardwareIssues],[])
})

test('Un cambio di maniglia sulla cassettiera bassa di un progetto preesistente conserva gli ID delle ante e dei loro accessori',()=>{
  const p=newProject(3),b=p.bays[0]
  b.n=1
  b.drawers=drawerDefaults()
  const fields={stack:'full',doors:'0',frontT:'0',gap:'2',runner:'side',handle:'knob'}
  for(const [key,v] of Object.entries(b.drawers))fields['r.'+key]=String(v)
  const q=editBay(p,0,key=>fields[key],0)
  assert.deepEqual(design(q).parts.map(o=>o.id),design(p).parts.map(o=>o.id))
  assert.equal(q.handle,'knob')
})

test('Due ante singole nello stesso vano con aperture opposte conservano giochi, cerniere, fori, maniglie e rotazione',()=>{
  const p=assignSpace(newProject(3),0,0,'single')
  p.handle='bar'
  const b=p.bays[0]
  b.zones[1].hand='dx'
  b.fronts={...frontDefaults(),door:'inset',hingeGap:4,sideGap:2}
  const q=readProject(JSON.parse(JSON.stringify(p))),m=design(q)
  const doors=m.parts.filter(o=>o.role==='door')
  assert.deepEqual(doors.map(o=>o.hand),['sx','dx'])
  assert.deepEqual(m.hardwareIssues,[])
  const matrices=motions(m,.7)
  const {x,width}=m.openings[0]
  for(const [index,o] of doors.entries()){
    const right=!!index,wall=right?'F2':'F1'
    assert.equal(o.pivot,right?x+width-4:x+4)
    assert.ok(m.hinges.filter(h=>h.door===o.id).every(h=>h.wall===wall))
    assert.equal(m.holes.filter(h=>h.kind==='plate'&&h.part===wall).length,4)
    const center=o.xyz[0]+o.size[0]/2
    assert.equal(handleParts(o)[0].xyz[0]<center,right)
    const pivot=new Vector3(o.pivot,0,0),matrix=matrices.get(o.id)
    assert.ok(pivot.distanceTo(pivot.clone().applyMatrix4(matrix))<1e-6)
    assert.ok(new Vector3(center,0,0).applyMatrix4(matrix).z>0)
  }
  assert.match(montaggio(q,m).find(s=>s.title==='Allinea le ante').text,/destra.+A1\.11/)
  b.zones[1].hand='alto'
  assert.throws(()=>readProject(p),/apertura|cernier/)
})

test('Editor · il verso dell’anta può cambiare senza aggiungere fori o suddividere un frontale continuo',()=>{
  const p=newProject(3)
  const flip=(q,space,hand)=>{
    const fields={stack:'none',doors:'1',hinges:'no','h.hand':hand,frontT:'0',gap:'2'}
    return readProject(editBay(q,0,key=>fields[key],space))
  }
  const doors=q=>design(q).parts.filter(o=>o.role==='door').map(o=>o.hand)
  const q=flip(p,2,'dx')
  assert.deepEqual(doors(q),['dx'])
  assert.equal(design(q).holes.length,0)
  const r=assignSpace(q,0,1,'drawers',1)
  assert.deepEqual(doors(r),['dx','dx'])
  const s=flip(r,3,'sx')
  assert.deepEqual(doors(s),['dx','sx'])
  assert.equal(s.bays[0].hinge,undefined)
  assert.deepEqual(doors(flip(s,2,'dx')),['dx','dx'])
  assert.equal(design(flip(s,2,'dx')).drawers.length,1)
  assert.deepEqual(doors(p),['sx'])
})
