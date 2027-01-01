import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {design,readProject,validate,fromTemplate,round,stockOf} from '../src/mobile.js'
import {newProject} from './storico.js'
import {shelfLoad,loadCaption} from '../src/misure.js'
import {availableProfiles} from '../src/domino.js'
import {compare} from '../src/assistente.js'
import {shelfCheck} from '../src/verifiche.js'
import {loadPath} from '../src/appoggi.js'
import {mortiseRows,jointSection} from '../src/scheda.js'
import {jointSample} from '../src/giunto3d.js'
import {book} from '../src/stampa.js'
import {plan} from '../src/tagli.js'
import {exportOBJ} from '../src/scambio.js'
import {readReference} from '../src/riferimento.js'
import {recognize} from '../src/riconoscimento.js'
import {jointDetail} from '../src/dettaglio.js'
const demo=async()=>readProject(JSON.parse(await readFile(new URL('../Esempi/Libreria DOMINO.incastro.json',import.meta.url))))
const near=(a,b)=>assert(Math.abs(a-b)<.00001,a+' ≠ '+b)
const output=(p,m)=>book(p,m,plan(m.parts,stockOf(p)))

test('Carichi per ripiano distinti dal carico generale. Lo zero non eredita il valore predefinito',()=>{
  const p=newProject()
  p.bays[0].loads=[0,45]
  assert.deepEqual(readProject(p),p)
  assert.equal(loadCaption(p),'0–45 kg per ripiano')
  const m=design(p)
  assert.equal(shelfLoad(p,'R1.1').kg,0)
  assert.equal(shelfLoad(p,'R1.2').kg,45)
  assert.equal(shelfLoad(p,'R2.1').kg,20)
  assert.equal(m.joints.find(j=>j.edge==='R1.1').profile.key,'5x30')
  assert.deepEqual(m.joints.find(j=>j.edge==='R1.2').marks,[50,150,250])
  const [heavy,middle,empty]=shelfCheck(p,m)
  assert.deepEqual(heavy.ids,['R1.2'])
  assert.equal(middle.kg,20)
  assert.equal(empty.live,0)
  near(loadPath(p,m).total,m.joints.reduce((s,j)=>s+(j.force||0),0))
  p.estimate.split=true
  const {rows}=compare(p)
  const two=rows.find(r=>r.bay)
  assert(two)
  assert.deepEqual(two.q.bays[0].loads,[0,45])
  assert.deepEqual(two.q.bays[1].loads,[0,45])
  assert.notEqual(two.q.bays[0].loads,two.q.bays[1].loads)
  for(const loads of [null,{},'0',[1,2,3],[true],[-1],[1001],[1.11],['10']]){
    p.bays[0].loads=loads
    assert.throws(()=>readProject(p))
  }
})
test('Prezzo per formato e cambio fresa conteggiati una volta, anche dopo il salvataggio',async()=>{
  const p=await demo()
  const a=compare(p).current
  assert.equal(a.cutterChanges,1)
  assert.equal(a.dowels,50)
  assert.equal(a.mortises,100)
  assert.equal(a.prices.dowels,8)
  Object.assign(p.estimate,{price5x30:.113,price6x40:.284,cutter:7})
  const b=compare(readProject(p)).current
  assert.equal(b.prices.dowels,12.83)
  assert.equal(b.time.cutter,7)
  near(b.minutes-a.minutes,4)
  assert.deepEqual(a.material,b.material)
  p.estimate.price6x40=-1
  assert.throws(()=>validate(p))
})
test('La scelta rispetta la dotazione di frese e la conserva quando si cambia modello',()=>{
  const p=newProject()
  p.domino.bit6=false
  assert.deepEqual(availableProfiles(p).map(o=>o.key),['4x20','5x30'])
  assert.equal(design(p).inventory[0].key,'5x30')
  assert.equal(fromTemplate(2,p).domino.bit6,false)
  p.domino.bit5=false
  assert.equal(design(p).inventory[0].key,'4x20')
  p.domino.mode='manual'
  assert.match(design(p).issues[0],/fresa/)
  p.domino.mode='auto'
  p.domino.bit4=false
  assert.equal(design(p).mortises.length,0)
  assert.equal(compare(p).current.status,'excluded')
  p.domino.bit4=1
  assert.throws(()=>validate(p))
})
test('Suola a 10 mm. Spostamento solidale di mortase, tassello e asse in faccia su tutti i montaggi',async()=>{
  for(const reference of ['center','low','high'])for(const topFit of ['between','cover'])for(const bottomFit of ['between','cover']){
    const p=await demo()
    Object.assign(p,{topFit,bottomFit})
    p.domino.reference=reference
    const m=design(p),delta={center:9.5,low:10,high:9}[reference]
    assert.equal(m.issues.length,0)
    for(const [i,j] of m.joints.entries()){
      near(j.at-j.lo,delta)
      near(j.profile.cheek,(reference==='center'?9.5:9)-j.profile.d/2)
      const src=m.parts.find(o=>o.id===j.edge)
      const dst=m.parts.find(o=>o.id===j.face)
      const hardware=m.tenons.filter(o=>o.joint===i)
      assert.equal(hardware.length,j.marks.length)
      for(const peg of hardware){
        const k=3-peg.axis-(peg.run??2)
        near(peg.point[k],src.xyz[k]+delta)
        near(peg.center[k],dst.xyz[k]+j.at)
        const sample=jointSample(m,i,peg.index)
        near(sample.parts[0].xyz[1],-delta)
        assert.equal(sample.peg.center[0],(j.profile.faceDepth-j.profile.edgeDepth)/2)
        assert.equal(sample.pockets[0].sign,-1)
        assert.equal(sample.pockets[1].sign,1)
      }
      assert.doesNotMatch(jointSection(p,j,m),/NaN|Infinity|undefined/)
    }
    const html=output(p,m)
    assert.match(html,reference==='center'?/metà spessore, 9,5 mm/:reference==='low'?/dal basso sui piani/:/dall’alto sui piani/)
    assert.match(html,/8 da 5 × 30/)
    assert.match(html,/42 da 6 × 40/)
  }
  const p=newProject()
  p.domino.reference='high'
  assert.deepEqual(availableProfiles({...p,t:18}).map(o=>o.key),['4x20','5x30'])
  assert.match(design({...p,t:15}).issues[0],/decentrato/)
  p.domino.reference='wrong'
  assert.throws(()=>validate(p))
})
test('CSV e stampa usano le profondità reali. La tacca della fresa corta resta distinta',()=>{
  const p={...newProject(),t:16}
  p.domino.fit='wide'
  const m=design(p)
  assert.equal(m.issues.length,0)
  const rows=mortiseRows(p,m)
  assert.equal(rows.length,m.mortises.length+1)
  assert(rows.every(r=>r.length===rows[0].length))
  for(const [i,h] of m.mortises.entries()){
    const row=rows[i+1]
    assert.equal(row[1],h.id)
    assert.equal(row[4],h.part)
    assert.equal(row[11],4)
    assert.equal(row[12],h.index&&h.face?27:17)
    assert.equal(row[13],10)
    assert.equal(row[14],20)
    assert.equal(row[15],h.face?'6':'')
    assert(!row.join(' ').match(/NaN|undefined/))
  }
  assert.match(output(p,m),/tacca 20 produce 10 mm/)
  p.t=30;p.margin=30
  const high=design(p)
  assert(high.joints.every(o=>o.family==='plinth'?o.marks.length===1&&o.rearGap>=2*o.profile.d:o.pitchMin===53&&o.border===36.5&&o.rearGap>=20))
})
test('Rilettura di asole con gioco di 6 e 10 mm. Centri, profondità e differenze di apertura restano misurabili',async()=>{
  const p=await demo(),file=await readFile(new URL('../Esempi/Libreria DOMINO.obj',import.meta.url),'utf8')
  assert.equal(file,exportOBJ(design(p),'assembly'))
  for(const fit of ['play','wide']){
    p.domino.fit=fit
    const m=design(p)
    const obj=exportOBJ(m,'mortises')
    const result=recognize(await readReference(new File([obj],'Mobile.obj')))
    assert.equal(result.unknown,0)
    assert.equal(result.panels.length,m.parts.length)
    assert.equal(result.collisions,0)
    const joins=result.joints.filter(o=>o.pairs)
    assert.equal(joins.length,m.joints.length)
    const slots=joins.flatMap(o=>o.pairs)
    assert.equal(slots.length,m.tenons.length)
    assert.equal(slots.filter(q=>q.play).length,m.tenons.length-m.joints.length)
    for(const {f,g,play} of slots){
      near(f.center[0],g.center[0]);near(f.center[1],g.center[1]);near(f.center[2],g.center[2])
      if(play)assert.equal(play,fit==='play'?6:10)
      assert([30,40].includes(round(f.depth+g.depth)))
    }
    assert.match(jointDetail(joins[0]),/differenza/)
  }
})


test('Le correzioni proposte verificano tutto il mobile, conservano il carico e non si applicano da sole',async()=>{
  const {correctionOptions}=await import('../src/scheda.js')
  const p=await demo()
  p.t=30;p.domino.fit='wide'
  const before=structuredClone(p)
  const m=design(p)
  assert.match(m.issues[0],/365 mm/)
  const options=correctionOptions(p,m)
  assert.deepEqual(options.map(o=>o.key),['tight','margin'])
  assert.deepEqual(options.map(o=>design(o.q).tenons.length),[50,60])
  assert.equal(options[1].q.margin,37.8)
  for(const {q,inventory} of options){
    assert.deepEqual(q.bays,p.bays)
    assert.deepEqual(q.load,p.load)
    assert.deepEqual(design(q).parts,m.parts)
    assert.deepEqual(design(q).inventory,inventory)
  }
  assert.deepEqual(before,p)
  p.bays[0].loads[0]=1000
  assert.equal(correctionOptions(p,design(p)).length,0)
})
test('Con giochi al centesimo le quote dei centri al decimo non invadono la riserva posteriore',async()=>{
  const p=await demo()
  for(let k=0;k<100;k++){
    p.groove.clearance=k/100
    const m=design(p)
    assert.equal(m.issues.length,0)
    for(const j of m.joints){
      assert(round(j.usable-j.marks.at(-1))>=j.border)
      for(const z of j.marks)near(z*10,Math.round(z*10))
    }
  }
})
test('Inserto oblungo riconosciuto solo nella sua sede, senza usare i nomi degli oggetti',async()=>{
  const p=newProject(2)
  const m=design(p)
  const read=async body=>recognize(await readReference(new File([body],'pezzi.obj')))
  const content=exportOBJ(m,'assembly').replace(/^o .*$/gm,'o Legno')
  const good=await read(content)
  assert.equal(good.inserts.length,m.tenons.length)
  assert.equal(good.unknown,0)
  const start=content.lastIndexOf('o Legno')
  const loose=content.slice(0,start)+content.slice(start).replace(/^v ([-.\d]+) /gm,(_,x)=>'v '+(Number(x)+.5)+' ')
  const bad=await read(loose)
  assert.equal(bad.inserts.length,m.tenons.length-1)
  assert(bad.unknown>0)
  assert.equal(bad.panels.length,m.parts.length)
  const broken=await read(content.replace(/f [0-9 ]+\n$/,''))
  assert.equal(broken.inserts.length,m.tenons.length-1)
  assert(broken.unknown>0)
})
