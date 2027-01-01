import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {hardwareExample,insetExample,design,readProject,round,fmt,stockOf} from '../src/mobile.js'
import {newProject} from './storico.js'
import {drawerDefaults,hingeDefaults,hardwareRows} from '../src/ferramenta.js'
import {frontDefaults,projection} from '../src/posa.js'
import {specDefaults} from '../src/compatibilita.js'
import {motions} from '../src/ferramenta3d.js'
import {genericCatalog,importCatalog} from '../src/catalogo.js'
import {sectionStops} from '../src/sezione.js'
import {plan} from '../src/tagli.js'
import {book} from '../src/stampa.js'
import {mortiseRows} from '../src/scheda.js'
import {drawingBook,pageSVG} from '../src/tavole.js'
import {strips} from '../src/riscontri.js'
import {newKitchen,assemble,configure,shellOf,readKitchen} from '../src/cucina.js'

const get=(m,id)=>m.parts.find(o=>o.id===id)
const end=(o,k)=>round(o.xyz[k]+o.size[k])
const clean=m=>{assert.deepEqual(m.issues,[]);assert.deepEqual(m.hardwareIssues,[])}
function pensile(){
  const p=newProject(2),b=p.bays[0]
  p.d=520;p.frontT=18
  b.fronts={...frontDefaults(),door:'inset',hingeGap:3,sideGap:4,topGap:5,bottomGap:6,between:2.5,shelfGap:3}
  b.hinge={...hingeDefaults(),spec:{...specDefaults('hinge'),mount:'inset',insetShift:-2.5}}
  return p
}

test('Posa · i file precedenti mantengono i frontali esterni e tutti i centri',()=>{
  const p=hardwareExample(),legacy=design(p)
  assert.equal(projection(p),19)
  for(const b of p.bays)b.fronts=frontDefaults()
  assert.deepEqual(design(readProject(p)),legacy)
  assert.equal(get(legacy,'CF1.1').xyz[2],0)
  assert.equal(end(get(legacy,'A2.1'),2),19)
  assert.equal(legacy.D,491)
})

test('Posa · ante doppie nella luce, basette arretrate e tazze riferite alla costa',()=>{
  const p=pensile(),m=design(p)
  clean(m)
  assert.equal(projection(p),0)
  assert.equal(m.D,514)
  const left=get(m,'A1.1'),right=get(m,'A1.2')
  assert.deepEqual(left.xyz,[23,26,-18])
  assert.deepEqual(left.size,[375.75,669,18])
  assert.equal(end(right,0),777)
  assert.equal(right.xyz[0]-end(left,0),2.5)
  assert.equal(end(right,2),0)
  assert.ok(m.holes.filter(h=>h.kind==='plate').every(h=>h.u===52.5))
  assert.ok(m.holes.filter(h=>h.kind==='cup').every(h=>h.point[2]===-18&&h.u===21.5))
  assert.ok(sectionStops(m).some(s=>s.at===12&&s.name.includes('Tazza')))
  const moves=motions(m,1)
  for(const x of [23,777]){
    const o=x===23?left:right
    const axis=new Vector3(x,0,0)
    assert.ok(axis.clone().applyMatrix4(moves.get(o.id)).distanceTo(axis)<1e-6)
  }
  assert.deepEqual(readProject(JSON.parse(JSON.stringify(p))),p)
})

test('Posa · la fuga lato cerniera segue la mano, anche con fuga libera diversa',()=>{
  const p=pensile(),b=p.bays[0]
  b.doors=1
  for(const hand of ['sx','dx']){
    b.hinge.hand=hand
    const m=design(p),o=get(m,'A1.1')
    clean(m)
    assert.equal(o.xyz[0],hand==='sx'?23:24)
    assert.equal(o.size[0],753)
    assert.equal(m.hinges[0].overlay,-3)
  }
  b.hinge.spec.minGap=3.1
  assert.equal(design(p).compatibility.find(r=>r.title==='Fuga').state,'warn')
  b.fronts.hingeGap=0
  assert.equal(design(p).compatibility.find(r=>r.title==='Fuga').value,'2 mm')
})

test('Posa · i centri DOMINO combaciano su ripiani con fronti diversi, in tavola, CSV e riscontro',()=>{
  const p=pensile()
  p.w=1200;p.backMode='groove'
  p.bays.push({doors:1,n:1,levels:[]})
  const m=design(p)
  clean(m)
  assert.equal(projection(p),18)
  assert.equal(end(get(m,'R1.1'),2),-21)
  assert.equal(end(get(m,'R2.1'),2),0)
  const rows=m.joints.filter(j=>j.face==='D1')
  assert.equal(rows.length,2)
  const [a,b]=rows
  assert.ok(a.paired&&b.offset)
  for(const x of a.marks)for(const y of b.marks)assert.ok(round(Math.abs(x+21-y))>=b.shift)
  const pages=drawingBook(p,m),csv=mortiseRows(p,m)
  for(const pocket of m.mortises.filter(h=>m.joints[h.joint].edge==='R1.1')){
    const j=m.joints[pocket.joint],z=j.marks[pocket.index]+(pocket.face?21:0)
    assert.equal(round(pocket.point[2]+21+j.marks[pocket.index]),0)
    const row=pages.filter(pg=>pg.piece.id===pocket.part).flatMap(pg=>pg.lines).find(q=>q.joint===pocket.joint)
    assert.equal(row.centers[pocket.index].z,round(z))
    assert.equal(csv.find(r=>r[1]===pocket.id&&r[4]===pocket.part)[7],fmt(z))
    const strip=strips(p,m,get(m,pocket.part)).flatMap(q=>q.group).find(q=>q.joint===pocket.joint)
    assert.equal(strip.centers[pocket.index].z,round(z))
  }
})

test('Posa · cassetti a filo sotto il ripiano, ante indipendenti e guide laterali',()=>{
  for(const door of ['inset','overlay'])for(const drawer of ['inset','overlay']){
    const p=pensile(),b=p.bays[0]
    b.n=2;b.levels=[300,490]
    b.fronts={...b.fronts,door,drawer}
    b.drawers={...drawerDefaults(),count:2,caseHoles:[[37,0]],boxHoles:[[32,0]]}
    b.hinge.spec.mount=door
    const m=design(p),f=get(m,'CF1.1'),a=get(m,'A1.1'),divider=get(m,'R1.1'),z=drawer==='inset'?18:0
    clean(m)
    assert.equal(end(divider,2),0)
    assert.equal(end(get(m,'R1.2'),2),door==='inset'?-21:0)
    assert.equal(a.xyz[1],door==='inset'?346:331)
    assert.equal(end(get(m,'CF1.2'),1),z?315:329)
    assert.equal(f.xyz[0],z?24:2)
    assert.equal(f.xyz[1],z?26:2)
    assert.equal(f.size[0],z?752:796)
    assert.equal(f.xyz[2],z?-z:0)
    assert.equal(end(get(m,'CI1.1'),2),f.xyz[2])
    assert.equal(m.drawers[0].boxD,m.innerD-z-10)
    assert.equal(m.holes.find(q=>q.kind==='case').u,37+z)
    assert.equal(m.holes.find(q=>q.kind==='box').u,32)
  }
})

test('Posa · scassi, ganci, clip e guide a scomparsa seguono il retro del frontale',()=>{
  const p=insetExample(),m=design(p)
  clean(m)
  assert.equal(m.holes.length,56)
  assert.equal(m.notches.length,6)
  assert.equal(m.parts.length,31)
  assert.equal(m.slides[0].z,-19)
  assert.equal(get(m,'CF1.1').size[0],525)
  assert.equal(m.holes.find(q=>q.kind==='case').u,m.drawers[0].caseCenters[0][0]+19)
  assert.equal(m.slides[0].hidden.hook[2],get(m,'CR1.1').xyz[2])
  for(const h of m.holes.filter(q=>q.kind==='clip'))assert.equal(h.v,round(end(get(m,h.part),2)-h.point[2]))
  assert.equal(hardwareRows(m).length,63)
  const layout=plan(m.parts,stockOf(p))
  assert.deepEqual(layout.unplaced,[])
  const printed=book(p,m,layout)
  assert.match(printed,/a filo/)
  assert.doesNotMatch(printed,/data-profile="(A2|CF1)/)
  assert.match(printed,/C 50.*<br>F 71/)
  for(const page of drawingBook(p,m))assert.doesNotMatch(pageSVG(page),/NaN|undefined|Infinity/)
  p.bays[0].drawers.caseHoles=[[37,0],[197,0],[389,0]]
  const conflict=design(p)
  assert.match(conflict.hardwareIssues.join(' '),/DOMINO/)
  assert.deepEqual(conflict.holes,[])
  assert.deepEqual(conflict.notches,[])
})

test('Posa · la compatibilità distingue guida, fuga del frontale e gioco della cassa',()=>{
  const p=insetExample(),r=p.bays[0].drawers
  r.spec.minReveal=3
  const m=design(p),check=k=>m.compatibility.find(q=>q.title===k)
  assert.equal(check('Fuga laterale frontale').state,'warn')
  assert.equal(check('Gioco laterale').value,'6 mm')
  r.spec.mount='overlay'
  const bad=design(p)
  assert.match(bad.hardwareIssues.join(' '),/Posa/)
  assert.deepEqual(bad.notches,[])
  assert.ok(!get(bad,'CR1.1').notches)
  delete r.spec
  const generic=design(p)
  assert.match(generic.hardwareWarnings.join(' '),/Verifica la ferramenta/)
  clean(generic)
  const h=p.bays[1].hinge
  h.spec.insetShift=-32
  assert.match(design(p).hardwareIssues.join(' '),/basetta invade/)
  h.spec.plateFront=4
  clean(design(p))
  h.spec.plateFront=6
  assert.match(design(p).hardwareIssues.join(' '),/basetta invade/)
})

test('Posa · catalogo interno, limiti dei parametri e profondità insufficiente',()=>{
  const entries=importCatalog(genericCatalog(true)).list
  assert.equal(entries.length,3)
  assert.ok(entries.every(q=>q.spec.mount==='inset'))
  for(const change of [b=>b.fronts.door='x',b=>b.fronts.topGap=-2,b=>b.fronts.shelfGap=1000,
    b=>b.hinge.spec.mount='x',b=>b.hinge.spec.insetShift=102]){
    const p=pensile()
    change(p.bays[0])
    assert.throws(()=>readProject(p))
  }
  const p=hardwareExample()
  p.bays[0].fronts={...frontDefaults(),drawer:'inset'}
  assert.throws(()=>design(p),/profondità del cassetto/)
})

test('Posa · i riferimenti della cucina distinguono la profondità della cassa da quella esterna',()=>{
  const k=newKitchen(),entry=k.modules[0],q=entry.q
  q.bays[0].fronts={...frontDefaults(),door:'inset'}
  q.bays[0].hinge=hingeDefaults()
  k.modules[0]=configure(entry,{d:560},'shell')
  assert.equal(shellOf(k.modules[0].q).d,560)
  assert.equal(k.modules[0].q.d,560)
  const m=assemble(readKitchen(k)).model
  const door=m.parts.find(o=>o.role==='door')
  assert.equal(end(door,2),0)
  assert.equal(m.hinges[0].cup[2],-18)
  assert.equal(m.holes.find(o=>o.kind==='plate').u,55)
})
