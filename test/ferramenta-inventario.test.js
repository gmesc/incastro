import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {readProject,design} from '../src/mobile.js'
import {newProject} from './storico.js'
import {readShop,shopJSON} from '../src/shop-dati.js'
import {assess,associate,hardwareDraft} from '../src/shop-progetto.js'
import {shopProfile,articleWithProfile,profileTemplate} from '../src/inventario-ferramenta.js'
import {placeHardware,placeSuspension} from '../src/scelta-ferramenta.js'
import {spaceChoices,assignSpace} from '../src/scelta-spazi.js'
import {hingeDefaults,drawerDefaults} from '../src/ferramenta.js'
import {genericCatalog,importCatalog} from '../src/catalogo.js'

const initial=readShop(readFileSync(new URL('../src/catalogo-base.json',import.meta.url),'utf8'))
const details={name:'Cerniera di prova',code:'C-1',maker:'Laboratorio',price:5.25,unit:'1 pezzo'}
function hinge(){
  const item=profileTemplate('hinge')
  item.values['h.fixHoles']='9,5/-24 9,5/24'
  item.values['h.plateHoles']='0/-16 0/16'
  return articleWithProfile(null,details,item)
}

test('Una zona è delimitata da due pezzi, anche sopra l’ultimo ripiano',()=>{
  const p=newProject()
  const names=spaceChoices(p,0).map(row=>row[1])
  assert.match(names[0],/Vano intero/)
  assert.match(names[1],/Sotto il ripiano 1/)
  assert.match(names[2],/ripiani 1 e 2/)
  assert.match(names[3],/Sopra il ripiano 2/)
  assert.match(spaceChoices(newProject(1),0,false)[0][1],/Anta continua/)
})

test('Lo Shop salva un profilo con metadati e centri senza dipendere da un mobile',()=>{
  const a=hinge(),[copy]=readShop(shopJSON([a]))
  assert.deepEqual(shopProfile(copy),shopProfile(a))
  assert.equal(copy.maker,details.maker)
  assert.equal(copy.code,'C-1')
  assert.equal(copy.cost,5.25)
  assert.equal(copy.kind,'hinge')
  const other=articleWithProfile(copy,{...details,price:7},shopProfile(copy))
  assert.equal(other.id,a.id)
  assert.equal(other.cost,7)
  assert.equal(copy.cost,5.25)
  assert.throws(()=>readShop({...a.raw,tipo_shop:'guide'}),/profilo|famiglia/i)
  assert.throws(()=>articleWithProfile(a,details,profileTemplate('guide')),/categoria|famiglia/i)
  for(const row of initial.filter(o=>['hinge','guide','hanger','rail'].includes(o.kind))){
    const before=structuredClone(row)
    const profile=shopProfile(row)
    assert.equal(profile.type,row.kind)
    assert.deepEqual(row,before)
  }
})

test('La scelta copia il profilo nel vano, conserva la posa e genera le sedi effettive',()=>{
  const a=hinge(),p=newProject(1)
  p.bays[0].hinge={...hingeDefaults(),count:3,low:78,high:76,centers:[78,235,600],hand:'dx'}
  const original=structuredClone(p)
  const q=placeHardware(p,0,-1,{front:'single',hand:'dx',pose:'overlay',article:a})
  assert.deepEqual(p,original)
  assert.equal(q.bays[0].hinge.hand,'dx')
  assert.equal(q.bays[0].hinge.low,78)
  assert.equal(q.bays[0].hinge.count,3)
  assert.deepEqual(q.bays[0].hinge.centers,[78,235,600])
  assert.equal(q.bays[0].hinge.spec.code,'C-1')
  assert.deepEqual(q.bays[0].hinge.fixHoles,[[9.5,-24],[9.5,24]])
  assert.equal(q.fittings[0].qty,3)
  assert.equal(q.fittings[0].target,'vano1')
  assert.deepEqual(design(q).hardwareIssues,[])
  assert.deepEqual(readProject(JSON.parse(JSON.stringify(q))).bays[0].hinge,q.bays[0].hinge)
  const alt=hardwareDraft(p,design(p),a,0).q
  assert.deepEqual(alt.bays[0].hinge.fixHoles,q.bays[0].hinge.fixHoles)
  a.raw.profilo_incastro.values['h.fixHoles']='1/1'
  assert.equal(q.bays[0].hinge.fixHoles[0][0],9.5)
})

test('Guide e assegnazioni locali rispettano le altre zone e il catalogo precedente',()=>{
  const p=newProject(1)
  p.d=620
  const r=profileTemplate('guide',true)
  r.values['r.caseHoles']='37 165 293 421'
  r.values['r.length']='450'
  const item=articleWithProfile(null,{...details,name:'Coppia di guide',unit:'1 coppia'},r)
  const q=placeHardware(p,1,0,{front:'drawers',count:2,pose:'overlay',article:item})
  assert.equal(q.bays[1].n,1)
  assert.equal(q.bays[1].drawers.count,2)
  assert.equal(q.bays[1].drawers.caseN,4)
  assert.ok(q.bays[1].drawers.concealed)
  assert.equal(q.fittings[0].qty,2)
  const legacy=importCatalog(genericCatalog()).list.find(o=>o.type==='guide'&&!o.hidden)
  const next=placeHardware(q,1,0,{front:'drawers',count:2,pose:'overlay',profile:legacy})
  assert.equal(next.bays[1].drawers.concealed,undefined)
  assert.equal(next.bays[1].drawers.gap,drawerDefaults().gap)
  assert.deepEqual(next.bays[0],p.bays[0])
  assert.ok(!next.fittings?.length)
  assert.equal(q.fittings.length,1)
})

test('Il filtro Shop usa la dima salvata, anche con una scheda precedente incompleta',()=>{
  const p=newProject(1),m=design(p),a=hinge()
  a.raw.dimensioni={profondita_scodellino_mm:'vecchia quota'}
  assert.ok(assess(a,p,m).ok)
  assert.equal(hardwareDraft(p,m,a,0).q.bays[0].hinge.cupDepth,12)
  const wide=shopProfile(a)
  wide.spec.minT=40
  assert.equal(assess(articleWithProfile(a,details,wide),p,m).ok,false)
  const unchecked=articleWithProfile(a,{...details,checked:false},shopProfile(a))
  assert.equal(assess(unchecked,p,m).ok,false)
  const bare=articleWithProfile(null,{name:'Guida senza codice',price:3},profileTemplate('guide'))
  assert.equal(bare.code,'')
  assert.equal(shopProfile(bare).spec.code,'')
  const withStack=placeHardware(p,1,[0],{front:'drawers',count:2,article:bare})
  assert.deepEqual(assess(bare,withStack,design(withStack)).targets,['vano2'])
})

test('La sospensione non cambia il progetto se invariata e verifica entrambi i profili del pensile',()=>{
  const p=newProject()
  p.base=0
  assert.deepEqual(placeSuspension(p,'none'),readProject(p))
  const hanger=articleWithProfile(null,{name:'Coppia'},profileTemplate('hanger'))
  const rail=articleWithProfile(null,{name:'Binario'},profileTemplate('rail'))
  const q=placeSuspension(p,'rail',{hanger:{article:hanger},rail:{article:rail}})
  assert.deepEqual(placeSuspension(q,'rail'),q)
  assert.deepEqual(assess(rail,q,design(q)).targets,['mobile'])
  assert.deepEqual(assess(hanger,q,design(q)).targets,['mobile'])
  const short=shopProfile(rail)
  short.spec.maxWidth=200
  assert.equal(assess(articleWithProfile(rail,{name:'Corto'},short),q,design(q)).ok,false)
})

test('Le quantità automatiche seguono anche le modifiche rapide senza toccare gli acquisti manuali',()=>{
  const p=newProject()
  p.d=620
  const article=articleWithProfile(null,{name:'Guida da banco'},profileTemplate('guide'))
  const added=placeHardware(p,0,[0],{front:'drawers',count:1,article})
  assert.equal(added.fittings[0].qty,1)
  const twice=assignSpace(added,0,0,'drawers',2)
  assert.equal(twice.fittings[0].qty,2)
  assert.equal(added.fittings[0].qty,1)
  const more=assignSpace(twice,0,2,'drawers',1)
  assert.equal(more.fittings[0].qty,3)
  const removed=assignSpace(assignSpace(more,0,0,'open'),0,2,'open')
  assert.equal(removed.fittings,undefined)
  const manual=associate(p,article,10,'vano1')
  const linked=placeHardware(manual,0,[1],{front:'drawers',count:1,article})
  assert.deepEqual(linked.fittings,manual.fittings)
  assert.deepEqual(assignSpace(linked,0,1,'open').fittings,manual.fittings)
  const all=placeHardware(p,0,[0,1,2],{front:'single',layout:'separate',article:hinge()})
  const reduced=assignSpace(all,0,0,'open')
  assert.equal(reduced.fittings[0].qty,4)
  const saved=structuredClone(reduced)
  saved.bays[0].hinge.count=3
  assert.equal(readProject(saved).fittings[0].qty,6)
})
