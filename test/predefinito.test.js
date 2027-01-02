// Betulla multistrato 18 mm come materiale di partenza. Il predefinito è una
// costante del programma: vale per i mobili nuovi, mai per un file salvato.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {newProject,fromTemplate,templates,volumeProject,tableProject,design,readProject,validate,
  dominoExample,hardwareExample,concealedExample,insetExample} from '../src/mobile.js'
import {mats,predefinito,storico,spessori,spessoriScocca,spessoriSchiena} from '../src/finiture.js'
import {generateModule,newKitchen,kitchenExample,readKitchen,assemble,moduleTypes} from '../src/cucina.js'
import {makePattern,patterns} from '../src/modelli-modulari.js'
import {catalogueItems,asDefault,projects,wardrobe} from '../src/scelta-mobile.js'
import {mixedExample} from '../src/scelta-spazi.js'
import {sideboardExample,frontExample,backComparison} from '../src/esempi-schiena.js'
import {interiorExample,stackedExample,contentsExample,openerExample} from '../src/esempi-quote.mjs'
import {detailExamples,writeGroups} from '../src/esempi-dettagli.mjs'
import {kitExamples} from '../src/esempi-kit.mjs'
import {thinStock} from '../src/domino.js'
import {renderDecision} from '../src/passi-mobile.js'

const born=(q,name)=>{
  assert.equal(q.t,18,name+' · spessore');assert.equal(q.mat,'betulla',name+' · materiale');assert.equal(q.grain,true,name+' · vena')
}
const folder=new URL('../Esempi/',import.meta.url)
const saved=name=>JSON.parse(readFileSync(new URL(name,folder),'utf8'))
const plain=v=>JSON.parse(JSON.stringify(v))

test('Predefinito · betulla 18 mm, con lo storico rovere 20 a disposizione degli esempi',()=>{
  assert.deepEqual({...predefinito},{mat:'betulla',t:18})
  assert.deepEqual({...storico},{mat:'rovere',t:20})
  assert.throws(()=>{'use strict';predefinito.t=20},TypeError)
  assert.ok(Object.hasOwn(mats,predefinito.mat)&&Object.hasOwn(mats,storico.mat))
})
test('Predefinito · ogni modello di partenza nasce in betulla 18 e senza avvisi',()=>{
  for(const [k,[name]] of templates.entries()){
    const q=newProject(k)
    born(q,name)
    assert.equal(q.back,k===4?0:6,name+' · la schiena predefinita non cambia')
    const m=design(validate(q))
    assert.deepEqual([...m.issues,...m.alerts],[],name)
    born(fromTemplate(k,newProject(0,{},storico)),name+' da un progetto in rovere')
  }
  const old=newProject(1,{},storico)
  assert.deepEqual([old.t,old.mat,old.grain],[20,'rovere',true])
  assert.deepEqual([fromTemplate(0,old,19).t,fromTemplate(0,old,19).mat],[19,'betulla'])
  assert.deepEqual(Object.keys(newProject()),Object.keys(old))
})
test('Predefinito · volumi, tavoli, moduli e composizioni nuove seguono il predefinito',()=>{
  const current=newProject()
  born(volumeProject(current),'Volume');born(tableProject(current),'Tavolo');born(wardrobe(current,1200),'Armadio')
  assert.equal(tableProject(current).table.topT,28)
  for(const type of Object.keys(moduleTypes))born(generateModule(type).q,'Modulo '+type)
  born(newKitchen().modules[0].q,'Composizione nuova')
  // Chi aggiunge un modulo a una composizione esistente eredita il suo materiale.
  const oak=generateModule('base',newProject(0,{},storico)).q
  assert.deepEqual([oak.t,oak.mat],[18,'rovere'])
  assert.equal(generateModule('custom',newProject(0,{},storico)).q.t,20)
})
test('Predefinito · tutto il catalogo si apre in betulla 18 e valido, salvo i due tavoli a 24 mm',()=>{
  const thick={'Tavolo a spalle e terminale':1,'Scrittoio a L e archivio':1},seen=new Set()
  for(const item of catalogueItems()){
    const file=item.create(newProject())
    const read=file.modules?readKitchen(plain(file)):readProject(plain(file))
    const models=file.modules?[assemble(read).model,...read.modules.map(a=>design(a.q))]:[design(read)]
    for(const m of models){
      assert.ok(m.parts.length,item.name)
      assert.deepEqual([...m.issues,...(m.alerts||[]),...(m.hardwareIssues||[])],[],item.name)
    }
    for(const q of projects(file)){
      assert.equal(q.mat,'betulla',item.section+' · '+item.name)
      if(q.t===18)continue
      assert.ok(item.section==='Design modulari'&&thick[item.name]&&q.t===24&&q.family==='table',item.section+' · '+item.name+' · '+q.t+' mm')
      seen.add(item.name)
    }
  }
  assert.deepEqual([...seen].sort(),Object.keys(thick).sort())
})
test('Predefinito · un esempio aperto dal catalogo cambia solo materiale e spessore della scocca',()=>{
  const items=catalogueItems(),current=newProject()
  for(const [id,documented] of [['hardware',hardwareExample],['domino',dominoExample],['hidden',concealedExample],['flush',insetExample],
    ['mixed',mixedExample],['sideboard',sideboardExample],['front',frontExample],['comparison',backComparison]]){
    const original=plain(documented(current)),opened=plain(items.find(o=>o.id===id).create(current))
    for(const q of projects(original))Object.assign(q,{t:18,mat:'betulla',grain:true})
    assert.deepEqual(opened,original,id)
  }
  const line=items.find(o=>o.id==='line').create(current)
  assert.deepEqual(line.modules.map(a=>[a.q.t,a.q.mat]),Array(5).fill([18,'betulla']))
  assert.deepEqual(kitchenExample().modules.map(a=>[a.q.t,a.q.mat]),Array(5).fill([18,'rovere']))
  // Piani di lavoro e fascia dello zoccolo sono scelte dell'esempio.
  const equipped=items.find(o=>o.id==='equipped').create(current)
  assert.deepEqual([equipped.tops[0].mat,equipped.tops[0].t],['rovere',38])
})
test('Predefinito · se il nuovo spessore non regge resta l’esempio originale',()=>{
  const q=hardwareExample(),opened=asDefault(q)
  born(opened,'Esempio valido')
  // L'esempio di partenza non viene toccato.
  assert.notEqual(opened,q);assert.deepEqual([q.t,q.mat],[19,'rovere'])
  // Una cava profonda 20 mm sta in un pannello da 30, non in uno da 18: l'esempio resta com'è.
  const deep=newProject(0,{},{mat:'rovere',t:30})
  deep.backMode='groove';deep.groove.depth=20
  assert.doesNotThrow(()=>validate(plain(deep)))
  assert.throws(()=>validate({...plain(deep),t:18,mat:'betulla'}),/scanalatura attraverserebbe/)
  const before=plain(deep)
  assert.equal(asDefault(deep),deep)
  assert.deepEqual(plain(deep),before)
  // Lo stesso per una composizione: basta un modulo che non regge.
  const file=kitchenExample()
  Object.assign(file.modules[1].q,{t:30});file.modules[1].q.groove.depth=20
  assert.doesNotThrow(()=>readKitchen(plain(file)))
  assert.equal(asDefault(file),file)
  assert.deepEqual(file.modules.map(a=>a.q.mat),Array(5).fill('rovere'))
})
test('Predefinito · i file salvati si rileggono con il loro materiale e il loro spessore',()=>{
  const names=readdirSync(folder).filter(n=>n.endsWith('.incastro.json'))
  assert.ok(names.length>=35)
  let oak=0
  for(const name of names){
    const file=saved(name),read=file.modules?readKitchen(plain(file)):readProject(plain(file))
    const before=projects(file),after=projects(read)
    assert.equal(after.length,before.length,name)
    for(const [i,q] of before.entries()){
      assert.deepEqual([after[i].t,after[i].mat,after[i].grain,after[i].back],[q.t,q.mat,q.grain,q.back],name)
      if(q.mat==='rovere')oak++
    }
  }
  assert.ok(oak>30)
  const old=plain(newProject(0,{},storico))
  assert.deepEqual(readProject(plain(old)),old)
  // Il predefinito non completa mai un file: senza spessore o materiale è respinto.
  for(const key of ['t','mat']){
    const cut=plain(old);delete cut[key]
    assert.throws(()=>readProject(cut),/Spessore|Formato di progetto/)
  }
})
test('Predefinito · gli esempi documentati generano gli stessi file',async()=>{
  const same=(name,value)=>assert.deepEqual(plain(value),saved(name+'.incastro.json'),name)
  same('Libreria DOMINO',dominoExample());same('Madia con cassetti e ante',hardwareExample())
  same('Cassettiera con guide a scomparsa',concealedExample());same('Madia a filo',insetExample())
  same('Madia a spazi misti',mixedExample());same('Cucina lineare.cucina',kitchenExample())
  same('Madia con S1 interna',sideboardExample());same('Madia con frontale alto',frontExample())
  same('Quattro schiene DOMINO.cucina',backComparison());same('Madia con interni su misura',interiorExample())
  same('Moduli in appoggio.cucina',stackedExample());same('Guardaroba componibile.cucina',contentsExample())
  same('Ante a pressione',openerExample())
  for(const p of detailExamples())same(p.name,p)
  const written=[]
  const check=async(name,data)=>{if(name.endsWith('.json')){written.push(name);assert.equal(data,readFileSync(new URL(name,folder),'utf8'),name)}}
  await kitExamples(check);await writeGroups(check)
  assert.equal(written.length,6)
})
test('Spessori suggeriti · un elenco per materiale, diviso fra scocca e schiene leggere',()=>{
  assert.deepEqual(spessori.betulla,[4,6.5,9,12,15,18,21,24,27,30])
  assert.deepEqual(spessoriScocca('betulla'),[9,12,15,18,21,24,27,30])
  assert.deepEqual(spessoriSchiena('betulla'),[4,6.5,9,12])
  assert.ok(spessoriScocca('betulla').includes(predefinito.t))
  for(const mat of Object.keys(mats))if(!spessori[mat]){
    assert.deepEqual(spessoriScocca(mat),[]);assert.deepEqual(spessoriSchiena(mat),[])
  }
  // Ogni spessore proposto per la scocca è accettato; sotto 13 mm non c'è tassello.
  for(const t of spessoriScocca('betulla')){
    const q=validate({...newProject(1),t}),m=design(q)
    const none=m.issues.filter(s=>/Nessun profilo previsto con pannelli da/.test(s))
    assert.equal(none.length>0,t<13,t+' mm')
    if(t>=13)assert.deepEqual([...m.issues,...m.alerts],[],t+' mm')
  }
  for(const t of [4,6.5])assert.throws(()=>validate({...newProject(),t}),/Spessore da 8 a 50 mm/)
  // Le schiene leggere dell'elenco: applicate tutte, in cava quelle che la fresa da 6 lascia passare.
  for(const back of spessoriSchiena('betulla')){
    assert.doesNotThrow(()=>design(validate({...newProject(1),back,backMode:'applied'})),back+' mm applicata')
    const groove=()=>design(validate({...newProject(1),back,backMode:'groove'}))
    if(back>=6)assert.doesNotThrow(groove,back+' mm in cava');else assert.throws(groove,/fresa/i)
  }
})
test('Spessori suggeriti · la fila compare nel percorso, con il valore del progetto premuto',()=>{
  const row=(q,step='material')=>renderDecision({file:q,q,m:design(q),step,groupIndex:0,percorso:true})
  const buttons=html=>[...html.matchAll(/data-do="sheet" data-value="([^"]+)" aria-pressed="(true|false)"><b>([^<]+)<\/b>(?:<small>([^<]+)<\/small>)?/g)].map(a=>a.slice(1,5))
  const q=newProject()
  assert.deepEqual(buttons(row(q)),[['t:9','false','9','senza DOMINO'],['t:12','false','12','senza DOMINO'],['t:15','false','15',undefined],['t:18','true','18',undefined],
    ['t:21','false','21',undefined],['t:24','false','24',undefined],['t:27','false','27',undefined],['t:30','false','30',undefined]])
  assert.match(row(q),/role="group" aria-labelledby="sheets-t sheets-t-unit"><p><span id="sheets-t">Spessori suggeriti<\/span><small id="sheets-t-unit">mm<\/small>/)
  assert.match(row(q),/<span>Altro spessore<\/span><span class="decisionUnit"><input type="text" inputmode="decimal" autocomplete="off" data-decision="t" data-as="number" value="18"/)
  assert.equal(row(q).match(/data-decision="t"/g).length,1)
  assert.doesNotMatch(row(q),/non è tra gli spessori suggeriti/)
  // Fuori listino: nessun pulsante premuto e una nota che lo dice.
  const real={...q,t:17.6}
  assert.ok(buttons(row(real)).every(b=>b[1]==='false'))
  assert.match(row(real),/<p class="decisionNote">17,6 mm non è tra gli spessori suggeriti del multistrato di betulla\.<\/p>/)
  // Senza DOMINO nel progetto la nota sui tasselli non serve.
  assert.ok(buttons(row({...q,method:'none'})).every(b=>b[3]===undefined))
  // Un materiale senza elenco tiene il solo campo, con il nome di sempre.
  const oak={...q,mat:'rovere'}
  assert.deepEqual(buttons(row(oak)),[])
  assert.match(row(oak),/<span>Spessore scocca<\/span>/)
  // Fuori dal percorso unico il passo resta quello di prima.
  assert.doesNotMatch(renderDecision({file:q,q,m:design(q),step:'material'}),/puSheets|Altro spessore/)
  // Schiena leggera: stessi pulsanti, stesso campo. Interna con DOMINO: solo il campo.
  assert.deepEqual(buttons(row(q,'smart')).map(b=>b[0]+' '+b[1]),['back:4 false','back:6.5 false','back:9 false','back:12 false'])
  assert.deepEqual(buttons(row({...q,back:6.5},'smart')).map(b=>b[1]),['false','true','false','false'])
  assert.match(row(q,'smart'),/<span id="sheets-back">Spessori suggeriti per la schiena<\/span>/)
  assert.match(row(q,'smart'),/<span>Spessore schiena<\/span>/)
  assert.deepEqual(buttons(row({...q,backMode:'dominoInner',back:18},'smart')),[])
  assert.deepEqual(buttons(row(oak,'smart')),[])
  // La schiena con un materiale suo segue il suo elenco, non quello della scocca.
  assert.equal(buttons(row({...oak,finishes:{S1:{mat:'betulla',grain:true}}},'smart')).length,4)
  assert.deepEqual(buttons(row({...q,finishes:{S1:{mat:'mdf',grain:false}}},'smart')),[])
  assert.doesNotMatch(renderDecision({file:q,q,m:design(q),step:'smart',groupIndex:0}),/puSheets/)
})
test('Spessore reale · fra 17 e 18 mm il 6 non entra: giunti al 4 × 20 e avviso da verificare',()=>{
  const text='Con meno di 18 mm reali il DOMINO da 6 non entra: i giunti passano al 4 × 20. Misura il foglio prima di fresare.'
  const at=(t,change={})=>{const q={...newProject(1),t,...change},m=design(q);return {q,m,keys:[...new Set(m.joints.map(j=>j.profile.key))],note:thinStock(q,m)}}
  assert.deepEqual(at(18).keys,['6x40']);assert.equal(at(18).note,'')
  for(const t of [17.1,17.5,17.8,17.9]){
    const a=at(t)
    assert.deepEqual(a.keys,['4x20'],t+' mm')
    assert.equal(a.note,text,t+' mm')
    assert.deepEqual(a.m.issues,[],t+' mm')
  }
  assert.equal(at(17).note,'');assert.equal(at(18.2).note,'');assert.equal(at(15).note,'')
  // Senza tasselli, o con un formato scelto a mano, la frase non direbbe il vero.
  assert.equal(at(17.6,{method:'none'}).note,'')
  const manual=newProject(1);manual.t=17.6;Object.assign(manual.domino,{mode:'manual',size:'5x30'})
  assert.equal(thinStock(manual,design(manual)),'')
})

test('Predefinito · anche gli esempi del menu delle composizioni nascono in betulla 18 mm',async()=>{
  const {asDefault}=await import('../src/scelta-mobile.js')
  const {kitchenExample,equippedKitchen,workshopKitchen,readKitchen}=await import('../src/cucina.js')
  const {backComparison}=await import('../src/esempi-schiena.js')
  for(const make of [kitchenExample,equippedKitchen,workshopKitchen,backComparison]){
    const file=asDefault(make())
    readKitchen(file)
    for(const {q} of file.modules)assert.deepEqual([q.mat,q.t],['betulla',18],file.name+' · '+make.name)
  }
  // I quattro comandi del menu passano per lo stesso involucro del catalogo.
  const {readFileSync}=await import('node:fs')
  const menu=readFileSync(new URL('../src/moduli.js',import.meta.url),'utf8'),app=readFileSync(new URL('../src/app.js',import.meta.url),'utf8')
  for(const act of ['kEquipped','kTrial','kExample'])assert.match(menu,new RegExp(act+':\\(\\)=>\\{commit\\(asDefault\\('))
  assert.match(app,/backComparison:\(\)=>\{kitchen\.load\(asDefault\(backComparison\(\)\)\)/)
})
