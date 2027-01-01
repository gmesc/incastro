import {test} from 'node:test'
import assert from 'node:assert/strict'
import {design,validate} from '../src/mobile.js'
import {newProject} from './storico.js'
import {changeSupport,supportOf,freeBackGroove,dropLostChoices,rearNote,coverBases,rowSupportIssue,groupNotes} from '../src/appoggio-terra.js'
import {plinthDefaults,plinthSummary,fitSupports,supportRange,setPlinth,setSupport} from '../src/rinforzi.js'
import {previewContext} from '../src/strumenti.js'
import {readKitchen,assemble,newKitchen,generateModule} from '../src/cucina.js'
import {defaultCover,readCover} from '../src/composizione.js'
import {floorRowIssue,seatSize,seatPreview} from '../src/zoccolo-comune.js'
import {editFile,arrangeModules} from '../src/percorso-composizione.js'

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

test('Scasso del coprizoccolo · con rientri frontali diversi il passo mostra la misura del modello',()=>{
  const k=row(3)
  for(const [i,front] of [60,30,40].entries())Object.assign(k.modules[i].q,{floorSides:true,plinth:{...plinthDefaults(),front}})
  k.cover=defaultCover('front')
  const file=readKitchen(k),{model}=assemble(file)
  const shown=seatPreview(file.cover,file.modules.map(a=>a.q))
  // Decide la traversa frontale più avanzata, non la prima base.
  assert.deepEqual(shown,{depth:30,rise:0,height:file.modules[0].q.base})
  assert.ok(model.fitNotes.some(t=>t.includes('4 scassi da '+shown.depth+' × '+shown.height+' mm')))
  for(const o of model.parts)for(const op of o.operations||[])if(op.id==='plinthSeat')assert.match(op.note,/profondità 30 mm/)
  assert.equal(seatPreview({...file.cover,align:'flush'},file.modules.map(a=>a.q)).depth,file.cover.t)
})

test('Cambio di appoggio · le scelte per giunto rimaste senza giunto si tolgono e il pannello dice quante',()=>{
  const moved=v=>Object.fromEntries(['Z1|F1','Z1|F2','Z2|F1','Z2|F2'].map(k=>[k,v()]))
  const q=validate({...newProject(),fastening:'cam34',base:80,floorSides:true,
    fastenerOverrides:{...moved(()=>[{key:'cam34',at:null,wood:[51]}]),'Z9|F1':'domino'}})
  const before=design(q)
  // Una scelta già orfana prima del cambio resta segnalata: non è questo cambio a toglierla.
  assert.deepEqual(before.connectors.missing.map(o=>o.ref),['Z9|F1'])
  changeSupport(q,'plinth')
  assert.equal(design(validate(copy(q))).connectors.missing.filter(o=>o.orphan).length,5)
  assert.equal(dropLostChoices(q,before,previewContext,'plinth'),'Tolte 4 scelte per singolo giunto: con «Zoccolo» quei giunti non esistono più')
  assert.deepEqual(q.fastenerOverrides,{'Z9|F1':'domino'})
  assert.deepEqual(design(validate(q)).connectors.missing.map(o=>o.ref),['Z9|F1'])
  // Nulla da togliere: nessuna riga, file intatto.
  const still=validate({...newProject(),fastening:'cam34',base:80}),same=copy(still)
  changeSupport(still,'sides')
  assert.equal(dropLostChoices(still,design(same),previewContext,'sides'),'')
  const one=validate({...newProject(),fastening:'cam34',base:80,floorSides:true,fastenerOverrides:{'Z1|F1':[{key:'cam34',at:null,wood:[51]}]}})
  const was=design(one)
  changeSupport(one,'plinth')
  assert.equal(dropLostChoices(one,was,previewContext,'plinth'),'Tolta 1 scelta per singolo giunto: con «Zoccolo» quel giunto non esiste più')
  assert.equal(one.fastenerOverrides,undefined)
})

test('Andata e ritorno · la traversa posteriore arretrata per i fianchi a terra torna alla quota di prima, e il pannello lo dice',()=>{
  const turn=(plinth,back)=>{
    const q=validate({...newProject(),backMode:'groove',plinth:{...plinthDefaults(),...plinth}}),start=copy(q)
    changeSupport(q,'sides')
    const [o]=freeBackGroove(q,[0],previewContext)
    assert.deepEqual(q.plinth.rearBefore,{field:o.field,to:o.to,...(o.from===undefined?{}:{from:o.from})})
    // Il ricordo è un campo facoltativo del file: si salva e si rilegge.
    const saved=validate(copy(q))
    assert.deepEqual(saved.plinth.rearBefore,q.plinth.rearBefore)
    assert.deepEqual(changeSupport(saved,'plinth'),[back])
    assert.deepEqual(validate(saved),start)
  }
  turn({rear:5},'Traversa posteriore riportata a 5 mm dal retro')
  turn({mode:'flush'},'Traversa posteriore riportata a filo del retro')
  // Una quota scelta a mano nel frattempo resta: il ricordo si toglie senza righe.
  const q=validate({...newProject(),backMode:'groove',plinth:{...plinthDefaults(),rear:5}})
  changeSupport(q,'sides')
  freeBackGroove(q,[0],previewContext)
  setPlinth(q,'rear',30)
  assert.equal(q.plinth.rearBefore,undefined)
  assert.deepEqual(changeSupport(q,'plinth'),[])
  assert.equal(q.plinth.rear,30)
  // Senza arretramento non c'è nulla da ricordare.
  const plain=validate({...newProject(),floorSides:true})
  freeBackGroove(plain,[0],previewContext)
  assert.equal(plain.plinth?.rearBefore,undefined)
  assert.throws(()=>validate({...newProject(),plinth:{...plinthDefaults(),rearBefore:{field:'left',to:10}}}),/zoccolo non valida/)
})

test('Ritorno allo zoccolo · i traversi che non entrano nel telaio si tolgono con la causa giusta',()=>{
  const base={...newProject(),w:400,floorSides:true},r=supportRange(base)
  const centers=Array.from({length:Math.floor(r.room/base.t)},(_,i)=>r.min+i*base.t)
  const q=validate({...base,supports:{mode:'manual',count:1,centers}})
  // Tra i fianchi lo spazio c'era: è il telaio dello zoccolo, più stretto, a non ospitarli.
  assert.ok(supportRange({...q,floorSides:false}).room<r.room)
  assert.deepEqual(changeSupport(q,'plinth'),['Traversi di rinforzo tolti: nel telaio dello zoccolo non c’è spazio per tutti'])
  assert.equal(q.supports.mode,'none')
})

test('Fila a fianchi a terra con coprizoccolo · la base aggiunta nasce con i fianchi a terra e la fascia passa',()=>{
  const floorRow=()=>{const k=row(2);k.cover=defaultCover('front');for(const a of k.modules)a.q.floorSides=true;return readKitchen(k)}
  for(const type of ['base','drawers','sink','tall']){
    const f=copy(floorRow())
    assert.deepEqual(arrangeModules(f,0,'addModule',type).index,2,type)
    const k=readKitchen(f),r=assemble(k)
    assert.deepEqual(k.modules.map(a=>!!a.q.floorSides),[true,true,true],type)
    assert.deepEqual(r.conflicts,[],type)
    assert.equal(r.covers.length,1,type)
  }
  // Un pensile non c'entra con la fila; il cambio di tipo di una base la tiene a terra.
  const wall=copy(floorRow())
  arrangeModules(wall,0,'addModule','wall')
  assert.equal(wall.modules[2].q.floorSides,false)
  assert.equal(assemble(readKitchen(wall)).covers.length,1)
  const f=copy(floorRow()),next=editFile(f,1,'module.type','drawers',{ctx:{...assemble(f),file:f}})
  assert.deepEqual(readKitchen(next).modules.map(a=>[a.type,!!a.q.floorSides]),[['base',true],['drawers',true]])
  // Sullo zoccolo, o senza coprizoccolo, il modulo nuovo nasce come prima.
  const plinth=row(2);plinth.cover=defaultCover('front')
  arrangeModules(plinth,0,'addModule','base')
  assert.equal(plinth.modules[2].q.floorSides,false)
  const free=row(2);for(const a of free.modules)a.q.floorSides=true
  arrangeModules(free,0,'addModule','base')
  assert.equal(free.modules[2].q.floorSides,false)
})

test('Fila a fianchi a terra con coprizoccolo · il rifiuto di un’aggiunta parla del modulo da aggiungere, con le misure vere',()=>{
  const floorRow=()=>{const k=row(2);k.cover=defaultCover('front');for(const a of k.modules)a.q.floorSides=true;return readKitchen(k)}
  const way=' Riporta le basi sullo zoccolo o togli il coprizoccolo, poi aggiungilo.'
  const refused=(type,f=floorRow())=>{
    const before=copy(f)
    let text=''
    try{arrangeModules(f,0,'addModule',type)}catch(e){text=e.message}
    // Nulla si adegua di nascosto e il file resta com'era.
    assert.deepEqual(f,before,type)
    assert.doesNotMatch(text,/M0\d/,type)
    return text
  }
  const deep=generateModule('base',newProject()).q.d
  for(const type of ['oven','fridge','tower']){
    const d=generateModule(type,newProject()).q.d
    assert.notEqual(d,deep)
    assert.equal(refused(type),'Il modulo da aggiungere è profondo '+d+' mm, la fila '+deep+' mm.'+way,type)
  }
  for(const type of ['base80','tall200','tall220']){
    const q=generateModule(type,newProject()).q
    assert.equal(refused(type),'Il modulo da aggiungere è profondo '+q.d+' mm, la fila '+deep+' mm; ha l’appoggio alto '+q.base+' mm, la fila 120 mm.'+way,type)
  }
  assert.equal(refused('dishwasher'),'Il modulo da aggiungere è un vano lavastoviglie senza fianchi: il coprizoccolo tra i fianchi a terra non può attraversarlo.'+way)
  // La fila staccata dal muro: conta anche la distanza dal retro.
  const out=floorRow()
  for(const a of out.modules)a.out=40
  assert.equal(refused('base',readKitchen(out)),'Il modulo da aggiungere dista dal retro 0 mm, la fila 40 mm.'+way)
  // La via indicata funziona: sullo zoccolo, o senza coprizoccolo, il modulo si aggiunge.
  for(const free of [k=>{for(const a of k.modules)a.q.floorSides=false},k=>{delete k.cover}]){
    const k=floorRow()
    free(k)
    assert.equal(arrangeModules(k,0,'addModule','oven').index,2)
    assert.deepEqual(assemble(readKitchen(k)).conflicts,[])
  }
})

test('Traversi di rinforzo · tolti al ritorno sullo zoccolo, tornano con i fianchi a terra se i centri valgono ancora',()=>{
  const base={...newProject(),w:400,floorSides:true},r=supportRange(base)
  const centers=Array.from({length:Math.floor(r.room/base.t)},(_,i)=>r.min+i*base.t)
  const start=validate({...base,supports:{mode:'manual',count:1,centers}})
  const q=copy(start)
  changeSupport(q,'plinth')
  // Il ricordo è un campo facoltativo del file: si salva e si rilegge.
  const saved=validate(copy(q))
  assert.deepEqual([saved.supports.mode,saved.supports.modeBefore,saved.supports.centers],['none','manual',centers])
  assert.deepEqual(changeSupport(saved,'sides'),['Traversi di rinforzo ripristinati'])
  assert.deepEqual(validate(saved),start)
  // Se nel frattempo i centri non entrano più, restano tolti e il passo lo dice.
  const narrow=validate(copy(q))
  narrow.supports.centers[0]=1
  assert.deepEqual(changeSupport(narrow,'sides'),['Traversi di rinforzo ancora tolti: i centri di prima non entrano più tra i fianchi'])
  assert.equal(validate(narrow).supports.mode,'none')
  // Una scelta fatta a mano sostituisce il ricordo: al ritorno nessuna riga.
  const chosen=validate(copy(q))
  setSupport(chosen,'mode','auto')
  assert.equal(chosen.supports.modeBefore,undefined)
  setSupport(chosen,'mode','none')
  assert.deepEqual(changeSupport(chosen,'sides'),[])
  assert.equal(chosen.supports.mode,'none')
  // I file senza il ricordo restano quelli di prima; un valore sconosciuto è rifiutato.
  assert.equal(validate(newProject()).supports?.modeBefore,undefined)
  assert.throws(()=>validate({...newProject(),supports:{mode:'none',count:1,centers:[],modeBefore:'auto'}}),/traversi di rinforzo non valida/)
})
