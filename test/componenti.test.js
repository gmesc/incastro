import test from 'node:test'
import assert from 'node:assert/strict'
import {design,readProject,widthsOf} from '../src/mobile.js'
import {newProject} from './storico.js'
import {assemble,readKitchen} from '../src/cucina.js'
import {photoDraft} from '../src/bozza-foto.js'
import {contentsExample,interiorExample,openerExample,stackedExample} from '../src/esempi-quote.mjs'
import {components,componentFor,componentBoxes,componentEntries} from '../src/componenti.js'
import {matchEntries} from '../src/trova.js'
import {removalDraft} from '../src/rimozione.js'
import {impact,impactHTML} from '../src/impatto.js'
import {evaluate} from '../src/assistente.js'
import {singleUnit,editContext,dimensions,trialDimension} from '../src/quote-modello.js'
import {changePartition} from '../src/interni.js'
import {assignSpace} from '../src/scelta-spazi.js'
import {drawerDefaults} from '../src/ferramenta.js'
import {initialDetail} from '../src/dettagli.js'
import {startRows} from '../src/struttura.js'
import {chooseJointCam,jointChoices} from '../src/giunti-locali.js'
import {setFastening} from '../src/serraggio.js'
import {small} from './eccentrici-locali.mjs'

function context(file,index=0){
  if(file.modules)return editContext({...assemble(file),file},index)
  const model=design(file)
  return editContext({file,units:[singleUnit(file,model)],model})
}
function omit(file,key,index){
  const before=JSON.stringify(file)
  const draft=removalDraft(context(file,index),key)
  assert.equal(JSON.stringify(file),before)
  assert.equal(draft.unit.model.detailIssue,undefined)
  return file.modules?readKitchen(draft.file):readProject(draft.file)
}
const photo=()=>photoDraft({width:1150,height:1490,depth:520,thickness:18,grip:'none',
  finish:'birch',fastening:'domino',fullTop:true,modules:[{x:0,y:0,w:1150,h:1490,clear:[490],fronts:'LR',backs:[1,2]}]})
const bay=(n=0)=>({n,doors:0,levels:[]})
const actual=m=>m.parts.filter(o=>o.detailSource).map(o=>o.xyz[1])
const find=(c,key,id)=>dimensions(c.unit,id,c.options).find(v=>v.key===key)
const tint={mat:'rovere',grain:true,tint:'#12abce'}

test('Bozza MCP · unione mantiene entrambe le ante e ricalcola la schiena a celle',()=>{
  const file=photo()
  const original=structuredClone(file)
  const draft=removalDraft(context(file),'D1')
  const after=readKitchen(draft.file),q=after.modules[0].q
  assert.deepEqual(original,file)
  assert.equal(q.bays.length,1)
  assert.equal(q.bays[0].doors,2)
  assert.deepEqual(q.smartBack.groups[0].cells,['1.1'])
  assert.deepEqual(design(q).parts.filter(o=>o.role==='door').map(o=>[o.id,o.hand]),[['A1.1','sx'],['A1.2','dx']])
  assert.ok(q.finishes['A1.2'])
  assert.ok(!q.finishes['A2.1']&&!q.finishes.D1)
  assert.deepEqual(assemble(after).conflicts,[])
  assert.throws(()=>omit(file,'F1'),/Selezionalo/)
})
test('Bozza MCP · l’asta è un oggetto, toglierla libera le due sedi e lascia intatto il vano accanto',()=>{
  const file=photo(),q=file.modules[0].q
  q.details=[{...initialDetail('rail','V1.1'),y:960}]
  const c=context(file),rows=components(c.unit),rail=rows.find(o=>o.kind==='rail')
  assert.equal(rail.bay,0)
  assert.equal(rail.world.length,1)
  assert.equal(matchEntries(componentEntries(c.source.units),'asta vano 1')[0].componentKey,rail.key)
  assert.equal(componentFor(rows,rail.ids[0]).kind,'rail')
  const draft=removalDraft(c,rail.key)
  assert.equal(draft.unit.q.details,undefined)
  assert.equal(draft.unit.model.parts.filter(o=>o.operations).length,0)
  assert.deepEqual(draft.unit.q.bays,q.bays)
  assert.deepEqual(draft.unit.q.finishes,q.finishes)
  const {delta}=impact(c,draft)
  assert.equal(delta.cuts,2)
  assert.deepEqual(delta.changed.sort(),['M01-D1','M01-F1'])
  assert.equal(delta.sheets,0)
})
test('Le mensole laterali si rimuovono anche in ordine sparso, con le sole staffe corrispondenti',()=>{
  const k=contentsExample(),q=k.modules[0].q
  q.finishes={AC3:tint}
  const c=context(k),rows=components(c.unit)
  assert.equal(c.unit.model.detailIssue,undefined)
  assert.equal(componentFor(rows,'AC2').ids.length,3)
  const rail=rows.find(o=>o.kind==='ceilingRail')
  assert.equal(rail.bay,0)
  assert.equal(componentBoxes(c.source.model,new Set(rail.world)).length,5)
  const ys=actual(c.unit.model)
  const file=omit(k,'AC2')
  const a=file.modules[0].q
  assert.deepEqual(a.details[1].slots,[0,2])
  assert.deepEqual(actual(design(a)),[ys[0],ys[2]])
  assert.deepEqual(a.finishes,{AC2:tint})
  const next=omit(file,'AC1')
  assert.deepEqual(actual(assemble(next).units[0].model),[ys[2]])
  assert.equal(next.modules[0].q.details[1].slots,undefined)
  assert.deepEqual(next.modules[0].q.finishes,{AC1:tint})
  const last=omit(next,'AC1')
  assert.deepEqual(last.modules[0].q.details,[q.details[0]])
  assert.equal(last.modules[0].q.finishes,undefined)
  assert.deepEqual(actual(design(omit(k,'detail:1').modules[0].q)),[])
})
test('Asta, staffe e mensole · si può svuotare un vano senza cambiare schiena e frontali',()=>{
  const file=contentsExample(),q=file.modules[0].q,c=context(file)
  const draft=removalDraft(c,'clear:0')
  assert.equal(draft.affected.length,14)
  const clean=readKitchen(draft.file).modules[0].q
  assert.deepEqual(clean.bays,q.bays)
  assert.equal(clean.back,q.back)
  assert.equal(clean.details,undefined)
  const {delta,after}=impact(c,draft),assembled=assemble(readKitchen(draft.file))
  assert.equal(delta.count,5)
  assert.equal(delta.removed.length,3)
  assert.equal(after.sheets,assembled.layout.sheets.length)
  assert.equal(after.parts,assembled.model.parts.length)
  assert.equal(after.holes,assembled.model.holes.length)
  assert.equal(after.total,null)
})
test('Il formato salva solo passi interi ordinati entro i limiti delle mensole',()=>{
  for(const slots of [[0,2],[0,2,2],[1,2,3],[0,2.4,4],[0,-1,3],[0,5,8],true]){
    const q=contentsExample().modules[0].q
    q.details[1].slots=slots
    assert.throws(()=>readProject(q),/posizioni/)
  }
})
test('Un ripiano in meno preserva quote, carichi, separatore, finitura e riferimento locale',()=>{
  const p={...newProject(),w:830,h:1460,bays:[{...bay(3),loads:[3,0,9],shelfT:[0,19,21],shelfDepth:[232,255,262]}]}
  p.finishes={'R1.2':{...tint,tint:'#eeddff'},'R1.3':tint}
  p.fastenerOverrides={'R1.3|F1':'domino','R1.2|F2':'domino'}
  changePartition(p,0,3,{depth:200})
  const old=design(p).openings[0].ys
  const next=omit(p,'R1.2'),b=next.bays[0]
  assert.deepEqual(b.levels,[old[0],old[2]])
  assert.deepEqual(b.loads,[3,9])
  assert.deepEqual(b.shelfT,[0,21])
  assert.deepEqual(b.shelfDepth,[232,262])
  assert.equal(b.partitions[0].space,2)
  assert.deepEqual(next.finishes,{'R1.2':tint})
  assert.deepEqual(next.fastenerOverrides,{'R1.2|F1':'domino'})
  assert.equal(omit(next,'SV1.3').bays[0].partitions,undefined)
})
test('Rimozione di un ripiano · rimane alla stessa altezza anche l’asta sopra di esso',()=>{
  const p={...newProject(),w:830,h:1460,bays:[bay(2)],details:[{...initialDetail('rail','V1.2'),y:164}]}
  const orig=design(p).detailBays[1].lo
  const q=omit(p,'R1.1'),m=design(q)
  assert.equal(q.details[0].target,'V1.1')
  assert.equal(m.detailBays[0].lo+q.details[0].y,orig+164)
})
test('Due separatori o due frontali distinti proteggono il ripiano che li separa',()=>{
  const p={...newProject(),w:720,bays:[bay(1)]}
  changePartition(p,0,0,{})
  changePartition(p,0,1,{})
  assert.throws(()=>omit(p,'R1.1'),/separatori/)
  delete p.bays[0].partitions
  const next=assignSpace(assignSpace(p,0,0,'double'),0,1,'double')
  assert.throws(()=>omit(next,'R1.1'),/due frontali/)
})
test('Divisorio · conserva la larghezza e i riferimenti di un terzo vano',()=>{
  const p={...newProject(),widths:[320,370],bays:[bay(1),bay(),bay(1)],dividerT:[22,16]}
  p.finishes={'R3.1':tint}
  const widths=widthsOf(p),draft=removalDraft(context(p),'D1')
  assert.deepEqual(widthsOf(draft.file),[712,widths[2]])
  assert.equal(draft.file.bays[1].n,1)
  assert.deepEqual(draft.file.dividerT,[16])
  assert.deepEqual(draft.file.finishes,{'R2.1':tint})
  assert.ok(draft.affected.includes('R1.1'))
})
test('Pila di cassetti · conserva le sponde e la presa del cassetto successivo',()=>{
  const p={...newProject(),w:720,d:550,bays:[{...bay(),drawers:drawerDefaults(),sideHeights:[{space:0,index:2,height:119}]}]}
  p.details=[initialDetail('hole','CF1.2'),initialDetail('hole','CF1.3')]
  const q=omit(p,'box:1.2')
  assert.equal(q.bays[0].drawers.count,2)
  assert.deepEqual(q.bays[0].sideHeights,[{space:0,index:1,height:119}])
  assert.deepEqual(q.details,[initialDetail('hole','CF1.2')])
  const empty=omit(q,'stack:0.0')
  assert.equal(empty.bays[0].drawers,undefined)
  assert.equal(empty.details,undefined)
})
test('Il ripiano passante tra due file libere conserva le altre quote di fila',()=>{
  const p={...newProject(),bays:[bay()]}
  startRows(p,2)
  const q=omit(p,'R1.1')
  assert.equal(q.rows.bands.length,2)
  assert.equal(q.bays.length,2)
  assert.equal(q.rows.levels.length,1)
})
test('Impatto · le cifre per il vano e lo spessore coincidono con l’Assistente e la distinta',()=>{
  for(const [id,key,value,group] of [['R1.1','depth',265,true],['F1','t',22,false]]){
    const file=interiorExample(),c=context(file)
    const draft=trialDimension(c,find(c,key,id),value,group)
    const data=impact(c,draft),estimate=evaluate({q:draft.file})
    assert.equal(data.after.sheets,estimate.sheets)
    assert.equal(data.after.holes,estimate.bores)
    assert.equal(data.after.mortises,estimate.mortises)
    assert.equal(data.after.parts,estimate.parts)
    assert.equal(data.after.total,estimate.cost)
    assert.ok(data.delta.count>=2)
    assert.match(impactHTML(data),/Totali · prima/)
  }
})
test('Spostare un modulo cambia le coordinate assolute, senza inventare forature sui pannelli',()=>{
  const file=stackedExample(),c=context(file)
  const d=trialDimension(c,find(c,'base','Z1'),100)
  const {delta,after}=impact(c,d)
  const actual=assemble(d.file)
  assert.equal(after.sheets,actual.layout.sheets.length)
  assert.equal(after.holes,actual.model.holes.length)
  assert.equal(delta.bores,0)
})
test('Un pannello fuori formato non riceve un costo fittizio',()=>{
  const p={...newProject(),w:5500,bays:[bay()]}
  const c=context(p)
  const draft=trialDimension(c,find(c,'t','F1'),21)
  const data=impact(c,draft)
  assert.equal(data.delta.cost,null)
  assert.ok(data.after.outside.length)
  assert.match(impactHTML(data),/Fuori formato/)
})

test('Bozza MCP · le due aste sul cielo condiviso e le due facce del montante restano indipendenti',()=>{
  const f=photoDraft({width:1182,height:1490,depth:520,thickness:18,grip:'none',
    finish:'birch',fastening:'domino',fullTop:true,modules:[0,582].map(x=>({x,y:0,w:600,h:1490,clear:[],fronts:'-',backs:[]}))})
  const spec=[{id:'ceilingRail',target:'C1',length:475,x:300,diam:25,offset:270,drop:85},{id:'sideShelves',target:'V1.1',length:300,thick:18,depth:280,edge:'right',start:280,step:298,count:2,setback:60}]
  for(const [i,t] of f.modules.entries()){
   t.q.details=structuredClone(spec);t.q.details[1].edge=i?'left':'right'
  }
  const ex=assemble(f)
  const rail=u=>components(u).find(o=>o.kind==='ceilingRail')
  const locate=(scene,i)=>componentBoxes(scene.model,new Set(rail(scene.units[i]).world))
  assert.equal(rail(ex.units[0]).bay,0)
  assert.equal(rail(ex.units[1]).bay,0)
  assert.equal(locate(ex,0).length,5)
  assert.equal(locate(ex,1)[0].xyz[0]-locate(ex,0)[0].xyz[0],582)
  for(const i of [0,1]){
    const c=editContext({...ex,file:f},i)
    const right=components(c.unit).find(o=>o.key==='AC1')
    assert.equal(right.world.length,3)
    const other=locate(ex,1-i)
    const d=removalDraft(c,'clear:0')
    assert.equal(d.result.conflicts.length,0)
    assert.deepEqual(locate(d.result,1-i).map(o=>o.xyz),other.map(o=>o.xyz))
    assert.ok(!rail(d.result.units[i]))
    assert.equal(d.result.shared.find(o=>o.role==='divider').operations.length,2)
    assert.deepEqual(readKitchen(d.file).modules[1-i].q.details,f.modules[1-i].q.details)
    assert.equal(components(d.result.units[1-i]).find(o=>o.key==='AC2').world.length,3)
  }
})

test('Selezione multipla · asta e mensole non contigue senza perdere il passo delle altre',()=>{
  const f=contentsExample()
  const b=f.modules[0].q.bays[0]
  const ctx=context(f)
  for(const keys of [['AC2','detail:0'],['detail:0','AC2']]){
    const next=removalDraft(ctx,keys),q=next.unit.q
    assert.deepEqual(next.notes,[])
    assert.equal(q.details.length,1)
    assert.equal(q.details[0].id,'sideShelves')
    assert.deepEqual(q.details[0].slots,[0,2])
    assert.deepEqual(q.bays[0],b)
    assert.equal(next.affected.length,8)
    assert.deepEqual(readKitchen(next.file).modules[0].q.details,q.details)
    assert.ok(!next.unit.model.detailIssue)
  }
  const one=removalDraft(ctx,['AC3','AC1'])
  assert.deepEqual(actual(one.unit.model),[actual(ctx.unit.model)[1]])
  assert.equal(one.unit.q.details[1].count,1)
  assert.equal(f.modules[0].q.details[1].count,3)
  assert.throws(()=>removalDraft(ctx,['detail:0','AC4']),/stesso vano/)
  assert.throws(()=>removalDraft(ctx,['AC1','AC1']),/distinti/)
  assert.throws(()=>removalDraft(ctx,['AC1','doors:0.0']),/stesso vano/)
})

test('Selezione multipla · rimuovere due ripiani conserva i livelli intermedi e la finitura',()=>{
  const p={...newProject(),w:1100,h:1740,widths:[],bays:[{...bay(4),levels:[250,560,780,1140],
    shelfDepth:[240,220,210,280],loads:[4,7,9,13]}],finishes:{'R1.4':tint}}
  const c=context(p),d=removalDraft(c,['R1.3','R1.1'])
  const q=d.unit.q
  assert.deepEqual(q.bays[0].levels,[560,1140])
  assert.deepEqual(q.bays[0].loads,[7,13])
  assert.deepEqual(q.bays[0].shelfDepth,[220,280])
  assert.deepEqual(q.finishes['R1.2'],tint)
  assert.equal(d.ids.get('R1.4'),'R1.2')
  assert.deepEqual(impact(c,d).delta.removed.sort(),['R1.1','R1.3'])
  const many=context(newProject())
  assert.throws(()=>removalDraft(many,['R1.1','R2.1']),/stesso vano/)
})

test('Scrittoio e piano estraibile · il conflitto nomina entrambi e si può risolvere nella selezione',()=>{
  const q={...newProject(),w:700,h:1500,d:480,bays:[bay(1)],
    details:[initialDetail('hidden','V1.1'),initialDetail('desk','V1.2')]}
  const c=context(q)
  assert.equal(c.unit.model.detailIssue,undefined)
  assert.throws(()=>removalDraft(c,'R1.1'),/V1\.1.*Scrittoio regolabile.*Piano nascosto.*stesso spazio/)
  for(const [i,keep] of ['desk','hidden'].entries()){
    const after=omit(q,['R1.1','detail:'+i])
    assert.deepEqual(after.details,[initialDetail(keep,'V1.1')])
  }
})

test('Eccentrico locale · dopo la rimozione segue il ripiano anche se cambia il suo codice',()=>{
  let q={...newProject(),fixed:true}
  setFastening(q,'cam34')
  const item=jointChoices(q,design(q)).find(r=>r.edge==='R1.2'&&r.face==='F1')
  q=chooseJointCam(q,item,small)
  const draft=omit(q,'R1.1')
  assert.deepEqual(draft.fastenerOverrides['R1.1|F1'],q.fastenerOverrides['R1.2|F1'])
  const custom=jointChoices(draft,design(draft)).filter(o=>o.custom)
  assert.equal(custom.length,1)
  assert.equal(custom[0].kit.cam.diameter,12)
  assert.ok(!omit(q,'R1.2').fastenerOverrides)
})

test('Impatto · distingue i fori tondi dei connettori dalle sedi asolate, anche se il numero di pannelli resta uguale',()=>{
  for(const type of ['cam34','d8']){
    const q={...newProject(),fixed:true}
    setFastening(q,type)
    const c=context(q),d=trialDimension(c,find(c,'depth','R1.1'),265,true)
    const data=impact(c,d),html=impactHTML(data)
    for(const [summary,unit] of [[data.before,c.unit],[data.after,d.unit]]){
      const holes=unit.model.connectors.pockets
      assert.equal(summary.jointBores,holes.filter(h=>h.round).length)
      assert.equal(summary.slots,holes.filter(h=>!h.round).length)
      assert.equal(summary.holes,unit.model.holes.length)
    }
    assert.equal(data.before.parts,data.after.parts)
    assert.ok(data.delta.bores>0)
    assert.match(html,/Fori dei giunti/)
    assert.equal(/Asole dei giunti/.test(html),type==='d8')
    assert.equal(data.delta.slots>0,type==='d8')
  }
})

test('Impatto · un inserto senza prezzo rimane segnalato anche dopo averlo tolto nella prova',()=>{
  const c=context(openerExample()),d=removalDraft(c,'detail:0')
  const data=impact(c,d)
  assert.equal(data.delta.bores,1)
  assert.equal(data.before.holes-data.after.holes,1)
  assert.match(impactHTML(data),/articoli senza prezzo esclusi dalla stima/)
})
