// Colore delle parti: «dal foglio» (il colore è del materiale) e «a mano»
// (secchiello: nota di finitura per faccia, foglio grezzo nel piano di taglio).
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {newProject,design,readProject,validate,stockOf} from '../src/mobile.js'
import {plan} from '../src/tagli.js'
import {materialFor,setFinish,faceLabel,paintNote,sheetColour,colourName} from '../src/finiture.js'
import {createFamily} from '../src/progetti-ui.js'
import {faceKey,facesOfBay,brush,withPaint,setSheet,colouredRows,dropColour,clearColours,hasColours,paintedArea} from '../src/colore.js'
import {secchiello,owners,vanoAt,vanoFaces,coatsOf} from '../src/secchiello.js'
import {finishValue,tintFor} from '../src/materiali.js'
import {readKitchen,assemble,kitchenRows,configure,isWall} from '../src/cucina.js'
import {modulePositions} from '../src/composizione.js'
import {reasons} from '../src/fusione.js'
import {fusePlan,sharePlan} from '../src/unione.js'
import {contacts} from '../src/struttura-comune.js'
import {makePattern,patterns} from '../src/modelli-modulari.js'
import {partLinks} from '../src/riferimenti-pezzi.js'
import {convertLayout} from '../src/scelta-mobile.js'
import {panelCache} from '../src/engine/panels.js'
import {editFile} from '../src/percorso-composizione.js'
import {renderDecision} from '../src/passi-mobile.js'
import {review} from '../src/riepilogo.js'

const green='#35675f',dark='#363737'
const madia=()=>({...newProject(1),name:'Madia'})
const names=list=>list.map(f=>f.id+'.'+f.face).sort()
const sheetOf=(layout,id)=>layout.sheets.findIndex(s=>s.items.some(a=>a.id===id))
const cut=q=>{const m=design(q);return {m,layout:plan(m.parts,stockOf(q))}}
// Il contesto che l'app passa allo strumento: mobile singolo oppure composizione.
const single=q=>{const m=design(q);return {file:q,units:[{q,model:m,id:'',index:0}],model:m,combined:false}}
const combined=file=>({...assemble(file),file,combined:true})
// Lo strumento con un'app finta: `commit` registra i progetti scritti e li rende correnti.
function bench(start,context=single){
  const log={commits:[],coats:[],said:[]}
  let file=start
  const tool=secchiello({context:()=>context(file),index:()=>0,notify:t=>log.said.push(t),tell:t=>log.said.push(t),refresh(){},reveal(){},fronts(){},
    coats:map=>log.coats.push(map),commit:next=>{log.commits.push(next);file=next;return true}})
  return {tool,log,file:()=>file,set:next=>{file=next}}
}
// Faccia toccata nel 3D: pezzo, normale e punto, come li dà la scena.
function touch(ctx,id,axis,side){
  const part=ctx.model.parts.find(o=>o.id===id)
  const point=part.xyz.map((v,k)=>k===axis?v+(side>0?part.size[k]:0):v+part.size[k]/2)
  return {id,part,axis,side,point}
}

test('Colore · l’interno di un vano sono le facce che guardano dentro, schiena compresa',()=>{
  const q=madia(),m=design(q)
  assert.equal(m.openings.length,3)
  assert.deepEqual(names(facesOfBay(q,m,1)),['B1.hi','C1.lo','D1.hi','D2.lo','R2.1.hi','R2.1.lo','S1.hi'])
  // Il primo vano è chiuso dal fianco sinistro, l'ultimo dal destro: sempre la faccia interna.
  assert.deepEqual(names(facesOfBay(q,m,0)),['B1.hi','C1.lo','D1.lo','F1.hi','R1.1.hi','R1.1.lo','S1.hi'])
  assert.deepEqual(names(facesOfBay(q,m,2)),['B1.hi','C1.lo','D2.hi','F2.lo','R3.1.hi','R3.1.lo','S1.hi'])
  // Frontali, zoccolo e facce esterne non guardano dentro.
  for(const i of [0,1,2])assert.ok(!facesOfBay(q,m,i).some(f=>/^(A|Z)/.test(f.id)))
  assert.deepEqual(facesOfBay(q,m,7),[])
  // Con la schiena in scanalatura la faccia a vista è più avanti del filo dei fianchi.
  const grooved={...q,backMode:'groove'}
  assert.ok(names(facesOfBay(grooved,design(grooved),1)).includes('S1.hi'))
})
test('Colore · ripiani passanti: il vano è la cella, chiusa dai ripiani sopra e sotto',()=>{
  const q=convertLayout(madia(),true),m=design(q)
  const faces=facesOfBay(q,m,0)
  assert.ok(faces.length>=4,JSON.stringify(faces))
  const byId=id=>m.parts.find(o=>o.id===id)
  for(const f of faces)assert.ok(['side','top','bottom','divider','shelf','back'].includes(byId(f.id).role),f.id)
  assert.ok(faces.some(f=>f.id==='F1'&&f.face==='hi'))
})
test('Colore · la faccia toccata diventa lo, hi oppure coste secondo l’asse dello spessore',()=>{
  const m=design(madia()),side=m.parts.find(o=>o.id==='F1'),top=m.parts.find(o=>o.id==='C1'),door=m.parts.find(o=>o.role==='door')
  assert.deepEqual([faceKey(side,0,1),faceKey(side,0,-1),faceKey(side,1,1),faceKey(side,2,-1),faceKey(side,-1,0)],['hi','lo','edge','edge','edge'])
  assert.deepEqual([faceKey(top,1,-1),faceKey(top,1,1),faceKey(top,0,1)],['lo','hi','edge'])
  assert.deepEqual([faceKey(door,2,1),faceKey(door,2,-1)],['hi','lo'])
  assert.deepEqual([faceLabel(side,'hi'),faceLabel(side,'lo'),faceLabel(top,'lo'),faceLabel(door,'hi'),faceLabel(door,'lo'),faceLabel(side,'edge')],
    ['interno','esterno','interno','esterno','interno','coste'])
})

test('Secchiello · le pennellate restano in bozza: «Applica colore» scrive un solo progetto',()=>{
  const q=madia(),{tool,log,file}=bench(q),ctx=single(q)
  tool.run('colour',green)
  tool.paint(touch(ctx,'F1',0,1))
  tool.run('scope','piece')
  tool.paint(touch(ctx,'C1',1,1))
  tool.run('scope','vano')
  tool.paint(touch(ctx,'D1',0,1))
  // Tre pennellate: nessuna scrittura, il progetto è quello di prima, la bozza si vede nel modello.
  assert.equal(log.commits.length,0)
  assert.equal(file(),q);assert.equal(q.paint,undefined)
  assert.deepEqual(tool.state().draft,{faces:10,pieces:7})
  assert.deepEqual(log.coats.at(-1).get('F1'),{hi:green})
  assert.deepEqual(log.coats.at(-1).get('C1'),{lo:green,hi:green,edge:green})
  tool.run('apply')
  assert.equal(log.commits.length,1)
  const next=log.commits[0]
  assert.deepEqual(next.paint.F1,{hi:green})
  assert.deepEqual(next.paint.C1,{lo:green,hi:green,edge:green})
  assert.deepEqual(Object.keys(next.paint).sort(),['B1','C1','D1','D2','F1','R2.1','S1'])
  assert.deepEqual({...next,paint:undefined},{...q,paint:undefined},'cambia solo il campo paint')
  assert.doesNotThrow(()=>validate(next))
  assert.equal(tool.state().draft,null)
  assert.equal(log.coats.at(-1),null)
  // Senza bozza «Applica colore» non scrive nulla.
  tool.run('apply')
  assert.equal(log.commits.length,1)
})
test('Secchiello · «Annulla bozza» e «Togli l’ultima» non toccano il progetto',()=>{
  const q=madia(),{tool,log,file}=bench(q),ctx=single(q)
  tool.run('colour',dark)
  tool.paint(touch(ctx,'F1',0,1))
  tool.paint(touch(ctx,'F2',0,-1))
  tool.run('back')
  assert.deepEqual(tool.state().draft,{faces:1,pieces:1})
  tool.run('back')
  assert.equal(tool.state().draft,null)
  tool.paint(touch(ctx,'F1',0,1))
  tool.run('cancel')
  assert.equal(tool.state().draft,null);assert.equal(log.commits.length,0);assert.equal(file(),q)
  assert.equal(log.coats.at(-1),null)
})
test('Secchiello · la gomma toglie il colore a mano per faccia, pezzo o vano',()=>{
  const start=withPaint(madia(),{F1:{lo:dark,hi:dark,edge:dark},C1:{lo:green},D1:{hi:green},'R2.1':{hi:green}})
  const {tool,log}=bench(start),ctx=single(start)
  tool.run('eraser')
  assert.equal(tool.state().erasing,true)
  tool.paint(touch(ctx,'F1',0,1))
  assert.deepEqual(log.coats.at(-1).get('F1'),{lo:dark,edge:dark})
  tool.run('scope','vano')
  tool.paint(touch(ctx,'D1',0,1))
  tool.run('apply')
  assert.deepEqual(log.commits[0].paint,{F1:{lo:dark,edge:dark}})
  // Gomma sul pezzo intero: la voce sparisce, e con l'ultima anche il campo.
  tool.run('scope','piece')
  tool.paint(touch(single(log.commits[0]),'F1',0,-1))
  tool.run('apply')
  assert.equal(log.commits.length,2)
  assert.ok(!('paint' in log.commits[1]))
  // Dove non c'è colore a mano la gomma non apre una bozza.
  tool.paint(touch(single(log.commits[1]),'F2',0,1))
  assert.equal(tool.state().draft,null)
})
test('Secchiello · una modifica fatta altrove prevale sulla bozza',()=>{
  const q=madia(),{tool,log,set}=bench(q)
  tool.paint(touch(single(q),'F1',0,1))
  assert.ok(tool.state().draft)
  set({...q,w:q.w+100})
  tool.sync()
  assert.equal(tool.state().draft,null)
  assert.match(log.said.at(-1),/Bozza del colore scartata/)
  assert.equal(log.commits.length,0)
})

test('Piano di taglio · il colore a mano lascia il pezzo sul foglio grezzo, il colore del foglio no',()=>{
  const q=madia(),plain=cut(q)
  const painted=cut(withPaint(q,{F1:{lo:green,hi:green,edge:green},C1:{lo:green},'A1.1':{hi:green}}))
  assert.equal(painted.layout.sheets.length,plain.layout.sheets.length)
  assert.deepEqual(painted.layout.sheets.map(s=>[s.material,s.items.map(a=>a.id)]),plain.layout.sheets.map(s=>[s.material,s.items.map(a=>a.id)]))
  for(const id of ['F1','C1','A1.1']){
    const o=painted.m.parts.find(a=>a.id===id),was=plain.m.parts.find(a=>a.id===id)
    assert.equal(o.material,was.material,id);assert.equal(o.tint,undefined,id)
    assert.equal(sheetOf(painted.layout,id),sheetOf(plain.layout,id),id)
  }
  // Lo stesso colore scelto con il materiale: il pezzo va sul suo foglio.
  const sheet=cut(setFinish(q,['F1'],{mat:'betulla',grain:true,tint:green}))
  const own=sheet.layout.sheets[sheetOf(sheet.layout,'F1')]
  assert.equal(sheet.m.parts.find(o=>o.id==='F1').tint,green)
  assert.deepEqual(own.items.map(a=>a.id),['F1']);assert.equal(own.material,'Multistrato di betulla · Verde bosco')
  assert.equal(sheet.layout.sheets.length,plain.layout.sheets.length+1)
})
test('Foglio del mobile · il colore vale per i pezzi che seguono il materiale del mobile',()=>{
  const q=setSheet(madia(),green),m=design(q)
  assert.equal(q.sheetTint,green);assert.equal(sheetColour(q),green)
  assert.ok(m.parts.filter(o=>!o.mat).every(o=>o.tint===green&&o.material==='Multistrato di betulla · Verde bosco'))
  // Un pezzo con il suo materiale non lo eredita; «Nessun colore» toglie il campo.
  const mixed=design(setFinish(q,['F1'],{mat:'rovere',grain:true}))
  assert.equal(mixed.parts.find(o=>o.id==='F1').tint,undefined)
  assert.ok(!('sheetTint' in setSheet(q,'')))
  // Sull'MDF resta la tinta in massa già prevista.
  const mdf=setSheet({...madia(),mat:'mdf',grain:false},dark)
  assert.equal(mdf.mdfTint,dark);assert.ok(!('sheetTint' in mdf))
  assert.ok(design(mdf).parts.some(o=>o.material==='MDF · Antracite'))
  assert.doesNotThrow(()=>validate(q))
})
test('Distinta · il pezzo dipinto a mano porta la nota di finitura per faccia',()=>{
  const q=withPaint(madia(),{F1:{hi:dark},C1:{lo:green,hi:green,edge:green},'A1.1':{hi:green,edge:dark},'R2.1':{lo:dark,hi:dark}})
  const part=id=>design(q).parts.find(o=>o.id===id)
  assert.equal(part('F1').finishNote,'Da dipingere · interno · Antracite')
  assert.equal(part('C1').finishNote,'Da dipingere · tutto il pezzo · Verde bosco')
  assert.equal(part('A1.1').finishNote,'Da dipingere · esterno · Verde bosco / coste · Antracite')
  assert.equal(part('R2.1').finishNote,'Da dipingere · sotto + sopra · Antracite')
  assert.equal(part('F2').finishNote,undefined);assert.equal(part('F2').paint,undefined)
  assert.equal(part('F1').material,'Multistrato di betulla')
  assert.equal(paintNote({id:'X1',kind:'P',role:'wall'},{lo:'#123456'}),'Da dipingere · dietro · #123456')
  // Superficie da dipingere: facce A × B, coste sul perimetro.
  const f1=part('F1'),area=paintedArea([f1])
  assert.deepEqual(area,[{colour:dark,m2:Math.round(f1.a*f1.b/1e4)/100}])
  // Elenco per via: il foglio del mobile, i pezzi dal foglio, i pezzi a mano.
  const both=setFinish(setSheet(q,'#2d5578'),['A3.1'],{mat:'betulla',grain:true,tint:green})
  const rows=colouredRows(both,design(both))
  assert.deepEqual(rows.map(r=>r.via+' '+r.key),['sheet sheet','sheet tint:A3.1','hand paint:A1.1','hand paint:C1','hand paint:F1','hand paint:R2.1'])
  assert.equal(rows[0].title,'Foglio del mobile');assert.match(rows[0].detail,/Multistrato di betulla · \d+ pezzi/)
  assert.equal(rows.find(r=>r.key==='paint:F1').detail,'interno · Antracite')
  // «Togli» per voce, «Togli tutti i colori» in un colpo.
  assert.ok(!('sheetTint' in dropColour(both,'sheet')))
  assert.deepEqual(dropColour(both,'tint:A3.1').finishes['A3.1'],{mat:'betulla',grain:true})
  assert.ok(!('F1' in dropColour(both,'paint:F1').paint))
  const none=clearColours(both)
  assert.equal(hasColours(both),true);assert.equal(hasColours(none),false)
  assert.ok(design(none).parts.every(o=>!o.tint&&!o.paint))
  assert.equal(clearColours(none),null)
})
test('Composizione · la distinta in CSV porta la colonna «Finitura a mano» solo se serve',()=>{
  const file=readKitchen(makePattern('bar'))
  const before=kitchenRows(assemble(file))
  assert.ok(!before[0].includes('Finitura a mano'))
  file.modules[0].q=withPaint(file.modules[0].q,{F1:{hi:dark}})
  const rows=kitchenRows(assemble(readKitchen(file))),at=rows[0].indexOf('Finitura a mano')
  assert.equal(at,rows[0].length-1)
  assert.equal(rows.find(r=>r[0]==='M01-F1')[at],'Da dipingere · interno · Antracite')
  assert.equal(rows.find(r=>r[0]==='M01-F2')[at],'')
})

test('File salvati · senza `paint` il progetto si legge e si disegna senza campi nuovi',()=>{
  const folder=new URL('../Esempi/',import.meta.url)
  const files=readdirSync(folder).filter(f=>f.endsWith('.incastro.json'))
  assert.ok(files.length>5)
  for(const name of files){
    const data=JSON.parse(readFileSync(new URL(name,folder),'utf8')),kitchen=name.endsWith('.cucina.incastro.json')
    let file
    try{file=kitchen?readKitchen(data):readProject(data)}catch{continue}
    const units=kitchen?file.modules.map(a=>a.q):[file]
    for(const q of units){assert.ok(!('paint' in q)&&!('sheetTint' in q),name)}
    const parts=kitchen?assemble(file).model.parts:design(file).parts
    assert.ok(parts.every(o=>!('paint' in o)&&!('finishNote' in o)),name)
  }
})
test('File salvati · le tinte esistenti restano «dal foglio»: stesso materiale, stesso foglio a parte',()=>{
  // I modelli che nascono colorati: frontali tinti e fascia antracite, come prima.
  const file=readKitchen(makePattern('bar')),ctx=assemble(file)
  const fronts=ctx.model.parts.filter(o=>o.tint===green)
  assert.equal(fronts.length,5)
  for(const o of fronts){
    assert.equal(o.material,'Multistrato di betulla · Verde bosco');assert.equal(o.paint,undefined)
    assert.ok(ctx.layout.sheets[sheetOf(ctx.layout,o.id)].items.every(a=>fronts.some(f=>f.id===a.id)),o.id)
  }
  assert.ok(patterns.some(o=>makePattern(o.id).cover?.tint==='#363737'))
  // Lettura: valori validi accettati e normalizzati, gli altri rifiutati.
  const q=madia()
  assert.deepEqual(readProject({...q,paint:{F1:{hi:'#35675F',edge:'#ABCDEF'}},sheetTint:'#2D5578'}).paint,{F1:{hi:green,edge:'#abcdef'}})
  assert.equal(readProject({...q,sheetTint:'#2D5578'}).sheetTint,'#2d5578')
  assert.ok(!('paint' in readProject({...q,paint:{}})))
  for(const bad of [{F1:{}},{F1:{top:green}},{F1:{hi:'verde'}},{F1:{hi:''}},{'f-1':{hi:green}},{F1:green},[],'x'])
    assert.throws(()=>readProject({...q,paint:bad}),/Controlla i materiali/,JSON.stringify(bad))
  assert.throws(()=>readProject({...q,sheetTint:'blu'}),/Controlla i materiali/)
  assert.throws(()=>readProject({...q,paint:Object.fromEntries(Array.from({length:701},(_,i)=>['R'+(i%900+1)+'.'+(i%7),{hi:green}]))}),/Controlla i materiali/)
})
test('Materiale del pannello · aprire e confermare non cancella la tinta esistente',()=>{
  // Un frontale in betulla tinto, come nei «Design modulari».
  const p=setFinish(madia(),['A1.1'],{mat:'betulla',grain:true,tint:green}),o=design(p).parts.find(a=>a.id==='A1.1')
  const start=materialFor(o,p)
  assert.equal(start.tint,green)
  // Il dialogo parte dalla tinta del pezzo e, senza toccare nulla, la riscrive.
  const untouched=finishValue({start,key:start.mat,keep:false,grain:start.grain,tint:tintFor(p,start,start.mat),layers:0})
  assert.deepEqual(setFinish(p,['A1.1'],untouched).finishes['A1.1'],{mat:'betulla',grain:true,tint:green})
  // «Nessun colore» la toglie in modo esplicito; cambiando materiale il colore non segue.
  assert.ok(!('tint' in finishValue({start,key:'betulla',keep:false,grain:true,tint:''})))
  assert.equal(tintFor(p,start,'rovere'),'');assert.equal(tintFor({...p,mdfTint:dark},start,'mdf'),dark)
  // Un articolo dello Shop tenuto resta com'è, colore compreso.
  const offer={mat:'betulla',grain:true,tint:'#52372a',offer:{id:'x'}}
  assert.deepEqual(finishValue({start:offer,key:'betulla',keep:true,grain:true,tint:''}),offer)
  // Il dialogo non tocca la vernice data a mano.
  const painted=withPaint(p,{'A1.1':{lo:dark}})
  assert.deepEqual(setFinish(painted,['A1.1'],untouched).paint,{'A1.1':{lo:dark}})
})
test('Rinumerazione · la vernice segue il pezzo come la finitura',()=>{
  const q=withPaint(setFinish(madia(),['A1.1'],{mat:'betulla',grain:true,tint:green}),{'A1.1':{hi:dark},'A3.1':{hi:dark},F1:{hi:dark}})
  partLinks(q,new Map([['A1.1','A1.2'],['A3.1',null]]))
  assert.deepEqual(q.paint,{'A1.2':{hi:dark},F1:{hi:dark}})
  assert.deepEqual(Object.keys(q.finishes),['A1.2'])
  // Cambio di schema: divisori, ripiani e frontali ripartono; la scocca tiene il colore.
  const rows=convertLayout(withPaint(madia(),{D1:{hi:dark},'R1.1':{hi:dark},F1:{hi:dark},S1:{hi:dark}}),true)
  assert.deepEqual(rows.paint,{F1:{hi:dark},S1:{hi:dark}})
  assert.ok(!('paint' in convertLayout(withPaint(madia(),{D1:{hi:dark}}),true)))
})

test('Composizione · il secchiello scrive nel modulo del pezzo, in un solo file',()=>{
  const start=readKitchen(makePattern('bar')),{tool,log}=bench(start,combined),ctx=combined(start)
  assert.deepEqual(owners(ctx,'M02-F1'),[{unit:1,id:'F1'}])
  assert.deepEqual(owners(ctx,'PT1'),[]);assert.deepEqual(owners(ctx,'CZ1'),[])
  tool.run('colour',dark)
  tool.paint(touch(ctx,'M02-F1',0,1))
  // Piano e fascia non sono di un modulo: il secchiello lo dice e non apre una bozza per loro.
  tool.paint(touch(ctx,'PT1',1,1))
  assert.match(log.said.at(-1),/PT1 · .*si sceglie con il suo materiale/)
  // L'interno del vano vale per il modulo toccato, anche attraverso il suo frontale.
  tool.run('scope','vano')
  const door=ctx.model.parts.find(o=>o.id==='M01-A1.1')
  assert.deepEqual(vanoAt(ctx,{id:door.id,part:door,axis:2,side:1,point:door.xyz}),{unit:0,bay:0})
  const inner=touch(ctx,'M03-F1',0,1)
  assert.deepEqual(vanoAt(ctx,inner),{unit:2,bay:0})
  assert.ok(vanoFaces(ctx,{unit:2,bay:0}).every(f=>f.unit===2))
  tool.paint(inner)
  assert.equal(log.commits.length,0)
  assert.deepEqual(log.coats.at(-1).get('M02-F1'),{hi:dark})
  tool.run('apply')
  assert.equal(log.commits.length,1)
  const next=log.commits[0]
  assert.deepEqual(next.modules[1].q.paint,{F1:{hi:dark}})
  assert.ok(!('paint' in next.modules[0].q))
  assert.ok(Object.keys(next.modules[2].q.paint).includes('F1'))
  const done=assemble(readKitchen(next))
  assert.equal(done.model.parts.find(o=>o.id==='M02-F1').finishNote,'Da dipingere · interno · Antracite')
  // I pezzi dipinti stanno sugli stessi fogli di prima.
  assert.deepEqual(done.layout.sheets.map(s=>s.items.map(a=>a.id)),ctx.layout.sheets.map(s=>s.items.map(a=>a.id)))
  // «Togli tutti i colori»: tinte dei frontali, fascia e vernice, in un solo file.
  const none=clearColours(readKitchen(next))
  assert.ok(none.modules.every(a=>!hasColours(a.q)));assert.equal(none.cover.tint,'')
  assert.ok(assemble(readKitchen(none)).model.parts.every(o=>!o.tint&&!o.paint))
  assert.ok(assemble(readKitchen(none)).layout.sheets.length<done.layout.sheets.length)
})
test('Design modulari · ogni modello dichiara i colori con cui nasce e li toglie in un solo file',()=>{
  let coloured=0
  for(const o of patterns){
    const file=readKitchen(makePattern(o.id)),ctx=combined(file)
    const byId=new Map(ctx.model.parts.map(a=>[a.id,a]))
    const rows=ctx.units.flatMap(u=>colouredRows(u.q,u.model,id=>byId.get(u.shared?.[id]||u.id+'-'+id)))
    const tinted=ctx.model.parts.filter(a=>a.tint&&!/^(CZ|PT|RL)/.test(a.id)).length
    // Ogni pezzo tinto del modello ha la sua voce, e tutte sono «dal foglio».
    assert.equal(rows.length,tinted,o.id)
    assert.ok(rows.every(r=>r.via==='sheet'&&!r.fixed),o.id)
    const none=clearColours(file)
    if(!tinted&&!(file.cover&&file.cover.mode!=='none'&&file.cover.tint)){assert.equal(none,null,o.id);continue}
    coloured++
    assert.ok(assemble(readKitchen(none)).model.parts.every(a=>!a.tint),o.id)
  }
  assert.ok(coloured>=20,'modelli colorati: '+coloured)
})
test('Composizione · su un pannello in comune la vernice dei moduli si somma',()=>{
  const ctx={combined:true,units:[{id:'M01',index:0,shared:{F2:'MP1'}},{id:'M02',index:1,shared:{F1:'MP1'}}]}
  assert.deepEqual(owners(ctx,'MP1'),[{unit:0,id:'F2'},{unit:1,id:'F1'}])
  const map=coatsOf(ctx,{0:{F2:{lo:dark},C1:{lo:dark}},1:{F1:{hi:green}}})
  assert.deepEqual(map.get('MP1'),{lo:dark,hi:green});assert.deepEqual(map.get('M01-C1'),{lo:dark})
})

test('Modello 3D · il colore a mano è un attributo per vertice, solo sulle facce dipinte',()=>{
  const q=withPaint(madia(),{F1:{hi:green},C1:{edge:dark}}),m=design(q),cache=panelCache()
  cache.begin()
  const panel=id=>{const i=m.parts.findIndex(o=>o.id===id);return cache.panel(q,m,m.parts[i],i,false,null)}
  const side=panel('F1').geo,top=panel('C1').geo,plain=panel('F2').geo
  assert.equal(plain.hasAttribute('coat'),false)
  const painted=(geo,test)=>{
    const {normal,coat}=geo.attributes
    for(let i=0;i<normal.count;i++)assert.equal(coat.getX(i)>=0,test(normal.getX(i),normal.getY(i),normal.getZ(i)),'vertice '+i)
  }
  painted(side,x=>x>.9)
  painted(top,(x,y)=>Math.abs(y)<.5)
  cache.finish()
  // La stessa vernice riusa la geometria; una vernice diversa la rifà.
  cache.begin()
  assert.equal(panel('F1').geo,side)
  const i=m.parts.findIndex(o=>o.id==='F1')
  assert.notEqual(cache.panel(q,m,m.parts[i],i,false,null,false,{hi:dark}).geo,side)
  // Nella bozza un pezzo senza voce è senza vernice, anche se nel progetto l'aveva.
  assert.equal(cache.panel(q,m,m.parts[i],i,false,null,false,null).geo.hasAttribute('coat'),false)
  cache.finish()
})

// Fila posteriore: i moduli sono girati di mezzo giro. `lo` e `hi` restano quelli
// del pezzo nel suo mobile, per il clic, per il 3D e per la nota di finitura.
const rearUnits=ctx=>ctx.units.filter(u=>u.side==='rear'&&u.model.openings?.length&&!u.q.family&&!u.q.builtin)
// Verso, nel modello mostrato, della faccia di un fianco che guarda dentro il suo modulo.
const inwardOf=(u,part)=>part.xyz[0]+part.size[0]/2<u.x+u.q.w/2?1:-1
// Dove il 3D stende la vernice del pezzo: asse e verso della normale, per faccia.
function coatedSide(ctx,part,paint=part.paint){
  const cache=panelCache()
  cache.begin()
  const {normal,coat}=cache.panel(ctx.view,ctx.model,part,ctx.model.parts.indexOf(part),false,null,false,paint).geo.attributes
  const sides=new Set()
  for(let i=0;i<normal.count;i++)if(coat.getX(i)>=0){
    const a=[normal.getX(i),normal.getY(i),normal.getZ(i)],size=a.map(Math.abs),k=size.indexOf(Math.max(...size))
    sides.add('xyz'[k]+(a[k]<0?'-':'+'))
  }
  cache.finish()
  return [...sides].sort().join(' ')
}
const xSide=n=>'x'+(n<0?'-':'+'),zSide=n=>'z'+(n<0?'-':'+')
test('Fila posteriore · clic, 3D e nota di finitura dicono la stessa faccia del pezzo girato',()=>{
  const file=readKitchen(makePattern('bifronte')),ctx=combined(file),u=rearUnits(ctx)[0]
  const part=id=>ctx.model.parts.find(o=>o.id===u.id+'-'+id)
  const f1=part('F1'),inward=inwardOf(u,f1)
  // Il fianco «sinistro» del modulo girato sta a destra: la sua faccia interna guarda verso −x.
  assert.equal(f1.turned,true);assert.equal(inward,-1)
  assert.equal(faceLabel(f1,faceKey(f1,0,inward)),'interno')
  assert.equal(faceLabel(f1,faceKey(f1,0,-inward)),'esterno')
  assert.equal(faceKey(f1,1,1),'edge');assert.equal(faceKey(f1,2,-1),'edge')
  // Il frontale del modulo girato si vede dal retro: la faccia a vista guarda verso −z.
  const front=ctx.model.parts.find(o=>o.id.startsWith(u.id+'-')&&['door','drawerFace'].includes(o.role)),back=part('S1')
  const outward=front.xyz[2]<back.xyz[2]?-1:1
  assert.equal(outward,-1)
  assert.equal(faceLabel(front,faceKey(front,2,outward)),'esterno')
  assert.equal(faceLabel(back,faceKey(back,2,outward)),'interno')
  // Il cielo non si ribalta: sotto resta sotto.
  assert.equal(faceLabel(part('C1'),faceKey(part('C1'),1,-1)),'interno')
  // Nel 3D la vernice «interno» sta sulla faccia che guarda dentro.
  assert.equal(coatedSide(ctx,f1,{hi:green}),xSide(inward))
  assert.equal(coatedSide(ctx,front,{hi:green}),zSide(outward))
  // La pennellata sulla faccia interna scrive l'interno, e la distinta lo dice.
  const {tool,log}=bench(file,combined)
  tool.run('colour',dark)
  tool.paint(touch(ctx,f1.id,0,inward))
  tool.paint(touch(ctx,front.id,2,outward))
  tool.run('apply')
  const next=log.commits[0],local=front.id.slice(u.id.length+1)
  assert.deepEqual(next.modules[u.index].q.paint,{[local]:{hi:dark},F1:{hi:dark}})
  const done=assemble(readKitchen(next)),note=id=>done.model.parts.find(o=>o.id===id).finishNote
  assert.equal(note(f1.id),'Da dipingere · interno · Antracite')
  assert.equal(note(front.id),'Da dipingere · esterno · Antracite')
})
test('Fila posteriore · un modulo dipinto che cambia fila tiene il colore sulla stessa faccia del pezzo',()=>{
  const start=makePattern('bifronte'),i=start.modules.findIndex(a=>a.side!=='rear'&&!a.q.builtin&&!a.q.family)
  // Lascia libera la posizione in cui spostare il modulo senza trascinare la fila.
  start.modules.find(a=>a.side==='rear').space=1500
  start.modules[i].q=withPaint(start.modules[i].q,{F1:{hi:dark}})
  const file=readKitchen(start)
  const look=file=>{
    const ctx=combined(file),u=ctx.units[i],part=ctx.model.parts.find(o=>o.id===u.id+'-F1')
    return {side:u.side||'front',note:part.finishNote,inside:coatedSide(ctx,part)===xSide(inwardOf(u,part))}
  }
  assert.deepEqual(look(file),{side:'front',note:'Da dipingere · interno · Antracite',inside:true})
  const moved=readKitchen(editFile(structuredClone(file),i,'module.side','rear',{ctx:combined(file)}))
  assert.deepEqual(look(moved),{side:'rear',note:'Da dipingere · interno · Antracite',inside:true})
})
test('Fila posteriore · «Interno del vano» colora le stesse facce di un modulo anteriore',()=>{
  let seen=0
  for(const id of ['bifronte','atlante','testa','letto']){
    const file=readKitchen(makePattern(id)),ctx=combined(file)
    for(const u of rearUnits(ctx)){
      seen++
      const want=names(facesOfBay(u.q,u.model,0)),spot={unit:u.index,bay:0}
      assert.ok(want.length>=5,id+' '+u.id)
      assert.deepEqual(names(vanoFaces(ctx,spot)),want,id+' '+u.id)
      // Dal frontale, da una faccia interna del fianco e dalla schiena si arriva allo stesso vano.
      const part=s=>ctx.model.parts.find(o=>o.id===u.id+'-'+s),f1=part('F1'),inward=inwardOf(u,f1)
      const front=ctx.model.parts.find(o=>o.id.startsWith(u.id+'-')&&o.bay===0&&(o.role==='door'||o.drawer))
      if(front)assert.deepEqual(vanoAt(ctx,touch(ctx,front.id,2,-1)),spot,id+' '+u.id)
      assert.deepEqual(vanoAt(ctx,touch(ctx,f1.id,0,inward)),spot,id+' '+u.id)
      assert.deepEqual(vanoAt(ctx,touch(ctx,part('S1').id,2,-1)),spot,id+' '+u.id)
    }
  }
  assert.ok(seen>=4,'moduli girati provati: '+seen)
  // Lo strumento: una pennellata dentro il vano di un modulo girato, un solo progetto.
  const file=readKitchen(makePattern('bifronte')),ctx=combined(file),u=rearUnits(ctx)[0]
  const {tool,log}=bench(file,combined),f1=ctx.model.parts.find(o=>o.id===u.id+'-F1')
  tool.run('colour',dark);tool.run('scope','vano')
  tool.paint(touch(ctx,f1.id,0,inwardOf(u,f1)))
  assert.match(log.said.at(-1),new RegExp('^'+u.id+' · Interno del vano 1 · \\d+ facce · Antracite'))
  tool.run('apply')
  const paint=log.commits[0].modules[u.index].q.paint
  assert.deepEqual(paint.F1,{hi:dark});assert.deepEqual(paint.F2,{lo:dark});assert.deepEqual(paint.S1,{hi:dark})
  assert.equal(assemble(readKitchen(log.commits[0])).model.parts.find(o=>o.id===u.id+'-F2').finishNote,'Da dipingere · interno · Antracite')
})

// Tre basi affiancate senza tinte né ferramenta: la prima a un vano, la seconda a due.
function threeBases(){
  const file=structuredClone(makePattern('tavola'))
  for(const a of file.modules){delete a.q.finishes;delete a.q.fittings}
  file.modules[0]=configure(file.modules[0],{doors:0})
  file.modules[1]=configure(file.modules[1],{bays:2,doors:0})
  return file
}
const blue='#2d5578'
test('Una cassa sola · la vernice segue il pezzo vero e le facce che spariscono sono dichiarate',()=>{
  const start=threeBases()
  start.modules[0].q=withPaint(start.modules[0].q,{F2:{lo:green,hi:dark,edge:green},C1:{lo:green}})
  start.modules[1].q=withPaint(start.modules[1].q,{F1:{lo:dark,hi:dark,edge:dark},D1:{lo:dark,hi:dark},F2:{lo:dark}})
  const file=readKitchen(start),plan=fusePlan(file,combined(file),0,1,{}),q=plan.file.modules[0].q
  assert.equal(q.bays.length,3)
  // I due fianchi a contatto sono il divisorio di giunzione D1: restano le facce rivolte ai vani.
  assert.deepEqual(q.paint,{C1:{lo:green},D1:{lo:green,hi:dark},D2:{lo:dark,hi:dark},F2:{lo:dark}})
  const m=design(q),at=id=>m.parts.find(o=>o.id===id).xyz[0]
  assert.ok(at('D1')<at('D2')&&at('D2')<at('F2'))
  // Il fianco sinistro della cassa unita era del primo modulo, mai dipinto.
  assert.equal(m.parts.find(o=>o.id==='F1').paint,undefined)
  assert.equal(m.parts.find(o=>o.id==='F2').finishNote,'Da dipingere · interno · Antracite')
  // «Che cosa cambia» dice ciò che l'unione toglie o estende.
  const lines=plan.changes.find(c=>c.id==='Colore a mano').lines
  assert.deepEqual(lines,[
    'tolto da M01-F2, faccia esterna · Antracite: i due fianchi a contatto diventano un divisorio',
    'tolto da M02-F1, faccia esterna · Antracite: i due fianchi a contatto diventano un divisorio',
    'tolto dalle coste di M01-F2 e M02-F1: avevano colori diversi e diventano un divisorio solo',
    'C1 · interno · Verde bosco: vale ora per tutta la faccia del pezzo unito'])
  // Senza vernice nulla da dichiarare, e nessun campo nuovo.
  const plain=readKitchen(threeBases()),bare=fusePlan(plain,combined(plain),0,1,{})
  assert.ok(!bare.changes.some(c=>c.id==='Colore a mano'));assert.ok(!('paint' in bare.file.modules[0].q))
})
test('Una cassa sola · due colori diversi sulla stessa faccia di un pezzo che diventa uno: unione rifiutata con il motivo',()=>{
  const start=threeBases()
  start.modules[0].q=withPaint(start.modules[0].q,{C1:{lo:green}})
  start.modules[1].q=withPaint(start.modules[1].q,{C1:{lo:dark},B1:{hi:dark}})
  const file=readKitchen(start),units=modulePositions(file,isWall)
  const list=reasons(units[0],units[1])
  assert.deepEqual(list.map(o=>[o.key,o.kind,o.text]),[['paint','manual','colore a mano diverso su C1']])
  assert.throws(()=>fusePlan(file,combined(file),0,1,{}),/colore a mano diverso su C1/)
  // Lo stesso colore sulla stessa faccia non è un ostacolo.
  start.modules[1].q=withPaint(start.modules[1].q,{C1:{lo:green},B1:{hi:dark}})
  const same=readKitchen(start),plan=fusePlan(same,combined(same),0,1,{})
  assert.deepEqual(plan.file.modules[0].q.paint,{B1:{hi:dark},C1:{lo:green}})
  assert.deepEqual(plan.changes.find(c=>c.id==='Colore a mano').lines,['B1 · interno · Antracite: vale ora per tutta la faccia del pezzo unito'])
})
test('Unire i moduli · il colore del foglio è un ostacolo dichiarato, e «Uniforma» lo copia',()=>{
  const start=threeBases()
  start.modules[0].q=setSheet(start.modules[0].q,blue)
  const file=readKitchen(start),units=modulePositions(file,isWall)
  // Una cassa sola: come per la tinta dell'MDF.
  assert.deepEqual(reasons(units[0],units[1]).map(o=>[o.key,o.kind,o.text]),[['shell','fix','colore del foglio da uniformare']])
  assert.throws(()=>fusePlan(file,combined(file),0,1,{}),/colore del foglio da uniformare/)
  const fused=fusePlan(file,combined(file),0,1,{ref:0}).file.modules[0].q
  assert.equal(fused.sheetTint,blue)
  assert.ok(design(fused).parts.filter(o=>!o.mat).every(o=>o.tint===blue))
  assert.equal(fusePlan(file,combined(file),0,1,{ref:1}).file.modules[0].q.sheetTint,undefined)
  // Fianco in comune: il pannello condiviso si taglia da un foglio solo.
  const pair=contacts(file).find(c=>c.a===0&&c.b===1)
  assert.deepEqual(pair.obstacles.map(o=>[o.key,o.kind,o.text]),[['tint','fix','colore del foglio Blu contro nessuno']])
  assert.throws(()=>sharePlan(file,combined(file),{}),/colore del foglio Blu contro nessuno/)
  const shared=sharePlan(file,combined(file),{ref:0})
  assert.ok(shared.file.modules.every(a=>a.q.sheetTint===blue))
  assert.ok(shared.result.model.parts.filter(o=>/^MP\d/.test(o.id)).every(o=>o.tint===blue))
  assert.ok(shared.changes.some(c=>c.lines.includes('colore del foglio: come l’altro modulo')))
  // Senza colori del foglio nessun ostacolo nuovo.
  const plain=readKitchen(threeBases())
  assert.ok(contacts(plain).every(c=>!c.obstacles.length))
  assert.deepEqual(reasons(...modulePositions(plain,isWall).slice(0,2)),[])
})

// Il pannello «Colore e finitura» come lo vede chi lo apre: valore in testata, elenco e comandi.
function panelOf(q){
  const {tool}=bench(q),s={ctx:single(q),index:0},html=tool.html(s)
  return {value:tool.value(s),none:/Nessun colore: ogni pezzo/.test(html),clear:/data-paint="clear"/.test(html),
    rows:[...html.matchAll(/<li>.*?<b>(.*?)<\/b><small>(.*?)<\/small>/g)].map(m=>m[1]+' — '+m[2])}
}
test('Colori orfani · tolto il pezzo la vernice esce dal progetto, e non torna su un pezzo nuovo con lo stesso codice',()=>{
  const start=validate(withPaint(madia(),{D2:{lo:dark,hi:dark},'R3.1':{hi:dark},'A3.1':{hi:dark},F1:{hi:dark}}))
  assert.deepEqual(Object.keys(start.paint),['A3.1','D2','F1','R3.1'])
  // Scocca › Vani da tre a due, per la via del percorso: nello stesso passaggio escono i colori dei pezzi tolti.
  const two=validate(editFile(structuredClone(start),0,'bays',2))
  assert.deepEqual(two.paint,{F1:{hi:dark}})
  assert.deepEqual(readProject(JSON.parse(JSON.stringify(two))).paint,{F1:{hi:dark}})
  const three=validate(editFile(structuredClone(two),0,'bays',3))
  three.bays[2].doors=1;three.bays[2].n=1
  assert.deepEqual(design(validate(three)).parts.filter(o=>o.paint).map(o=>o.id),['F1'])
  // Ripiani: tolto il secondo, il suo colore non aspetta il prossimo.
  const shelves=validate(withPaint({...newProject(0),name:'Libreria'},{'R1.2':{lo:dark},'R1.1':{hi:dark}}))
  const one=validate(editFile(structuredClone(shelves),0,'shelves.0',1))
  assert.deepEqual(one.paint,{'R1.1':{hi:dark}})
  assert.equal(design(validate(editFile(structuredClone(one),0,'shelves.0',2))).parts.find(o=>o.id==='R1.2').paint,undefined)
  // Un file con codici che non esistono si legge pulito.
  assert.deepEqual(readProject({...madia(),paint:{Z99:{hi:dark},'R9.9':{edge:dark},F2:{lo:dark}}}).paint,{F2:{lo:dark}})
  assert.ok(!('paint' in readProject({...madia(),paint:{Z99:{hi:dark}}})))
  // Nulla da togliere: lo stesso progetto, senza copie.
  assert.equal(validate(two),two)
  // Nella composizione vale per ogni modulo.
  const kitchen=structuredClone(makePattern('bar'))
  kitchen.modules[0].q={...kitchen.modules[0].q,paint:{F1:{hi:dark},'R7.7':{hi:dark}}}
  assert.deepEqual(readKitchen(kitchen).modules[0].q.paint,{F1:{hi:dark}})
  // Le finiture dei singoli pezzi restano come prima.
  const tinted=validate(setFinish(madia(),['A3.1'],{mat:'betulla',grain:true,tint:green}))
  assert.ok(validate(editFile(structuredClone(tinted),0,'bays',2)).finishes['A3.1'])
})
test('Colore e finitura · il pannello non dice «Nessun colore» se il progetto porta dati di colore',()=>{
  assert.deepEqual(panelOf(madia()),{value:'Nessun colore',none:true,clear:false,rows:[]})
  // Una tinta dell'MDF rimasta annotata su un mobile che non è più in MDF.
  const kept={...madia(),mdfTint:dark}
  assert.equal(hasColours(kept),true)
  assert.deepEqual(panelOf(kept),{value:'Non in uso: 1 voce',none:false,clear:true,rows:['Colore MDF ricordato — in uso solo se il mobile torna in MDF · Antracite']})
  assert.deepEqual(colouredRows(kept,design(kept)).map(r=>r.via+' '+r.key),['idle spare'])
  assert.ok(!('mdfTint' in dropColour(kept,'spare')))
  // Il colore di un foglio su un mobile in MDF, dove vale la tinta dell'MDF.
  const mdf={...madia(),mat:'mdf',grain:false,sheetTint:blue}
  assert.deepEqual(panelOf(mdf).rows,['Colore del foglio non in uso — con l’MDF vale la tinta dell’MDF · Blu'])
  assert.ok(!('sheetTint' in dropColour(mdf,'spare')))
  // Vernice di un pezzo che il modello non ha: resta in vista finché non si toglie.
  const ghost={...madia(),paint:{Z99:{hi:dark}}}
  assert.deepEqual(panelOf(ghost),{value:'Non in uso: 1 voce',none:false,clear:true,rows:['Z99 · pezzo non presente — colore a mano rimasto nel progetto · Antracite']})
  assert.ok(!('paint' in dropColour(ghost,'paint:Z99')))
  assert.equal(hasColours(clearColours(kept)),false)
})

test('Materiale del mobile · cambiando materiale il colore del foglio non segue, nello stesso passaggio',()=>{
  const start=validate(setSheet(madia(),blue))
  const step=q=>renderDecision({file:q,q,m:design(q),index:0,step:'material',percorso:true})
  // Prima di cambiare, la sezione lo dice; senza colore del foglio non dice nulla.
  assert.match(step(start),/Il foglio del mobile è Blu\. Cambiando materiale il colore non segue/)
  assert.doesNotMatch(step(madia()),/Cambiando materiale/)
  // Da betulla a MDF e poi a rovere: il colore non resta nascosto e non ritorna.
  const mdf=validate(editFile(structuredClone(start),0,'mat','mdf'))
  assert.ok(!('sheetTint' in mdf));assert.equal(hasColours(mdf),false)
  assert.deepEqual(panelOf(mdf),{value:'Nessun colore',none:true,clear:false,rows:[]})
  const oak=validate(editFile(structuredClone(mdf),0,'mat','rovere'))
  assert.ok(design(oak).parts.every(o=>!o.tint&&o.material==='Rovere naturale'))
  assert.ok(design(validate(editFile(structuredClone(start),0,'mat','noce'))).parts.every(o=>!o.tint))
  // Lo stesso materiale, o un'altra scelta della scocca, lasciano il colore dov'è.
  assert.equal(validate(editFile(structuredClone(start),0,'mat','betulla')).sheetTint,blue)
  assert.equal(validate(editFile(structuredClone(start),0,'grain',false)).sheetTint,blue)
  // La vernice a mano non è del foglio: resta.
  const painted=validate(withPaint(start,{F1:{hi:dark}}))
  assert.deepEqual(validate(editFile(structuredClone(painted),0,'mat','rovere')).paint,{F1:{hi:dark}})
  // In composizione: dal percorso e dalla scheda del modulo.
  const three=threeBases()
  three.modules[0].q=setSheet(three.modules[0].q,blue)
  const file=readKitchen(three)
  const next=readKitchen(editFile(structuredClone(file),0,'mat','rovere',{ctx:combined(file)}))
  assert.equal(next.modules[0].q.mat,'rovere');assert.ok(!('sheetTint' in next.modules[0].q))
  assert.ok(!('sheetTint' in configure(file.modules[0],{mat:'noce'}).q))
  assert.equal(configure(file.modules[0],{w:700}).q.sheetTint,blue)
})

test('Pannello in comune · una voce e un conteggio per pezzo; «Togli» toglie davvero; la superficie è nel riepilogo',()=>{
  const plain=readKitchen(threeBases()),start=sharePlan(plain,combined(plain),{}).file
  const {tool,log}=bench(start,combined),ctx=combined(start)
  assert.deepEqual(owners(ctx,'MP1'),[{unit:0,id:'F2'},{unit:1,id:'F1'}])
  tool.run('colour',dark)
  tool.paint(touch(ctx,'MP1',0,1))
  // Una faccia di un pezzo, anche se sta scritta nei due moduli che lo condividono.
  assert.deepEqual(tool.state().draft,{faces:1,pieces:1})
  tool.run('apply')
  assert.match(log.said.at(-1),/^Colore applicato · 1 faccia su 1 pezzo\./)
  const painted=log.commits[0]
  assert.deepEqual(painted.modules.map(a=>a.q.paint||null),[{F2:{hi:dark}},{F1:{hi:dark}},null])
  const s={ctx:combined(painted),index:0},hand=[...tool.html(s).matchAll(/<li>.*?<b>(.*?)<\/b><small>(.*?)<\/small>.*?data-value="([^"]*)"/g)].filter(m=>!m[3].endsWith('cover')).map(m=>m.slice(1,4).join(' | '))
  assert.deepEqual(hand,['MP1 · Montante condiviso 1 | destra · Antracite | shared|MP1'])
  assert.match(tool.value(s),/A mano: 1 pezzo$/)
  // Il riepilogo porta la superficie del pannello in comune, che non è di un modulo.
  assert.match(review(combined(readKitchen(painted))),/<dt>Pannelli in comune da dipingere a mano<\/dt><dd>[\d,]+ m² Antracite<\/dd>/)
  assert.doesNotMatch(review(combined(start)),/Pannelli in comune da dipingere/)
  // «Togli» sulla voce: un solo progetto, il pannello torna grezzo.
  tool.run('drop','shared|MP1')
  assert.equal(log.commits.length,2)
  assert.ok(log.commits[1].modules.every(a=>!a.q.paint))
  const bare=combined(readKitchen(log.commits[1])).model.parts.find(o=>o.id==='MP1')
  assert.equal(bare.paint,undefined);assert.equal(bare.finishNote,undefined)
})
test('Secchiello · una bozza tornata al progetto si chiude: niente «Applica», niente Annulla promesso',()=>{
  const q=madia(),{tool,log}=bench(q),ctx=single(q)
  tool.run('colour',dark)
  tool.paint(touch(ctx,'F1',0,1))
  tool.run('eraser')
  tool.paint(touch(ctx,'F1',0,1))
  assert.equal(tool.state().draft,null)
  assert.match(log.said.at(-1),/colore tolto · la bozza è tornata al progetto$/)
  assert.equal(log.coats.at(-1),null)
  const html=tool.html({ctx,index:0})
  assert.match(html,/Nessuna pennellata in bozza\./);assert.match(html,/data-paint="apply" disabled/)
  tool.run('apply')
  assert.equal(log.commits.length,0)
  assert.ok(!log.said.some(t=>/Colore applicato|Annulla lo toglie/.test(t)))
  // Su un pezzo già dipinto: tolto e rimesso lo stesso colore, la bozza si chiude allo stesso modo.
  const painted=withPaint(madia(),{F1:{hi:dark}}),again=bench(painted),face=touch(single(painted),'F1',0,1)
  again.tool.run('colour',dark);again.tool.run('eraser')
  again.tool.paint(face)
  assert.deepEqual(again.tool.state().draft,{faces:1,pieces:1})
  again.tool.run('eraser')
  again.tool.paint(face)
  assert.equal(again.tool.state().draft,null);assert.equal(again.log.commits.length,0)
})

test('Distinta · un solo nome per colore nella riga, e il massello non prende il colore del foglio',()=>{
  // Foglio e vernice nello stesso colore dei modelli: materiale, nota ed elenco lo chiamano allo stesso modo.
  const q=validate(withPaint(setSheet(madia(),green),{F1:{hi:green}})),m=design(q),f1=m.parts.find(o=>o.id==='F1')
  assert.equal(f1.material,'Multistrato di betulla · Verde bosco')
  assert.equal(f1.finishNote,'Da dipingere · interno · Verde bosco')
  assert.match(colouredRows(q,m)[0].detail+' · '+colourName(colouredRows(q,m)[0].colours[0]),/Verde bosco$/)
  assert.equal(plan(m.parts,stockOf(q)).sheets.find(s=>s.items.some(a=>a.id==='F1')).material,'Multistrato di betulla · Verde bosco')
  // I colori della gamma e quelli senza nome restano com'erano.
  assert.equal(design(setSheet(madia(),dark)).parts[0].material,'Multistrato di betulla · Antracite')
  assert.equal(design(setSheet(madia(),'#123456')).parts[0].material,'Multistrato di betulla · #123456')
  // Tavolo in rovere con il piano in massello di rovere: il foglio colorato vale per gambe e fasce, non per le tavole.
  const table=createFamily(newProject(),'table','elle')
  const oak=validate(setSheet({...table,mat:'rovere',grain:true,table:{...table.table,top:'solid',wood:'rovere'}},blue)),parts=design(oak).parts
  const boards=parts.filter(o=>o.solid)
  assert.ok(boards.length>=2)
  assert.ok(boards.every(o=>!o.tint&&o.material==='Rovere naturale · massello'))
  assert.ok(parts.filter(o=>!o.solid).every(o=>o.tint===blue&&o.material==='Rovere naturale · Blu'))
  assert.match(colouredRows(oak,design(oak))[0].detail,new RegExp('Rovere naturale · '+(parts.length-boards.length)+' pezzi'))
  const layout=plan(parts,stockOf(oak))
  assert.ok(layout.sheets.filter(s=>s.items.some(a=>boards.some(b=>b.id===a.id))).every(s=>s.material==='Rovere naturale · massello'))
})

test('Secchiello · senza toccare il modello: pezzo dall’elenco e comando per faccia, nella stessa bozza',()=>{
  const q=madia(),{tool,log}=bench(q),ctx=single(q),s={ctx,index:0}
  const strokes=()=>[...tool.html(s).matchAll(/data-paint="stroke" data-value="(\w+)">([^<]+)</g)].map(m=>m[1]+' · '+m[2])
  const html=tool.html(s)
  assert.match(html,/<summary>Colorare senza toccare il modello<\/summary>/)
  assert.match(html,/<label class="decisionField"><span>Pezzo<\/span><select data-paint="piece">/)
  assert.match(html,/role="group" aria-label="Colora il pezzo scelto"/)
  assert.equal((html.match(/<option value=/g)||[]).length,ctx.model.parts.length)
  tool.run('colour',dark)
  tool.pick('F1')
  assert.match(tool.html(s),/<option value="F1" selected>F1 · Fianco sinistro<\/option>/)
  assert.deepEqual(strokes(),['lo · Faccia: esterno','hi · Faccia: interno','edge · Coste','all · Tutto il pezzo'])
  tool.run('stroke','hi')
  assert.deepEqual(tool.state().draft,{faces:1,pieces:1});assert.equal(log.commits.length,0)
  assert.equal(log.said.at(-1),'F1 · Fianco sinistro · interno · Antracite · in bozza')
  assert.deepEqual(log.coats.at(-1).get('F1'),{hi:dark})
  tool.pick('C1')
  assert.deepEqual(strokes().slice(0,2),['lo · Faccia: interno','hi · Faccia: sopra'])
  tool.run('stroke','all')
  // La stessa faccia due volte non aggiunge nulla.
  tool.run('stroke','hi')
  assert.match(log.said.at(-1),/è già Antracite$/)
  tool.run('apply')
  assert.equal(log.commits.length,1)
  assert.deepEqual(log.commits[0].paint,{C1:{lo:dark,hi:dark,edge:dark},F1:{hi:dark}})
  // Con la gomma gli stessi comandi tolgono il colore, e il gruppo lo dice.
  tool.run('eraser')
  assert.match(tool.html({ctx:single(log.commits[0]),index:0}),/role="group" aria-label="Togli il colore dal pezzo scelto"/)
  tool.run('stroke','edge')
  tool.run('apply')
  assert.deepEqual(log.commits[1].paint,{C1:{lo:dark,hi:dark},F1:{hi:dark}})
  // In composizione l'elenco porta solo i pezzi dei moduli, con il loro codice.
  const file=readKitchen(makePattern('bar')),kitchen=bench(file,combined),whole=combined(file)
  const list=[...kitchen.tool.html({ctx:whole,index:0}).matchAll(/<option value="([^"]+)"/g)].map(m=>m[1])
  assert.ok(list.includes('M02-F1'));assert.ok(!list.some(id=>/^(PT|CZ)\d/.test(id)))
  assert.equal(list.length,whole.model.parts.filter(o=>owners(whole,o.id).length).length)
  kitchen.tool.run('colour',dark);kitchen.tool.pick('M02-F1')
  kitchen.tool.run('stroke','hi');kitchen.tool.run('apply')
  assert.deepEqual(kitchen.log.commits[0].modules[1].q.paint,{F1:{hi:dark}})
})

import {conRetro} from './retro-esempio.js'
import {resizeBand} from '../src/struttura.js'

test('Solo il vano · due tinte sulla stessa schiena, limiti in distinta, area netta, gomma e riapertura',()=>{
  const p=conRetro(),ctx=single(p),{tool,log,file}=bench(p)
  const hit=i=>{
    const f=touch(ctx,'S1',2,1),b=ctx.model.openings[i]
    f.point=[b.x+b.width/2,b.y+b.height/2,f.point[2]]
    tool.paint(f)
  }
  tool.run('scope','vano')
  assert.match(tool.html({ctx,index:0}),/Solo il vano/)
  tool.run('extent','local')
  tool.run('colour',green);hit(3)
  assert.deepEqual(tool.state().draft,{faces:5,pieces:5})
  assert.deepEqual(log.coats.at(-1).get('S1').hi.zones[0].rect,[380.7,411,743.3,804])
  assert.deepEqual(file(),p)
  tool.run('colour',dark);hit(2)
  tool.run('back')
  assert.equal(log.coats.at(-1).get('S1').hi.zones.length,1)
  hit(2);tool.run('apply')
  assert.equal(log.commits.length,1)
  const q=readProject(JSON.parse(JSON.stringify(file()))),m=design(q)
  assert.deepEqual(q.paint.S1.hi.zones,[{bay:2,hex:dark},{bay:3,hex:green}])
  const back=m.parts.find(o=>o.id==='S1')
  assert.match(back.finishNote,/vano 4.*380,7.*743,3.*411.*804.*Verde bosco/i)
  assert.match(back.finishNote,/vano 3/i)
  assert.equal(m.parts.filter(o=>o.role==='back').length,1)
  assert.deepEqual(paintedArea(m.parts).sort((a,b)=>a.colour.localeCompare(b.colour)),[{colour:green,m2:.73},{colour:dark,m2:.73}])
  assert.deepEqual(m.parts.find(o=>o.id==='C1').paint.lo.zones[1].rect,[380.7,0,743.3,389])
  assert.deepEqual(cut(q).layout.sheets.map(s=>s.items.map(i=>i.id)),cut(p).layout.sheets.map(s=>s.items.map(i=>i.id)))
  tool.run('eraser');hit(2);tool.run('apply')
  assert.deepEqual(file().paint.S1.hi.zones,[{bay:3,hex:green}])
  hit(3);tool.run('apply')
  assert.equal(file().paint,undefined)
  const expanded=structuredClone(q)
  resizeBand(expanded,0,3)
  assert.deepEqual(expanded.paint.S1.hi.zones.map(z=>z.bay),[3,4])
  assert.equal(design(expanded).parts.find(o=>o.id==='S1').finishNote.includes('vano 5'),true)
})

test('Solo il vano · la gomma può lasciare una zona grezza su una faccia dipinta',()=>{
  const p=withPaint(madia(),{S1:{hi:green}}),ctx=single(p),{tool,file}=bench(p)
  tool.run('scope','vano');tool.run('extent','local');tool.run('eraser')
  tool.paint(touch(ctx,'S1',2,1));tool.run('apply')
  const q=readProject(file()),back=design(q).parts.find(o=>o.id==='S1')
  assert.match(back.finishNote,/vano 2.*grezzo/)
  const [z]=back.paint.hi.zones
  assert.deepEqual(paintedArea([back]),[{colour:green,m2:Math.round((back.a*back.b-(z.rect[2]-z.rect[0])*(z.rect[3]-z.rect[1]))/1e4)/100}])
  tool.run('eraser');tool.run('colour',green);tool.paint(touch(ctx,'S1',2,1));tool.run('apply')
  assert.deepEqual(file().paint.S1,p.paint.S1)
  const bad={base:'',zones:[{bay:0,hex:'<no>'}]}
  assert.throws(()=>readProject({...p,paint:{S1:{hi:bad}}}))
  assert.throws(()=>readProject({...p,paint:{S1:{edge:{base:'',zones:[{bay:0,hex:dark}]}}}}))
})

test('Solo il vano · la zona segue la nuova larghezza e i colori dei vicini restano separati',()=>{
  const q=withPaint(madia(),{S1:{hi:{base:'',zones:[{bay:0,hex:green},{bay:1,hex:dark}]}}})
  for(const w of [q.w,q.w+100]){
    const m=design(readProject({...q,w})),back=m.parts.find(o=>o.id==='S1')
    const [a,b]=back.paint.hi.zones
    assert.ok(Math.abs(a.rect[2]-a.rect[0]-m.openings[0].width)<.001)
    assert.ok(Math.abs(b.rect[0]-a.rect[2]-q.t)<.001)
    const cache=panelCache()
    cache.begin()
    const {geo}=cache.panel(q,m,back,0,false,null,true)
    assert.equal(geo.userData.zones.length,2)
    assert.equal(geo.getAttribute('coatPoint').count,geo.getAttribute('position').count)
    cache.finish()
  }
})

import {documentForSave} from '../src/formato.js'
const across=()=>{
  const q={...newProject(4),w:500,h:400,d:300,base:0,back:0,t:18,method:'none',topFit:'cover',bottomFit:'cover',bays:[{n:0,levels:[],doors:0}]}
  return readKitchen({format:'incastro-cucina',version:2,sharedPanels:{fullTop:true},name:'Due moduli',level:1440,
    modules:[0,1].map(()=>({type:'custom',q:structuredClone(q),space:0}))})
}
test('Solo il vano · due moduli sullo stesso cielo e su lati diversi dello stesso montante',()=>{
  const start=across(),ctx=combined(start),{tool,log,file}=bench(start,combined)
  const hit=(id,side)=>tool.paint(touch(ctx,id,0,side))
  tool.run('scope','vano');tool.run('extent','local');tool.run('colour',green);hit('MP1',-1)
  assert.deepEqual(tool.state().draft,{faces:4,pieces:4})
  tool.run('colour',dark);hit('MP1',1)
  assert.deepEqual(tool.state().draft,{faces:6,pieces:5})
  const preview=log.coats.at(-1),zones=preview.get('RP2').lo.zones
  assert.deepEqual(zones.map(z=>[z.unit,z.bay,z.hex,z.rect]),[['M01',0,green,[18,0,482,300]],['M02',0,dark,[500,0,964,300]]])
  assert.equal(log.commits.length,0)
  tool.run('apply')
  assert.equal(log.commits.length,1)
  const opened=readKitchen(JSON.parse(JSON.stringify(documentForSave(file())))),after=combined(opened)
  const panel=id=>after.model.parts.find(o=>o.id===id)
  for(const id of ['MP1','RP1','RP2'])assert.deepEqual(panel(id).paint,preview.get(id))
  assert.match(panel('RP2').finishNote,/M01 · vano 1.*M02 · vano 1/)
  assert.equal(panel('MP1').paint.lo.zones[0].hex,green)
  assert.equal(panel('MP1').paint.hi.zones[0].hex,dark)
  assert.deepEqual(paintedArea([panel('RP2')]),[{colour:green,m2:.14},{colour:dark,m2:.14}])
  tool.run('eraser');hit('MP1',-1);tool.run('apply')
  assert.deepEqual(combined(file()).model.parts.find(o=>o.id==='RP2').paint.lo.zones,[zones[1]])
  assert.equal(file().modules[0].q.paint,undefined)
  tool.run('scope','face');tool.paint(touch(ctx,'RP2',1,-1));tool.run('apply')
  assert.equal(combined(file()).model.parts.find(o=>o.id==='RP2').paint,undefined)
})
test('Solo il vano · unione dopo la pittura, ricalcolo e gomma su una base piena',()=>{
  const file=readKitchen(threeBases())
  file.modules[0].q=withPaint(file.modules[0].q,{F2:{lo:{base:'',zones:[{bay:0,hex:green}]}}})
  const shared=sharePlan(file,combined(file),{}).file
  const side=combined(shared).model.parts.find(o=>o.id==='MP1')
  assert.equal(side.paint.lo.zones[0].unit,'M01')
  const k=across()
  k.modules[0].q=withPaint(k.modules[0].q,{C1:{lo:green}})
  const ctx=combined(k),b=bench(k,combined)
  b.tool.run('scope','vano');b.tool.run('extent','local');b.tool.run('eraser')
  b.tool.paint(touch(ctx,'MP1',0,1));b.tool.run('apply')
  const p=b.file()
  p.modules[0].q.w=540
  const top=combined(p).model.parts.find(o=>o.id==='RP2')
  assert.equal(top.paint.lo.base,green)
  assert.deepEqual(top.paint.lo.zones[0].rect,[540,0,1004,300])
  assert.equal(top.paint.lo.zones[0].hex,'')
})
