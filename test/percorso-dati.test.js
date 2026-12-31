// Scritture del percorso sulle composizioni: dati, riferimenti e appoggi.
import test from 'node:test'
import assert from 'node:assert/strict'
import {assemble,readKitchen,kitchenExample,shellOf} from '../src/cucina.js'
import {setHanging} from '../src/sospensioni.js'
import {patterns,makePattern} from '../src/modelli-modulari.js'
import {joinStructure} from '../src/struttura-comune.js'
import {editFile,arrangeModules,placeUnit,hangUnit} from '../src/percorso-composizione.js'
const open=file=>{const clean=readKitchen(structuredClone(file));return {file:clean,ctx:{...assemble(clean),file:clean}}}
const write=({file,ctx},i,key,value,extra={})=>readKitchen(editFile(structuredClone(file),i,key,value,{ctx,mode:'shell',...extra}))

test('Percorso · lo spessore cambia l’ingombro e non la cassa, se le misure sono della cassa',()=>{
  const s=open(kitchenExample()),d=shellOf(s.file.modules[0].q).d
  assert.equal(shellOf(write(s,0,'t',22).modules[0].q).d,d)
  assert.equal(write(s,0,'t',22,{mode:'outer'}).modules[0].q.d,s.file.modules[0].q.d)
})
test('Percorso · i moduli in appoggio seguono l’altezza nella stessa scrittura',()=>{
  const s=open(makePattern('gradini')),before=s.ctx.units
  const k=write(s,0,'shell.h',shellOf(s.file.modules[0].q).h+50),after=assemble(k)
  assert.deepEqual(after.conflicts,s.ctx.conflicts)
  assert.ok(after.units.some((u,i)=>u.y===before[i].y+50))
})
test('Percorso · con i pannelli in comune spessore e profondità valgono per tutte le casse',()=>{
  const joined=joinStructure(makePattern('madia')),s=open(joined.file||joined)
  const k=write(s,0,'shell.d',shellOf(s.file.modules[0].q).d+50)
  assert.equal(new Set(k.modules.map(a=>shellOf(a.q).d)).size,1)
  assert.doesNotThrow(()=>assemble(k))
})
test('Percorso · riordino e rimozione aggiornano vena e serraggi locali',()=>{
  const file=kitchenExample();for(const [i,a] of file.modules.entries())a.joinId=i+1
  file.matching={ids:['M01-A1.1','M02-A1.1']};file.fastenerOverrides={'U1-F1|U1-B1':'x','U2-F1|U2-B1':'y'}
  const moved=structuredClone(file);arrangeModules(moved,0,'moveModule',1)
  assert.deepEqual(moved.matching.ids,['M02-A1.1','M01-A1.1'])
  const cut=structuredClone(file);arrangeModules(cut,0,'removeModule',0)
  assert.deepEqual(cut.matching.ids,['M01-A1.1']);assert.deepEqual(Object.keys(cut.fastenerOverrides),['U2-F1|U2-B1'])
})
test('Percorso · una base spostata sotto il piano annulla la verifica della dima',()=>{
  const file=makePattern('atlante');for(const t of file.tops)for(const c of t.cuts)c.checked=true
  const s=open(file);for(const t of s.file.tops)for(const c of t.cuts)c.checked=true
  assert.ok(write(s,0,'shell.w',s.file.modules[0].q.w+50).tops[0].cuts.every(c=>!c.checked))
})

const xs=(k,skip)=>assemble(k).units.filter(u=>u.index!==skip).map(u=>[u.index,u.x])
const joinedOf=id=>{const r=joinStructure(makePattern(id));return open(r.file||r)}
const ids=patterns.map(p=>p.id)
test('Percorso · un modulo che cambia fila non sposta gli altri, in nessun modello',()=>{
  let done=0
  for(const k of [kitchenExample(),...ids.map(id=>makePattern(id))]){
    const s=open(k)
    if(s.file.sharedPanels||s.file.island)continue
    for(const [i,a] of s.file.modules.entries()){
      const tries=[]
      if(!a.q.builtin&&!a.q.family&&!a.q.base&&!s.ctx.units[i].wall){
        if(i)tries.push(()=>placeUnit(s.file,i,'stack',s.ctx))
        tries.push(()=>readKitchen(hangUnit(structuredClone(s.file),i,e=>setHanging(e.q,'mode','cleat'))))
      }
      if(!s.ctx.units[i].wall)tries.push(()=>write(s,i,'module.type','wall'))
      for(const run of tries){
        let next
        try{next=run()}catch(e){assert.match(e.message,/M\d\d|modul|cassa|schiena|scanalatura|Serve|coprizoccolo/i);continue}
        if(next.island)continue
        assert.deepEqual(xs(next,i),xs(s.file,i));done++
      }
    }
  }
  assert.ok(done>10,'prove riuscite '+done)
})
test('Percorso · nicchia unita: altezza, spessore, larghezza e materiale si cambiano da ogni modulo',()=>{
  const s=joinedOf('nicchia'),n=s.file.modules.length
  for(let i=0;i<n;i++){
    for(const t of [19,20,22])assert.equal(new Set(write(s,i,'t',t).modules.map(a=>a.q.t)).size,1)
    for(const w of [10,-10]){const k=write(s,i,'shell.w',s.file.modules[i].q.w+w);assert.equal(k.modules[i].q.w,s.file.modules[i].q.w+w);assert.deepEqual(assemble(k).conflicts,[])}
    for(const mat of ['rovere','noce','bianco','mdf'])assert.doesNotThrow(()=>assemble(write(s,i,'mat',mat)))
    assert.doesNotThrow(()=>assemble(write(s,i,'grain',false)))
    if(s.file.modules[i].q.base)for(const b of [70,90])assert.doesNotThrow(()=>assemble(write(s,i,'base',b)))
  }
})
test('Percorso · il piano si scollega anche con i pannelli in comune',()=>{
  for(const id of ['tavola','bar']){const s=joinedOf(id),k=write(s,0,'linkTop',false);assert.ok(!k.island);assert.doesNotThrow(()=>assemble(k))}
})
