import test from 'node:test'
import assert from 'node:assert/strict'
import {readProject,design,widthsOf,levelsOf,resizeShelves,resizeWidths} from '../src/mobile.js'
import {newProject} from './storico.js'
import {spaceChoices} from '../src/scelta-spazi.js'
import {supportCenters} from '../src/rinforzi.js'
import {shelfCheck} from '../src/verifiche.js'
import {frontZones} from '../src/spazi.js'
import {hingeDefaults} from '../src/ferramenta.js'

const mixed=()=>{
  const p=Object.assign(newProject(),{w:1070,h:1060,base:60,d:530,dividerT:[30],supports:{mode:'dividers',count:1,centers:[]}})
  p.bays=[{n:2,levels:[],shelfT:[18,36],doors:1,zones:[0,1,2].map(first=>({first,last:first,doors:1}))},{n:0,levels:[],doors:1}]
  return p
}
const get=(m,id)=>m.parts.find(o=>o.id===id)
test('Spessori locali · 30 al divisorio, 18 e 36 ai ripiani, luci e fughe ricalcolate senza alterare la scocca',()=>{
  const q=readProject(mixed()),m=design(q)
  assert.deepEqual(widthsOf(q),[500,500])
  assert.deepEqual(levelsOf(q,q.bays[0]),[302,622])
  assert.deepEqual([get(m,'D1').xyz[0],get(m,'D1').t],[520,30])
  assert.deepEqual(supportCenters(q),[535])
  assert.deepEqual(m.openings.map(o=>o.x),[20,550])
  assert.equal(get(m,'R1.1').t,18)
  assert.equal(get(m,'R1.2').t,36)
  assert.equal(get(m,'F2').t,20)
  for(const [_,s] of spaceChoices(q,0,false))assert.match(s,/H 302 mm/)
  assert.deepEqual(m.parts.filter(o=>o.role==='door').map(o=>[...o.xyz.slice(0,2),...o.size.slice(0,2)]),[
    [2,62,532,328],[2,392,532,327],[2,721,532,337],[536,62,532,996]
  ])
  assert.deepEqual(shelfCheck(q,m).map(v=>v.part.t),[18,36])
  assert.deepEqual(m.issues,[])
  for(const j of m.joints.filter(j=>j.edge==='D1'||j.edge.startsWith('R'))){
    const edge=get(m,j.edge),face=get(m,j.face)
    assert.equal(j.profile.fromLow,edge.t/2)
    assert.ok(j.profile.faceDepth<=face.t-3)
    assert.equal(j.hi-j.lo,edge.t)
  }
  const copy=readProject(JSON.parse(JSON.stringify(q)))
  assert.deepEqual(design(copy).parts,m.parts)
  assert.throws(()=>readProject({...q,dividerT:[-1]}))
})

function wardrobe(){
  const p=Object.assign(newProject(),{name:'Armadio a ripiani passanti',w:1500,h:2240,base:80,d:610,t:20,backMode:'dominoInner',back:18})
  p.rows={levels:[300,1820],shelfT:[25,30],bands:[{count:3,widths:[380,620],dividerT:[20,40]},{count:1,widths:[]},{count:2,widths:[]}]}
  p.bays=Array.from({length:6},()=>({n:0,doors:0,levels:[]}))
  return p
}
test('Due ripiani passanti · 3 vani sotto, un vano appendiabiti alto 1495 mm e due vani in alto',()=>{
  const q=readProject(wardrobe()),m=design(q)
  assert.deepEqual(widthsOf(q),[380,620,400,1460,720,720])
  assert.deepEqual(m.openings.map(o=>[o.x,o.y,o.width,o.height]),[
    [20,100,380,300],[420,100,620,300],[1080,100,400,300],
    [20,425,1460,1495],[20,1950,720,270],[760,1950,720,270]])
  assert.deepEqual(m.parts.filter(o=>o.role==='shelf').map(o=>[o.xyz,o.size]),[
    [[20,400,-592],[1460,25,592]],[[20,1920,-592],[1460,30,592]]])
  assert.deepEqual(m.parts.filter(o=>o.role==='divider').map(o=>[o.xyz,o.size]),[
    [[400,100,-592],[20,300,592]],[[1040,100,-592],[40,300,592]],[[740,1950,-592],[20,270,592]]])
  assert.equal(m.issues.length,0,m.issues.join(' '))
  assert.deepEqual(m.joints.filter(j=>j.edge.startsWith('D')).map(j=>[j.edge,j.face]),[
    ['D1','R1.1'],['D1','B1'],['D2','R1.1'],['D2','B1'],['D5','C1'],['D5','R1.2']])
  assert.deepEqual(design(readProject(JSON.parse(JSON.stringify(q)))).parts,m.parts)
  assert.deepEqual(supportCenters({...q,supports:{mode:'dividers'}}),[410,1060])
})


import {assemblyGuide} from '../src/percorso.js'
import {previewContext} from '../src/strumenti.js'
import {loadPath} from '../src/appoggi.js'
import {montaggio} from '../src/montaggio.js'
import {drawerDefaults} from '../src/ferramenta.js'
test('I frontali seguono le singole file e si montano sui montanti locali. Un solo passaggio per ogni pezzo e giunto',()=>{
  for(const backMode of ['dominoInner','dominoOuter','groove','applied']){
    const p=wardrobe()
    p.backMode=backMode
    p.rows.loads=[40,15]
    p.bays[0].drawers={...drawerDefaults(),count:1}
    p.bays[1].doors=1;p.bays[1].hinge=hingeDefaults()
    p.bays[3].doors=2;p.bays[3].hinge=hingeDefaults()
    p.bays[5].doors=1;p.bays[5].hinge=hingeDefaults()
    const ctx=previewContext(p),m=ctx.model
    const door=get(m,'A4.1')
    assert.deepEqual(door.xyz,[2,413.5,0])
    assert.deepEqual(door.size,[747,1520.5,20])
    assert.equal(get(m,'CF1.1').size[1],329.5)
    assert.deepEqual(m.hinges.map(h=>h.wall),['D1','D1','F1','F1','F2','F2','D5','D5'])
    const steps=assemblyGuide(ctx)
    assert.deepEqual(steps.flatMap(s=>s.ids).sort(),m.parts.map(o=>o.id).sort())
    assert.equal(new Set(steps.flatMap(s=>s.joints)).size,m.joints.length)
    assert.ok(!steps.some(s=>s.title==='Altri componenti'))
    assert.match(montaggio(p,m).map(s=>s.text).join(' '),/ripiano passante/i)
    const support=loadPath(p,m)
    assert.equal(support.seats.find(s=>s.id==='D5').type,'shelf')
    assert.equal(support.seats.find(s=>s.id==='F2').shelves,2)
    assert.equal(support.seats.find(s=>s.id==='D1').shelves,0)
    assert.deepEqual(shelfCheck(p,m).map(r=>r.kg).sort(),[15,40])
  }
})


test('Passare da una fila di due vani a una di tre mantiene la fila successiva, i suoi acquisti e i suoi spessori',async()=>{
  const {startRows,resizeRows,resizeBand,moveBoard}=await import('../src/struttura.js')
  const q=newProject(3)
  Object.assign(q,{w:1500,h:2200,base:80,d:610})
  startRows(q,2)
  resizeBand(q,0,2)
  resizeBand(q,2,2)
  q.bays[3].doors=1
  q.bays[3].hinge=hingeDefaults()
  q.rows.bands[2].dividerT=[40]
  resizeBand(q,0,3)
  assert.equal(q.bays.length,6)
  assert.equal(q.bays[4].doors,1)
  moveBoard(q,'D5',600)
  moveBoard(q,'R1.2',1720)
  assert.deepEqual(widthsOf(q),[473.3,473.4,473.3,1460,600,820])
  assert.equal(get(design(readProject(q)),'R1.2').xyz[1],1820)
  resizeRows(q,3)
  assert.equal(q.bays.length,7)
  assert.equal(q.bays[4].doors,1)
  resizeRows(q,2)
  assert.deepEqual(q.rows.bands.map(o=>o.count),[3,1,2])
  assert.ok(design(q).parts.some(o=>o.id==='A5.1'))
  for(const patch of [{bands:[]},{levels:[1,2]},{levels:[10]},{shelfT:[0,75]},{bands:[{count:4,widths:[10]}]}])
    assert.throws(()=>readProject({...q,rows:{...q.rows,...patch}}))
})
