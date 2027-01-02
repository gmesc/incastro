import test from 'node:test'
import assert from 'node:assert/strict'
import {newProject,readProject,design} from '../src/mobile.js'
import {generateModule,newKitchen,assemble,readKitchen} from '../src/cucina.js'
import {conRetro} from './retro-esempio.js'
import {withPaint,setSheet} from '../src/colore.js'
import {chooseAssembly} from '../src/montaggio-automatico.js'
import {sharePlan} from '../src/unione.js'
import {documentForSave} from '../src/formato.js'

const json=v=>JSON.parse(JSON.stringify(v))
const bases=(n=2)=>readKitchen({...newKitchen(),modules:Array.from({length:n},()=>generateModule('base'))})
const scene=file=>({...assemble(file),file})
const share=file=>sharePlan(file,scene(file)).file

test('File · anche la singola novità cambia la versione, mentre i file compatibili restano leggibili',()=>{
  const plain=newProject()
  assert.equal(documentForSave(plain).v,1)
  for(const p of [conRetro(),withPaint(plain,{S1:{lo:'#ae3e24'}}),setSheet(plain,'#ababab'),
    ...['ess','max','min','mid'].map(clamping=>({...plain,fastening:'d8',clamping})),
    {...plain,fastenerOverrides:{'C1|F1':[{key:'kv',at:null,wood:[60,245]}]}}]){
    const raw=json(documentForSave(p))
    assert.equal(raw.v,2)
    assert.equal(p.v,1)
    assert.deepEqual(readProject(raw),readProject(p))
  }
  assert.throws(()=>readProject({...plain,v:3}))
})
test('File · salvataggio e riapertura di bancone, composizione e fianco comune',()=>{
  const p=chooseAssembly(setSheet(withPaint(conRetro(),{S1:{lo:'#ae3e24'},'RT1.1':{hi:'#464caf'}}),'#ababab'),'mixed')
  const k=bases(),joined=share(bases())
  assert.equal(documentForSave(k).version,1)
  assert.equal(documentForSave(joined).version,2)
  k.modules[0]={type:'custom',q:p,space:0}
  joined.modules[0].q=withPaint(joined.modules[0].q,{F1:{lo:'#464caf'}})
  for(const composition of [readKitchen(k),readKitchen(chooseAssembly(joined,'mixed'))]){
    const raw=json(documentForSave(composition))
    assert.equal(raw.version,3)
    const back=readKitchen(raw)
    assert.deepEqual(back,composition)
    assert.deepEqual(assemble(back).model.parts.map(o=>o.id),assemble(composition).model.parts.map(o=>o.id))
    assert.deepEqual(json(documentForSave(back)),raw)
    assert.throws(()=>readKitchen({...raw,version:4}))
  }
  assert.equal(design(readProject(json(documentForSave(p)))).parts.length,85)
})

import {makePattern} from '../src/modelli-modulari.js'
import {editFile} from '../src/percorso-composizione.js'
import {equippedKitchen} from '../src/cucina.js'
const edit=(file,index,key,value)=>readKitchen(editFile(structuredClone(file),index,key,value,{ctx:scene(file),mode:'shell'}))
test('Dime · il lavello traslato di 10 mm sotto un piano immutato richiede una nuova conferma',()=>{
  const k=edit(makePattern('atlante'),0,'module.out',10)
  for(const c of k.tops[0].cuts)c.checked=true
  assert.equal(k.tops[0].cuts.length,2)
  const next=edit(k,1,'module.out',10)
  assert.equal(next.tops[0].d,k.tops[0].d)
  assert.deepEqual(next.tops[0].cuts.map(c=>c.checked),[false,false])
  assert.ok(edit(k,1,'mat','mdf').tops[0].cuts.every(c=>c.checked))
  assert.ok(k.tops[0].cuts.every(c=>c.checked))
})
test('Dime · si controllano entrambe le direzioni rispetto al piano fisso',()=>{
  const k=equippedKitchen()
  for(const c of k.tops[0].cuts)c.checked=true
  assert.equal(k.tops[0].cuts.length,3)
  for(const [key,value] of [['module.space',40],['module.out',5]]){
    assert.ok(edit(k,0,key,value).tops[0].cuts.every(c=>!c.checked))
  }
})

test('Fianco comune · il cambio di materiale e di spessore rispetta la base separata',()=>{
  const raw=bases(3)
  raw.modules[2].space=300
  const k=share(raw),mats=f=>f.modules.map(m=>m.q.mat)
  assert.deepEqual(mats(edit(k,0,'mat','mdf')),['mdf','mdf','betulla'])
  assert.deepEqual(mats(edit(k,2,'mat','noce')),['betulla','betulla','noce'])
  const n=edit(k,1,'t',21)
  assert.deepEqual(n.modules.map(m=>m.q.t),[21,21,18])
  assert.equal(assemble(n).units[2].x,assemble(k).units[2].x)
})
test('Fila · M01 non prende il posto di M02 spingendola a destra',()=>{
  const k=bases()
  k.modules[0].side='rear'
  k.modules[1].q.w=800
  assert.throws(()=>edit(k,0,'module.side','front'),/M01.*M02/)
  k.modules[1].space=700
  assert.deepEqual(assemble(edit(k,0,'module.side','front')).units.map(u=>u.x),[0,700])
})

import {patterns} from '../src/modelli-modulari.js'
import {previewContext} from '../src/strumenti.js'
import {phases,problems} from '../src/percorso-unico.js'
import {changeSupport} from '../src/appoggio-terra.js'
import {initialDetail} from '../src/dettagli.js'
import {fusePlan} from '../src/unione.js'
test('Riepilogo · ogni avviso con un rinvio porta a un comando disponibile nel modulo indicato',()=>{
  for(const {id} of patterns){
    const ctx=previewContext(makePattern(id))
    for(const {index} of ctx.units)for(const p of problems(ctx,[],index)){
      if(p.stay)continue
      const u=ctx.units[p.index??index],s={ctx,index:u.index,q:u.q,m:u.model,file:ctx.file,combined:true}
      const step=phases.find(x=>x.id===p.phase)?.steps.find(x=>x.id===p.step)
      assert.ok(step?.when(u.q,u.model,s),id+' / '+u.id+' / '+p.text+' → '+p.step)
    }
  }
  const cuts=problems(previewContext(makePattern('atlante'))).filter(p=>p.top!=null)
  assert.deepEqual(cuts.map(p=>[p.step,p.top,p.slot]),[['cutouts',0,0],['cutouts',0,1]])
})
test('Appoggio · gli spigoli sospesi tornano anche dopo riapertura con fianchi a terra',()=>{
  const mitres=['C1:F1','B1:F1','Z1:Z3','Z1:Z4']
  const q=readProject({...newProject(),mitres})
  changeSupport(q,'sides')
  const file=documentForSave(q)
  assert.equal(file.v,2)
  const next=readProject(json(file))
  assert.deepEqual(next.mitres,['C1:F1'])
  assert.match(changeSupport(next,'plinth').join(' '),/3 spigoli/)
  assert.deepEqual(readProject(next).mitres,mitres)
  assert.ok(!next.mitresBefore)
  assert.throws(()=>readProject({...file,mitresBefore:['S1:S9']}))
})

test('Fusione · trasferisce il traverso e il giunto incollato della seconda cassa nella nuova',()=>{
  const k=bases()
  k.modules.forEach((u,i)=>u.joinId=i+1)
  k.fastening='domino'
  k.modules[1].q.details=[{...initialDetail('rail','V1.1'),y:165}]
  k.fastenerOverrides={'U2-C1|U2-F2':'glued'}
  const file=readKitchen(k),plan=fusePlan(file,scene(file),0,1)
  assert.equal(plan.unit.q.details[0].target,'V2.1')
  assert.deepEqual(plan.file.fastenerOverrides,{'U1-C1|U1-F2':'glued'})
  assert.match(JSON.stringify(plan.changes),/V2\.1/)
  assert.equal(file.modules[1].q.details[0].target,'V1.1')
  assert.ok(!plan.result.model.connectors.missing.some(o=>o.orphan))
})
test('Fusione · blocca accessori e scelte senza destinazione sicura',()=>{
  const k=bases()
  k.modules.forEach((u,i)=>u.joinId=i+1)
  k.fastening='domino'
  k.fastenerOverrides={'U1-C1|U1-F2':'glued'}
  const file=readKitchen(k)
  assert.throws(()=>fusePlan(file,scene(file),0,1),/giunto.*F2/i)
  const other=bases()
  other.modules[1].q.details=[initialDetail('sideShelves','F2')]
  assert.throws(()=>fusePlan(other,scene(other),0,1),/M02.*F2/)
})

import {connectorExport} from '../src/connettori.js'
import {assemblyEditor} from '../src/montaggio-ui.js'
test('Quote manuali · un giunto non più presente si può esportare e compare una volta',()=>{
  const q=readProject({...newProject(),t:19,fastening:'domino',topFit:'cover',fastenerOverrides:{'C1|F1':{mode:'wood',wood:[60,245]}}})
  const m=design(q)
  assert.match(JSON.stringify(connectorExport(m.connectors)),/Quota manuale/)
  assert.equal(m.connectors.missing.filter(o=>o.ref==='C1|F1').length,1)
  assert.ok(m.connectors.missing[0].orphan)
})
test('MSV · anche sul lato opposto i tasselli rispettano il numero chiesto dal carico',()=>{
  const q={...newProject(1),t:19,fastening:'d8',clamping:'max'}
  q.load.kg=50
  const m=design(readProject(q)),rows=m.joints.filter(j=>/^R\d+\./.test(j.edge))
  assert.ok(rows.some(j=>j.byLoad===3))
  for(const j of rows)assert.ok(j.marks.length>=j.byLoad,j.edge+' / '+j.face)
})
test('Montaggio · anche se la regola è a secco i giunti incollati compaiono accanto alla scelta',()=>{
  const q=readProject({...newProject(),fastening:'domino',fastenerOverrides:{'C1|F1':'glued','C1|F2':'glued'}})
  assert.match(assemblyEditor(q,design(q)),/2 giunti incollati/)
})

import {catalogueItems} from '../src/scelta-mobile.js'
test('Nuovo mobile · i moduli singoli non ereditano il noce del progetto aperto',()=>{
  const p={...newProject(),mat:'noce',t:21}
  for(const item of catalogueItems().filter(x=>x.id.startsWith('unit-'))){
    const q=item.create(p)
    assert.equal(q.mat,'betulla',item.name)
    assert.equal(q.t,18,item.name)
  }
  assert.equal(p.mat,'noce')
})

import {bancone} from './retro-esempio.js'
import {spaceTargets,applyFronts} from '../src/frontali-multipli.js'
import {vanoFaces,coatsOf} from '../src/secchiello.js'
import {brush} from '../src/colore.js'
const openBar=()=>{
  const q=bancone()
  for(const b of q.bays)delete b.drawers
  return readProject(q)
}
test('Secchiello · pittura, cambio di colore e gomma raggiungono entrambi i riferimenti del fianco comune',()=>{
  const file=share(bases()),ctx=previewContext(file),name=ctx.units[0].shared.F2
  for(const unit of [0,1]){
    const faces=vanoFaces(ctx,{unit,bay:0})
    const first=faces.find(f=>f.unit===0&&f.id==='F2'),second=faces.find(f=>f.unit===1&&f.id==='F1')
    assert.ok(first&&second)
    assert.equal(first.face,second.face)
    const paints=[{F2:{[first.face]:'#123456'}},{F1:{[first.face]:'#123456'}}]
    for(const tone of ['#ad3042','']){
      for(const i of [0,1])paints[i]=brush(paints[i],faces.filter(f=>f.unit===i),tone)
      assert.equal(coatsOf(ctx,paints).get(name)?.[first.face],tone||undefined)
    }
  }
})
test('Frontali · esclude il traverso del quinto vano, la sezione mostra l’effetto sugli altri quattro',()=>{
  const q=openBar()
  q.details.push({...initialDetail('rail','V5.1'),y:160})
  const ctx=previewContext(q),r=applyFronts(q,spaceTargets(ctx),{front:'drawers',count:1},{ctx})
  assert.equal(r.done.length,4)
  assert.match(r.skipped[0].why,/V5.1/)
  assert.deepEqual(r.file.details,q.details)
  assert.equal(r.file.bays[4].drawers,undefined)
  assert.match(r.depthNote,/407 → 389 mm/)
  assert.match(r.depthNote,/5 vani/)
  assert.match(r.depthNote,/425 mm/)
})

import {jointChoices,chooseFastener} from '../src/giunti-locali.js'
import {typeChoice,wayOf} from '../src/sostituzione-giunti.js'
import {releaseGlue} from '../src/montaggio-automatico.js'
test('Sostituisci a quota scelta · sul pannello allungato resta il tassello non selezionato',()=>{
  const q=readProject({...newProject(),d:850,t:19,fastening:'domino',fastenerOverrides:{'C1|F1':{mode:'wood',wood:[60,245]}}})
  const joint=p=>jointChoices(p,design(p)).find(o=>o.ref==='C1|F1')
  for(const at of [60,245]){
    const pick=joint(q),choice=typeChoice(pick,'kv','swap',4,at)
    const next=readProject(json(documentForSave(chooseFastener(q,pick,choice))))
    const m=design(next)
    assert.equal(wayOf(joint(next)),'swap')
    assert.deepEqual(m.joints[joint(next).domino.joint].marks,[at===60?245:60])
    assert.equal(m.connectors.missing.length,0)
    assert.equal(joint(next).kits.length,1)
  }
  assert.throws(()=>typeChoice(joint(q),'kv','swap',4,120),/quota/)
})
test('Smontaggio · togliere la colla conserva le quote e le altre eccezioni',()=>{
  const p={fastening:'d8',fastenerOverrides:{'C1|F1':'glued','C1|F2':{mode:'wood',glued:true,wood:[60,245]},'Z1|Z3':'m6'}}
  const k=releaseGlue(p)
  assert.deepEqual(k.fastenerOverrides,{'C1|F1':'domino','C1|F2':{mode:'wood',wood:[60,245]},'Z1|Z3':'m6'})
  assert.equal(p.fastenerOverrides['C1|F1'],'glued')
})

import {documentForOpen} from '../src/formato.js'
import {defaultCover} from '../src/composizione.js'
test('Progetti precedenti · lo scasso da terra resta a quota zero finché si sceglie la luce',()=>{
  const k=bases(3)
  for(const a of k.modules)a.q.floorSides=true
  k.cover={...defaultCover('front'),align:'flush',clear:15}
  const rise=file=>assemble(file).model.parts.flatMap(o=>(o.operations||[]).filter(op=>op.id==='plinthSeat').map(op=>Math.min(...op.solids[0].loop.map(p=>p[1]))))
  const old=readKitchen(documentForOpen(k))
  assert.deepEqual(rise(old),[0,0,0,0])
  assert.equal(k.cover.seat,undefined)
  const restored=readKitchen(documentForOpen(json(documentForSave(old))))
  assert.deepEqual(rise(restored),[0,0,0,0])
  assert.deepEqual(rise(edit(restored,0,'cover.seat','auto')),[15,15,15,15])
  assert.deepEqual(rise(readKitchen(documentForOpen(json(documentForSave(k))))),[15,15,15,15])
})
test('Progetti precedenti · D8 senza livello mantiene le richieste di serraggio sullo zoccolo',()=>{
  const old={...newProject(),t:19,fastening:'d8'}
  const file=readProject(documentForOpen(old))
  for(const q of [file,readProject(documentForOpen(json(documentForSave(file))))]){
    const m=design(q)
    assert.equal(m.connectors.missing.length,4)
    assert.equal(m.connectors.groups.filter(o=>o.key==='kv').length,18)
    assert.ok(problems(previewContext(q)).some(o=>o.text.includes('4 giunti dello zoccolo')))
  }
  assert.equal(design(readProject({...file,clamping:'ess'})).connectors.missing.length,0)
  assert.equal(documentForSave({...file,base:0}).v,2)
})
test('Fianco comune · segnala le tinte inconciliabili prima della conferma',()=>{
  const k=bases()
  k.modules[0].q=withPaint(k.modules[0].q,{F2:{lo:'#123456'}})
  k.modules[1].q=withPaint(k.modules[1].q,{F1:{lo:'#ad3042'}})
  assert.throws(()=>share(k),/M01-F2.*M02-F1/)
})

import {conflictItems,proposals} from '../src/conflitti-giunti.js'
import {loadPath,supportNotes} from '../src/appoggi.js'
test('Spessore 12 · una causa comune, un rinvio alla scocca e tutti i 22 contatti sospesi',()=>{
  const q=readProject({...newProject(),t:12,fastening:'mixedD8',clamping:'ess',fastenerOverrides:{'C1|F1':'glued'}})
  const ctx=previewContext(q),items=conflictItems(ctx),rows=problems(ctx,items)
  assert.equal(rows.length,1)
  assert.equal(rows[0].step,'material')
  assert.equal(rows[0].blocked.length,22)
  assert.ok(rows[0].blocked.includes('C1 ↔ F1'))
  assert.doesNotMatch(JSON.stringify(ctx.model.connectors.missing),/Attiva prima/)
  const k=bases()
  k.modules[0].q.t=12;k.fastening='d8'
  const first=previewContext(k),cause=problems(first,conflictItems(first)).find(v=>v.blocked)
  assert.equal(cause.index,0)
  assert.equal(cause.step,'material')
})
test('Appoggi · si distinguono i ripiani e i montanti esclusi sul retro',()=>{
  const q=conRetro()
  const note=supportNotes(q,loadPath(q,design(q)))
  assert.match(note,/retro/)
  assert.match(note,/DT1/)
  assert.match(note,/RT2\.2/)
})
test('Rimedi · se una sola quota è incompatibile il comando indica la coppia interessata',()=>{
  const q=readProject({...newProject(),t:19,base:100,floorSides:true,fastening:'d8',fastenerOverrides:{'Z1|F1':'kv'}})
  const ctx=previewContext(q),list=conflictItems(ctx),plan=proposals(ctx,previewContext,list[0])
  assert.match(plan[0].label,/solo Z1 ↔ F1/)
})
