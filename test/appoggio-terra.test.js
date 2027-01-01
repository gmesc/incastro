import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newProject,design,validate} from '../src/mobile.js'
import {changeSupport,supportOf,freeBackGroove,rearNote,coverBases,rowSupportIssue,groupNotes} from '../src/appoggio-terra.js'
import {plinthDefaults,plinthSummary,fitSupports,supportRange} from '../src/rinforzi.js'
import {previewContext} from '../src/strumenti.js'
import {readKitchen,assemble,newKitchen,generateModule} from '../src/cucina.js'
import {defaultCover,readCover} from '../src/composizione.js'
import {floorRowIssue,seatSize} from '../src/zoccolo-comune.js'
import {editFile} from '../src/percorso-composizione.js'

const copy=structuredClone
const row=(n=2)=>{
  const k=newKitchen(newProject())
  k.modules=Array.from({length:n},()=>generateModule('base',newProject()))
  return k
}

test('Cambio di appoggio · gli spigoli a 45° non più disponibili si tolgono e il pannello lo dice',()=>{
  const q=validate({...newProject(),mitres:['Z1:Z3','Z1:Z4']})
  assert.deepEqual(changeSupport(q,'sides'),['Tolti 2 spigoli a 45° dello zoccolo'])
  assert.deepEqual(q.mitres,[])
  assert.equal(supportOf(validate(q)),'sides')
  const b=validate({...newProject(),bottomFit:'cover',mitres:['B1:F1','C1:F1']})
  assert.deepEqual(changeSupport(b,'sides'),['Tolto 1 spigolo a 45° del fondo'])
  assert.deepEqual(validate(b).mitres,['C1:F1'])
  // Nulla da adeguare: nessuna riga, nessun campo toccato oltre all'appoggio.
  const plain=validate(newProject()),before=copy(plain)
  assert.deepEqual(changeSupport(plain,'sides'),[])
  assert.deepEqual({...plain,floorSides:false},{...before,floorSides:false})
})

test('Cambio di appoggio · i traversi manuali rientrano nel nuovo campo utile, in ordine e senza sovrapporsi',()=>{
  const q=validate({...newProject(),floorSides:true,supports:{mode:'manual',count:1,centers:[32]}})
  const {min,max}=supportRange({...q,floorSides:false})
  assert.deepEqual(changeSupport(q,'plinth'),['Traversi di rinforzo riportati tra '+min+' e '+max+' mm da sinistra'])
  assert.deepEqual(validate(q).supports.centers,[min])
  const many=validate({...newProject(),floorSides:true,supports:{mode:'manual',count:1,centers:[30,50,600,1130]}})
  changeSupport(many,'plinth')
  assert.deepEqual(validate(many).supports.centers,[min,min+many.t,600,max])
  // Centri già validi restano dove sono.
  const still=validate({...newProject(),supports:{mode:'manual',count:1,centers:[400,700]}})
  assert.equal(fitSupports(still),undefined)
  assert.deepEqual(changeSupport(still,'sides'),[])
  assert.deepEqual(still.supports.centers,[400,700])
})

test('Fianchi a terra · la traversa posteriore arretra del minimo che libera la cava della schiena',()=>{
  const q=validate({...newProject(),backMode:'groove',plinth:{...plinthDefaults(),mode:'flush'}})
  changeSupport(q,'sides')
  const need=design(q).rearSuggestion
  assert.ok(need>0)
  const moved=freeBackGroove(q,[0],previewContext)
  assert.equal(moved.length,1)
  assert.equal(moved[0].to,need)
  assert.deepEqual([moved[0].field,moved[0].from],['flushRear',undefined])
  assert.equal(q.plinth.flushRear,moved[0].to)
  assert.match(rearNote(moved[0]),/^Traversa posteriore arretrata a \d+ mm per liberare la cava della schiena$/)
  const m=design(validate(q))
  assert.ok(!m.rearSuggestion&&!m.issues.length&&!m.clashes?.length)
  // I valori nascosti restano salvati per il ritorno allo zoccolo.
  assert.deepEqual([q.plinth.left,q.plinth.right,q.plinth.rear],[20,20,20])
  const free=validate({...newProject(),floorSides:true})
  assert.deepEqual(freeBackGroove(free,[0],previewContext),[])
})

test('Zoccolo · il riepilogo della posa a filo non parla di rientri da 0 mm',()=>{
  const flush={...newProject(),plinth:{...plinthDefaults(),mode:'flush'}}
  assert.doesNotMatch(plinthSummary(flush),/ 0 mm/)
  assert.match(plinthSummary(flush),/Traversa frontale a filo della cassa, posteriore a filo del retro\. Lati a filo della cassa\./)
  assert.match(plinthSummary({...flush,floorSides:true,plinth:{...flush.plinth,flushRear:13}}),/a filo dei fianchi, posteriore arretrata di 13 mm\. Fianchi a terra\./)
  assert.match(plinthSummary(newProject()),/Rientri dal corpo di 40 mm sul fronte e 20 mm sul retro/)
})

test('Coprizoccolo · con i fianchi a terra ricorda la scelta più ampia e la ripristina con lo zoccolo',()=>{
  const k=row()
  k.cover=defaultCover('all')
  const plain=readKitchen(k)
  assert.ok(!('wide' in plain.cover))
  assert.deepEqual(readKitchen(copy(plain)),plain)
  for(const a of k.modules)a.q.floorSides=true
  const down=readKitchen(k)
  assert.deepEqual([down.cover.mode,down.cover.wide],['front','all'])
  assert.deepEqual(readKitchen(copy(down)),down)
  assert.ok(assemble(down).model.parts.some(o=>o.id==='CZ1'))
  const back=copy(down)
  for(const a of back.modules)a.q.floorSides=false
  const up=readKitchen(back)
  assert.equal(up.cover.mode,'all')
  assert.ok(!('wide' in up.cover))
  assert.deepEqual(up.cover,plain.cover)
  // Una scelta esplicita o la rimozione cancellano la memoria.
  assert.ok(!('wide' in editFile(copy(down),0,'cover.mode','front',{ctx:{}}).cover))
  assert.ok(!('wide' in readKitchen({...copy(down),cover:{...down.cover,mode:'none'}}).cover))
  assert.throws(()=>readCover({...defaultCover(),wide:'front'}),/perimetro/)
})

test('Coprizoccolo tra i fianchi a terra · il rifiuto nomina il modulo e dice che cosa fare',()=>{
  const k=row(3)
  k.cover=defaultCover('front')
  k.modules[0].q.floorSides=k.modules[2].q.floorSides=true
  assert.throws(()=>assemble(readKitchen(k)),/M02 poggia ancora sullo zoccolo\. Porta a terra i fianchi di tutte le basi/)
  k.modules[1].q.floorSides=true
  k.modules[2].q.base+=20;k.modules[2].q.h+=20
  assert.throws(()=>assemble(readKitchen(k)),/M03 ha l’appoggio alto 140 mm, M01 120 mm\. Usa la stessa altezza/)
  k.modules[2].q.base-=20;k.modules[2].q.h-=20
  k.modules[1].q.plinth={...plinthDefaults(),rails:1}
  assert.throws(()=>assemble(readKitchen(k)),/M02 ha una sola traversa centrale/)
  k.modules[1].q.plinth=plinthDefaults()
  k.modules[2].space=30
  assert.throws(()=>assemble(readKitchen(k)),/M03 è staccato da M02 di 30 mm\. Accosta le basi/)
  k.modules[2].space=0
  assert.equal(floorRowIssue(assemble(readKitchen(k)).units),undefined)
})

test('Coprizoccolo · tutte le basi collegate, e quella che non può seguire è detta per nome',()=>{
  const k=row(2)
  k.modules.push(generateModule('wall',newProject()),generateModule('dishwasher',newProject()))
  assert.deepEqual(coverBases(k).filter(i=>k.modules[i].type==='base'),[0,1])
  assert.ok(!coverBases(k).includes(2))
  const washer=k.modules.findIndex(a=>a.q.builtin?.kind==='dishwasher')
  assert.match(rowSupportIssue(k,[0,1,washer],'sides'),/^M04 è un vano lavastoviglie senza fianchi: .*Togli il coprizoccolo in Scocca oppure lascia lo zoccolo\.$/)
  assert.equal(rowSupportIssue(k,[0,1],'sides'),undefined)
  assert.equal(rowSupportIssue(k,[0,1,washer],'plinth'),undefined)
  assert.deepEqual(groupNotes([['M01','a'],['M02','a'],['','b']]),['M01, M02 · a','b'])
})

test('Scasso del coprizoccolo · alto quanto la fascia quando il piede regge, coerente con nota e lavorazione',()=>{
  assert.deepEqual(seatSize({clear:4},80,12),{depth:12,rise:0,height:80})
  assert.deepEqual(seatSize({clear:12},80,40),{depth:40,rise:12,height:68})
  const k=row(3)
  for(const a of k.modules)a.q.floorSides=true
  for(const [clear,rise] of [[4,0],[15,15]]){
    k.cover={...defaultCover('front'),align:'flush',clear}
    const {model}=assemble(readKitchen(k)),H=k.modules[0].q.base
    const cover=model.parts.find(o=>o.id==='CZ1'),cuts=model.parts.filter(o=>o.operations?.some(op=>op.id==='plinthSeat'))
    assert.equal(cuts.length,4)
    assert.deepEqual([cover.xyz[1],cover.size[1],cover.size[2]],[clear,H-clear,12])
    for(const o of cuts){
      const op=o.operations.find(op=>op.id==='plinthSeat'),ys=op.solids[0].loop.map(p=>p[1])
      assert.match(op.note,new RegExp('profondità 12 mm · altezza '+(H-rise)+' mm'))
      assert.deepEqual([Math.min(...ys),Math.max(...ys)],[rise,H])
    }
    assert.ok(model.fitNotes.some(t=>t.includes('4 scassi da 12 × '+(H-rise)+' mm'+(rise?' a '+rise+' mm da terra':''))))
  }
})
