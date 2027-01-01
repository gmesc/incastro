import test from 'node:test'
import assert from 'node:assert/strict'
import {design,readProject,newProject} from '../src/mobile.js'
import {jointChoices,chooseFastener,chooseJointCam,readFasteners,swapRow,addRow,retype,swapLayout,jointCount,countText,tally} from '../src/giunti-locali.js'
import {solid,woodQuotas} from '../src/conflitti-giunti.js'
import {pickFastening,setClamping} from '../src/regola-serraggio.js'
import {setFastening} from '../src/serraggio.js'
import {camPairs} from '../src/eccentrici.js'
import {typeChoice,typeOnly,wayOf,woodBase,fixings,effect,loadOf,generalEffect,noneLeft,noWood,sumCounts,wayGroup} from '../src/sostituzione-giunti.js'

// Madia sintetica: cielo ↔ fianco da 416 mm con tre tasselli a 50 / 208 / 366.
const reread=file=>readProject(JSON.parse(JSON.stringify(file)))
const madia=change=>{
  const q={...newProject(1),fastening:'domino'}
  change?.(q)
  return reread(q)
}
const joints=file=>jointChoices(file,solid(design(file)))
const joint=(file,ref='C1|F1')=>joints(file).find(q=>q.ref===ref)
const preview=next=>{
  const file=readProject(next)
  return {file,model:design(file)}
}
// Dove stanno tasselli e connettori lungo il giunto, dall'inizio del contatto.
function places(file,ref='C1|F1'){
  const q=joint(file,ref),wood=woodQuotas(solid(design(file)),q),kits=q.positions.map(o=>o.at).sort((a,b)=>a-b)
  return {wood,kits,all:[...wood,...kits].sort((a,b)=>a-b),keys:q.positions.map(o=>o.key),text:countText(jointCount(q),true)}
}
const put=(file,choice,ref='C1|F1')=>reread(chooseFastener(file,joint(file,ref),choice))
const row=(key,n,layout)=>Array.from({length:n},(_,i)=>({key,at:null,...(!i&&layout?{layout}:{})}))

test('Sostituire · un connettore prende il posto del tassello al centro: stesse posizioni e stesso passo',()=>{
  const base=madia(),before=places(base),total=design(base).tenons.length
  assert.deepEqual(before.wood,[50,208,366])
  for(const key of ['kv','cam34','m6']){
    const choice=swapRow(joint(base),key)
    assert.deepEqual(choice,[{key,at:null,layout:'replace'}])
    const file=put(base,choice),model=design(file),after=places(file)
    assert.deepEqual(model.connectors.missing,[])
    assert.deepEqual(after.wood,[50,366])
    assert.deepEqual(after.kits,[208])
    // Nessuna posizione in più e nessuna spostata: il passo della fila è quello di prima.
    assert.deepEqual(after.all,before.all)
    assert.equal(model.tenons.length,total-1)
    assert.equal(model.connectors.groups.length,1)
    assert.equal(model.mortises.length,2*model.tenons.length)
  }
})

test('Sostituire · due connettori cadono agli estremi, con la stessa serie della regola di serraggio',()=>{
  const base=madia(),q=joint(base),choice=swapRow(q,'kv',2)
  assert.deepEqual(choice,[{key:'kv',at:null,layout:'SDS'},{key:'kv',at:null}])
  const rule=madia(p=>{pickFastening(p,'d8');setClamping(p,'min')})
  assert.deepEqual(joint(rule).inherited,choice)
  const file=put(base,choice),after=places(file)
  assert.deepEqual(design(file).connectors.missing,[])
  assert.deepEqual(after.wood,[208])
  assert.deepEqual(after.kits,[50,366])
  assert.deepEqual(after.all,[50,208,366])
  assert.deepEqual(places(rule).all,after.all)
  // Su una fila più lunga restano tutti i tasselli di mezzo.
  assert.equal(swapLayout(2,5),'SDDDS')
  assert.equal(swapLayout(2,2),'replace')
  assert.equal(swapLayout(1,3),'replace')
  assert.equal(swapLayout(3,5),'replace')
})

test('Sostituire · tutti i tasselli, l’unico tassello, nessun tassello e più connettori che tasselli',()=>{
  const base=madia(),q=joint(base)
  const all=put(base,swapRow(q,'kv',3)),none=places(all)
  assert.deepEqual(design(all).connectors.missing,[])
  assert.deepEqual(none.wood,[])
  assert.deepEqual(none.kits,[50,208,366])
  assert.deepEqual(effect(jointCount(q),jointCount(joint(all))),{text:'3 tasselli → nessun tassello + 3 KV',notes:[noneLeft]})
  // Un solo tassello: si può sostituire, e non ne resta nessuno.
  const rail=joint(base,'Z3|Z1')
  assert.equal(rail.domino.count,1)
  const single=put(base,swapRow(rail,'cam34'),'Z3|Z1')
  assert.deepEqual(design(single).connectors.missing,[])
  assert.equal(places(single,'Z3|Z1').text,'nessun tassello + 1 eccentrico')
  // Troppi connettori: il giunto resta com'era e il motivo è detto con le parole della finestra.
  const many=put(base,swapRow(q,'kv',4)),problem=joint(many).problem
  assert.match(problem.detail,/^I connettori sono più dei tasselli in legno\. Riduci i connettori o scegli «Aggiungi accanto ai tasselli»\.$/)
  assert.deepEqual(places(many).wood,[50,208,366])
  // Senza tasselli non c'è nulla da sostituire: si può solo aggiungere.
  const bare=reread({...newProject(0),t:19,method:'none',fastening:'manual'}),empty=joint(bare)
  assert.equal(empty.domino,undefined)
  assert.equal(swapRow(empty,'kv'),null)
  assert.throws(()=>typeChoice(empty,'kv','swap',woodBase(preview,bare,empty)),{message:noWood})
  assert.equal(typeChoice(empty,'kv','add',0),'kv')
  assert.equal(places(put(bare,'kv')).text,'nessun tassello + 1 KV')
  assert.equal(swapRow(q,'domino'),null)
})

test('Aggiungere · i tasselli restano tutti, le posizioni aumentano e il file è quello di sempre',()=>{
  const base=madia(),q=joint(base)
  assert.equal(addRow('kv'),'kv')
  assert.deepEqual(addRow('kv',2),[{key:'kv',at:null},{key:'kv',at:null}])
  const one=chooseFastener(base,q,addRow('kv'))
  assert.deepEqual(one,chooseFastener(base,q,'kv'))
  assert.deepEqual(one.fastenerOverrides,{'C1|F1':'kv'})
  const a=places(reread(one))
  assert.deepEqual(a.wood,[50,208,366])
  assert.equal(a.all.length,4)
  const b=places(put(base,addRow('cam34',2)))
  assert.deepEqual(b.wood,[50,208,366])
  assert.equal(b.all.length,5)
  assert.equal(b.text,'3 tasselli + 2 eccentrici')
})

test('Cambiare tipo · numero, quote, schema e tasselli restano; la coppia dell’eccentrico segue il tipo',()=>{
  const base=madia(),pair=(({housing,bolt})=>({housing,bolt}))(camPairs()[1])
  // Serie che sostituisce, con due eccentrici e la loro coppia.
  const swapped=put(base,[{key:'cam34',at:null,layout:'replace',eccentric:pair},{key:'cam34',at:null}]),q=joint(swapped),was=places(swapped)
  assert.deepEqual(q.custom[0].eccentric,pair)
  assert.deepEqual(retype(q,'kv'),[{key:'kv',at:null,layout:'replace'},{key:'kv',at:null}])
  assert.deepEqual(retype(q,'cam34'),q.custom)
  const kv=put(swapped,retype(q,'kv')),now=places(kv)
  assert.deepEqual(design(kv).connectors.missing,[])
  assert.deepEqual(now.wood,was.wood)
  assert.deepEqual(now.kits,was.kits)
  assert.deepEqual(now.keys,['kv','kv'])
  // Quote scritte a mano: restano dove sono.
  const placed=put(base,[{key:'m6',at:90.5},{key:'kv',at:210}]),quotas=joint(placed)
  assert.deepEqual(retype(quotas,'cam34'),[{key:'cam34',at:90.5},{key:'cam34',at:210}])
  // Giunto di regola, due KV agli estremi: due del nuovo tipo, non tre tasselli e un connettore.
  const rule=madia(p=>{pickFastening(p,'d8');setClamping(p,'min')}),corner=joint(rule)
  assert.equal(corner.custom,undefined)
  assert.equal(places(rule).text,'1 tassello + 2 KV')
  assert.deepEqual(retype(corner,'cam34'),[{key:'cam34',at:null,layout:'SDS'},{key:'cam34',at:null}])
  const cams=places(put(rule,retype(corner,'cam34')))
  assert.equal(cams.text,'1 tassello + 2 eccentrici')
  assert.deepEqual(cams.all,[50,208,366])
  // Un solo connettore accanto ai tasselli resta scritto con il solo nome del tipo.
  assert.equal(retype(joint(put(base,'kv')),'cam34'),'cam34')
  const general=madia(p=>{setFastening(p,'cam34')}),centre=joint(general)
  assert.equal(centre.custom,undefined)
  assert.equal(places(general).text,'3 tasselli + 1 eccentrico')
  assert.equal(retype(centre,'kv'),'kv')
  assert.equal(places(put(general,retype(centre,'kv'))).text,'3 tasselli + 1 KV')
})

test('Scelta del tipo · il giunto già serrato cambia solo il tipo; cambiando modo porta con sé gli stessi connettori',()=>{
  const base=madia(),q=joint(base)
  assert.equal(wayOf(q),null)
  assert.equal(fixings(q),0)
  assert.equal(woodBase(preview,base,q),3)
  assert.deepEqual(typeChoice(q,'kv','swap',3),[{key:'kv',at:null,layout:'replace'}])
  assert.equal(typeChoice(q,'kv','add',3),'kv')
  assert.equal(typeOnly(q,'kv','swap'),false)
  // Aggiunto accanto: un altro tipo lo cambia soltanto, «Sostituisci» lo porta al posto di un tassello.
  const added=put(base,'kv'),a=joint(added)
  assert.equal(wayOf(a),'add')
  assert.equal(typeChoice(a,'cam34','add',3),'cam34')
  assert.equal(typeOnly(a,'cam34','add'),true)
  assert.equal(places(put(added,typeChoice(a,'cam34','add',3))).text,'3 tasselli + 1 eccentrico')
  assert.equal(typeOnly(a,'kv','swap'),false)
  assert.deepEqual(typeChoice(a,'kv','swap',woodBase(preview,added,a)),[{key:'kv',at:null,layout:'replace'}])
  assert.equal(places(put(added,typeChoice(a,'kv','swap',3))).text,'2 tasselli + 1 KV')
  // Sostituito: la fila di partenza si chiede al calcolo, perché sul giunto ne restano due.
  const swapped=put(base,swapRow(q,'kv')),s=joint(swapped)
  assert.equal(wayOf(s),'swap')
  assert.equal(s.domino.count,2)
  assert.equal(woodBase(preview,swapped,s),3)
  assert.deepEqual(typeChoice(s,'m6','swap',3),[{key:'m6',at:null,layout:'replace'}])
  assert.equal(typeChoice(s,'kv','add',3),'kv')
  assert.equal(places(put(swapped,typeChoice(s,'kv','add',3))).text,'3 tasselli + 1 KV')
  // Giunto di regola: accanto ai tasselli tornano tutti e tre, con gli stessi due connettori.
  const rule=madia(p=>{pickFastening(p,'d8');setClamping(p,'min')}),corner=joint(rule)
  assert.equal(wayOf(corner),'swap')
  assert.equal(woodBase(preview,rule,corner),3)
  assert.deepEqual(typeChoice(corner,'kv','add',3),[{key:'kv',at:null},{key:'kv',at:null}])
  assert.equal(places(put(rule,typeChoice(corner,'kv','add',3))).text,'3 tasselli + 2 KV')
  // Connettore della regola generale, al centro: è «accanto», e si può portare al posto di un tassello.
  const general=madia(p=>{setFastening(p,'cam34')}),centre=joint(general)
  assert.equal(wayOf(centre),'add')
  assert.equal(places(put(general,typeChoice(centre,'cam34','swap',woodBase(preview,general,centre)))).text,'2 tasselli + 1 eccentrico')
  // Le quote scritte a mano seguono il connettore da un modo all'altro.
  const fixed=put(base,[{key:'kv',at:120}]),f=joint(fixed)
  assert.deepEqual(typeChoice(f,'kv','swap',3),[{key:'kv',at:120,layout:'replace'}])
  const moved=places(put(fixed,typeChoice(f,'kv','swap',3)))
  assert.deepEqual(moved.kits,[120])
  assert.equal(moved.wood.length,2)
})

test('Tasselli spostati a mano · «Aggiungi accanto» li lascia dove sono, «Sostituisci» torna alla fila del progetto e lo dice',()=>{
  const base=madia(),hand=put(base,{mode:'wood',wood:[60,208,366]}),q=joint(hand)
  assert.deepEqual(places(hand).wood,[60,208,366])
  assert.equal(wayOf(q),null)
  assert.equal(woodBase(preview,hand,q),3)
  const add=typeChoice(q,'kv','add',3)
  assert.deepEqual(add,[{key:'kv',at:null,wood:[60,208,366]}])
  const kept=put(hand,add)
  assert.deepEqual(design(kept).connectors.missing,[])
  assert.deepEqual(places(kept).wood,[60,208,366])
  const swap=typeChoice(q,'kv','swap',3)
  assert.deepEqual(swap,[{key:'kv',at:null,layout:'replace'}])
  assert.deepEqual(places(put(hand,swap)).wood,[50,366])
  assert.deepEqual(effect(jointCount(q),jointCount(joint(put(hand,swap))),{lost:true}).notes,['Le quote a mano dei tasselli tornano alla regola del progetto.'])
})

test('MSV · sostituire toglie un tassello per lato e la coppia dell’eccentrico entra nel modo scelto',()=>{
  const base=madia(),q=joint(base,'R1.1|D1')
  assert.ok(q.opposite)
  const file=put(base,typeChoice(q,'msv','swap',3),'R1.1|D1'),model=design(file),after=joint(file,'R1.1|D1')
  assert.deepEqual(model.connectors.missing,[])
  assert.equal(model.connectors.groups.length,1)
  assert.equal(jointCount(after).text,'2 tasselli in legno + 1 MSV')
  assert.equal(jointCount(after.opposite).text,'2 tasselli in legno + 1 MSV')
  assert.equal(wayOf(after),'swap')
  assert.equal(wayOf(after.opposite),'swap')
  // Da un MSV a un connettore su un solo lato: il modo scelto vale anche qui.
  assert.equal(typeOnly(after,'kv','swap'),false)
  const kv=put(file,typeChoice(after,'kv','swap',woodBase(preview,file,after)),'R1.1|D1')
  assert.equal(places(kv,'R1.1|D1').text,'2 tasselli + 1 KV')
  assert.equal(places(kv,'R2.1|D1').text,'3 tasselli')
  // L'inserto scelto per un giunto senza eccentrici entra al posto di un tassello, se così è scelto.
  const pair=(({housing,bolt})=>({housing,bolt}))(camPairs()[1]),corner=joint(base)
  const local=reread(chooseJointCam(base,corner,pair,swapRow(corner,'cam34')))
  assert.deepEqual(local.fastenerOverrides['C1|F1'],[{key:'cam34',at:null,layout:'replace',eccentric:pair}])
  assert.equal(places(local).text,'2 tasselli + 1 eccentrico')
  assert.deepEqual(reread(chooseJointCam(base,corner,pair)).fastenerOverrides['C1|F1'],[{key:'cam34',at:null,eccentric:pair}])
})

test('File già salvati · le eccezioni di prima si leggono, si riscrivono e si calcolano uguali',()=>{
  const base=madia(),pair=(({housing,bolt})=>({housing,bolt}))(camPairs()[1])
  const old=[
    ['kv',[50,208,366],1],
    ['domino',[50,208,366],0],
    ['glued',[50,208,366],0],
    [[{key:'kv',at:null}],[50,208,366],1],
    [[{key:'cam34',at:null},{key:'cam34',at:null}],[50,208,366],2],
    [[{key:'kv',at:null,layout:'near'}],[50,208,366],1],
    [[{key:'kv',at:null,layout:'replace'}],[50,366],1],
    // La vecchia sostituzione di due tasselli lascia quello a un estremo: resta così.
    [[{key:'kv',at:null,layout:'replace'},{key:'kv',at:null}],[50],2],
    [[{key:'m6',at:null,layout:'DSD'}],[50,366],1],
    [[{key:'cam34',at:null,layout:'SDS'},{key:'cam34',at:null}],[208],2],
    [[{key:'cam34',at:null,eccentric:pair}],[50,208,366],1],
    [[{key:'kv',at:120,wood:[60,208,366]}],[60,208,366],1],
    [{mode:'wood',wood:[60,208,366]},[60,208,366],0]
  ]
  for(const [value,wood,kits] of old){
    const saved=JSON.stringify({...base,fastenerOverrides:{'C1|F1':value}})
    const file=readProject(JSON.parse(saved))
    assert.deepEqual(readFasteners({'C1|F1':value}),{'C1|F1':value})
    assert.deepEqual(file.fastenerOverrides,{'C1|F1':value})
    assert.equal(JSON.stringify(readProject(JSON.parse(JSON.stringify(file)))),JSON.stringify(file))
    const p=places(file)
    assert.deepEqual(design(file).connectors.missing,[],JSON.stringify(value))
    assert.deepEqual(p.wood,wood,JSON.stringify(value))
    assert.equal(p.kits.length,kits,JSON.stringify(value))
  }
  // Le serie nuove sono fatte delle stesse voci: una versione di prima le legge.
  for(const value of [swapRow(joint(base),'kv'),swapRow(joint(base),'kv',2),swapRow(joint(base),'kv',3),addRow('kv',2)])
    assert.deepEqual(readFasteners({'C1|F1':value}),{'C1|F1':value})
  assert.equal(base.fastenerOverrides,undefined)
})

test('Conteggio · tasselli e connettori in parole, al singolare e al plurale, con tipi diversi',()=>{
  assert.equal(countText(tally(3,[])),'3 tasselli in legno')
  assert.equal(countText(tally(3,['kv','kv'])),'3 tasselli in legno + 2 KV')
  assert.equal(countText(tally(1,['kv'])),'1 tassello in legno + 1 KV')
  assert.equal(countText(tally(2,['m6','cam34','cam34','msv'])),'2 tasselli in legno + 1 M6 + 2 eccentrici + 1 MSV')
  assert.equal(countText(tally(0,['cam34'])),'nessun tassello in legno + 1 eccentrico')
  assert.equal(countText(tally(0,[])),'nessun tassello in legno')
  assert.equal(jointCount({kits:[]}).text,'nessun tassello in legno · nessun connettore')
  assert.equal(countText(tally(3,[]),true),'3 tasselli')
  assert.equal(countText(tally(1,['kv','kv']),true),'1 tassello + 2 KV')
  const base=madia(),q=joint(base)
  assert.deepEqual(jointCount(q),{wood:3,kits:[],text:'3 tasselli in legno · nessun connettore'})
  const after=joint(put(base,swapRow(q,'kv',2)))
  assert.deepEqual(jointCount(after),{wood:1,kits:[{key:'kv',n:2}],text:'1 tassello in legno + 2 KV'})
  assert.equal(effect(jointCount(q),jointCount(after)).text,'3 tasselli → 1 tassello + 2 KV')
  assert.deepEqual(sumCounts([jointCount(q),jointCount(after),jointCount(after)]),{wood:5,kits:[{key:'kv',n:4}]})
})

test('Ripiano · se i tasselli scendono sotto quelli chiesti dal carico il prima/dopo lo dice',()=>{
  const base=madia(),shelf=joint(base,'R1.1|F1'),corner=joint(base)
  const load=loadOf(design(base),shelf)
  assert.ok(load>=2)
  assert.equal(loadOf(design(base),corner),0)
  const one=jointCount(joint(put(base,swapRow(shelf,'kv',2),'R1.1|F1'),'R1.1|F1'))
  assert.equal(one.wood,1)
  assert.deepEqual(effect(jointCount(shelf),one,{load}).notes,['Sul ripiano resta 1 tassello in legno: il carico ne chiede '+load+'.'])
  assert.deepEqual(effect(jointCount(shelf),tally(3,['kv']),{load}).notes,[])
  assert.deepEqual(effect(jointCount(corner),tally(1,['kv','kv']),{load:0}).notes,[])
})

test('Regola del mobile e scelta a due voci · i testi dicono se i tasselli restano o cedono il posto',()=>{
  assert.match(generalEffect(madia()),/^Soli tasselli in legno\./)
  assert.match(generalEffect(madia(p=>{setFastening(p,'cam34')})),/aggiunto accanto ai tasselli in legno: restano tutti\.$/)
  assert.match(generalEffect(madia(p=>{pickFastening(p,'d8')})),/^Meccanici essenziali: .* prendono il posto dei tasselli agli estremi\./)
  assert.match(generalEffect(madia(p=>{pickFastening(p,'d8');p.clamping='mid'})),/^Livello «Ogni divisorio»: .* prendono il posto dei tasselli agli estremi\./)
  assert.match(generalEffect(madia(p=>{setFastening(p,'m6');p.jointPattern={name:'Prova',layout:'DSD'}})),/^Sequenza personalizzata:/)
  assert.match(generalEffect(madia(p=>{p.fastening='manual'})),/^Nessun connettore automatico\./)
  // Senza tasselli non si promette nulla su di loro.
  assert.equal(generalEffect({fastening:'cam34'},0),'Un connettore al centro di ogni giunto.')
  assert.equal(generalEffect({fastening:'d8',clamping:'max'},0),'Livello «Due per giunto»: uno o due connettori dove la regola serra.')
  const html=wayGroup('jointWay','swap',true)
  assert.match(html,/^<fieldset class="joint-mode"><legend>Come mettere il connettore<\/legend>/)
  assert.match(html,/value="swap" checked>.*Sostituisci il tassello.*value="add">.*Aggiungi accanto ai tasselli/)
  const off=wayGroup('jointWay','add',false)
  assert.match(off,/value="swap" disabled>.*Qui non ci sono tasselli in legno da sostituire\./)
  assert.match(off,/value="add" checked>/)
  for(const text of [html,off,generalEffect(madia())])assert.doesNotMatch(text,/fissaggi|\bkit\b|ferramenta/i)
})
