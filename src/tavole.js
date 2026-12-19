import {fmt,round} from './misure.js'

// Le tavole hanno la stessa origine dei solidi. Ogni centro si proietta
// dall'imbocco della mortasa sul pezzo effettivo, inclusi gli assi decentrati.
// A crescente verso destra nelle viste di faccia. B parte sempre dal fronte
// sui pannelli lavorati. Sul verso cambia la posizione del fronte sulla carta.
const labels={sx:'sinistra',dx:'destra',alto:'alta',basso:'bassa',sotto:'inferiore',sopra:'superiore',front:'frontale'}
const getFace=o=>o.groove?.face||({V:o.id==='F2'?'sx':'dx',H:o.id==='C1'?'sotto':'sopra',T:'dx'}[o.kind]||'front')
const from=side=>side==='basso'?'dal basso':side==='fronte'?'dal fronte':'da '+side
const dimensions=(...v)=>v.map(fmt).join(' × ')
const esc=x=>String(x).replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const join=(list,fn)=>list.map(fn).join('')
const MAX_ROWS=6, MAX_MARKS=6
function faceInfo(piece,side){
  const [left,right,zero,other,down]=({
    V:['Basso','Alto','Fronte','Retro',side==='dx'],
    H:['Sinistra','Destra','Fronte','Retro',side==='sotto'],
    F:['Basso','Alto','Sinistra','Destra',true],
    P:['Sinistra','Destra','Basso','Alto',false],
    T:['Fronte','Retro','Basso','Alto',false]
  })[piece.kind]
  return {side,label:'Faccia '+labels[side],left,right,zero,other,down}
}
function projectRows(piece,m){
  const grouped=new Map(),vertical=piece.kind==='V'
  for(const pocket of m.byPart[piece.id]||[]){
    const {joint,face,side,point,index,d,width,depth,stop}=pocket
    const j=m.joints[joint]
    const axis=face===vertical?1:0
    const from=axis?'basso':'sinistra'
    const at=round(point[axis]-piece.xyz[axis]),z=round(piece.xyz[2]+piece.size[2]-point[2])
    if(!grouped.has(joint))grouped.set(joint,{
      code:'G'+(joint+1),joint,face,side,other:face?j.edge:j.face,from,at,d,depth,stop,
      label:(face?'Faccia ':'Costa ')+labels[side],tenon:j.profile.label,centers:[]
    })
    grouped.get(joint).centers.push({z,index,width,id:pocket.id})
  }
  return [...grouped.values()].sort((a,b)=>Number(b.face)-Number(a.face)||a.at-b.at||a.joint-b.joint)
}

// Una riga non attraversa mai due pagine. Se una fila richiede due righe,
// ripetere la posizione dell'asse e la misura dell'apertura per entrambe.
function split(row){
  const slices=[]
  for(let i=0;i<row.centers.length;i+=MAX_MARKS){
    const centers=row.centers.slice(i,i+MAX_MARKS)
    slices.push({...row,centers,first:i+1,last:i+centers.length,total:row.centers.length})
  }
  return slices
}
export function panelPages(p,m,piece){
  const rows=projectRows(piece,m),faces=[...new Set(rows.filter(r=>r.face).map(r=>r.side))]
  if(!faces.length)faces.push(getFace(piece))
  const edges=rows.filter(r=>!r.face)
  const pages=[]
  for(const [i,side] of faces.entries()){
    const groups=rows.filter(r=>r.face&&r.side===side)
    // Le coste sono comuni ai due versi. Le indichiamo una volta sola.
    if(!i)groups.push(...edges)
    const face=faceInfo(piece,side),groove=side===piece.groove?.face?{...m.groove,length:piece.groove.length}:null
    let page
    for(const group of groups.length?groups:[null]){
      const lines=group?split(group):[]
      if(!page||page.lines.length+lines.length>MAX_ROWS){
        page={face,groove,groups:[],lines:[],piece,issues:m.issues,project:p.name,method:p.method,
          count:rows.reduce((n,g)=>n+g.centers.length,0),index:m.parts.indexOf(piece)+1,panels:m.parts.length}
        pages.push(page)
      }
      if(group){page.groups.push(group);page.lines.push(...lines)}
    }
  }
  return pages.map((page,i)=>({...page,number:i+1,total:pages.length,
    // Le gole sono passanti e si lavorano una sola volta.
    grooveRepeat:!!page.groove&&pages.slice(0,i).some(other=>other.groove)}))
}

export function drawingBook(p,m,filter='all'){
  const items=m.parts.filter(o=>filter==='all'||(filter==='milled'&&(o.groove||m.byPart[o.id]?.length))||filter===o.id)
  return items.flatMap(o=>panelPages(p,m,o))
}

// Coordinate della pagina in mm. La scala della vista principale è uniforme,
// le sezioni a lato sono ingrandimenti. La copia su carta non è una dima.
const ink='#15201c',sub='#40514a',soft='#85918c'
function txt(x,y,text,size=3.25,bold=400,align='start',limit=0,color=ink){
  // Evita di comprimere testi normali, anche nelle esportazioni senza CSS.
  const est=Array.from(String(text)).reduce((n,c)=>n+(/[iIl.,' ]/.test(c)?.28:/[WM@%]/.test(c)?.9:/[A-Z0-9]/.test(c)?.64:.55),0)*size
  const fit=limit&&est>limit?' textLength="'+limit+'" lengthAdjust="spacingAndGlyphs"':''
  return '<text x="'+round(x)+'" y="'+round(y)+'" font-size="'+size+'" font-weight="'+bold+'" text-anchor="'+align+'" fill="'+color+'"'+fit+'>'+esc(text)+'</text>'
}
const path=(d,w=.26,c=ink,fill='none',props='')=>'<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" fill="'+fill+'" '+props+'/>'
const line=(x,y,u,v,w,c)=>path('M'+round(x)+' '+round(y)+'L'+round(u)+' '+round(v),w,c)
const rect=(x,y,w,h,fill='none',border=ink,stroke=.3,r=0)=>'<rect x="'+round(x)+'" y="'+round(y)+'" width="'+round(w)+'" height="'+round(h)+'" rx="'+round(r)+'" fill="'+fill+'" stroke="'+border+'" stroke-width="'+stroke+'"/>'
const view=(x,y,angle,content)=>'<g transform="translate('+round(x)+' '+round(y)+') rotate('+angle+')">'+content+'</g>'
function dim(x,y,length,spacing,label,rotation=0){
  const tick=1.1,sg=Math.sign(spacing)
  return view(x,y,rotation,
    line(0,sg*.8,0,spacing+sg*1.6,.2,soft)+line(length,sg*.8,length,spacing+sg*1.6,.2,soft)+
    line(-1,spacing,length+1,spacing,.23)+join([0,length],n=>line(n-tick,spacing+tick,n+tick,spacing-tick,.43))+
    txt(length/2,spacing+(spacing<0?-1.2:4.1),label,3.45,700,'middle'))
}
function pocket(x,y,width,d,marked=true){
  return rect(x-width/2,y-d/2,width,d,'#e1e5e3',ink,.22,d/2)+
    (marked?line(x-.95,y,x+.95,y,.18)+line(x,y-.95,x,y+.95,.18):'')
}
// Equispazia i rimandi, lasciando l'asse della guida sul centro esatto.
function layoutLabels(list,min,max,gap){
  const step=Math.min(gap,(max-min)/Math.max(1,list.length-1))
  let last=min-step
  return list.map((x,i)=>last=Math.min(Math.max(x,last+step),max-step*(list.length-1-i)))
}
function panelView(page){
  const {piece:o,face:f,groove:g}=page
  const s=Math.min(135/o.a,53/o.b),w=s*o.a,h=s*o.b
  const x=82-w/2,y=66-h/2,X=x+w,Y=y+h
  const by=z=>f.down?y+z*s:Y-z*s
  const faceRows=page.groups.filter(r=>r.face)
  const range=faceRows.map(r=>x+r.at*s),tags=layoutLabels(range,15,155,25)
  const front=f.down?f.zero:f.other,back=f.down?f.other:f.zero
  const title=f.label+(page.total>1?'   ·   Pagina '+page.number+' di '+page.total:'')
  let svg=txt(3.5,23.9,title,4,700)+txt(168,23.8,'A '+from(f.left.toLowerCase())+'    /    B '+from(f.zero.toLowerCase()),3.2,500,'end',80,sub)
  svg+=rect(x,y,w,h,'white',ink,.45)
  if(g){
    const a=by(o.b-g.offset),b=by(o.b-g.offset-g.width)
    svg+=rect(x,Math.min(a,b),w,Math.abs(a-b),'#c6ceca',ink,.2)
  }
  for(const [i,row] of faceRows.entries()){
    const pos=range[i]
    svg+=path('M'+pos+' '+y+'V'+Y,.18,soft,'none','stroke-dasharray="1.3 .7"')
    svg+=path('M'+pos+' '+y+'L'+pos+' '+(y-2.4)+'L'+tags[i]+' 32.7',.23,sub)
    svg+=txt(tags[i],31.6,row.code+' · '+fmt(row.at),3.2,700,'middle',23)
    for(const c of row.centers)svg+=view(pos,by(c.z),90,pocket(0,0,c.width*s,row.d*s))
  }
  // Evidenzia lo zero di B con una linea spessa e l’origine con un punto.
  const mainEdge=by(0)
  svg+=line(x,mainEdge,X,mainEdge,.72)+'<circle cx="'+x+'" cy="'+mainEdge+'" r="1.05" fill="'+ink+'"/>'
  svg+=dim(x,Y,w,10,'A   '+fmt(o.a))+dim(X,Y,h,8,'B   '+fmt(o.b),-90)
  svg+=view(x-3.1,66,-90,txt(0,0,f.left,3,600,'middle'))+
    txt(82,Y+5,back.toUpperCase(),2.85,f.down?500:700,'middle',0,sub)
  // Il bordo superiore viene identificato fuori dalle linee di richiamo.
  svg+=txt(4,106.7,'In alto  ·  '+front,3,600)+txt(168,106.7,f.left+'  →  '+f.right,3,600,'end')
  svg+=txt(4,112.5,'Punto pieno = origine. Tratto forte = bordo di riferimento B. '+(o.grain?'Vena parallela ad A.':'Vena libera.'),3.1,400,'start',162,sub)
  return svg
}
function section(page){
  const {groove:g,piece:o}=page
  let html=txt(176,23.8,'OF 1400    /    Sezione dal retro',3.75,700)
  // Dettaglio della porzione posteriore. L'interruzione a sinistra
  // indica il proseguimento verso il fronte, non un'altra battuta.
  const s=Math.min(19/o.t,52/(g.width+g.offset)),y=34,x=263,h=o.t*s
  const a=x-g.offset*s,b=a-g.width*s,deep=g.depth*s
  html+=path('M187 '+y+'H'+b+'v'+deep+'H'+a+'V'+y+'H'+x+'v'+h+'H187l1.4 '+(-h/2)+'Z',.36,ink,'#e9eceb')
  html+=dim(a,y,x-a,-4.6,fmt(g.offset))+dim(x,y+h,h,5,fmt(o.t),-90)
  html+=line(b,y+deep,204,47,.24)+txt(202,48,'Prof. '+fmt(g.depth),3.15,700,'end')
  html+=line((a+b)/2,y+.6,199,29,.24)+txt(197,30,'Cava '+fmt(g.width),3.15,700,'end')
  html+=txt(176,59.5,'Lembo '+fmt(g.offset)+' dal retro  ·  Larghezza '+fmt(g.width)+'  ·  Prof. '+fmt(g.depth),3.25,700,'start',97)
  html+=txt(176,65,'Su tutta A ('+fmt(g.length)+')  ·  Fresa Ø '+fmt(g.bit)+'  ·  Residuo '+fmt(o.t-g.depth),3.13,500,'start',97)
  html+=txt(176,70.4,(page.grooveRepeat?'Cava già indicata  ·  ':'')+'Limiti dal fronte  '+fmt(o.b-g.offset-g.width)+'  e  '+fmt(o.b-g.offset),3.05,500,'start',97,sub)
  return html
}
function sectionFlat(page){
  const {piece:o}=page
  let html=txt(176,23.8,'Sezione e riferimenti',3.8,700)
  html+=rect(184,35,72,12,'#e9eceb')+dim(256,47,12,7,fmt(o.t),-90)+dim(184,35,72,-5.1,'B   '+fmt(o.b))
  html+=txt(176,55.7,'Spessore finito   '+fmt(o.t)+' mm',3.6,700)
  html+=txt(176,62.4,'Nessuna scanalatura per la schiena su questa faccia.',3.15,500,'start',97)
  html+=txt(176,69.2,o.role==='back'?'Verifica il verso e il gioco in montaggio.':'Leggi i riferimenti con il mobile visto dal davanti.',3.15,400,'start',97,sub)
  return html
}

function edgeViews(page){
  const {piece:o}=page
  const edges=page.groups.filter(g=>!g.face)
  let svg=''
  for(const [i,g] of edges.entries()){
    const y=78.8+i*20,up=g.side==='dx'||g.side==='basso'
    // B orizzontale, con il fronte sul lato sinistro per entrambe le coste.
    // Esalta il solo spessore su pezzi profondi per mostrare l'asse decentrato.
    const X=z=>180+z*90/o.b,Y=t=>y+4+(up?1-t/o.t:t/o.t)*7
    svg+=txt(176,y,g.code+'   '+g.label,3.35,700)+txt(273,y,'Asse '+fmt(g.at)+' '+from(g.from),3.05,500,'end')
    svg+=rect(180,y+4,90,7,'#fff',ink,.3)+line(180,Y(0),270,Y(0),.67)
    svg+=line(180,y+4,180,y+11,.66)
    svg+=path('M180 '+Y(g.at)+'h90',.18,soft,'none','stroke-dasharray="1.3 .7"')
    for(const c of g.centers){
      // Stessa trasformazione affine per asola e contorno della costa.
      svg+='<g transform="translate('+X(c.z)+' '+Y(g.at)+') scale('+(90/o.b)+' '+(7/o.t)+')">'+
        rect(-c.width/2,-g.d/2,c.width,g.d,ink,ink,0,g.d/2)+'</g>'
    }
    svg+=txt(180,y+14.9,'Fronte',2.8,700)+txt(270,y+14.9,'Retro',2.8,500,'end')+
      txt(225,y+14.9,'Bordo forte = '+g.from,2.8,500,'middle',52,sub)
  }
  if(edges.length!==2){
    if(edges.length===1)return svg+txt(176,105,'Quota C misurata dal bordo in grassetto.',3.2)
    const c=page.groups[0]
    if(c){
      const shapeWidth=c.centers[0].width
      const scale=Math.min(1.95,12/c.d),w=scale*shapeWidth,h=scale*c.d
      svg+=txt(176,79,'Dettaglio '+c.code+'   /   primo centro',3.55,700)
      svg+=pocket(203,96,w,h)+dim(203-w/2,96-h/2,w,-5,fmt(shapeWidth))+dim(203+w/2,96+h/2,h,5,'Ø '+fmt(c.d),-90)
      svg+=txt(236,89,'Prof.   '+fmt(c.depth),3.4,700)+txt(236,95,'Battuta   '+fmt(c.stop),3.3)+txt(236,101,'Tassello   '+c.tenon,3.3)
      svg+=txt(176,111,'Aperture e quote degli altri centri in tabella.',3.25,500,'start',96,sub)
    }else{
      svg+=txt(176,80,'Controlli sul pezzo',3.75,700)
      for(const [i,t] of ['Codice e faccia di riferimento','Lati A e B e controllo delle diagonali','Spessore e verso della vena'].entries())
        svg+=rect(177,85+9*i,3.7,3.7)+txt(184,88+9*i,t,3.4)
    }
  }
  return svg
}
function dataTable(page){
  const {piece,piece:{id},lines}=page
  const text=page.issues.length?'PIANO DOMINO SOSPESO    /    Non usare per tracciare le giunzioni':lines.length?
    'DOMINO DF 500    /    '+(page.total>1?'File in questa vista':'Tracciatura')+'    ·    '+page.count+' mortase sul pezzo':
    page.method==='none'?'DOMINO disattivato nel progetto':'Nessuna mortasa DOMINO su '+id
  let svg=txt(3.5,121.1,text,3.68,700,'start',168)+txt(273.5,121.1,'Quote assolute ai centri   /   mm',3.45,700,'end')
  if(!lines.length){
    if(page.issues.length){
      const msg=page.issues.join(' ').match(/.{1,106}(?:\s|$)|\S+/gu)||[]
      svg+=join(msg.slice(0,5),(t,i)=>txt(4,132+i*7,t,3.6,600,'start',267))
    }else{
      const note=piece.role==='door'?'Ferramenta, cerniere e relativi fori non sono compresi.':piece.role==='shelf'?'Eventuali reggipiani e relativi fori vanno definiti separatamente.':piece.role==='back'?'Controlla l’inserimento della schiena prima dell’assemblaggio definitivo.':'Le lavorazioni accessorie e la ferramenta vanno definite separatamente.'
      svg+=txt(4,132,note,3.55,500)+txt(4,145,'Appunti di laboratorio',3.4,700)+join([153,162,171],y=>line(4,y,273,y,.17,soft))
    }
    return svg
  }
  const cols=[0,16,49,68,96,170,184,211,229,248,277]
  const headers=['Fila','Superficie','Con','Asse A / C','Centri B dal fronte','Ø','Apertura','Prof.','Battuta','Tassello']
  svg+=rect(.3,124,276.4,7.2,'#e9eceb','none')
  const values=(list,baseline,title=false)=>join(list,(v,i)=>txt(cols[i]+1.8,baseline,v,title?2.98:3.25,title||[0,3,4].includes(i)?700:400,'start',cols[i+1]-cols[i]-3.3))
  svg+=values(headers,129,true)
  for(const [i,l] of lines.entries()){
    const marks=l.centers.map(c=>fmt(c.z)).join('  ·  ')
    const widths=[...new Set(l.centers.map(c=>fmt(c.width)))]
    const place=l.face?'A   '+fmt(l.at):'C   '+fmt(l.at)
    const range=l.total>MAX_MARKS?'  ('+l.first+'–'+l.last+')':''
    const label=l.label+range
    svg+=values([l.code,label,l.other,place,marks,fmt(l.d),widths.join(' / '),fmt(l.depth),fmt(l.stop),l.tenon],136.1+i*6.35)
    svg+=line(.25,137.9+i*6.35,276.75,137.9+i*6.35,.17,soft)
  }
  svg+=join(cols.slice(1,-1),x=>line(x,124,x,131.55+lines.length*6.35,.16,soft))
  const axis=page.piece.kind==='V'?'sinistra':'basso'
  svg+=txt(3.5,174.5,'A sulla faccia '+from(page.face.left.toLowerCase())+'   ·   C sulla costa '+from(axis)+'   ·   Apertura = lunghezza asola, prima / successive. Le parentesi numerano i centri della fila.',3.08,500,'start',269)
  svg+=txt(3.5,179.1,'Prof. = scavo effettivo   ·   Battuta = profondità impostata sulla DF 500   ·   Tassello = spessore × lunghezza. Verifica su scarto prima di lavorare.',3.08,500,'start',269,sub)
  return svg
}
export function pageSVG(page){
  const {piece:o,index,panels,number,total}=page
  const id=o.id+'   '+o.name
  return '<svg xmlns="http://www.w3.org/2000/svg" class="tp-paper" viewBox="0 0 277 190" width="277mm" height="190mm" role="img" aria-label="'+esc(id+' · '+page.face.label)+'" font-family="Arial, Helvetica, sans-serif" style="font-variant-numeric:tabular-nums">'+
    '<title>'+esc(id+' / '+page.project)+'</title>'+
    rect(.25,.25,276.5,189.5,'white',ink,.42)+line(.25,17.25,276.75,17.25,.4)+line(172,17.25,172,115.5,.3)+line(.25,115.5,276.75,115.5,.4)+line(.25,181.5,276.75,181.5,.34)+
    line(172,73.5,276.75,73.5,.25)+
    txt(3.5,8.1,id,6.45,700,'start',162)+txt(3.7,14.1,page.project,3.6,500,'start',164,sub)+
    txt(273.5,7.9,dimensions(o.a,o.b,o.t)+' mm',5.55,700,'end',99)+
    txt(273.5,14.1,'A × B × s    /    '+o.material+'    /    1 pezzo',3.32,500,'end',99,sub)+
    panelView(page)+(page.groove?section(page):sectionFlat(page))+edgeViews(page)+dataTable(page)+
    txt(3.5,187,'INCASTRO    /    '+o.id+'    /    '+index+' di '+panels,3.32,700,'start',62)+
    txt(136,187,'Misure nette in mm   ·   Viste fuori scala   ·   Usa le quote scritte',3.2,500,'middle',140)+
    txt(273.5,187,'Tavola   '+o.id+'   ·   '+number+' / '+total,3.32,700,'end',60)+'</svg>'
}
export const printDrawings=pages=>join(pages,page=>'<div class="tp-sheet">'+pageSVG(page)+'</div>')
export const printCSS='@page{size:A4 landscape;margin:10mm} @media print{.tp-sheet{break-inside:avoid;page-break-inside:avoid;width:100%;margin:0;padding:0}.tp-sheet+.tp-sheet{break-before:page;page-break-before:always}.tp-sheet .tp-paper{width:100%;height:auto;max-width:276.4mm;max-height:189.5mm;display:block;margin:auto}}'
export function standaloneDrawings(p,pages){
  // Fascicolo portatile senza script e senza riferimenti esterni.
  return '<!doctype html><html lang="it"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(p.name)+' · Tavole Incastro</title><style>body{margin:0} @media screen{body{background:#e2e6e4}.tp-sheet{margin:16px auto;max-width:1150px;padding:8px}.tp-paper{width:100%;height:auto;display:block}}'+printCSS+'</style><body>'+printDrawings(pages)+'</body></html>'
}
