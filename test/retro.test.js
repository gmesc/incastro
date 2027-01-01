import test from 'node:test'
import assert from 'node:assert/strict'
import {newProject,readProject,design,stockOf,templates,volumeProject} from '../src/mobile.js'
import {targets} from '../src/dettagli.js'
import {decide} from '../src/decisioni.js'
import {changeRear,settleRear,rearBlock,rearSpace,rearLayout,rearHit,rearCorners,isRear,isRearId,rearCaption,rearIssue} from '../src/retro.js'
import {rearRow,rearBays,rearShelves,rearCommand,rearBayOf,settleRearFile,rearLimits} from '../src/retro-ui.js'
import {plan} from '../src/tagli.js'
import {montaggio} from '../src/montaggio.js'
import {shelfCheck} from '../src/verifiche.js'
import {review} from '../src/riepilogo.js'
import {previewContext} from '../src/strumenti.js'
import {changeSupport} from '../src/appoggio-terra.js'
import {catalogueItems} from '../src/scelta-mobile.js'
import {readKitchen,assemble} from '../src/cucina.js'
import {pairs,stateText,sharePlan,fusePlan} from '../src/unione.js'
import {phaseOfPart} from '../src/percorso-unico.js'
import {explodedOffsets} from '../src/esploso.js'
import {book} from '../src/stampa.js'
import {drawingBook,panelPages,pageSVG} from '../src/tavole.js'
import {dimensions,singleUnit} from '../src/quote-modello.js'
import {mortiseRows,jointSection,correctionOptions} from '../src/scheda.js'

import {bancone,conRetro} from './retro-esempio.js'

const json=v=>JSON.parse(JSON.stringify(v))
const rear=m=>m.parts.filter(isRear)
const piece=(m,id)=>m.parts.find(o=>o.id===id)
const end=(o,k)=>Math.round((o.xyz[k]+o.size[k])*1000)/1000
const jointKey=j=>[j.edge,j.face,j.end,j.side,j.profile.key,j.marks.join('/'),j.setback,j.at,j.usable].join('>')
const partKey=o=>[o.id,o.role,o.xyz,o.size,o.a,o.b,o.t,o.material].join('>')

test('Bancone su ruote · l’esempio è valido e lo spazio dietro la schiena è vuoto',()=>{
  const p=bancone(),m=design(p)
  assert.equal(p.mat,'betulla')
  assert.equal(p.t,18)
  assert.equal(p.rearSide,undefined)
  assert.equal(rearSpace(p),425)
  assert.equal(rearBlock(p),'')
  assert.deepEqual(m.issues,[])
  assert.equal(m.detailIssue,undefined)
  assert.equal(m.drawers.length,12)
  assert.equal(m.rearBays,undefined)
  // Dietro S1 non c'è nessun pezzo interno.
  const s=piece(m,'S1')
  assert.deepEqual([s.xyz[2],end(s,2)],[-407,-389])
  assert.ok(m.parts.filter(o=>['shelf','divider'].includes(o.role)).every(o=>o.xyz[2]>=-389))
})

test('Vani sul retro · l’attivazione aggiunge divisori e ripiani con i loro giunti e lascia identici pezzi e giunti frontali',()=>{
  const p=bancone(),a=design(p),q=conRetro(p),m=design(q)
  assert.deepEqual(q.rearSide,{bays:[{n:1,levels:[]},{n:2,levels:[]}],widths:[]})
  assert.deepEqual(m.issues,[])
  assert.deepEqual(rear(m).map(o=>o.id+' '+o.role+' '+o.name),['DT1 rearDivider Divisorio retro 1','RT1.1 rearShelf Ripiano retro 1.1','RT2.1 rearShelf Ripiano retro 2.1','RT2.2 rearShelf Ripiano retro 2.2'])
  // I pezzi di prima ci sono tutti, uguali e nello stesso ordine; quelli nuovi sono solo i quattro del retro.
  const old=m.parts.filter(o=>!isRear(o))
  assert.deepEqual(old.map(partKey),a.parts.map(partKey))
  assert.equal(m.parts.length,a.parts.length+4)
  // I giunti di prima restano identici: stesse coppie, stessi centri, stesso tassello.
  const before=a.joints.map(jointKey),after=m.joints.map(jointKey)
  for(const k of before)assert.ok(after.includes(k),k)
  assert.equal(m.joints.length,a.joints.length+8)
  // Quelli della scocca e degli interni frontali tengono anche la loro sigla G;
  // i quattro di S1 scorrono in coda, dopo quelli del retro.
  const front=a.joints.filter(j=>j.edge!=='S1')
  assert.deepEqual(m.joints.slice(0,front.length).map(jointKey),front.map(jointKey))
  assert.deepEqual(m.joints.slice(-4).map(j=>j.edge),['S1','S1','S1','S1'])
  const added=m.joints.filter(j=>isRearId(j.edge))
  assert.deepEqual(added.map(j=>j.edge+'>'+j.face),['DT1>C1','DT1>B1','RT1.1>DT1','RT1.1>F2','RT2.1>F1','RT2.1>DT1','RT2.2>F1','RT2.2>DT1'])
  for(const j of added){
    assert.equal(j.length,425)
    assert.equal(j.setback,407)
    assert.ok(j.marks.length>=2)
  }
  // Tutti i tasselli del retro stanno dietro S1, dentro lo spazio.
  const pegs=m.tenons.filter(t=>isRearId(m.joints[t.joint].edge))
  assert.equal(pegs.length,added.reduce((n,j)=>n+j.marks.length,0))
  assert.ok(pegs.every(t=>t.point[2]>-832&&t.point[2]<-407))
})

test('Vani sul retro · geometria dietro S1, vano 1 verso F2, luci che chiudono la larghezza interna',()=>{
  const q=conRetro(),m=design(q),s=piece(m,'S1')
  for(const o of rear(m)){
    assert.equal(o.xyz[2],-m.D)
    assert.equal(end(o,2),s.xyz[2])
    assert.equal(o.size[2],425)
    assert.equal(o.t,q.t)
  }
  const [one,two]=m.rearBays
  assert.deepEqual([one.index,one.right,one.left],[0,'F2','DT1'])
  assert.deepEqual([two.index,two.right,two.left],[1,'DT1','F1'])
  assert.equal(one.x+one.width,q.w-q.t)
  assert.equal(two.x,q.t)
  assert.equal(one.width+two.width+q.t,q.w-2*q.t)
  assert.deepEqual(rearLayout(q).map(b=>b.width),[553,553])
  const d=piece(m,'DT1')
  assert.deepEqual([d.xyz[0],d.xyz[1],d.size[1]],[571,q.base+q.t,m.H])
  assert.deepEqual([piece(m,'RT1.1').xyz[0],piece(m,'RT1.1').size[0]],[589,553])
  assert.deepEqual([piece(m,'RT2.1').xyz[0],piece(m,'RT2.1').size[0]],[18,553])
  assert.deepEqual(m.rearBays[1].ys,[256,530])
  // Nessun pezzo del retro tocca un vano frontale.
  assert.ok(rear(m).every(o=>o.bay===undefined))
  // Luci esplicite: la prima parte da F2, l'ultima prende il resto.
  const w=structuredClone(q)
  decide(w,'rear.width.0',400)
  const n=design(readProject(w))
  assert.deepEqual(n.rearBays.map(b=>[b.x,b.width]),[[742,400],[18,706]])
  assert.equal(piece(n,'DT1').xyz[0],724)
  assert.deepEqual(n.issues,[])
})

test('Vani sul retro · divisorio allineato a quello frontale e ripiano alla stessa quota senza conflitti di mortase',()=>{
  const m=design(conRetro())
  // Il bancone mette DT1 sulla stessa linea di D1 e RT1.1 alla quota del ripiano passante.
  assert.equal(piece(m,'DT1').xyz[0],piece(m,'D1').xyz[0])
  assert.equal(piece(m,'RT1.1').xyz[1],piece(m,'R1.1').xyz[1])
  assert.deepEqual(m.issues,[])
  assert.equal(m.dominoConflicts,undefined)
  // Sulle stesse facce di B1 e di F2 le due file occupano tratti di profondità distinti.
  const z=(edge,face)=>m.tenons.filter(t=>m.joints[t.joint].edge===edge&&m.joints[t.joint].face===face).map(t=>t.point[2])
  assert.ok(Math.max(...z('DT1','B1'))<Math.min(...z('D1','B1')))
  assert.ok(Math.max(...z('RT1.1','F2'))<Math.min(...z('R1.1','F2')))
})

test('Vani sul retro · i pezzi seguono il rientro della schiena',()=>{
  const q=conRetro()
  decide(q,'backInset',300)
  const m=design(readProject(q))
  assert.equal(m.innerD,514)
  assert.ok(rear(m).every(o=>o.xyz[2]===-832&&o.size[2]===300))
  assert.deepEqual(m.issues,[])
})

test('Vani sul retro · un file senza il campo resta com’era, e «Torna vuoto» riporta allo stato di partenza',()=>{
  const p=bancone(),a=design(p),q=conRetro(p)
  const back=structuredClone(q)
  decide(back,'rear.on',false)
  assert.equal(settleRear(q,back),'')
  assert.deepEqual(readProject(json(back)),p)
  assert.deepEqual(design(readProject(json(back))).joints.map(jointKey),a.joints.map(jointKey))
  // Il campo non nasce da solo: né dai modelli né dagli esempi del catalogo.
  const items=catalogueItems(),current=newProject()
  assert.ok(items.length>=60)
  for(const item of items){
    const file=item.create(current)
    for(const unit of file.modules?readKitchen(structuredClone(file)).modules.map(a=>a.q):[readProject(structuredClone(file))]){
      assert.equal('rearSide' in unit,false,item.id)
      const m=design(unit)
      assert.equal(m.rearBays,undefined,item.id)
      assert.equal(m.parts.some(isRear),false,item.id)
    }
  }
})

test('Vani sul retro · la lettura conserva il campo e rifiuta forme errate e schiene che non lasciano lo spazio',()=>{
  const q=conRetro()
  assert.deepEqual(readProject(json(q)).rearSide,q.rearSide)
  assert.notEqual(readProject(json(q)).rearSide,q.rearSide)
  const bad=(edit,pattern)=>{
    const draft=json(q)
    edit(draft)
    assert.throws(()=>readProject(draft),pattern)
  }
  bad(d=>d.rearSide=null,/da 1 a 6 vani/)
  bad(d=>d.rearSide.bays=[],/da 1 a 6 vani/)
  bad(d=>d.rearSide.bays=Array.from({length:7},()=>({n:0,levels:[]})),/da 1 a 6 vani/)
  bad(d=>d.rearSide.bays[0].n=13,/Ripiani sul retro/)
  bad(d=>d.rearSide.bays[0].n=1.5,/Ripiani sul retro/)
  bad(d=>d.rearSide.bays[0].levels=[100,200],/altezze dei ripiani sul retro/)
  bad(d=>d.rearSide.bays[1].levels=[100,110],/Vano retro 2 troppo basso/)
  bad(d=>delete d.rearSide.widths,/numero di luci/)
  bad(d=>d.rearSide.widths=[300,300],/numero di luci/)
  bad(d=>d.rearSide.widths=[50],/Luce del vano retro 1/)
  bad(d=>d.rearSide.widths=[1100],/troppo stretti/)
  bad(d=>d.backInset=99,/almeno 100 mm/)
  bad(d=>{d.backMode='groove';d.back=6;delete d.backInset},/Interna con DOMINO/)
  bad(d=>{d.backMode='applied';d.back=6;delete d.backInset},/Interna con DOMINO/)
  bad(d=>{d.backMode='dominoOuter';delete d.backInset},/Interna con DOMINO/)
  // Schiena divisa per vani, famiglie e incassi non hanno uno spazio da usare.
  const smart=json(q)
  decide(smart,'backMode','smart')
  decide(smart,'smart.0.t',18)
  assert.match(rearBlock(smart),/Interna con DOMINO/)
  assert.throws(()=>readProject(smart),/Interna con DOMINO/)
  const box={...volumeProject(newProject()),rearSide:{bays:[{n:0,levels:[]}],widths:[]}}
  assert.match(rearBlock(box),/due fianchi, cielo e fondo/)
  assert.throws(()=>readProject(box),/due fianchi, cielo e fondo/)
  assert.match(rearBlock({...q,hanging:{mode:'rail'}}),/non sospesa/)
  assert.match(rearBlock({...q,builtin:{kind:'oven'}}),/senza incasso/)
  // Senza spazio l'attivazione si ferma con la stessa frase.
  const shallow=bancone()
  shallow.backInset=60
  assert.throws(()=>decide(shallow,'rear.on',true),/almeno 100 mm/)
  assert.throws(()=>decide(bancone(),'rear.bays',2),/vuoto/)
})

test('Vani sul retro · schiena spostata o cambiata: i vani escono nella stessa bozza e l’app dice che cosa e perché',()=>{
  const q=conRetro()
  const moved=structuredClone(q)
  decide(moved,'backInset',50)
  assert.equal(settleRear(q,moved),'Vani sul retro rimossi: 1 divisorio e 3 ripiani. Annulla ripristina. Per usare il retro servono almeno 100 mm dietro la schiena.')
  assert.equal(moved.rearSide,undefined)
  const clean=readProject(moved)
  assert.equal(clean.backInset,50)
  assert.equal(design(clean).parts.some(isRear),false)
  // A 100 mm esatti lo spazio resta in uso.
  const edge=structuredClone(q)
  decide(edge,'backInset',100)
  assert.equal(settleRear(q,edge),'')
  assert.ok(readProject(edge).rearSide)
  for(const mode of ['applied','groove','none']){
    const other=structuredClone(q)
    decide(other,'backMode',mode)
    assert.match(settleRear(q,other),/^Vani sul retro rimossi: 1 divisorio e 3 ripiani\. Annulla ripristina\. I vani sul retro richiedono la schiena «Interna con DOMINO»\.$/)
    assert.equal(readProject(other).rearSide,undefined)
  }
  // Un solo vano senza ripiani: la frase non inventa pezzi.
  const bare=structuredClone(bancone())
  decide(bare,'rear.on',true)
  const gone=structuredClone(bare)
  decide(gone,'backInset',0)
  assert.equal(settleRear(bare,gone),'Vani sul retro rimossi. Annulla ripristina. Per usare il retro servono almeno 100 mm dietro la schiena.')
  // Anche il passaggio a Sospeso, che porta la schiena in scanalatura.
  const hung=structuredClone(q)
  hung.details=[];hung.h-=hung.base;hung.base=0
  const start=readProject(json(hung))
  changeSupport(hung,'hanging')
  assert.match(settleRear(start,hung),/^Vani sul retro rimossi/)
  assert.equal(readProject(hung).rearSide,undefined)
  // Con i pezzi escono il loro materiale e le scelte per giunto.
  const dressed=structuredClone(q)
  dressed.finishes={'RT1.1':{mat:'rovere'},F1:{mat:'rovere'}}
  dressed.fastenerOverrides={'RT1.1|F2':'m6','C1|F1':'m6'}
  const less=structuredClone(dressed)
  decide(less,'rear.shelves.0',0)
  assert.deepEqual([Object.keys(less.finishes),Object.keys(less.fastenerOverrides)],[['F1'],['C1|F1']])
  // In una composizione la frase porta il nome del modulo.
  const file={modules:[{q:bancone()},{q:structuredClone(q)}]},draft=structuredClone(file)
  decide(draft.modules[1].q,'backInset',20)
  assert.match(settleRearFile(file,draft),/^M02 · Vani sul retro rimossi: 1 divisorio e 3 ripiani/)
  assert.equal(draft.modules[1].q.rearSide,undefined)
  assert.equal(settleRearFile(file,structuredClone(file)),'')
  // Due moduli scambiati di posto: nessun vano tolto, nessuna frase.
  const swapped=structuredClone(file)
  swapped.modules.reverse()
  assert.equal(settleRearFile(file,swapped),'')
  assert.ok(swapped.modules[0].q.rearSide)
  // Un modulo sostituito da uno senza retro non è un vano tolto dalla schiena.
  const other=structuredClone(file),plain=structuredClone(bancone())
  decide(plain,'backMode','groove')
  other.modules[1].q=plain
  assert.equal(settleRearFile(file,other),'')
})

test('Vani sul retro · numero di vani e di ripiani, luci e quote passano da una sola decisione ciascuno',()=>{
  const q=structuredClone(conRetro())
  decide(q,'rear.width.0',400)
  decide(q,'rear.bays',3)
  assert.deepEqual(q.rearSide.widths,[400,344])
  assert.equal(q.rearSide.bays.length,3)
  assert.deepEqual(design(readProject(json(q))).rearBays.map(b=>b.width),[400,344,344])
  decide(q,'rear.board.RT2.1',200)
  assert.deepEqual(q.rearSide.bays[1].levels,[200,530])
  decide(q,'rear.shelves.1',4)
  assert.deepEqual(q.rearSide.bays[1].levels,[200,530,621.3,712.7])
  decide(q,'rear.shelves.1',1)
  assert.deepEqual(q.rearSide.bays[1],{n:1,levels:[200]})
  decide(q,'rear.uniformHeight.1',true)
  decide(q,'rear.uniformWidth',true)
  decide(q,'rear.bays',1)
  assert.deepEqual(q.rearSide,{bays:[{n:1,levels:[]}],widths:[]})
  assert.equal(rearCaption(q),'1 vano, 1 ripiano')
  assert.throws(()=>decide(q,'rear.bays',7),/da 1 a 6 vani/)
  assert.throws(()=>decide(q,'rear.shelves.0',13),/da 0 a 12 ripiani/)
  assert.throws(()=>decide(q,'rear.shelves.4',1),/Scegli un vano/)
  assert.throws(()=>decide(q,'rear.width.0',300),/ultimo vano/)
  assert.throws(()=>decide(q,'rear.board.RT1.5',300),/non trovato/)
  // Il massimo ammesso si disegna senza avvisi.
  for(const k of [0,1,2,3,4,5]){decide(q,'rear.bays',k+1);decide(q,'rear.shelves.'+k,12)}
  const m=design(readProject(json(q)))
  assert.equal(rear(m).length,5+72)
  assert.deepEqual(m.issues,[])
})

test('Vani sul retro · distinta, piano di taglio, bordi, montaggio, freccia e riepilogo vedono i pezzi nuovi',()=>{
  const q=conRetro(),m=design(q),ids=rear(m).map(o=>o.id)
  const layout=plan(m.parts,stockOf(q))
  assert.deepEqual(layout.unplaced,[])
  const cut=layout.sheets.flatMap(s=>s.items.map(o=>o.id))
  for(const id of ids)assert.ok(cut.includes(id),id)
  // Bordatura: la costa a vista è quella sul retro.
  const banded=design(readProject(json({...q,fleet:{ka:true}})))
  for(const o of rear(banded))assert.match(o.blank.label,/^Costa sul retro/)
  assert.match(piece(banded,'D1').blank.label,/^Costa anteriore/)
  // Montaggio: i pezzi del retro hanno le loro fasi, con i loro giunti.
  const steps=montaggio(q,m),mine=steps.filter(s=>s.parts.some(isRearId))
  assert.deepEqual(mine.map(s=>s.title),['Ripiani sul retro · vano retro 1','Divisorio retro 1','Ripiani sul retro · vano retro 2'])
  assert.deepEqual(mine.flatMap(s=>s.parts),['RT1.1','DT1','RT2.1','RT2.2'])
  assert.match(mine[0].text,/tra F2 e DT1 guardando il retro/)
  const linked=new Set(steps.flatMap(s=>s.links))
  m.joints.forEach((j,i)=>{if(isRearId(j.edge))assert.ok(linked.has('G'+(i+1)),j.edge+' ↔ '+j.face)})
  // Freccia: i ripiani del retro sono verificati con il carico generale.
  const rows=shelfCheck(q,m)
  assert.deepEqual(rows.find(r=>r.ids.includes('RT1.1')).ids,['RT1.1','RT2.1','RT2.2'])
  assert.equal(rows.find(r=>r.ids.includes('RT1.1')).kg,q.load.kg)
  // Il carico generale dimensiona anche i loro giunti, come per i ripiani frontali.
  const heavy=design(readProject(json({...q,load:{...q.load,kg:100}})))
  const count=(model,edge)=>model.joints.find(j=>j.edge===edge).marks.length
  assert.ok(count(heavy,'RT1.1')>count(m,'RT1.1'))
  assert.equal(count(heavy,'DT1'),count(m,'DT1'))
  // Riepilogo.
  const html=review(previewContext(q),{warnings:false})
  assert.match(html,/Vani sul retro<\/dt><dd>2 vani, 3 ripiani · profondità 425 mm/)
  assert.match(html,/RT2\.2 · Ripiano retro 2\.2/)
  assert.match(html,/DT1 · Divisorio retro 1/)
  // Dal pezzo toccato alla sua sezione, e l'esploso lo porta dietro la schiena.
  assert.deepEqual(phaseOfPart(piece(m,'DT1'),q),['interni','retroVani'])
  assert.deepEqual(phaseOfPart(piece(m,'RT1.1'),q),['interni','retroRipiani'])
  const moves=explodedOffsets(m,q).panels
  for(const id of ids)assert.ok(moves.get(id).z<moves.get('S1').z,id)
  // Accessori e giunti a vista restano sul fronte.
  assert.ok(targets(m,{id:'cable'}).every(([id])=>!isRearId(id)))
  assert.ok(m.detailLinks.every(l=>!isRearId(l.edge)))
})

test('Vani sul retro · stampa, tavole, mortase e quote sul modello reggono i pezzi nuovi',()=>{
  const q=conRetro(),m=design(q),ids=rear(m).map(o=>o.id),unit=singleUnit(q,m)
  // Fascicolo di stampa: i pezzi del retro sono in distinta e nei fogli, non nel prospetto frontale.
  const html=book(q,m,plan(m.parts,stockOf(q)))
  for(const id of ids)assert.ok(html.includes(id),id)
  // Tavole: ogni pezzo del retro ha le sue pagine, con le mortase.
  const pages=drawingBook(q,m)
  for(const id of ids){
    assert.ok(pages.some(page=>page.piece?.id===id),id)
    assert.ok(panelPages(q,m,piece(m,id)).map(pageSVG).join('').length>1000,id)
  }
  // Scheda delle mortase: una riga per asola dei giunti del retro, sui pezzi del retro e sulla scocca.
  const [head,...rows]=mortiseRows(q,m),at=head.indexOf('Pannello')
  const mine=m.joints.flatMap((j,i)=>isRearId(j.edge)?[i]:[]).reduce((n,i)=>n+2*m.joints[i].marks.length,0)
  assert.equal(rows.filter(r=>isRearId(r[at])||isRearId(r[head.indexOf('Controparte')])).length,mine)
  for(const j of m.joints)if(isRearId(j.edge))assert.ok(jointSection(q,j,m).length>500,j.edge)
  // Quote sul modello: i pezzi del retro non hanno frecce proprie (si regolano nelle loro
  // sezioni) e non danno errori; lo spessore della cassa li comprende.
  for(const id of ids)assert.deepEqual(dimensions(unit,id),[])
  const t=dimensions(unit,'F1').find(d=>d.key==='t')
  for(const id of ids)assert.ok(t.ids.includes(id),id)
})

test('Vani sul retro · spazio corto per i tasselli: l’avviso sta nelle sezioni del retro e la correzione lo risolve',()=>{
  // Con il margine di 50 mm due centri chiedono 140 mm: a 120 il motore non propone file parziali.
  const draft=structuredClone(conRetro())
  decide(draft,'backInset',120)
  const q=readProject(json(draft)),m=design(q)
  assert.match(rearIssue(m),/^DT1 su C1 richiede 140 mm per 2 centri\. Disponibili 120 mm\./)
  assert.equal(m.joints.length,0)
  for(const html of [rearRow(q,m),rearBays(q,m),rearShelves(q,m)]){
    assert.match(html,/<div class="puRearIssue"><div class="decisionAlert">DT1 su C1 richiede 140 mm[^<]*Finché resta questo avviso i tasselli del mobile non vengono calcolati\.<\/div>/)
    assert.match(html,/data-go="verifica" data-step="clearance">.*Vai a Riepilogo › Interferenze</)
  }
  // La correzione che l'app propone in Riepilogo › Interferenze rimette tutti i giunti.
  const fix=correctionOptions(q,m).find(o=>o.key==='margin')
  assert.equal(fix.label,'Riduci il margine a 40 mm')
  const solved=design(readProject(json(fix.q)))
  assert.deepEqual(solved.issues,[])
  assert.equal(solved.joints.filter(j=>isRearId(j.edge)).length,8)
  // A 100 mm esatti il margine scende a 30 mm e i tasselli entrano ancora.
  decide(draft,'backInset',100)
  const tight=readProject(json(draft)),least=correctionOptions(tight,design(tight)).find(o=>o.key==='margin')
  assert.equal(least.label,'Riduci il margine a 30 mm')
  assert.deepEqual(design(readProject(json(least.q))).issues,[])
  // Due ripiani alla stessa quota ai due lati di un divisorio retro chiedono 220 mm: sfalsarli basta.
  const level=structuredClone(bancone())
  for(const [k,v] of [['backInset',200],['rear.on',true],['rear.bays',2],['rear.shelves.0',1],['rear.shelves.1',1]])decide(level,k,v)
  assert.match(rearIssue(design(readProject(json(level)))),/^RT1\.1 su DT1 richiede 220 mm per 2 centri per fila, con file opposte\. Disponibili 200 mm\./)
  decide(level,'rear.board.RT1.1',300)
  assert.deepEqual(design(readProject(json(level))).issues,[])
  // Senza avviso, o con un avviso che non riguarda il retro, le sezioni restano pulite.
  const fine=conRetro(),calm=design(fine)
  assert.equal(rearIssue(calm),'')
  for(const html of [rearRow(fine,calm),rearBays(fine,calm),rearShelves(fine,calm)])assert.doesNotMatch(html,/puRearIssue/)
  assert.equal(rearIssue({issues:['R1.1 su D1 richiede 220 mm per 2 centri per fila.']}),'')
  assert.equal(rearIssue(undefined),'')
})

test('Vani sul retro · con ogni serraggio i connettori del fronte non cambiano',()=>{
  const p=bancone(),q=conRetro(p)
  const kit=g=>JSON.stringify([g.key,g.members,g.holes.map(h=>[h.part,h.point,h.d])])
  for(const [fastening,clamping] of [['m6'],['cam34'],['cam34','min'],['cam34','mid'],['cam34','max'],['d8','mid']]){
    const extra={fastening,...(clamping?{clamping}:{})}
    const a=design(readProject(json({...p,...extra}))),b=design(readProject(json({...q,...extra})))
    const front=b.connectors.groups.filter(g=>!g.members.some(id=>id&&isRearId(id)))
    assert.deepEqual(front.map(kit).sort(),a.connectors.groups.map(kit).sort(),fastening+' '+clamping)
    assert.equal(b.connectors.missing.length,a.connectors.missing.length,fastening+' '+clamping)
    assert.deepEqual(b.issues,[])
  }
  // Senza regola ogni giunto del retro ha il suo connettore.
  const all=design(readProject(json({...q,fastening:'m6'})))
  assert.equal(all.connectors.groups.filter(g=>g.members.some(id=>id&&isRearId(id))).length,8)
})

test('Vani sul retro · nei cinque modelli di partenza i giunti frontali non cambiano',()=>{
  for(const k of templates.keys()){
    const p=newProject(k)
    Object.assign(p,{d:700,backMode:'dominoInner',back:18,backInset:300})
    const before=readProject(json(p)),a=design(before)
    const q=conRetro(before),m=design(q)
    assert.deepEqual(m.issues,[],templates[k][0])
    assert.equal(rear(m).length,4,templates[k][0])
    const keys=m.joints.map(jointKey)
    for(const key of a.joints.map(jointKey))assert.ok(keys.includes(key),templates[k][0]+' '+key)
    assert.equal(m.joints.length,a.joints.length+8,templates[k][0])
  }
})

// Due basi affiancate del catalogo: la prima con la schiena interna a 250 mm dal retro.
function twoBases(){
  const line=readKitchen(catalogueItems().find(o=>o.id==='line').create(newProject()))
  const draft=structuredClone({...line,modules:line.modules.slice(0,2)}),q=draft.modules[0].q
  decide(q,'backMode','dominoInner');decide(q,'back',18);decide(q,'backInset',250)
  return readKitchen(draft)
}
function rearOn(file,i){
  const draft=structuredClone(file),q=draft.modules[i].q
  if(q.backMode!=='dominoInner'){decide(q,'backMode','dominoInner');decide(q,'back',18);decide(q,'backInset',250)}
  decide(q,'rear.on',true);decide(q,'rear.bays',2);decide(q,'rear.shelves.0',1);decide(q,'rear.shelves.1',1)
  return readKitchen(draft)
}
test('Vani sul retro · con il fianco in comune pezzi e giunti del retro restano, i tasselli vanno sul montante comune',()=>{
  const empty=twoBases(),file=rearOn(empty,0)
  // Nella composizione i pezzi del retro ci sono, con il nome del modulo.
  const loose=assemble(file)
  assert.deepEqual(loose.model.parts.filter(isRear).map(o=>o.id),['M01-DT1','M01-RT1.1','M01-RT2.1'])
  assert.deepEqual(loose.model.issues,[])
  const [pair]=pairs(file)
  assert.equal(stateText(pair.share),'pronta')
  const base=sharePlan(empty,previewContext(empty)),plan=sharePlan(file,previewContext(file))
  const a=base.result.model,m=plan.result.model
  assert.equal(plan.message,'Fianco in comune fra M01 e M02. Annulla per separarli.')
  assert.deepEqual(plan.file.modules[0].q.rearSide,file.modules[0].q.rearSide)
  assert.deepEqual(m.issues,[])
  assert.deepEqual(plan.result.conflicts,[])
  // Pezzi: quelli della stessa unione senza retro, uguali e nello stesso ordine, più i tre del retro.
  assert.deepEqual(m.parts.filter(o=>!isRear(o)).map(partKey),a.parts.map(partKey))
  assert.deepEqual(m.parts.filter(isRear).map(o=>o.id),['M01-DT1','M01-RT1.1','M01-RT2.1'])
  assert.ok(m.parts.some(o=>o.id==='MP1')&&!m.parts.some(o=>o.id==='M01-F2'))
  // Giunti del retro: il ripiano verso F2 si appoggia al montante comune MP1.
  const added=m.joints.filter(j=>isRearId(j.edge))
  assert.deepEqual(added.map(j=>j.edge+'>'+j.face),['M01-DT1>M01-C1','M01-DT1>M01-B1','M01-RT1.1>M01-DT1','M01-RT1.1>MP1','M01-RT2.1>M01-F1','M01-RT2.1>M01-DT1'])
  for(const j of added){assert.equal(j.length,250);assert.ok(j.marks.length>=2,j.edge)}
  // I loro tasselli stanno tutti dietro la schiena di M01.
  const s1=m.parts.find(o=>o.id==='M01-S1')
  const pegs=m.tenons.filter(t=>isRearId(m.joints[t.joint].edge))
  assert.equal(pegs.length,added.reduce((n,j)=>n+j.marks.length,0))
  assert.ok(pegs.every(t=>t.point[2]<s1.xyz[2]&&t.point[2]>-m.D))
  // Giunti frontali: gli stessi. Solo il ripiano di M02 che sta sull'altra faccia di MP1, alla
  // stessa quota di RT1.1 e nello stesso tratto di profondità, sfalsa i suoi centri: è la regola
  // di sempre per due ripiani sulle facce opposte di un montante, e nessun tassello si perde.
  const before=a.joints.map(jointKey),after=m.joints.map(jointKey)
  const moved=a.joints.filter(j=>!after.includes(jointKey(j)))
  assert.deepEqual(moved.map(j=>j.edge+'>'+j.face),['M02-R1.1>MP1'])
  const now=m.joints.find(j=>j.edge==='M02-R1.1'&&j.face==='MP1')
  assert.equal(now.marks.length,moved[0].marks.length)
  assert.equal(now.staggered,true)
  assert.equal(m.joints.length,a.joints.length+6)
  assert.equal(before.filter(k=>after.includes(k)).length,a.joints.length-1)
  // Sulle due facce di MP1 nessun centro del retro cade sopra uno del ripiano di fronte.
  const z=edge=>m.tenons.filter(t=>m.joints[t.joint].edge===edge&&m.joints[t.joint].face==='MP1').map(t=>t.point[2])
  for(const x of z('M01-RT1.1'))for(const y of z('M02-R1.1'))assert.ok(Math.abs(x-y)>=now.profile.width,x+' / '+y)
  // Unire e poi attivare il retro dà lo stesso progetto e lo stesso modello.
  const late=rearOn(base.file,0)
  assert.deepEqual(late,plan.file)
  assert.deepEqual(assemble(late).model.joints.map(jointKey),after)
  // Con le viti passanti l'accesso dalla faccia opposta conta: i giunti senza posto sono dichiarati, non taciuti.
  const bolted=assemble(readKitchen({...json(plan.file),fastening:'m6'})).model.connectors
  assert.ok(bolted.missing.some(o=>/M01-RT1\.1 ↔ MP1 · Accesso insufficiente/.test(o.reason)))
  assert.equal(bolted.groups.filter(g=>g.members.some(id=>id&&isRearId(id))).length+bolted.missing.filter(o=>/(DT|RT)\d/.test(o.reason)).length,6)
  // Con gli eccentrici ogni giunto del retro ha il suo connettore e quelli del fronte non cambiano.
  const kit=g=>JSON.stringify([g.key,g.members,g.holes.map(h=>[h.part,h.point,h.d])])
  const cam=f=>assemble(readKitchen({...json(f),fastening:'cam34'})).model.connectors
  const [camBase,camRear]=[cam(base.file),cam(plan.file)]
  assert.deepEqual(camRear.groups.filter(g=>!g.members.some(id=>id&&isRearId(id))).map(kit).sort(),camBase.groups.map(kit).sort())
  assert.deepEqual([camRear.missing.length,camBase.missing.length],[0,0])
})

test('Vani sul retro · retro su due moduli col fianco in comune: file opposte sfalsate sul montante, nessun conflitto',()=>{
  const file=rearOn(rearOn(twoBases(),0),1)
  const plan=sharePlan(file,previewContext(file)),m=plan.result.model
  assert.deepEqual(m.issues,[])
  assert.deepEqual(plan.result.conflicts,[])
  assert.deepEqual(m.parts.filter(isRear).map(o=>o.id),['M01-DT1','M01-RT1.1','M01-RT2.1','M02-DT1','M02-RT1.1','M02-RT2.1'])
  // M01-RT1.1 e M02-RT2.1 stanno alla stessa quota sulle due facce di MP1.
  const [left,right]=['M01-RT1.1','M02-RT2.1'].map(edge=>m.joints.find(j=>j.edge===edge&&j.face==='MP1'))
  assert.equal(left.at,right.at)
  const z=edge=>m.tenons.filter(t=>m.joints[t.joint].edge===edge&&m.joints[t.joint].face==='MP1').map(t=>t.point[2])
  assert.deepEqual([z('M01-RT1.1').length,z('M02-RT2.1').length],[2,2])
  for(const x of z('M01-RT1.1'))for(const y of z('M02-RT2.1'))assert.ok(Math.abs(x-y)>=left.profile.width,x+' / '+y)
})

test('Vani sul retro · «Una cassa sola» dice di no e nomina il modulo',()=>{
  const file=rearOn(twoBases(),0),ctx=previewContext(file)
  const why='non ammessa: M01 ha vani sul retro, che una cassa sola non conserva (tornano vuoti da Scocca › Schiena)'
  assert.equal(stateText(pairs(file)[0].fuse),why)
  assert.throws(()=>fusePlan(file,ctx,0,1),/^Error: M01 \| M02 non ammessa: M01 ha vani sul retro, che una cassa sola non conserva/)
  assert.throws(()=>fusePlan(file,ctx,1,0,{ref:0}),/M01 ha vani sul retro/)
  const both=rearOn(file,1)
  assert.equal(stateText(pairs(both)[0].fuse),'non ammessa: M01 e M02 hanno vani sul retro, che una cassa sola non conserva (tornano vuoti da Scocca › Schiena)')
  assert.equal(stateText(pairs(both)[0].share),'pronta')
  // Tornato vuoto il retro, la cassa sola torna possibile.
  const back=structuredClone(file)
  decide(back.modules[0].q,'rear.on',false)
  assert.equal(pairs(readKitchen(back))[0].fuse.some(o=>o.key==='rearSide'),false)
})

test('Vani sul retro · testi dell’interfaccia e comandi del percorso',()=>{
  const p=bancone(),q=conRetro(p)
  const empty=rearRow(p)
  assert.match(empty,/Spazio dietro la schiena<\/dt><dd>425 mm · vuoto</)
  assert.match(empty,/data-do="rear" data-value="on">.*Usa come vani sul retro</)
  assert.match(empty,/Lo spazio dietro S1 diventa un vano aperto sul retro\. Poi lo dividi in Interni\./)
  const on=rearRow(q)
  assert.match(on,/425 mm · 2 vani, 3 ripiani</)
  assert.match(on,/data-do="rear" data-value="off">.*Torna vuoto</)
  assert.match(on,/data-go="interni" data-step="retroVani"/)
  assert.doesNotMatch(on,/Usa come vani/)
  // Sotto i 100 mm una riga sola, senza comando; senza spazio la sezione resta com'era.
  assert.equal(rearRow({...p,backInset:60}),'<p class="decisionNote">Dietro la schiena restano 60 mm. Per usare il retro servono almeno 100 mm dietro la schiena.</p>')
  assert.equal(rearRow({...p,backInset:0}),'')
  assert.equal(rearRow({...p,backMode:'applied',back:6}),'')
  assert.equal(rearRow({...p,backMode:'groove',back:6}),'')
  // Una cava lontana dal retro o un gruppo arretrato lasciano lo stesso spazio: lì si dice che cosa serve.
  assert.equal(rearRow({...p,backMode:'groove',back:6,groove:{...p.groove,offset:300}}),'<p class="decisionNote">Dietro la schiena restano 300 mm. I vani sul retro richiedono la schiena «Interna con DOMINO».</p>')
  const smart=structuredClone(p)
  decide(smart,'backMode','smart')
  decide(smart,'smart.0.t',18)
  assert.equal(rearRow(smart),'')
  decide(smart,'smart.0.inset',200)
  assert.equal(rearRow(smart),'<p class="decisionNote">Dietro la schiena restano 200 mm. I vani sul retro richiedono la schiena «Interna con DOMINO».</p>')
  // Interni: una decisione per campo, niente doppioni.
  const bays=rearBays(q),shelves=rearShelves(q)
  const fields=html=>[...html.matchAll(/data-decision="([^"]+)"/g)].map(a=>a[1])
  assert.deepEqual(fields(bays),['rear.bays','rear.width.0','rear.width.1'])
  assert.match(bays,/<h3>Luce netta<\/h3>.*Vano retro 1<.*Vano retro 2 · residua<.*disabled/)
  assert.match(bays,/Da sinistra a destra guardando il retro/)
  assert.ok(bays.includes(rearLimits))
  assert.equal(rearLimits,'Per ora sul retro ci sono solo divisori e ripiani fissi: cassetti, ante e accessori restano sul fronte. Con la schiena in scanalatura o divisa per vani lo spazio resta vuoto.')
  // Il retro si porta davanti con un comando, nelle due sezioni di Interni.
  for(const html of [bays,shelves])assert.match(html,/data-act="seeRear">.*Guarda il retro</)
  assert.doesNotMatch(on,/seeRear/)
  // In una composizione la vista è quella dei moduli: niente comando, una riga dice come vederlo.
  for(const html of [rearBays(q,design(q),true),rearShelves(q,design(q),true)]){
    assert.doesNotMatch(html,/seeRear/)
    assert.match(html,/Nella composizione il retro si vede ruotando il modello\./)
  }
  // Il gruppo dei vani contiene solo i pulsanti dei vani.
  assert.match(shelves,/role="group" aria-label="Vano retro">(<button[^>]*data-value="pick\.\d"[^>]*>[^<]*<\/button>){2}<\/div>/)
  assert.equal(rearBayOf(q),0)
  assert.deepEqual(fields(shelves),['rear.shelves.0','rear.board.RT1.1'])
  assert.match(shelves,/RT1\.1 · Quota dal fondo/)
  assert.equal(rearCommand('pick.1'),null)
  assert.equal(rearBayOf(q),1)
  assert.deepEqual(fields(rearShelves(q)),['rear.shelves.1','rear.board.RT2.1','rear.board.RT2.2'])
  assert.equal(rearBayOf({...q,rearSide:{bays:[{n:0,levels:[]}],widths:[]}}),0)
  rearCommand('pick.0')
  assert.deepEqual(rearCommand('on'),{key:'rear.on',value:true,step:'smart'})
  assert.deepEqual(rearCommand('off'),{key:'rear.on',value:false,step:'smart'})
  assert.deepEqual(rearCommand('uniformWidth'),{key:'rear.uniformWidth',value:true,step:'retroVani'})
  assert.deepEqual(rearCommand('uniformHeight.1'),{key:'rear.uniformHeight.1',value:true,step:'retroRipiani'})
})

test('Vani sul retro · sul modello ruotato il raggio sceglie il vano, dal fronte no',()=>{
  const m=design(conRetro())
  const ray=(x,y,dz)=>({origin:{x,y,z:dz>0?-3000:3000},direction:{x:0,y:0,z:dz}})
  assert.deepEqual(rearHit(m,ray(900,500,1)),{rear:0})
  assert.deepEqual(rearHit(m,ray(300,500,1)),{rear:1})
  assert.equal(rearHit(m,ray(580,500,1)),null)
  assert.equal(rearHit(m,ray(900,100,1)),null)
  assert.equal(rearHit(m,ray(900,500,-1)),null)
  assert.equal(rearHit(design(bancone()),ray(900,500,1)),null)
  assert.deepEqual(rearCorners(m,0),[[589,962,-832],[1142,962,-832],[1142,158,-832],[589,158,-832]])
  assert.deepEqual(rearCorners(m,5),[])
})
