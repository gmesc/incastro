import test from 'node:test'
import assert from 'node:assert/strict'
import {readProject,design,hardwareExample} from '../src/mobile.js'
import {exportOBJ} from '../src/scambio.js'
import {compileMotion} from '../src/collisioni.js'
import {montaggio} from '../src/montaggio.js'
import {editBay} from '../src/frontali.js'
import {recessDefaults} from '../src/prese.js'

test('Montaggio riporta il tipo e tutti i frontali da attrezzare senza supporre i fori',()=>{
  const p={...hardwareExample(),handle:'bar'},m=design(p)
  const step=montaggio(p,m).find(s=>s.title.includes('maniglie'))
  assert.match(step.text,/Maniglia a ponte/)
  assert.match(step.text,/dima/)
  assert.deepEqual([...step.parts].sort(),['A2.1','A2.2','CF1.1','CF1.2','CF1.3'])
})

test('Maniglie, una per anta e cassetto, seguono il frontale e restano fuori dai pannelli da tagliare',()=>{
  const p=hardwareExample(),before=design(p)
  for(const handle of ['knob','bar','edge']){
    const q=readProject({...p,handle}),m=design(q)
    assert.equal(q.handle,handle)
    assert.equal(m.parts.length,before.parts.length)
    assert.equal(m.parts.filter(o=>o.handle===handle).length,5)
    const list=compileMotion(m,null,'CF1.1').active.filter(r=>r.o.role==='handle')
    assert.ok(list.length>=1)
    assert.ok(list.every(r=>r.group==='CF1.1'&&r.o.xyz[2]>=q.t))
    assert.doesNotMatch(exportOBJ(m),/^o MANIGLIA_/m)
    for(const mode of ['assembly','exploded']){
      const obj=exportOBJ(m,mode,q)
      for(const id of ['A2.1','A2.2','CF1.1','CF1.2','CF1.3'])assert.ok(obj.includes('o MANIGLIA_'+id+'_1\n'))
    }
  }
  assert.throws(()=>readProject({...p,handle:'othertype'}),/manigli/)
})

test('La scelta della presa nell’editor conserva le quote su misura e sostituisce la maniglia applicata',()=>{
  const p={...hardwareExample(),handle:'knob'}
  const change=(q,handle)=>{
    const data={stack:'none',doors:'2',hinges:'no',frontT:'0',gap:'2',handle}
    return readProject(editBay(q,1,key=>data[key]))
  }
  const tray=change(p,'recess-tray')
  assert.equal(tray.handle,'none')
  assert.deepEqual(tray.recess,recessDefaults('tray'))
  assert.equal(design(tray).parts.filter(o=>o.recess).length,5)
  Object.assign(tray.recess,{scope:'door',edge:55,depth:11})
  assert.deepEqual(change(tray,'recess-tray').recess,tray.recess)
  const bar=change(tray,'bar')
  assert.equal(bar.handle,'bar')
  assert.equal(bar.recess,undefined)
  assert.equal(change(tray,'none').recess,undefined)
})
