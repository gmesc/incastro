import test from 'node:test'
import assert from 'node:assert/strict'
import {design,dominoExample,round} from '../src/mobile.js'
import {newProject} from './storico.js'
import {faceCamera,profileCut,removeRect,sectionAt,sectionStops} from '../src/sezione.js'

const area=([x,y,X,Y])=>(X-x)*(Y-y)
const sum=boxes=>boxes.map(area).reduce((a,b)=>a+b,0)
const overlap=([x,y,X,Y],[a,b,A,B])=>Math.max(0,Math.min(X,A)-Math.max(x,a))*Math.max(0,Math.min(Y,B)-Math.max(y,b))
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' ≠ '+b)

test('Sottrazione delle impronte a cavallo dei bordi e nessun doppio riempimento',()=>{
  const a=[0,0,90,130]
  for(const b of [[1,5,100,140],[-10,20,10,70],[8,9,47,80],[0,0,90,130],[99,99,105,105]]){
    const out=removeRect(a,b)
    near(sum(out)+overlap(a,b),area(a))
    out.forEach((box,i)=>{near(overlap(box,b),0);out.slice(i+1).forEach(other=>near(overlap(box,other),0))})
  }
})
test('Il piano attraversa i fondi ciechi lasciando esattamente i due volumi del tassello',()=>{
  // In questa prova il piano è longitudinale a ciascun tassello.
  const m=design({...dominoExample(),baseDomino:false})
  for(const z of sectionStops(m).slice(0,-1).map(s=>s.at)){
    const section=sectionAt(m,z)
    assert.ok(section.pegs.length)
    for(const {peg,cut} of section.pegs){
      const holes=m.mortises.filter(o=>o.id===peg.id).map(o=>profileCut(o,z))
      near(area(cut),peg.d*peg.length)
      near(overlap(...holes),0)
      near(sum(holes),area(cut))
      for(const {patches} of section.pieces)for(const box of patches)near(overlap(box,cut),0)
    }
    for(const {part,patches,outline} of section.pieces){
      const holes=(m.byPart[part.id]||[]).map(o=>profileCut(o,z)).filter(Boolean)
      near(sum(holes)+sum(patches),area(outline))
    }
  }
})
test('Area sul raccordo delle asole e gioco sugli imbocchi di faccia successivi',()=>{
  const m=design(dominoExample()),slot=m.mortises.find(h=>h.face&&h.index>0)
  const z=-slot.point[2]
  assert.equal(profileCut(slot,z+slot.width/2),null)
  near(area(profileCut(slot,z+slot.width/2-slot.d/4)),slot.depth*slot.d*Math.sqrt(3)/2)
  const t=m.tenons.find(t=>t.id===slot.id)
  assert.ok(profileCut(slot,z+t.width/2+1))
  assert.equal(profileCut(t,z+t.width/2+1,true),null)
})
test('Taglio al centro della cava su quattro pannelli. La schiena resta indipendente',()=>{
  const p=dominoExample(),m=design(p),mark=sectionStops(m).at(-1)
  assert.equal(mark.at,344.85)
  const {pieces,pegs}=sectionAt(m,mark.at)
  assert.equal(pegs.length,0)
  assert.equal(pieces.length,5)
  const back=pieces.find(o=>o.part.id==='S1')
  for(const {part,outline} of pieces.filter(o=>o.part.groove)){
    near(area(outline),part.a*(part.t-p.groove.depth))
    near(overlap(outline,back.outline),0)
  }
  assert.ok(!pieces.some(o=>o.part.role==='shelf'))
})
test('Telecamere lungo le normali al diritto, al verso e alle testate per ogni tipo di pezzo',()=>{
  const p=dominoExample()
  p.bays[0].doors=1
  const m=design(p)
  for(const o of m.parts){
    const f=faceCamera(o,'face'),a=faceCamera(o,'endFirst')
    assert.deepEqual(f.map(x=>-x),faceCamera(o,'verso'))
    near(a.reduce((t,x,i)=>t+x*f[i],0),0)
    near(a.reduce((t,x,i)=>t+x*faceCamera(o,'endLast')[i],0),-1)
    near(Math.hypot(...f),1)
    if(o.groove)assert.equal(f[o.kind==='V'?0:1],['sx','sotto'].includes(o.groove.face)?-1:1)
  }
})
test('Nessun tassello fittizio per modelli senza DOMINO e senza schiena',()=>{
  const p={...newProject(4),method:'none'},m=design(p)
  assert.deepEqual(sectionStops(m),[])
  assert.equal(sectionAt(m,round(m.D/2)).pegs.length,0)
})
