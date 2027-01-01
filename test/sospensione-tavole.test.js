import test from 'node:test'
import assert from 'node:assert/strict'
import {assemble,batchDrawings,generateModule,newKitchen} from '../src/cucina.js'
import {design,validate} from '../src/mobile.js'
import {newProject} from './storico.js'
import {hangingDefaults} from '../src/sospensioni.js'
import {drawingBook,pageSVG,standaloneDrawings} from '../src/tavole.js'

function wall(mode,options={}){
  const entry=generateModule('wall')
  entry.q.hanging={...hangingDefaults(),mode,...options}
  validate(entry.q)
  return entry
}

test('Il fascicolo aggiunge una sola tavola di posa, senza creare un pannello',()=>{
  for(const mode of ['none','cleat','rail']){
    const {q}=wall(mode),m=design(q)
    const all=drawingBook(q,m),pose=drawingBook(q,m,'mount')
    assert.equal(pose.length,mode==='none'?0:1)
    assert.deepEqual(all.filter(pg=>pg.mount),pose)
    for(const [i,o] of m.parts.entries()){
      const part=drawingBook(q,m,o.id)
      assert.ok(part.every(pg=>!pg.mount&&pg.index===i+1&&pg.panels===m.parts.length))
      assert.deepEqual(all.filter(pg=>pg.piece===o&&!pg.mount),part)
    }
    if(!pose.length)continue
    const page=all.at(-1)
    assert.equal(page.mount,m.mount)
    assert.equal(page.piece,m.parts[page.index-1])
    assert.equal(page.piece.id,mode==='cleat'?'L2':'F1')
    assert.deepEqual(page.groups,[])
    assert.deepEqual(page.lines,[])
    const svg=pageSVG(page)
    assert.match(svg,/dispositivo antisgancio/)
    assert.match(svg,/Portata e ancoraggi alla parete da dimensionare/)
    assert.doesNotMatch(svg,/NaN|Infinity|undefined/)
    assert.match(standaloneDrawings(q,all),/Posa a parete/)
  }
})

test('I due biselli complementari partono dai grezzi reali e quotano entrambe le facce',()=>{
  const {q}=wall('cleat',{height:83,thickness:16,margin:13}),m=design(q)
  const pages=drawingBook(q,m,'milled').filter(pg=>pg.piece.bevel)
  assert.deepEqual(pages.map(pg=>pg.piece.id),['L1','L2'])
  const [L1,L2]=pages.map(pageSVG)
  for(const svg of [L1,L2]){
    assert.match(svg,/Sezione a 45°/)
    assert.match(svg,/>67<.*>16</)
    assert.match(svg,/Conteggia a parte il rifilo inclinato/)
  }
  assert.match(L1,/Rifilo inferiore.*564 mm/)
  assert.match(L1,/Parete.*Fronte.*Lato lungo.*Lato corto/)
  assert.match(L2,/Rifilo superiore.*538 mm/)
  assert.match(L2,/Parete.*Fronte.*Lato corto.*Lato lungo/)
  const svg=pageSVG(drawingBook(q,m,'mount')[0])
  assert.match(svg,/Bordo alto a 18 dal cielo/)
  assert.match(svg,/Bordo basso a 168 dal cielo/)
  assert.match(svg,/Dal cielo esterno ↓ 85/)
  assert.match(svg,/Da sinistra → 31 fino a 569/)
  assert.match(svg,/>150</)
})

test('Attaccaglie quotate dal cielo e dal fronte in posa, dal basso sulle tavole F1 e F2',()=>{
  const {q}=wall('rail',{railTop:61,plateV:51,platePitch:34,plateURear:23.5,plateD:3.5,plateDepth:11})
  const m=design(q),svg=pageSVG(drawingBook(q,m,'mount')[0])
  assert.match(svg,/U +296,5 dal fronte/)
  assert.match(svg,/prefori interni a 23,5 dal retro.*Ø 3,5.*Prof. 11/)
  assert.match(svg,/Dal cielo ↓ 51 e 85/)
  for(const part of ['F1','F2']){
    const [sheet]=drawingBook(q,m,part).filter(pg=>pg.holes)
    assert.deepEqual(sheet.holes.map(h=>h.v),[617,651])
    assert.match(pageSVG(sheet),/Qui V parte dal basso/)
  }
  q.hanging.plateDepth=28
  const blocked=design(q)
  assert.ok(blocked.hardwareIssues.length)
  const suspended=pageSVG(drawingBook(q,blocked,'mount')[0])
  assert.match(suspended,/FORATURE SOSPESE/)
  assert.doesNotMatch(suspended,/Dal cielo ↓ 51|Ø 3,5|296,5|prefori interni/)
})

test('La posa segue ogni modulo della cucina con il codice corretto anche in stampa',()=>{
  const kitchen={...newKitchen(),modules:[wall('cleat'),wall('rail')],name:'A & B <script>'}
  const result=assemble(kitchen),batch=batchDrawings(result)
  const pose=batch.filter(pg=>pg.mount)
  assert.deepEqual(pose.map(pg=>pg.piece.id),['M01-L2','M02-F1'])
  assert.match(pageSVG(pose[0]),/M01-L1.*M01-L2/)
  assert.match(pageSVG(pose[1]),/M02-F1 e M02-F2/)
  for(const page of batch){
    assert.equal(result.model.parts[page.index-1].id,page.piece.id)
    assert.doesNotMatch(pageSVG(page),/NaN|Infinity|undefined|<script>/)
  }
})

test('I punti a parete inseriti si riferiscono al pensile solo in posa e spariscono in caso di blocco',()=>{
  const points=[[416.5,22.3],[48,24],[106,23],[248,25],[312,22],[364,24],[452,26],[513,23]]
  for(const mode of ['cleat','rail']){
    const {q}=wall(mode,{[mode+'Points']:points})
    const m=design(q),svg=pageSVG(drawingBook(q,m,'mount')[0])
    assert.equal((svg.match(/data-wall-point="/g)||[]).length,8)
    assert.match(svg,/X → \/ Y ↓ dall’angolo esterno alto sinistro del pensile/)
    assert.ok(svg.includes(mode==='cleat'?'442,5 / 102,3':'437,5 / 87,3'))
    assert.ok(svg.includes(mode==='cleat'?'539 / 103':'534 / 88'))
    assert.deepEqual(m.mount.wallPoints,points)
    const blocked=pageSVG(drawingBook(q,{...m,hardwareIssues:['Blocco']},'mount')[0])
    assert.doesNotMatch(blocked,/data-wall-point=|Punti a muro inseriti|442,5 \/ 102,3|437,5 \/ 87,3/)
    q.hanging[mode+'Points']=[]
    assert.doesNotMatch(pageSVG(drawingBook(q,design(q),'mount')[0]),/data-wall-point=|Punti a muro inseriti/)
  }
})

test('Su B1 gli assi dello zoccolo restano riferiti al lato esterno, anche con i fianchi a terra',()=>{
  const p=newProject(1)
  p.floorSides=true
  p.supports={mode:'manual',count:2,centers:[111.5,801]}
  const m=design(validate(p)),[bottom]=drawingBook(p,m,'B1')
  assert.equal(bottom.piece.xyz[0],p.t)
  assert.match(pageSVG(bottom),/dal lato esterno sinistro del mobile.*Z5 +111,5.*Z6 +801/)
  p.supports={mode:'uniform',count:24,centers:[]}
  assert.match(pageSVG(drawingBook(p,design(validate(p)),'B1')[0]),/24 centri nel riepilogo dello zoccolo/)
})
