import {test} from 'node:test'
import assert from 'node:assert/strict'
import {design,readProject,round,stockOf} from '../src/mobile.js'
import {newProject} from './storico.js'
import {supportDefaults,supportCenters,supportFields,setSupport} from '../src/rinforzi.js'
import {loadPath,supportNotes} from '../src/appoggi.js'
import {compare} from '../src/assistente.js'
import {plan} from '../src/tagli.js'
import {drawingBook} from '../src/tavole.js'
import {exportOBJ} from '../src/scambio.js'
import {readReference} from '../src/riferimento.js'
import {recognize} from '../src/riconoscimento.js'
import {newKitchen,generateModule,configure,readKitchen,assemble,batchDrawings,kitchenRows} from '../src/cucina.js'
import {setHanging} from '../src/sospensioni.js'

const project=(mode,patch={})=>({...newProject(),supports:{...supportDefaults(),mode},...patch})
const members=m=>m.parts.filter(o=>o.support)
const get=(m,id)=>m.parts.find(o=>o.id===id)
const end=(piece,k)=>round(piece.xyz[k]+piece.size[k])

test('Supporti equidistanti · tagli e tavole per zoccolo separato e fianchi a pavimento',()=>{
  for(const floorSides of [false,true])for(const backMode of ['applied','groove']){
    const p=project('uniform',{floorSides,backMode,t:18.7,base:84.2,w:1273.5})
    p.supports.count=3
    const m=design(p),list=members(m)
    assert.deepEqual(list.map(o=>o.id),['Z5','Z6','Z7'])
    assert.equal(m.parts.filter(o=>o.role==='base').length,floorSides?5:7)
    let left=end(get(m,floorSides?'F1':'Z3'),0)
    const gaps=[]
    for(const o of list){
      assert.deepEqual([o.kind,o.role,o.xyz[1]],['T','base',0])
      assert.deepEqual([o.a,o.b,o.t],[round(m.D-60-2*p.t),p.base,p.t])
      assert.deepEqual(o.size,[p.t,p.base,o.a])
      assert.equal(o.xyz[2],end(get(m,'Z2'),2))
      assert.equal(end(o,2),get(m,'Z1').xyz[2])
      assert.equal(end(o,1),get(m,'B1').xyz[1])
      assert.equal(round(o.xyz[0]+o.t/2),o.centerX)
      gaps.push(o.xyz[0]-left)
      left=end(o,0)
    }
    gaps.push(get(m,floorSides?'F2':'Z4').xyz[0]-left)
    assert.ok(Math.max(...gaps)-Math.min(...gaps)<.002)
    const layout=plan(m.parts,stockOf(p)),pages=drawingBook(p,m)
    for(const o of list){
      assert.equal(layout.sheets.flatMap(s=>s.items).filter(x=>x.id===o.id).length,1)
      assert.ok(pages.some(page=>page.piece.id===o.id))
    }
    assert.deepEqual(design(readProject(p)).parts,m.parts)
  }
})

test('Supporti sotto i divisori · seguono il progetto e restano assenti senza divisori',()=>{
  const p=project('dividers',{widths:[280,391.2],t:18.7})
  for(const widths of [p.widths,[],[400,270]]){
    p.widths=widths
    const m=design(p),list=members(m)
    assert.equal(list.length,2)
    assert.deepEqual(list.map(o=>o.xyz[0]),[get(m,'D1').xyz[0],get(m,'D2').xyz[0]])
    const path=loadPath(p,m)
    assert.deepEqual(path.braces.aligned,['D1','D2'])
    assert.deepEqual(path.braces.other,[])
    assert.match(supportNotes(p,path),/Assi allineati con D1, D2/)
  }
  const one={...newProject(4),base:80,supports:p.supports}
  assert.deepEqual(members(design(one)),[])
  const off={...p,base:0}
  assert.deepEqual(design(off).parts.filter(o=>o.role==='base'),[])
  assert.deepEqual(supportCenters(off),[])
})

test('Supporti manuali · quote in mm, riferimenti e controlli geometrici',()=>{
  const p=project('uniform')
  setSupport(p,'count','3')
  const fromAuto=supportCenters(p)
  setSupport(p,'mode','manual')
  assert.deepEqual(supportCenters(p),fromAuto)
  setSupport(p,'centers','120,5 390; 900.25')
  assert.deepEqual(supportCenters(p),[120.5,390,900.25])
  const m=design(p),path=loadPath(p,m)
  assert.deepEqual(path.braces,{count:3,area:12000,maxGap:490.25,aligned:['D1'],other:['D2']})
  const q=readProject(p)
  p.supports.centers[0]=180
  assert.equal(q.supports.centers[0],120.5)
  const ui={select:k=>k,field:k=>k}
  const html=supportFields(q,ui,'k.')
  assert.match(html,/k\.supports\.mode/)
  assert.match(html,/data-field="k\.supports\.centers" value="120,5 390 900,25"/)
  assert.doesNotMatch(html,/NaN|undefined/)
  for(const raw of ['','250 249','180 190','centro','49','1111','120 120']){
    setSupport(p,'centers',raw)
    assert.throws(()=>design(p))
  }
  setSupport(p,'centers','30 1130')
  assert.throws(()=>design(p),/fuori dallo zoccolo/)
  p.floorSides=true
  assert.deepEqual(members(design(p)).map(o=>o.centerX),[30,1130])
})

test('Supporti · profili non validi o troppo ingombranti vengono rifiutati',()=>{
  const p=project('uniform')
  for(const patch of [{mode:'errore'},{count:-1},{count:25},{count:2.5},{centers:[null]}])
    assert.throws(()=>readProject({...p,supports:{...p.supports,...patch}}))
  const shallow=project('uniform',{d:125,floorSides:true})
  assert.throws(()=>design(shallow),/40 mm liberi/)
  shallow.supports.mode='none'
  assert.deepEqual(members(design(shallow)),[])
  const small={...newProject(4),base:60,w:260,supports:{mode:'uniform',count:10,centers:[]}}
  assert.throws(()=>design(small),/Spazio insufficiente/)
})

test('Supporti · il confronto include pezzi e tempi, senza modificare la flessione dei ripiani',()=>{
  const p=project('dividers',{floorSides:true})
  Object.assign(p.estimate,{split:true,saws:false,thickness:false,backs:false,fits:false})
  const m=compare(p),empty=compare({...p,supports:supportDefaults()})
  assert.equal(m.current.supportCount,2)
  assert.equal(m.rows.find(q=>q.split).supportCount,3)
  assert.equal(m.current.parts,empty.current.parts+2)
  assert.equal(m.current.time.assembly,empty.current.time.assembly+2*p.estimate.assembly)
  assert.equal(m.current.sag,empty.current.sag)
  assert.equal(m.current.support.total,empty.current.support.total)
})

test('Cucina · riferimenti locali per modulo, globali per modello, tagli e tavole',()=>{
  const k=newKitchen()
  k.modules=[
    configure(k.modules[0],{w:800,bays:3,supports:{...supportDefaults(),mode:'dividers'}}),
    configure(generateModule('drawers'),{space:25,floorSides:true,supports:{mode:'manual',count:1,centers:[80.5,463]}}),
    configure(generateModule('wall'),{supports:{...supportDefaults(),mode:'uniform'}})]
  const copy=readKitchen(JSON.parse(JSON.stringify(k)))
  assert.deepEqual(copy,k)
  const result=assemble(copy),pieces=members(result.model),pages=batchDrawings(result),rows=kitchenRows(result)
  assert.deepEqual(pieces.map(o=>o.id),['M01-Z5','M01-Z6','M02-Z5','M02-Z6'])
  assert.deepEqual(pieces.slice(2).map(o=>o.centerX),[905.5,1288])
  assert.deepEqual(members(result.units[1].model).map(o=>o.centerX),[80.5,463])
  assert.equal(members(result.units[2].model).length,0)
  for(const o of pieces){
    assert.equal(round(o.xyz[0]+o.t/2),o.centerX)
    assert.equal(result.layout.sheets.flatMap(s=>s.items).filter(a=>a.id===o.id).length,1)
    assert.equal(rows.filter(row=>row[0]===o.id).length,1)
    assert.ok(pages.some(page=>page.piece.id===o.id))
  }
  assert.throws(()=>configure(k.modules[1],{w:450}),/fuori dallo zoccolo/)
  const disabled=configure(k.modules[1],{base:0})
  assert.equal(members(design(disabled.q)).length,0)
  assert.deepEqual(supportCenters(configure(disabled,{base:80}).q),[80.5,463])
})

test('Supporti · ricostruzione OBJ senza nomi né valori ereditati dal mobile aperto',async()=>{
  const source=project('uniform')
  source.supports.count=4
  for(const floorSides of [false,true])for(const mode of ['none','manual','dividers','uniform']){
    const p=project(mode,{floorSides,backMode:'groove',t:18.7})
    p.supports.count=2
    if(mode==='manual')p.supports.centers=[125.4,321,780]
    const m=design(p),obj=exportOBJ(m).replace(/^o .+$/gm,'')
    const r=recognize(await readReference(new File([obj],'campione.obj')),{},source)
    assert.ok(r.project,r.reason)
    assert.equal(r.collisions,0)
    assert.deepEqual(design(r.project).parts,m.parts)
  }
})

test('Sospensione senza zoccolo · confronto con schiena in cava, prezzo del kit e tempi di smusso',()=>{
  for(const mode of ['cleat','rail']){
    const p=project('uniform',{base:0})
    setHanging(p,'mode',mode)
    p.hanging.kitPrice=53.55
    Object.assign(p.estimate,{backs:true,extras:8.25,saws:true,thickness:false,fits:false,split:false})
    const {rows}=compare(p)
    assert.equal(rows.length,3)
    for(const o of rows){
      assert.equal(o.supportCount,0)
      assert.equal(o.support.mount,mode)
      assert.equal(o.q.backMode,'groove')
      assert.equal(o.prices.extras,mode==='rail'?61.8:8.25)
      assert.match(supportNotes(p,o.support),/Mobile sospeso/)
      assert.ok(o.notes.some(n=>n.alert&&/antisgancio/.test(n.body)))
      const bevel=o.tools.find(x=>x.unit==='smussi')
      if(mode==='rail')assert.equal(bevel,undefined)
      else{
        assert.equal(bevel.count,2)
        assert.equal(bevel.minutes,2*p.estimate[o.q.stock.saw==='dewalt'?'dewalt':'tsc'])
      }
    }
  }
})
