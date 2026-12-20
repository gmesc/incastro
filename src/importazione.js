import {fmt,mats,stockOf} from './mobile.js'
import {kerfText,passText,sawNames} from './seghe.js'
import {plan,transverse} from './tagli.js'
import {drawing} from './tavola.js'
import {axisName,face,featureName,relationName,describeJoin} from './riconoscimento.js'

const dims=(...xs)=>xs.map(fmt).join(' × ')
const textList=(values,fn)=>values.map(fn).join('')
const mm=n=>fmt(n)+' mm'
const choice=(key,text,active)=>'<option value="'+key+'"'+(active===key?' selected':'')+'>'+text+'</option>'
const kind=j=>j.type==='overlap'?'Interferenza':j.type==='gap'?'Gioco':j.type==='groove'||j.pairs?'Scavo rilevato':'Contatto geometrico'
const axisText=(v,p)=>axisName[([0,1,2].find(k=>k!==p.axis&&Math.abs(p.size[k]-v)<.012))]
const edgeLabel=o=>o.axis==null?'':face(o.axis,o.sign)
const receiverLabel=o=>o.axis==null?'':face(o.axis,-o.sign)
export function featureText(p,f){
  if(f.type==='notch'){
    const position=f.lo.map((v,k)=>k===f.axis?'':axisName[k]+' '+fmt(v-p.lo[k])).filter(Boolean).join(' / ')
    return 'Scasso passante '+dims(f.w,f.h)+' mm · origine '+position+' · sp. '+mm(f.depth)
  }
  const side=face(f.axis,f.sign)
  if(f.type==='groove')return 'Cava '+dims(f.width,f.depth)+' mm su faccia '+side+' · '+axisName[f.cross]+' da '+mm(f.offset)
  const coords=f.center.map((v,k)=>k===f.axis?'':axisName[k]+' '+fmt(v-p.lo[k])).filter(Boolean).join(' / ')
  return featureName[f.type]+' '+dims(f.w,f.h)+' mm su faccia '+side+' · '+(f.through?'passante':'prof. '+mm(f.depth))+' · '+coords
}
const features=p=>p.features.map(f=>featureText(p,f)).join(' | ')
export function stockPlan(result,p,orientations){
  const stock=stockOf(p),material=mats[p.mat][0]
  const parts=result.panels.flatMap((o,i)=>{
    const option=orientations[i]
    if(option==='exclude')return []
    const [a,b]=option==='b'?[o.b,o.a]:[o.a,o.b]
    return [{id:o.id,name:o.name,a,b,t:o.t,grain:option!=='free',material}]
  })
  const ids=new Set(parts.map(x=>x.id))
  const conflict=result.joints.find(r=>r.type==='overlap'&&ids.has(r.a.id)&&ids.has(r.b.id))
  const blocked=conflict?'Interferenza tra '+conflict.a.id+' e '+conflict.b.id+'. Controlla i due pezzi prima del taglio.':
    !parts.length?'Nessun pezzo incluso.':''
  const layout=blocked?{sheets:[],unplaced:[]} :plan(parts,stock)
  return {parts,blocked,layout,stock}
}

const grainText={a:'A',b:'B',free:'Libera',exclude:'Escluso'}
export function panelRows(result,orientations,cut){
  const poses=new Map()
  cut.layout.sheets.forEach((sheet,i)=>sheet.items.forEach(q=>poses.set(q.id,[i+1,...[q.w,q.h,q.x,q.y].map(fmt),q.rotated?'Sì':'No'])))
  const header=['Codice','Ruolo geometrico','A mm','B mm','Spessore mm','Asse spessore','Vena su','Origine X mm','Origine Y mm','Origine Z mm',
    'Ingombro X mm','Ingombro Y mm','Ingombro Z mm','Lavorazioni osservate','Foglio','Posa X mm','Posa Y mm','Posizione X mm','Posizione Y mm','Ruotato','Triangoli non attribuiti']
  return [header,...result.panels.map((o,i)=>[o.id,o.name,fmt(o.a),fmt(o.b),fmt(o.t),axisName[o.axis],grainText[orientations[i]],
    ...o.lo.map(fmt),...o.size.map(fmt),features(o),...(poses.get(o.id)??[orientations[i]==='exclude'?'Escluso':cut.blocked?'Sospeso':'Fuori formato','','','','','']),result.unknown])]
}
export function jointRows(result){
  const header=['Primo','Lato','Secondo','Lato','Relazione','Evidenza','Tratto mm','Asse riferimento','Centro sul secondo mm','Presa mm',
    'Gioco mm','Scavi accoppiati','Origine X mm','Origine Y mm','Origine Z mm','Dettaglio','Scavi primo','Scavi secondo','Tasselli oblunghi rilevati, spessore × lunghezza × larghezza mm']
  return [header,...result.joints.map(o=>[o.a.id,edgeLabel(o),o.b.id,receiverLabel(o),relationName[o.type],kind(o),o.length==null?'':fmt(o.length),
    axisName[o.cross]||'',o.at==null?'':fmt(o.at),o.depth==null?'':fmt(o.depth),o.gap!=null?fmt(o.gap):o.play!=null?fmt(o.play):'',
    o.pairs?.length??'',...o.lo.map(fmt),describeJoin(o),o.pairs?.map(z=>featureText(o.a,z.f)).join(' | ')||'',o.pairs?.map(z=>featureText(o.b,z.g)).join(' | ')||'',
    o.pairs?.filter(z=>z.insert).map(({insert:t})=>[t.d,t.length,t.width].map(fmt).join(' × ')).join(' | ')||''])]
}
export function cutRows(cut){
  if(cut.blocked||cut.layout.unplaced.length)throw Error('Il piano di taglio non è completo.')
  const header=['Foglio','Materiale ipotizzato','Spessore mm','Lunghezza mm','Larghezza mm','Rifilo mm per lato','Sega rifilo','Sega','Solco mm','Taglio','Sezione X mm','Sezione Y mm','Origine X mm','Origine Y mm','Dal bordo','Misura mm','Lunghezza taglio mm','Verifica DWE','Pannelli']
  return [header,...cut.layout.sheets.flatMap((s,i)=>{
    const data=[i+1,s.material,...[s.t,s.w,s.h,cut.stock.trim].map(fmt),cut.stock.trim?sawNames[cut.stock.saw==='mixed'?'tsc':cut.stock.saw]:'']
    const parts=s.items.map(a=>a.id+' ('+dims(a.w,a.h)+' mm)').join(' | ')
    if(!s.cuts.length)return [[...data,...Array(11).fill(''),parts]]
    return s.cuts.map((c,j)=>[...data,sawNames[c.saw||cut.stock.saw],fmt(c.kerf??cut.stock.kerf),j+1,...[c.section.w,c.section.h,c.section.x,c.section.y].map(fmt),
      c.axis==='x'?'Sinistro':'Superiore',fmt(c.size),fmt(c.length),
      ['dewalt','csc'].includes(c.saw||cut.stock.saw)?(transverse(c.axis,c.section)?'Trasversale con riscontro dedicato':'Longitudinale'):'',parts])
  })]
}
export function panelList(result,orientations){
  if(!result.panels.length)return '<p class="ref-empty">Per cercare i pannelli, esporta un solido chiuso per pezzo con le facce interne. Verifica unità e verticale. Puoi anche usare le sole misure esterne.</p>'
  return '<div class="ref-help">Grezzi A × B × spessore in mm. Controlla il verso della vena per il piano di taglio. Puoi escludere un pezzo dal piano.</div>'+
    textList(result.panels,(o,i)=>'<div class="ref-row"><button data-panel="'+i+'" aria-pressed="false">'+
      '<span class="ref-code">'+o.id+'</span><span><b>'+o.name+'</b><small>'+dims(o.a,o.b,o.t)+' mm</small>'+
      (o.features.length?'<small class="ref-mach">'+textList(o.features.slice(0,3),f=>featureText(o,f)+'<br>')+
        (o.features.length>3?'Altri '+(o.features.length-3)+' scavi nel CSV':'')+'</small>':'')+'</span></button>'+
      '<select aria-label="Vena sul pezzo '+o.id+'" data-grain="'+i+'">'+
      choice('a','Vena A',orientations[i])+choice('b','Vena B',orientations[i])+choice('free','Libera',orientations[i])+choice('exclude','Escludi',orientations[i])+'</select></div>')
}
export function jointList(result,filter='all'){
  const list=result.joints
  if(!list.length)return '<p class="ref-empty">Nessuna superficie di giunzione riconosciuta. Per accostamenti quasi a contatto puoi aumentare la soglia dei giochi.</p>'
  const category=o=>o.type==='overlap'||o.type==='gap'?'verify':o.type==='groove'||o.pairs?'feature':'contact'
  const shown=list.map((o,i)=>({o,i})).filter(({o})=>filter==='all'||filter===category(o))
  return '<div class="ref-filter"><select aria-label="Tipo di giunzione" class="ref-kind">'+
    choice('all','Tutti gli accostamenti',filter)+choice('feature','Con scavi',filter)+choice('contact','Solo contatti',filter)+choice('verify','Giochi e interferenze',filter)+'</select>'+
    '<small>'+shown.length+' di '+list.length+'</small></div>'+
    '<div class="ref-help">Le superfici a contatto indicano come combaciano i pezzi. Il fissaggio resta da verificare. Quote locali dal lato sinistro, dal basso o dal retro.</div>'+
    (shown.length?textList(shown.slice(0,800),({o,i})=>{
      const style=category(o)
      return '<div class="ref-row ref-'+style+'"><button data-join="'+i+'" aria-pressed="false"><span class="ref-pair"><b>'+o.a.id+'</b> → <b>'+o.b.id+'</b></span>'+
        '<span><b>'+relationName[o.type]+'</b><small>'+describeJoin(o)+'</small></span></button></div>'
    }):'<p class="ref-empty">Nessuna corrispondenza per questo filtro.</p>')+
    (shown.length>800?'<p>Prime 800 righe. Nel CSV trovi tutti gli accostamenti.</p>':'')
}
export function cutView(cut,page,selected=''){
  const {layout,stock,parts,blocked}=cut
  if(blocked)return '<p class="ref-empty above">'+blocked+'</p>'
  const sheet=layout.sheets[page]
  const summary='<div class="ref-help">'+parts.length+' pezzi · '+dims(stock.w,stock.h)+' mm · '+sawNames[stock.saw]+
    ' · rifilo '+mm(stock.trim)+' per lato · '+kerfText(stock)+'. Per modificare il foglio torna a Taglio nel progetto.</div>'
  if(layout.unplaced.length)return summary+'<p class="ref-empty above">Fuori formato · '+layout.unplaced.join(', ')+'. Verifica vena, dimensioni del foglio e rifilo.</p>'
  return summary+'<div class="ref-filter"><select aria-label="Foglio importato" class="ref-sheet">'+
    textList(layout.sheets,(s,i)=>choice(i,'Foglio '+(i+1)+' di '+layout.sheets.length+' · '+mm(s.t),page))+
    '</select><b>Resa '+fmt(Math.round(sheet.yield*1000)/10)+'%</b></div>'+
    '<div class="ref-map">'+drawing(sheet,{selected})+'</div><div class="ref-filter"><small>'+sheet.items.length+' pezzi · '+sheet.cuts.length+' tagli</small>'+
    '<button class="ref-svg link">Scarica foglio SVG</button></div><div class="ref-help">Grezzi esterni, prima degli scavi. Misura dal bordo della sezione indicata, a rifilo eseguito. Verifica ogni passata con la tua attrezzatura.</div>'+
    '<div class="ref-table"><table><thead><tr><th>N.</th><th>Sega · solco</th><th>Sezione</th><th>Dal bordo</th><th>Misura</th></tr></thead><tbody>'+
    textList(sheet.cuts,(c,i)=>'<tr><td>'+(i+1)+'</td><td>'+passText(stock,c)+'</td><td>'+dims(c.section.w,c.section.h)+'</td><td>'+(c.axis==='x'?'Sinistro':'Superiore')+'</td><td>'+mm(c.size)+'</td></tr>')+
    '</tbody></table></div>'
}

export function selectedText(o){
  const origin=o.lo.map(fmt).join(' / ')
  return '<b>'+o.id+' · '+o.name+'</b> &nbsp; '+dims(o.a,o.b,o.t)+' mm<br>Origine X / Y / Z · '+origin+' mm · A lungo '+axisText(o.a,o)
}
