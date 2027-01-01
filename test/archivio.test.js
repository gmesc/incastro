import {test} from 'node:test'
import assert from 'node:assert/strict'
import {archive,historyKey,unwrap} from '../src/runtime/archive.js'
import {createStorage} from '../src/runtime/storage.js'
import {readProject} from '../src/mobile.js'
import {newProject} from './storico.js'
import {newKitchen,readKitchen} from '../src/cucina.js'

function memory(){
  const map=new Map()
  return {getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value),removeItem:key=>map.delete(key)}
}
const key='incastro.progetto.v1',kitchen='incastro.cucina.v1'
const piece=i=>({...newProject(),name:'Credenza '+i})
test('Cronologia · le revisioni sono separate per cucina e mobile, ripristinabili e limitate',()=>{
  const storage=memory(),book=archive(storage)
  book.save(kitchen,newKitchen(piece(1)))
  book.save(kitchen,{...newKitchen(piece(2)),name:'Nuova cucina'})
  for(let i=0;i<=10;i++)book.save(key,piece(i))
  book.save(key,piece(10))
  const prior=book.list(key,readProject)
  assert.equal(prior.length,8)
  assert.equal(prior[0].file.name,'Credenza 9')
  assert.equal(book.list(kitchen,readKitchen).length,1)
  assert.equal(readProject(unwrap(JSON.parse(book.export(prior[0])))).name,'Credenza 9')
  assert.throws(()=>unwrap({format:'incastro-archivio',version:5,document:piece(1)}))
  assert.equal(unwrap(piece(1)).v,1)
  assert.equal(archive(storage).open(key,readProject).name,'Credenza 10')
})

test('Cronologia · recupero automatico di una copia valida e conservazione del dato danneggiato',()=>{
  const storage=memory(),book=archive(storage)
  book.save(key,piece(1))
  book.save(key,piece(2))
  storage.setItem(key,'{corrotto')
  const notices=[],again=archive(storage,text=>notices.push(text))
  assert.equal(again.open(key,readProject).name,'Credenza 1')
  assert.match(notices[0],/recuperat/i)
  again.save(key,piece(1))
  assert.equal(storage.getItem(key+'.danneggiato'),'{corrotto')
  storage.setItem(historyKey,'{')
  assert.equal(archive(storage).open(key,readProject).name,'Credenza 1')
})

test('Un’altra scheda non sovrascrive l’ultima modifica del progetto',()=>{
  const storage=memory(),first=archive(storage),other=archive(storage)
  first.save(key,piece(1))
  other.open(key,readProject)
  first.save(key,piece(2))
  assert.throws(()=>other.save(key,piece(3)),/altra scheda/)
  assert.equal(JSON.parse(storage.getItem(key)).name,'Credenza 2')
})
test('Spazio limitato · priorità al progetto corrente, avviso se manca la cronologia',()=>{
  const storage=memory(),warnings=[]
  const book=archive({...storage,setItem:(k,v)=>{if(k===historyKey)throw Error();storage.setItem(k,v)}},msg=>warnings.push(msg))
  book.save(key,piece(1))
  book.save(key,piece(2))
  assert.equal(JSON.parse(storage.getItem(key)).name,'Credenza 2')
  assert.ok(warnings.length)
})

test('Replica desktop · la copia più recente resta disponibile se un salvataggio non arriva al disco',async()=>{
  const cache=memory(),disk={[key]:'{"n":1}'}
  let fail=true
  const bridge={read:async()=>disk,save:async(k,v)=>{if(fail)throw Error('no');disk[k]=v}}
  const storage=createStorage(cache)
  await storage.connect(bridge)
  assert.equal(storage.getItem(key),disk[key])
  storage.setItem(key,'{"n":2}')
  await storage.settled()
  assert.equal(storage.atRisk(),true)
  fail=false
  const after=createStorage(cache)
  await after.connect(bridge)
  await after.settled()
  assert.equal(disk[key],'{"n":2}')
  assert.equal(after.atRisk(),false)
})
