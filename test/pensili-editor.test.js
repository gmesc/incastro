import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {design,readProject} from '../src/mobile.js'
import {newProject} from './storico.js'
import {setHanging,hangerCenters,railCost} from '../src/sospensioni.js'
import {machinedGeometry} from '../src/incastri.js'
import {hardwareRows} from '../src/ferramenta.js'
import {drawingBook,pageSVG} from '../src/tavole.js'
import {compare} from '../src/assistente.js'
import {newKitchen,generateModule,readKitchen,assemble,batchDrawings} from '../src/cucina.js'
import {checkedProfile,wallCatalog,genericCatalog,catalogJSON,importCatalog} from '../src/catalogo.js'
import {wallProfile,editWall} from '../src/profilipensili.js'
import {specDefaults} from '../src/compatibilita.js'
import {wallGuess} from '../src/pdfpensili.js'
import {textSuggestions,geometryFields,dimensionFields,isolateView} from '../src/pdfquote.js'
import {mmPoint,assignShapes,vectorShapes,rasterShapes} from '../src/pdfsagome.js'
import {ocrProposals} from '../src/ocreditor.js'

function kit(cutSide=10,cutTop=15,w=800){
  const p={...newProject(2),w}
  setHanging(p,'mode','rail')
  Object.assign(p.hanging,{cutW:40,cutH:65,cutSide,cutTop,plateHoles:[[26,45],[40,61],[26,77]]})
  return p
}
const values=rows=>Object.fromEntries(rows.map(q=>[q.key,q.value]))
const getValues=(a,override={})=>{
  const form={'a.mode':'rail','a.kitPrice':'0','a.gap':'2'}
  for(const type of ['hanger','rail']){
    const {spec,values}=wallProfile(a,type)
    Object.assign(form,values)
    for(const [k,v] of Object.entries(spec))form[type+'.'+k]=String(v)
  }
  return k=>override[k]??form[k]
}

test('Pensili · il catalogo salva attaccaglia e binario separati, rifiuta quote estranee e scarta allegati',()=>{
  const catalog=importCatalog(wallCatalog(),importCatalog(genericCatalog()).list)
  assert.equal(catalog.list.length,5)
  assert.equal(importCatalog(wallCatalog(),catalog.list).duplicates,2)
  const a=kit().hanging
  a.railPoints=[[28,22],[480,22]]
  const parts=['hanger','rail'].map(type=>({name:'Prova',...wallProfile(a,type)}))
  parts[0].spec.pdf='scarto'
  parts[1].spec.price=14.50
  const json=catalogJSON(parts)
  assert.ok(!json.includes('scarto'))
  const {list:[bracket,rail]}=importCatalog(json)
  assert.equal(bracket.values['a.plateHoles'],'26/45  40/61  26/77')
  assert.equal(bracket.values['a.cutW'],'40')
  assert.equal(rail.values['a.railHoles'],'28/22  480/22')
  assert.equal(rail.spec.price,14.5)
  assert.throws(()=>checkedProfile({...rail,values:{...rail.values,'a.cutW':'12'}}),/sconosciuto/)
  assert.throws(()=>checkedProfile({...bracket,values:{...bracket.values,'a.cutH':'0'}}),/scasso/)
  assert.throws(()=>checkedProfile({...rail,spec:{...rail.spec,minWidth:300,maxWidth:200}}),/invertiti/)
  for(const [q,key,n] of [[rail,'a.railHoles',9],[bracket,'a.plateHoles',17]]){
    const seq=Array.from({length:n},(_,i)=>(i+1)*10+'/22').join(' ')
    assert.throws(()=>checkedProfile({...q,values:{...q.values,[key]:seq}}),/coppie/)
  }
})

test('Pensili · l’editor conserva i frontali, il French cleat e le impostazioni dei vecchi file',()=>{
  const p=newProject(2),bays=structuredClone(p.bays)
  setHanging(p,'mode','cleat')
  editWall(p,()=> 'none')
  assert.equal(p.hanging.mode,'cleat')
  editWall(p,getValues(kit().hanging,{'a.platePitch':'','hanger.code':'P1','rail.code':'B1'}))
  assert.equal(p.hanging.mode,'rail')
  assert.equal(p.backMode,'groove')
  assert.deepEqual(p.bays,bays)
  p.hanging.hangerSpec.file='scarto'
  const clean=readProject(p)
  assert.equal(clean.hanging.hangerSpec.code,'P1')
  assert.ok(!JSON.stringify(clean).includes('scarto'))
  assert.equal(clean.hanging.railSpec.code,'B1')
  editWall(clean,()=> 'none')
  assert.equal(clean.hanging.mode,'none')
  const old=p.hanging
  for(const k of ['plateHoles','cutW','cutH','cutSide','cutTop','railD','hangerSpec','railSpec'])delete old[k]
  const previous=readProject(p)
  assert.deepEqual(hangerCenters(previous.hanging),[[24,45],[24,77]])
  assert.equal(design(previous).notches.length,0)
  assert.throws(()=>editWall({...p,base:80},getValues(kit().hanging)),/Zoccolo/)
})

test('Pensili · compatibilità, costo della coppia più binario in CHF e prezzo alternativo del kit',()=>{
  const p=kit(),a=p.hanging
  a.hangerSpec={...specDefaults('hanger'),minT:18,maxT:22,price:31.50,maxKg:45}
  a.railSpec={...specDefaults('rail'),maxWidth:600,price:14.50}
  const m=design(p)
  assert.deepEqual(m.compatibility.filter(q=>q.bay===null).map(q=>[q.type,q.state]),[['hanger','ok'],['rail','warn']])
  assert.equal(railCost(a),46)
  p.estimate.extras=8.25
  assert.equal(compare(p).current.prices.extras,54.25)
  a.kitPrice=37.55
  assert.equal(compare(p).current.prices.extras,45.80)
})

test('Pensili · Centri dal retro e dal cielo, scassi sul grezzo, tavole, CSV e ricalcolo ripiani',()=>{
  const p=kit(),a=p.hanging
  a.railD=6
  a.railPoints=[[75,23],[560,23]]
  const m=design(p),s=m.parts.find(q=>q.id==='S1')
  assert.deepEqual(m.hardwareIssues,[])
  assert.equal(m.mount.recess,50)
  assert.equal(m.innerD,design({...p,hanging:{...a,plateHoles:[]}}).innerD-16)
  for(const id of ['F1','F2']){
    const holes=m.holes.filter(q=>q.part===id&&q.kind==='hanger')
    assert.deepEqual(holes.map(q=>[m.D-q.u,p.h-q.point[1]]),a.plateHoles)
    assert.ok(holes.every(q=>q.depth===a.plateDepth&&q.d===a.plateD&&q.side===(id==='F1'?'dx':'sx')))
  }
  assert.deepEqual(s.notches.map(q=>[q.u,q.v,q.w,q.h,q.depth]),[10,s.size[0]-50].map(x=>[x,s.size[1]-80,40,65,p.back]))
  const rows=hardwareRows(m)
  assert.equal(rows.filter(q=>q[3]==='Scasso attaccaglia').length,2)
  assert.equal(rows.filter(q=>q[3]==='Attaccaglia').length,6)
  const book=drawingBook(p,m)
  const svg=pageSVG(book.find(q=>q.piece.id==='S1'))
  assert.match(svg,/Scassi attaccaglie/)
  assert.match(pageSVG(book.at(-1)),/Fori Ø 6/)
  assert.match(pageSVG(book.at(-1)),/3 prefori per fianco/)
})

test('Pensili · lo stesso profilo si ricalcola per modulo in cucina e segnala i fori oltre il bordo',()=>{
  const k=newKitchen(),unit=generateModule('wall',k.modules[0].q)
  k.modules=[unit]
  const a=kit().hanging
  a.railPoints=[[75,23],[380,23],[650,23]]
  editWall(unit.q,getValues(a))
  assert.throws(()=>readKitchen(k),/Centro fuori/)
  unit.q.hanging.railPoints[2][0]=520
  const result=assemble(readKitchen(k)),book=batchDrawings(result)
  assert.equal(result.units[0].q.hanging.plateHoles.length,3)
  assert.match(pageSVG(book.find(q=>q.piece.id==='M01-S1')),/Scassi attaccaglie/)
  assert.match(pageSVG(book.at(-1)),/M01-S1/)
})

test('Pensili · interferenze e profili che non lasciano spazio ai fori o alla schiena',()=>{
  const p=kit(),a=p.hanging
  for(const [patch,error] of [
    [{plateHoles:[[25,45],[27,45]]},/toccano/],
    [{railD:6,railPoints:[[50,14]]},/zona piana/],
    [{railD:6,railPoints:[[50,23],[55,23]]},/toccano/],
    [{plateHoles:[[10,48]]},/ingombra/],
    [{plateHoles:[[26,22]]},/fuori dal vano/],
    [{plateHoles:[[23,45],[23,45]]},/ripetuto/]
  ])assert.throws(()=>design({...p,hanging:{...a,...patch}}),error)
  const m=design({...p,hanging:{...a,cutW:420}})
  assert.match(m.hardwareIssues.join(' '),/sovrapposti/)
  assert.equal(m.holes.length+m.notches.length,0)
  assert.ok(!m.parts.some(q=>q.notches))
  assert.match(design(kit(0,0)).hardwareWarnings.join(' '),/presa in cava/)
})

test('Schiena · scassi agli angoli, in alto, laterali e interni generano solidi chiusi in entrambi gli orientamenti',()=>{
  for(const w of [430,970])for(const [cutSide,cutTop] of [[0,0],[10,0],[0,15],[10,15]]){
    const m=design(kit(cutSide,cutTop,w)),s=m.parts.find(o=>o.id==='S1'),g=machinedGeometry(s,null,[])
    const a=g.attributes.position,idx=g.index.array,edges=new Set()
    let volume=0
    for(let i=0;i<idx.length;i+=3){
      const pts=[idx[i],idx[i+1],idx[i+2]].map(j=>new Vector3().fromBufferAttribute(a,j))
      const [p,q,r]=pts,n=q.clone().sub(p).cross(r.clone().sub(p))
      assert.ok(n.lengthSq()>0)
      volume+=p.dot(n)/6
      for(let k=0;k<3;k++){
        const v=pts[k].toArray(),u=pts[(k+1)%3].toArray()
        assert.ok(!edges.has(v+'>'+u))
        if(!edges.delete(u+'>'+v))edges.add(v+'>'+u)
      }
    }
    assert.equal(edges.size,0)
    assert.ok(Math.abs(volume-(s.size[0]*s.size[1]-2*40*65)*s.size[2])<.1,volume)
    g.dispose()
  }
})

test('PDF pensile · da testo e da OCR arrivano gli stessi campi senza sovrascrivere guide o cerniere',()=>{
  const lines=['Attaccaglia pensile','Fori fianco 26/45 26/77 40/61 mm Ø 5 mm profondità 11 mm',
    'Spessore fianco 18 - 24 mm','Scasso schiena 40 × 65 mm','Rientro dal lato 12 mm','Dall’alto 18 mm',
    'Prezzo coppia CHF 31,50','Binario pensile','Altezza binario 38 mm','Sporgenza 11 mm','Binario dal cielo 66 mm',
    'Fori binario 75/23 380/23 650/23 Ø 6 mm','Prezzo binario CHF 14,50','Scala 1/4','Cerniera tazza Ø 35 mm']
  const {fields,ratio}=textSuggestions(lines)
  const scan=ocrProposals(lines.map(text=>({text})),'hanger')
  assert.equal(ratio,4)
  assert.equal(scan.ratio,ratio)
  assert.deepEqual(values(scan.fields),values(fields))
  assert.ok(scan.fields.every(q=>q.line&&q.source==='OCR'))
  assert.equal(fields.length,16)
  assert.deepEqual(values(fields),{
    'a.plateHoles':'26/45 26/77 40/61','a.plateD':'5','a.plateDepth':'11','hanger.minT':'18','hanger.maxT':'24',
    'a.cutW':'40','a.cutH':'65','a.cutSide':'12','a.cutTop':'18','hanger.price':'31,5',
    'a.railHoles':'75/23 380/23 650/23','a.railD':'6','a.railHeight':'38','a.railDepth':'11','a.railTop':'66','rail.price':'14,5'
  })
  const p=newProject(2)
  editWall(p,getValues(kit().hanging,values(fields)))
  assert.equal(railCost(p.hanging),46)
  assert.equal(hardwareRows(design(p)).length,9)
  assert.ok(!JSON.stringify(p).includes('Fori fianco'))
})

test('PDF pensile · tabelle, quote a interasse, lingua della scheda e riferimenti ambigui',()=>{
  assert.equal(wallGuess('Binario per cassetto'),'')
  assert.equal(wallGuess('Aufhängeschiene für Wandschrank'),'rail')
  assert.equal(wallGuess('Wall hanging bracket'),'hanger')
  assert.equal(wallGuess('Ausschnitt Rückwand'),'backcut')
  const fields=lines=>values(textSuggestions(lines).fields)
  assert.deepEqual(fields(['Cabinet hanger','From rear 24 mm from top 45 mm','Vertical pitch 32','Ø5 x 11 mm']),
    {'a.plateD':'5','a.plateDepth':'11','a.plateURear':'24','a.plateV':'45','a.platePitch':'32'})
  assert.deepEqual(fields(['Attaccaglia','Y X Ø Prof.','1 45 26 5 11','2 61 40,5 5 11','Rückwand Ausschnitt 40 x 65 mm',
    'X = 12 Y = 18','Wandschiene','Bohrungen 74/23 381/23 Ø6']),
    {'a.plateD':'5','a.plateDepth':'11','a.plateHoles':'26/45 40,5/61','a.railD':'6','a.railHoles':'74/23 381/23',
      'a.cutW':'40','a.cutH':'65','a.cutSide':'12','a.cutTop':'18'})
  assert.deepEqual(fields(['Attaccaglia articolo 123/45','Fori 5/16"','Scala 1/2','12/03/2025','Holes 1/2 inch','Art. 123/4']),{})
  assert.deepEqual(fields(['Wall hanging rail','Foratura Ø6 mm 28/22 380/22']),{'a.railD':'6','a.railHoles':'28/22 380/22'})
  assert.deepEqual(fields(['Binario pensile','Foro da sinistra 23 mm dall’alto 20 mm Ø6']),{'a.railD':'6','a.railHoles':'23/20'})
  assert.deepEqual(fields(['Attaccaglia','X26 Y45 Ø5','X40 Y61 Ø5']),{'a.plateD':'5','a.plateHoles':'26/45 40/61'})
  const mixed=textSuggestions(['Attaccaglia','X Y Ø Prof.','25 45 4 10','25 76 5 12']).fields
  assert.equal(mixed.filter(q=>q.key==='a.plateHoles').length,0)
  assert.equal(mixed.filter(q=>q.key==='a.plateD').length,2)
})

const view={transform:[1,0,0,1,0,0],width:1000,height:1000}
function vector(...paths){
  const ops={constructPath:10,fill:11}
  const data={fnArray:paths.map(()=>10),argsArray:paths.map(path=>[11,[[...path.flatMap((p,i)=>[i?1:0,...p]),4]]])}
  const forms=vectorShapes(data,ops,view)
  return {...assignShapes(forms,view),view,arrows:forms.arrows,content:{items:[]}}
}
const wallCuts=q=>values(geometryFields(q,{target:'backcut',ratio:1/mmPoint}))
const cut=(x,y,w=40,h=65)=>({'a.cutW':String(w),'a.cutH':String(h),'a.cutSide':String(x),'a.cutTop':String(y)})
test('PDF pensile · profili a gradini e rettangoli chiusi con riferimenti speculari preservati in Isola vista',()=>{
  const upper=vector([[0,0],[10,0],[10,65],[50,65],[50,0],[450,0],[450,65],[490,65],[490,0],[500,0],[500,520],[0,520]])
  assert.equal(upper.wallCuts.length,2)
  assert.deepEqual(wallCuts(upper),cut(10,0))
  const left=vector([[0,0],[500,0],[500,520],[0,520],[0,80],[40,80],[40,15],[0,15]])
  assert.deepEqual(wallCuts(left),cut(0,15))
  const right=vector([[0,0],[500,0],[500,15],[460,15],[460,80],[500,80],[500,520],[0,520]])
  assert.deepEqual(wallCuts(right),cut(0,15))
  const closed=vector([[0,0],[500,0],[500,520],[0,520]],[[10,15],[50,15],[50,80],[10,80]],[[450,15],[490,15],[490,80],[450,80]])
  assert.equal(closed.wallCuts.length,2)
  const isolated=isolateView(closed,{x:400,y:0,w:100,h:90})
  assert.equal(isolated.wallCuts.length,1)
  assert.deepEqual(wallCuts(isolated),cut(10,15))
  assert.deepEqual(geometryFields(closed,{target:'rail',ratio:1/mmPoint}),[])
  assert.deepEqual(geometryFields(closed,{target:'backcut'}),[])
})

test('PDF pensile · cerchi calibrati, inversione dal retro e separazione delle serie per diametro',()=>{
  const box={x:10,y:20,x1:510,y1:500}
  const circles=[[36,65,5],[50,81,5],[36,97,7]].map(([x,y,d])=>({x,y,d,box,source:'vettore'}))
  const q={circles,notches:[]},settings={target:'hanger',ratio:1/mmPoint}
  const rows=geometryFields(q,settings)
  assert.deepEqual(rows.filter(o=>o.key==='a.plateHoles').map(o=>o.value),['26/45 40/61','26/77'])
  assert.deepEqual(values(geometryFields(q,{...settings,reverse:true,selection:new Set([circles[0]])})),
    {'a.plateD':'5','a.plateHoles':'474/45'})
  assert.deepEqual(values(geometryFields(q,{...settings,origin:[12,43],target:'rail',selection:new Set([circles[0]])})),
    {'a.railD':'5','a.railHoles':'24/22'})
})

test('PDF pensile · frecce CAD sulla schiena e centri dei fori anche senza scala',()=>{
  const box={x:10,y:20,x1:510,y1:500}
  const q={circles:[{box,x:36,y:65}],notches:[],wallCuts:[{box,x:36,y:65,w:40,h:65}],
    arrows:[...[10,36,76].map(x=>({x,y:70,axis:'x'})),...[20,65,130].map(y=>({x:40,y,axis:'y'}))],
    labels:[{x:23,y:70,n:21},{x:56,y:70,n:34},{x:40,y:42,n:36},{x:40,y:98,n:61}]}
  assert.deepEqual(values(dimensionFields(q,'backcut')),cut(21,36,34,61))
  assert.deepEqual(values(dimensionFields(q,'rail')),{'a.railHoles':'21/36'})
  assert.deepEqual(dimensionFields(q,'hanger',new Set()),[])
})

test('Scansione · riconoscimento di due scassi in alto e due finestre chiuse',()=>{
  const width=410,height=250
  const shapes=rects=>{
    const data=new Uint8ClampedArray(4*width*height)
    for(const [x,y,w,h] of rects)for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)data[(j*width+i)*4+3]=255
    return assignShapes(rasterShapes({width,height,data},1),{width,height})
  }
  const border=[[10,10,4,230],[396,10,4,230],[10,236,390,4]]
  const top=shapes([...border,[10,10,20,4],[26,10,4,69],[26,75,44,4],[66,10,4,69],[66,10,278,4],
    [340,10,4,69],[340,75,44,4],[380,10,4,69],[380,10,20,4]])
  assert.equal(top.wallCuts.length,2)
  assert.deepEqual(wallCuts(top),cut(16,0))
  const inner=shapes([...border,[10,10,390,4],...[26,340].flatMap(x=>[[x,25,44,4],[x,25,4,69],[x,90,44,4],[x+40,25,4,69]])])
  assert.equal(inner.wallCuts.length,2)
  assert.deepEqual(wallCuts(inner),cut(16,15))
})
