import test from 'node:test'
import assert from 'node:assert/strict'
import {readWords,normalizeOCR,ocrRows,pageRect} from '../src/ocrrighe.js'
import {needsOCR,ocrProposals} from '../src/ocreditor.js'

const frame={x:50,y:100,w:200,h:150,scale:2,pad:18,turn:0}
const tsv=(raw,x,y,w,h,id=1,c=92)=>[5,1,1,1,id,1,x,y,w,h,c,raw].join('\t')

test('OCR · attivazione per immagini, con priorità alle quote native',()=>{
  assert.equal(needsOCR({hasImages:true,lines:['Catalogo 2026','GR 300']}),true)
  assert.equal(needsOCR({hasImages:true,lines:['Tazza Ø 35 mm']}),false)
  assert.equal(needsOCR({hasImages:false,lines:[]}),false)
})

test('OCR · le quattro rotazioni riportano la stessa riga alla posizione sul PDF ritagliato',()=>{
  for(const [turn,x,y,w,h] of [[0,10,30,40,15],[90,105,10,15,40],[180,150,105,40,15],[270,30,150,15,40]]){
    assert.deepEqual(pageRect({x:x*2+18,y:y*2+18,w:w*2,h:h*2},{...frame,turn}),{x:60,y:130,w:40,h:15})
  }
})

test('OCR · TSV, attendibilità minima delle cifre, limiti dell’immagine e riga originale',()=>{
  const words=readWords([tsv('Tazza',20,20,50,22),tsv('@35mm',82,20,60,22,1,63),
    tsv('Apertura',20,60,65,20,2),tsv('110°',95,60,35,20,2),tsv('fuori',190,60,50,22,2),
    '5\t1\t1',tsv('negativo',-1,0,5,10)].join('\n'),null,200,100)
  assert.equal(words.length,4)
  const rows=ocrRows(words,frame)
  assert.equal(rows.length,2)
  assert.equal(rows[0].raw,'Tazza @35mm')
  assert.equal(rows[0].text,'Tazza Ø 35 mm')
  assert.equal(rows[0].confidence,63)
  assert.equal(rows[0].check,true)
  assert.equal(rows[1].check,false)
  assert.deepEqual(rows[0].rect,{x:51,y:101,w:61,h:11})
})

test('OCR · diametro barrato, virgola e spaziatura delle serie verificati sui pixel',()=>{
  const width=140,height=100,gray=new Uint8Array(width*height).fill(255)
  const ink=(x,y,w,h)=>{for(let v=y;v<y+h;v++)gray.fill(0,v*width+x,v*width+x+w)}
  for(let j=0;j<=20;j++)for(let i=0;i<=20;i++){
    const radius=Math.hypot(i-10,j-10)
    if((radius>=7.5&&radius<=10)||Math.abs(i+j-20)<=1)ink(i,j,1,1)
  }
  ink(24,1,9,19)
  ink(1,30,9,18);ink(14,46,3,4);ink(20,30,9,18)
  for(const x of [0,11,38,49,60,87,98,109])ink(x,60,7,18)
  const raw=[tsv('86',0,0,33,21),tsv('25',0,30,30,20,2),tsv('37165293',0,60,116,18,3)]
  const words=readWords(raw.join('\n'),gray,width,height)
  assert.deepEqual(words.map(w=>w.text),['Ø 6','2,5','37 165 293'])
  assert.deepEqual(words.map(w=>w.raw),['86','25','37165293'])
})

test('OCR · estrazione delle quote con provenienza e senza trasformare pollici o date in forature',()=>{
  const values=['Scasso 36*14 mm','Foro gancio X9 Y21 @6mm profondità 10mm',
    'Fori sul mobile 37 165 293 mm Ø 3 mm profondità 8 mm','Fori clip 44 / 14 64 / 14 mm Q 2 , 5 mm profondità 4 mm',
    '© 2026','(9/32") (1/2")','(9/32)','(1/2)']
  const lines=values.map(raw=>({raw,text:normalizeOCR(raw)}))
  assert.equal(lines[4].text,'© 2026')
  const {fields}=ocrProposals(lines,'hook')
  assert.ok(fields.every(q=>q.source==='OCR'&&lines.includes(q.line)))
  assert.deepEqual(Object.fromEntries(fields.map(q=>[q.key,q.value])),{
    'c.notchW':'36','c.notchH':'14','c.hookX':'9','c.hookY':'21','c.hookD':'6','c.hookDepth':'10',
    'r.caseD':'3','r.caseDepth':'8','r.caseHoles':'37 165 293',
    'c.clipD':'2,5','c.clipDepth':'4','c.clipHoles':'44/14 64/14'
  })
  assert.deepEqual(ocrProposals(lines.slice(4),'hook').fields,[])
})

test('OCR · schede tedesche e quote della cerniera',()=>{
  const lines=['Ausklinkung 38 x 15 mm','Bohrdurchmesser 6 mm','Tazza @ 35 mm profondità 12 mm bordo 4 mm',
    'Interasse viti tazza 45 mm','Basetta - interasse 32 mm arretramento 37 mm'].map(raw=>({raw,text:normalizeOCR(raw)}))
  const {fields}=ocrProposals(lines,'case')
  const v=Object.fromEntries(fields.map(q=>[q.key,q.value]))
  assert.deepEqual([v['c.notchW'],v['c.notchH'],v['r.caseD']],['38','15','6'])
  assert.deepEqual([v['h.cup'],v['h.cupDepth'],v['h.fixPitch'],v['h.platePitch'],v['h.plateSetback']],['35','12','45','32','37'])
})


test('OCR · le quote per posa interna restano distinte da quelle del corpo',()=>{
  const lines=['Fuga minima lato cerniera 2 , 5 mm','Ingombro basetta verso l’anta 14mm',
    'Correzione basetta a filo −1,5 mm','Fuga minima frontale cassetto 3 mm'].map(raw=>({raw,text:normalizeOCR(raw)}))
  const {fields}=ocrProposals(lines,'case')
  assert.deepEqual(Object.fromEntries(fields.map(q=>[q.key,q.value])),{
    'hinge.minGap':'2,5','hinge.plateFront':'14','hinge.insetShift':'-1,5','guide.minReveal':'3'
  })
})
