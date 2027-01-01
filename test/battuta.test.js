import test from 'node:test'
import assert from 'node:assert/strict'
import {design,readProject,round} from '../src/mobile.js'
import {newProject} from './storico.js'
import {frontDefaults} from '../src/posa.js'
import {arrangeDoors,doorPair} from '../src/battuta.js'
import {removalDraft} from '../src/rimozione.js'
import {singleUnit,dimensions,editDimension,dimensionSpan} from '../src/quote-modello.js'
import {changePartition} from '../src/interni.js'

const bay=hand=>({doors:1,n:0,levels:[],hand,fronts:{...frontDefaults(),door:'inset',hingeGap:hand==='sx'?3:0}})
const single=()=>({...newProject(),w:1000,h:1275,d:500,t:18,base:0,gap:2,bays:[bay('sx'),bay('dx')]})
const reopen=p=>readProject(JSON.parse(JSON.stringify(p)))
const face=(m,id)=>m.parts.find(o=>o.id===id)
const doors=m=>m.parts.filter(o=>o.role==='door').map(o=>[o.xyz[0],o.size[0]])
const join=(p=single())=>arrangeDoors(p,0,{linked:true,uniform:true,gap:2})

test('Ante contigue · la fuga è unica, D1 arretra e il JSON conserva la battuta',()=>{
  const p=single(),old=design(p),before=structuredClone(p)
  assert.deepEqual(doors(old),[[21,468],[511,469]])
  assert.equal(doorPair(p,1).index,0)
  const q=join(p),m=design(reopen(q))
  assert.deepEqual(p,before)
  assert.deepEqual(doors(m),[[20,479],[501,479]])
  assert.deepEqual(m.openings,old.openings)
  const d=face(m,'D1')
  assert.equal(d.size[2],d.maxDepth)
  assert.equal(round(d.xyz[2]+d.size[2]),-18)
  assert.equal(d.b,d.size[2])
  assert.equal(face(design({...q,frontT:22}),'D1').size[2],round(d.size[2]-4))
  assert.throws(()=>design({...q,dividerDepth:[d.maxDepth+1]}),/D1/)
  assert.throws(()=>arrangeDoors(p,0,{linked:true,gap:2,offset:9}),/divisore/i)
  assert.throws(()=>reopen({...q,bays:[{...q.bays[0],meeting:{gap:'2',offset:0}},q.bays[1]]}))
  const split=arrangeDoors(q,1,{linked:false})
  assert.deepEqual(doors(design(split)),[[20,469],[511,469]])
  assert.equal(face(design(split),'D1').b,face(old,'D1').b)
})
test('Quote sulle due ante · il lato cerniere resta fermo e la vicina compensa',()=>{
  for(const [id,value] of [['A1.1',482],['A2.1',476]]){
    const p=join(),m=design(p),u=singleUnit(p,m),d=dimensions(u,id).find(d=>d.key==='doorWidth')
    const {start,end}=dimensionSpan(u,m,d)
    assert.equal(start[0],id==='A1.1'?20:980)
    assert.equal(end[0],id==='A1.1'?499:501)
    const q=editDimension(u,d,value)
    assert.deepEqual(doors(design(reopen(q))),[[20,482],[504,476]])
    assert.throws(()=>editDimension(u,d,500))
  }
})
test('Vano unico · la larghezza dei due battenti non sposta il separatore o i ripiani montati su di esso',()=>{
  const p=single()
  p.bays=[{...bay('sx'),doors:2}]
  delete p.bays[0].hand
  changePartition(p,0,0,{depth:450})
  p.details=[{id:'sideShelves',target:'V1.1',length:470,thick:18,depth:280,edge:'partitionLeft',start:280,step:298,count:3,setback:60}]
  const q=arrangeDoors(p,0,{uniform:true,gap:2,offset:20})
  const m=design(reopen(q))
  assert.equal(m.detailIssue,undefined)
  assert.deepEqual(doors(m),[[20,499],[521,459]])
  assert.equal(face(m,'SV1.1').xyz[0],491)
  assert.equal(face(m,'AC3').xyz[0],21)
  assert.equal(face(m,'SV1.1').operations.filter(o=>o.accessory).length,3)
})

test('Da due vani a uno · la conversione conserva ferramenta, lati di appoggio, finiture e posizione del divisore',()=>{
  const p=single()
  p.widths=[475]
  p.details=[{id:'sideShelves',target:'V1.1',length:465,thick:18,depth:280,edge:'right',start:280,step:298,count:3,setback:60}]
  p.finishes={'A2.1':{mat:'betulla',grain:true,tint:'#446688'}}
  const a=design(p),before=structuredClone(p)
  const q=arrangeDoors(p,1,{inside:true,uniform:true,gap:2})
  assert.equal(q.bays.length,1)
  assert.equal(q.bays[0].doors,2)
  assert.equal(q.details[0].edge,'partitionLeft')
  assert.deepEqual(q.finishes['A1.2'],p.finishes['A2.1'])
  assert.throws(()=>changePartition(q,0,0,null),/sostiene ripiani/)
  assert.deepEqual(p,before)
  const m=design(reopen(q))
  assert.equal(m.detailIssue,undefined)
  assert.deepEqual(face(m,'AC2').xyz,face(a,'AC2').xyz)
  assert.equal(face(m,'SV1.1').xyz[0],face(a,'D1').xyz[0])
  assert.deepEqual(doors(m),doors(design(join(p))))
  const b=single()
  b.bays[1].n=1
  assert.throws(()=>arrangeDoors(b,0,{inside:true,uniform:true,gap:2}),/vano unico/)
})

test('Il divisore segue il modulo, la rimozione di un battente ripristina la profondità e non lascia collegamenti',()=>{
  const q=join(),p={...q,w:1100,gap:3,dividerT:[20]},m=design(p)
  assert.deepEqual(doors(m),[[21,527.5],[551.5,527.5]])
  const u=singleUnit(p,m),d=dimensions(u,'A1.1').find(v=>v.key==='doorWidth')
  assert.equal(d.partner,'A2.1')
  const result=removalDraft({unit:u},'doors:1.0')
  assert.equal(result.file.bays[0].meeting,undefined)
  const wall=face(result.unit.model,'D1')
  assert.equal(wall.xyz[2]+wall.size[2],0)
  assert.deepEqual(doors(design(reopen(result.file))),[[21,516]])
})

test('Un divisore con ripiani collegati può essere rimosso da Componenti insieme ai suoi appoggi',()=>{
  const p=single()
  p.details=[{id:'sideShelves',target:'V2.1',length:390,thick:18,depth:280,edge:'left',start:280,step:298,count:2,setback:60}]
  const q=arrangeDoors(p,0,{inside:true,uniform:true,gap:2})
  assert.equal(q.details[0].edge,'partitionRight')
  const m=design(q)
  assert.equal(face(m,'AC1').xyz[0],509)
  const draft=removalDraft({unit:singleUnit(q,m)},'SV1.1')
  assert.ok(!draft.file.details&&!draft.file.bays[0].partitions)
  assert.equal(draft.unit.model.detailIssue,undefined)
  assert.deepEqual(doors(draft.unit.model),doors(m))
})

test('Ante sovrapposte · verifica del vano finale con origine reale e rifiuto delle larghezze negative',()=>{
  const p=single()
  p.bays[1]={doors:2,n:0,levels:[]}
  const q=arrangeDoors(p,1,{gap:3,offset:10})
  const m=design(reopen(q)),a=face(m,'A2.1'),b=face(m,'A2.2')
  assert.equal(round(a.size[0]-b.size[0]),20)
  assert.equal(round(b.xyz[0]-a.xyz[0]-a.size[0]),3)
  assert.throws(()=>arrangeDoors(q,1,{offset:300}),/larghezza/)
})
