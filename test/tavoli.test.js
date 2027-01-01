import {test} from 'node:test'
import assert from 'node:assert/strict'
import {catalogues} from '../scripts/catalogues.mjs'
import {readShop,shopLibrary,itemOf} from '../src/shop-dati.js'
import {usage,purchases,assess,associate,orderQty} from '../src/shop-progetto.js'
import {tableId} from '../src/famiglie.js'
import {tableProject,design,readProject} from '../src/mobile.js'
import {newProject} from './storico.js'
import {sample3D} from '../src/shop3d.js'
import {previewContext} from '../src/strumenti.js'
import {drawingBook,pageSVG} from '../src/tavole.js'
import {book} from '../src/stampa.js'
const stock=await catalogues(),items=readShop(stock).filter(a=>a.id.startsWith('incastro-tavolo-'))

test('Shop · quattro categorie e campioni per la ferramenta dei tavoli',()=>{
  assert.equal(items.length,8)
  assert.deepEqual([...new Set(items.map(o=>o.kind))].sort(),['frameFix','plankJoin','tableFoot','topFix'])
  for(const item of items){
    assert.equal(item.cost,null)
    const scene=sample3D(item)
    assert.ok(scene.children.length)
    assert.ok(!assess(item,newProject(),design(newProject())).ok)
  }
  const storage=new Map([['incastro.shop.v1','[]'],['incastro.shop.v1.cucina-officina-1','1'],['incastro.shop.v1.fissaggi-2','1'],['incastro.shop.v1.aperture-1','1'],['incastro.shop.v1.minifix-1','1']])
  const memory={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}
  const loaded=shopLibrary(stock,memory)
  assert.equal(loaded.rows.length,8)
  assert.equal(shopLibrary(stock,memory).rows.length,8)
})
test('Acquisti · fabbisogno in pezzi e abbinamento senza doppioni',()=>{
  const p=tableProject(newProject())
  p.table.top='solid';p.table.feet=true;p.table.fixing='otto'
  const {model:m,layout}=previewContext(p)
  const order=purchases(p,layout)
  assert.equal(order.list.length,4)
  for(const part of m.tableHardware){
    const item=items.find(a=>a.id===part.id)
    assert.ok(assess(item,p,m).ok)
    assert.equal(usage(p,m,items).get(part.id)[0].qty,part.qty)
    assert.equal(order.list.find(a=>a.id===part.id).qty,part.qty)
    assert.equal(orderQty(item,p,m,'mobile'),part.qty)
  }
  assert.equal(order.unknown,4)
  const real=itemOf({tipo_shop:'topFix',id:'test-fix',nome_modello:'Fissaggio di prova',prezzo:{con_iva_chf:1,unita_vendita:'1 pezzo'}})
  const q=readProject(associate(p,real,6,'mobile'))
  const next=purchases(q,layout)
  assert.equal(next.list.length,4)
  assert.ok(!next.list.some(o=>o.id===tableId('otto')))
  assert.equal(next.total,6)
})
test('Piano smussato · tavola delle sezioni, dati di stampa e fabbisogno',()=>{
  const p=tableProject(newProject())
  p.mitres=['P:fronte','P:retro','P:sx','P:dx']
  const {model:m,layout}=previewContext(p)
  const sheet=drawingBook(p,m,'milled').find(o=>o.angled)
  const svg=pageSVG(sheet)
  for(const v of ['45°','fronte','retro','sinistra','destra','1544','794'])assert.ok(svg.includes(v))
  assert.doesNotMatch(svg,/NaN|undefined/)
  const printed=book(p,m,layout)
  assert.match(printed,/Coste a 45°/)
  assert.match(printed,/Ferramenta del tavolo/)
  assert.doesNotMatch(printed,/undefined|NaN|Livelli dei ripiani dal basso/)
})
test('Massello · essenza del piano indipendente da MDF, vena obbligatoria e vincoli sulle finiture',async()=>{
  const {setFinish}=await import('../src/finiture.js')
  const {fitsBoard,proposeBoard}=await import('../src/shop-progetto.js')
  const p=tableProject(newProject())
  p.mat='mdf';p.mdfTint='#333333';p.grain=false
  p.table.top='solid';p.table.wood='noce'
  const q=readProject(p),m=design(q),piece=m.parts.find(o=>o.id==='P2')
  assert.equal(piece.mat,'noce')
  assert.equal(piece.tint,undefined)
  assert.ok(piece.grain)
  assert.match(piece.material,/Noce.*massello/)
  assert.throws(()=>readProject(setFinish(p,['P1'],{mat:'mdf',grain:true})),/massello/i)
  assert.throws(()=>readProject({...p,table:{...p.table,wood:'mdf'}}),/essenza/i)
  const board={mat:'rovere',grain:true,w:2200,h:400,t:28,name:'Rovere impiallacciato',raw:{},layers:0}
  assert.equal(fitsBoard(board,piece,q),false)
  assert.throws(()=>proposeBoard(q,m,board,'P2'),/massello/i)
  assert.ok(fitsBoard({...board,name:'Rovere massello'},piece,q))
})
test('Ferramenta · negli acquisti resta la differenza se i fissaggi associati sono pochi',()=>{
  const p=tableProject(newProject())
  p.table.fasteners=7
  const {layout}=previewContext(p)
  const real=itemOf({tipo_shop:'topFix',id:'test-2',nome_modello:'Fissaggio',prezzo:{con_iva_chf:1,unita_vendita:'2 pezzi'}})
  const q=associate(p,real,2,'mobile')
  assert.equal(purchases(q,layout).list.find(a=>a.id===tableId('asola'))?.qty,3)
})
