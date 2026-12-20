import test from 'node:test'
import assert from 'node:assert/strict'
import {design,readProject,hardwareExample,concealedExample} from '../src/mobile.js'
import {profileData} from '../src/editorferramenta.js'
import {hardwareForm,editBay} from '../src/frontali.js'
import {specDefaults} from '../src/compatibilita.js'
import {franchi,massOf} from '../src/misure.js'
import {checkedProfile,catalogJSON,importCatalog,genericCatalog} from '../src/catalogo.js'
import {compare} from '../src/assistente.js'
import {comparisonRows} from '../src/confronto.js'
import {comparisonBook} from '../src/rapporti.js'
import {isolateView,textLines,textSuggestions,geometryFields,dimensionFields,dimensionLabels} from '../src/pdfquote.js'
import {mmPoint,vectorShapes,assignShapes,rasterShapes} from '../src/pdfsagome.js'
import {drawerDefaults,hingeDefaults,concealedDefaults,hingePoints} from '../src/ferramenta.js'

const values=fields=>Object.fromEntries(fields.map(q=>[q.key,q.value]))
const view={transform:[1,0,0,1,0,0],width:1000,height:1000}
const word=(str,x,y)=>({str,transform:[1,0,0,1,x,y],height:8,width:5*str.length})
const almost=(x,y,delta=.01)=>assert.ok(Math.abs(x-y)<delta,x+' ≠ '+y)

test('PDF · testo e disegno separati, scala unica, asse e scasso indipendenti',()=>{
  const result=textSuggestions(['Scala 1:3','Fori sul mobile 37 165/-4 293 mm Ø 3 mm profondità 8 mm',
    'Scasso posteriore 36 x 14 mm, rientro 0 mm','Foro gancio X 9 Y 21 mm Ø 6 mm profondità 10 mm',
    'Clip 44/14 64/14 Ø 2,5 prof. 4 mm','Portata 30 kg · Spessore sponda 12 - 16 mm'],'hook')
  assert.equal(result.ratio,3)
  assert.deepEqual(values(result.fields),{
    'r.caseD':'3','r.caseDepth':'8','r.caseHoles':'37 165/-4 293','c.notchW':'36','c.notchH':'14',
    'c.notchOffset':'0','c.hookX':'9','c.hookY':'21','c.hookD':'6','c.hookDepth':'10',
    'c.clipHoles':'44/14 64/14','c.clipD':'2,5','c.clipDepth':'4','spec.maxKg':'30','spec.minT':'12','spec.maxT':'16'
  })
  assert.equal(result.fields.length,16)
  assert.equal(textSuggestions(['Scala 1:3','Scale 1:5']).ratio,0)
  assert.equal(textSuggestions(['Maßstab 2:1']).ratio,.5)
  assert.deepEqual(textSuggestions(['Notch 1 x 2 inch','Cabinet holes 1/4" 3/4"']).fields,[])
  assert.deepEqual(values(textSuggestions(['Ø 5 × 12','40 (1-1/2") Minimum rear notch'],'hook').fields),
    {'c.hookD':'5','c.hookDepth':'12','c.notchW':'40'})
})
test('PDF · distingue il prezzo in franchi, la portata e la corsa',()=>{
  const q=textSuggestions(['Prezzo 32,50 CHF','Preis CHF 32.50','Corsa massima 420 mm','Carico max 27 kg'])
  assert.deepEqual(values(q.fields),{'spec.price':'32,5','spec.maxOpen':'420','spec.maxKg':'27'})
  assert.deepEqual(textSuggestions(['Prezzo 32,50','Price 13.90 GBP']).fields,[])
})

test('PDF · isola una sola vista della scheda conservando i riferimenti assoluti',()=>{
  const full={content:{items:[word('Scasso 36 x 14',30,31),word('Scasso 45 x 21',201,31)]},
    circles:[{x:25,y:35,d:6},{x:300,y:40,d:7}],notches:[{x:18,y:56,w:20,h:9}],arrows:[{x:1,y:2}],view}
  const region=isolateView(full,{x:10,y:15,w:90,h:65})
  assert.deepEqual(region.lines,['Scasso 36 x 14'])
  assert.deepEqual(region.circles,[full.circles[0]])
  assert.deepEqual(region.notches,full.notches)
  assert.equal(region.arrows.length,0)
  assert.equal(full.circles.length,2)
})

test('PDF · tazza, basetta e interassi non si sommano come centri',()=>{
  const q=textSuggestions(['Tazza Ø 35 mm profondità 12 mm bordo 4 mm','Interasse viti tazza 45 mm',
    'Basetta - interasse 32 mm arretramento 37 mm','Apertura massima 110°'])
  assert.deepEqual(values(q.fields),{'h.cup':'35','h.cupDepth':'12','h.rim':'4','h.fixPitch':'45',
    'h.platePitch':'32','h.plateSetback':'37','spec.maxOpen':'110'})
})
test('PDF · riordina parole per riga e interpreta tabella dei centri con diametro e profondità',()=>{
  const content={items:[word('Depth',110,9),word('Cabinet',2,10),word('Ø',87,10),word('X',52,10),word('Y',64,10),
    word('37',52,22),word('0',64,22),word('3',87,22),word('8',110,22),word('165 -4 3 8',52,34)]}
  const lines=textLines(content,view)
  assert.equal(lines[0],'Cabinet X Y Ø Depth')
  assert.deepEqual(values(textSuggestions(lines).fields),{'r.caseD':'3','r.caseDepth':'8','r.caseHoles':'37 165/-4'})
})
// Tratti lineari e cubici con le stesse operazioni di disegno usate da PDF.js.
const ops={constructPath:10,transform:11,save:12,restore:13,fill:14,endPath:15}
const polygon=(...pts)=>[...pts.flatMap((p,i)=>[i?1:0,...p]),4]
function circle(x,y,r){
  const c=.55228475*r
  return [0,x+r,y,2,x+r,y+c,x+c,y+r,x,y+r,2,x-c,y+r,x-r,y+c,x-r,y,2,x-r,y-c,x-c,y-r,x,y-r,2,x+c,y-r,x+r,y-c,x+r,y,4]
}
function shapes(paths,transform=view.transform){
  const data={fnArray:[ops.save,ops.transform,...paths.map(()=>ops.constructPath),ops.restore],
    argsArray:[[],transform,...paths.map(path=>[ops.fill,[new Float32Array(path)]]),[]]}
  const result=vectorShapes(data,ops,view)
  return {...assignShapes(result,view),arrows:result.arrows}
}
test('PDF · due scassi speculari e due ganci, trasformazione e duplicati del contorno',()=>{
  const line=polygon([0,0],[500,0],[500,126],[464,126],[464,140],[36,140],[36,126],[0,126])
  const sheet=shapes([line,line,circle(9,119,3),circle(491,119,3)],[1,0,0,1,24,70])
  assert.equal(sheet.notches.length,2)
  assert.equal(sheet.circles.length,2)
  assert.deepEqual(geometryFields(sheet,{target:'hook'}),[])
  const rows=geometryFields(sheet,{target:'hook',ratio:1/mmPoint})
  assert.deepEqual(values(rows),{'c.notchOffset':'0','c.notchW':'36','c.notchH':'14','c.hookX':'9','c.hookY':'21','c.hookD':'6'})
  assert.equal(rows.length,6)
})
test('PDF · scasso rientrato, selezione della vista, origine e verso degli assi',()=>{
  const outline=polygon([0,0],[470,0],[470,80],[42,80],[42,64],[5,64],[5,80],[0,80])
  const sheet=shapes([outline,circle(37,20,1.5),circle(165,24,1.5),circle(300,20,1.5)])
  const list=values(geometryFields(sheet,{target:'case',ratio:1/mmPoint}))
  assert.equal(list['c.notchOffset'],'5')
  assert.equal(list['r.caseHoles'],'37 165/-4 300')
  const selection=new Set(sheet.circles.slice(0,2))
  assert.deepEqual(values(geometryFields(sheet,{target:'clip',ratio:1/mmPoint,origin:[210,10],reverse:true,down:true,selection})),
    {'c.clipD':'3','c.clipHoles':'45/14 173/10'})
  assert.deepEqual(values(geometryFields(shapes([circle(20,30,6)]),{target:'case',ratio:1/mmPoint})),{'r.caseD':'12'})
})
test('PDF · estremi delle frecce, quota scritta anche senza scala e altezza composta',()=>{
  const lines=[polygon([10,10],[110,10],[110,90],[45,90],[45,75],[10,75]),circle(20,61,3)]
  for(const u of [10,20])lines.push(polygon([u,35],[u+4,34],[u+4,36]))
  for(const v of [61,75,90])lines.push(polygon([54,v],[53,v+4],[55,v+4]))
  const sheet=shapes(lines)
  sheet.labels=dimensionLabels({items:[word('8',15,31),word('12',63,71),word('16',63,85)]},view)
  assert.equal(sheet.arrows.length,5)
  assert.deepEqual(values(dimensionFields(sheet,'hook')),{'c.notchH':'16','c.hookX':'8','c.hookY':'28'})
  assert.deepEqual(dimensionFields(sheet,'hook',new Set()),[])
  assert.deepEqual(dimensionFields({...sheet,labels:[]},'hook'),[])
})
test('PDF · immagine con anello spesso, scassi angolari e segmenti rettilinei',()=>{
  const width=410,height=170,data=new Uint8ClampedArray(4*width*height)
  const rect=(x,y,w,h)=>{for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)data[(j*width+i)*4+3]=255}
  for(const [x,y,w,h] of [[10,10,390,4],[10,10,4,115],[396,10,4,115],[10,121,56,4],[344,121,56,4],
    [62,121,4,38],[344,121,4,38],[62,155,286,4]])rect(x,y,w,h)
  for(let y=50;y<95;y++)for(let x=15;x<60;x++)if(Math.abs(Math.hypot(x-36,y-74)-10)<2)rect(x,y,1,1)
  const q=assignShapes(rasterShapes({width,height,data},1),view)
  assert.equal(q.circles.length,1)
  almost(q.circles[0].d,20,1.2)
  assert.equal(q.notches.length,2)
  assert.deepEqual(q.notches.map(n=>[n.w,n.h]),[[52,34],[52,34]])
})

test('Catalogo CHF · profili generici, salvataggio, doppioni, conflitti e profili precedenti',()=>{
  const text=genericCatalog(),data=JSON.parse(text)
  assert.equal(data.currency,'CHF')
  const {list}=importCatalog(text)
  assert.equal(list.length,3)
  assert.equal(importCatalog(text,list).duplicates,3)
  const [side,hidden,hinge]=list
  assert.deepEqual([side.hidden,hidden.hidden,hinge.type],[false,true,'hinge'])
  assert.equal(hidden.values['c.notchH'],'14')
  const q=structuredClone(hidden)
  q.spec.price=43.25
  const result=importCatalog(catalogJSON([q]),list)
  assert.equal(result.list[3].name,hidden.name+' (2)')
  assert.equal(result.list[3].spec.price,43.25)
  assert.equal(importCatalog(catalogJSON([q]),result.list).duplicates,1)
  assert.equal(list.length,3)
  const old=structuredClone(side)
  delete old.spec
  assert.deepEqual(checkedProfile(old),side)
})
test('Catalogo · importazione atomica con controllo dei limiti, del tipo e dei campi',()=>{
  const json=genericCatalog(),current=importCatalog(json).list
  for(const change of [q=>q.values['c.hookD']='-1',q=>q.values['r.caseHoles']='21/8/4',
    q=>q.values.extra='42',q=>q.spec.maxKg=-3,q=>q.spec.maxWidth=NaN,q=>q.name='',
    q=>Object.assign(q.spec,{minGap:20,maxGap:5})]){
    const data=JSON.parse(json)
    change(data.profiles[1])
    assert.throws(()=>importCatalog(JSON.stringify(data),current))
    assert.equal(current.length,3)
  }
  assert.throws(()=>importCatalog(json.replace('"CHF"','"XYZ"')))
  assert.throws(()=>importCatalog('[]'))
})
test('Portata e ingombri · include il frontale e il carico del cassetto più pesante',()=>{
  const p=concealedExample(),r=p.bays[0].drawers
  assert.ok(design(p).compatibility.every(c=>c.state==='unknown'))
  r.spec={...specDefaults('guide'),maker:'Marca',code:'G1',maxKg:30,minT:12,maxT:16,maxGap:5,maxWidth:580,maxOpen:340}
  r.extraKg=28
  const m=design(p),states=Object.fromEntries(m.compatibility.map(q=>[q.title,q.state]))
  assert.deepEqual(states,{'Spessore sponda':'ok','Larghezza cassa':'ok','Gioco laterale':'warn','Corsa prevista':'warn','Portata per coppia':'warn'})
  const masses=m.drawers.map(d=>m.parts.filter(o=>o.drawer===d.code).reduce((s,o)=>s+massOf(o,p.load),28))
  almost(parseFloat(m.compatibility.at(-1).value.replace(',','.')),Math.max(...masses),.011)
  assert.ok(m.hardwareWarnings.some(s=>s.includes('Portata')))
  assert.deepEqual(readProject(p).bays[0].drawers,r)
  const profile=profileData(p.bays[0],'guide')
  assert.equal(profile.spec.maker,'Marca')
  assert.doesNotMatch(JSON.stringify(profile),/extraKg|heights|r\.count/)
})
test('Cerniera · la portata dipende dal numero dichiarato e i fori manuali sostituiscono l’interasse',()=>{
  const p=hardwareExample(),h=p.bays[1].hinge
  h.spec={...specDefaults('hinge'),maxKg:35,ratedCount:3,maxOpen:90}
  const get=title=>design(p).compatibility.find(q=>q.title===title).state
  assert.equal(get('Portata per anta'),'unknown')
  assert.equal(get('Apertura'),'warn')
  h.spec.ratedCount=h.count
  assert.equal(get('Portata per anta'),'ok')
  h.extraKg=34
  assert.equal(get('Portata per anta'),'warn')
  assert.deepEqual(hingePoints(h,'fix'),[[9.5,-22.5],[9.5,22.5]])
  h.fixHoles=[[10,22.5],[12,-22.5]]
  assert.deepEqual(hingePoints(h,'fix'),h.fixHoles)
})
test('Preventivo, stampa e CSV · prezzo in CHF per coppia e per singola cerniera con basetta',()=>{
  const p=hardwareExample()
  p.bays[0].drawers.spec={...specDefaults('guide'),price:35.95}
  p.bays[1].hinge.spec={...specDefaults('hinge'),price:7.5}
  const report=compare(p)
  assert.equal(report.current.prices.slides,107.85)
  assert.equal(report.current.prices.hinges,30)
  assert.match(comparisonRows(report)[0].join(' '),/Guide CHF/)
  assert.match(comparisonBook(p,report),/Prezzi specifici applicati/)
  assert.match(franchi(35.95),/35,95\s*CHF/)
  assert.equal(franchi(null),'—')
  assert.equal(readProject(p).estimate.rate,p.estimate.rate)
})
test('Editor · trasferisce solo i parametri impostati al modello e alle lavorazioni del retro',()=>{
  const p=hardwareExample(),previous=structuredClone(p)
  const q={stack:'full',runner:'hidden',gap:'2',frontT:'0',doors:'0',hinges:'no'}
  for(const [pre,shape] of [['r.',drawerDefaults()],['h.',hingeDefaults()],['c.',concealedDefaults()]]){
    for(const [k,v] of Object.entries(shape))q[pre+k]=String(v)
  }
  const fields=textSuggestions(['Scasso 39 x 16 mm','Foro gancio X 10 Y 26 mm Ø 5 mm profondità 8 mm',
    'Fori sul mobile 37 165 293 mm Ø 3 mm profondità 8 mm'],'hook').fields
  Object.assign(q,values(fields),{'guide.price':'24,35','guide.maker':'Marca <test>'})
  const next=editBay(p,0,k=>q[k]),m=design(next)
  assert.deepEqual(m.hardwareIssues,[])
  assert.equal(m.notches.length,6)
  assert.ok(m.notches.every(n=>n.w===39&&n.h===16))
  assert.deepEqual(m.holesByPart['CR1.1'].map(o=>[o.u,o.v,o.d,o.depth]),[[10,26,5,8],[478,26,5,8]])
  assert.equal(next.bays[0].drawers.caseN,3)
  assert.equal(next.bays[0].drawers.spec.price,24.35)
  assert.match(hardwareForm(next,0),/Marca &lt;test&gt;/)
  assert.deepEqual(p,previous)
})
