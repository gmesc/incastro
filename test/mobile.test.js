import test from 'node:test'
import assert from 'node:assert/strict'
import {design,levelsOf,stockOf,templates,validate,widthsOf} from '../src/mobile.js'
import {newProject} from './storico.js'
import {plan} from '../src/tagli.js'

const eps = 1e-6
const near = (a, b) => assert.ok(Math.abs(a-b) < eps, `${a} ≠ ${b}`)
const end = (part, axis) => part.xyz[axis] + part.size[axis]
const byId = (d,id) => d.parts.find(p => p.id === id)

// Controlli sui solidi effettivi, indipendenti dalle formule di suddivisione.
function checkAssembly(p,d) {
  const {parts,openings} = d
  assert.equal(new Set(parts.map(a => a.id)).size,parts.length)
  for (const [k,a] of parts.entries()) {
    assert.ok(a.size.every(x => x > 0))
    assert.ok(a.xyz.every(Number.isFinite))
    assert.deepEqual([a.a,a.b,a.t].sort((s,t)=>s-t),[...a.size].sort((s,t)=>s-t))
    for (const b of parts.slice(k+1)) {
      const gap = a.xyz.some((x,i) => x >= end(b,i)-eps || b.xyz[i] >= end(a,i)-eps)
      assert.ok(gap,`Collisione ${a.id} e ${b.id}`)
    }
  }
  for (const [i,dim] of [p.w,p.h,p.d].entries()) {
    const min = Math.min(...parts.map(a => a.xyz[i]))
    const max = Math.max(...parts.map(a => end(a,i)))
    near(max-min,dim)
  }
  assert.equal(openings.length,p.bays.length)
  assert.deepEqual(openings.map(o=>o.width),widthsOf(p))
  near(openings[0].x,p.t)
  near(openings.at(-1).x+openings.at(-1).width,p.w-p.t)
  openings.forEach(({x,width,ys},i) => {
    if (i) near(x,openings[i-1].x+openings[i-1].width+p.t)
    assert.equal(ys.length,p.bays[i].n)
    const play = p.fixed ? 0 : 1
    ys.forEach((y,j) => {
      const r = byId(d,`R${i+1}.${j+1}`)
      near(r.xyz[0],x+play)
      near(end(r,0),x+width-play)
      near(r.xyz[1],p.base+p.t+y)
      near(end(r,2),0)
    })
  })
}

function checkJoints(p,d) {
  const joints=d.joints.filter(j=>j.family!=='plinth')
  const base=d.joints.filter(j=>j.family==='plinth')
  for(const j of base){
    assert.equal(j.run,1)
    assert.ok(j.marks.every(v=>v>=j.profile.width/2&&v<=p.base-j.profile.width/2))
    assert.equal(j.length,p.base)
    assert.ok(['Z1','Z2'].includes(j.face))
  }
  const structural = d.parts.filter(a => ['top','bottom','divider'].includes(a.role)
    || (p.fixed && a.role==='shelf'))
  assert.equal(joints.length,2*structural.length)
  for (const a of structural) {
    const pair = joints.filter(j => j.edge===a.id)
    assert.equal(pair.length,2)
    assert.notEqual(pair[0].end,pair[1].end)
  }
  for (const [i,j] of joints.entries()) {
    const a = byId(d,j.edge), b = byId(d,j.face)
    const direction = {sx:[0,'dx',-1],dx:[0,'sx',1],basso:[1,'sopra',-1],alto:[1,'sotto',1]}
    const [axis,side,sign] = direction[j.end]
    assert.equal(j.side,side)
    if (sign>0) near(end(a,axis),b.xyz[axis])
    else near(a.xyz[axis],end(b,axis))
    const h = 1-axis
    near(b.xyz[h]+j.lo,a.xyz[h])
    near(b.xyz[h]+j.hi,end(a,h))
    near(j.at,(j.lo+j.hi)/2)
    if(p.domino.mode==='manual')assert.equal(j.marks.length,p.count)
    else {
      assert.ok(j.marks.length>=2)
      assert.ok(j.peakPitch<=p.domino.pitch+.001)
    }
    if (j.paired) {
      assert.equal(b.role,'divider')
      near(j.marks[0],p.margin+(j.offset?40:0))
      near(j.marks.at(-1),d.D-p.margin-(j.offset?0:40))
    } else {
      assert.equal(j.offset,false)
      near(j.marks[0],p.margin)
      near(j.marks.at(-1),d.D-p.margin)
    }
    for (const [k,z] of j.marks.entries()) {
      assert.ok(z>=p.margin-eps && z<=Math.min(a.size[2],b.size[2])-p.margin+eps)
      if (k) assert.ok(z-j.marks[k-1]>=40-eps)
      // Confrontiamo le due facce senza usare la logica dello sfalsamento.
      for (const other of joints.slice(i+1)) {
        if (other.face!==j.face || Math.abs(other.at-j.at)>=15-eps) continue
        assert.equal(j.paired,true)
        assert.equal(other.paired,true)
        assert.equal(j.offset,false)
        assert.equal(other.offset,true)
        for (const v of other.marks)
          assert.ok(Math.abs(v-z)>=40-eps,`Mortase troppo vicine su ${j.face}`)
      }
    }
  }
}

test('Cinque esempi completi, distinta e quote compatibili con i solidi', () => {
  const cases = [[16,22],[16,18],[8,6],[14,16],[8,12]]
  assert.equal(templates.length,cases.length)
  for (const [k,[parts,joints]] of cases.entries()) {
    const p = newProject(k), original = structuredClone(p)
    const d = design(p)
    assert.deepEqual(p,original)
    assert.deepEqual(d,design(JSON.parse(JSON.stringify(p))))
    assert.equal(d.parts.length,parts,p.name)
    assert.equal(d.joints.length,joints,p.name)
    assert.deepEqual(d.issues,[])
    assert.deepEqual(plan(d.parts,stockOf(p)).unplaced,[],p.name)
    checkAssembly(p,d)
    checkJoints(p,d)
  }
})

test('Schiena con vena sul lato maggiore, senza modificare gli ingombri', () => {
  const p=newProject(1)
  for(const [w,kind] of [[1600,'P'],[680,'F'],[650,'F']]) {
    const s=byId(design({...p,w}),'S1')
    assert.equal(s.kind,kind)
    assert.equal(s.grain,true)
    assert.deepEqual(s.size,[w,680,6])
    assert.deepEqual([s.a,s.b],[Math.max(w,680),Math.min(w,680)])
  }
})

test('Libreria iniziale, verso fibra e passaggio alla sezionatura', () => {
  const p = newProject(), d = design(p)
  assert.deepEqual([p.w,p.h,p.d],[1160,1040,306])
  assert.deepEqual(p.widths,[])
  assert.deepEqual(widthsOf(p),[360,360,360])
  for (const [id,a,b,t] of [['F1',980,300,20],['B1',1120,300,20],['D2',940,300,20],
    ['R1.1',360,300,20],['R2.1',360,300,20],['Z1',1120,60,20],['Z3',200,60,20]]) {
    const q = byId(d,id)
    assert.deepEqual([q.a,q.b,q.t],[a,b,t])
  }
  for (const saw of ['tsc','dewalt']) {
    p.stock.saw=saw
    const stock=stockOf(p)
    assert.equal(stock.kerf,p.stock[saw])
    const {sheets,unplaced}=plan(d.parts,stock)
    assert.deepEqual(unplaced,[])
    assert.deepEqual(sheets.map(s=>[s.t,s.items.length]),[[20,15],[6,1]])
    assert.deepEqual(sheets.flatMap(s=>s.items.map(a=>a.id)).sort(),d.parts.map(a=>a.id).sort())
  }
})

test('Larghezze uniformi anche per i progetti precedenti e le divisioni non esatte', () => {
  const p=newProject()
  p.w=1200
  assert.deepEqual(widthsOf(p),[373.3,373.4,373.3])
  const reference=design(p)
  delete p.widths
  assert.deepEqual(design(p),reference)
  p.bays.length=1
  assert.deepEqual(widthsOf(p),[1160])
  checkAssembly(p,design(p))
})

test('Luci personalizzate, ripiani, fughe, incastri e adattamento dell’ultimo vano', () => {
  const p=newProject()
  p.widths=[250.1,370.3]
  p.bays.forEach((b,i)=>b.doors=i===1?2:1)
  const d=design(p)
  assert.deepEqual(widthsOf(p),[250.1,370.3,459.6])
  assert.deepEqual(d.openings.map(o=>o.x),[20,290.1,680.4])
  assert.equal(byId(d,'D1').xyz[0],270.1)
  assert.equal(byId(d,'D2').xyz[0],660.4)
  assert.equal(byId(d,'R3.2').a,459.6)
  const doors=d.parts.filter(a=>a.role==='door')
  for(const [i,a] of doors.entries()) if(i) near(a.xyz[0]-end(doors[i-1],0),p.gap)
  checkAssembly(p,d)
  checkJoints(p,d)
  p.w=1280.1
  assert.deepEqual(widthsOf(p),[250.1,370.3,579.7])
  p.t=18.3
  assert.deepEqual(widthsOf(p),[250.1,370.3,586.5])
  checkAssembly(p,design(p))
  checkJoints(p,design(p))
  p.fixed=false
  checkAssembly(p,design(p))
  assert.deepEqual(p.widths,[250.1,370.3])
})

test('Il residuo accetta 100 mm esatti, quote mancanti o incompatibili vengono respinte', () => {
  const p=newProject()
  p.widths=[100,880]
  assert.equal(design(p).openings.at(-1).width,100)
  for(const widths of [null,false,'',{},[200],[200,200,200],[99.9,200],[275.11,300],
    [100,880.1],['100',200],[undefined,200],[NaN,300],[Infinity,300],Array(2)])
    assert.throws(()=>design({...p,widths}))
  assert.throws(()=>validate({...p,w:1159.9}))
  assert.throws(()=>validate({...p,t:20.1}))
  p.bays.length=1
  assert.throws(()=>validate({...p,widths:[200]}))
  p.widths=[]
  assert.deepEqual(widthsOf(validate(p)),[1120])
})

test('Livelli uniformi, quote dal fondo e ripiani rimovibili', () => {
  const p = newProject()
  assert.deepEqual(levelsOf(p,p.bays[0]),[300,620])
  p.bays[0].levels=[190.5,600]
  const fixed=design(p)
  assert.equal(byId(fixed,'R1.1').xyz[1],270.5)
  assert.equal(byId(fixed,'R1.2').xyz[1],680)
  assert.deepEqual(fixed.openings[1].ys,[460])
  p.fixed=false
  const movable=design(p)
  assert.equal(movable.joints.length,12)
  assert.equal(movable.joints.some(j=>j.edge.startsWith('R')),false)
  near(byId(movable,'R1.1').a,byId(fixed,'R1.1').a-2)
  checkAssembly(p,movable)
  checkJoints(p,movable)
})

test('Ante in battuta, fughe anche sui divisori e ingombro costante', () => {
  const p=newProject()
  p.t=18.3
  p.gap=2.5
  p.bays.forEach((b,i) => b.doors=i%2+1)
  const d=design(p), doors=d.parts.filter(a=>a.role==='door')
  assert.equal(doors.length,4)
  near(d.D,p.d-p.t-p.back)
  near(doors[0].xyz[0],p.gap)
  near(end(doors.at(-1),0),p.w-p.gap)
  for (const [i,a] of doors.entries()) {
    near(a.xyz[1],p.base+p.gap)
    near(end(a,1),p.h-p.gap)
    if (i) near(a.xyz[0]-end(doors[i-1],0),p.gap)
  }
  checkAssembly(p,d)
  p.back=0
  p.base=0
  p.bays.forEach(b => b.doors=0)
  const open=design(p)
  assert.equal(open.D,p.d)
  assert.ok(open.parts.every(a=>!['base','back','door'].includes(a.role)))
  checkAssembly(p,open)
})

test('Giunti opposti sfalsati, nessuna distinta parziale in caso di conflitti', () => {
  const p=newProject(1)
  p.domino.mode='manual'
  const aligned=design({...p,count:3})
  assert.deepEqual(aligned.joints.filter(j=>j.face==='D1').map(j=>j.marks),
    [[50,187,324],[90,227,364]])
  for (const count of [2,3,4,5]) {
    // Due file intercalate di n centri occupano almeno (2n−1) passi da 40.
    const d=2*p.margin+(2*count-1)*40+p.t+p.back
    const ok=design({...p,count,d})
    assert.deepEqual(ok.issues,[])
    assert.equal(ok.joints.filter(j=>j.paired).length,4)
    assert.equal(ok.joints.filter(j=>j.offset).length,2)
    checkJoints({...p,count,d},ok)
    const bad=design({...p,count,d:d-0.1})
    assert.ok(bad.issues.length)
    assert.deepEqual(bad.joints,[])
  }
  const short=design({...p,d:215,count:5})
  assert.ok(short.issues.length)
  assert.deepEqual(short.joints,[])
  p.t=17.9
  const thin=design(p)
  assert.ok(thin.issues.length)
  assert.deepEqual(thin.joints,[])
  p.method='none'
  assert.deepEqual(design(p).issues,[])
  assert.deepEqual(design(p).joints,[])
})

test('Lo sfalsamento considera le due facce fino a meno di 15 mm di dislivello', () => {
  for(const [level,paired] of [[299.8,true],[299.9,false],[300,false]]) {
    const p=newProject(1)
    p.bays=p.bays.slice(0,2)
    p.bays[0].levels=[284.9]
    p.bays[1].levels=[level]
    const d=design(p)
    assert.equal(d.joints.filter(j=>j.paired).length,paired?2:0)
    checkJoints(p,d)
  }
})

test('Soglie dimensionali al decimo per i vani e i traversi dello zoccolo', () => {
  const p=newProject()
  p.bays.length=2
  const narrow={...p,t:18.8,w:256.4}
  assert.deepEqual(design(narrow).openings.map(o=>o.width),[100,100])
  assert.throws(()=>design({...narrow,w:256.3}),/stretti/)
  const shallow={...p,t:18.1,d:142.2}
  assert.equal(byId(design(shallow),'Z3').a,40)
  assert.throws(()=>design({...shallow,d:142.1}),/zoccolo/)
})

test('Casi non realizzabili e valori errati rifiutati prima del calcolo', () => {
  assert.throws(()=>validate({...newProject(),mat:['rovere']}),/Formato/)
  for(const b of [null,[],false,1,'vano'])
    assert.throws(()=>validate({...newProject(),bays:[b]}),/vano/i)
  for (const bad of [
    {name:'  '},{v:2},{w:NaN},{h:Infinity},{mat:'constructor'},{t:'18'},{d:122.12},
    {w:300},{base:20},{base:400,h:420},{d:110},{bays:[]},{bays:Array(7).fill({n:0,doors:0,levels:[]})},
    {count:2.5},{method:'incastro'},{grain:0},{gap:0},{fixed:1},
  ]) assert.throws(()=>design({...newProject(),...bad}))
  for (const bad of [
    {n:2.1},{doors:3},{levels:[] ,n:-1},{levels:[39.9]},{levels:[55,114.9]},
    {levels:[450,880.1]},{levels:[30,100,500]},{levels:[100,'500']},{levels:{}}
  ]) {
    const p=newProject()
    Object.assign(p.bays[0],bad)
    assert.throws(()=>validate(p))
  }
  for (const bad of [{saw:'altra'},{tsc:0},{dewalt:2.333},{h:100,trim:50}])
    assert.throws(()=>design(newProject(0,bad)))
})

test('Assiemi da uno a sei vani con spessori decimali, fughe, zoccoli e schiene variabili', () => {
  for (let i=0;i<96;i++) {
    const p=newProject()
    Object.assign(p,{t:18+(i%8)*0.7,w:2000+i/10,h:2300+i,d:500+i,
      base:i%3===0?0:72.5,back:i%4===0?0:6.5,fixed:i%5!==0,
      bays:Array.from({length:1+i%6},(_,j)=>({n:(i+3*j)%13,doors:(i+j)%3,levels:[]}))})
    if(i%12>=6) p.widths=p.bays.slice(1).map((_,j)=>210+(i+j)/10)
    const d=design(p)
    checkAssembly(p,d)
    assert.deepEqual(d.issues,[])
    checkJoints(p,d)
  }
})
