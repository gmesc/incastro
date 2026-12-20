import test from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {design,readProject,hardwareExample,concealedExample,stockOf,round,fmt} from '../src/mobile.js'
import {concealedDefaults,hardwareRows,guideCenters,holeCoords,drillFace,backOutline} from '../src/ferramenta.js'
import {editBay,hardwareForm} from '../src/frontali.js'
import {profileData} from '../src/editorferramenta.js'
import {recognize} from '../src/riconoscimento.js'
import {readReference} from '../src/riferimento.js'
import {featureText} from '../src/importazione.js'
import {exportOBJ} from '../src/scambio.js'
import {sectionAt,sectionStops,faceCamera} from '../src/sezione.js'
import {motions,hardwareMeshes} from '../src/ferramenta3d.js'
import {drawingBook,pageSVG} from '../src/tavole.js'
import {drillStrips,stripSVG} from '../src/riscontri.js'
import {generateModule,newKitchen,assemble,batchDrawings,readKitchen} from '../src/cucina.js'
import {compare} from '../src/assistente.js'
import {plan} from '../src/tagli.js'

const get=(m,id)=>m.parts.find(o=>o.id===id)
const clean=m=>{assert.deepEqual(m.issues,[]);assert.deepEqual(m.hardwareIssues,[])}
const drawer=p=>p.bays[0].drawers
const ends=(o,k)=>round(o.xyz[k]+o.size[k])
const numbers=(list,fields)=>list.map(h=>fields.map(key=>h[key]))
const area=cap=>cap.patches.reduce((s,[x,y,X,Y])=>s+(X-x)*(Y-y),0)

test('Passaggio da laterale a scomparsa · fondo tra quattro pezzi e taglio a rettangolo intero del retro',()=>{
  const p=hardwareExample(),old=design(p),r=drawer(p)
  r.concealed=concealedDefaults()
  const m=design(p)
  clean(m)
  assert.equal(m.parts.length,old.parts.length)
  assert.equal(m.notches.length,6)
  assert.equal(m.holes.length,56)
  assert.equal(m.holes.filter(o=>o.kind==='box').length,0)
  assert.deepEqual(m.drawers.map(q=>q.faceH),old.drawers.map(q=>q.faceH))
  assert.deepEqual(m.drawers.map(q=>q.sideH),old.drawers.map(q=>q.sideH+6))
  const layout=plan(m.parts,stockOf(p))
  assert.deepEqual(layout.unplaced,[])
  for(const d of m.drawers){
    const [l,b,f,r,i]=[d.left,d.back,d.floor,d.right,d.inner].map(id=>get(m,id))
    assert.equal(l.xyz[0]-m.openings[0].x,6)
    assert.deepEqual([f.a,f.b,f.t],[488,420,6])
    assert.equal(ends(l,0),f.xyz[0])
    assert.equal(ends(f,0),r.xyz[0])
    assert.equal(ends(b,2),f.xyz[2])
    assert.equal(ends(f,2),i.xyz[2])
    assert.equal(f.xyz[1]-l.xyz[1],14)
    assert.deepEqual(b.notches.map(n=>[n.u,n.w,n.h,n.depth]),[[0,36,14,15],[452,36,14,15]])
    for(const part of [f,b]){
      const items=layout.sheets.flatMap(s=>s.items.filter(o=>o.id===part.id))
      assert.equal(items.length,1)
      const item=items[0]
      assert.equal(item.w*item.h,part.a*part.b)
    }
  }
})

test('Quote speculari assolute su CR, CB e montanti. Stessa faccia, stesso centro in 3D, CSV, pagina e riscontro',()=>{
  const p=concealedExample(),r=drawer(p)
  Object.assign(r.concealed,{notchOffset:1.5,notchW:35.5,notchH:16.4,hookX:11.5,hookY:26.6,hookD:5,hookDepth:9.9,
    clipHoles:[[46.5,14],[61.5,22.5],[77.5,19.5]],clipD:2.6,clipDepth:3.5})
  const m=design(p),b=get(m,'CR1.1'),f=get(m,'CB1.1')
  clean(m)
  assert.deepEqual(numbers(m.holesByPart[b.id],['u','v','axis','sign']),[[11.5,26.6,2,1],[508.5,26.6,2,1]])
  assert.deepEqual(numbers(m.holesByPart[f.id],['u','v']),[[46.5,14],[61.5,22.5],[77.5,19.5],[473.5,14],[458.5,22.5],[442.5,19.5]])
  assert.equal(m.holesByPart.F1[0].point[1],f.xyz[1]-r.concealed.axis)
  assert.deepEqual(faceCamera(b,'face','rear'),[0,0,-1])
  assert.deepEqual(faceCamera(f,'face','under'),[0,-1,0])
  assert.equal(backOutline(b).length,12)
  const pages=drawingBook(p,m,'hardware'),rows=hardwareRows(m)
  assert.equal(rows.length,m.holes.length+7)
  assert.ok(rows.every(q=>q.length===rows[0].length))
  assert.equal(pages.length,8)
  const marks=new Set()
  for(const page of pages){
    const o=page.piece,svg=pageSVG(page)
    assert.doesNotMatch(svg,/NaN|undefined|Infinity/)
    if(o.role==='drawerBottom'){
      assert.match(svg,/bordo anteriore del fondo/)
      assert.match(svg,/perpendicolari/)
    }
    if(o.notches){
      assert.match(svg,/2 × 35,5 × 16,4 mm/)
      assert.match(svg,/Rientro da ciascun lato 1,5 mm/)
      for(const n of o.notches){
        assert.ok(svg.includes('data-notch="'+n.id+'"'))
        const row=rows.find(q=>q.at(-1)===n.id)
        assert.deepEqual(row.slice(6,-1),[fmt(n.u),'0','','15','Basso','35,5','16,4'])
      }
    }
    for(const h of page.holes){
      assert.equal(h.point[h.axis],h.sign>0?o.xyz[h.axis]:ends(o,h.axis))
      assert.ok(svg.includes('data-hole="'+h.id+'"'))
      const row=rows.find(q=>q.at(-1)===h.id)
      assert.deepEqual(row.slice(6,10),[h.u,h.v,h.d,h.depth].map(fmt))
      assert.equal(row[10],h.axis===1?'Fronte del fondo':'Basso')
      const {u,v}=holeCoords(o,h)
      assert.deepEqual([u,v],[h.u,h.v])
    }
    for(const strip of drillStrips(p,m,o)){
      const {w,h,reverse}=drillFace(o,strip.face.side)
      assert.equal(strip.reverse,reverse)
      if(strip.face.side==='under')assert.match(stripSVG(strip),/dal fronte del fondo/)
      if(strip.face.side==='rear')assert.match(stripSVG(strip),/data-notch=/)
      assert.ok(strip.u0+strip.w<=w+.001&&strip.v0+strip.h<=h+.001)
      for(const hole of strip.holes){
        assert.ok(hole.u-hole.d/2>=strip.u0&&hole.v-hole.d/2>=strip.v0)
        assert.ok(hole.u+hole.d/2<=strip.u0+strip.w+.001&&hole.v+hole.d/2<=strip.v0+strip.h+.001)
        marks.add(hole.id)
      }
    }
  }
  assert.equal(marks.size,m.holes.length)
})

test('Blocco solidale in caso di interferenza, lato errato, scasso stretto, gancio passante o fondo troppo sottile',()=>{
  for(const [fields,re] of [
    [{notchOffset:3},/passare/],[{notchW:22},/passare/],[{notchW:260},/troppo grandi/],
    [{notchH:13},/passare/],[{notchH:18},/tocca lo scasso/],[{hookDepth:15},/cieco/],
    [{hookX:1},/bordo/],[{hookY:16},/tocca lo scasso/],[{railH:27},/Spazio/],[{axis:19},/esce dalla guida/],
    [{clipDepth:6},/cieco/],[{clipHoles:[[18,18]]},/incontra il binario/],
    [{clipHoles:[[44,3],[46,3]]},/si incontrano/],[{clipHoles:[[44,440]]},/bordo/]
  ]){
    const p=concealedExample()
    Object.assign(drawer(p).concealed,fields)
    const m=design(p)
    assert.match(m.hardwareIssues.join(' '),re)
    assert.deepEqual(m.holes,[])
    assert.deepEqual(m.notches,[])
    assert.ok(!m.parts.some(o=>o.notches))
    assert.throws(()=>hardwareRows(m))
    assert.deepEqual(drawingBook(p,m,'hardware'),[])
  }
  const p=concealedExample()
  drawer(p).length=425
  assert.match(design(p).hardwareIssues.join(' '),/raggiungere il retro/)
  drawer(p).height=19
  assert.throws(()=>design(p),/fondo rialzato/)
})

test('Soli scassi · tavola del retro anche senza fori, OBJ e sezioni senza DOMINO',()=>{
  const p=concealedExample(),r=drawer(p)
  p.method='none'
  r.caseD=r.concealed.clipD=r.concealed.hookD=0
  const m=design(p),o=get(m,'CR1.1')
  clean(m)
  assert.equal(m.holes.length,0)
  assert.equal(m.notches.length,6)
  const pages=drawingBook(p,m,'hardware')
  assert.equal(pages.length,3)
  assert.ok(pages.every(pg=>pageSVG(pg).includes('Scassi passanti')&&!/NaN|undefined|Infinity/.test(pageSVG(pg))))
  assert.equal(hardwareRows(m).length,7)
  assert.notEqual(exportOBJ(m,'mortises'),exportOBJ(m,'panels'))
  const stop=sectionStops(m).find(s=>s.name.includes('Scassi'))
  assert.equal(area(sectionAt(m,stop.at).pieces.find(q=>q.part===o)),o.a*o.b-2*36*14)
  r.concealed.hookD=6
  const withHooks=design(p)
  const sec=sectionAt(withHooks,445).pieces.find(q=>q.part.id===o.id)
  assert.ok(Math.abs(area(sec)-(o.a*o.b-2*36*14-18*Math.PI))<.5)
})

test('Impostazione per binario da 0 a 16, schemi manuali e centri automatici liberi dalle mortase',()=>{
  const p=concealedExample(),r=drawer(p)
  r.caseHoles=[]
  for(const n of [0,1,2,3,4,5,8,16]){
    r.caseN=n
    const m=design(p)
    clean(m)
    assert.equal(m.holes.filter(o=>o.kind==='case').length,6*n)
    const xs=new Set(m.holes.filter(o=>o.kind==='case').map(q=>q.u))
    assert.equal(xs.size,n)
  }
  r.caseHoles=[[422,0]]
  assert.match(design(p).hardwareIssues.join(' '),/DOMINO/)
  assert.deepEqual(guideCenters(r,'case',450),[[422,0]])
  delete r.concealed
  r.caseHoles=[];r.caseN=4;r.boxHoles=[];r.boxN=1
  const m=design(p)
  clean(m)
  assert.equal(m.holes.length,30)
  assert.equal(m.holesByPart['CS1.1'][0].u,225)
  r.boxN=0
  assert.equal(design(p).holes.length,24)
})

test('Editor e libreria · profilo riutilizzabile, valori specifici del vano conservati e vecchi file leggibili',()=>{
  const p=concealedExample(),b=p.bays[0],r=b.drawers
  const form=hardwareForm(p,0)
  assert.doesNotMatch(form,/undefined|NaN/)
  assert.match(form,/Fori per binario · mobile/)
  const prof=profileData(b,'guide')
  assert.equal(prof.hidden,true)
  assert.equal(prof.values['c.notchW'],'36')
  for(const key of ['r.count','r.depth','r.heights','r.boxN'])assert.ok(!(key in prof.values))
  const h=profileData(hardwareExample().bays[1],'hinge')
  assert.equal(h.values['h.cup'],'35')
  assert.ok(!('h.hand' in h.values))
  const fields={...prof.values,runner:'hidden',stack:'full',gap:'2',frontT:'0','r.count':'2','r.heights':'',
    'r.depth':'450','r.sideT':'15','r.floorT':'6','r.height':'0','r.under':'14','r.over':'20','r.rear':'10','r.gap':'ignorer'}
  const copy=editBay(p,0,key=>fields[key])
  assert.equal(drawer(copy).count,2)
  assert.equal(drawer(copy).gap,12.7)
  assert.equal(r.count,3)
  clean(design(copy))
  const reloaded=readProject(JSON.parse(JSON.stringify(copy)))
  assert.deepEqual(reloaded,copy)
  const old=hardwareExample(),lat=drawer(old)
  delete lat.caseN;delete lat.boxN;delete old.estimate.notch
  assert.equal(design(readProject(old)).holes.length,56)
  for(const bad of [{caseN:17},{boxN:-1},{caseN:1.5},{concealed:null},{concealed:{...r.concealed,clipHoles:[[11,-1]]}}]){
    assert.throws(()=>readProject({...p,bays:[{...b,drawers:{...r,...bad}}]}))
  }
  r.concealed.foreign='da scartare'
  assert.ok(!('foreign' in drawer(readProject(p)).concealed))
})

test('Cucina · profili diversi nella stessa composizione, coordinate locali, abbinamenti e guide mobili',()=>{
  const file=newKitchen()
  const u=generateModule('drawers')
  drawer(u.q).concealed=concealedDefaults()
  file.modules.push(u,generateModule('drawers'))
  const result=assemble(readKitchen(JSON.parse(JSON.stringify(file)))),m=result.model
  clean(m)
  assert.equal(m.notches.length,6)
  for(const slide of m.slides.filter(o=>o.hidden)){
    const h=m.holes.find(q=>q.group===slide.group&&q.kind==='hook')
    assert.deepEqual(slide.hidden.hook,h.point)
    assert.deepEqual(slide.hidden.clips,m.holes.filter(q=>q.group===slide.group&&q.kind==='clip').map(q=>q.point))
  }
  for(const h of m.holes){
    const {u,v}=holeCoords(get(m,h.part),h)
    assert.deepEqual([u,v],[h.u,h.v])
  }
  const pages=batchDrawings(result),items=pages.flatMap(pg=>pg.piece.notches||[])
  assert.deepEqual(items,m.notches)
  assert.ok(items.every(o=>[o.part,o.id,o.group,o.other].every(k=>k.startsWith('M02-'))))
  const obj=exportOBJ(m,'assembly')
  assert.doesNotMatch(obj,/NaN|Infinity/)
  for(const pos of [0,.5,1]){
    const root=new Group()
    hardwareMeshes(root,m,motions(m,pos))
    assert.ok(root.children.every(o=>o.instanceMatrix.array.every(Number.isFinite)))
  }
  const scenario=compare(u.q).current
  assert.equal(scenario.tools.find(q=>q.unit==='scassi').minutes,6*u.q.estimate.notch)
})

test('Rilettura OBJ · riconosciuti tutti i pannelli, gli scassi negli angoli e quelli rientrati',async()=>{
  for(const offset of [0,1.5]){
    const p=concealedExample()
    drawer(p).concealed.notchOffset=offset
    const m=design(p),file=new File([exportOBJ(m,'assembly')],'Cassettiera.obj')
    const read=recognize(await readReference(file))
    assert.equal(read.panels.length,m.parts.length)
    assert.equal(read.unknown,0)
    assert.equal(read.collisions,0)
    const features=read.panels.flatMap(o=>o.features.map(q=>featureText(o,q)))
    assert.equal(features.filter(t=>t.includes('Scasso passante 36 × 14')).length,6)
    assert.equal(features.filter(t=>t.startsWith('Foro')).length,36)
  }
})
