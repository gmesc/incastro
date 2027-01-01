import test from 'node:test'
import assert from 'node:assert/strict'
import {design,round,readProject,validate} from '../src/mobile.js'
import {newProject} from './storico.js'
import {profiles,inventoryText,catalog} from '../src/domino.js'
import {shelfCheck} from '../src/verifiche.js'
import {compare} from '../src/assistente.js'

test('DF 500. Sei formati nominali, soli fine corsa previsti e fondo cieco in faccia',()=>{
  for(const [t,key,a,b] of [[13,'4x20',10,10],[17.9,'4x20',10,10],[18,'5x30',15,15],
    [19,'6x40',25,15],[22.9,'6x40',25,15],[23,'6x40',20,20],[24,'8x40',20,20],
    [28,'8x50',25,25],[30,'10x50',25,25],[50,'10x50',25,25]]){
    const q=profiles(t).find(o=>o.key===key)
    assert(q)
    assert.equal(q.edgeDepth,a)
    assert.equal(q.faceDepth,b)
    assert.equal(a+b,q.length)
    assert.equal(q.width,q.d+13)
    assert.equal(q.edgeStop,q.d===4?20:a)
    assert.equal(q.faceStop,q.d===4?20:b)
  }
  assert.deepEqual(profiles(12.9),[])
  for(let t=8;t<=50;t+=.1)for(const pr of profiles(round(t))){
    assert(pr.skin>=3&&pr.cheek>=pr.d)
    assert([15,20,25].includes(pr.edgeStop))
    assert(pr.d!==5||pr.edgeStop<=20)
  }
})
test('Il carico cambia misura e numero. La reazione tiene conto del peso proprio una sola volta',()=>{
  const p=newProject(),row=m=>m.joints.find(j=>j.edge==='R1.1')
  const m=design(p),j=row(m)
  assert.equal(m.joints.length,22)
  assert.equal(m.mortises.length,80)
  assert.equal(m.tenons.length,40)
  assert.equal(inventoryText(m.inventory),'40 da 6 × 40')
  assert.equal(j.mass,shelfCheck(p,m)[0].mass)
  assert.equal(j.force,(20+.36*.3*.02*650)*9.80665/2)
  assert.equal(j.perTenon,j.force/2)
  assert.deepEqual(j.marks,[50,250])
  p.load.mode='center'
  assert.equal(row(design(p)).force,j.force)
  p.load.kg=5
  const light=design(p)
  assert.equal(row(light).profile.key,'5x30')
  assert.equal(light.joints[0].profile.key,'6x40')
  assert.equal(inventoryText(light.inventory),'20 da 5 × 30 · 20 da 6 × 40')
  p.load.kg=40
  const heavy=design(p)
  assert.deepEqual(row(heavy).marks,[50,150,250])
  assert.equal(heavy.tenons.length,50)
  assert.equal(row(heavy).perTenon,row(heavy).force/3)
  assert.deepEqual(m.parts,heavy.parts)
  assert.equal(compare(p).current.dowels,50)
  p.domino.step=14
  assert.equal(row(design(p)).marks.length,4)
  p.load.kg=0
  p.domino.pitch=90
  assert.equal(row(design(p)).marks.length,4)
  p.fixed=false
  assert(!row(design(p)))
  assert(design(p).joints.every(j=>j.force===null))
})
test('Vecchi progetti mantengono 5 × 30 e posizioni manuali fino alla scelta esplicita',()=>{
  const {domino,...old}=newProject(1)
  old.count=3
  const opened=readProject(old)
  assert.equal(opened.domino.mode,'manual')
  const m=design(opened)
  assert.deepEqual(m.joints.filter(j=>j.face==='D1').map(j=>j.marks),[[50,187,324],[90,227,364]])
  assert(m.joints.every(o=>o.profile.key==='5x30'))
  assert(m.auto.joints.every(o=>o.profile.key==='6x40'))
  assert.deepEqual(readProject(opened),opened)
  for(const bad of [{size:'12x100'},{step:0},{pitch:-1},{mode:'x'},{fit:'x'}]){
    assert.throws(()=>validate({...opened,domino:{...domino,...bad}}))
  }
  for(const bad of [null,true,{},[],undefined])assert.throws(()=>readProject({...opened,domino:bad}))
  opened.t=16
  assert(design(opened).issues.length)
  assert(design(opened).auto.joints.length)
  opened.domino.mode='auto'
  assert(design(opened).joints.length>0)
  assert(design(opened).joints.every(j=>j.profile.key==='4x20'))
})
test('Blocco totale con spazio o spessore insufficienti, giunti esclusi e cambio di misura manuale',()=>{
  const p=newProject()
  for(const adjust of [{t:12.9},{margin:150},{load:{...p.load,kg:900}}]){
    const m=design({...p,...adjust})
    assert(m.issues.length)
    for(const key of ['joints','inventory','tenons','mortises'])assert.equal(m[key].length,0)
    assert.deepEqual(m.byPart,{})
  }
  const off=design({...p,method:'none',t:8})
  assert.equal(off.issues.length+off.joints.length+off.tenons.length+off.auto.joints.length,0)
  for(const o of catalog){
    Object.assign(p.domino,{mode:'manual',size:o.key})
    const m=design({...p,t:30})
    assert.equal(m.inventory[0].key,o.key)
    assert(m.joints.every(j=>j.profile.key===o.key))
  }
})
test('Due file ravvicinate in un divisorio usano il massimo dei due conteggi. Gli altri giunti restano indipendenti',()=>{
  const p=newProject(1)
  p.d=440;p.t=30;p.domino.fit='play'
  p.widths=[180,780]
  p.load.kg=25
  const m=design(p),pair=m.joints.filter(j=>j.face==='D1')
  assert.equal(m.issues.length,0)
  assert.equal(pair.length,2)
  assert.notEqual(pair[0].byLoad,pair[1].byLoad)
  for(const j of pair){
    assert.equal(j.shift,49)
    assert.equal(j.marks.length,3)
  }
  for(const a of pair[0].marks)for(const b of pair[1].marks)assert(Math.abs(a-b)>=49)
  p.load.kg=65
  assert.match(design(p).issues.join(' '),/file opposte/)
})
test('Ingombri delle mortase su fianchi, divisori e piani, con e senza scanalatura',()=>{
  let checked=0
  for(const t of [13,16,18.2,19,20,23,24,28,30,45]){
    for(const topFit of ['between','cover'])for(const bottomFit of ['between','cover'])
    for(const backMode of ['applied','groove'])for(const fit of ['tight','play']){
      const p={...newProject(1),topFit,bottomFit,backMode,t,d:545}
      p.load.kg=36;p.domino.fit=fit
      const m=design(p)
      assert.equal(m.issues.length,0)
      for(const part of m.parts){
        const holes=m.byPart[part.id]||[],bounds=[]
        for(const hole of holes){
          checked++
          const {point,axis,sign,d,width,depth}=hole
          const lo=point.map((x,k)=>k===axis?x+Math.min(0,sign*depth):x-(k===2?width:d)/2)
          const hi=point.map((x,k)=>k===axis?x+Math.max(0,sign*depth):x+(k===2?width:d)/2)
          assert.equal(round(point[axis]),round(part.xyz[axis]+(sign>0?0:part.size[axis])))
          assert(lo.every((x,k)=>round(x-part.xyz[k])>=0))
          assert(hi.every((x,k)=>round(x-part.xyz[k]-part.size[k])<=0))
          if(part.groove)assert(round(lo[2]-part.xyz[2])>m.groove.offset+m.groove.width)
          assert(width===d+13+(hole.face&&hole.index&&fit==='play'?6:0))
          for(const b of bounds)assert(lo.some((x,k)=>x>b.hi[k]||hi[k]<b.lo[k]))
          bounds.push({lo,hi})
        }
      }
      for(const [i,o] of m.tenons.entries()){
        const [a,b]=m.mortises.slice(2*i,2*i+2)
        assert.deepEqual(a.point,b.point)
        assert.equal(a.sign,-b.sign)
        assert.equal(o.length,a.depth+b.depth)
        assert.equal(round(o.center[o.axis]-o.sign*o.length/2),round(a.point[o.axis]+a.sign*a.depth))
        assert.equal(round(o.center[o.axis]+o.sign*o.length/2),round(b.point[o.axis]+b.sign*b.depth))
      }
    }
  }
  assert(checked>10000)
})
