import test from 'node:test'
import assert from 'node:assert/strict'
import {design,readProject} from '../src/mobile.js'
import {newProject} from './storico.js'
import {newKitchen,assemble,generateModule} from '../src/cucina.js'
import {drawerDefaults,hingeDefaults,concealedDefaults,hardwareRows} from '../src/ferramenta.js'
import {singleUnit,editContext} from '../src/quote-modello.js'
import {spotAmount} from '../src/diagnosi-fori.js'
import {repairTrial,spotValue,spotLocation} from '../src/controllo-ferramenta.js'
import {faceGap} from '../src/interferenze.js'
import {faultSection,boreSection} from '../src/sezione-foro.js'
import {matchEntries} from '../src/trova.js'
import {shopCup} from '../src/shop-progetto.js'
import {cupRow} from '../src/confronto-tazza.js'
import {setFastening} from '../src/serraggio.js'
import {setCam,camProfile,camPairs} from '../src/eccentrici.js'
import {evidenceText,compareCams,camCut,camOptions,jointLink} from '../src/avvisi-giunti.js'

const base=()=>({...newProject(),w:700,h:900,d:480})
const door=(patch={},n=0)=>({...base(),bays:[{n,levels:[],doors:1,hinge:{...hingeDefaults(),...patch}}]})
const drawer=(patch={})=>({...base(),bays:[{n:0,levels:[],doors:0,drawers:{...drawerDefaults(),...patch}}]})
const hidden=patch=>drawer({concealed:{...concealedDefaults(),...patch}})
const context=q=>editContext({file:q,units:[singleUnit(q,design(q))]})
const svg=html=>{
  assert.match(html,/role="img" aria-label="[^"]+"/)
  assert.doesNotMatch(html,/NaN|undefined|Infinity|(?:width|height)="-/)
}

function check(q,field,reason,margin,fix){
  const before=JSON.stringify(q),c=context(q),m=c.unit.model
  assert.ok(m.hardwareIssues.length)
  assert.throws(()=>hardwareRows(m),/Forature sospese/)
  assert.deepEqual([m.holes,m.notches,m.holesByPart],[[],[],{}])
  const spot=m.hardwareSpots.find(s=>s.field===field&&s.reason===reason)
  assert.ok(spot,field+' · '+reason)
  assert.ok(spot.point.every(Number.isFinite))
  for(const key of [spot.part,spot.other])assert.ok(m.parts.some(o=>o.id===key))
  assert.equal(spot.margin,margin)
  assert.ok(spotAmount(spot))
  const trial=repairTrial(c,spot,fix)
  assert.equal(trial.valid,true,trial.warning)
  assert.equal(trial.total,0)
  assert.equal(JSON.stringify(q),before)
  assert.ok(trial.next.unit.model.holes.length)
  assert.ok(hardwareRows(trial.next.unit.model).length)
  assert.ok(!trial.next.unit.model.hardwareSpots)
  assert.ok(!Object.hasOwn(readProject(trial.next.file),'hardwareSpots'))
  return {c,spot,trial}
}

test('Tazza fuori spessore · residuo reale e blocco atomico delle forature',()=>{
  const {c,spot,trial}=check(door({cupDepth:22}),'h.cupDepth','depth',-2,'12,5')
  assert.deepEqual(spotValue(c.unit,spot),{text:'22',scalar:true})
  assert.equal(trial.mark.margin,7.5)
  assert.equal(repairTrial(c,spot,'20').valid,false)
  assert.throws(()=>repairTrial(c,spot,'--'),/millimetri/)
  assert.deepEqual(trial.mark.point,trial.next.unit.model.holes.find(o=>o.kind==='cup').point)
  svg(faultSection(c.unit.q,spot))
  assert.match(faultSection(c.unit.q,spot),/Oltre di 2 mm/)
})

test('Un punto corretto lascia sospesa la produzione se resta un’altra anomalia',()=>{
  const c=context(door({cupDepth:22,rim:0}))
  const s=c.unit.model.hardwareSpots.find(v=>v.field==='h.cupDepth')
  const trial=repairTrial(c,s,'12')
  assert.equal(trial.valid,true)
  assert.ok(trial.total>0)
  assert.deepEqual(trial.next.unit.model.holes,[])
  assert.throws(()=>hardwareRows(trial.next.unit.model),/sospese/)
  assert.equal(repairTrial(c,s,'23').valid,false)
})

test('Contatto con la costa, preforo basetta e collisione fra tazza e vite',()=>{
  const {spot}=check(door({rim:0}),'h.rim','edge',0,'4')
  assert.match(spotAmount(spot),/contatto/)
  const wall=check(door({plateSetback:1}),'h.plateSetback','edge',-.25,'37')
  svg(faultSection(wall.c.unit.q,wall.spot))
  check(door({plateDepth:21}),'h.plateDepth','depth',-1,'8')
  const overlap=check(door({fixPitch:32}),'h.fixOffset','contact',-.142,'11')
  assert.equal(overlap.spot.near.length,3)
  assert.equal(faceGap({axis:0},{axis:1}),undefined)
  assert.equal(spotAmount({}), '')
})

test('Il prospetto considera il ripiano che invade la fascia della cerniera',()=>{
  const {c,spot}=check(door({low:400},1),'h.low','hinge',-17,'90')
  assert.equal(spot.obstacle,'R1.1')
  const view=faultSection(c.unit.q,spot,null,c.unit.model)
  svg(view)
  assert.match(view,/Ostacolo · R1\.1/)
  assert.ok(spotLocation(c.unit,c.unit.model,spot).ids.includes('R1.1'))
})

test('Sponda e guida · lunghezza e quota asse fanno vedere lo sconfinamento',()=>{
  for(const [patch,key,margin,to] of [[{length:470},'r.length',-26,'420'],[{axis:15},'r.axis',-7.5,'50']]){
    const {c,spot,trial}=check(drawer(patch),key,'guide',margin,to)
    const cut=faultSection(c.unit.q,spot,null,c.unit.model)
    svg(cut)
    assert.match(cut,/Sponda 444 mm/)
    assert.match(cut,/class="fault"/)
    const n=trial.next.unit
    assert.doesNotMatch(faultSection(n.q,trial.mark,null,n.model),/class="fault"/)
  }
  check(drawer({caseDepth:25}),'r.caseDepth','depth',-5,'8')
})

test('Schema dei centri guida · correzione in coppie e conteggio coerente',()=>{
  const {c,spot,trial}=check(drawer({caseHoles:[[4,34],[100,0]]}),'r.caseHoles','rail',-13,'40 170 320')
  assert.equal(spotValue(c.unit,spot).text,'4/34  100')
  const r=trial.next.file.bays[0].drawers
  assert.deepEqual(r.caseHoles,[[40,0],[170,0],[320,0]])
  assert.equal(r.caseN,3)
  assert.throws(()=>repairTrial(c,spot,'50/20/4'),/Formato/)
})

test('Guide a scomparsa · il punto della clip coincide con il centro anche sul fondo rialzato',()=>{
  const {c,spot,trial}=check(hidden({clipHoles:[[7,15]]}),'c.clipHoles','guide',-6.25,'50/18 74/18')
  assert.deepEqual(spot.point,c.unit.model.slides[0].hidden.clips[0])
  assert.deepEqual(trial.mark.point,trial.next.unit.model.slides[0].hidden.clips[0])
  check(hidden({clipDepth:13}),'c.clipDepth','depth',-7,'5')
  check(hidden({notchH:5}),'c.notchH','guide',-9,'14')
  check(hidden({hookX:15,hookY:8}),'c.hookX','notch',-3,'48')
  check(hidden({hookX:1}),'c.hookX','edge',-2,'9')
})

test('Modulo normale e rivolto al retro · il riscontro è nel punto del foro una volta corretto',()=>{
  for(const side of ['front','rear']){
    const file={...newKitchen(),modules:[generateModule('base80'),{...generateModule('custom'),side,q:door({cupDepth:22})}]}
    const c=editContext({...assemble(file),file},1)
    const spot=c.unit.model.hardwareSpots[0],entry=spotLocation(c.unit,c.source.model,spot)
    const t=repairTrial(c,spot,'12')
    const hole=t.next.result.model.holes.find(h=>h.kind==='cup'&&h.part===entry.ids[0])
    assert.deepEqual(entry.point,hole.point)
    assert.deepEqual(entry.ids,['M02-A1.1','M02-F1'])
    assert.deepEqual(t.next.file.modules[0],file.modules[0])
  }
})

test('Sezione · bordo netto, asse e residuo da quote effettive e sagoma precedente',()=>{
  const at={rim:4,d:35,depth:12,t:20}
  const out=boreSection({...at,rim:6},at,'rim')
  svg(out)
  assert.match(out,/Asse 23,5 mm/)
  assert.match(out,/Residuo 8 mm/)
  assert.match(out,/class="was"/)
  assert.match(out,/bore-handle/)
  svg(boreSection({...at,rim:-1024}))
  assert.equal(boreSection({...at,t:NaN}),'')
  assert.match(boreSection({...at,t:10}),/Oltre di 2 mm/)
})

test('Shop · intervallo K, dati del profilo e misure di esempio restano distinguibili',()=>{
  const q=door({rim:8})
  const a={kind:'hinge',raw:{lavorazioni_montaggio:{distanza_bordo_tazza_K_mm:'3–7',foro_tazza_diametro_mm:35,foro_tazza_profondita_mm:13}}}
  const cup=shopCup(a,q,0)
  assert.deepEqual([cup.rim,cup.d,cup.depth,cup.t],[7,35,13,20])
  assert.deepEqual(cup.missing,[])
  assert.equal(q.bays[0].hinge.rim,8)
  const rows=['h.cup','h.rim','h.cupDepth','frontT'].map(k=>cupRow(k,cup))
  for(const s of ['K','margine tazza','distanza dal bordo','bordo libero','asse foro'])assert.equal(matchEntries(rows,s)[0].key,'rim')
  assert.equal(matchEntries(rows,'residuo')[0].key,'depth')
  const b={kind:'hinge',raw:{profilo_incastro:{type:'hinge',values:{'h.cup':'26','h.rim':'4,5','h.cupDepth':'10'}}}}
  assert.equal(shopCup(b,q,0).rim,4.5)
  assert.deepEqual(shopCup({kind:'hinge',raw:{}},newProject(),0).missing,['diametro','profondità','bordo'])
  assert.equal(shopCup({kind:'guide'},q,0),null)
})

test('Giunti 3D · la sezione distingue centro, filetto e asse in ogni abbinamento valido',()=>{
  const keys=new Set()
  for(const entry of camPairs()){
    const {housing,bolt}=entry,key=housing+'|'+bolt
    assert.deepEqual(camProfile({eccentric:{housing,bolt}}),entry)
    assert.ok(!keys.has(key))
    keys.add(key)
    const cut=camCut(entry,entry.min,20)
    svg(cut)
    assert.ok(cut.includes('B '+entry.center+' mm'))
    assert.ok(cut.includes('Filetto L '+entry.thread+' mm'))
    assert.ok(!camOptions({eccentric:{housing,bolt}}).includes('value="'+key+'"'))
  }
  assert.ok(keys.has('262.17.020|262.28.188'))
  assert.ok(!keys.has('262.17.020|262.27.921'))
})
test('Giunti 3D · misura la sovrapposizione e prova una coppia sul progetto senza alterare la dima iniziale',()=>{
  const file={...newProject(),base:50}
  setFastening(file,'cam34')
  setCam(file,'camBolt','262.27.921')
  const model=design(file),saved=structuredClone(file)
  const lost=model.connectors.missing[0],d=lost.diagnosis
  assert.ok(jointLink(model).includes('data-problem="'+lost.ref+'"'))
  assert.equal(d.label,'Distanza fra le sedi')
  assert.ok(d.point.every(Number.isFinite)&&d.near.every(Number.isFinite))
  assert.equal(d.at,25)
  assert.deepEqual([d.actual,d.required],[-5,2])
  assert.match(evidenceText(d),/sovrapposizione 5 mm.*mancano 7 mm/)
  const [edge,face]=lost.ref.split('|')
  const active={ref:lost.ref,edge,face}
  const run=key=>compareCams({model,file},key,active,f=>({file:f,model:design(f)}))
  assert.throws(()=>run('262.17.020|262.27.921'),/catalogo/)
  const draft=run('262.17.020|262.28.188')
  assert.deepEqual(file,saved)
  assert.equal(draft.before.pending,4)
  assert.equal(draft.after.pending,0)
  assert.equal(draft.after.cuts,design(readProject(draft.file)).connectors.cuts.length)
  assert.ok(draft.after.cuts>draft.before.cuts)
  assert.ok(draft.before.active&&!draft.after.active)
  svg(draft.html)
  assert.match(draft.html,/segnalazione risolta/)
  assert.equal(jointLink(design(draft.file)),'')
})
