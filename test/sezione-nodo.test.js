import test from 'node:test'
import assert from 'node:assert/strict'
import {newProject,design} from '../src/mobile.js'
import {wardrobe} from '../src/scelta-mobile.js'
import {editBack,changeGroup} from '../src/schiene-progetto.js'
import {correctionOptions} from '../src/scheda.js'
import {sectionNodes,sectionState,nodeDiagram} from '../src/sezione-nodo.js'
import {slideDefaults} from '../src/scorrevoli.js'
import {plinthDefaults} from '../src/rinforzi.js'

test('Sezione del nodo S1 su R1.1 · i volumi di cava e mortasa si sovrappongono e poi si separano',()=>{
  const p=wardrobe(newProject(),1200)
  editBack(p,'mixed')
  changeGroup(p,0,'t',19)
  const m=design(p),nodes=sectionNodes(m)
  assert.equal(nodes.length,1)
  const start=sectionState(nodes[0],m)
  assert.deepEqual(start.overlap,[.5,3])
  assert.equal(start.gap,0)
  const fixes=correctionOptions(p,m)
  for(const fix of fixes){
    const after=design(fix.q),end=sectionState(nodes[0],after)
    assert.ok(end.gap>0)
    assert.equal(end.part,'R1.1')
    if(fix.key==='depth')assert.equal(end.gap,1)
    const html=nodeDiagram(nodes,after,0,false,true)
    assert.match(html,/Dopo/)
    assert.doesNotMatch(html,/NaN|Infinity|undefined/)
  }
})
test('Sezioni fronte e retro su B1 · il rientro sposta il tassello, la correzione della pista cambia solo la profondità',()=>{
  const p=newProject()
  Object.assign(p,{t:20,back:6,backMode:'groove',baseToBottom:true,plinth:{...plinthDefaults(),mode:'flush'},
    sliding:{...slideDefaults(),system:'wood',lowCut:6,highCut:9}})
  const m=design(p),nodes=sectionNodes(m)
  assert.equal(nodes.length,2)
  const q=correctionOptions(p,m).find(o=>o.key==='combined').q
  const after=design(q)
  for(const [i,node] of nodes.entries()){
    const a=sectionState(node,m),b=sectionState(node,after)
    assert.ok(b.gap>0)
    if(a.edge==='Z2'){
      assert.equal(a.route.depth,b.route.depth)
      assert.ok(b.center>a.center)
    }else{
      assert.equal(a.center,b.center)
      assert.ok(a.route.depth>b.route.depth)
    }
    assert.match(nodeDiagram(nodes,after,i,true,true),/Prima/)
  }
})
