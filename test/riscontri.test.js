import test from 'node:test'
import assert from 'node:assert/strict'
import {design,dominoExample,round} from '../src/mobile.js'
import {newProject} from './storico.js'
import {strips,stripSVG,standaloneStrips} from '../src/riscontri.js'

test('Su ogni riga dei riscontri ogni centro è primario una volta sola e l’asola entra intera',()=>{
  for(const d of [230,240,240.1,440,440.1,675,802.2,1799.9]){
    const p={...dominoExample(),d,t:22}
    p.domino.pitch=195;p.domino.fit='wide';p.margin=30;p.domino.step=100
    const m=design(p)
    assert.equal(m.issues.length,0)
    for(const part of m.parts){
      const pages=strips(p,m,part),centers=[]
      for(const pg of pages){
        assert.ok(pg.start>=0&&pg.end<=part.b&&pg.end-pg.start<=240.001)
        if(pg.n){
          const prev=pages[pg.index-2]
          assert.equal(prev.batch,pg.batch)
          assert.equal(prev.hi,pg.lo)
          assert.equal(round(prev.end-pg.start),40)
        }
        for(const row of pg.group){
          for(const c of row.centers||[]){
            if(c.z<pg.lo||c.z>=pg.hi)continue
            assert.ok(c.z-c.width/2>=pg.start)
            assert.ok(c.z+c.width/2<=pg.end)
            centers.push(c.id)
          }
        }
      }
      assert.deepEqual(centers.sort(),(m.byPart[part.id]||[]).map(v=>v.id).sort())
    }
  }
})
test('F1 con riferimenti di calibrazione, lembo e limiti effettivi della cava',()=>{
  const p=dominoExample(),m=design(p),rows=strips(p,m,m.parts[0])
  assert.equal(rows.length,4)
  const sheet=stripSVG(rows.at(-1))
  assert.match(sheet,/width="276mm" height="189mm" viewBox="0 0 276 189"/)
  assert.match(sheet,/M140 26L240 26/)
  assert.match(sheet,/width="10" height="10"/)
  assert.match(sheet,/341,7  e  348/)
  assert.match(sheet,/width="6.3" height="12"/)
  const out=standaloneStrips(p,rows)
  assert.match(out,/@page\{size:A4 landscape/)
  assert.doesNotMatch(out,/<script|<iframe|<foreignObject|NaN|undefined/)
})
test('I riscontri restano disabilitati sui pannelli lisci e sui giunti sospesi',()=>{
  for(const p of [{...newProject(),method:'none'},{...dominoExample(),t:11}]){
    const m=design(p)
    assert.ok(m.parts.every(o=>!strips(p,m,o).length))
  }
})
