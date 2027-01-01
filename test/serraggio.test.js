import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {design,readProject} from '../src/mobile.js'
import {newProject} from './storico.js'
import {setBackMode,isBackJoint} from '../src/schiena.js'
import {readKitchen,assemble,batchDrawings,kitchenRows} from '../src/cucina.js'
import {allPockets} from '../src/ferramenta.js'
import {overlap} from '../src/interferenze.js'
import {materials} from '../src/consumi.js'
import {buildOperations} from '../src/processo.js'
import {assemblyGuide} from '../src/percorso.js'
import {glueReview,tolerances} from '../src/tolleranze.js'
import {placedComponents} from '../src/kit3d.js'
import {connectorGeometry} from '../src/connettori3d.js'
import {kitInfo,kitInstructions} from '../src/kit-domino.js'
import {pageSVG} from '../src/tavole.js'
import {connectorRows} from '../src/connettori.js'
import {fasteningModes,fasteningChoices,dryFit,setFastening} from '../src/serraggio.js'
import {setCam,camCatalogue} from '../src/eccentrici.js'
import {jointChoices,chooseFastener} from '../src/giunti-locali.js'

function box(){
  const q={...newProject(4),w:540,h:320,d:320,t:18,method:'domino',topFit:'cover',bottomFit:'cover'}
  q.bays[0].n=0
  setBackMode(q,'dominoInner',18)
  q.backInset=5
  return q
}
const stack=fastening=>readKitchen({format:'incastro-cucina',version:2,sharedPanels:{fullTop:false},
  name:'A secco',level:1440,fastening,modules:[0,302].map(rise=>({type:'custom',q:box(),space:0,rise}))})

test('Due schiene interne anche senza tasselli di scocca, quattro lati e nessuna sede doppia sul passante',()=>{
  for(const method of ['none','domino']){
    const k=stack('mixed')
    for(const entry of k.modules)entry.q.method=method
    const r=assemble(k),m=r.model
    const rows=m.joints.filter(isBackJoint)
    assert.equal(rows.length,8)
    for(const id of ['M01-S1','M02-S1']){
      const part=m.parts.find(o=>o.id===id)
      assert.equal(part.xyz[2],-315)
      assert.equal(rows.filter(j=>j.edge===id).length,4)
      assert.ok(m.byPart[id].every(h=>h.point[2]===-306))
      assert.equal(m.connectors.byPart[id],undefined)
    }
    assert.equal(r.units.reduce((n,u)=>n+u.sharedTenons,0),m.tenons.length)
    const horizontal=m.parts.filter(o=>o.xyz[1]===302&&o.kind==='H')
    assert.deepEqual(horizontal.map(o=>o.id),['RP1'])
    const both=m.byPart.RP1.filter(o=>isBackJoint(m.joints[o.joint]))
    assert.ok(both.length>=4)
    assert.equal(new Set(both.map(o=>o.sign)).size,2)
    assert.equal(new Set(both.map(o=>o.point[0])).size,both.length)
    assert.equal(m.mortises.length,m.tenons.length*2)
    assert.deepEqual(m.issues,[])
    const ctx={...r,file:k}
    assert.ok(tolerances(ctx).some(t=>t.label.includes('Residuo DOMINO')))
    assert.ok(glueReview(ctx,undefined,[]).rows.every(t=>t.state!=='stop'))
  }
  const q=box()
  q.back=9
  assert.match(design(q).issues.join(' '),/spessore/)
  q.back=15
  assert.equal(design(q).joints.filter(isBackJoint).length,4)
})

test('Scelta salvata e reversibile · M6 dove accessibile e scelta alternativa su tutto il mobile',()=>{
  const counts={m6:{m6:4},mixed:{m6:4,cam34:4},mixedD8:{m6:4,msv:2},cam34:{cam34:8},d8:{kv:4,msv:2},domino:{},glued:{},manual:{}}
  for(const [key] of fasteningModes){
    const file=readKitchen(JSON.parse(JSON.stringify(stack(key))))
    const ctx={...assemble(file),file,combined:true},m=ctx.model,plan=m.connectors
    assert.equal(file.fastening,key)
    assert.equal(readProject({...box(),fastening:key}).fastening,key)
    const count={}
    for(const g of plan.groups){
      count[g.key]=(count[g.key]||0)+1
      assert.ok(kitInstructions(kitInfo(plan,g)).length)
      if(g.key==='msv'){
        assert.equal(g.members.length,3)
        assert.equal(g.holes.length,5)
        assert.ok(g.holes[2].through)
        assert.equal(g.holes[2].part,'RP1')
        assert.equal(g.holes[0].point[2],g.holes[3].point[2])
      }
    }
    assert.deepEqual(count,counts[key])
    if(key==='m6'){
      assert.equal(plan.missing.length,4)
      assert.ok(plan.missing.every(p=>p.key==='m6'))
    }else assert.deepEqual(plan.missing,[])
    const csv=connectorRows(plan)
    const pages=batchDrawings(ctx)
    assert.equal(pages.flatMap(p=>p.locks||[]).length,csv.length)
    for(const p of pages)assert.doesNotMatch(pageSVG(p),/NaN|undefined|Infinity/)
    if(key==='manual')continue
    for(const part of m.parts){
      const holes=allPockets(m,part.id)
      for(const [i,h] of holes.entries())for(const other of holes.slice(0,i))
        if(!h.kit||h.kit!==other.kit)assert.ok(!overlap(h,other),part.id+' · '+h.id+' / '+other.id)
    }
    assert.equal(kitchenRows(ctx).slice(1).reduce((n,row)=>n+row.at(-1),0),plan.cuts.length)
    const ops=buildOperations(ctx)
    assert.deepEqual(ops.supplies,materials(file,m))
    if(key==='glued')assert.match(JSON.stringify(ops.supplies),/Adesivo per tasselli/)
    else assert.doesNotMatch(JSON.stringify(ops.supplies),/Adesivo per tasselli/)
    for(const [key,title] of [['msv','MSV D8'],['kv','KV D8'],['m6','Vite M6'],['cam34','Eccentrico Ø15']])
      assert.equal(Number(ops.supplies.find(row=>row[0].startsWith(title))?.[1]||0),count[key]||0)
    const steps=assemblyGuide(ctx)
    assert.equal(steps.flatMap(s=>s.kits).length,plan.groups.length)
    assert.equal(steps.flatMap(s=>s.joints).length,m.joints.length)
    assert.deepEqual(steps.flatMap(s=>s.ids).sort(),m.parts.map(o=>o.id).sort())
    if(key==='glued')assert.match(JSON.stringify(steps),/incoll/)
    else assert.doesNotMatch(JSON.stringify([steps,glueReview(ctx,undefined,[])]),/incoll|della colla/)
  }
  assert.throws(()=>readProject({...box(),fastening:'errato'}),/serraggio/)
  assert.equal(design(box()).connectors,undefined)
})

test('Catalogo eccentrici · codici, quote, cambio tirante, convalida e distinta',()=>{
  assert.deepEqual(fasteningChoices({}).map(([k])=>k),['domino','glued','cam34','m6','d8','manual'])
  assert.ok(fasteningChoices({fastening:'mixed'}).some(([k])=>k==='mixed'))
  const file=setFastening(stack('domino'),'cam34')
  const codes=camCatalogue().prodotti.map(a=>a.codice_produttore_mpn)
  for(const [housing,bolt,diameter,depth,axis,bore,center,pilot] of [
    ['262.26.033','262.27.920',15,12.5,8,8,24,8.5],
    ['262.26.033','262.28.928',15,12.5,8,8,34,11.5],
    ['262.17.020','262.28.188',12,9.5,6,5,34,12.5]
  ]){
    setCam(file,'camHousing',housing)
    setCam(file,'camBolt',bolt)
    const saved=readKitchen(JSON.parse(JSON.stringify(file)))
    assert.deepEqual(saved.eccentric,{housing,bolt})
    assert.ok(codes.includes(housing)&&codes.includes(bolt))
    const ctx=assemble(saved),plan=ctx.model.connectors
    assert.deepEqual(plan.missing,[])
    assert.equal(plan.groups.length,8)
    for(const g of plan.groups){
      const [edge,recess,entry]=g.holes
      assert.deepEqual([recess.d,recess.depth,Math.abs(recess.point[recess.axis]-edge.point[recess.axis]),edge.d,edge.depth,entry.depth],
        [diameter,depth,axis,bore,center,pilot])
    }
    for(const out of [materials(saved,ctx.model),connectorRows(plan),kitInstructions(kitInfo(plan,plan.groups[0])),batchDrawings(ctx).map(p=>pageSVG(p))]){
      for(const code of [housing,bolt])assert.ok(JSON.stringify(out).includes(code),code)
    }
  }
  assert.throws(()=>readProject({...box(),eccentric:{housing:'262.17.020',bolt:'262.27.920'}}),/compatibili/)
  assert.throws(()=>readKitchen({...file,eccentric:null}),/compatibili/)
  setCam(file,'camHousing','262.26.035')
  assert.match(assemble(file).model.connectors.missing[0].reason,/19 mm/)
})
test('Dima con eccentrico da 15 a 34 mm e M6 svasata · assi coincidenti e modelli contenuti nelle sedi',()=>{
  for(const fastening of ['mixed','cam34']){
    const {connectors:plan}=design({...box(),fastening})
    assert.equal(plan.groups.length,4)
    for(const g of plan.groups){
      const [edge,recess,entry]=g.holes
      const cam=g.key==='cam34'
      assert.equal(cam,fastening==='cam34')
      assert.equal(edge.d,cam?8:6.6)
      assert.equal(recess.d,cam?15:10)
      assert.equal(recess.depth,cam?13.7:16)
      assert.equal(entry.d,cam?5:6.6)
      assert.equal(entry.depth,cam?11.5:18)
      assert.equal(Math.abs(recess.point[edge.axis]-edge.point[edge.axis]),cam?34:28)
      assert.equal(Math.abs(recess.point[recess.axis]-edge.point[recess.axis]),cam?9.5:9)
      assert.equal(edge.point[edge.run],entry.point[edge.run])
      assert.equal(entry.through,!cam)
      if(!cam)assert.equal(entry.flare,12)
    }
    checkBodies(plan)
  }
})
test('I solidi dei tiranti corti e degli inserti da 12 e 15 rimangono nelle sedi',()=>{
  for(const housing of ['262.17.020','262.26.033','262.26.035']){
    const q=setCam({...box(),t:19,fastening:'cam34'},'camHousing',housing)
    if(housing!=='262.17.020')setCam(q,'camBolt','262.27.920')
    const {connectors}=design(q)
    assert.ok(connectors.groups.length)
    checkBodies(connectors)
  }
})
function checkBodies(plan){
  for(const body of placedComponents(plan)){
    const holes=plan.pockets.filter(h=>h.kit===body.kit)
    const geo=connectorGeometry(body.shape),attr=geo.attributes.position
    for(let j=0;j<attr.count;j++){
      const point=new Vector3().fromBufferAttribute(attr,j).applyMatrix4(body.matrix).toArray()
      const inHole=h=>{
        const v=point.map((x,k)=>x-h.point[k])
        const depth=v[h.axis]*h.sign
        v[h.axis]=0
        const radius=Math.max(h.d/2,(h.flare||0)/2-depth)
        return depth>=-.002&&depth<=h.depth+.002&&Math.hypot(...v)<=radius+.002
      }
      assert.ok(holes.some(inHole),body.id+' · '+point.join('/'))
    }
    geo.dispose()
  }
}

test('Intervallo D8 e fori incompatibili · segnala senza sostituire la ferramenta scelta',()=>{
  const q={...box(),t:16,method:'none',fastening:'d8'}
  setBackMode(q,'none')
  const m=design(q)
  assert.equal(m.connectors.groups.length,0)
  assert.equal(m.connectors.missing.length,4)
  assert.ok(m.connectors.missing.every(h=>h.reason.includes('18 a 28')))
  q.fastening='cam34'
  assert.equal(design(q).connectors.groups.length,4)
  q.fastening='manual'
  assert.equal(design(q).connectors.groups.length,0)
})

const contacts=file=>jointChoices(file,file.modules?assemble(file).model:design(file)).filter(q=>!q.back)
const roundtrip=file=>readKitchen(JSON.parse(JSON.stringify(file)))
test('Giunti 3D · la scelta sul singolo contatto prevale sul progetto e aggiorna sedi, distinta e CSV',()=>{
  const base={...box(),fastening:'mixed'}
  const before=contacts(base)
  assert.equal(before.length,4)
  assert.ok(before.every(q=>q.kit.key==='m6'))
  const next=readProject(JSON.parse(JSON.stringify(chooseFastener(base,before[1],'cam34'))))
  assert.equal(base.fastenerOverrides,undefined)
  assert.equal(next.eccentric,undefined)
  const fresh=chooseFastener({...base,fastening:'domino'},before[1],'cam34')
  assert.deepEqual(fresh.eccentric,{housing:'262.26.033',bolt:'262.28.928'})
  delete fresh.eccentric
  assert.equal(chooseFastener(fresh,before[2],'cam34').eccentric,undefined)
  const after=contacts(next)
  assert.deepEqual(after.map(q=>q.kit.key),['m6','cam34','m6','m6'])
  assert.deepEqual(after.map(q=>q.ref),before.map(q=>q.ref))
  assert.equal(after[1].custom,'cam34')
  const m=design(next)
  assert.deepEqual(m.connectors.missing,[])
  assert.equal(connectorRows(m.connectors).length,12)
  const list=materials(next,m)
  assert.equal(list.find(([n])=>n.startsWith('Vite M6'))[1],'3')
  assert.equal(list.find(([n])=>n.startsWith('Eccentrico'))[1],'1')
  next.fastening='d8'
  assert.deepEqual(contacts(next).map(q=>q.kit.key),['kv','cam34','kv','kv'])
  const restored=chooseFastener(next,after[1],'auto')
  assert.ok(!restored.fastenerOverrides)
  assert.ok(contacts(restored).every(q=>q.kit.key==='kv'))
})

test('Giunti 3D · MSV su due lati genera un solo kit e può tornare a due scelte indipendenti',()=>{
  const base=stack('mixed')
  const first=contacts(base).find(q=>q.opposite)
  const second=first.opposite
  assert.equal(first.face,'RP1')
  assert.notDeepEqual(first.pin,second.pin)
  const inaccessible=chooseFastener(base,first,'m6')
  const problem=contacts(inaccessible).find(q=>q.ref===first.ref)
  assert.match(problem.problem.detail,/Accesso/)
  assert.equal(problem.kit,undefined)
  const next=roundtrip(chooseFastener(base,second,'msv'))
  assert.deepEqual(next.fastenerOverrides,{[first.ref]:'msv',[second.ref]:'msv'})
  const rows=contacts(next)
  const chosen=rows.find(q=>q.ref===first.ref)
  assert.equal(chosen.kit.key,'msv')
  assert.equal(chosen.kit,chosen.opposite.kit)
  assert.equal(new Set(rows.map(q=>q.kit.id)).size,7)
  const split=roundtrip(chooseFastener(next,chosen,'kv'))
  assert.deepEqual(split.fastenerOverrides,{[first.ref]:'kv'})
  const pair=contacts(split).find(q=>q.ref===first.ref)
  assert.equal(pair.opposite.kit.key,'cam34')
  assert.equal(pair.opposite.custom,undefined)
  const both=roundtrip(chooseFastener(split,pair.opposite,'cam34'))
  assert.deepEqual(both.fastenerOverrides,{[first.ref]:'kv',[second.ref]:'cam34'})
  const m=assemble(both).model
  assert.equal(m.connectors.groups.length,8)
  assert.deepEqual(m.connectors.missing,[])
  for(const p of m.parts){
    const cuts=allPockets(m,p.id)
    for(const [i,h] of cuts.entries())for(const other of cuts.slice(0,i))
      if(!h.kit||h.kit!==other.kit)assert.ok(!overlap(h,other))
  }
  assert.throws(()=>chooseFastener(next,rows.find(q=>!q.opposite),'msv'),/allineati/)
})

test('Giunti 3D · i riferimenti seguono i moduli spostati, senza migrare verso moduli nuovi o copie',()=>{
  const base=stack('mixedD8')
  const original=contacts(base).find(q=>q.opposite&&q.edge.startsWith('M01-'))
  const edited=roundtrip(chooseFastener(base,original,'cam34'))
  edited.modules.reverse()
  const changed=contacts(roundtrip(edited)).find(q=>q.custom)
  assert.equal(changed.ref,original.ref)
  assert.ok(changed.edge.startsWith('M02-'))
  assert.equal(changed.kit.key,'cam34')
  assert.equal(changed.opposite.kit.key,'kv')
  delete edited.modules[1].joinId
  const replaced=roundtrip(edited)
  assert.deepEqual(replaced.modules.map(u=>u.joinId),[2,3])
  assert.ok(!contacts(replaced).some(q=>q.custom))
  const missing=assemble(replaced).model.connectors.missing
  assert.equal(missing.length,1)
  assert.equal(missing[0].ref,original.ref)
  assert.equal(missing[0].orphan,true)
  edited.modules[1].joinId=edited.modules[0].joinId
  assert.throws(()=>roundtrip(edited),/duplicato/)
})

test('Giunti 3D · scelta su vecchio file, quantità supplementari e validazione del JSON',()=>{
  const base=box(),chosen=contacts({...base,fastening:'manual'})[1]
  assert.equal(design(base).connectors,undefined)
  const file=readProject(chooseFastener(base,chosen,'m6'))
  assert.ok(dryFit(file))
  assert.equal(design(file).connectors.groups.length,1)
  file.order={kv:1}
  const items=contacts(file)
  assert.equal(items.filter(q=>q.kit?.key==='m6').length,1)
  assert.equal(items.filter(q=>q.kit?.key==='kv').length,1)
  assert.equal(items[1].kit.key,'m6')
  const restored=chooseFastener(file,items[1],'auto')
  assert.equal(dryFit(restored),false)
  for(const fastenerOverrides of [null,[],{'F1|F1':'kv'},{'F1|B1':'auto'},{'A+B':'cam34'},{'F1|S1':3}])
    assert.throws(()=>readProject({...base,fastenerOverrides}),/giunto/)
})

test('Giunti 3D · la schiena interna riceve solo il serraggio esplicito scelto, con controllo dello spessore',()=>{
  const base={...box(),fastening:'mixed'}
  const before=design(base),back=jointChoices(base,before).filter(q=>q.back)
  assert.equal(back.length,4)
  assert.ok(back.every(q=>!q.kit))
  for(const item of back)for(const kind of ['cam34','kv','m6']){
    const file=chooseFastener(base,item,kind)
    const m=design(file)
    assert.equal(m.connectors.groups.length,before.connectors.groups.length+1)
    assert.equal(m.connectors.missing.length,0)
    assert.deepEqual(m.tenons,before.tenons)
    const selected=jointChoices(file,m).find(q=>q.ref===item.ref)
    assert.equal(selected.kit.key,kind)
    assert.deepEqual(selected.point,selected.kit.holes[0].point)
    for(const id of selected.kit.members){
      const holes=allPockets(m,id)
      for(const h of holes.filter(h=>h.kit===selected.kit.id))
        for(const other of holes.filter(o=>o.kit!==h.kit))assert.ok(!overlap(h,other))
    }
    const thinner={...file,back:15}
    const problem=jointChoices(thinner,design(thinner)).find(q=>q.ref===item.ref)
    assert.equal(problem.kit,undefined)
    assert.ok(problem.problem.detail)
  }
})

test('Solo DOMINO · conserva mortase e tasselli, esclude il kit e segue il punto quando cambia la regola',()=>{
  const base={...box(),fastening:'mixed'}
  const before=design(base),first=contacts(base)[0]
  assert.equal(first.kit.key,'m6')
  const edited=readProject(JSON.parse(JSON.stringify(chooseFastener(base,first,'domino'))))
  assert.deepEqual(edited.fastenerOverrides,{[first.ref]:'domino'})
  const m=design(edited)
  assert.deepEqual(m.tenons,before.tenons)
  assert.deepEqual(m.mortises,before.mortises)
  assert.deepEqual(m.inventory,before.inventory)
  assert.equal(m.connectors.groups.length,3)
  assert.equal(connectorRows(m.connectors).length,9)
  assert.equal(materials(edited,m).find(([title])=>title.startsWith('Barilotto'))[1],'3')
  for(const [fastening] of fasteningModes){
    const file={...edited,fastening}
    const selected=contacts(file).find(q=>q.ref===first.ref)
    assert.equal(selected.kit,undefined)
    assert.equal(selected.problem,undefined)
    assert.equal(selected.domino.count,first.domino.count)
    assert.equal(selected.custom,'domino')
    const restored=chooseFastener(file,selected,'auto')
    assert.deepEqual(design(restored).connectors,design({...base,fastening}).connectors)
  }
})

test('Solo DOMINO · separa un MSV, conserva la scelta sull’altro lato e permette tutti i punti senza kit',()=>{
  const base=stack('mixedD8'),first=contacts(base).find(q=>q.opposite)
  const shared=roundtrip(chooseFastener(base,first,'msv'))
  const chosen=contacts(shared).find(q=>q.ref===first.ref)
  let file=roundtrip(chooseFastener(shared,chosen,'domino'))
  const selected=contacts(file).find(q=>q.ref===first.ref)
  assert.deepEqual(file.fastenerOverrides,{[selected.ref]:'domino'})
  assert.equal(selected.kit,undefined)
  assert.equal(selected.opposite.kit.key,'kv')
  assert.equal(selected.opposite.custom,undefined)
  file=chooseFastener(file,selected.opposite,'cam34')
  assert.equal(contacts(file).find(q=>q.ref===first.ref).custom,'domino')
  for(const q of jointChoices(file,assemble(file).model))file=chooseFastener(file,q,'domino')
  file=roundtrip(file)
  const ctx={...assemble(file),file,combined:true}
  const {model:m}=ctx
  assert.deepEqual(m.tenons,assemble(base).model.tenons)
  assert.deepEqual(m.connectors.missing,[])
  assert.equal(m.connectors.dominoOnly.length,m.joints.length)
  assert.deepEqual(m.connectors.groups,[])
  assert.deepEqual(m.connectors.cuts,[])
  assert.deepEqual([...placedComponents(m.connectors)],[])
  const steps=assemblyGuide(ctx)
  assert.equal(steps.flatMap(s=>s.fits).filter(s=>s.includes('Solo DOMINO')).length,m.joints.length)
  assert.doesNotMatch(JSON.stringify(steps),/Serraggio incompleto|riferimenti K|incollare/)
  assert.doesNotMatch(JSON.stringify(buildOperations(ctx).supplies),/Barilotto|Eccentrico|Vite M6|KV D8|MSV D8|Adesivo/)
})

test('Solo DOMINO · blocca i kit manuali sul contatto e segnala tasselli rimossi e riferimenti persi',()=>{
  const base=stack('manual')
  const item=contacts(base)[0]
  const file=roundtrip(chooseFastener(base,item,'domino'))
  file.order={kv:1}
  const choices=contacts(file)
  assert.equal(choices.find(q=>q.ref===item.ref).kit,undefined)
  assert.equal(choices.filter(q=>q.kit?.key==='kv').length,1)
  delete file.order
  for(const u of file.modules)u.q.method='none'
  const missing=contacts(file).find(q=>q.ref===item.ref)
  assert.equal(missing.domino,undefined)
  assert.throws(()=>chooseFastener(file,missing,'domino'),/Nessun tassello/)
  assert.match(missing.problem.detail,/Nessun tassello/)
  const ctx={...assemble(file),file,combined:true}
  assert.match(buildOperations(ctx).warn.join(' '),/Solo DOMINO/)
  assert.deepEqual(ctx.model.connectors.groups,[])
  const orphan=roundtrip({...base,fastenerOverrides:{'U91-F1|U91-C1':'domino'}})
  const changed={...assemble(orphan),file:orphan,combined:true}
  assert.ok(changed.model.connectors.missing[0].orphan)
  assert.match(buildOperations(changed).warn.join(' '),/Solo DOMINO/)
})

test('Solo DOMINO generale · sospende gli ordini senza cancellarli e crea solo i fissaggi indicati in 3D',()=>{
  const order={kv:2,kv32:1,msv:1,msv32:1,extra8:5,ev:1,fv:2,extra14:2,wide14:2}
  const source={...box(),method:'none',order,fastening:'manual'}
  const file=readProject(setFastening(structuredClone(source),'domino'))
  assert.equal(file.method,'domino')
  assert.deepEqual(file.order,order)
  assert.ok(dryFit(file))
  const before=design(file)
  assert.equal(before.joints.length,8)
  assert.deepEqual(before.connectors.groups,[])
  assert.deepEqual(before.connectors.missing,[])
  assert.deepEqual(before.connectors.cuts,[])
  assert.ok(jointChoices(file,before).every(q=>q.dominoOnly&&!q.custom&&q.domino&&!q.kit))
  assert.doesNotMatch(JSON.stringify(materials(file,before)),/Adesivo per tasselli|KV D8|MSV|D14|complementare|Ancoragg|Eccentrico|Barilotto/)
  const [a,b,c]=contacts(file)
  let changed=chooseFastener(file,a,'m6')
  changed=chooseFastener(changed,b,'cam34')
  changed=readProject(JSON.parse(JSON.stringify(chooseFastener(changed,c,'kv'))))
  const m=design(changed)
  assert.equal(changed.fastening,'domino')
  assert.deepEqual(m.tenons,before.tenons)
  assert.deepEqual(m.mortises,before.mortises)
  assert.deepEqual(m.connectors.groups.map(g=>g.key),['m6','cam34','kv'])
  assert.deepEqual(m.connectors.missing,[])
  assert.equal(m.connectors.dominoOnly.length,5)
  assert.equal(connectorRows(m.connectors).length,9)
  const supplies=materials(changed,m)
  assert.equal(supplies.find(([name])=>name.startsWith('KV D8'))[1],'1')
  assert.doesNotMatch(JSON.stringify(supplies),/D14|complementare|MSV/)
  for(const item of contacts(changed).filter(o=>o.custom))changed=chooseFastener(changed,item,'auto')
  assert.deepEqual(design(changed).connectors,before.connectors)
  assert.deepEqual(changed.order,order)
  assert.ok(design(setFastening(changed,'manual')).connectors.groups.length)
})

test('Solo DOMINO generale · un MSV scelto occupa due lati, il ripristino torna ai tasselli anche sui passanti',()=>{
  const source=stack('mixedD8')
  for(const u of source.modules)u.q.method='none'
  const file=roundtrip(setFastening(source,'domino'))
  assert.ok(file.modules.every(u=>u.q.method==='domino'))
  assert.equal(file.fastenerOverrides,undefined)
  const start=assemble(file).model
  assert.equal(start.connectors.dominoOnly.length,16)
  const first=contacts(file).find(q=>q.opposite)
  const chosen=roundtrip(chooseFastener(file,first,'msv'))
  const model=assemble(chosen).model
  assert.deepEqual(model.connectors.groups.map(g=>g.key),['msv'])
  assert.equal(model.connectors.cuts.length,5)
  assert.equal(model.connectors.dominoOnly.length,14)
  assert.deepEqual(model.tenons,start.tenons)
  const pair=contacts(chosen).find(q=>q.ref===first.ref)
  assert.ok(!pair.dominoOnly&&!pair.opposite.dominoOnly)
  const split=roundtrip(chooseFastener(chosen,pair.opposite,'kv'))
  const left=contacts(split).find(q=>q.ref===first.ref)
  assert.ok(left.dominoOnly&&!left.custom)
  assert.equal(left.opposite.kit.key,'kv')
  assert.equal(assemble(split).model.connectors.groups.length,1)
  const clean=roundtrip(chooseFastener(chosen,pair,'auto'))
  assert.deepEqual(assemble(clean).model.connectors,start.connectors)
  const noWood=roundtrip({...file,modules:file.modules.map(u=>({...u,q:{...u.q,method:'none'}}))})
  const plan=assemble(noWood).model.connectors
  assert.equal(plan.groups.length,0)
  assert.equal(plan.dominoOnly.length,8)
  assert.equal(plan.missing.length,8)
  assert.ok(plan.missing.every(t=>t.key==='domino'&&t.detail.includes('Nessun tassello')))
})

test('Giunti 3D · due tipi, quote vincolate, interferenze e ripristino',()=>{
  const base={...box(),fastening:'domino'},q=contacts(base)[0]
  const make=(a,b)=>readProject(JSON.parse(JSON.stringify(chooseFastener(base,q,[{key:'m6',at:a},{key:'kv',at:b}]))))
  const file=make(90.5,210),m=design(file)
  assert.deepEqual(m.connectors.missing,[])
  assert.equal(m.connectors.cuts.length,6)
  assert.deepEqual(contacts(file)[0].positions.map(o=>o.at).sort((a,b)=>a-b),[90.5,210])
  assert.equal(design(make(90,90)).connectors.missing.length,1)
  assert.ok(design({...file,d:190}).connectors.missing.length)
  const auto=contacts(make(null,null))[0].positions
  assert.equal(auto.length,2)
  assert.ok(Math.abs(auto[1].at-auto[0].at)>65)
  const mixed=contacts(make(null,100))[0].positions
  assert.equal(mixed.length,2)
  assert.equal(mixed.find(o=>o.key==='kv').at,100)
  assert.equal(design(chooseFastener(file,contacts(file)[0],'auto')).connectors.groups.length,0)
})

test('Giunti 3D · due MSV passanti producono due kit e le stesse quote sui due lati',()=>{
  const base=stack('domino'),q=contacts(base).find(o=>o.opposite)
  const file=roundtrip(chooseFastener(base,q,[110,210].map(at=>({key:'msv',at}))))
  const m=assemble(file).model
  assert.deepEqual(m.connectors.missing,[])
  assert.equal(m.connectors.cuts.length,10)
  const pair=contacts(file).find(o=>o.ref===q.ref)
  for(const side of [pair,pair.opposite])assert.deepEqual(side.positions.map(o=>o.at),[110,210])
})

const schema=(layout,key='m6',n=layout.match(/S/g)?.length||1)=>Array.from({length:n},(_,i)=>({key,at:null,...(!i?{layout}:{})}))
test('Schema 400 mm · sequenze, fresate, quantità, affiancamento e ripristino',()=>{
  const base={...newProject(4),d:400,fastening:'domino'},q=contacts(base)[0],initial=design(base)
  for(const [layout,wood,locks] of [
    ['DSD',[50,350],[200]],['SDS',[200],[50,350]],['SDDS',[150,250],[50,350]],
    ['DSDSD',[50,200,350],[125,275]],['replace',[50,350],[200]],['near',[50,200,350],null]
  ]){
    const file=readProject(JSON.parse(JSON.stringify(chooseFastener(base,q,schema(layout)))))
    const m=design(file),choice=contacts(file)[0]
    assert.deepEqual(m.connectors.missing,[])
    assert.deepEqual(m.joints[0].marks,wood)
    assert.equal(m.tenons.length,initial.tenons.length-3+wood.length)
    assert.equal(m.inventory.reduce((n,o)=>n+o.n,0),m.tenons.length)
    assert.equal(m.mortises.length,2*m.tenons.length)
    if(locks)assert.deepEqual(choice.positions.map(o=>o.at),locks)
    else assert.ok(Math.min(...wood.map(v=>Math.abs(v-choice.positions[0].at)))<40)
    assert.deepEqual(design(chooseFastener(file,choice,'auto')).tenons,initial.tenons)
  }
  assert.throws(()=>chooseFastener(base,q,[{key:'m6',at:null,layout:'SDS'}]),/Schema/)
})
test('Schemi · sostituzione completa e annullamento di una sola serie incompatibile',()=>{
  const base={...newProject(4),d:400,fastening:'domino'},[q,b]=contacts(base)
  const file=chooseFastener(base,q,schema('replace','m6',3))
  const m=design(file)
  assert.deepEqual(m.connectors.missing,[])
  assert.equal(contacts(file)[0].domino,undefined)
  assert.ok(m.tenons.every(t=>m.joints[t.joint].marks[t.index]!==undefined))
  const invalid=chooseFastener(file,b,[{key:'m6',at:10,layout:'DSD'}])
  const bad=design(invalid)
  assert.equal(bad.connectors.missing[0].ref,b.ref)
  assert.deepEqual(bad.tenons,m.tenons)
})
test('Schemi · MSV comune e distinta dei moduli con passante',()=>{
  const base=stack('domino'),q=contacts(base).find(o=>o.opposite)
  const file=roundtrip(chooseFastener(base,q,schema('SDDS','msv')))
  const {model:m,units}=assemble(file)
  assert.deepEqual(m.connectors.missing,[])
  assert.equal(m.connectors.groups.length,2)
  assert.equal(units.reduce((n,u)=>n+u.sharedTenons,0),m.tenons.length)
  const item=contacts(file).find(o=>o.ref===q.ref)
  assert.deepEqual(item.positions,item.opposite.positions)
  assert.equal(item.domino.count,2)
})

test('Schema generale · resta nel file, si adatta alla profondità e rispetta le singole eccezioni',()=>{
  const jointPattern={name:'Ripiano lungo',layout:'SDDS'}
  const file=readProject({...newProject(4),d:400,fastening:'mixed',jointPattern})
  const q=contacts(file)[0]
  assert.deepEqual(q.positions.map(o=>o.at),[50,350])
  assert.equal(q.custom,undefined)
  assert.equal(q.inherited[0].layout,'SDDS')
  assert.equal(file.fastenerOverrides,undefined)
  const local=chooseFastener(file,q,[{key:'cam34',layout:'DSD',at:170}])
  const changed=readProject(JSON.parse(JSON.stringify({...local,d:420,jointPattern:{name:'Secondo',layout:'SDS'}})))
  const [a,b]=contacts(changed)
  assert.equal(a.positions[0].at,170)
  assert.equal(a.positions[0].key,'cam34')
  assert.deepEqual(b.positions.map(o=>o.at),[50,370])
  const reset=chooseFastener(changed,a,'auto')
  assert.equal(reset.fastenerOverrides,undefined)
  assert.deepEqual(contacts(reset)[0].positions.map(o=>o.at),[50,370])
  const simple=setFastening(structuredClone(changed),'domino')
  assert.equal(design(simple).connectors.groups.length,1)
  assert.deepEqual(simple.jointPattern,changed.jointPattern)
  assert.throws(()=>readProject({...file,jointPattern:{name:'Errato',layout:'DDD'}}),/Schema/)
  assert.throws(()=>readProject({...file,jointPattern:{name:'<test>',layout:'DSD'}}),/Schema/)
})

test('Schema generale · sfalsamento, passanti condivisi e ritorno alla regola su composizione',()=>{
  for(const fastening of ['mixed','mixedD8']){
    const f=roundtrip({...stack(fastening),jointPattern:{name:'Prova',layout:'DSD'}})
    const m=assemble(f).model
    assert.deepEqual(m.connectors.missing,[])
    assert.equal(m.connectors.patternSkipped,undefined)
    assert.equal(f.fastenerOverrides,undefined)
    const pair=contacts(f).find(q=>q.opposite)
    assert.ok(pair.inherited&&pair.opposite.inherited)
    if(fastening==='mixed')assert.notEqual(pair.positions[0].at,pair.opposite.positions[0].at)
    else assert.equal(pair.positions[0].id,pair.opposite.positions[0].id)
    const local=roundtrip(chooseFastener(f,pair,'domino'))
    const q=contacts(local).find(o=>o.ref===pair.ref)
    assert.ok(q.dominoOnly&&!q.inherited)
    const reset=roundtrip(chooseFastener(local,q,'auto'))
    assert.deepEqual(assemble(reset).model.connectors.cuts,m.connectors.cuts)
  }
})

test('Schema generale · i contatti corti conservano il serraggio automatico e segnalano il limite',()=>{
  const file={...newProject(1),fastening:'mixed',jointPattern:{name:'Lungo',layout:'DSDSD'}}
  const m=design(file)
  assert.deepEqual(m.connectors.missing,[])
  const skipped=contacts(file).filter(o=>o.skipped)
  assert.ok(skipped.length&&skipped.every(o=>o.c.length<100&&o.positions.length===1&&!o.inherited))
  assert.ok(contacts(file).filter(o=>o.inherited).every(o=>o.positions.length===2))
})
