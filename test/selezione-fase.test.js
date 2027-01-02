// Selezione nel 3D per fase: ciò che la revisione ha corretto e che si prova
// senza browser. Il resto sta in test/demo-selezione.mjs.
import test from 'node:test'
import assert from 'node:assert/strict'
import {newProject,design,readProject,tableProject} from '../src/mobile.js'
import {kitchenExample,readKitchen,assemble} from '../src/cucina.js'
import {useSliding} from '../src/decisioni.js'
import {aimOf,hasBays} from '../src/percorso-unico.js'
import {frontTargets} from '../src/frontali-composizione.js'
import {aimHint} from '../src/modo-puntamento.js'
import {hasJointPins} from '../src/segnali-giunti.js'
import {thinStock} from '../src/domino.js'

const single=q=>({q,m:design(q),combined:false})
const sliding=q=>{useSliding(q,true,{});return readProject(JSON.parse(JSON.stringify(q)))}
const composed=file=>{
  const ctx=assemble(readKitchen(structuredClone(file)))
  return {q:ctx.units[0].q,m:ctx.units[0].model,combined:true,ctx}
}
const slidingKitchen=()=>{
  const file=kitchenExample()
  for(const a of file.modules)useSliding(a.q,true,{})
  return file
}

test('Ante scorrevoli · mobile singolo: nei Frontali le misure, negli Interni i vani',()=>{
  const s=single(sliding(newProject(1)))
  assert.ok(s.q.sliding&&s.m.openings.length)
  assert.equal(hasBays(s),true);assert.equal(hasBays(s,true),false)
  assert.deepEqual(aimOf('frontali',[],'',s),{mode:'misure',keep:''})
  assert.deepEqual(aimOf('frontali',['handles'],'handles',s),{mode:'misure',keep:''})
  assert.deepEqual(aimOf('interni',[],'',s),{mode:'vani',keep:'interni'})
  // Con i frontali per spazio nulla cambia.
  const hinged=single(newProject(1))
  assert.equal(hasBays(hinged,true),true)
  assert.deepEqual(aimOf('frontali',[],'',hinged),{mode:'vani',keep:''})
  assert.deepEqual(aimOf('frontali',['handles'],'handles',hinged),{mode:'vani',keep:'maniglie'})
})
test('Ante scorrevoli · composizione: lo stesso criterio del mobile singolo',()=>{
  const s=composed(slidingKitchen())
  assert.ok(s.ctx.units.every(u=>u.q.sliding))
  assert.equal(hasBays(s),true);assert.equal(hasBays(s,true),false)
  assert.deepEqual(aimOf('frontali',[],'',s),{mode:'misure',keep:''})
  assert.deepEqual(aimOf('interni',[],'',s),{mode:'vani',keep:'interni'})
  // I vani da toccare: per i frontali solo dove c'è un frontale per spazio, negli Interni anche con le scorrevoli.
  assert.equal(frontTargets(s.ctx).length,0)
  const inside=frontTargets(s.ctx,true)
  assert.deepEqual([...new Set(inside.map(t=>t.module))],s.ctx.units.map(u=>u.index))
  // Gli incassi restano fuori in entrambi i casi; una composizione a battente dà gli stessi vani.
  const hinged=composed(kitchenExample())
  assert.deepEqual(frontTargets(hinged.ctx,true),frontTargets(hinged.ctx))
  const oven={...hinged.ctx,units:hinged.ctx.units.map(u=>({...u,q:{...u.q,builtin:{kind:'oven'}}}))}
  assert.equal(frontTargets(oven,true).length,0)
  assert.deepEqual(aimOf('interni',[],'',{...hinged,ctx:oven}),{mode:'misure',keep:''})
})
test('Riga di aiuto · nomina i bollini solo se sono a schermo',()=>{
  const bollino='Tocca un bollino per aprire il giunto',vista='Trascina per ruotare · scorri per ingrandire'
  assert.equal(aimHint({mode:'giunti'}),bollino)
  assert.equal(aimHint({mode:'giunti'},false,{pins:true,kits:false}),bollino)
  assert.equal(aimHint({mode:'giunti'},false,{pins:false,kits:true}),'Tocca un connettore per aprire il giunto')
  assert.equal(aimHint({mode:'giunti'},false,{pins:false,kits:false}),vista)
  assert.equal(aimHint({mode:'giunti',keep:'accessori'},false,{pins:false,kits:false}),vista+' · Tocca un accessorio per modificarlo')
  // La sequenza manuale parla di bollini come interruttori: senza bollini non ne parla.
  assert.match(aimHint({mode:'giunti',keep:'scelta'}),/bollino/)
  assert.doesNotMatch(aimHint({mode:'giunti',keep:'scelta'},false,{pins:false,kits:false}),/bollino/)
  // Gli altri modi non guardano i bollini.
  assert.equal(aimHint({mode:'vani'},false,{pins:false,kits:false}),'Tocca un vano per sceglierlo nel pannello')
  assert.equal(aimHint({mode:'giunti'},true,{pins:false,kits:false}),'Tocca un connettore per aprire il giunto')
})
test('Riga di aiuto · i bollini dei giunti esistono solo dove il passo li disegna',()=>{
  const madia=readProject({...newProject(1),fastening:'domino'})
  assert.equal(hasJointPins(design(madia)),true)
  // Un progetto aperto da file senza serraggio scelto, e le famiglie, non ne hanno.
  assert.equal(hasJointPins(design(newProject(1))),false)
  assert.equal(hasJointPins(design(tableProject(newProject()))),false)
})
test('Spessore reale · l’avviso nomina il tassello che a 18 mm entrerebbe',()=>{
  const at=change=>{
    const q={...newProject(1),t:17.6};q.domino={...q.domino,...change}
    const m=design(q)
    return {keys:[...new Set(m.joints.map(j=>j.profile.key))],note:thinStock(q,m)}
  }
  const text=d=>'Con meno di 18 mm reali il DOMINO da '+d+' non entra: i giunti passano al 4 × 20. Misura il foglio prima di fresare.'
  assert.deepEqual(at({}),{keys:['4x20'],note:text(6)})
  // Asse a 10 mm dal bordo, o fresa da 6 non in dotazione: a 18 mm il tassello sarebbe il 5 × 30.
  for(const change of [{reference:'low'},{reference:'high'},{bit6:false}]){
    const q={...newProject(1)};q.domino={...q.domino,...change}
    assert.deepEqual([...new Set(design(q).joints.map(j=>j.profile.key))],['5x30'],JSON.stringify(change))
    assert.deepEqual(at(change),{keys:['4x20'],note:text(5)},JSON.stringify(change))
  }
  // Senza il 5 e il 6 i giunti sono già al 4 × 20 anche a 18 mm: nulla da segnalare.
  const q={...newProject(1)};q.domino={...q.domino,bit5:false,bit6:false}
  assert.deepEqual([...new Set(design(q).joints.map(j=>j.profile.key))],['4x20'])
  assert.deepEqual(at({bit5:false,bit6:false}),{keys:['4x20'],note:''})
})
