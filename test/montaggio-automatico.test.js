import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {design,readProject,newProject} from '../src/mobile.js'
import {newProject as oak} from './storico.js'
import {readKitchen,assemble,kitchenExample} from '../src/cucina.js'
import {setFastening,clampSummary} from '../src/serraggio.js'
import {clampRule,clampLevels,clampHelp,clampPlaces,pickFastening,proposesLevel,setClamping,readClamping,jointPlace} from '../src/regola-serraggio.js'
import {jointChoices,chooseFastener,applyToJoints} from '../src/giunti-locali.js'
import {assemblyChoice,chooseAssembly,ruleName,clampWhere,clampNotes,levelPreview,startPreview,jointItems,jointGroups,trialMany,clearChoices,solutions} from '../src/montaggio-automatico.js'
import {evaluate} from '../src/assistente.js'

// Mobili nuovi in betulla 18 mm, come li crea l'app.
const make=(raw,level='ess',mode='d8')=>{
  const q=setFastening(structuredClone(raw),mode)
  delete q.clamping
  if(level)q.clamping=level
  const file=readProject(q)
  return {file,m:design(file)}
}
const count=(m,key)=>m.connectors.groups.filter(g=>g.key===key).length
const bench=()=>({...newProject(1),name:'Bancone',w:2000,h:900,d:700,base:0,bays:[0,1,2,3].map(()=>({n:1,doors:0,levels:[]}))})
const wide=()=>({...newProject(0),name:'Libreria larga',w:2400,h:2000,bays:[0,1,2].map(()=>({n:4,doors:0,levels:[]}))})
const kitchen=level=>{
  const raw=setFastening(kitchenExample(),'d8')
  if(level)raw.clamping=level
  return assemble(readKitchen(raw))
}
const placed=m=>{
  const sum={}
  for(const r of Object.values(m.connectors.clamping.refs))if(r.choice!=='wood')sum[r.place]=(sum[r.place]||0)+(r.choice==='two'?2:1)
  return sum
}
const example=name=>JSON.parse(readFileSync(new URL('../Esempi/'+name+'.incastro.json',import.meta.url),'utf8'))

test('Essenziali · i quattro casi: bancone 10, Libreria 8, Madia 10, cucina d’esempio 42',()=>{
  const b=make(bench()).m
  assert.deepEqual([count(b,'kv'),count(b,'msv'),b.tenons.length,b.connectors.missing.length],[10,0,64,0])
  // Otto sugli spigoli e due sul divisorio centrale, che spezza i 2000 mm di fondo e cielo.
  assert.deepEqual(placed(b),{corner:8,span:2})
  assert.deepEqual(Object.entries(b.connectors.clamping.refs).filter(([,r])=>r.place==='span').map(([ref])=>ref).sort(),['D2|B1','D2|C1'])
  const lib=make(newProject(0)).m
  assert.deepEqual([count(lib,'kv'),count(lib,'msv'),lib.connectors.missing.length,placed(lib)],[8,0,0,{corner:8}])
  const madia=make(newProject(1)).m
  assert.deepEqual([count(madia,'kv'),count(madia,'msv'),madia.connectors.missing.length,placed(madia)],[10,0,0,{corner:8,span:2}])
  // Cinque casse: 40 sugli spigoli. La colonna ha 2004 mm di luce sul fianco: un
  // ripiano serrato ai due capi lascia tratti liberi di 791 e 1195 mm, entro la soglia.
  const k=kitchen('ess').model
  assert.deepEqual([count(k,'kv'),count(k,'msv'),k.connectors.missing.length,placed(k)],[42,0,0,{corner:40,tie:2}])
})
test('Essenziali · gli altri modelli e gli esempi della cartella, senza avvisi',()=>{
  const expected={2:8,3:10,4:10}
  for(const [k,n] of Object.entries(expected)){
    const {m}=make(newProject(+k))
    assert.deepEqual([count(m,'kv'),count(m,'msv'),m.connectors.missing.length],[n,0,0],newProject(+k).name)
  }
  const large=make(wide()).m
  assert.deepEqual([count(large,'kv'),count(large,'msv'),large.connectors.missing.length],[16,0,0])
  assert.deepEqual(placed(large),{corner:8,span:4,tie:4})
  for(const [name,n] of [['Libreria su ruote con piano estraibile',8],['Madia industriale su ruote',10],['Armadio con schiena mista',12],['Ripiani lunghi',10]]){
    const {m}=make(example(name))
    assert.deepEqual([count(m,'kv'),count(m,'msv'),m.connectors.missing.length,m.issues],[n,0,0,[]],name)
  }
  // Con gli eccentrici gli stessi conteggi.
  for(const [raw,n] of [[newProject(0),8],[newProject(1),10],[bench(),10],[wide(),16]])
    assert.equal(count(make(raw,'ess','cam34').m,'cam34'),n,raw.name)
})
test('Essenziali · sotto 1200 mm in tutti e due i sensi coincide con «Solo spigoli»',()=>{
  for(const k of [0,2]){
    const a=make(newProject(k),'ess').m,b=make(newProject(k),'min').m
    const kits=m=>m.connectors.groups.map(g=>[g.key,...g.members,...g.holes.map(h=>h.point.join())])
    assert.deepEqual(kits(a),kits(b),newProject(k).name)
    assert.deepEqual(a.tenons.map(t=>t.point),b.tenons.map(t=>t.point))
  }
  // Un giunto più corto di 200 mm prende un solo connettore, come in ogni livello.
  const low=make({...newProject(2),d:180}).m
  assert.ok(180<clampRule.twoFrom)
  assert.ok(Object.values(low.connectors.clamping.refs).filter(r=>r.place==='corner').every(r=>r.choice==='one'))
  assert.equal(count(low,'kv'),4)
})
test('Essenziali · ogni tratto libero di fianco, fondo e cielo sta entro la soglia; il ripiano si serra ai due capi',()=>{
  const end=(o,k)=>o.xyz[k]+o.size[k]
  for(const raw of [bench(),wide(),newProject(1),newProject(3),newProject(4)]){
    const {m}=make(raw),parts=new Map(m.parts.map(o=>[o.id,o])),refs=m.connectors.clamping.refs
    const held=Object.entries(refs).filter(([,r])=>r.place==='tie'||r.place==='span').map(([ref])=>ref.split('|'))
    assert.equal(m.connectors.clamping.open,undefined,raw.name)
    for(const o of m.parts)if(o.role==='side'){
      const flats=m.parts.filter(p=>['top','bottom'].includes(p.role))
      const low=Math.max(...flats.filter(p=>p.role==='bottom').map(p=>end(p,1))),high=Math.min(...flats.filter(p=>p.role==='top').map(p=>p.xyz[1]))
      const cuts=[low,...held.filter(([,face])=>face===o.id).map(([edge])=>parts.get(edge)).flatMap(p=>[p.xyz[1],end(p,1)]).sort((a,b)=>a-b),high]
      for(let i=0;i<cuts.length;i+=2)assert.ok(cuts[i+1]-cuts[i]<=clampRule.sideSpan,raw.name+' · '+o.id+' · '+(cuts[i+1]-cuts[i]))
    }
    for(const o of m.parts)if(['top','bottom'].includes(o.role)){
      const sides=m.parts.filter(p=>p.role==='side')
      const low=Math.min(...sides.map(p=>end(p,0))),high=Math.max(...sides.map(p=>p.xyz[0]))
      const cuts=[low,...held.filter(([,face])=>face===o.id).map(([edge])=>parts.get(edge)).flatMap(p=>[p.xyz[0],end(p,0)]).sort((a,b)=>a-b),high]
      for(let i=0;i<cuts.length;i+=2)assert.ok(cuts[i+1]-cuts[i]<=clampRule.flatSpan,raw.name+' · '+o.id+' · '+(cuts[i+1]-cuts[i]))
    }
    // Il ripiano che trattiene il fianco ha un connettore su ciascun capo.
    const ties=Object.entries(refs).filter(([,r])=>r.place==='tie').map(([ref])=>ref.split('|')[0])
    for(const id of new Set(ties))assert.equal(ties.filter(v=>v===id).length,2,raw.name+' · '+id)
  }
  // La colonna: un ripiano solo, quello più vicino a metà fianco.
  const column=make(newProject(3)).m
  assert.deepEqual(placed(column),{corner:8,tie:2})
})
test('Essenziali · dove nessun pannello fisso può spezzare la luce lo si dice, senza aggiungere connettori',()=>{
  const {file,m}=make(example('Armadio con schiena mista'))
  assert.deepEqual(m.connectors.clamping.open,[{part:'F1',span:1280},{part:'F2',span:1280}])
  assert.match(clampNotes(m)[0],/^F1 · 1280 mm, F2 · 1280 mm di luce senza un pannello fisso da serrare\.$/)
  assert.equal(clampSummary(file,m).missing,0)
  // Senza ripiani fissi il fianco alto resta scoperto: otto connettori e la nota.
  const bare=make({...newProject(3),fixed:false}).m
  assert.equal(count(bare,'kv'),8)
  assert.equal(bare.connectors.clamping.open.length,2)
  // Lo scaffale aperto non ha schiena.
  assert.ok(clampNotes(make(newProject(4)).m).some(t=>/Senza schiena/.test(t)))
  assert.deepEqual(clampNotes(make(newProject(0)).m),[])
})
test('Essenziali · nessun connettore su zoccolo e schiena',()=>{
  for(const raw of [newProject(0),newProject(1),newProject(3),{...bench(),back:18,backMode:'dominoInner'},example('Armadio con schiena mista')]){
    const {m}=make(raw),roles=new Map(m.parts.map(o=>[o.id,o.role]))
    for(const g of m.connectors.groups)assert.ok(g.members.every(id=>!['base','back'].includes(roles.get(id))),raw.name+' · '+g.members)
    assert.ok(Object.values(m.connectors.clamping.refs).filter(r=>r.place==='plinth').every(r=>r.choice==='wood'))
  }
  const lib=make(newProject(0)).m
  assert.ok(lib.parts.some(o=>o.role==='base')&&lib.parts.some(o=>o.role==='back'))
  assert.equal(lib.connectors.dominoOnly.length>=4,true)
  // Anche con gli eccentrici, che a «Due per giunto» serrano lo zoccolo.
  const cam=make(newProject(0),'ess','cam34').m,roles=new Map(cam.parts.map(o=>[o.id,o.role]))
  assert.ok(cam.connectors.groups.every(g=>g.members.every(id=>roles.get(id)!=='base')))
})
test('Solo spigoli, Ogni divisorio e Due per giunto · conteggi di sempre',()=>{
  const table={min:[[8,0],[8,0],[8,0],[8,0],[8,0]],mid:[[12,0],[12,2],[8,0],[10,0],[10,0]],max:[[36,0],[20,2],[12,0],[24,0],[24,0]]}
  for(const [level,rows] of Object.entries(table))for(const [k,row] of rows.entries()){
    const {m}=make(newProject(k),level)
    assert.deepEqual([count(m,'kv'),count(m,'msv'),m.connectors.missing.length],[...row,0],level+' · '+newProject(k).name)
  }
  const b={min:[8,0,64],mid:[14,3,64],max:[24,6,36]}
  for(const [level,row] of Object.entries(b)){
    const {m}=make(bench(),level)
    assert.deepEqual([count(m,'kv'),count(m,'msv'),m.tenons.length],row,level)
  }
  assert.deepEqual(['min','mid','max'].map(level=>count(kitchen(level).model,'kv')),[40,42,80])
  // I valori nei file sono quelli di sempre; a video hanno il nome di ciò che serrano.
  assert.deepEqual(clampLevels,[['ess','Essenziali'],['min','Solo spigoli'],['mid','Ogni divisorio'],['max','Due per giunto']])
  for(const [key] of clampLevels)assert.equal(readClamping(key),key)
  assert.throws(()=>readClamping('tanto'),/livello di serraggio/)
  assert.match(clampHelp('ess',{fastening:'d8'}),/^Due connettori su ogni spigolo della scocca\..*1200 mm di luce\. Zoccolo e schiena sui tasselli\.$/)
  assert.equal(clampPlaces.span,'divisorio che spezza la luce')
})
test('File senza livello · resta com’è, e si apre come prima',()=>{
  const plain=make(bench(),'')
  assert.equal(plain.file.clamping,undefined)
  assert.deepEqual([count(plain.m,'kv'),count(plain.m,'msv'),plain.m.tenons.length],[12,3,72])
  assert.equal(plain.m.connectors.clamping,undefined)
  // Storico rovere 20 mm portato a 19: i numeri delle prove di sempre.
  const old=design(readProject(setFastening({...oak(0),t:19},'d8')))
  assert.deepEqual([count(old,'kv'),old.tenons.length,old.connectors.missing.length],[18,40,0])
  // Nessun campo nuovo: il file con «ess» ha solo il valore in più.
  const {file}=make(bench())
  assert.deepEqual(Object.keys(file).filter(k=>!(k in plain.file)),['clamping'])
  assert.equal(file.fastenerOverrides,undefined)
})
test('Scelta dei connettori · parte dagli essenziali, da qualunque punto; livelli e sequenze già scritti restano',()=>{
  const fresh=()=>({...newProject(0)})
  assert.equal(pickFastening(fresh(),'d8').clamping,'ess')
  assert.equal(pickFastening(fresh(),'cam34').clamping,'ess')
  assert.equal(pickFastening({...fresh(),fastening:'domino'},'d8').clamping,'ess')
  assert.equal(pickFastening({...fresh(),fastening:'glued'},'cam34').clamping,'ess')
  // M6 non ha livelli; un progetto salvato con i connettori resta senza livello anche cambiando connettore.
  assert.equal(pickFastening(fresh(),'m6').clamping,undefined)
  assert.equal(pickFastening({...fresh(),fastening:'d8'},'d8').clamping,undefined)
  assert.equal(pickFastening({...fresh(),fastening:'d8'},'cam34').clamping,undefined)
  assert.equal(pickFastening({...fresh(),fastening:'domino',clamping:'max'},'d8').clamping,'max')
  const kept=pickFastening({...fresh(),fastening:'m6',jointPattern:{name:'S / D / S',layout:'SDS'}},'d8')
  assert.deepEqual([kept.clamping,kept.jointPattern.layout],[undefined,'SDS'])
  assert.equal(proposesLevel(fresh(),'d8'),true)
  assert.equal(proposesLevel({...fresh(),fastening:'d8'},'cam34'),false)
  assert.equal(proposesLevel(fresh(),'domino'),false)
  assert.equal(setClamping({...fresh(),fastening:'d8',jointPattern:{name:'S / D / S',layout:'SDS'}},'ess').jointPattern,undefined)
  // Un mobile nuovo resta sui soli tasselli finché non si scelgono i connettori.
  assert.equal(newProject(0).fastening,undefined)
  assert.equal(newProject(0).clamping,undefined)
})
test('Le tre domande si leggono dal file',()=>{
  const ask=q=>assemblyChoice(q)
  assert.deepEqual(ask({fastening:'glued'}),{demount:'glued',clamp:'',count:''})
  assert.deepEqual(ask({fastening:'domino'}),{demount:'dry',clamp:'wood',count:''})
  assert.deepEqual(ask({}),{demount:'dry',clamp:'',count:''})
  assert.deepEqual(ask({fastening:'manual'}),{demount:'dry',clamp:'',count:''})
  assert.deepEqual(ask({fastening:'d8',clamping:'ess'}),{demount:'dry',clamp:'mixed',count:'ess'})
  assert.deepEqual(ask({fastening:'cam34',clamping:'ess'}),{demount:'dry',clamp:'mixed',count:'ess'})
  for(const q of [{fastening:'d8'},{fastening:'d8',clamping:'min'},{fastening:'cam34',clamping:'max'},{fastening:'d8',clamping:'ess',jointPattern:{name:'S / D / S',layout:'SDS'}}])
    assert.deepEqual(ask(q),{demount:'dry',clamp:'mixed',count:'manual'},JSON.stringify(q))
  for(const f of ['m6','mixed','mixedD8'])assert.deepEqual(ask({fastening:f,clamping:'ess'}),{demount:'dry',clamp:'mixed',count:''},f)
  // Le risposte scrivono solo `fastening` e, la prima volta, il livello.
  const q=chooseAssembly({...newProject(0),fastening:'domino'},'mixed')
  assert.deepEqual([q.fastening,q.clamping],['d8','ess'])
  assert.equal(chooseAssembly(q,'mixed'),null)
  assert.equal(chooseAssembly(structuredClone(q),'wood').fastening,'domino')
  assert.equal(chooseAssembly(structuredClone(q),'glued').fastening,'glued')
  assert.equal(chooseAssembly({...q,fastening:'glued'},'dry').fastening,'domino')
  assert.equal(chooseAssembly(q,'dry'),null)
  assert.throws(()=>chooseAssembly(q,'altro'),/non valida/)
  assert.equal(ruleName(q),'Meccanici essenziali')
  assert.equal(ruleName({fastening:'d8',clamping:'min'}),'«Solo spigoli»')
  assert.equal(ruleName({fastening:'d8'}),'Un connettore per giunto')
  assert.equal(ruleName({fastening:'domino',clamping:'ess'}),'')
})
test('Anteprima · quanti connettori, dove e quanto costano, prima di scegliere',()=>{
  const wood=readProject(setFastening(bench(),'domino'))
  const start=startPreview(wood)
  assert.equal(start.name,'Meccanici essenziali')
  assert.equal(start.used,'10 KV')
  assert.equal(start.kits,10)
  assert.equal(start.cost,27.9)
  assert.equal(start.minutes,30)
  assert.equal(wood.fastening,'domino','l’anteprima non tocca il progetto')
  const {file,m}=make(bench())
  const ess=levelPreview(file,m,'ess')
  assert.equal(ess.text.replace(/\s/g,' '),'10 KV · 0 MSV · 64 tasselli a secco · 27,90 CHF · 30 min')
  assert.equal(ess.where,'8 sugli spigoli di scocca · 2 sul divisorio D2')
  assert.deepEqual(ess.notes,[])
  assert.equal(levelPreview(file,m,'min').where,'8 sugli spigoli di scocca')
  assert.equal(levelPreview(file,m,'mid').kits,17)
  assert.equal(levelPreview(file,m,'ess'),ess,'una volta per file')
  assert.equal(clampWhere(...Object.values(make(wide()))),'8 sugli spigoli di scocca · 4 su 2 divisori · 4 su 2 ripiani')
  // Nel preventivo entrano come sempre.
  assert.equal(evaluate({q:file}).prices.connectors,27.9)
  const k=setFastening(kitchenExample(),'domino')
  assert.equal(startPreview(k).kits,42)
})
const corners=(file,m)=>jointItems(file,m).filter(q=>q.place==='corner')
test('Più giunti insieme · un progetto solo, con il prima e il dopo',()=>{
  const {file,m}=make(bench()),items=jointItems(file,m)
  assert.deepEqual(jointGroups.map(([key])=>items.filter(q=>q.place===key).length),[4,6,8,0])
  assert.equal(items.length,18)
  const four=corners(file,m)
  const t=trialMany(file,m,four,'domino')
  assert.equal(t.count,4)
  assert.deepEqual(t.skipped,[])
  assert.equal(t.text,'8 tasselli + 8 KV → 16 tasselli')
  assert.equal(file.fastenerOverrides,undefined,'la prova non tocca il progetto')
  assert.deepEqual(Object.keys(t.file.fastenerOverrides).sort(),four.map(q=>q.ref).sort())
  const next=readProject(t.file),after=design(next)
  assert.deepEqual([count(after,'kv'),after.tenons.length],[2,72])
  assert.equal(t.summary.kits,2)
  // «Riporta alla regola» toglie solo le scelte dei giunti indicati.
  const again=jointItems(next,after)
  const back=trialMany(next,after,again.filter(q=>q.place==='corner').slice(0,3),'auto')
  assert.equal(back.count,3)
  assert.equal(Object.keys(back.file.fastenerOverrides).length,1)
  assert.equal(count(design(readProject(back.file)),'kv'),8)
  assert.equal(trialMany(next,after,again.filter(q=>q.place==='divider'),'auto').count,0)
  assert.equal(clearChoices(next).fastenerOverrides,undefined)
  assert.ok(next.fastenerOverrides)
})
test('Più giunti insieme · ogni soluzione, a partire dai soli spigoli',()=>{
  const {file,m}=make(bench(),'min'),dividers=jointItems(file,m).filter(q=>q.place==='divider')
  assert.equal(dividers.length,6)
  const run=solution=>{
    const t=trialMany(file,m,dividers,solution),after=design(readProject(t.file))
    return [t.count,t.text,count(after,'kv'),after.tenons.length,after.connectors.missing.length]
  }
  assert.deepEqual(run('two'),[6,'24 tasselli → 12 tasselli + 12 KV',20,52,0])
  assert.deepEqual(run('swap'),[6,'24 tasselli → 18 tasselli + 6 KV',14,58,0])
  assert.deepEqual(run('add'),[6,'24 tasselli → 24 tasselli + 6 KV',14,64,0])
  assert.deepEqual(run('glued').slice(0,3),[6,'24 tasselli → 24 tasselli',8])
  assert.deepEqual(solutions.map(([key])=>key),['two','swap','add','domino','glued'])
  // Con gli eccentrici la soluzione usa il connettore del mobile.
  const cam=make(bench(),'min','cam34')
  const t=trialMany(cam.file,cam.m,jointItems(cam.file,cam.m).filter(q=>q.place==='divider'),'add')
  assert.equal(t.text,'24 tasselli → 24 tasselli + 6 eccentrici')
})
test('Più giunti insieme · dove la soluzione non entra il giunto resta com’è, e lo si dice',()=>{
  const {file,m}=make(newProject(0),'min'),items=jointItems(file,m)
  const plinth=items.filter(q=>q.place==='plinth')
  assert.ok(plinth.length>=4)
  // Sullo zoccolo il KV non entra: quei giunti restano ai tasselli.
  const t=trialMany(file,m,[...plinth,...items.filter(q=>q.place==='shelf').slice(0,2)],'add')
  assert.equal(t.count,2)
  assert.equal(t.skipped.length,plinth.length)
  assert.ok(t.skipped.every(o=>o.name&&o.reason))
  assert.deepEqual(Object.keys(t.file.fastenerOverrides).length,2)
  assert.equal(design(readProject(t.file)).connectors.missing.length,0)
  // Se non entra da nessuna parte non c'è nulla da applicare.
  const none=trialMany(file,m,plinth,'add')
  assert.deepEqual([none.count,none.file,none.text],[0,null,''])
  // Senza tasselli non c'è un tassello da sostituire.
  const bare=make({...newProject(0),method:'none'},'min')
  const swap=trialMany(bare.file,bare.m,corners(bare.file,bare.m),'swap')
  assert.equal(swap.count,0)
  assert.match(swap.skipped[0].reason,/non ci sono tasselli in legno da sostituire/)
})
test('Più giunti insieme · un MSV tolto da un lato non riscrive l’altro con dati vecchi',()=>{
  const {file,m}=make(newProject(1),'mid')
  assert.equal(count(m,'msv'),2)
  const items=jointChoices(file,m),one=items.find(q=>q.kits.some(k=>k.key==='msv'))
  // Scelta a mano di un MSV sui due lati, poi le due facce insieme ai soli tasselli.
  const through=readProject(chooseFastener(file,one,'msv')),tm=design(through)
  const pair=jointItems(through,tm).filter(q=>q.ref===one.ref||q.ref===one.opposite.ref)
  assert.equal(pair.length,2)
  assert.ok(pair.every(q=>q.custom==='msv'))
  for(const list of [pair,[...pair].reverse()]){
    const r=applyToJoints(through,list,()=>'domino')
    assert.deepEqual(r.skipped,[])
    assert.deepEqual([r.file.fastenerOverrides[one.ref],r.file.fastenerOverrides[one.opposite.ref]],['domino','domino'])
  }
  // Un solo file risultante, qualunque sia il numero dei giunti.
  const all=jointItems(file,m),r=applyToJoints(file,all,()=>'domino')
  assert.equal(Object.keys(r.file.fastenerOverrides).length,all.length)
  assert.notEqual(r.file,file)
  assert.equal(file.fastenerOverrides,undefined)
  assert.equal(applyToJoints(file,[],()=>'domino').file,file)
})
test('Composizione · la regola vale modulo per modulo e la scelta di più giunti usa i loro riferimenti',()=>{
  const raw={...setFastening(kitchenExample(),'d8'),clamping:'ess'}
  const model=assemble(readKitchen(raw)).model
  const items=jointItems(raw,model)
  assert.equal(items.filter(q=>q.place==='corner').length,20)
  assert.ok(items.every(q=>/^U\d+-/.test(q.ref)))
  const first=items.filter(q=>q.place==='corner'&&q.ref.startsWith('U1-'))
  assert.equal(first.length,4)
  const t=trialMany(raw,model,first,'domino')
  assert.equal(t.count,4)
  assert.equal(count(assemble(readKitchen(t.file)).model,'kv'),34)
  assert.equal(levelPreview(raw,model,'ess').kits,42)
  assert.match(levelPreview(raw,model,'ess').where,/^40 sugli spigoli di scocca · 2 sul ripiano M03-R1\.2$/)
})
test('I nomi dei posti · gruppi della scelta dai ruoli dei pannelli',()=>{
  const part=role=>({role})
  assert.equal(jointPlace(part('bottom'),part('side')),'corner')
  assert.equal(jointPlace(part('divider'),part('top')),'divider')
  assert.equal(jointPlace(part('shelf'),part('side')),'shelf')
  assert.equal(jointPlace(part('base'),part('side')),'plinth')
  assert.equal(jointPlace(part('partition'),part('shelf')),'shelf')
})
