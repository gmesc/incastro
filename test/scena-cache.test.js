import {test} from 'node:test'
import assert from 'node:assert/strict'
import {design} from '../src/mobile.js'
import {newProject} from './storico.js'
import {panelCache} from '../src/engine/panels.js'
import {allPockets} from '../src/ferramenta.js'

test('Scena · conserva i solidi invariati, rinnova i contorni delle forature e libera gli oggetti rimossi',()=>{
  const p=newProject(),m=design(p),store=panelCache()
  const collect=model=>{
    store.begin()
    const next=model.parts.map((o,i)=>store.panel(p,model,o,i,true,model.byPart[o.id]?allPockets(model,o.id):null))
    store.finish()
    return next
  }
  const before=collect(m)
  const next=structuredClone(m),i=next.parts.findIndex(o=>next.byPart[o.id])
  const first=next.byPart[next.parts[i].id][0]
  first.depth-=1
  let disposed=0
  before[i].geo.addEventListener('dispose',()=>disposed++)
  const after=collect(next)
  assert.equal(disposed,1)
  for(let j=0;j<after.length;j++){
    assert.equal(before[j].geo===after[j].geo,j!==i)
    assert.equal(before[j].edges===after[j].edges,j!==i)
  }
  assert.equal(store.stats().reused,m.parts.length-1)
  after[0].edges.addEventListener('dispose',()=>disposed++)
  collect({...m,parts:[]})
  assert.equal(disposed,2)
  assert.equal(store.stats().pieces,0)
})
