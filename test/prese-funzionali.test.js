import test from 'node:test'
import assert from 'node:assert/strict'
import init from 'manifold-3d'
import {setSolidKernel} from '../src/engine/detail-solids.js'
import {design,hardwareExample,readProject} from '../src/mobile.js'
import {catalogueDetails as types,initialDetail,bounds} from '../src/dettagli.js'
import {faceLoop} from '../src/profilo-presa.js'
import {gripGuide} from '../src/sezione-maniglia.js'
import {profileRows,detailSVG,detailPages} from '../src/tavola-dettagli.js'
import {cutProfile,recessDefaults,setRecess,gripNote} from '../src/prese.js'
import {machinedGeometry} from '../src/incastri.js'
import {allPockets} from '../src/ferramenta.js'
import {singleUnit} from '../src/quote-modello.js'
import {gripSource} from '../src/trascina-prese.js'
const api=await init()
setSolidKernel(api)
const pair='A2.1|A2.2'
const piece=(m,id)=>m.parts.find(o=>o.id===id)
const read=q=>readProject(JSON.parse(JSON.stringify(q)))

function volume(o,m){
  const g=machinedGeometry(o,o.channel||m.groove,allPockets(m,o.id))
  const mesh=new api.Mesh({numProp:3,vertProperties:g.attributes.position.array,triVerts:Uint32Array.from(g.index.array)})
  const solid=new api.Manifold(mesh.merge())
  const n=solid.volume()
  assert.ok(n>0&&Number.isFinite(n))
  solid.delete();g.dispose()
  return n
}
for(const [id,s] of Object.entries(types)){
  if(s.group!==0||!s.params.finish)continue
  test('Presa utile · '+id+' · passaggio aperto o ritorno reale con fondello',()=>{
    for(const target of s.target==='pair'?[pair]:['A2.1','CF1.2']){
      const params=initialDetail(id,target),q=hardwareExample()
      if(id==='corner'&&target==='A2.1')params.angle='tr'
      q.details=[params]
      const open=design(read(q))
      assert.ok(!open.detailIssue,open.detailIssue)
      params.finish='rust'
      const m=design(read(q))
      assert.ok(!m.detailIssue,m.detailIssue)
      for(const row of target.split('|')){
        const o=piece(m,row),op=o.operations.find(v=>v.grip),g=op.grip
        const plain=piece(open,row),simple=plain.operations.find(v=>v.grip)
        const [mouth,taper]=op.solids
        const inner=op.solids.find(s=>s.color==='#b94d2d')
        assert.equal(g.under,6)
        assert.equal(g.through,false)
        assert.equal(g.integral,!!params.depth)
        assert.equal(taper.hi,mouth.lo)
        assert.equal(taper.hi-taper.lo,6)
        assert.ok(inner.hi<=taper.lo+.051)
        assert.match(op.note,/45°/)
        assert.match(gripGuide(o),/45°/)
        const start=bounds(mouth.loop),end=bounds(taper.loop)
        assert.ok(end.some((v,i)=>Math.abs(Math.abs(start[i]-v)-6)<.001))
        assert.ok(faceLoop(taper).every((p,i)=>p.every((v,k)=>Math.abs(v-mouth.loop[i][k])<.001)))
        const size=volume(o,m)
        if(!g.integral){
          assert.equal(simple.grip.through,true)
          assert.equal(simple.solids[0].lo,0)
          assert.ok(!simple.solids.some(s=>s.taper))
          assert.ok(size<volume(plain,open),'la maglia deve perdere legno sotto il bordo')
          assert.equal(inner.hi-inner.lo,2)
          assert.equal(inner.lo,0,'Il fondello rimane a filo del retro.')
          assert.equal(inner.hi,taper.lo)
          assert.equal(g.depth,o.t-2)
          const seat=op.solids.at(-2)
          assert.equal(seat.kind,'remove')
          assert.deepEqual(seat.loop,inner.loop)
          assert.ok(bounds(seat.loop).some((n,j)=>Math.abs(n-end[j])>1),'Appoggio necessario intorno alla luce')
          assert.equal(g.counter,'','Il fondello incassato protegge il controfrontale.')
          if(simple.grip.counter){
            const backing=piece(open,simple.grip.counter)
            assert.equal(backing.operations[0].solids[0].hi,backing.t)
            assert.ok(volume(backing,open)<volume(piece(m,backing.id),m))
          }
        }else assert.ok(simple.grip.under>0)
        assert.doesNotMatch(detailSVG(o,detailPages(o)[0]),/NaN|undefined|Infinity/)
      }
      const csv=profileRows(m)
      assert.ok(csv.some(r=>r[4]==='Asporta a 45°'&&(r.at(-1)!==r[12]||r.at(-2)!==r[11])))
      assert.ok(csv.every(row=>row.length===csv[0].length))
    }
  })
}
for(const type of ['pocket','tray'])test('Profilo '+type+' · vecchia presa, colore, posizione e geometria di un fronte singolo',()=>{
  const q=hardwareExample()
  setRecess(q,recessDefaults(type))
  const natural=design(read(q))
  setRecess(q,{...q.recess,finish:'blue'})
  const m=design(read(q))
  assert.deepEqual(m.recessIssues,[])
  const o=piece(m,'A2.1'),r=o.recess
  assert.deepEqual([r.x,r.y],[piece(natural,o.id).recess.x,piece(natural,o.id).recess.y])
  assert.equal(r.finish,'blue')
  assert.match(gripNote(r),/45°.*Azzurro/)
  const a=cutProfile(r)
  assert.deepEqual(a.slice(-3),[[0,4],[6,10],[6,12]])
  assert.equal(o.operations[0].solids[0].color,'#528eb7')
  assert.equal(gripSource(singleUnit(q,m),o).s.finish,'blue')
  volume(o,m)
  assert.throws(()=>read({...q,recess:{...q.recess,finish:'arbitrary'}}),/finitura/)
})
test('Il ritorno troppo corto è sospeso e propone una presa passante',()=>{
  const p=hardwareExample()
  p.details=[{...initialDetail('tray','CF1.2'),depth:6}]
  const m=design(read(p))
  assert.match(m.detailIssue,/45°.*passante/)
  assert.throws(()=>profileRows(m),/sospes/)
})

test('Anche la battuta del fondello viene controllata contro la vite della tazza',()=>{
  const q=hardwareExample()
  const s=initialDetail('corner','A2.1')
  q.details=[s]
  assert.equal(design(q).detailIssue,undefined)
  s.finish='rust'
  assert.match(design(q).detailIssue,/A2.1.*H8.*Vite tazza/)
  s.angle='tr'
  assert.equal(design(q).detailIssue,undefined)
})
