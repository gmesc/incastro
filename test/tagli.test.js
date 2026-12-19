import test from 'node:test'
import assert from 'node:assert/strict'
import {plan} from '../src/tagli.js'

const stock = {w:2440, h:1220, kerf:3.2, trim:5}
const panel = (id, a, b, props = {}) => ({id, name:id, a,b, t:18, material:'Betulla', grain:true, ...props})
const near = (x,y) => Math.abs(x - y) < 1e-6
const sameBox = (a,b) => ['x','y','w','h'].every(key => near(a[key],b[key]))
const area = p => p.w * p.h

// Simula le passate senza usare il codice del motore. Ogni taglio deve poter
// essere eseguito dall'inizio alla fine su una singola sezione già separata.
function replay(parts, stock, result) {
  const {w,h,trim} = stock
  let total = 0
  const seen = [...result.unplaced]
  for (const sheet of result.sheets) {
    assert.equal(sheet.w,w)
    assert.equal(sheet.h,h)
    const initial = {x:trim,y:trim,w:w-2*trim,h:h-2*trim}
    const free = [initial]
    function take(box) {
      const index = free.findIndex(r => sameBox(r,box))
      assert.notEqual(index,-1,'Rettangolo non disponibile ' + JSON.stringify(box))
      return free.splice(index,1)[0]
    }
    let sawdust = 0
    for (const cut of sheet.cuts) {
      const r = take(cut.section)
      const kerf=cut.kerf??stock.kerf
      if(stock.saw==='mixed'){
        assert.equal(kerf,stock[cut.saw])
        assert.equal(sheet.cuts[0].saw,'tsc')
        if(cut.saw==='dewalt'){
          if(cut.axis==='x'||r.w<r.h)assert(cut.length<=(stock.cross||0)+1e-6)
          else assert(cut.size<=stock.fence+1e-6)
          assert(Math.max(r.w,r.h)<=stock.benchMax+1e-6)
        }
      }
      const {axis, size, length, x, y} = cut
      assert.ok(axis === 'x' || axis === 'y')
      const vertical = axis === 'x'
      assert.ok(near(length, vertical ? r.h : r.w))
      assert.ok(size > 0)
      assert.ok(near(x, r.x + (vertical ? size : 0)))
      assert.ok(near(y, r.y + (vertical ? 0 : size)))
      const rest = (vertical ? r.w : r.h) - size - kerf
      assert.ok(rest >= -1e-6)
      free.push(vertical ? {...r,w:size} : {...r,h:size})
      if (rest > 1e-7) free.push(vertical
        ? {...r,x:x+kerf,w:rest}
        : {...r,y:y+kerf,h:rest})
      sawdust += length * kerf
    }
    let used = 0
    for (const item of sheet.items) {
      const p = parts.find(p => p.id === item.id)
      assert.equal(p.material,sheet.material)
      assert.equal(p.t,sheet.t)
      assert.equal(item.w, item.rotated ? p.b : p.a)
      assert.equal(item.h, item.rotated ? p.a : p.b)
      assert.equal(item.grain,p.grain !== false)
      if (p.grain !== false) assert.equal(item.rotated,false)
      take(item)
      seen.push(p.id)
      used += area(item)
    }
    let leftovers = 0
    for (const offcut of sheet.offcuts) {
      assert.ok(offcut.w > 0 && offcut.h > 0)
      take(offcut)
      leftovers += area(offcut)
    }
    assert.equal(free.length,0)
    assert.ok(Math.abs(used + sawdust + leftovers - area(initial)) < 0.001)
    assert.ok(near(used / (w*h), sheet.yield))
    total += used
  }
  assert.deepEqual(seen.sort(),parts.map(p => p.id).sort())
  assert.ok(near(result.yield, result.sheets.length ? total/(w*h*result.sheets.length) : 0))
}

function run(parts, s = stock) {
  const result = plan(parts,s)
  replay(parts,s,result)
  return result
}

test('Scorta invalida e distinta vuota', () => {
  assert.deepEqual(plan([],stock), {sheets:[], unplaced:[], yield:0})
  for (const bad of [{w:'2000'},{h:NaN},{trim:610},{trim:-1},{kerf:-1},{kerf:Infinity}])
    assert.deepEqual(plan([panel('A',1,1)],{...stock,...bad}),
      {sheets:[], unplaced:['A'], yield:0})
  const {unplaced} = run([panel('A',NaN,40),panel('B',100,0),panel('C',1,2,{t:-1}),panel('D',100,200)])
  assert.deepEqual(unplaced,['A','B','C'])
})

test('Il rettangolo esatto è senza passate e la resa include il rifilo', () => {
  const result = run([panel('A',2430,1210)])
  assert.equal(result.sheets.length,1)
  const [s] = result.sheets
  assert.deepEqual(s.cuts,[])
  assert.deepEqual(s.offcuts,[])
  assert.deepEqual(s.items,[{id:'A',w:2430,h:1210,x:5,y:5,rotated:false,grain:true}])
  assert.equal(result.yield,2430*1210/(2440*1220))
})

test('Serve un solco intero anche sull’ultimo bordo. Si ammette un avanzo nullo', () => {
  const parts = [panel('A',2426.8,1210),panel('B',2426.81,1210),panel('C',2430,1207)]
  const result = run(parts)
  assert.deepEqual(result.unplaced,['B','C'])
  assert.equal(result.sheets.length,1)
  assert.deepEqual(result.sheets[0].offcuts,[])
  assert.deepEqual(result.sheets[0].cuts,[{axis:'x',x:2431.8,y:5,length:1210,size:2426.8,
    section:{x:5,y:5,w:2430,h:1210}}])
})

test('Rotazione solo con consenso esplicito, incluse misure fuori formato', () => {
  const parts = [panel('A',350,2000), panel('B',350,2000,{grain:false}),
    panel('C',2450,1500,{grain:false}), panel('D',350,2000,{grain:undefined})]
  const result = run(parts)
  assert.deepEqual(result.unplaced,['A','C','D'])
  assert.equal(result.sheets[0].items[0].rotated,true)
})

test('Foglio suddiviso con solco condiviso e zero sfridi, anche con lama nulla', () => {
  for (const kerf of [0,2,2.4]) {
    const parts = ['A','B','C','D'].map(id => panel(id,600,600))
    const result = run(parts,{w:1210+kerf,h:1210+kerf,trim:5,kerf})
    assert.equal(result.sheets.length,1)
    assert.equal(result.sheets[0].cuts.length,3)
    assert.equal(result.sheets[0].offcuts.length,0)
  }
})

test('Gruppi distinti per materiale e spessore, resa aggregata e nessuna mutazione', () => {
  const parts = Object.freeze([
    panel('A',200,400),panel('B',200,400,{t:6}),
    panel('C',200,400,{material:'Bambù'}),panel('D',500,500),
  ].map(Object.freeze))
  const result = run(parts,Object.freeze(stock))
  assert.equal(result.sheets.length,3)
  assert.deepEqual(plan(parts,stock),result)
})

test('Nove ripiani in un solo foglio anche con rotazione libera', () => {
  for (const grain of [true,false]) {
    const parts = Array.from({length:9},(_,i) => panel('P'+i,800,400,{grain}))
    const result = run(parts)
    assert.equal(result.sheets.length,1)
    assert.deepEqual(result.unplaced,[])
  }
})

test('L’orientamento con minore scarto immediato può costare un foglio in più', () => {
  for (const [w,h] of [[1003.2,603.2],[603.2,1003.2]]) {
    const parts = ['A','B','C','D'].map(id => panel(id,500,300,{grain:false}))
    const result = run(parts,{w,h,kerf:3.2,trim:0})
    assert.equal(result.sheets.length,1)
    assert.equal(result.sheets[0].cuts.length,3)
    assert.deepEqual(result.sheets[0].offcuts,[])
  }
})

test('Riproduzione e bilancio delle aree su 100 distinte generate con seme fisso', () => {
  let seed = 71731
  function random(max) {
    seed = (Math.imul(1664525,seed) + 1013904223) >>> 0
    return Math.floor(seed / 2**32 * max)
  }
  for (let n = 0; n < 100; n++) {
    const parts = Array.from({length:2+random(40)},(_,i) =>
      panel('R'+i, 20+random(26000)/10, 20+random(14000)/10, {
        grain:Boolean(random(2)), t:[6,18,18][random(3)],
        material:['MDF','Betulla','Betulla'][random(3)]
      }))
    run(parts,{...stock,trim:random(200)/10,kerf:random(50)/10})
  }
})

test('TSC + DWE. Ricostruzione indipendente di 100 sequenze con due solchi diversi',()=>{
  let seed=65,count=0
  const choose=n=>(seed=seed*16807%2147483647)%n
  for(let i=0;i<100;i++){
    const tsc=1+choose(200)/100,dewalt=1.5+choose(180)/100
    const benchMax=600+choose(1400)
    const stock={saw:'mixed',tsc,dewalt,kerf:tsc,w:2500,h:1250,trim:choose(15),fence:500+choose(325),cross:choose(500),benchMax}
    const parts=Array.from({length:10+choose(50)},(_,k)=>panel('P'+k,50+choose(14500)/10,30+choose(8000)/10,{grain:choose(2)===1}))
    const r=run(parts,stock)
    count+=r.sheets.flatMap(s=>s.cuts.filter(c=>c.saw==='dewalt')).length
  }
  assert(count>200)
})

test('Ricorso alla TSC quando nella sezione ridotta non ci sta il solco DWE',()=>{
  const s={w:600,h:300,trim:0,tsc:1.8,dewalt:3,kerf:1.8,saw:'mixed',fence:825,benchMax:800,cross:500}
  const r=run([panel('A',598.1,298.1)],s)
  assert.deepEqual(r.sheets[0].cuts.map(c=>c.saw),['tsc','tsc'])
  const c=run([panel('A',400,220)],s)
  assert.deepEqual(c.sheets[0].cuts.map(c=>c.saw),['tsc','dewalt'])
  assert.equal(plan([panel('A',300,150)],{...s,dewalt:NaN}).unplaced.length,1)
})
