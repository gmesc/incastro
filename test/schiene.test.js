import test from 'node:test'
import assert from 'node:assert/strict'
import {readProject,design,round} from '../src/mobile.js'
import {newProject} from './storico.js'
import {configure,generateModule,assemble,newKitchen,readKitchen} from '../src/cucina.js'
import {intersectsOpening,backPass} from '../src/domino.js'
import {axisOf} from '../src/giunti-pannelli.js'
import {mortiseRows} from '../src/scheda.js'
import {projectRows,drawingBook,printDrawings} from '../src/tavole.js'
import {book} from '../src/stampa.js'
import {laboratorio} from '../src/laboratorio.js'
import {printStrips,strips} from '../src/riscontri.js'
import {montaggio} from '../src/montaggio.js'
import {assemblyGuide} from '../src/percorso.js'
import {previewContext} from '../src/strumenti.js'
import {glueReview,tolerances} from '../src/tolleranze.js'
import {newRoom} from '../src/opzioni.js'
import {roomCheck} from '../src/collisioni.js'

const modes=['dominoOuter','dominoInner']
const cabinet=(backMode,back=19,backInset=0)=>({...newProject(1),backMode,back,backInset})
const piece=(m,id)=>m.parts.find(o=>o.id===id)
function checkJoints(m,outer){
  assert.deepEqual(m.issues,[])
  const joints=m.joints.filter(j=>j.edge==='S1'||j.face==='S1')
  assert.deepEqual(joints.map(j=>outer?j.edge:j.face).sort(),['B1','C1','F1','F2'])
  for(const j of joints){
    assert.equal(outer?j.face:j.edge,'S1')
    assert.equal(j.axis,axisOf(piece(m,j.face)))
    assert.equal(j.cross,axisOf(piece(m,j.edge)))
    assert.ok(j.marks.length>=2)
    assert.ok(piece(m,j.face).t-j.profile.faceDepth>=3)
    const tenons=m.tenons.filter(h=>h.joint===m.joints.indexOf(j))
    assert.equal(tenons.length,j.marks.length)
    for(const tenon of tenons){
      const [a,b,...extra]=m.mortises.filter(h=>h.id===tenon.id)
      assert.equal(extra.length,0)
      assert.equal(a.part,j.edge)
      assert.equal(b.part,j.face)
      assert.deepEqual(a.point,b.point)
      assert.deepEqual(a.point,tenon.point)
      assert.equal(a.sign,-b.sign)
      assert.equal(a.depth+b.depth,tenon.length)
      for(const h of [a,b]){
        const panel=piece(m,h.part)
        for(let i=0;i<3;i++){
          const start=round(h.point[i]-panel.xyz[i])
          if(i===h.axis){
            assert.equal(start,h.sign>0?0:panel.size[i])
            assert.ok(panel.size[i]>h.depth)
          }else{
            const radius=(i===h.run?h.width:h.d)/2
            assert.ok(start>=radius&&start<=panel.size[i]-radius)
          }
        }
      }
    }
  }
}

test('S1 esterna DOMINO copre esattamente F1, F2, C1 e B1 senza aumentare la profondità finita',()=>{
  for(const bottomFit of ['cover','between'])for(const topFit of ['cover','between'])for(const floorSides of [false,true]){
    const q=readProject({...cabinet('dominoOuter'),bottomFit,topFit,floorSides}),m=design(q)
    const s=piece(m,'S1')
    assert.deepEqual(s.size,[q.w,q.h-q.base,q.back])
    assert.deepEqual(s.xyz,[0,q.base,-420])
    assert.equal(m.rear,19)
    assert.equal(m.D,401)
    assert.equal(m.innerD,m.D)
    checkJoints(m,true)
  }
})

test('S1 interna a filo o arretrata si innesta nella scocca e accorcia solo gli interni',()=>{
  for(const backInset of [0,12.5,42])for(const bottomFit of ['cover','between'])for(const topFit of ['cover','between']){
    const q=readProject({...cabinet('dominoInner',18,backInset),bottomFit,topFit}),m=design(q)
    assert.equal(q.backInset??0,backInset)
    assert.equal(m.D,420)
    assert.equal(m.rear,0)
    assert.equal(m.innerD,402-backInset)
    const s=piece(m,'S1')
    assert.deepEqual(s.size,[1560,640,18])
    assert.deepEqual(s.xyz,[q.t,q.base+q.t,-420+backInset])
    for(const part of m.parts.filter(o=>['shelf','divider'].includes(o.role)))assert.equal(part.xyz[2],-m.innerD)
    assert.equal(piece(m,'B1').size[2],m.D)
    checkJoints(m,false)
  }
})

test('Nessuna foratura implicita della schiena applicata o in cava. Una S1 DOMINO incompatibile non produce file parziali',()=>{
  for(const backMode of ['applied','groove']){
    const q={...newProject(),backMode},m=design(readProject(q))
    assert.equal(m.byPart.S1,undefined)
    assert.equal(m.issues.length,0)
  }
  for(const mode of modes){
    const m=design(cabinet(mode,6))
    assert.match(m.issues.join(' '),/S1/)
    assert.equal(m.mortises.length,0)
    assert.equal(m.tenons.length,0)
    const rearOnly=design(readProject({...cabinet(mode),method:'none'}))
    assert.equal(rearOnly.joints.length,4)
    checkJoints(rearOnly,mode==='dominoOuter')
  }
  assert.throws(()=>readProject(cabinet('dominoInner',18,-1)),/Rientro/)
  assert.throws(()=>readProject(cabinet('dominoInner',18,340)),/80 mm/)
})

test('S1 esterna sottile · due finiture esplicite, visibili solo sul retro, stesso formato da acquistare',()=>{
  const q=cabinet('dominoOuter',6)
  const proposal=backPass(q)
  assert.ok(proposal.excess>0)
  assert.equal(design(q).tenons.length,0)
  assert.throws(()=>configure(generateModule('base'),{backMode:q.backMode}),/spessore reale/)
  assert.throws(()=>readProject({...q,backEnd:'fuori'}),/estremità/)
  const both=[]
  for(const backEnd of ['flush','proud']){
    const p=readProject({...q,backEnd}),m=design(p)
    assert.equal(p.backEnd,backEnd)
    assert.deepEqual(m.issues,[])
    assert.ok(m.byPart.S1.length>0)
    for(const h of m.byPart.S1){
      assert.equal(h.through,true)
      assert.equal(h.depth,p.back)
      assert.equal(h.stop,null)
      const t=m.tenons.find(o=>o.id===h.id)
      const end=round(t.center[2]-t.length/2)
      assert.equal(end,round(piece(m,'S1').xyz[2]-(backEnd==='proud'?proposal.excess:0)))
    }
    assert.ok(m.mortises.filter(h=>h.part!=='S1').every(h=>!h.through))
    const rows=mortiseRows(p,m).filter(r=>r[4]==='S1')
    assert.equal(rows.length,m.byPart.S1.length)
    assert.ok(rows.every(r=>r[10]==='6'&&r[14]==='Passante'&&/chiodini|viti/.test(r.at(-2))))
    assert.ok(projectRows(piece(m,'S1'),m).every(r=>r.through))
    both.push(m)
  }
  assert.deepEqual(both[0].inventory,both[1].inventory)
  assert.deepEqual(both[0].parts,both[1].parts)
})

test('S1 passante · spessore in costa distinto dalla faccia, frese attive e arrivo esatto a filo',()=>{
  const p={...cabinet('dominoOuter',12),t:16,backEnd:'flush'}
  const pass=backPass(p)
  assert.equal(pass?.key,'5x30')
  assert.deepEqual([pass.edgeDepth,pass.faceDepth,pass.excess],[15,12,3])
  const m=design(p)
  assert.deepEqual(m.issues,[])
  assert.ok(m.joints.some(j=>j.face==='S1'))
  assert.ok(m.joints.every(j=>j.profile.key===(j.face==='S1'?'5x30':'4x20')))
  p.domino.bit5=false
  assert.equal(backPass(p),null)
  assert.match(design(p).issues.join(' '),/S1/)
  const thin=cabinet('dominoOuter',10)
  assert.equal(backPass(thin).excess,0)
  assert.deepEqual(design(thin).issues,[])
  assert.ok(design(thin).byPart.S1.every(o=>o.through&&o.stop===null))
  thin.back=13
  assert.equal(backPass(thin),null)
  assert.ok(design(thin).byPart.S1.every(o=>!o.through&&o.stop===20))
})

test('Tavole, riscontri e stampa descrivono S1 anche se gli altri giunti sono esclusi',()=>{
  for(const backEnd of ['flush','proud']){
    const p={...cabinet('dominoOuter',6),method:'none',backEnd}
    p.domino.mode='manual'
    const {file,model:m,layout}=previewContext(p)
    const lab=laboratorio(file,m,layout,{css:'',script:'',license:''},'')
    const sheets=printDrawings(drawingBook(file,m))
    const drawings=printStrips(strips(file,m,piece(m,'S1')))
    const printed=book(file,m,layout)
    for(const output of [lab,sheets,drawings,printed]){
      assert.ok(output.length>100)
      assert.ok(!/NaN|undefined|Infinity|DOMINO disattivato|Senza tracciatura dei giunti/.test(output))
      assert.ok(/passante/i.test(output))
    }
    for(const output of [lab,printed]){
      assert.ok(output.includes('chiodini o viti'))
      assert.ok(output.includes(backEnd==='flush'?'Rifilo a filo':'Sporgenza sul retro'))
    }
    assert.ok(printed.includes('Automatica'))
  }
})

test('S1 · gruppo automatico distinto dalla selezione manuale della cassa. CSV in spessori reali',()=>{
  const q=cabinet('dominoInner',18,15)
  q.domino.mode='manual'
  q.domino.size='5x30'
  q.count=2
  const m=design(q),table=mortiseRows(q,m)
  assert.ok(m.joints.some(j=>j.edge==='S1'&&j.marks.length>2))
  assert.ok(m.joints.filter(j=>j.edge==='S1').every(j=>j.profile.key==='6x40'))
  assert.ok(m.joints.filter(j=>j.edge==='B1').every(j=>j.profile.key==='5x30'))
  for(const row of table.filter(r=>r[4]==='S1'))assert.deepEqual([row[8],row[10],row[17]],['9','18','Automatica'])
})

test('Cucina e file ricaricato conservano le due schiene, le mortase e gli ingombri per modulo',()=>{
  const k=newKitchen()
  k.modules=modes.map(backMode=>configure(generateModule('base'),{backMode,back:18,...(backMode==='dominoInner'?{backInset:15}:{})}))
  const {units,model}=assemble(readKitchen(JSON.parse(JSON.stringify(k))))
  assert.deepEqual(units.map(u=>u.model.innerD),[542,527])
  for(const {model:m,id,index} of units){
    checkJoints(m,index===0)
    assert.equal(model.byPart[id+'-S1'].length,m.byPart.S1.length)
  }
})

test('Gli scassi controllano le mortase posteriori in costa e quelle sulla faccia lungo X',()=>{
  const panel={xyz:[0,0,-400],size:[600,20,400]},cut={x:100,y:365,w:40,d:20,r:2}
  const h={axis:2,sign:1,run:0,width:19,d:6,point:[100,10,-400],depth:26}
  assert.equal(intersectsOpening(panel,cut,h),true)
  assert.equal(intersectsOpening(panel,cut,{...h,depth:23}),false)
  const face={...h,axis:1,sign:-1,point:[128,20,-365]}
  assert.equal(intersectsOpening(panel,cut,face),true)
  assert.equal(intersectsOpening(panel,cut,{...face,point:[100,20,-380]}),false)
})

test('Guida 3D e laboratorio · tutti gli innesti una sola volta e lungo la direzione di chiusura della scocca',()=>{
  for(const mode of modes)for(const bottomFit of ['cover','between'])for(const topFit of ['cover','between'])for(const floorSides of [false,true]){
    const p={...cabinet(mode),bottomFit,topFit,floorSides}
    const ctx=previewContext(p),m=ctx.model,steps=assemblyGuide(ctx),lab=montaggio(p,m)
    const line=id=>steps.findIndex(s=>s.ids.includes(id))
    assert.deepEqual(steps.flatMap(s=>s.ids).sort(),m.parts.map(o=>o.id).sort())
    assert.deepEqual(steps.flatMap(s=>s.joints).sort((a,b)=>a-b),m.joints.map((_,i)=>i))
    assert.deepEqual(lab.flatMap(s=>s.links).sort(),m.joints.map((_,i)=>'G'+(i+1)).sort())
    for(const id of ['F1','F2','B1','C1']){
      assert.equal(line('S1')<line(id),mode==='dominoInner')
    }
    for(const [i,j] of m.joints.entries()){
      const step=steps[Math.max(line(j.edge),line(j.face))]
      assert.ok(step.joints.includes(i))
      if(j.family!=='plinth')assert.ok(Math.abs(step.dir[m.tenons.find(t=>t.joint===i).axis])===1)
    }
  }
})

test('DOMINO sporgenti · spazio sul retro, controllo a secco e moduli contrapposti',()=>{
  const p={...cabinet('dominoOuter',6),backEnd:'proud'}
  const ctx=previewContext(p),room=newRoom(p),over=backPass(p).excess
  assert.deepEqual(roomCheck(ctx.model,room).map(o=>[o.b,o.space]),[['LR',-over]])
  assert.deepEqual(roomCheck(ctx.model,{...room,z:over}),[])
  assert.deepEqual(roomCheck(design({...p,backEnd:'flush'}),room),[])
  assert.ok(tolerances(ctx).every(r=>!r.label.includes('Residuo DOMINO')||r.nominal>0))
  const trial=glueReview(ctx,undefined,[])
  assert.equal(trial.rows.find(r=>r.label.startsWith('Coppie mortase')).state,'good')
  assert.ok(trial.actions.some(s=>s.includes('chiodini')))
  const file=newKitchen()
  file.modules=['front','rear'].map(side=>configure(generateModule('base'),{side,back:6,backMode:p.backMode,backEnd:p.backEnd}))
  for(const gap of [0,over,2*over]){
    const k=previewContext({...file,jointGap:gap})
    assert.equal(k.conflicts.filter(o=>o.includes('DOMINO sporgenti')).length,gap<2*over?1:0)
    assert.equal(glueReview(k,undefined,[]).rows.find(r=>r.label.includes('Coppie mortase')).state,'good')
  }
})
