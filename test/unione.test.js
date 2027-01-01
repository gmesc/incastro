import test from 'node:test'
import assert from 'node:assert/strict'
import {kitchenExample,assemble,isWall,readKitchen} from '../src/cucina.js'
import {modulePositions} from '../src/composizione.js'
import {patterns,makePattern} from '../src/modelli-modulari.js'
import {contacts,joinStructure} from '../src/struttura-comune.js'
import {reasons,fuseModules} from '../src/fusione.js'
import {pairs,stateOf,stateText,pairName,sharePlan,fusePlan,integratePlan} from '../src/unione.js'

const ctxOf=file=>({...assemble(file),file})
const row=(file,a,b)=>pairs(file).find(c=>c.a===a&&c.b===b)
const error=run=>{try{run()}catch(e){return e.message}return ''}
const edited=(id,change)=>{const f=makePattern(id);change(f);return readKitchen(f)}

test('Unire · la cucina di esempio dice quale coppia blocca e perché',()=>{
  const f=kitchenExample(),list=pairs(f)
  assert.deepEqual(list.map(pairName),['M01 | M02','M02 | M03','M04 | M05','M05 | M03'])
  assert.equal(stateText(row(f,0,1).share),'pronta')
  assert.equal(stateText(row(f,0,1).fuse),'pronta')
  assert.equal(stateText(row(f,1,2).fuse),'non ammessa: altezza 840 contro 2160')
  assert.equal(stateText(row(f,3,4).share),'non ammessa: pensili affiancati senza un modulo sotto')
  assert.ok(row(f,4,2).share.some(o=>o.key==='d'&&o.text==='profondità 338 contro 578'))
  assert.match(error(()=>sharePlan(f,ctxOf(f))),/M04 \| M05 non ammessa: pensili affiancati.*M05 \| M03 non ammessa.*tutti i contatti insieme/)
})
test('Unire · fila posteriore, incassi e scorrevoli non sono ammessi; senza contatti nessuna riga',()=>{
  assert.equal(stateText(row(makePattern('bifronte'),3,4).share),'non ammessa: fila posteriore')
  assert.equal(stateText(row(makePattern('bifronte'),3,4).fuse),'pronta')
  assert.equal(stateText(row(makePattern('atlante'),2,3).share),'non ammessa: incasso')
  assert.equal(stateText(row(makePattern('scorrevole'),0,1).share),'non ammessa: ante scorrevoli')
  assert.equal(stateOf(row(makePattern('scorrevole'),0,1).fuse),'manual')
  assert.deepEqual(pairs(makePattern('banco')),[])
  assert.match(error(()=>sharePlan(makePattern('banco'),null)),/Nessun modulo si tocca/)
})
test('Unire · la diagnosi concorda con joinStructure e fuseModules su tutti i modelli',()=>{
  for(const f of [kitchenExample(),...patterns.map(o=>makePattern(o.id))]){
    const list=contacts(f),refused=error(()=>joinStructure(f)),units=modulePositions(f,isWall)
    const early=/^(Per condividere|Allinea le larghezze|Avvicina|M\d\d · Servono)/.test(refused)
    assert.equal(early,!list.length||list.some(c=>c.obstacles.length),f.name+' · '+refused)
    for(const c of list.filter(c=>c.kind==='side')){
      const found=reasons(units[c.a],units[c.b]),said=error(()=>fuseModules(f,c.a,c.b))
      if(found.length)assert.equal(said,'Fusione · '+found[0].msg,f.name+' '+pairName(c))
      else assert.doesNotMatch(said,/Scegli due|Uniforma|casse libere/,f.name+' '+pairName(c))
    }
  }
})
test('Unire · una cassa sola raccoglie tutti gli ostacoli e li adegua in un solo progetto',()=>{
  const f=edited('madia',k=>{Object.assign(k.modules[1].q,{gap:k.modules[0].q.gap+1,mat:'mdf',grain:false})}),before=structuredClone(f),ctx=ctxOf(f)
  const list=row(f,0,1).fuse
  assert.deepEqual(list.map(o=>o.key),['shell','gap'])
  assert.equal(list[1].text,'fuga dei frontali '+f.modules[0].q.gap+' contro '+(f.modules[0].q.gap+1))
  assert.equal(stateOf(list),'fix')
  assert.match(error(()=>fuseModules(f,0,1)),/^Fusione · Uniforma spessore e finitura nei due moduli\.$/)
  assert.match(error(()=>fusePlan(f,ctx,0,1)),/^M01 \| M02 manca: materiale .* contro MDF grezzo, fuga/)
  const plan=fusePlan(f,ctx,0,1,{ref:0})
  assert.deepEqual(f,before)
  assert.equal(plan.file.modules.length,2)
  assert.equal(plan.file.modules[0].q.mat,before.modules[0].q.mat)
  assert.equal(plan.file.modules[0].q.gap,before.modules[0].q.gap)
  assert.ok(plan.changes.find(o=>o.id==='M02').lines.some(t=>t.startsWith('materiale: MDF grezzo → ')))
  assert.ok(plan.changes.find(o=>o.id==='M01 + M02 → M01').lines.includes('un divisorio al posto dei due fianchi a contatto'))
  assert.deepEqual(plan.changes.find(o=>o.id==='Numerazione').lines,['M03 diventa M02'])
  assert.equal(plan.message,'M01 e M02 uniti in una cassa sola. Annulla per ripristinarli.')
  assert.equal(fusePlan(f,ctx,0,1,{ref:1}).file.modules[0].q.mat,'mdf')
  assert.deepEqual(readKitchen(JSON.parse(JSON.stringify(plan.file))),plan.file)
})
test('Unire · fianco in comune con adeguamento: riesce dal comodino, dalla testiera dice il motivo',()=>{
  const f=makePattern('notte'),before=structuredClone(f),ctx=ctxOf(f)
  assert.equal(stateText(row(f,0,1).share),'manca: profondità 365 contro 205')
  assert.match(error(()=>sharePlan(f,ctx)),/M01 \| M02 manca: profondità 365 contro 205/)
  const plan=sharePlan(f,ctx,{ref:0})
  assert.deepEqual(f,before)
  assert.ok(plan.file.sharedPanels)
  assert.deepEqual(plan.file.modules.map(a=>a.q.d),[365,365,365,365])
  assert.deepEqual(plan.result.conflicts,[])
  assert.ok(plan.changes.find(o=>o.id==='M02').lines.includes('profondità 205 → 365 mm'))
  assert.ok(plan.changes.find(o=>o.id==='M01').lines.includes('cielo: sopra i fianchi → tra i fianchi'))
  assert.equal(plan.message,'Fianco in comune fra M01, M02, M03 e M04. Annulla per separarli.')
  assert.match(error(()=>sharePlan(f,ctx,{ref:1})),/^Uniformare M0[14] a M02 non riesce: .*cassetto/)
  assert.deepEqual(f,before)
})
test('Unire · senza adeguamento il fianco in comune è quello di joinStructure',()=>{
  const f=makePattern('nicchia'),plan=sharePlan(f,ctxOf(f))
  assert.deepEqual(plan.file,joinStructure(f).file)
  const lines=plan.changes.find(o=>o.id==='M04').lines
  assert.ok(lines.includes('sospensione: tolta, modulo in appoggio'))
  assert.ok(lines.some(t=>t.startsWith('quota da terra 1430 → ')))
  assert.match(error(()=>sharePlan(plan.file,ctxOf(plan.file))),/già il fianco in comune/)
  assert.deepEqual(pairs(plan.file),[])
})
test('Unire · integra senza sospensione: anteprima e messaggio',()=>{
  const f=makePattern('nicchia'),before=structuredClone(f)
  assert.equal(row(f,1,3).integrate,true)
  const plan=integratePlan(f,3)
  assert.deepEqual(f,before)
  assert.equal(plan.file.modules[3].type,'custom')
  assert.deepEqual(plan.changes,[{id:'M04',lines:['sospensione: tolta, modulo in appoggio']}])
  assert.equal(plan.message,'M04 integrato senza sospensione. Annulla per ripristinarlo.')
})
