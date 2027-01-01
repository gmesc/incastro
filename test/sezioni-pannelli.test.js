import {test} from 'node:test'
import assert from 'node:assert/strict'
import {volumeProject,tableProject,design} from '../src/mobile.js'
import {newProject} from './storico.js'
import {sectionFrame,sliceModel,cutFeature} from '../src/viste.js'
import {drawingBook,pageSVG} from '../src/tavole.js'

const crossSectionOverlaps=([x,y,X,Y],[u,v,U,V])=>Math.min(X,U)-Math.max(x,u)>1e-6&&Math.min(Y,V)-Math.max(y,v)>1e-6
const area=([x,y,X,Y])=>(X-x)*(Y-y)
for(const p of [newProject(),volumeProject(newProject(),6),tableProject(newProject(),'scatola')]){
  test(p.name+' · sezione delle mortase e delle capsule sui tre assi',()=>{
    p.domino.fit='wide'
    const m=design(p)
    assert.ok(m.tenons.length)
    const done=new Set()
    for(const peg of m.tenons){
      const key=[peg.axis,peg.run,peg.index>0].join()
      if(done.has(key))continue
      done.add(key)
      const f=sectionFrame(p,m,['side','bottom','front'][peg.axis])
      const depth=(peg.center[peg.axis]-f.start)/f.sign
      const section=sliceModel(m,f,depth),cuts=section.pegs.filter(q=>q.peg===peg).map(q=>q.cut)
      assert.deepEqual(cuts,cutFeature(peg,f,peg.center[peg.axis],true))
      const expected=(peg.width-peg.d)*peg.d+Math.PI*peg.d**2/4
      assert.ok(Math.abs(cuts.reduce((s,r)=>s+area(r),0)-expected)<expected*.005)
      for(const cut of cuts)for(const {part,patches} of section.pieces)
        assert.ok(!patches.some(patch=>crossSectionOverlaps(patch,cut)),peg.id+' interseca '+part.id)
    }
    for(const page of drawingBook(p,m,'all')){
      assert.ok(page.groups.filter(r=>!r.face).length<=2,page.piece.id+' · troppi dettagli coste sulla stessa pagina')
      assert.doesNotMatch(pageSVG(page),/NaN|undefined|Infinity/)
    }
  })
}

import {overlap,meetsMitre} from '../src/interferenze.js'
import {mitreOptions} from '../src/coste.js'

test('Coste adiacenti · anche con margine 30 nessuna mortasa in conflitto',()=>{
  for(const t of [15,18,20,22,26,30,40])for(const size of [200,226,400])for(const n of [5,6]){
    const p=volumeProject(newProject(),n)
    p.t=t;p.w=p.h=p.d=size;p.margin=30;p.domino.fit='wide'
    for(const mitres of [[],...mitreOptions(p).map(o=>[o.key])]){
      const m=design({...p,mitres})
      assert.deepEqual(m.issues,[])
      for(const [id,cuts] of Object.entries(m.byPart))for(const [i,h] of cuts.entries()){
        assert.ok(!meetsMitre(m.parts.find(o=>o.id===id),h))
        assert.ok(!cuts.slice(0,i).some(g=>overlap(g,h)))
      }
    }
  }
})
test('Smusso · verifica il fondo cieco anche se l’imbocco è ancora nel legno',()=>{
  const piece={kind:'H',xyz:[0,0,-200],size:[200,20,200],mitres:[{axis:0,sign:-1,outer:1}]}
  const drill={axis:1,sign:-1,point:[13,20,-60],round:true,d:6,depth:9}
  assert.equal(meetsMitre(piece,drill),false)
  assert.equal(meetsMitre(piece,{...drill,depth:11}),true)
})
