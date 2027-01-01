import test from 'node:test'
import assert from 'node:assert/strict'
import {design,insetExample,dominoExample,round} from '../src/mobile.js'
import {newProject} from './storico.js'
import {setHanging} from '../src/sospensioni.js'
import {sectionFrame,sectionMarks,coordinate,onCap,cutFeature,sliceModel,views,inSection} from '../src/viste.js'

const area=patches=>patches.reduce((s,[x,y,u,v])=>s+(u-x)*(v-y),0)

test('Sezione · profondità e segno seguono la vista scelta, in orbita si parte dal fronte',()=>{
  const p=newProject(),m=design(p)
  for(const [name,k,low,high] of [['side',0,0,p.w],['right',0,p.w,0],['top',1,p.h,0],
    ['bottom',1,0,p.h],['front',2,0,-p.d],['rear',2,-p.d,0],['iso',2,0,-p.d],[undefined,2,0,-p.d]]){
    const f=sectionFrame(p,m,name)
    assert.equal(f.axis,k)
    assert.equal(coordinate(f,0),low)
    assert.equal(coordinate(f,f.limit),high)
    assert.equal(f.sign,-views[f.view][k])
    const mid=coordinate(f,f.limit/2)
    assert.equal(inSection(f,f.limit/2,[mid,mid,mid]),true)
    assert.equal(inSection(f,f.limit/2,[low,low,low]),false)
    assert.equal(inSection(f,f.limit/2,[high,high,high]),true)
  }
})

test('Sezione · le coppie opposte coincidono a quote complementari, anche in corrispondenza di fori e tenoni',()=>{
  for(const p of [insetExample(),dominoExample()]){
    const m=design(p)
    for(const [a,b] of [['front','rear'],['side','right'],['top','bottom']]){
      const s=sectionFrame(p,m,a),d=sectionFrame(p,m,b)
      const marks=sectionMarks(m,s)
      assert.ok(marks.length)
      assert.ok(marks.every(o=>o.at>=0&&o.at<=s.limit))
      for(const x of [...marks.map(o=>o.at),10,61.75,s.limit/2]){
        const cut=sliceModel(m,s,x)
        assert.deepEqual(cut,sliceModel(m,d,round(s.limit-x)))
        for(const r of cut.pieces)assert.ok(area(r.patches)>=0)
      }
    }
  }
})
test('Sezione · un taglio orizzontale intercetta le cave, i tasselli e il piano della schiena',()=>{
  const p=dominoExample(),m=design(p),f=sectionFrame(p,m,'bottom')
  const {pieces}=sliceModel(m,f,125)
  const a=pieces.find(o=>o.part.id==='F1')
  assert.equal(round(area(a.patches)),round(p.t*m.D-m.groove.width*m.groove.depth))
  assert.ok(!onCap(a,p.t-1,-m.D+m.groove.offset+1))
  assert.ok(pieces.some(o=>o.part.id==='S1'))
  const peg=m.tenons[0]
  const s=sectionFrame(p,m,peg.axis?'bottom':'side')
  const bands=cutFeature(peg,s,peg.center[peg.axis],true)
  const expected=Math.PI*peg.d*peg.d/4+(peg.width-peg.d)*peg.d
  assert.ok(Math.abs(area(bands)-expected)<expected*.005)
  assert.equal(cutFeature(peg,s,peg.center[peg.axis]+peg.length,true).length,0)
})
test('Sezione · i due biselli rimangono complementari visti dal fianco',()=>{
  const p=newProject(2)
  setHanging(p,'mode','cleat')
  const m=design(p),f=sectionFrame(p,m,'side')
  const {pieces}=sliceModel(m,f,p.w/2),list=pieces.filter(o=>o.part.bevel)
  assert.equal(list.length,2)
  for(const a of list){
    assert.equal(a.polygon.length,4)
    const [y,z,Y,Z]=a.outline
    assert.ok(onCap(a,(y+Y)/2,(z+Z)/2))
    assert.ok(!onCap(a,a.part.bevel==='bottom'?y+.1:Y-.1,(z+Z)/2))
  }
})
