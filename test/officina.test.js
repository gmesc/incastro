import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readProject,design,stockOf,round} from '../src/mobile.js'
import {newProject} from './storico.js'
import {plan} from '../src/tagli.js'
import {flexion,variants,shelfCheck,observations} from '../src/verifiche.js'

test('Le versioni precedenti riaprono con le quote originarie',()=>{
  const p=newProject()
  const {groove,load,backMode,topFit,bottomFit,widths,...old}=p
  assert.deepEqual(design(readProject(old)),design(p))
  assert.deepEqual(readProject({...p,backMode:'groove',bottomFit:'cover',unknown:true}),{...p,backMode:'groove',bottomFit:'cover'})
  for(const fields of [{topFit:null},{backMode:'na'},{load:null},{groove:{}},{groove:{...groove,offset:'0'}}])
    assert.throws(()=>readProject({...p,...fields}))
})

test('Cava 6,3 × 8, riferimento posteriore 12 e due giochi indipendenti',()=>{
  const p={...newProject(),backMode:'groove'}
  const m=design(p), by=id=>m.parts.find(o=>o.id===id)
  assert.deepEqual([m.D,m.H,m.innerD,m.rear],[306,940,286.7,0])
  assert.deepEqual(by('S1').size,[1135,955,6])
  assert.deepEqual(by('S1').xyz,[12.5,72.5,-293.85])
  assert.equal(by('Z3').a,206)
  assert.equal(by('D1').b,286.7)
  assert.equal(by('R2.1').b,286.7)
  const tweak=(key,v)=>design({...p,groove:{...p.groove,[key]:v}})
  const play=tweak('play',2)
  assert.deepEqual(play.parts.find(o=>o.id==='S1').size,[1134,954,6])
  assert.equal(play.innerD,m.innerD)
  const clearance=tweak('clearance',.1)
  assert.deepEqual(clearance.parts.find(o=>o.id==='S1').size,by('S1').size)
  assert.equal(clearance.innerD,286.9)
  const plan1=plan(m.parts,stockOf(p))
  assert.deepEqual(plan1.unplaced,[])
  const items=plan1.sheets.flatMap(s=>s.items)
  assert.equal(items.length,16)
  for(const o of m.parts){
    const placed=items.find(a=>a.id===o.id)
    assert.deepEqual([placed.w,placed.h],[o.a,o.b])
  }
  for(const [key,v] of [['depth',p.t],['play',8],['offset',250],['bit',6.4],['clearance',-.1]])assert.throws(()=>tweak(key,v))
  assert.throws(()=>design({...p,back:0}))
})

test('Orientamento e origine di ogni DOMINO nelle varianti di scocca, anche con ante',()=>{
  for(const k of [0,1,2,3,4])for(const backMode of ['applied','groove']){
    const q={...newProject(k),backMode,t:18.7,back:6.2}
    const rows=variants(q)
    assert.equal(rows.length,4)
    assert.equal(rows.filter(o=>o.current).length,1)
    for(const r of rows){
      const p={...q,topFit:r.topFit,bottomFit:r.bottomFit}
      const m=design(p), by=id=>m.parts.find(o=>o.id===id)
      const outer=p.bays.some(b=>b.doors)?p.t:0
      assert.equal(round(m.D+m.rear+outer),p.d)
      assert.equal(m.issues.length,0)
      assert.equal(m.joints.length,(p.base?8:4)+2*(p.bays.length-1+p.bays.reduce((s,b)=>s+b.n,0)))
      assert.equal(by('C1').a,p.topFit==='cover'?p.w:round(p.w-2*p.t))
      assert.equal(by('B1').a,p.bottomFit==='cover'?p.w:round(p.w-2*p.t))
      assert.equal(by('F1').a,round(p.h-p.base-(p.bottomFit==='cover'?p.t:0)-(p.topFit==='cover'?p.t:0)))
      for(const j of m.joints){
        const a=by(j.edge),b=by(j.face)
        const index={sx:0,dx:0,alto:1,basso:1,fronte:2,retro:2}[j.end]
        const high=j.end==='dx'||j.end==='alto'||j.end==='fronte'
        assert.equal(round(a.xyz[index]+(high?a.size[index]:0)),round(b.xyz[index]+(high?0:b.size[index])))
        const perpendicular=3-index-(j.run??2)
        assert.equal(round(b.xyz[perpendicular]+j.lo),a.xyz[perpendicular])
        assert.equal(round(b.xyz[perpendicular]+j.hi),round(a.xyz[perpendicular]+p.t))
        assert.equal(j.length,Math.min(a.size[j.run??2],b.size[j.run??2]))
        assert(j.marks.at(-1)<=round(j.length-j.border))
        if(m.groove&&!j.family)assert(j.marks.at(-1)<=round(m.D-m.groove.offset-m.groove.width-p.margin))
      }
    }
  }
})
test('Stima della freccia con sovrapposizione di carico e peso proprio',()=>{
  const p=newProject(),q={...p.load,E:10000,kg:10,rho:500}
  const part={a:1000,b:300,t:20}
  const uniform=flexion(part,q),center=flexion(part,{...q,mode:'center'})
  assert.equal(uniform.mass,3)
  assert.equal(round(uniform.sag),.83)
  assert.equal(round(center.sag),1.213)
  assert.equal(round(center.live/uniform.live),1.6)
  assert.equal(center.self,uniform.self)
  const a={...p,load:{...q,kg:100,limit:.1}}
  const m=design(a),rows=shelfCheck(a,m)
  assert.equal(rows.length,1)
  assert.equal(rows[0].ids.length,5)
  assert(rows[0].high)
  assert(rows[0].thicker<rows[0].sag)
  assert(observations(a,m,plan(m.parts,stockOf(a)),rows).some(o=>o.alert))
})
