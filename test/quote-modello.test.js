import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {interiorExample,stackedExample} from '../src/esempi-quote.mjs'
import {drawingBook} from '../src/tavole.js'
import {plan} from '../src/tagli.js'
import {sheetViews} from '../src/insieme.js'
import {changeFront} from '../src/frontali-composizione.js'
import {matchEntries,partEntries,requestedMode} from '../src/trova.js'
import {parameterResult} from '../src/riscontro-parametri.js'
import {design,validate,readProject,round,resizeShelves,stockOf} from '../src/mobile.js'
import {newProject} from './storico.js'
import {assignSpace,drawerLimit} from '../src/scelta-spazi.js'
import {frontDefaults} from '../src/posa.js'
import {drawerDefaults} from '../src/ferramenta.js'
import {changePartition,localDepth} from '../src/interni.js'
import {newKitchen,readKitchen,generateModule,assemble,configure,followStack} from '../src/cucina.js'
import {dimensions,editDimension,dimensionDraft,dimensionSpan,editContext,singleUnit,liftNote,trialDimension} from '../src/quote-modello.js'
import {boardSheet,boardTrial,boardSketch} from '../src/quote-pannelli.js'
import {fieldGuide,lineGeometry} from '../src/guida-quote.js'
import {startRows,resizeRows,resizeBand} from '../src/struttura.js'
import {decide} from '../src/decisioni.js'
import {setBaseHeight} from '../src/rinforzi.js'
import {montaggio} from '../src/montaggio.js'

const part=(m,id)=>m.parts.find(o=>o.id===id)
const unit=q=>singleUnit(q,design(q))
const dim=(u,id,key,opt)=>dimensions(u,id,opt).find(d=>d.key===key)
const edit=(q,id,key,value,all=false,reset=false)=>{
  const u=unit(q)
  return editDimension(u,dim(u,id,key),value,all,reset)
}
const drawerCase=()=>({...newProject(),bays:[{n:0,levels:[],doors:0,drawers:drawerDefaults()}]})
const pair=()=>assignSpace({...newProject(),w:780,bays:[{n:0,levels:[],doors:0}]},0,0,'double')
const piece=(q,id)=>part(design(q),id)
const reopen=q=>readProject(JSON.parse(JSON.stringify(q)))

test('Quote · un ripiano o il vano, battuta posteriore fissa, apertura e ripristino automatico',()=>{
  const p=newProject(),snapshot=structuredClone(p)
  const q=edit(p,'R1.1','depth',237.5)
  assert.deepEqual(p,snapshot)
  assert.deepEqual(reopen(q).bays[0].shelfDepth,[237.5])
  const m=design(q)
  assert.deepEqual(part(m,'R1.1').xyz,piece(p,'R1.1').xyz)
  assert.equal(part(m,'R1.1').b,237.5)
  assert.equal(part(m,'R1.2').b,300)
  const all=edit(q,'R1.1','depth',200,true)
  assert.deepEqual(all.bays[0].shelfDepth,[200,200])
  assert.equal(piece(all,'R2.1').b,300)
  const reset=edit(all,'R1.1','depth',0,true,true)
  assert.equal(reset.bays[0].shelfDepth,undefined)
  assert.deepEqual(reset,p)
  assert.throws(()=>edit(p,'R1.1','depth',301),/300 mm/)
  assert.throws(()=>edit(p,'R1.1','depth',110.12),/decimale/)
  assert.throws(()=>validate({...all,d:180}),/Profondità massima/)
})

test('Quote · tasche delle coste e delle facce nell’intervallo di contatto, anche con schiena in cava',()=>{
  for(const backMode of ['applied','groove']){
    const q={...newProject(),backMode}
    for(const [d,r] of [[210,270],[260,195],[245,245]]){
      localDepth(q,'D1',d)
      localDepth(q,'R1.1',r)
      const m=design(q),shelf=part(m,'R1.1'),wall=part(m,'D1')
      const at=m.joints.findIndex(j=>j.edge===shelf.id&&j.face===wall.id),j=m.joints[at]
      assert.deepEqual(m.issues,[])
      assert.equal(j.length,Math.min(r,d))
      assert.equal(j.edgeOffset||0,Math.max(0,r-d))
      assert.equal(j.faceOffset??j.setback,Math.max(0,d-r))
      const face=m.byPart.D1.filter(o=>o.joint===at),edge=m.byPart[shelf.id].filter(o=>o.joint===at)
      assert.ok(edge.length>=2)
      assert.deepEqual(face.map(o=>o.point),edge.map(o=>o.point))
      for(const [k,o] of face.entries()){
        assert.equal(round(-o.point[2]),round(j.setback+j.marks[k]))
        for(const piece of [shelf,wall]){
          assert.ok(o.point[2]>piece.xyz[2]&&o.point[2]<piece.xyz[2]+piece.size[2])
        }
      }
    }
  }
})

test('Quote · un separatore tra due ante lascia intatti frontali e ferramenta e segue lo zoccolo',()=>{
  const p=pair(),prior=design(p)
  changePartition(p,0,0,{})
  const m=design(p),s=part(m,'SV1.1')
  assert.deepEqual(m.parts.filter(o=>o.role==='door'),prior.parts.filter(o=>o.role==='door'))
  assert.deepEqual(m.hinges,prior.hinges)
  assert.deepEqual(m.hardwareIssues,[])
  assert.equal(s.xyz[0]+s.t/2,p.w/2)
  assert.equal(s.xyz[2]+s.b,-20)
  assert.equal(s.xyz[1],p.base+p.t)
  assert.equal(s.a,m.H)
  assert.equal(m.joints.filter(j=>j.edge===s.id).length,2)
  assert.ok(montaggio(p,m).some(step=>step.parts.includes(s.id)&&step.text.includes('rientro')))
  const q=edit(edit(edit(p,s.id,'depth',175),s.id,'left',144.5),s.id,'thick',18)
  decide(q,'base',100)
  const next=piece(reopen(q),s.id)
  assert.deepEqual(next.xyz,[q.t+144.5,s.xyz[1]+40,s.xyz[2]])
  assert.deepEqual(next.size,[18,s.a,175])
  assert.equal(drawerLimit(q,0,0),0)
  assert.throws(()=>assignSpace(q,0,0,'drawers'),/separatore/)
  changePartition(q,0,0,null)
  assert.ok(!piece(q,s.id))
  assert.equal(q.bays[0].doors,2)
})

test('Quote · separatore dietro ante a filo, fra due ripiani, controllo della lunghezza e dei riferimenti',()=>{
  const p=pair()
  const b=p.bays[0]
  b.fronts={...frontDefaults(),door:'inset'}
  changePartition(p,0,0,{})
  let o=piece(p,'SV1.1')
  assert.equal(o.xyz[2]+o.b,-p.t-20)
  assert.equal(o.maxDepth,-o.xyz[2]-p.t-b.fronts.shelfGap)
  assert.throws(()=>edit(p,o.id,'depth',o.maxDepth+.1),/Inserisci/)
  assert.throws(()=>edit(p,o.id,'left',1),/Inserisci/)
  const q=newProject()
  localDepth(q,'R1.1',223)
  changePartition(q,0,1,{})
  const m=design(q)
  o=part(m,'SV1.2')
  assert.equal(o.xyz[1],part(m,'R1.1').xyz[1]+p.t)
  assert.equal(o.xyz[1]+o.a,part(m,'R1.2').xyz[1])
  assert.equal(o.b,223)
  const mobile=design({...q,fixed:false})
  assert.ok(!mobile.joints.some(j=>j.edge===o.id))
  changePartition(q,0,1,{depth:224})
  assert.throws(()=>reopen(q),/SV1.2/)
  changePartition(q,0,1,{depth:220})
  q.bays[0].partitions.push({...q.bays[0].partitions[0]})
  assert.throws(()=>validate(q),/distinto/)
})

test('Quote · passanti e vani per fila, profondità locali anche dopo il ridimensionamento',()=>{
  const q=newProject()
  startRows(q)
  resizeBand(q,1,3)
  decide(q,'boardDepth.R1.1',240)
  decide(q,'boardDepth.D2',190)
  changePartition(q,2,0,{})
  const r=reopen(q),m=design(r)
  assert.equal(part(m,'D2').b,190)
  assert.equal(part(m,'D3').b,300)
  assert.equal(part(m,'SV3.1').b,240)
  assert.deepEqual(dim(unit(q),'R1.1','depth').group,['R1.1','R1.2'])
  const sheet=boardSheet(r,m,1,true)
  assert.deepEqual(sheet.boards.map(o=>o.id),['D2','D3'])
  const {q:draft}=boardTrial(r,sheet,[[300,18,180],[340,0,0]],false)
  assert.deepEqual(draft.rows.bands[1].widths,[300,340])
  assert.deepEqual(draft.rows.bands[1].dividerDepth,[180])
  resizeBand(r,1,1)
  assert.equal(r.rows.bands[1].dividerDepth,undefined)
  resizeRows(r,0)
  assert.equal(r.rows.shelfDepth,undefined)
  assert.doesNotThrow(()=>reopen(r))
})

test('Quote · sponde locali, retro e controfrontale solidali. Fondo, facciata e altre casse invariati',()=>{
  const p=drawerCase(),before=design(p),d=before.drawers[0]
  const q=reopen(edit(p,d.right,'side',161.5)),m=design(q)
  assert.deepEqual(q.bays[0].sideHeights,[{space:0,index:0,height:161.5}])
  for(const id of [d.left,d.right,d.back,d.inner])assert.equal(part(m,id).size[1],161.5)
  for(const id of [d.face,d.floor,before.drawers[1].right])assert.deepEqual(part(m,id),part(before,id))
  assert.deepEqual(m.hardwareIssues,[])
  const group=edit(q,d.right,'side',150,true)
  assert.equal(group.bays[0].sideHeights,undefined)
  assert.ok(design(group).drawers.every(o=>o.sideH===150))
  const restored=edit(q,d.right,'side',0,false,true)
  assert.deepEqual(restored,p)
  assert.throws(()=>edit(q,d.right,'side',d.maxSide+.1),/Inserisci/)
  assert.throws(()=>edit(q,'CS1.2','side',d.maxSide+.1,true),/Inserisci/)
  const changed=edit(q,'CS1.2','side',170)
  decide(changed,'box.0.height',172)
  assert.equal(changed.bays[0].sideHeights,undefined)
  assert.ok(design(changed).drawers.every(o=>o.sideH===172))
})

test('Quote · ridurre gli spazi elimina solo le eccezioni fuori intervallo',()=>{
  const q=newProject()
  localDepth(q,'R1.1',240)
  localDepth(q,'R1.2',225)
  changePartition(q,0,0,{left:135})
  changePartition(q,0,2,{left:172})
  const before=structuredClone(q)
  assert.throws(()=>resizeShelves(q,q.bays[0],1),/separatore/)
  assert.deepEqual(q,before)
  changePartition(q,0,2,null)
  resizeShelves(q,q.bays[0],1)
  const b=reopen(q).bays[0]
  assert.deepEqual(b.shelfDepth,[240])
  assert.deepEqual(b.partitions.map(o=>o.left),[135])
  const drawers=drawerCase()
  drawers.bays[0].sideHeights=[{space:0,index:0,height:150},{space:0,index:2,height:180}]
  const two=assignSpace(drawers,0,0,'drawers',2)
  assert.deepEqual(two.bays[0].sideHeights,[{space:0,index:0,height:150}])
})

test('Quote · con e senza blocco del totale. Zoccolo disattivato e ripristinato dal percorso',()=>{
  const p=newProject(),start=unit(p)
  const moved=edit(p,'Z1','base',100)
  assert.equal(moved.h,p.h+40)
  for(const item of start.model.parts.filter(o=>o.role!=='base')){
    const next=piece(moved,item.id)
    assert.equal(next.xyz[1],item.xyz[1]+40)
    assert.deepEqual(next.size,item.size)
  }
  decide(moved,'baseOn',false)
  assert.equal(moved.h,p.h-p.base)
  decide(moved,'baseOn',true)
  assert.equal(moved.h,p.h+40)
  decide(moved,'keepHeight',true)
  const locked=reopen(edit(moved,'Z1','base',80))
  assert.equal(locked.h,moved.h)
  assert.equal(locked.keepHeight,true)
  const strict=structuredClone(p)
  setBaseHeight(strict,110,true)
  assert.equal(strict.h,p.h)
})

const block=(w=600,h=400)=>configure(generateModule('custom'),{w,h,d:400,n:1,base:0})
const kitchen=modules=>readKitchen({...newKitchen(),modules})
test('Quote · una variazione della quota da terra porta con sé solo i volumi in appoggio',()=>{
  const box=block(),file=kitchen([box,{...box,space:100},{...box,rise:400},{...box,rise:400,space:100},
    {...box,rise:800},{...box,rise:810,space:700}])
  const before=assemble(file),next=structuredClone(file)
  next.modules[0].rise=65
  const after=assemble(readKitchen(followStack(next,before,0)))
  assert.deepEqual(after.units.map(o=>[o.x,o.y]),[[0,65],[700,0],[0,465],[700,400],[0,865],[700,810]])
  assert.deepEqual(after.conflicts,[])
  assert.equal(file.modules[2].rise,400)
  assert.equal(next.modules[2].rise,400)
})

test('Quote · un ponte poggiato su due basi segue il sostegno più alto, anche in anteprima',()=>{
  const box=block(),file=kitchen([box,box,{...block(1200),rise:400}])
  const source={...assemble(file),file},context=editContext(source,0)
  const d=dim(context.unit,'F1','h',context.options)
  const below=dimensionDraft(context,editDimension(context.unit,d,355))
  assert.equal(below.unit.q.h,355)
  assert.equal(below.result.units[2].y,400)
  const up=dimensionDraft(context,editDimension(context.unit,d,440))
  assert.equal(up.result.units[2].y,440)
  assert.match(liftNote(context,up),/M03.*\+40/)
  assert.equal(file.modules[0].q.h,400)
  assert.equal(file.modules[2].rise,400)
})

test('Quote · disegni di livello e pianta, anteprima in automatico indipendente dalle quote locali',()=>{
  const p=newProject(),m=design(p),sheet=boardSheet(p,m,0,false)
  const draft=boardTrial(p,sheet,[[300,25,200],[620,0,0]],true)
  assert.deepEqual(draft.q.bays[0].levels,[])
  assert.equal(part(draft.model,'R1.1').b,200)
  assert.equal(part(draft.model,'R1.1').t,25)
  const plan=boardSheet(p,m,0,true)
  const changes=boardTrial(p,plan,[[320,18,220],[365,0,0]],false)
  assert.equal(changes.model.openings[2].width,397)
  assert.match(boardSketch(plan,1,2),/data-board="1"/)
  assert.match(boardSketch(sheet,0,0),/laterale/)
  assert.throws(()=>boardTrial(p,sheet,[[280,0,352],[620,0,0]],false),/Profondità massima/)
  assert.deepEqual(p,newProject())
})

test('Quote · in vista frontale compare la sezione, in assonometria la quota segue il punto reale',()=>{
  const u=unit(newProject()),d=dim(u,'R1.1','depth'),span=dimensionSpan(u,u.model,d)
  const frame={width:820,height:620,model:u.model,zoom:1,point:([x,y])=>[x,620-y]}
  const guide=fieldGuide(u,'boardDepth.R1.1',0,'outer',frame)
  assert.ok(guide.line.short)
  assert.match(guide.svg,/Sezione/)
  assert.match(guide.svg,/300 mm/)
  const iso=lineGeometry({...frame,point:([x,y,z])=>[x-.6*z,620-y+.4*z]},span,d)
  assert.ok(!iso.short)
  assert.ok(iso.along[0]<0&&iso.along[1]>0)
  assert.equal(span.start[2],-300)
  assert.equal(span.end[2],0)
})

test('Quote · posa da terra disponibile solo sulle casse libere. Una collisione annulla la bozza',()=>{
  const base=block(),file=kitchen([base,{...base,rise:400},{...base,rise:800},{...base,rise:1250}])
  const source={...assemble(file),file}
  const context=editContext(source,0),d=dim(context.unit,'B1','rise',context.options)
  assert.equal(d.value,0)
  const span=dimensionSpan(context.unit,source.model,d)
  const line=lineGeometry({point:([x,y])=>[x,600-y],zoom:1},span,d)
  assert.deepEqual(line.along,[0,-1])
  assert.equal(line.scale,1)
  const trial=trialDimension(context,d,42)
  assert.deepEqual(trial.result.units.map(u=>u.y),[42,442,842,1250])
  assert.match(liftNote(context,trial),/M02, M03.*42 mm/)
  assert.throws(()=>trialDimension(context,d,80),/sovrappongono/)
  assert.throws(()=>trialDimension(context,d,-10),/0 a 5000/)
  assert.deepEqual(source.units.map(u=>u.y),[0,400,800,1250])
  assert.equal(dim(assemble(kitchen([generateModule('base80')])).units[0],'F1','rise'),undefined)
  assert.equal(dim(unit(newProject()),'F1','rise'),undefined)
})

test('Quote · esempi riapribili, tutti i pezzi nei fogli, tavola e montaggio del separatore',()=>{
  const read=(file,suffix='')=>JSON.parse(readFileSync(new URL('../Esempi/'+file.name+suffix+'.incastro.json',import.meta.url),'utf8'))
  const demo=interiorExample(),q=readProject(read(demo)),m=design(q)
  assert.deepEqual(q,demo)
  assert.deepEqual([...m.hardwareIssues,...m.issues,...plan(m.parts,stockOf(q)).unplaced],[])
  assert.deepEqual(q.bays[0].shelfDepth,[300,350])
  assert.equal(q.bays[1].doors,2)
  assert.equal(m.drawers[0].sideH,160)
  const [page]=drawingBook(q,m,'SV2.1')
  assert.equal(page.piece.b,310)
  assert.equal(page.piece.a,840)
  assert.equal(page.piece.t,20)
  assert.match(JSON.stringify(montaggio(q,m)),/SV2\.1/)
  const k=stackedExample(),file=readKitchen(read(k,'.cucina'))
  assert.deepEqual(file,k)
  const result=assemble(file),context=editContext({...result,file})
  assert.deepEqual([...result.conflicts,...result.layout.unplaced,...result.model.hardwareIssues,...result.model.issues],[])
  const d=dim(context.unit,'Z1','base',context.options)
  const next=trialDimension(context,d,160)
  assert.deepEqual(next.result.units.map(u=>u.y),[0,0,860])
  assert.equal(next.result.view.h,1560)
})

test('Tavole · luci reali, profondità e altezze locali in sezione senza duplicare le quote di fila',()=>{
  const p=interiorExample(),ui={dims:(...values)=>values.join(' × ')}
  p.bays[0].shelfT=[35,15]
  p.bays[0].levels=[200,500]
  const u=unit(p)
  const views=(id,key,bay)=>sheetViews(p,u.model,ui,{bay,id,mode:dim(u,id,key)})
  const sheet=views('R1.1','depth',0)
  assert.equal((sheet.match(/data-tq-part="R1\.1"/g)||[]).length,3)
  for(const light of [200,265,325])assert.ok(sheet.includes('>'+light+'</text>'))
  assert.match(sheet,/data-tq-mode="depth.R1.1"[^]*?>300<\/text>/)
  assert.match(views('CD3.1','side',2),/data-tq-mode="side.CD3.1"[^]*?>160<\/text>/)
  assert.match(views('SV2.1','left',1),/data-tq-mode="left.SV2.1"[^]*?>290<\/text>/)
  const rows=newProject()
  startRows(rows,2)
  const out=sheetViews(rows,design(rows),ui,{bay:1})
  assert.equal((out.match(/>1120<\/text>/g)||[]).length,1)
  assert.doesNotMatch(out,/undefined|NaN|Infinity/)
})

test('Anteprime di officina · riscontri ricavati dalla bozza con il progetto salvato invariato',()=>{
  const p=newProject(),m=design(p),layout=plan(m.parts,stockOf(p))
  const result=(tab,key,fn)=>{const q=structuredClone(p);fn(q);return parameterResult({tab,p,m,layout},key,q)}
  const cut=result('cut','stock.trim',q=>q.stock.trim=24)
  assert.match(cut.detail,/2452 × 1202/)
  assert.match(cut.head,/di 3/)
  const joint=result('joint','margin',q=>q.margin=62)
  assert.match(joint.plot,/Primo centro · 62 mm/)
  const groove=result('groove','groove.depth',q=>q.groove.depth=9)
  assert.match(groove.head,/Ipotesi con cava/)
  assert.match(groove.detail,/Residuo 11 mm/)
  const check=result('analysis','load.kg',q=>q.load.kg=30)
  assert.match(check.detail,/30 kg utili/)
  const cost=result('assist','estimate.bodyPrice',q=>q.estimate.bodyPrice=150)
  assert.match(cost.head,/CHF/)
  for(const {plot} of [cut,joint,groove,check,cost]){
    assert.match(plot,/^<svg/)
    assert.doesNotMatch(plot,/NaN|undefined|Infinity/)
  }
  assert.throws(()=>result('analysis','load.kg',q=>q.load.kg=-1))
  assert.deepEqual(p,newProject())
  assert.equal(layout.sheets.length,2)
})

test('Composizione · bozza senza taglio, geometria e lavorazioni identiche dopo la conferma',()=>{
  const file=stackedExample(),source=assemble(file),ctx=editContext({...source,file},0)
  const d=dim(ctx.unit,'Z1','base',ctx.options)
  const draft=trialDimension(ctx,d,160)
  assert.ok(!('layout' in draft.result))
  const {layout,...confirmed}=assemble(readKitchen(draft.file))
  assert.deepEqual(draft.result,confirmed)
  assert.ok(layout.sheets.length)
  assert.equal(confirmed.units[2].y,860)
  assert.equal(source.units[2].y,780)
})

test('Quote · lo spessore di ante e frontali rispetta la misura di cassa o di ingombro scelta',()=>{
  for(const [type,id,key] of [['base','A1.1','frontT'],['drawers','CF1.1','drawerFrontT']]){
    const file=readKitchen({...newKitchen(),modules:[generateModule(type)]}),source=assemble(file)
    for(const mode of ['shell','outer']){
      const ctx=editContext({...source,file},0,mode)
      const d=dim(ctx.unit,id,key,ctx.options),draft=trialDimension(ctx,d,23)
      assert.equal(draft.unit.q.d,ctx.unit.q.d+(mode==='shell'?23-d.value:0))
      assert.equal(part(draft.unit.model,id).t,23)
      const fromInspector=changeFront(ctx.unit.q,0,0,'thickness',23,false,mode)
      assert.equal(fromInspector.d,draft.unit.q.d)
      const after=editContext({...draft.result,file:draft.file},0,mode)
      const reset=trialDimension(after,dim(after.unit,id,key,after.options),0,false,true)
      assert.equal(reset.unit.q.d,ctx.unit.q.d)
      assert.equal(part(reset.unit.model,id).t,d.value)
    }
  }
})

test('Anteprima di Fresatura · la sezione distingue schiena esterna, interna a filo e rientrata',()=>{
  const p=newProject(),m=design(p)
  const preview=q=>parameterResult({tab:'groove',p,m},'back',q)
  const applied=preview(p),inner=preview({...p,backMode:'dominoInner'}),inset=preview({...p,backMode:'dominoInner',backInset:40})
  assert.match(applied.detail,/Esterna/)
  assert.match(inner.detail,/Interna a filo/)
  assert.match(inset.detail,/Rientro 40 mm.*260 mm/)
  assert.equal(new Set([applied,inner,inset].map(r=>r.plot)).size,3)
})

test('Cerca · codici interi, parole comuni, virgole e accenti, anche nelle composizioni',()=>{
  const parts=partEntries([unit(interiorExample())])
  const codes=q=>matchEntries(parts,q).map(o=>o.code)
  assert.deepEqual(codes('r1.2'),['R1.2'])
  assert.deepEqual(codes('profondita delle mensole'),['R1.1','R1.2'])
  assert.deepEqual(codes('separatore dietro anta'),['SV2.1'])
  assert.deepEqual(codes('separatore verticale'),['SV2.1'])
  assert.equal(codes('altezza delle sponde').length,6)
  assert.equal(requestedMode('shelf','Quota dal fondo'),'level')
  assert.equal(requestedMode('partition','Luce a sinistra'),'left')
  assert.equal(requestedMode('drawerSide','Profondità cassetto'),'boxDepth')
  assert.equal(requestedMode('door','Spessore anta'),'frontT')
  assert.deepEqual(codes('252,6 sponda'),['CS3.2','CD3.2'])
  const rows=partEntries(assemble(stackedExample()).units)
  assert.deepEqual(matchEntries(rows,'M03-A1.1').map(o=>o.code),['M03-A1.1'])
  assert.equal(matchEntries(rows,'M01 ripiano')[0].index,0)
})
