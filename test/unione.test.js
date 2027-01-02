import test from 'node:test'
import assert from 'node:assert/strict'
import {kitchenExample,assemble,isWall,readKitchen} from '../src/cucina.js'
import {modulePositions} from '../src/composizione.js'
import {patterns,makePattern} from '../src/modelli-modulari.js'
import {contacts,joinStructure} from '../src/struttura-comune.js'
import {reasons,fuseModules} from '../src/fusione.js'
import {pairs,stateOf,stateText,pairName,sharePlan,fusePlan,integratePlan,shareGroups} from '../src/unione.js'
import {editFile} from '../src/percorso-composizione.js'
import {sharingValue} from '../src/unione-ui.js'
import {conflictItems,proposals} from '../src/conflitti-giunti.js'

const ctxOf=file=>({...assemble(file),file})
const row=(file,a,b)=>pairs(file).find(c=>c.a===a&&c.b===b)
const error=run=>{try{run()}catch(e){return e.message}return ''}
const edited=(id,change)=>{const f=makePattern(id);change(f);return readKitchen(f)}

test('Unire · la cucina di esempio dice quale coppia blocca e perché',()=>{
  const f=kitchenExample(),list=pairs(f)
  assert.deepEqual(list.map(pairName),['M01 | M02','M02 | M03','M04 | M05','M05 | M03'])
  assert.equal(stateText(row(f,0,1).share),'pronta')
  assert.equal(stateText(row(f,0,1).fuse),'pronta')
  assert.equal(stateText(row(f,1,2).fuse),'non ammessa: altezza 840 contro 2160')
  assert.equal(stateText(row(f,3,4).share),'non ammessa: pensili affiancati senza un modulo sotto')
  assert.ok(row(f,4,2).share.some(o=>o.key==='d'&&o.text==='profondità 338 contro 578'))
  assert.match(error(()=>sharePlan(f,ctxOf(f))),/M04 \| M05 non ammessa: pensili affiancati.*M05 \| M03 non ammessa.*tutti i contatti insieme/)
})
test('Unire · fila posteriore, incassi e scorrevoli non sono ammessi; senza contatti nessuna riga',()=>{
  assert.equal(stateText(row(makePattern('bifronte'),3,4).share),'non ammessa: fila posteriore')
  assert.equal(stateText(row(makePattern('bifronte'),3,4).fuse),'pronta')
  assert.equal(stateText(row(makePattern('atlante'),2,3).share),'non ammessa: incasso')
  assert.equal(stateText(row(makePattern('scorrevole'),0,1).share),'non ammessa: ante scorrevoli')
  assert.equal(stateOf(row(makePattern('scorrevole'),0,1).fuse),'manual')
  assert.deepEqual(pairs(makePattern('banco')),[])
  assert.match(error(()=>sharePlan(makePattern('banco'),null)),/Nessun modulo si tocca/)
})
test('Unire · la diagnosi concorda con joinStructure e fuseModules su tutti i modelli',()=>{
  for(const f of [kitchenExample(),...patterns.map(o=>makePattern(o.id))]){
    const list=contacts(f),refused=error(()=>joinStructure(f)),units=modulePositions(f,isWall)
    const early=/^(Per condividere|Allinea le larghezze|Avvicina|M\d\d · Servono)/.test(refused)
    assert.equal(early,!list.length||list.some(c=>c.obstacles.length),f.name+' · '+refused)
    for(const c of list.filter(c=>c.kind==='side')){
      const found=reasons(units[c.a],units[c.b]),said=error(()=>fuseModules(f,c.a,c.b))
      if(found.length)assert.equal(said,'Fusione · '+found[0].msg,f.name+' '+pairName(c))
      else assert.doesNotMatch(said,/Scegli due|Uniforma|casse libere/,f.name+' '+pairName(c))
    }
  }
})
test('Unire · una cassa sola raccoglie tutti gli ostacoli e li adegua in un solo progetto',()=>{
  const f=edited('madia',k=>{Object.assign(k.modules[1].q,{gap:k.modules[0].q.gap+1,mat:'mdf',grain:false})}),before=structuredClone(f),ctx=ctxOf(f)
  const list=row(f,0,1).fuse
  assert.deepEqual(list.map(o=>o.key),['shell','gap'])
  assert.equal(list[1].text,'fuga dei frontali '+f.modules[0].q.gap+' contro '+(f.modules[0].q.gap+1))
  assert.equal(stateOf(list),'fix')
  assert.match(error(()=>fuseModules(f,0,1)),/^Fusione · Uniforma spessore e finitura nei due moduli\.$/)
  assert.match(error(()=>fusePlan(f,ctx,0,1)),/^M01 \| M02 manca: materiale .* contro MDF grezzo, fuga/)
  const plan=fusePlan(f,ctx,0,1,{ref:0})
  assert.deepEqual(f,before)
  assert.equal(plan.file.modules.length,2)
  assert.equal(plan.file.modules[0].q.mat,before.modules[0].q.mat)
  assert.equal(plan.file.modules[0].q.gap,before.modules[0].q.gap)
  assert.ok(plan.changes.find(o=>o.id==='M02').lines.some(t=>t.startsWith('materiale: MDF grezzo → ')))
  assert.ok(plan.changes.find(o=>o.id==='M01 + M02 → M01').lines.includes('un divisorio al posto dei due fianchi a contatto'))
  assert.deepEqual(plan.changes.find(o=>o.id==='Numerazione').lines,['M03 diventa M02'])
  assert.equal(plan.message,'M01 e M02 uniti in una cassa sola. Annulla per ripristinarli.')
  assert.equal(fusePlan(f,ctx,0,1,{ref:1}).file.modules[0].q.mat,'mdf')
  assert.deepEqual(readKitchen(JSON.parse(JSON.stringify(plan.file))),plan.file)
})
test('Unire · fianco in comune con adeguamento: riesce dal comodino, dalla testiera dice il motivo',()=>{
  const f=makePattern('notte'),before=structuredClone(f),ctx=ctxOf(f)
  assert.equal(stateText(row(f,0,1).share),'manca: profondità 365 contro 205')
  assert.match(error(()=>sharePlan(f,ctx)),/M01 \| M02 manca: profondità 365 contro 205/)
  const plan=sharePlan(f,ctx,{ref:0})
  assert.deepEqual(f,before)
  assert.ok(plan.file.sharedPanels)
  assert.deepEqual(plan.file.modules.map(a=>a.q.d),[365,365,365,365])
  assert.deepEqual(plan.result.conflicts,[])
  assert.ok(plan.changes.find(o=>o.id==='M02').lines.includes('profondità 205 → 365 mm'))
  assert.ok(plan.changes.find(o=>o.id==='M01').lines.includes('cielo: sopra i fianchi → tra i fianchi'))
  assert.equal(plan.message,'Fianco in comune fra M01, M02, M03 e M04. Annulla per separarli.')
  assert.match(error(()=>sharePlan(f,ctx,{ref:1})),/^Uniformare M0[14] a M02 non riesce: .*cassetto/)
  assert.deepEqual(f,before)
})
test('Unire · senza adeguamento il fianco in comune è quello di joinStructure',()=>{
  const f=makePattern('nicchia'),plan=sharePlan(f,ctxOf(f))
  assert.deepEqual(plan.file,joinStructure(f).file)
  const lines=plan.changes.find(o=>o.id==='M04').lines
  assert.ok(lines.includes('sospensione: tolta, modulo in appoggio'))
  assert.ok(lines.some(t=>t.startsWith('quota da terra 1430 → ')))
  assert.match(error(()=>sharePlan(plan.file,ctxOf(plan.file))),/già il fianco in comune/)
  assert.deepEqual(pairs(plan.file),[])
})
test('Unire · integra senza sospensione: anteprima e messaggio',()=>{
  const f=makePattern('nicchia'),before=structuredClone(f)
  assert.equal(row(f,1,3).integrate,true)
  const plan=integratePlan(f,3)
  assert.deepEqual(f,before)
  assert.equal(plan.file.modules[3].type,'custom')
  assert.deepEqual(plan.changes,[{id:'M04',lines:['sospensione: tolta, modulo in appoggio']}])
  assert.equal(plan.message,'M04 integrato senza sospensione. Annulla per ripristinarlo.')
})

// Una modifica fatta come la fa il percorso: piani e vicini seguono il modulo.
const changed=(file,i,key,value)=>{const f=structuredClone(file);return readKitchen(editFile(f,i,key,value,{ctx:ctxOf(file),mode:'outer'})||f)}
const twoRuns=()=>{
  const k=makePattern('tavola');k.modules.push(structuredClone(k.modules[0]),structuredClone(k.modules[0]));k.modules[3].space=200
  let f=readKitchen(k)
  for(const i of [0,3])f=changed(f,i,'d',f.modules[i].q.d+40)
  return f
}
test('Unire · «pronta» vuol dire che l’unione riesce, su tutti i modelli',()=>{
  for(const f of [kitchenExample(),...patterns.map(o=>makePattern(o.id))]){
    const list=pairs(f),ctx=ctxOf(f)
    if(list.length&&list.every(c=>stateOf(c.share)==='ready'))assert.equal(error(()=>sharePlan(f,ctx)),'',f.name)
    for(const c of list)if(stateOf(c.fuse)==='ready')assert.equal(error(()=>fusePlan(f,ctx,c.a,c.b)),'',f.name+' '+pairName(c))
  }
})
test('Unire · fianco in comune: le sovrapposizioni che nascono dopo l’unione fermano la coppia che le causa',()=>{
  const f=makePattern('gradini'),list=pairs(f)
  assert.deepEqual(contacts(f).flatMap(c=>c.obstacles),[])
  assert.equal(stateText(row(f,3,5).share),'manca: M04-S1 e M06-F2 si sovrappongono a quota 802 mm. Controlla i pannelli condivisi')
  assert.equal(stateOf(row(f,3,5).share),'manual')
  assert.deepEqual(list.filter(c=>c.share.length).map(pairName),['M06 sopra M04'])
  assert.match(error(()=>sharePlan(f,ctxOf(f))),/^Il fianco in comune non riesce: M04-S1 e M06-F2/)
  assert.equal(pairs(structuredClone(f)),list,'stesso progetto, stessa diagnosi senza rifare la prova')
})
test('Unire · fianco in comune: vena e zoccolo diversi si vedono e si uniformano',()=>{
  const f=readKitchen(makePattern('tavola'))
  const vein=changed(f,0,'grain',false)
  assert.equal(stateText(row(vein,0,1).share),'manca: vena libera contro su A')
  assert.equal(stateText(row(vein,1,2).share),'pronta')
  assert.match(error(()=>sharePlan(vein,ctxOf(vein))),/^M01 \| M02 manca: vena libera contro su A\./)
  const plan=sharePlan(vein,ctxOf(vein),{ref:0})
  assert.deepEqual(plan.file.modules.map(a=>a.q.grain),[false,false,false])
  assert.deepEqual(plan.result.conflicts,[])
  for(const id of ['M02','M03'])assert.ok(plan.changes.find(o=>o.id===id).lines.includes('vena: su A → libera'),id)
  assert.deepEqual(sharePlan(vein,ctxOf(vein),{ref:1}).file.modules.map(a=>a.q.grain),[true,true,true])
  const tall=changed(f,1,'base',140)
  assert.equal(stateText(row(tall,0,1).share),'manca: zoccolo 120 contro 140')
  assert.equal(stateText(row(tall,1,2).share),'manca: zoccolo 140 contro 120')
  const level=sharePlan(tall,ctxOf(tall),{ref:0})
  assert.deepEqual(level.file.modules.map(a=>a.q.base),[120,120,120])
  assert.deepEqual(level.result.conflicts,[])
  assert.ok(level.changes.find(o=>o.id==='M02').lines.includes('zoccolo 140 → 120 mm'))
  // Un modulo senza zoccolo accanto a uno con lo zoccolo resta ammesso.
  const flat=structuredClone(f);flat.modules[0].q.base=0
  assert.equal(stateText(row(readKitchen(flat),0,1).share),'pronta')
})
test('Unire · due gruppi separati da uniformare: un riferimento per gruppo',()=>{
  const f=twoRuns(),before=structuredClone(f),ctx=ctxOf(f)
  assert.deepEqual(f.modules.map(a=>a.q.d),[618,578,578,618,578])
  assert.deepEqual(shareGroups(f),[{modules:[0,1,2],keys:['d']},{modules:[3,4],keys:['d']}])
  assert.match(error(()=>sharePlan(f,ctx,{ref:0})),/^M04 \| M05 manca: profondità 618 contro 578\./)
  const plan=sharePlan(f,ctx,{ref:[1,3]})
  assert.deepEqual(f,before)
  assert.ok(plan.file.sharedPanels)
  assert.deepEqual(plan.file.modules.map(a=>a.q.d),[578,578,578,618,618])
  assert.deepEqual(plan.result.conflicts,[])
  assert.ok(plan.changes.find(o=>o.id==='M01').lines.includes('profondità 618 → 578 mm'))
  assert.ok(plan.changes.find(o=>o.id==='M05').lines.includes('profondità 578 → 618 mm'))
  // Un solo gruppo da uniformare: l'altro non entra fra i riferimenti.
  const one=changed(f,3,'d',578)
  assert.deepEqual(shareGroups(one).map(g=>g.keys.length),[1,0])
  assert.ok(sharePlan(one,ctxOf(one),{ref:[2]}).file.sharedPanels)
})
test('Unire · una cassa sola: ciò che la cassa ricostruita rifiuta si legge già nella diagnosi',()=>{
  const f=makePattern('notte'),units=modulePositions(f,isWall)
  assert.deepEqual(reasons(units[1],units[2]),[])
  const refused=error(()=>fuseModules(f,1,2))
  assert.match(refused,/^Fusione · R1\.1 su D1 richiede/)
  const list=row(f,1,2).fuse
  assert.equal(stateOf(list),'manual')
  assert.equal(stateText(list)+'.','manca: '+refused.replace('Fusione · ',''))
  assert.match(error(()=>fusePlan(f,ctxOf(f),1,2)),/^M02 \| M03 in una cassa sola non riesce: R1\.1 su D1/)
})
test('Unire · «Che cosa cambia» dichiara anche il piano di lavoro',()=>{
  const start=readKitchen(makePattern('tavola')),f=changed(start,0,'d',start.modules[0].q.d+40),ctx=ctxOf(f)
  const d=start.tops[0].d,line={id:'Piano di lavoro PT1',lines:['profondità '+(d+40)+' → '+d+' mm']}
  assert.equal(f.tops[0].d,d+40)
  for(const plan of [fusePlan(f,ctx,0,1,{ref:1}),sharePlan(f,ctx,{ref:1})]){
    assert.equal(plan.file.tops[0].d,d)
    assert.deepEqual(plan.changes.at(-1),line)
  }
  // Con il modulo profondo come riferimento il piano resta com'è: nessuna riga.
  for(const plan of [fusePlan(f,ctx,0,1,{ref:0}),sharePlan(f,ctx,{ref:0})]){
    assert.equal(plan.file.tops[0].d,d+40)
    assert.equal(plan.changes.some(o=>o.id.startsWith('Piano')),false)
  }
})
test('Unire · una cassa sola dichiara la vena del modulo adeguato',()=>{
  for(const source of [makePattern('tavola'),kitchenExample()]){
    const f=changed(readKitchen(source),0,'grain',false),ctx=ctxOf(f)
    assert.equal(stateText(row(f,0,1).fuse),'manca: vena da uniformare')
    const plan=fusePlan(f,ctx,0,1,{ref:0})
    assert.equal(plan.unit.q.grain,false)
    assert.deepEqual(plan.changes[0],{id:'M02',lines:['vena: su A → libera']})
    assert.deepEqual(fusePlan(f,ctx,0,1,{ref:1}).changes[0],{id:'M01',lines:['vena: libera → su A']})
  }
})
test('Una cassa sola · le scelte per giunto del modulo assorbito non restano orfane',()=>{
  let k=readKitchen({...makePattern('madia'),fastening:'cam34'})
  for(const a of k.modules)if(a.q.base)Object.assign(a.q,{floorSides:true,base:80})
  k.modules.forEach((a,i)=>{a.joinId=i+1})
  k.fastenerOverrides=Object.fromEntries([1,2,3].flatMap(u=>['Z1|F1','Z1|F2','Z2|F1','Z2|F2'].map(r=>
    [r.split('|').map(id=>'U'+u+'-'+id).join('|'),[{key:'cam34',at:null,wood:[51]}]])))
  k=readKitchen(k)
  assert.deepEqual(k.modules.map(a=>a.joinId),[1,2,3])
  assert.equal(assemble(k).model.connectors.missing.length,0)
  // I giunti sui due fianchi che diventano un divisorio non hanno
  // una destinazione equivalente. Non si autorizza una perdita silenziosa.
  assert.throws(()=>fuseModules(k,0,1),/giunto U1-Z1\|U1-F2/)
  assert.equal(Object.keys(k.fastenerOverrides).length,12)
  const outer=readKitchen({...k,fastenerOverrides:Object.fromEntries(Object.entries(k.fastenerOverrides)
    .filter(([ref])=>!ref.endsWith('U1-F2')&&!ref.endsWith('U2-F1')))})
  const {file}=fuseModules(outer,0,1)
  assert.deepEqual(file.modules.map(a=>a.joinId),[1,3])
  assert.deepEqual(Object.keys(file.fastenerOverrides).filter(key=>/U2-/.test(key)),[])
  assert.equal(Object.keys(file.fastenerOverrides).length,8)
  assert.deepEqual(assemble(file).model.connectors.missing.filter(o=>o.orphan),[])
  assert.deepEqual(file.fastenerOverrides['U1-Z1|U1-F2'],k.fastenerOverrides['U2-Z1|U2-F2'])
  const only=readKitchen({...k,fastenerOverrides:{'U2-Z1|U2-F1':[{key:'cam34',at:null,wood:[51]}]}})
  assert.throws(()=>fuseModules(only,0,1),/giunto U2-Z1\|U2-F1/)
})

test('Unire · il titolo del passo conta i contatti senza le prove a secco della sezione aperta',()=>{
  const c=makePattern('tavola')
  c.tops=[]
  while(c.modules.length<16)c.modules.push(structuredClone(c.modules[c.modules.length%3]))
  const f=readKitchen(c),timed=run=>{const t=performance.now(),v=run();return [v,performance.now()-t]}
  sharingValue(f,{})
  // Un progetto mai visto: la memoria di pairs() non può aiutare.
  const g=structuredClone(f)
  g.modules[0].q.name='Mai visto'
  const [title,quick]=timed(()=>sharingValue(g,{})),[rows,full]=timed(()=>pairs(g))
  assert.equal(title,'15 contatti')
  assert.equal(rows.length,15)
  assert.ok(quick*5<full,'titolo '+quick.toFixed(1)+' ms, diagnosi completa '+full.toFixed(1)+' ms')
  assert.equal(sharingValue(makePattern('banco'),{}),'Nessun contatto')
})
test('Fianco in comune · le scelte per giunto rimaste senza giunto per l’unione si tolgono nello stesso passaggio',()=>{
  let k={...makePattern('madia'),fastening:'cam34'}
  for(const a of k.modules)if(a.q.base)Object.assign(a.q,{floorSides:true,base:80})
  k=readKitchen(k)
  const ctx=ctxOf(k),solved=readKitchen(proposals(ctx,raw=>ctxOf(readKitchen(structuredClone(raw))),conflictItems(ctx)[0])[0].file)
  const orphans=r=>r.model.connectors.missing.filter(o=>o.orphan)
  assert.equal(Object.keys(solved.fastenerOverrides).length,12)
  assert.equal(orphans(assemble(solved)).length,0)
  const plan=sharePlan(solved,ctxOf(solved))
  // Restano le scelte sui fianchi esterni; quelle sui fianchi diventati montante non hanno più un giunto.
  assert.deepEqual(Object.keys(plan.file.fastenerOverrides),['U1-Z1|U1-F1','U1-Z2|U1-F1','U3-Z1|U3-F2','U3-Z2|U3-F2'])
  assert.deepEqual(orphans(plan.result),[])
  assert.deepEqual(plan.notes.filter(t=>/scelt/.test(t)),['Tolte 8 scelte per singolo giunto: con il fianco in comune quei giunti non esistono più.'])
  assert.deepEqual(orphans(assemble(readKitchen(plan.file))),[])
  // Una scelta già orfana prima dell'unione non c'entra: resta segnalata.
  const stale=structuredClone(solved)
  stale.fastenerOverrides['U1-Z9|U1-F1']=stale.fastenerOverrides['U1-Z1|U1-F1']
  const kept=sharePlan(stale,ctxOf(stale))
  assert.ok('U1-Z9|U1-F1' in kept.file.fastenerOverrides)
  assert.equal(orphans(kept.result).length,1)
  // Senza scelte per giunto il piano resta quello di prima.
  const plain=sharePlan(k,ctxOf(k))
  assert.equal(plain.file.fastenerOverrides,undefined)
  assert.ok(!plain.notes.some(t=>/scelt/.test(t)))
})
