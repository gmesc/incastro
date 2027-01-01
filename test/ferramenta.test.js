import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Group} from 'three'
import {hardwareExample,design,readProject,stockOf,round,fmt} from '../src/mobile.js'
import {newProject} from './storico.js'
import {hingeDefaults,drawerDefaults,allPockets,holeCoords,hardwareRows} from '../src/ferramenta.js'
import {motions,hardwareMeshes} from '../src/ferramenta3d.js'
import {editBay,parsePattern} from '../src/frontali.js'
import {readReference} from '../src/riferimento.js'
import {recognize} from '../src/riconoscimento.js'
import {sectionAt,sectionStops,faceCamera} from '../src/sezione.js'
import {exportOBJ} from '../src/scambio.js'
import {plan} from '../src/tagli.js'
import {drawingBook,pageSVG,standaloneDrawings} from '../src/tavole.js'
import {book} from '../src/stampa.js'
import {strips,drillStrips,stripSVG,standaloneStrips} from '../src/riscontri.js'
import {newKitchen,assemble,batchDrawings,generateModule,shellOf,readKitchen} from '../src/cucina.js'
import {compare} from '../src/assistente.js'
import {comparisonRows} from '../src/confronto.js'
import {comparisonBook,kitchenBook} from '../src/rapporti.js'

const near=(a,b,tol=.00001)=>assert.ok(Math.abs(a-b)<tol,a+' ≠ '+b)
const get=(m,id)=>m.parts.find(o=>o.id===id)
const opening=(n=1)=>({n,doors:2,levels:[],hinge:hingeDefaults()})
const dresser=()=>({n:0,doors:0,levels:[],drawers:drawerDefaults()})
const testCase=(...bays)=>({...newProject(1),w:1200,h:920,d:520,base:80,t:19,backMode:'groove',bays})
const ok=m=>{assert.deepEqual(m.issues,[]);assert.deepEqual(m.hardwareIssues,[])}
const end=(o,k)=>round(o.xyz[k]+o.size[k])

function bounds(m){
  for(const [i,a] of m.parts.entries()){
    assert.ok(a.size.every(v=>v>0))
    assert.deepEqual([a.a,a.b,a.t].sort(),[...a.size].sort())
    for(const b of m.parts.slice(i+1)){
      if(a.groove&&b.role==='back'){
        assert.ok(b.xyz[2]>=a.xyz[2]+m.groove.offset-.001&&end(b,2)<=a.xyz[2]+m.groove.offset+m.groove.width+.001)
        const k=a.kind==='V'?0:1
        assert.ok(Math.min(end(a,k),end(b,k))-Math.max(a.xyz[k],b.xyz[k])<=m.groove.depth+.001)
        continue
      }
      assert.ok(a.xyz.some((v,k)=>v>=end(b,k)-.0001||b.xyz[k]>=end(a,k)-.0001),a.id+' interseca '+b.id)
    }
  }
  for(const h of m.holes){
    const o=get(m,h.part)
    near(h.point[h.axis],h.sign===1?o.xyz[h.axis]:end(o,h.axis))
    assert.ok(h.depth<o.t)
    for(const [k,v] of h.point.entries())if(k!==h.axis)
      assert.ok(v-h.d/2>o.xyz[k]&&v+h.d/2<end(o,k))
  }
}

test('Madia di esempio · sei pannelli per cassetto, fondi applicati e piani di taglio separati',()=>{
  const p=hardwareExample(),m=design(p)
  ok(m);bounds(m)
  assert.equal(m.parts.length,31)
  assert.equal(m.holes.length,56)
  assert.equal(m.hinges.length,4);assert.equal(m.slides.length,6)
  assert.equal(m.mortises.length,56)
  assert.deepEqual(m.drawers.map(o=>o.faceH),[290,240,222])
  assert.deepEqual(m.drawers.map(o=>o.sideH),[235,202,167])
  for(const d of m.drawers){
    assert.equal(m.parts.filter(o=>o.drawer===d.code).length,6)
    const l=get(m,d.left),r=get(m,d.right),f=get(m,d.floor)
    near(l.xyz[0]-m.openings[0].x,12.7)
    near(get(m,'D1').xyz[0]-end(r,0),12.7)
    near(end(f,1),l.xyz[1])
    near(l.a,450);near(l.t,15);near(f.t,6)
    near(get(m,d.inner).a,474.6);near(f.a,504.6)
    assert.equal(get(m,d.face).kind,'P')
    assert.equal(l.kind,'T')
  }
  const layout=plan(m.parts,stockOf(p))
  assert.equal(layout.unplaced.length,0)
  assert.deepEqual(layout.sheets.map(s=>s.t).sort(),[15,19,19,6])
  assert.deepEqual(layout.sheets.flatMap(s=>s.items.map(o=>o.id)).sort(),m.parts.map(o=>o.id).sort())
  assert.match(book(p,m,layout),/56 fori/)
})

test('Vano misto · il ripiano delimita la pila, la fuga rispetta la copertura e il gioco non si accumula',()=>{
  for(const topFit of ['cover','between'])for(const bottomFit of ['cover','between']){
    const b={...opening(),levels:[391.7],drawers:{...drawerDefaults(),count:2,heights:[190.1]}}
    const p={...testCase(b),w:713.2,h:913.7,t:19.3,frontT:18.4,gap:2.7,topFit,bottomFit}
    const m=design(p)
    ok(m);bounds(m)
    const upper=get(m,'A1.1'),lower=get(m,'CF1.2'),mid=get(m,'R1.1')
    near(upper.xyz[1]-end(lower,1),p.gap)
    near((upper.xyz[1]+end(lower,1))/2,mid.xyz[1]+mid.t/2)
    near(end(upper,1),p.h-p.gap)
    near(m.D,p.d-p.frontT)
    near(upper.t,p.frontT);near(lower.t,p.frontT)
    near(get(m,'CF1.1').b,190.1)
    near(m.drawers[0].boxD,m.innerD-10)
    b.levels[0]+=20
    const n=design(p)
    near(get(n,'A1.1').a,upper.a-20)
    near(get(n,'CF1.2').b,lower.b+20)
    near(n.drawers[0].axis,m.drawers[0].axis)
  }
})

test('Profili indipendenti · la quota della sponda parte sopra il fondo, gli scarti restano locali',()=>{
  const p=testCase(dresser()),r=p.bays[0].drawers
  Object.assign(r,{count:1,sideT:13.7,floorT:8.1,axis:46.2,gap:15.5,setback:6,depth:440,length:420,
    caseHoles:[[39,-4],[280,3]],boxHoles:[[35,0],[180,7.5],[390,-5.5]],caseD:5,caseDepth:10,boxD:2.7,boxDepth:7})
  const m=design(p)
  ok(m);bounds(m)
  assert.equal(m.holes.length,10)
  assert.deepEqual(m.holesByPart['CS1.1'].map(h=>[h.u,h.v,h.d,h.depth]),[[35,38.1,2.7,7],[180,45.6,2.7,7],[390,32.6,2.7,7]])
  assert.deepEqual(m.holesByPart.F1.map(h=>[h.u,h.d,h.depth]),[[39,5,10],[280,5,10]])
  assert.equal(m.holesByPart.F1[0].sign,-1)
  assert.equal(m.holesByPart.F2[0].sign,1)
  assert.equal(m.holesByPart['CS1.1'][0].sign,1)
  near(m.holesByPart.F1[0].point[1],m.drawers[0].y+46.2-4)
  assert.deepEqual(parsePattern('37 165/-4  293/+1,5'),[[37,0],[165,-4],[293,1.5]])
  assert.throws(()=>parsePattern('127/1/3'))
  assert.throws(()=>parsePattern('NaN 1'))
})

test('Ante speculari · U dalla costa cerniere, V dal basso, scarto basetta e fori sulla faccia corretta',()=>{
  const p=testCase(opening(0)),h=p.bays[0].hinge
  Object.assign(h,{count:3,centers:[75,210,660],fixOffset:-9.5,plateShift:4,plateSetback:33,rim:4.5})
  const m=design(p)
  ok(m);bounds(m)
  for(const [id,hand,wall,face] of [['A1.1','sx','F1','dx'],['A1.2','dx','F2','sx']]){
    const d=get(m,id),list=m.holesByPart[id],cups=list.filter(h=>h.kind==='cup')
    assert.equal(d.hand,hand)
    assert.deepEqual(cups.map(c=>[c.u,c.v]),[[22,75],[22,210],[22,660]])
    assert.deepEqual(list.filter(c=>c.kind==='fix').map(c=>c.u),Array(6).fill(12.5))
    for(const c of cups){
      near(c.point[0],hand==='sx'?d.xyz[0]+22:end(d,0)-22)
      const pair=m.holesByPart[wall].filter(o=>o.group===c.group)
      assert.equal(pair.length,2)
      assert.ok(pair.every(o=>o.u===33&&o.side===face))
      near((pair[0].point[1]+pair[1].point[1])/2,c.point[1]+4)
      near(pair[1].v-pair[0].v,32)
      assert.equal(c.side,'inside')
    }
    assert.deepEqual(faceCamera(d,'face','inside'),[0,0,-1])
  }
  p.bays[0].doors=1;h.hand='dx'
  const right=design(p)
  assert.ok(right.holesByPart.F2)
  assert.equal(right.holesByPart.F1,undefined)
  assert.ok(right.hinges.every(c=>c.hand==='dx'))
})


test('Divisorio con file contrapposte · arresto atomico e ripristino dopo sfalsamento',()=>{
  const p=testCase(dresser(),dresser())
  const okModel=design(p)
  ok(okModel)
  assert.deepEqual(new Set(okModel.holesByPart.D1.map(h=>h.side)),new Set(['sx','dx']))
  p.bays[0].drawers.caseDepth=11
  const bad=design(p)
  assert.match(bad.hardwareIssues.join(' '),/D1.*Sfalsa/)
  assert.equal(bad.holes.length,0)
  assert.deepEqual(bad.holesByPart,{})
  assert.throws(()=>hardwareRows(bad))
  assert.equal(drawingBook(p,bad,'hardware').length,0)
  assert.ok(drawingBook(p,bad).every(pg=>pageSVG(pg).includes('FORATURE SOSPESE')))
  assert.equal(bad.mortises.length,okModel.mortises.length)
  p.bays[1].drawers.axis+=12
  ok(design(p))
  p.bays[1].drawers.axis-=12
  p.bays[0].drawers.caseDepth=10
  const thin=design(p)
  ok(thin)
  assert.ok(thin.hardwareWarnings.some(w=>w.includes('contrapposti')))
})
test('Rileva fori fuori sagoma, profondità passanti e interferenze con ripiano, cava, mortase o altri fori',()=>{
  for(const [patch,expected] of [
    [{rim:0},/bordo/],[{cupDepth:19},/cieco/],[{fixPitch:10,fixOffset:0},/si incontrano/],
    [{low:418},/ripiano/],[{plateSetback:485},/scanalatura/],
    [{plateSetback:50,plateShift:-64,platePitch:29},/DOMINO/],
    [{plateD:15,plateSetback:5},/fuori pannello/],
    [{centers:[120,96]},/crescere/],[{centers:[190,215]},/sovrapposti/]
  ]){
    const p=testCase(opening())
    Object.assign(p.bays[0].hinge,patch)
    const m=design(p)
    assert.match(m.hardwareIssues.join(' '),expected)
    assert.equal(m.holes.length,0)
  }
  for(const [patch,expected] of [
    [{boxDepth:15},/cieco/],[{boxHoles:[[37,32]]},/esce dalla guida/],[{axis:4},/altezza del cassetto/],
    [{length:452,setback:45},/rientrare/],[{caseHoles:[[40,0],[41,0]]},/si incontrano/]
  ]){
    const p=testCase(dresser())
    Object.assign(p.bays[0].drawers,patch)
    assert.match(design(p).hardwareIssues.join(' '),expected)
  }
})
test('Parametri errati respinti senza produrre pezzi impossibili, chiavi estranee rimosse',()=>{
  for(const patch of [{depth:500},{height:390},{count:0},{count:10},{sideT:0},{heights:[90,80,70]},
    {boxHoles:[['1',0]]},{caseHoles:Array(17).fill([30,0])},{caseHoles:[[-2,7]]},{axis:Infinity},{caseD:-1}]){
    const p=testCase(dresser())
    Object.assign(p.bays[0].drawers,patch)
    assert.throws(()=>design(p))
    assert.throws(()=>readProject(p))
  }
  const p=hardwareExample(),before=structuredClone(p)
  p.bays[0].drawers.extra='IGNORA'
  p.bays[1].hinge.extra='IGNORA'
  const copy=readProject(p)
  assert.deepEqual(copy,before)
  p.bays[0].drawers.caseHoles[0][1]=3
  assert.equal(copy.bays[0].drawers.caseHoles[0][1],0)
  const old=newProject(2)
  delete old.estimate.otherPrice
  const restored=readProject(old)
  assert.equal(design(restored).holes.length,0)
  assert.equal(design(restored).hinges.length,0)
  assert.ok(Number.isFinite(restored.estimate.otherPrice))
  assert.throws(()=>design({...p,frontT:2}))
  assert.throws(()=>design(testCase({...dresser(),doors:1})))
})


test('Fori personalizzati di tazza e basetta, esclusione selettiva e protezione dalla modifica involontaria',()=>{
  const p=testCase(opening(0)),h=p.bays[0].hinge
  h.fixHoles=[[10,23],[9,-21]]
  h.plateHoles=[[0,-16],[0,16],[30,0]]
  h.plateShift=2
  const m=design(p)
  ok(m)
  for(const door of ['A1.1','A1.2']){
    assert.deepEqual(m.holesByPart[door].slice(0,3).map(o=>[o.u,o.v]),[[21.5,90],[31.5,113],[30.5,69]])
  }
  assert.deepEqual(m.holesByPart.F1.slice(0,3).map(h=>[h.u,h.v]),[[37,78],[37,110],[67,94]])
  const fields={stack:'none',doors:'1',hinges:'yes',frontT:'17,5',gap:'2'}
  for(const [key,v] of Object.entries(h))fields['h.'+key]=Array.isArray(v)?v.map(q=>q.join('/')).join(' '):String(v)
  const q=editBay(p,0,key=>fields[key])
  assert.deepEqual(q.bays[0].hinge,h)
  assert.equal(q.frontT,17.5)
  assert.equal(p.frontT,undefined)
  q.bays[0].hinge.plateD=0;q.bays[0].hinge.fixD=0
  assert.deepEqual(design(q).holes.map(o=>o.kind),['cup','cup'])
  assert.equal(m.holes.length,24)
})

test('Tavole, CSV e viste in scala riportano lo stesso elenco di centri esattamente una volta',()=>{
  const p=hardwareExample(),m=design(p)
  const pages=drawingBook(p,m),drilled=drawingBook(p,m,'hardware')
  assert.equal(pages.length,35);assert.equal(drilled.length,12)
  assert.equal(drawingBook(p,m,'D1').length,3)
  assert.ok(drawingBook(p,m,'milled').some(pg=>pg.piece.id==='CS1.1'))
  const all=m.holes.map(o=>o.id).sort()
  assert.deepEqual(drilled.flatMap(pg=>pg.holes.map(o=>o.id)).sort(),all)
  const csv=hardwareRows(m)
  assert.equal(csv.length,57)
  const bands=m.parts.flatMap(o=>drillStrips(p,m,o))
  assert.deepEqual(bands.flatMap(pg=>pg.holes.map(o=>o.id)).sort(),all)
  for(const page of drilled){
    const svg=pageSVG(page)
    assert.match(svg,/Forature ferramenta/)
    assert.equal((svg.match(/data-hole=/g)||[]).length,page.holes.length)
    for(const h of page.holes){
      const q=csv.find(row=>row.at(-1)===h.id)
      assert.equal(q[0],page.piece.id)
      assert.equal(q[4],h.other);assert.equal(q[5],h.from)
      const {u,v}=holeCoords(page.piece,h)
      assert.deepEqual(q.slice(6,10),[u,v,h.d,h.depth].map(fmt))
      assert.ok(svg.includes('data-hole="'+h.id+'"'))
      assert.equal(h.side,page.face.side)
    }
  }
  for(const page of bands){
    const svg=stripSVG(page)
    assert.match(svg,/width="276mm" height="189mm" viewBox="0 0 276 189"/)
    assert.match(svg,/data-calibration="100"/)
    const {u0,v0,w,h,reverse}=page
    for(const o of page.holes){
      assert.ok(o.u-o.d/2>=u0&&o.v-o.d/2>=v0)
      assert.ok(o.u+o.d/2<=u0+w+.001&&o.v+o.d/2<=v0+h+.001)
      const x=round(130+(reverse?-1:1)*(o.u-u0-w/2)),y=round(95+h/2-o.v+v0)
      assert.ok(svg.includes('data-hole="'+o.id+'"><circle cx="'+x+'" cy="'+y+'" r="'+o.d/2+'"'))
    }
  }
  assert.ok(strips(p,m,get(m,'D1')).every(pg=>pg.group.every(o=>o.groove||o.code)))
  p.name='Prova </title><script>123</script>'
  const html=standaloneDrawings(p,drawingBook(p,m))+standaloneStrips(p,drillStrips(p,m,get(m,'A2.1')))
  assert.doesNotMatch(html,/NaN|undefined|Infinity|<script|<foreignObject/i)
})

test('Densità alta e doppia faccia sul divisorio, pagine successive senza duplicati',()=>{
  const p=testCase(dresser(),dresser())
  p.h=1640
  for(const b of p.bays)Object.assign(b.drawers,{count:8,caseHoles:Array.from({length:16},(_,i)=>[12+28*i,i%2?4:-4])})
  const m=design(p)
  ok(m);bounds(m)
  const pages=drawingBook(p,m,'D1').filter(a=>a.holes)
  assert.equal(pages.length,22)
  assert.equal(pages.flatMap(o=>o.holes).length,256)
  assert.equal(new Set(pages.flatMap(o=>o.holes.map(h=>h.id))).size,256)
  assert.ok(pages.every(q=>q.holes.length<=12&&!/NaN|undefined|Infinity/.test(pageSVG(q))))
})
test('Scorrimento solidale dei sei pezzi e rotazione verso il fronte delle due ante',()=>{
  const p=hardwareExample(),m=design(p)
  const transforms=motions(m,.5),point=new Vector3()
  const only=motions(m,.5,'CF1.2')
  for(const q of m.parts){
    if(q.drawer){
      const dz=m.drawers.find(d=>d.code===q.drawer).travel/2
      near(point.clone().applyMatrix4(transforms.get(q.id)).z,dz)
      near(point.clone().applyMatrix4(only.get(q.id)).z,q.drawer==='1.2'?dz:0)
    }else if(q.role==='door'){
      const fixed=new Vector3(q.pivot,q.xyz[1],0)
      near(fixed.clone().applyMatrix4(transforms.get(q.id)).distanceTo(fixed),0)
      const edge=q.hand==='sx'?end(q,0):q.xyz[0]
      assert.ok(new Vector3(edge,0,0).applyMatrix4(transforms.get(q.id)).z>0)
    }else assert.ok(!transforms.has(q.id))
  }
  const root=new Group()
  hardwareMeshes(root,m,transforms)
  assert.equal(root.children.length,2)
  for(const o of root.children){
    assert.ok(o.isInstancedMesh)
    assert.ok(o.instanceMatrix.array.every(Number.isFinite))
    o.dispose();o.material.dispose();o.geometry.dispose()
  }
})
test('Sezione e OBJ con sola ferramenta, senza DOMINO. Rilettura indipendente del modello lavorato',async()=>{
  const p=hardwareExample()
  p.method='none'
  const m=design(p),h=m.holesByPart.F1[0]
  const cap=sectionAt(m,h.u).pieces.find(a=>a.part.id==='F1')
  const area=cap.patches.reduce((s,[x,y,X,Y])=>s+(X-x)*(Y-y),0)
  near(area,get(m,'F1').a*p.t-3*h.d*h.depth)
  assert.ok(sectionStops(m).some(o=>o.at===h.u))
  for(const method of ['none','domino']){
    const project=design({...p,method}),obj=exportOBJ(project,'assembly')
    const r=recognize(await readReference(new File([obj],'Modello.obj')))
    assert.equal(r.panels.length,project.parts.length)
    assert.equal(r.collisions,0);assert.equal(r.unknown,0)
    const features=r.panels.flatMap(o=>o.features)
    assert.equal(features.filter(f=>f.type==='slot').length,project.mortises.length)
    assert.equal(features.filter(f=>f.type==='groove').length,4)
    const bores=features.filter(f=>f.type==='bore')
    assert.equal(bores.length,56)
    assert.deepEqual(bores.map(h=>round(h.depth)).sort(),project.holes.map(h=>h.depth).sort())
  }
})


test('Cucina · origini locali delle tavole e coordinate assolute di montanti, guide e cerniere restano distinte',()=>{
  const file=newKitchen(),p=hardwareExample()
  const cass=generateModule('drawers')
  assert.deepEqual(shellOf(cass.q),{w:600,h:720,d:560})
  file.modules.push(cass,{type:'custom',space:44,q:p})
  const k=readKitchen(JSON.parse(JSON.stringify(file))),r=assemble(k),m=r.model
  assert.deepEqual(k,file)
  assert.equal(m.holes.length,80)
  assert.equal(m.hardwareIssues.length,0)
  assert.ok(m.holes.every(o=>/^M0[23]-/.test(o.part)&&o.other.startsWith(o.part.slice(0,4))))
  const pages=batchDrawings(r)
  assert.equal(pages.flatMap(pg=>pg.holes||[]).length,m.holes.length)
  assert.deepEqual(pages.flatMap(pg=>pg.holes?.map(h=>h.id)||[]).sort(),m.holes.map(h=>h.id).sort())
  for(const h of m.holes){
    const o=get(m,h.part),coords=holeCoords(o,h)
    assert.deepEqual([coords.u,coords.v],[h.u,h.v])
    assert.ok(allPockets(m,h.part).includes(h))
  }
  assert.ok(m.hinges.every(h=>h.cup[0]>1200&&h.cup[2]<0))
  assert.ok(m.slides.every(o=>o.x>600))
  assert.ok(m.drawers.every(d=>get(m,d.face).drawer===d.code))
  assert.ok(motions(m,1).has('M03-CF1.1'))
  assert.match(kitchenBook(r),/Fori/)
  assert.ok(exportOBJ(m,'assembly').includes('o M03-CS1.2'))
  assert.ok(pages.filter(pg=>pg.holes).every(page=>page.holes.every(h=>h.group.startsWith(page.piece.id.slice(0,4)))))
})

test('Il preventivo conta coppie di guide, cerniere e fori. Ogni spessore ha un solo prezzo',()=>{
  const p=hardwareExample()
  Object.assign(p.estimate,{otherPrice:53,hingePrice:3.5,slidePrice:16,drill:.8,split:true})
  const report=compare(p),c=report.current
  assert.notEqual(c.status,'excluded')
  assert.equal(c.prices.other,53)
  assert.equal(c.prices.slides,48)
  assert.equal(c.prices.hinges,14)
  assert.equal(c.prices.back,p.estimate.backPrice)
  assert.equal(c.bores,56)
  assert.equal(c.tools.find(o=>o.unit==='fori').minutes,56*.8)
  assert.ok(report.rows.filter(q=>q.bay).every(q=>q.bay===2&&q.q.bays[2].hinge.hand==='dx'))
  const rows=comparisonRows(report)
  assert.ok(rows.every(row=>row.length===rows[0].length))
  assert.match(comparisonBook(p,report),/coppia di guide/)
  p.bays[1].hinge.cupDepth=24
  const blocked=compare(p)
  assert.equal(blocked.current.status,'excluded')
  assert.equal(blocked.current.cost,null)
  assert.match(blocked.current.reason,/Forature sospese/)
  assert.equal(blocked.recommended,undefined)
})
