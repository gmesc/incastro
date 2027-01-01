import assert from 'node:assert/strict'
import test from 'node:test'
import {design,readProject} from '../src/mobile.js'
import {newProject} from './storico.js'
import {generateModule,readKitchen,newKitchen} from '../src/cucina.js'
import {placeHardware} from '../src/scelta-ferramenta.js'
import {coverRows,changeCover,resizedCovers} from '../src/frontali-cassetti.js'
import {assignSpace} from '../src/scelta-spazi.js'
import {frontZones} from '../src/spazi.js'
import {frontDefaults} from '../src/posa.js'
import {openings,motions,interpolateOpenings} from '../src/ferramenta3d.js'
import {motionOptions,simulate} from '../src/collisioni.js'
import {assemblyGuide} from '../src/percorso.js'
import {previewContext} from '../src/strumenti.js'
import {profileTemplate,articleWithProfile} from '../src/inventario-ferramenta.js'

function stack(covers,hidden=false){
  const p=newProject(1)
  p.bays=[{n:0,doors:0,levels:[]}]
  Object.assign(p,{w:600,h:970,d:570,base:80,handle:'bar'})
  const article=articleWithProfile(null,{name:'Guida',price:15,unit:'1 coppia'},profileTemplate('guide',hidden))
  return placeHardware(p,0,[0],{front:'drawers',count:4,covers,article})
}
const visible=m=>m.parts.filter(o=>o.role==='drawerFace')
test('Un frontale alto copre solo i cassetti scelti, senza togliere le casse e le guide',()=>{
  for(const hidden of [false,true]){
    const p=stack([[0,2]],hidden),m=design(p)
    const plain=design(stack([],hidden))
    assert.equal(p.fittings[0].qty,4)
    assert.equal(m.drawers.length,4)
    assert.equal(m.slides.length,8)
    assert.equal(m.parts.length,plain.parts.length-2)
    assert.equal(m.parts.filter(o=>o.handle).length,2)
    assert.deepEqual(visible(m).map(o=>o.id),['CF1.1','CF1.4'])
    assert.equal(visible(m)[0].size[1],plain.drawers.slice(0,3).reduce((v,d)=>v+d.faceH,0)+2*p.gap)
    assert.equal(visible(m)[1].xyz[1],visible(plain)[3].xyz[1])
    assert.equal(m.drawers[1].coveredBy,'CF1.1')
    assert.equal(m.drawers[1].face,'CI1.2')
    assert.ok(m.drawers[1].frontZ<m.drawers[0].frontZ)
    assert.equal(m.drawers[1].frontZ,-p.gap)
    assert.equal(m.drawers[2].faceH,0)
    assert.deepEqual(m.hardwareIssues,[])
    assert.equal(m.holes.length,plain.holes.length)
    const copy=readProject(JSON.parse(JSON.stringify(p)))
    assert.deepEqual(copy.bays[0].drawers.covers,[[0,2]])
    const steps=assemblyGuide(previewContext(copy))
    assert.deepEqual(steps.flatMap(s=>s.ids).sort(),m.parts.map(o=>o.id).sort())
    assert.ok(steps.some(s=>s.text.includes('CF1.1')&&s.ids.includes('CI1.2')))
  }
})
test('Quando seleziono il cassetto interno si apre prima il portante. Gli altri interni restano chiusi',()=>{
  const m=design(stack([[0,2]]))
  assert.deepEqual(motionOptions(m).map(o=>o.id),['CF1.1','CI1.2','CI1.3','CF1.4'])
  const a=openings(m,1,'CF1.1')
  assert.deepEqual([...a.values()],[1,0,0,0])
  assert.deepEqual([...openings(m,1).values()],[1,0,0,1])
  assert.deepEqual([...openings(m,.25,'CI1.2').values()],[.5,0,0,0])
  assert.deepEqual([...openings(m,.75,'CS1.2').values()],[1,.5,0,0])
  assert.deepEqual([...openings(m,1,'CB1.3').values()],[1,0,1,0])
  const tr=motions(m,.75,'CI1.3')
  assert.equal(tr.get('CR1.3').elements[14],m.drawers[2].travel/2)
  assert.equal(tr.get('CF1.1').elements[14],m.drawers[0].travel)
  for(const opts of [{},{selected:'CI1.3'},{individual:true}])
    assert.deepEqual(simulate(m,{...opts,steps:30}).hits.filter(h=>h.collision),[])
})
test('Due frontali alti separati, controlli degli intervalli e riduzione del numero di casse',()=>{
  const p=stack([[0,1],[2,3]])
  assert.deepEqual(coverRows(4,p.bays[0].drawers.covers),[[0,1],[2,3]])
  assert.deepEqual(changeCover(4,[[0,1],[2,3]],0,3),[[0,2]])
  assert.deepEqual(visible(design(p)).map(o=>o.id),['CF1.1','CF1.3'])
  assert.deepEqual(resizedCovers({covers:[[0,2]]},2),[[0,1]])
  for(const invalid of [[[0,1],[1,2]],[[1,1]],[[0,4]],[[-1,2]],[[2,1]],[[0,1.4]],'errato']){
    const broken=structuredClone(p)
    broken.bays[0].drawers.covers=invalid
    assert.throws(()=>readProject(broken))
  }
  const smaller=assignSpace(p,0,0,'drawers',3)
  assert.deepEqual(smaller.bays[0].drawers.covers,[[0,1]])
})
test('Le scelte di un solo gruppo sopravvivono alla posa in un altro spazio e al montaggio di più moduli',()=>{
  const p=newProject(1)
  Object.assign(p,{h:1760,d:560})
  p.bays=[{n:1,levels:[],doors:0}]
  const a=placeHardware(p,0,[1],{front:'drawers',count:3,covers:[[1,2]]})
  const b=placeHardware(a,0,[0],{front:'drawers',count:2,covers:[]})
  assert.deepEqual(frontZones(readProject(b).bays[0]).map(z=>z.covers),[undefined,[[1,2]]])
  assert.equal(visible(design(b)).length,4)
  const kitchen=newKitchen()
  const unit=generateModule('drawers')
  kitchen.modules[0]=unit
  unit.q=placeHardware(unit.q,0,[0],{front:'drawers',count:3,covers:[[0,1]]})
  const m=previewContext(readKitchen(kitchen)).model
  const inner=m.drawers.find(d=>d.coveredBy)
  assert.equal(inner.coveredBy,'M01-CF1.1')
  assert.equal(openings(m,1,inner.face).get('M01-CF1.1'),1)
})

test('Corsa a due tempi reversibile e passaggio tra interni con il portante aperto',()=>{
  const m=design(stack([[0,2]]))
  const off=openings(m,0),first=openings(m,1,'CI1.2'),second=openings(m,1,'CI1.3')
  const at=(start,end,t)=>[...interpolateOpenings(m,start,end,t).values()]
  assert.deepEqual(at(off,first,.25),[.5,0,0,0])
  assert.deepEqual(at(off,first,.75),[1,.5,0,0])
  assert.deepEqual(at(first,off,.25),[1,.5,0,0])
  assert.deepEqual(at(first,off,.75),[.5,0,0,0])
  assert.deepEqual(at(first,second,.25),[1,.5,0,0])
  assert.deepEqual(at(first,second,.5),[1,0,0,0])
  assert.deepEqual(at(first,second,.75),[1,0,.5,0])
  const partial=openings(m,.25,'CI1.2')
  assert.deepEqual(at(first,partial,.5),[1,.25,0,0])
})
// Ciascuna delle sette linee fra otto cassetti può essere una fuga o
// stare dietro il frontale. Confrontiamo le partizioni con la pila intera.
test('Ogni gruppo conserva i limiti esterni della pila, anche a filo e con altezze diverse',()=>{
  const base=stack([],true),b=base.bays[0]
  Object.assign(b.drawers,{count:8,heights:[116,90,104]})
  const count=b.drawers.count
  b.fronts={...frontDefaults(),drawer:'inset',between:3}
  const reference=design(base).drawers
  for(let mask=0;mask<1<<(count-1);mask++){
    const q=structuredClone(base),covers=[]
    for(let first=0,j=0;j<count;j++){
      if(mask&(1<<j))continue
      if(first!==j)covers.push([first,j])
      first=j+1
    }
    q.bays[0].drawers.covers=covers
    const saved=readProject(q),m=design(saved)
    assert.equal(saved.fittings[0].qty,count)
    assert.equal(m.slides.length,count*2)
    assert.deepEqual(m.hardwareIssues,[])
    for(const [first,last] of coverRows(count,covers)){
      const d=m.drawers[first],top=reference[last]
      assert.equal(d.from,reference[first].from)
      assert.ok(Math.abs(d.from+d.faceH-top.from-top.faceH)<1e-7)
      for(const internal of m.drawers.slice(first+1,last+1)){
        assert.equal(internal.frontZ,d.frontZ-b.fronts.between)
        assert.equal(internal.coveredBy,d.face)
        assert.equal(internal.face,internal.inner)
      }
    }
  }
})
