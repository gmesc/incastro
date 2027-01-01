import test from 'node:test'
import assert from 'node:assert/strict'
import {design,dominoExample,round} from '../src/mobile.js'
import {newProject} from './storico.js'
import {drawingBook,panelPages,pageSVG,standaloneDrawings,printDrawings} from '../src/tavole.js'
import {machineSetup,depthPair} from '../src/impostazioni-domino.js'

function checkProject(p){
  const m=design(p)
  const pages=drawingBook(p,m)
  assert.deepEqual([...new Set(pages.map(pg=>pg.piece.id))],m.parts.map(o=>o.id))
  const pairs=[]
  for(const page of pages){
    const {piece:o}=page
    assert.ok(page.lines.length<=6)
    const svg=pageSVG(page)
    assert.doesNotMatch(svg,/NaN|undefined|Infinity|<script|<foreignObject/i)
    assert.match(svg,/viewBox="0 0 277 190"/)
    for(const row of page.lines){
      assert.ok(row.centers.length<=6)
      const hole=m.byPart[o.id].find(h=>h.joint===row.joint)
      const axis=3-hole.axis-row.run
      assert.equal(row.from,['sinistra','basso','fronte'][axis])
      for(const c of row.centers){
        pairs.push(c.id+' '+o.id)
        const slot=m.byPart[o.id].find(h=>h.id===c.id)
        assert.equal(slot.face,row.face)
        assert.equal(row.side,slot.side)
        const coord=k=>round(k===2?o.xyz[2]+o.size[2]-slot.point[2]:slot.point[k]-o.xyz[k])
        assert.equal(row.at,coord(axis))
        assert.equal(c.z,coord(row.run))
        assert.equal(row.d,slot.d)
        assert.equal(row.depth,slot.depth)
        assert.equal(row.stop,slot.stop)
        assert.equal(c.width,slot.width)
        if(row.face)assert.equal(page.face.side,row.side)
      }
    }
    if(page.groove){
      assert.equal(page.groove.length,o.a)
      assert.equal(page.face.side,o.groove.face)
      assert.equal(page.groove.width,round(p.back+p.groove.clearance))
    }
  }
  assert.deepEqual(pairs.sort(),m.mortises.map(h=>h.id+' '+h.part).sort())
  assert.equal(pages.filter(p=>p.groove&&!p.grooveRepeat).length,m.groove?4:0)
  return {pages,m}
}

test('La tavola DOMINO rimanda alla cava locale della schiena solo sulla faccia lavorata',()=>{
  const p=dominoExample(),m=design(p),fianco=m.parts.find(o=>o.id==='F1')
  const faccia=panelPages(p,m,fianco)[0].face.side
  delete fianco.groove
  const cava={source:'S1',type:'back',face:faccia,offset:28,width:6.3,depth:8,start:17.5,length:400,bit:6}
  fianco.routes=[cava]
  const pagine=panelPages(p,m,fianco)
  assert.ok(pagine.some(pagina=>pagina.routes?.includes(cava)))
  assert.match(pageSVG(pagine[0]),/Cava per la schiena · vedi tavola Fresature/)
  assert.doesNotMatch(pageSVG(pagine[0]),/Nessuna scanalatura/)
  fianco.routes=[{...cava,face:faccia==='sx'?'dx':'sx'}]
  assert.match(pageSVG(panelPages(p,m,fianco)[0]),/Nessuna scanalatura/)
  fianco.routes=[{...cava,type:'track'}]
  assert.doesNotMatch(pageSVG(panelPages(p,m,fianco)[0]),/Cava per la schiena/)
})

test('Libreria con schiena in cava · 17 pannelli, 19 tavole e 100 riferimenti univoci',()=>{
  const p=dominoExample(),{m,pages}=checkProject(p)
  assert.equal(pages.length,19)
  assert.equal(m.mortises.length,100)
  const sides=pages.filter(q=>q.piece.id==='D1')
  assert.deepEqual(sides.map(q=>q.face.side),['sx','dx'])
  assert.notEqual(sides[0].face.down,sides[1].face.down)
  assert.deepEqual(sides.map(q=>q.lines.filter(r=>!r.face).length),[2,0])
  const f1=pages[0],svg=pageSVG(f1)
  for(const value of ['310,8','50  ·  170,4  ·  290,7','341,7  e  348','19 / 25','G9'])assert.ok(svg.includes(value))
  assert.equal(drawingBook(p,m,'D1').length,2)
  assert.equal(drawingBook(p,m,'milled').length,18)
  assert.equal((printDrawings(pages).match(/class="tp-sheet"/g)||[]).length,pages.length)
})

test('Le tavole seguono le quattro battute di montaggio e i riferimenti non centrati',()=>{
  for(const topFit of ['between','cover'])for(const bottomFit of ['between','cover'])for(const reference of ['low','center','high']){
    const p=Object.assign(dominoExample(),{bottomFit,topFit,t:23})
    p.domino.reference=reference
    p.domino.fit='wide'
    const {m}=checkProject(p)
    assert.equal(m.issues.length,0)
    for(const h of m.mortises)if(!h.face)assert.equal(round(h.point[3-h.axis-(h.run??2)]-m.parts.find(o=>o.id===h.part).xyz[3-h.axis-(h.run??2)]),reference==='low'?10:reference==='high'?13:11.5)
  }
})

test('Distinzione fra corsa della DF 500 e scavo effettivo con fresa da 4',()=>{
  const p={...newProject(),t:14}
  const {pages}=checkProject(p)
  for(const row of pages.flatMap(pg=>pg.lines)){
    assert.equal(row.depth,10)
    assert.equal(row.stop,20)
    assert.equal(row.d,4)
  }
})

test('Regolazioni per DF 500 e DF 700, con battute abbinate alle quote effettive',()=>{
  assert.deepEqual(depthPair({},6,40,16),{edgeDepth:25,faceDepth:15})
  assert.deepEqual(depthPair({depthMode:'shallow'},6,40,16),{edgeDepth:28,faceDepth:12})
  assert.deepEqual(depthPair({depthMode:'shallow',machine:'xl'},8,50,27),{edgeDepth:35,faceDepth:15})
  assert.equal(depthPair({},5,30,14),undefined)
  const p={...newProject(),t:20}
  Object.assign(p.domino,{mode:'manual',size:'6x40',depthMode:'shallow',fit:'play'})
  const {m,pages}=checkProject(p)
  assert.equal(m.issues.length,0)
  assert.ok(m.joints.every(j=>j.profile.edgeStop===28&&j.profile.faceStop===12))
  const printed=pages.map(pageSVG).join('')
  assert.match(printed,/slitta 20 mm \(spessore\)/)
  assert.match(printed,/0° · suola contro regolo/)
  assert.match(printed,/Pos\. 1 · stretta → Pos\. 2 · \+6/)
  const coast=pages.flatMap(page=>page.lines).find(row=>!row.face)
  const xl={...coast,machine:'xl',d:8,at:15,stop:35,depth:35,span:300,centers:[{z:50,width:21.5},{z:263,width:21.5},{z:150,width:21.5}]}
  const setup=machineSetup(xl,{t:30},'stops')
  assert.match(setup.support,/slitta 15 mm$/)
  assert.deepEqual(setup.centers.map(o=>o.position),[
    'perno 1 su fronte','perno 2 su retro','tacca centrale del pianetto'
  ])
  assert.match(machineSetup({...xl,face:true,at:8,crossSpan:100},{t:30}).support,/23 mm .*asse −15/)
  const center=machineSetup({...coast,at:9.5,centers:[{z:20,width:19}]},{t:19},'support')
  assert.match(center.support,/scala 9,5 mm$/)
  assert.match(center.marks,/battuta supplementare 20/)
  assert.match(machineSetup({...coast,centers:[{z:37,width:19}]},{t:20},'marks').marks,/finestrella/)
})
test('Massima densità · nessun centro duplicato o perso fra continuazioni',()=>{
  const p={...newProject(),w:3700,h:3550,d:1795,backMode:'groove',t:25,bays:Array.from({length:6},()=>({doors:2,n:12,levels:[]}))}
  p.domino.pitch=105
  const {pages,m}=checkProject(p)
  assert.equal(m.issues.length,0)
  assert.ok(m.mortises.length>4000)
  assert.ok(pages.some(pg=>pg.total>6))
  assert.ok(pages.some(pg=>pg.grooveRepeat))
})
test('Pezzi senza scavi, giunti non producibili e disattivazione esplicita rimangono distinti',()=>{
  const p={...newProject(1),t:10}
  const {pages,m}=checkProject(p)
  assert.equal(m.issues.length,1)
  for(const pg of pages)assert.match(pageSVG(pg),/PIANO DOMINO SOSPESO/)
  const off={...p,method:'none'}
  const out=checkProject(off)
  assert.equal(drawingBook(off,out.m,'milled').length,0)
  assert.match(pageSVG(out.pages[0]),/DOMINO disattivato/)
  const flat=checkProject(newProject(1))
  assert.match(pageSVG(flat.pages.find(pg=>pg.piece.role==='door')),/Nessuna mortasa DOMINO/)
})

test('Un fascicolo autonomo contiene solo diagrammi vettoriali e testo del progetto protetto',()=>{
  const p={...newProject(),name:'A & B </title><script>1</script>"'}
  const m=design(p)
  const book=standaloneDrawings(p,panelPages(p,m,m.parts[0]))
  assert.doesNotMatch(book,/<script|<img|<iframe|<foreignObject|\shref=|src=/i)
  assert.match(book,/A &amp; B &lt;\/title&gt;/)
  assert.match(book,/size:A4 landscape/)
})
