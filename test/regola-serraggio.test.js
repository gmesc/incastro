import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {design,readProject} from '../src/mobile.js'
import {newProject} from './storico.js'
import {readKitchen,assemble,kitchenExample} from '../src/cucina.js'
import {setFastening,connectorCost,clampSummary} from '../src/serraggio.js'
import {clampRule,clampHelp,pickFastening,setClamping} from '../src/regola-serraggio.js'
import {jointChoices,chooseFastener} from '../src/giunti-locali.js'
import {connectorPrices} from '../src/parco.js'
import {evaluate} from '../src/assistente.js'

const make=(k,level,mode='d8',extra={})=>{
  const raw=setFastening({...newProject(k),t:19,...extra},mode)
  if(level)raw.clamping=level
  const file=readProject(raw)
  return {file,m:design(file)}
}
const count=(m,key)=>m.connectors.groups.filter(g=>g.key===key).length
const wide=()=>({name:'Libreria larga',w:2400,h:2000,bays:[0,1,2].map(()=>({n:4,doors:0,levels:[]}))})

test('Senza livello · i progetti salvati tengono la distinta e lo zoccolo resta sui tasselli',()=>{
  const {file,m}=make(0)
  assert.equal(file.clamping,undefined)
  assert.equal(count(m,'kv'),18)
  assert.equal(m.tenons.length,40)
  assert.equal(m.connectors.missing.length,0)
  assert.equal(m.connectors.dominoOnly.length,4)
  assert.equal(m.connectors.clamping,undefined)
  // Con gli eccentrici lo zoccolo si serrava già: resta com'era.
  const cam=make(0,'','cam34').m
  assert.equal(count(cam,'cam34'),22)
  assert.equal(cam.connectors.dominoOnly,undefined)
})
test('Minimo · otto serraggi sugli spigoli di ogni cassa, nessun avviso',()=>{
  for(const k of [0,1,2,3,4]){
    const {m}=make(k,'min')
    assert.equal(count(m,'kv'),8,newProject(k).name)
    assert.equal(count(m,'msv'),0)
    assert.equal(m.connectors.missing.length,0)
  }
  const kitchen=readKitchen({...setFastening(kitchenExample(),'d8'),clamping:'min'})
  const model=assemble(kitchen).model
  assert.equal(count(model,'kv'),40)
  assert.equal(model.connectors.missing.length,0)
})
test('Equilibrato · divisori, coppie allineate e ripiano a metà dei fianchi lunghi',()=>{
  assert.equal(count(make(0,'mid').m,'kv'),12)
  const madia=make(1,'mid').m
  assert.deepEqual([count(madia,'kv'),count(madia,'msv')],[12,2])
  // 2000 mm di fianco superano la soglia: un ripiano per fianco lo trattiene.
  assert.ok(2000>clampRule.sideSpan)
  const large=make(0,'mid','d8',wide()).m
  assert.deepEqual([count(large,'kv'),count(large,'msv'),large.connectors.missing.length],[14,8,0])
  const tied=Object.values(large.connectors.clamping.refs).filter(r=>r.place==='tie')
  assert.equal(tied.length,2)
  assert.ok(tied.every(r=>r.choice==='one'))
})
test('Massimo · due serraggi per giunto, zoccolo escluso, tasselli mai sotto il carico',()=>{
  const {m}=make(0,'max')
  assert.equal(count(m,'kv'),36)
  assert.equal(m.connectors.missing.length,0)
  assert.equal(m.connectors.dominoOnly.length,4)
  const roles=new Map(m.parts.map(o=>[o.id,o.role]))
  for(const j of m.joints)if(roles.get(j.edge)==='shelf')assert.ok(j.marks.length>=j.byLoad,j.edge+' · '+j.marks.length+' < '+j.byLoad)
  const heavy=make(0,'max','d8',{load:{...newProject(0).load,kg:90}}).m
  const r=new Map(heavy.parts.map(o=>[o.id,o.role]))
  for(const j of heavy.joints)if(r.get(j.edge)==='shelf')assert.ok(j.marks.length>=j.byLoad,j.edge)
})
test('La regola è ereditata · niente scelte scritte nel file, le scelte sul giunto prevalgono',()=>{
  const {file,m}=make(0,'min')
  assert.equal(file.fastenerOverrides,undefined)
  assert.equal(m.connectors.fastenerOverrides,undefined)
  const shelf=jointChoices(file,m).find(q=>q.rule?.place==='shelf')
  assert.equal(shelf.rule.choice,'wood')
  assert.equal(shelf.kits.length,0)
  assert.ok(shelf.dominoOnly)
  const corner=jointChoices(file,m).find(q=>q.rule?.place==='corner')
  assert.deepEqual([corner.rule.choice,corner.kits.length],['two',2])
  const next=readProject(chooseFastener(file,shelf,'kv'))
  assert.equal(next.clamping,'min')
  assert.equal(count(design(next),'kv'),9)
  assert.throws(()=>readProject({...file,clamping:'tanto'}),/livello di serraggio/)
})
test('Livello, sequenza personalizzata e M6',()=>{
  const {file}=make(0,'min')
  const pattern=readProject({...file,jointPattern:{name:'S / D / S',layout:'SDS'}})
  assert.equal(count(design(pattern),'kv'),36)
  assert.equal(setClamping(structuredClone(pattern),'mid').jointPattern,undefined)
  // Chi sceglie i connettori parte dagli essenziali: le prove stanno in montaggio-automatico.test.js.
  assert.equal(pickFastening({...newProject(0)},'d8').clamping,'ess')
  assert.equal(pickFastening({...newProject(0),fastening:'d8'},'d8').clamping,undefined)
  assert.equal(pickFastening({...newProject(0)},'cam34').clamping,'ess')
  assert.equal(count(make(0,'min','cam34').m,'cam34'),8)
  assert.equal(count(make(0,'min','m6').m,'m6'),count(make(0,'','m6').m,'m6'))
})
test('Costo · prezzo del catalogo per i KV, MSV dichiarato senza prezzo',()=>{
  const catalog=JSON.parse(readFileSync(new URL('../src/catalogo-base.json',import.meta.url),'utf8'))
  const find=node=>Array.isArray(node)?node.map(find).find(Boolean):node&&typeof node==='object'?
    (node.codice_produttore_mpn==='203166'?node:Object.values(node).map(find).find(Boolean)):null
  assert.equal(connectorPrices.kv,find(catalog).prezzo.prezzo_unitario_con_iva_chf)
  assert.equal(connectorPrices.msv,undefined)
  const {file,m}=make(0,'min')
  assert.deepEqual(connectorCost(m.connectors),{cost:22.32,unpriced:[],note:''})
  const s=clampSummary(file,m)
  assert.equal(s.text.replace(/\s/g,' '),'8 KV · 0 MSV · 36 tasselli a secco · 22,32 CHF · 24 min')
  const madia=make(1,'mid')
  assert.equal(connectorCost(madia.m.connectors).note,'MSV senza prezzo in catalogo')
  const o=evaluate({q:madia.file})
  assert.equal(o.prices.connectors,33.48)
  assert.ok(o.cautions.some(t=>t.includes('MSV senza prezzo in catalogo')))
  assert.equal(evaluate({q:readProject({...newProject(0),fastening:'domino'})}).prices.connectors,0)
})

test('Senza DOMINO · ogni livello dispone i connettori come senza livello, senza errori',()=>{
  for(const mode of ['d8','cam34'])for(const k of [0,1,2,3,4]){
    const plain=make(k,'',mode,{method:'none'}).m
    assert.equal(plain.tenons.length,0)
    for(const level of ['min','mid','max']){
      const {m}=make(k,level,mode,{method:'none'})
      assert.deepEqual(m.connectors.groups.map(g=>[g.key,...g.members]),plain.connectors.groups.map(g=>[g.key,...g.members]),[mode,k,level].join(' · '))
      assert.deepEqual(m.connectors.missing,plain.connectors.missing)
      assert.ok(Object.values(m.connectors.clamping.refs).every(r=>r.choice==='one'))
    }
    // Essenziali: due connettori su ogni spigolo come dice la regola, anche senza
    // una fila di tasselli da cui toglierli. Il resto come senza livello.
    const {m}=make(k,'ess',mode,{method:'none'}),refs=m.connectors.clamping.refs,name=[mode,k,'ess'].join(' · ')
    const kits=list=>list.map(g=>[g.key,...g.members].join()).sort()
    const corners=Object.entries(refs).filter(([,r])=>r.place==='corner')
    assert.equal(corners.length,4,name)
    assert.ok(corners.every(([,r])=>r.choice==='two'),name)
    assert.ok(Object.values(refs).every(r=>r.place==='corner'||r.choice==='one'),name)
    const extra=corners.map(([ref])=>[mode==='d8'?'kv':'cam34',...ref.split('|')].join())
    assert.deepEqual(kits(m.connectors.groups),[...kits(plain.connectors.groups),...extra].sort(),name)
    assert.deepEqual(m.connectors.missing,plain.connectors.missing,name)
  }
  // Dal pannello: KV/MSV D8 parte dagli essenziali anche senza tasselli: 18 con un connettore per giunto, più uno per spigolo.
  const raw=pickFastening({...newProject(0),t:19,method:'none'},'d8')
  assert.equal(raw.clamping,'ess')
  assert.equal(count(design(readProject(raw)),'kv'),22)
})
test('Eccentrici e ruote · il livello non toglie il dettaglio: su quel giunto tornano le quote automatiche',()=>{
  const data=JSON.parse(readFileSync(new URL('../Esempi/Libreria su ruote con piano estraibile.incastro.json',import.meta.url),'utf8'))
  const run=(mode,level)=>{
    const raw=setFastening(structuredClone(data),mode)
    if(level)raw.clamping=level
    return design(readProject(raw))
  }
  const plain=run('cam34')
  assert.deepEqual([plain.parts.length,plain.issues,plain.detailIssue],[14,[],undefined])
  for(const level of ['min','mid','max']){
    const m=run('cam34',level)
    assert.deepEqual(m.issues,[],level);assert.equal(m.detailIssue,undefined)
    assert.equal(m.parts.length,14);assert.equal(m.joints.length,plain.joints.length)
    assert.deepEqual(m.connectors.missing,[])
    const loose=Object.entries(m.connectors.clamping.refs).filter(([,r])=>r.loose)
    assert.ok(loose.length>0&&loose.length<=4,level)
    for(const [ref,r] of loose){
      assert.deepEqual([r.place,r.choice],['corner','two'])
      // Due eccentrici, e i tasselli della regola restano tutti.
      assert.equal(m.connectors.groups.filter(g=>g.key==='cam34'&&ref.split('|').every(id=>g.members.includes(id))).length,2)
    }
  }
  // Dove il livello non incontra il dettaglio nulla cambia.
  const d8=run('d8','mid')
  assert.deepEqual(d8.issues,[]);assert.ok(Object.values(d8.connectors.clamping.refs).every(r=>!r.loose))
})
test('Eccentrici e ruote in composizione · il ripiego «giunto libero» vale anche per il piano dei connettori della composizione',()=>{
  const data=JSON.parse(readFileSync(new URL('../Esempi/Libreria su ruote con piano estraibile.incastro.json',import.meta.url),'utf8'))
  const spots=(groups,part)=>groups.flatMap(g=>g.holes).filter(h=>h.part===part&&h.kit).map(h=>h.point.map(Math.round).join(',')).sort()
  for(const level of ['min','mid','max']){
    const one=setFastening(structuredClone(data),'cam34')
    one.clamping=level
    const m=design(readProject(one))
    const k=setFastening({...kitchenExample(),name:'Su ruote',tops:[],modules:[{type:'custom',space:0,q:structuredClone(data)}]},'cam34')
    k.clamping=level
    const r=assemble(readKitchen(k)),c=r.model.connectors
    assert.deepEqual([r.conflicts,r.issues,c.missing],[[],[],[]],level)
    assert.ok(r.model.parts.some(o=>o.operations?.some(op=>/ruote/i.test(op.title))),'le ruote restano')
    // Gli stessi giunti liberi del mobile singolo, e gli eccentrici alle stesse quote.
    const loose=refs=>Object.entries(refs).filter(([,o])=>o.loose).map(([ref])=>ref.replace(/U1-/g,'')).sort()
    assert.ok(loose(c.clamping.refs).length>0,level)
    assert.deepEqual(loose(c.clamping.refs),loose(m.connectors.clamping.refs),level)
    assert.deepEqual(spots(r.units[0].model.connectors.groups,'B1'),spots(m.connectors.groups,'B1'),level)
    // Il piano si calcola una volta sola sul modello intatto: stesso numero di eccentrici del mobile singolo.
    const kits=g=>g.filter(o=>o.holes.some(h=>h.kit)).length
    assert.equal(kits(r.units[0].model.connectors.groups),kits(m.connectors.groups),level)
  }
  // Senza sedi di dettagli sotto i connettori nulla cambia.
  const plain=setFastening(kitchenExample(),'cam34')
  plain.clamping='mid'
  assert.ok(Object.values(assemble(readKitchen(plain)).model.connectors.clamping.refs).every(o=>!o.loose))
})
test('Massimo con eccentrici · sullo zoccolo un eccentrico dove c’è posto; con i fianchi a terra restano i tasselli, senza avvisi',()=>{
  const plinth=o=>Object.values(o.connectors.clamping.refs).filter(r=>r.place==='plinth').map(r=>r.choice)
  const onPlinth=make(0,'max','cam34').m
  assert.deepEqual(plinth(onPlinth),['one','one','one','one'])
  assert.equal(count(onPlinth,'cam34'),40)
  assert.equal(onPlinth.connectors.missing.length,0)
  // Il contatto fra traversa e fianco è troppo corto per l'eccentrico: la regola scende ai tasselli.
  for(const k of [0,1,2,3,4]){
    const floor=make(k,'max','cam34',{floorSides:true}).m
    if(k===0)assert.equal(plinth(floor).length,4)
    assert.ok(plinth(floor).every(c=>c==='wood'),newProject(k).name)
    assert.equal(floor.connectors.missing.length,0,newProject(k).name)
  }
  // Il testo del livello dice ciò che la regola fa, sistema per sistema.
  assert.match(clampHelp('max',{fastening:'cam34'}),/Sullo zoccolo un eccentrico dove c’è posto, altrimenti i tasselli\.$/)
  assert.match(clampHelp('max',{fastening:'d8'}),/Lo zoccolo resta sui tasselli\.$/)
  assert.doesNotMatch(clampHelp('min',{fastening:'cam34'}),/eccentrico/)
})
