import {gripView} from './tavola-prese.js'
import {bandNote} from './bordi.js'
import {connectors} from './parco.js'
import {fmt,round} from './misure.js'
import {shortSide,edgeName} from './coste.js'
import {axesOf,measure} from './giunti-pannelli.js'
import {floorSides} from './mobile.js'
import {faceLabel,drillFace,backContours} from './ferramenta.js'
import {mountPage,mountView,cleatSection} from './tavola-sospensione.js'
import {machineSetup} from './impostazioni-domino.js'

// Le tavole hanno la stessa origine dei solidi. Ogni centro si proietta
// dall'imbocco della mortasa sul pezzo effettivo, inclusi gli assi decentrati.
// A crescente verso destra nelle viste di faccia. B parte sempre dal fronte
// sui pannelli lavorati. Sul verso cambia la posizione del fronte sulla carta.
const labels={sx:'sinistra',dx:'destra',alto:'alta',basso:'bassa',sotto:'inferiore',sopra:'superiore',front:'frontale',fronte:'frontale',retro:'posteriore'}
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
  return {side,label:piece.bevel?'Grezzo · Vista dal fronte':'Faccia '+labels[side],left,right,zero,other,down}
}
export function projectRows(piece,m){
  const grouped=new Map(),[a]=axesOf(piece)
  for(const pocket of m.byPart[piece.id]||[]){
    const {joint,face,side,point,index,d,width,depth,stop}=pocket
    const j=m.joints[joint]
    const run=pocket.run??2,axis=3-pocket.axis-run,swap=run===a
    const from=['sinistra','basso','fronte'][axis]
    const at=measure(piece,axis,point),z=measure(piece,run,point)
    const start=['Sinistra','Basso','Fronte'][run],end=['Destra','Alto','Retro'][run]
    const span=piece.size[run]
    if(!grouped.has(joint))grouped.set(joint,{
      machine:pocket.machine,...(pocket.through?{through:true}:{}),code:'G'+(joint+1),joint,face,side,other:face?j.edge:j.face,from,at,d,depth,stop,swap,run,start,end,span,crossSpan:piece.size[axis],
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
import {detailSVG,detailPages} from './tavola-dettagli.js'
export function panelPages(p,m,piece){
  const rows=projectRows(piece,m),faces=[...new Set(rows.filter(r=>r.face).map(r=>r.side))]
  if(!faces.length)faces.push(getFace(piece))
  const edges=rows.filter(r=>!r.face)
  const pages=[]
  for(const [i,side] of faces.entries()){
    const groups=rows.filter(r=>r.face&&r.side===side)
    // Le coste sono comuni ai due versi. Le indichiamo una volta sola.
    if(!i)groups.push(...edges)
    const face=faceInfo(piece,side),groove=side===piece.groove?.face?{...(piece.channel||m.groove),length:piece.groove.length}:null
    let page
    for(const group of groups.length?groups:[null]){
      const lines=group?split(group):[]
      if(!page||page.lines.length+lines.length>MAX_ROWS||group&&!group.face&&page.groups.filter(r=>!r.face).length>=2){
        page={face,groove,groups:[],lines:[],piece,issues:m.issues,project:p.name,method:m.joints.length?'domino':p.method,locating:p.domino?.locating,
          count:rows.reduce((n,g)=>n+g.centers.length,0),index:m.parts.indexOf(piece)+1,panels:m.parts.length}
        pages.push(page)
      }
      if(group){page.groups.push(group);page.lines.push(...lines)}
    }
  }
  const holes=m.holesByPart?.[piece.id]||[]
  // Una sola tavola se sul pezzo ci sono esclusivamente forature. Sui
  // montanti restano anche le pagine per DF 500, OF 1400 e le due facce.
  if((holes.length||piece.notches)&&!rows.length&&!piece.groove)pages.length=0
  for(const side of new Set([...holes,...(piece.notches||[])].map(h=>h.side))){
    const list=holes.filter(h=>h.side===side).sort((a,b)=>a.v-b.v||a.u-b.u)
    for(let start=0;start<Math.max(1,list.length);start+=12){
      pages.push({face:{side,label:(piece.role==='back'?'Scassi attaccaglie · ':piece.notches?'Scassi e ganci · ':'Fori · ')+faceLabel[side]},holes:list.slice(start,start+12),
        firstHole:start+1,faceCount:list.length,groups:[],lines:[],piece,issues:m.issues,
        project:p.name,method:p.method,index:m.parts.indexOf(piece)+1,panels:m.parts.length})
    }
  }
  if(piece.cutouts?.length){
    if(!rows.length&&!piece.groove&&!holes.length&&!piece.notches)pages.length=0
    for(let start=0;start<piece.cutouts.length;start+=6)
      pages.push({cutStart:start,face:{side:'sopra',label:'Scassi passanti · vista dall’alto'},groups:[],lines:[],piece,
        issues:m.fitIssues||[],project:p.name,method:p.method,index:m.parts.indexOf(piece)+1,panels:m.parts.length})
  }
  if(piece.recess){
    if(!rows.length&&!piece.groove&&!holes.length&&!piece.notches&&!piece.cutouts?.length)pages.length=0
    pages.push({grip:true,piece,face:{label:'Presa fresata'},groups:[],lines:[],issues:[],project:p.name,index:m.parts.indexOf(piece)+1,panels:m.parts.length})
  }
  if(piece.mitres?.length)pages.push({angled:true,piece,face:{label:'Coste a 45°'},groups:[],lines:[],issues:[],project:p.name,
    index:m.parts.indexOf(piece)+1,panels:m.parts.length})
  if(piece.routes?.length){
    if(!rows.length&&!piece.groove&&!holes.length&&!piece.notches&&!piece.cutouts?.length&&!piece.recess&&!piece.mitres?.length)pages.length=0
    for(const side of new Set(piece.routes.map(r=>r.face))){
      const list=piece.routes.filter(r=>r.face===side).sort((a,b)=>a.start-b.start||a.offset-b.offset)
      for(let i=0;i<list.length;i+=8){
        const face=faceInfo(piece,side)
        pages.push({face:{...face,label:'Fresature · '+face.label},routes:list.slice(i,i+8),groups:[],lines:[],piece,
          issues:m.issues,project:p.name,method:p.method,index:m.parts.indexOf(piece)+1,panels:m.parts.length})
      }
    }
  }
  for(const detail of detailPages(piece))pages.push({detail,piece,face:{label:detail.op.title},groups:[],lines:[],issues:m.issues,project:p.name,index:m.parts.indexOf(piece)+1,panels:m.parts.length})
  const drills=m.connectors?.cuts.filter(h=>h.part===piece.id)||[]
  for(const side of new Set(drills.map(h=>h.side))){
    const list=drills.filter(h=>h.side===side).sort((a,b)=>a.v-b.v||a.u-b.u)
    for(let i=0;i<list.length;i+=8)pages.push({locks:list.slice(i,i+8),face:{side,label:'Connettori · '+side},
      groups:[],lines:[],piece,issues:[],project:p.name,index:m.parts.indexOf(piece)+1,panels:m.parts.length})
  }
  const foot=piece.role==='side'&&floorSides(p)?{bottom:p.base,top:round(p.base+p.t)}:null
  const supports=piece.id==='B1'?m.parts.filter(o=>o.support):[]
  const skipped=piece.recessIssue||m.fitIssues?.find(s=>s.startsWith(piece.id+' · ')&&s.includes('Apertura sospesa'))
  const assembly=m.connectors?.assembly?.filter(o=>o.edge===piece.id||o.face===piece.id).length
  return pages.map((page,i)=>({...page,foot,supports,skipped,assembly,number:i+1,total:pages.length,drills:holes.length,blocked:m.hardwareIssues?.[0]||'',
    // Le gole sono passanti e si lavorano una sola volta.
    grooveRepeat:!!page.groove&&pages.slice(0,i).some(other=>other.groove)}))
}

export function drawingBook(p,m,filter='all'){
  const locks=new Set(m.connectors?.cuts.map(h=>h.part))
  const items=m.parts.filter(o=>((filter==='locks'||filter==='milled')&&locks.has(o.id))||filter==='all'||(filter==='hardware'&&(m.holesByPart?.[o.id]?.length||o.notches||o.operations?.some(v=>v.variant==='opener')))||
    (filter==='milled'&&(o.operations||o.recess||o.bevel||o.mitres?.length||o.cutouts?.length||o.groove||o.routes?.length||m.byPart[o.id]?.length||m.holesByPart?.[o.id]?.length||o.notches))||filter===o.id)
  const pages=items.flatMap(o=>panelPages(p,m,o))
  if(m.mount&&(filter==='all'||filter==='mount'))pages.push(mountPage(p,m))
  return filter==='locks'?pages.filter(page=>page.locks):filter==='hardware'?pages.filter(page=>page.holes||page.detail?.op.variant==='opener'):pages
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
const pen={txt,path,line,rect,dim,ink,sub,soft,dimensions}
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
// Ingombro di montaggio, senza introdurre uno scavo sulla faccia.
// A va dal piede verso l'alto. Sulle tavole fori la stessa direzione è V.
const footNote=f=>'Fondo tra '+fmt(f.bottom)+' e '+fmt(f.top)+' mm dal piede'
function footLines(f,segment){
  return path([f.bottom,f.top].map(segment).join(''),.24,sub,'none','stroke-dasharray="2 .8"')
}
function routeView({face:f,piece:o,routes,issues,number,total}){
  const s=Math.min(208/o.a,50/o.b),w=o.a*s,h=o.b*s,x=138.5-w/2,y=61-h/2
  let svg=txt(5,25,f.label+'    /    '+number+' di '+total,4.2,700)+
    txt(272,25,'A '+from(f.left.toLowerCase())+'    /    B dal fronte',3.6,500,'end')+
    rect(x,y,w,h,'white',ink,.4)+txt(x+w/2,y-2,f.down?'Fronte':'Retro',3.1,600,'middle')+
    txt(x+w/2,y+h+5,f.down?'Retro':'Fronte',3.1,600,'middle')+
    txt(x-3,62,f.left,3.2,600,'end')+txt(x+w+3,62,f.right,3.2,600)
  const columns=[5,49,82,117,164,199,232,257]
  const row=(values,v,bold)=>join(values,(z,i)=>txt(columns[i],v,z,3.25,bold?700:500,'start',(columns[i+1]||277)-columns[i]-2))
  svg+=line(4,95,273,95,.35)+row(['Lavorazione','A inizio','A fine','B dal fronte','Dal retro','Larghezza','Prof.','Fresa Ø'],101,true)
  for(const [i,r] of routes.entries()){
    const t=o.b-r.offset-r.width
    svg+=rect(x+s*r.start,y+s*(f.down?t:r.offset),s*r.length,s*r.width,r.type==='track'?'#edc995':'#a4cfc9',ink,.24)+
      line(4,104+i*7.4,273,104+i*7.4,.18,soft)+
      row([(r.type==='track'?'Pista ':'Schiena ')+r.source,fmt(r.start),fmt(r.start+r.length),
        fmt(t)+' – '+fmt(t+r.width),fmt(r.offset),fmt(r.width),fmt(r.depth),r.bit?fmt(r.bit):'—'],109+i*7.4,false)
  }
  return svg+txt(5,170,'Le quote indicano la sede finita. Controlla arresti, raggi di fine corsa e accoppiamento su uno scarto dello stesso spessore.',3.25,500,'start',267)+
    txt(5,177,issues?.length?'DA VERIFICARE   /   '+issues[0]:'Per le piste verifica giochi, profilo e profondità con il sistema scelto prima di fresare.',3.2,600,'start',267,issues?.length?'#9c421d':sub)
}

function panelView(page){
  const {piece:o,face:f,groove:g}=page
  const s=Math.min(135/o.a,53/o.b),w=s*o.a,h=s*o.b
  const x=82-w/2,y=66-h/2,X=x+w,Y=y+h
  const by=z=>f.down?y+z*s:Y-z*s
  const faceRows=page.groups.filter(r=>r.face)
  const range=faceRows.map(r=>x+(r.swap?r.centers[0].z:r.at)*s),tags=layoutLabels(range,15,155,25)
  const front=f.down?f.zero:f.other,back=f.down?f.other:f.zero
  const title=f.label+(page.total>1?'   ·   Pagina '+page.number+' di '+page.total:'')
  let svg=txt(3.5,23.9,title,4,700)+txt(168,23.8,'A '+from(f.left.toLowerCase())+'    /    B '+from(f.zero.toLowerCase()),3.2,500,'end',80,sub)
  svg+=rect(x,y,w,h,'white',ink,.45)
  for(const cut of o.mitres||[]){
    const [a]=axesOf(o),first=cut.sign===(cut.axis===2?1:-1)
    const u=first?x:X,v=by(first?0:o.b)
    svg+=cut.axis===a?line(u,y,u,Y,1.05,'#ac490b'):line(x,v,X,v,1.05,'#ac490b')
  }
  if(page.foot)svg+=footLines(page.foot,a=>'M'+round(x+a*s)+' '+round(y)+'V'+round(Y))
  if(g){
    const a=by(o.b-g.offset),b=by(o.b-g.offset-g.width)
    svg+=rect(x,Math.min(a,b),w,Math.abs(a-b),'#c6ceca',ink,.2)
  }
  for(const [i,row] of faceRows.entries()){
    const pos=range[i]
    if(row.swap){
      const yy=by(row.at)
      svg+=line(x,yy,X,yy,.18,soft)
      for(const c of row.centers)svg+=pocket(x+c.z*s,yy,c.width*s,row.d*s)
      svg+=txt(tags[i],31.6,row.code+' · B '+fmt(row.at),3.2,700,'middle',23)
      continue
    }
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
  const orientation=o.mitres?.length?'Coste arancioni a 45° · vedi pagina '+page.total:o.bevel?'Rifilo sul bordo '+(o.bevel==='bottom'?'basso':'alto'):'In alto  ·  '+front
  svg+=txt(4,106.7,orientation,3,600)+txt(168,106.7,f.left+'  →  '+f.right,3,600,'end')
  const legend=page.foot?footNote(page.foot)+' · Tratteggio di montaggio. ':'Punto pieno = origine. Tratto forte = bordo di riferimento B. '
  const key=legend+(o.grain?'Vena parallela ad A.':'Vena libera.')
  if(page.supports?.length){
    // Il bordo del grezzo B1 può essere arretrato rispetto al fianco.
    const ref='Assi zoccolo dal lato esterno sinistro del mobile'
    const marks=page.supports.map(q=>q.id+'  '+fmt(q.centerX)).join(' · ')
    const label=marks.length<=56?ref+'   /   '+marks:ref+'   /   '+page.supports.length+' centri nel riepilogo dello zoccolo'
    svg+=txt(84,106.7,key,3,400,'middle',94,sub)+txt(4,112.5,label,3.22,700,'start',162)
  }else svg+=txt(4,112.5,key,3.1,400,'start',162,sub)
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
function bevelDiagram({piece:o}){
  const [a,b]=axesOf(o),s=Math.min(122/o.a,66/o.b),w=o.a*s,h=o.b*s
  const x=78-w/2,y=66-h/2,brown='#98400a',color='#f6e3c8'
  const start=k=>k===2?1:-1
  const at=(axis,sign)=>o.mitres.find(c=>c.axis===axis&&c.sign===sign)
  let svg=txt(5,26,'Coste a 45° · grezzo, punta lunga ('+o.mitres[0].longFace+')',4.25,700,'start',139)+
    txt(5,32,'A da '+edgeName(a,start(a))+' verso '+edgeName(a,-start(a))+'   /   B da '+edgeName(b,start(b))+' verso '+edgeName(b,-start(b)),3.2,500,'start',138,sub)+
    rect(x,y,w,h,'#f6f8f8',ink,.4)+dim(x,y+h,w,8,'A   '+fmt(o.a))+dim(x+w,y+h,h,6,'B   '+fmt(o.b),-90)
  for(const [i,c] of o.mitres.entries()){
    const first=c.sign===start(c.axis),dx=first?1:-1
    const u=first?x:x+w,v=first?y:y+h
    const lineAt=offset=>c.axis===a?'M'+(u+dx*offset)+' '+y+'v'+h:'M'+x+' '+(v+dx*offset)+'h'+w
    svg+=path(lineAt(0),1,brown)+path(lineAt(o.t*s),.34,brown,'none','stroke-dasharray="1.7 1"')
    const rowY=133+i*9
    svg+=txt(6,rowY,c.edge,3.65,700)+txt(47,rowY,c.other||'Costa libera',3.65)+
      txt(102,rowY,c.longFace,3.65)+txt(155,rowY,c.axis===a?'A':'B',3.65,700)+
      txt(197,rowY,fmt(o.size[c.axis]),3.65,700,'end')+txt(263,rowY,fmt(shortSide(o,c.axis)),3.65,700,'end')+
      line(5,rowY+2.8,271,rowY+2.8,.16,soft)
  }
  for(const [i,k] of [a,b].entries()){
    const y0=41+i*43,L=at(k,start(k))?12:0,R=at(k,-start(k))?12:0
    svg+=txt(164,y0-10,'Sezione '+(i?'B':'A')+'   ·   '+edgeName(k,start(k))+' → '+edgeName(k,-start(k)),3.7,700)+
      path('M165 '+y0+'h89l-'+R+' 12H'+(165+L)+'Z',.34,ink,color)+
      dim(254,y0+12,12,7,fmt(o.t),-90)+
      dim(165+L,y0+12,89-L-R,6,'Corta   '+fmt(shortSide(o,k)))+
      txt(209.5,y0-2,'Lunga   '+fmt(o.size[k]),3.5,620,'middle')
    if(L)svg+=txt(180,y0+8,'45°',3.45,700,'start',20,brown)
    if(R)svg+=txt(239,y0+8,'45°',3.45,700,'end',20,brown)
  }
  svg+=line(5,116,271,116,.35)+rect(5,118,266,8,'#e6ecec','none')+
    join([[6,'Costa'],[47,'Incontro'],[102,'Punta lunga'],[155,'Asse'],[175,'Lunga · mm'],[239,'Corta · mm']],([x,label])=>txt(x,123.6,label,3.3,700))+
    txt(5,170,'Linea continua = punta lunga. Tratteggio = arretramento sulla faccia opposta. La misura corta tiene conto di entrambi i lati.',3.4,500,'start',265)+
    txt(5,176,'Verifica l’inclinazione su scarto e la squadra a secco. Non usare le quote dei giunti diritti per forare una costa inclinata.',3.35,500,'start',265,sub)
  return svg
}
function sectionFlat(page){
  const {piece:o}=page
  if(o.bevel)return cleatSection(o,pen)
  let html=txt(176,23.8,'Sezione e riferimenti',3.8,700)
  html+=rect(184,35,72,12,'#e9eceb')+dim(256,47,12,7,fmt(o.t),-90)+dim(184,35,72,-5.1,'B   '+fmt(o.b))
  html+=txt(176,55.7,'Spessore finito   '+fmt(o.t)+' mm',3.6,700)
  if(o.mitres?.length)return html+txt(176,62.4,'Grezzo alle punte lunghe. Coste a 45° nella pagina '+page.total+'.',3.25,700,'start',97)+
    txt(176,69.2,'Vedi il profilo quotato prima di rifilare.',3.1,500,'start',97,sub)
  if(o.raised)return html+
    txt(176,62.4,'Guida a scomparsa   ·   Fondo CB rialzato',3.38,700,'start',97)+
    txt(176,69.2,'Dal basso a sotto il fondo '+fmt(o.raised.rise)+' mm   ·   spessore '+fmt(o.raised.t)+' mm',3.15,500,'start',97,sub)
  // Le schiene parziali hanno cave locali descritte nella tavola Fresature.
  const cava=o.routes?.some(r=>r.face===page.face.side&&r.type==='back')
  html+=txt(176,62.4,cava?'Cava per la schiena · vedi tavola Fresature.':'Nessuna scanalatura per la schiena su questa faccia.',3.15,500,'start',97)
  html+=txt(176,69.2,o.role==='back'?'Verifica il verso e il gioco in montaggio.':'Leggi i riferimenti con il mobile visto dal davanti.',3.15,400,'start',97,sub)
  return html
}

function edgeViews(page){
  const {piece:o}=page
  const edges=page.groups.filter(g=>!g.face)
  let svg=''
  for(const [i,g] of edges.entries()){
    const y=78.8+i*20,up=g.side==='dx'||g.side==='basso'
    // A sinistra compare lo zero della fila in base all'asse del giunto.
    // Esalta il solo spessore su pezzi profondi per mostrare l'asse decentrato.
    const X=z=>180+z*90/g.span,Y=t=>y+4+(up?1-t/o.t:t/o.t)*7
    svg+=txt(176,y,g.code+'   '+g.label,3.35,700)+txt(273,y,'Asse '+fmt(g.at)+' '+from(g.from),3.05,500,'end')
    svg+=rect(180,y+4,90,7,'#fff',ink,.3)+line(180,Y(0),270,Y(0),.67)
    svg+=line(180,y+4,180,y+11,.66)
    svg+=path('M180 '+Y(g.at)+'h90',.18,soft,'none','stroke-dasharray="1.3 .7"')
    for(const c of g.centers){
      // Stessa trasformazione affine per asola e contorno della costa.
      svg+='<g transform="translate('+X(c.z)+' '+Y(g.at)+') scale('+(90/g.span)+' '+(7/o.t)+')">'+
        rect(-c.width/2,-g.d/2,c.width,g.d,ink,ink,0,g.d/2)+'</g>'
    }
    svg+=txt(180,y+14.9,g.start,2.8,700)+txt(270,y+14.9,g.end,2.8,500,'end')+
      txt(225,y+14.9,'Bordo forte = '+g.from,2.8,500,'middle',52,sub)
  }
  if(edges.length<2){
    if(edges.length===1)return svg+txt(176,105,'Quota C misurata dal bordo in grassetto.',3.2)
    const c=page.groups[0]
    if(c){
      const shapeWidth=c.centers[0].width
      const scale=Math.min(1.95,12/c.d),w=scale*shapeWidth,h=scale*c.d
      svg+=txt(176,79,'Dettaglio '+c.code+'   /   primo centro',3.55,700)
      svg+=pocket(203,96,w,h)+dim(203-w/2,96-h/2,w,-5,fmt(shapeWidth))+dim(203+w/2,96+h/2,h,5,'Ø '+fmt(c.d),-90)
      svg+=txt(236,89,'Prof.   '+fmt(c.depth),3.4,700)+txt(236,95,c.through?'Passante':'Battuta   '+fmt(c.stop),3.3)+txt(236,101,'Tassello   '+c.tenon,3.3)
      svg+=txt(176,111,'Aperture e quote degli altri centri in tabella.',3.25,500,'start',96,sub)
    }else{
      svg+=txt(176,80,'Controlli sul pezzo',3.75,700)
      const checks=o.bevel?['Conteggia a parte il rifilo inclinato','Verifica il verso del taglio e il lato lungo','Prova la presa dei due listelli']:
        ['Codice e faccia di riferimento','Lati A e B e controllo delle diagonali','Spessore e verso della vena']
      for(const [i,t] of checks.entries())
        svg+=rect(177,85+9*i,3.7,3.7)+txt(184,88+9*i,t,3.4)
    }
  }
  return svg
}
function dataTable(page){
  const {piece,piece:{id},lines}=page
  const text=page.issues.length?'PIANO DOMINO SOSPESO    /    Non usare per tracciare le giunzioni':lines.length?
    'DOMINO '+(lines[0].machine==='xl'?'DF 700 XL':'DF 500')+'    /    '+(page.total>1?'File in questa vista':'Tracciatura')+'    ·    '+page.count+' mortase sul pezzo':
    page.method==='none'?'DOMINO disattivato nel progetto':'Nessuna mortasa DOMINO su '+id
  let svg=txt(3.5,121.1,text,3.68,700,'start',168)+txt(273.5,121.1,'Quote assolute ai centri   /   mm',3.45,700,'end')
  if(!lines.length){
    if(page.issues.length){
      const msg=page.issues.join(' ').match(/.{1,106}(?:\s|$)|\S+/gu)||[]
      svg+=join(msg.slice(0,5),(t,i)=>txt(4,132+i*7,t,3.6,600,'start',267))
    }else{
      const note=piece.slide?'Scorrevole su pista '+piece.slide.track+' · corsa '+fmt(piece.slide.travel)+' mm. Controlla pattini, fermi e antisgancio.':piece.drive?'Frontale da incasso. Conferma la posizione degli attacchi sulla dima dell’apparecchio.':page.drills?'Le forature della ferramenta sono sulle pagine dedicate a questo pezzo.':page.blocked?'Forature ferramenta sospese. Verifica il modello.':piece.raised?'Il fondo va tra le sponde, il retro e il controfrontale. Definisci il fissaggio del fondo prima del montaggio.':piece.role==='door'?'Cerniere non configurate per questa anta.':piece.role==='shelf'?'Eventuali reggipiani e relativi fori vanno definiti separatamente.':piece.role==='back'?'Controlla l’inserimento della schiena prima dell’assemblaggio definitivo.':'Le lavorazioni accessorie e la ferramenta vanno definite separatamente.'
      const bevelNote='Il piano di taglio riporta il grezzo rettangolare. Prima del rifilo a 45°, segna sul pezzo il fronte e il lato rivolto alla parete.'
      svg+=txt(4,132,piece.bevel?bevelNote:note,3.55,500)+txt(4,145,'Appunti di laboratorio',3.4,700)+join([153,162,171],y=>line(4,y,273,y,.17,soft))
    }
    return svg
  }
  const cols=[0,16,49,68,96,170,184,211,229,248,277]
  const headers=['Fila','Superficie','Con','Asse','Centri · origine indicata','Ø','Apertura','Prof.','Battuta','Tassello']
  svg+=rect(.3,124,276.4,7.2,'#e9eceb','none')
  const values=(list,baseline,title=false)=>join(list,(v,i)=>txt(cols[i]+1.8,baseline,v,title?2.98:3.25,title||[0,3,4].includes(i)?700:400,'start',cols[i+1]-cols[i]-3.3))
  svg+=values(headers,129,true)
  for(const [i,l] of lines.entries()){
    const setup=machineSetup(l,piece,page.locating)
    const marks=l.centers.map(c=>fmt(c.z)).join('  ·  ')
    const widths=[...new Set(l.centers.map(c=>fmt(c.width)))]
    const place=(l.face?(l.swap?'B':'A'):'C')+'   '+fmt(l.at)
    const range=l.total>MAX_MARKS?'  ('+l.first+'–'+l.last+')':''
    const label=l.label+range
    const y=134.9+i*7.1
    svg+=values([l.code,label,l.other,place,(l.swap?'A':'B')+' '+l.start+' · '+marks,fmt(l.d),widths.join(' / '),fmt(l.depth),l.through?'Pass.':fmt(l.stop),l.tenon],y)
    const tool=setup.tool.split(' · ')[0]
    svg+=txt(3.5,y+3,tool+' · '+setup.support+' · '+setup.fit+' · '+setup.marks,2.95,600,'start',269,sub)
    svg+=line(.25,y+4.1,276.75,y+4.1,.17,soft)
  }
  svg+=join(cols.slice(1,-1),x=>line(x,124,x,131.2,.16,soft))
  const axis=['sinistra','basso','fronte'][axesOf(page.piece)[2]]
  svg+=txt(3.5,177,'A sulla faccia '+from(page.face.left.toLowerCase())+' · B '+from(page.face.zero.toLowerCase())+' · C sulla costa '+from(axis)+' · Apertura = lunghezza asola · Prof. = scavo effettivo · Battuta = tacca della macchina.',2.95,500,'start',269)
  svg+=txt(3.5,180.2,lines.some(l=>l.through)?'Per le mortase passanti determina la battuta sul provino con appoggio sacrificale.':'Per usare la scala, libera la slitta. Blocca pezzo e regolo, poi verifica su scarto. Segui il manuale Festool per il selettore della larghezza.',2.95,500,'start',269,sub)
  return svg
}
// Proiezione nei due assi locali dichiarati, senza inversioni fra i lati.
function lockView({locks}){
  const h=locks[0],[w,d]=h.span
  const s=Math.min(192/w,49/d),x=110-w*s/2,y=60+d*s/2
  const accent='#006582'
  let svg=txt(4,25,'Connettori smontabili    /    lato '+h.side,4.6,700)+
    txt(273,25,'Pezzo finito    /    quote in mm',3.4,600,'end',96,sub)+
    rect(x,y-d*s,w*s,d*s,'#f1f6f7',ink,.4)+
    txt(214,44,'ORIGINE  U / V',3,700,'start',58,accent)+
    txt(214,51,'U   →   '+h.ref.split(' / ')[0],3.55,500,'start',58)+
    txt(214,57,'V   ↑   '+h.ref.split(' / ')[1],3.55,500,'start',58)+
    txt(214,68,dimensions(w,d)+' mm',3.55,600,'start',58)+
    txt(x-1,y+5,'0',3.2,600,'end',6,accent)
  for(const [i,c] of locks.entries()){
    const X=x+c.u*s,Y=y-c.v*s,horizontal=c.run===c.coords[0]
    const W=(horizontal?c.width:c.d)*s,H=(horizontal?c.d:c.width)*s
    const labelX=20+(i+.5)*180/locks.length
    if(c.flare)svg+=rect(X-c.flare*s/2,Y-c.flare*s/2,c.flare*s,c.flare*s,'white',accent,.23,c.flare*s/2)
    svg+=rect(X-W/2,Y-H/2,W,H,'#b8dfed',accent,.27,Math.min(W,H)/2)+
      line(X-1.5,Y,X+1.5,Y,.27,accent)+line(X,Y-1.5,X,Y+1.5,.27,accent)+
      line(X,Y,labelX,90,.19,accent)+txt(labelX,94,c.id,3.15,600,'middle',20,accent)
  }
  const xs=[4,22,66,108,128,148,165,191,240,274]
  const row=(y,labels,head)=>join(labels,(a,i)=>txt(xs[i],y,a,head?3:3.2,head||!i?700:450,'start',xs[i+1]-xs[i]-2,head?sub:ink))
  svg+=line(3,96,274,96,.32)+row(101,['Codice','Sistema','Operazione','U','V','Ø','Apertura','Prof. / arresto','Controparte'],true)
  for(const [i,c] of locks.entries()){
    const yy=107.5+i*7.6
    svg+=line(3,yy-4.6,274,yy-4.6,.17,soft)+row(yy,[c.id,c.system||connectors[c.key][0],c.job,fmt(c.u),fmt(c.v),fmt(c.d),c.round?'—':fmt(c.width)+' '+c.along,c.depthText,c.other])
  }
  return svg+txt(4,172,'Abbina gli stessi codici K prima del punto. U o V indica il verso dell’asola. Traccia dopo la bordatura e il rifilo. Controlla dime e arresti su scarto.',3.25,500,'start',269)+
    txt(4,178,'Lo schema mostra gli assi di misura. Verifica il lato indicato e lo spazio per serrare. Connettori per interni, senza funzione portante.',3.15,500,'start',269,sub)
}
export function pageSVG(page){
  if(page.detail)return detailSVG(page.piece,page.detail,page)
  const {piece:o,index,panels,number,total,mount}=page
  const id=mount?page.face.label:o.id+'   '+o.name
  const size=mount?dimensions(mount.w,mount.h,mount.D):dimensions(o.a,o.b,o.t)
  const legend=mount?'Corpo senza frontali    /    L × H × P':(o.bevel?'Grezzo    /    ':'')+'A × B × s    /    '+o.material+'    /    1 pezzo'+(o.sequence?'    /    Vena '+o.sequence:'')
  return '<svg xmlns="http://www.w3.org/2000/svg" class="tp-paper" viewBox="0 0 277 190" width="277mm" height="190mm" role="img" aria-label="'+esc(mount?id:id+' · '+page.face.label)+'" font-family="Arial, Helvetica, sans-serif" style="font-variant-numeric:tabular-nums">'+
    '<title>'+esc(id+' / '+page.project)+'</title>'+
    rect(.25,.25,276.5,189.5,'white',ink,.42)+line(.25,17.25,276.75,17.25,.4)+line(.25,181.5,276.75,181.5,.34)+
    (page.routes||page.grip||page.locks||page.angled||page.holes||mount||page.cutStart!=null?'':line(172,17.25,172,115.5,.3)+line(.25,115.5,276.75,115.5,.4)+line(172,73.5,276.75,73.5,.25))+
    txt(3.5,8.1,id,6.45,700,'start',162)+txt(3.7,14.1,page.project,3.6,500,'start',page.assembly?98:164,sub)+
    (page.assembly?txt(166,14.1,'IN MONTAGGIO · '+page.assembly+'   /   Vedi distinta',3.3,700,'end',61,'#854409'):'')+
    txt(273.5,7.9,size+' mm',5.55,700,'end',99)+
    txt(273.5,14.1,o?.blank?'Finito A × B × s · '+bandNote(o):legend,3.32,500,'end',99,sub)+
    (mount?mountView(page,pen):page.routes?routeView(page):page.grip?gripView(o):page.locks?lockView(page):page.angled?bevelDiagram(page):page.cutStart!=null?cutoutView(page):page.holes?drillView(page):panelView(page)+(page.groove?section(page):sectionFlat(page))+edgeViews(page)+dataTable(page))+
    txt(3.5,187,mount?'INCASTRO    /    PENSILE':'INCASTRO    /    '+o.id+'    /    '+index+' di '+panels,3.32,700,'start',62)+
    txt(136,187,page.locks?'Connettori · centri sul finito · schema fuori scala':page.angled?'Coste a 45°   ·   Quote in mm   ·   Sezioni schematiche':page.skipped?'SCASSO SOSPESO   /   '+page.skipped:page.blocked?'FORATURE SOSPESE   /   '+page.blocked:page.drills&&!page.holes?page.drills+' fori ferramenta sulle tavole dedicate   ·   Quote in mm   ·   Fuori scala':'Misure nette in mm   ·   Viste fuori scala   ·   Usa le quote scritte',3.2,page.blocked?700:500,'middle',140)+
    txt(273.5,187,mount?'Posa a parete':'Tavola   '+o.id+'   ·   '+number+' / '+total,3.32,700,'end',60)+'</svg>'
}
export const printDrawings=pages=>join(pages,page=>'<div class="tp-sheet">'+pageSVG(page)+'</div>')
export const printCSS='@page{size:A4 landscape;margin:10mm} @media print{.tp-sheet{break-inside:avoid;page-break-inside:avoid;width:100%;margin:0;padding:0}.tp-sheet+.tp-sheet{break-before:page;page-break-before:always}.tp-sheet .tp-paper{width:100%;height:auto;max-width:276.4mm;max-height:189.5mm;display:block;margin:auto}}'
export function standaloneDrawings(p,pages){
  // Fascicolo portatile senza script e senza riferimenti esterni.
  return '<!doctype html><html lang="it"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(p.name)+' · Tavole Incastro</title><style>body{margin:0} @media screen{body{background:#e2e6e4}.tp-sheet{margin:16px auto;max-width:1150px;padding:8px}.tp-paper{width:100%;height:auto;display:block}}'+printCSS+'</style><body>'+printDrawings(pages)+'</body></html>'
}

// Mantieni il pezzo verticale come in opera e guarda la faccia da forare.
// Lo zero dell'anta è sulla costa delle cerniere, anche per le destre.
// Le lettere U e V sono indipendenti da A e B, che seguono la venatura.
function drillView(page){
  const {piece:o,face,holes,firstHole,faceCount}=page
  const door=face.side==='inside',rear=face.side==='rear',inner=face.side==='innerFace',upper=face.side==='upper',under=face.side==='under'||upper
  const {w,h,reverse}=drillFace(o,face.side),s=Math.min(86/w,103/h)
  const W=w*s,H=h*s,x=63-W/2,y=91-H/2,X=x+W,Y=y+H
  const zero=reverse?X:x
  const start=door?'Cerniere':under||rear||inner?'Sinistra':'Fronte',end=door?'Costa libera':under||rear||inner?'Destra':'Retro'
  const wallBack=rear&&o.role==='back'
  const uLabel=holes.some(q=>q.kind==='threaded')&&(under||inner)?'da sinistra del pezzo visto dal fronte':wallBack?'dal lato sinistro del mobile visto di fronte':under||rear?'dal lato sinistro del cassetto visto di fronte':door?'dalla costa dell’anta sul lato cerniere':'dal bordo anteriore del pezzo'
  const normal=door?'Interno anta  ·  cerniere a '+(o.hand==='sx'?'sinistra':'destra'):'Faccia '+faceLabel[face.side]+' del pezzo'
  const circle=(x,y,r,fill,stroke=ink,width=.22)=>'<circle cx="'+round(x)+'" cy="'+round(y)+'" r="'+round(r)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'"/>'
  let svg=line(126,17.25,126,181.5,.33)+txt(4,25,normal,4.35,700,'start',117)+
    txt(4,31,upper?'Vista da sopra  ·  fronte in basso':inner?'Vista da dietro  ·  lati come dal fronte':under?'Vista da sotto  ·  fronte del fondo in basso  ·  lati come dal fronte':rear?'Vista da dietro  ·  lati indicati guardando il mobile di fronte':door?'Vista da dietro  ·  mano indicata guardando il mobile di fronte':'Vista dal lato di foratura  ·  pezzo nella posizione di montaggio',3.04,500,'start',118,sub)
  if(rear){
    const {outer,inner}=backContours(o)
    svg+=path([outer,...inner].map(loop=>'M'+loop.map(([u,v])=>round(X-u*s)+' '+round(Y-v*s)).join('L')+'Z').join(''),.43,ink,'#fbfcfb')
    for(const n of o.notches){
      const a=X-(n.u+n.w)*s,b=Y-(n.v+n.h)*s
      svg+='<g data-notch="'+esc(n.id)+'">'+rect(a,b,n.w*s,n.h*s,'#e9e9e9','none')+
        path('M'+round(a)+' '+round(b)+'v'+round(n.h*s)+'h'+round(n.w*s)+'v-'+round(n.h*s),.2,sub,'none','stroke-dasharray=".85 .53"')+
        line(a,b,a+n.w*s,b+n.h*s,.17,sub)+line(a,b+n.h*s,a+n.w*s,b,.17,sub)+'</g>'
    }
  }else svg+=rect(x,y,W,H,'#fbfcfb',ink,.35)+line(zero,y,zero,Y,.8)+line(x,Y,X,Y,.58)
  if(page.foot)svg+=footLines(page.foot,v=>'M'+round(x)+' '+round(Y-v*s)+'H'+round(X))
  svg+=txt(x-1,y-3,reverse?end:start,3.05,reverse?400:700,'end',Math.min(28,x-3))+
    txt(X+1,y-3,reverse?start:end,3.05,reverse?700:400,'start',Math.min(28,123-X))+
    txt(63,y-3,under?'RETRO':'ALTO',2.97,600,'middle')+txt(63,Y+4.3,under?'FRONTE':'BASSO',2.97,600,'middle')+
    circle(zero,Y,1.14,ink)+txt(zero+(reverse?2.8:-2.8),Y+3,'0',3.2,700,'middle')
  svg+=dim(x,Y,W,8.7,fmt(w))+dim(X,Y,H,7.5,fmt(h),-90)
  const points=holes.map((hole,i)=>({hole,n:firstHole+i,
    px:zero+(reverse?-1:1)*s*hole.u,py:Y-s*hole.v}))
  // Rimandi sui due lati con distanziamento minimo ed etichette collegate
  // agli stessi numeri della tabella. Il centro rimane in scala.
  for(const right of [false,true]){
    const list=points.filter(p=>(p.px>=63)===right).sort((a,b)=>a.py-b.py||a.px-b.px)
    const anchors=layoutLabels(list.map(q=>q.py),43,140,7)
    const ax=right?119:7
    for(const [i,{px,py,n}] of list.entries()){
      const ay=anchors[i]
      svg+=path('M'+round(px)+' '+round(py)+' L'+ax+' '+round(ay),.21,soft,'none','stroke-dasharray="1.25 .58"')+
        circle(ax,ay,2.9,'white',sub)+txt(ax,ay+1.05,n,3,700,'middle',4.9)
    }
  }
  for(const {hole,px,py} of points){
    const r=hole.d*s/2,a=Math.max(.93,(hole.flare||hole.d)*s/2+.53)
    svg+='<g data-hole="'+esc(hole.id)+'">'+(hole.flare?circle(px,py,hole.flare*s/2,'white',sub,.17):'')+circle(px,py,r,'#d2ddd8')+line(px-a,py,px+a,py,.18)+line(px,py-a,px,py+a,.18)+'</g>'
  }
  svg+=txt(4,164.5,'U   '+(reverse?'←':'→')+'   '+uLabel,3.3,700,'start',117)+
    txt(4,170.7,page.foot?'V   ↑   dal piede   ·   '+footNote(page.foot):under?'V   ↑   dal bordo anteriore del fondo verso il retro':'V   ↑   dal bordo inferiore del pezzo',3.3,700,'start',117)+
    txt(4,177,rear?'Punto pieno = spigolo di origine prima degli scassi':'Punto pieno = origine   ·   '+(o.grain?'Vena '+(['F','V'].includes(o.kind)?'verticale':'orizzontale'):'Vena libera'),3.05,500,'start',117,sub)
  svg+=txt(130,25,wallBack?'Scassi per attaccaglie':rear?'Scassi e fori dei ganci':'Forature ferramenta',4.35,700)+
    txt(273,25,wallBack?'Schiena · 2 scassi':!holes.length?'Ganci senza preforo':firstHole+'–'+(firstHole+holes.length-1)+' di '+faceCount+' sulla faccia',3.52,600,'end',65)+
    txt(130,31,wallBack?'Misure dal rettangolo grezzo di S1 in posizione di montaggio.':'Centri assoluti in mm   ·   Orientamento e origine indicati a sinistra',3.1,500,'start',140,sub)
  const flared=holes.some(o=>o.flare)
  const cols=flared?[128,137,155,179,204,219,234,246,259,275]:[128,138,160,185,205,224,242,257,275]
  function row(list,y,header=false){
    return join(list,(v,i)=>txt(i>3?cols[i+1]-1.5:cols[i]+1.45,y,v,header?3.03:3.24,header||i===0||i===4||i===5?700:500,
      i>3?'end':'start',cols[i+1]-cols[i]-2.9))
  }
  if(holes.length)svg+=rect(128,36,147,8,'#e0e8e4','none')+row(['N.','Gruppo','Foro','Con','U','V','Ø','Prof.',...(flared?['Sv. 90°']:[])],41.3,true)
  for(const [i,q] of holes.entries()){
    const base=44+i*8.45
    svg+=row([firstHole+i,q.group,q.label,q.other,fmt(q.u),fmt(q.v),fmt(q.d),fmt(q.depth),...(flared?[q.flare?fmt(q.flare):'—']:[])],base+5.53)+line(128,base+8.45,275,base+8.45,.15,soft)
  }
  if(rear){
    svg+=txt(130,74,wallBack?'Scassi passanti sulla schiena':'Scassi passanti dal bordo inferiore',4.12,700)+
      txt(130,80,'Quote dal rettangolo di taglio, prima di asportare le zone barrate.',3.15,500,'start',141,sub)+
      rect(128,85,147,8,'#e0e8e4','none')+row(['N.','Gruppo','Lato','Con','U inizio','U fine','L','H'],90.3,true)
    for(const [i,n] of o.notches.entries()){
      const y=99+i*9
      svg+=row([i+1,n.group,n.hand==='sx'?'Sinistro':'Destro',n.other,fmt(n.u),fmt(n.u+n.w),fmt(n.w),fmt(n.h)],y)+
        line(128,y+3,275,y+3,.15,soft)
    }
    const a=o.notches[0]
    svg+=txt(130,119,'2 × '+dimensions(a.w,a.h)+' mm   ·   passanti per '+fmt(a.depth)+' mm',3.85,700,'start',141)+
      txt(130,126,wallBack?'Rientro da ciascun lato '+fmt(a.u)+' mm   ·   Dall’alto '+fmt(h-a.v-a.h)+' mm   ·   V da '+fmt(a.v)+' a '+fmt(a.v+a.h)+' mm.':'Rientro da ciascun lato '+fmt(a.u)+' mm   ·   Dal basso V = 0 fino a '+fmt(a.h)+' mm.',3.43,600,'start',141)+
      txt(130,133,'Traccia i riferimenti e gli eventuali centri sul pezzo ancora intero.',3.13,500,'start',141,sub)
  }
  const rest=round(o.t-Math.max(0,...holes.map(q=>q.depth)))
  const hanger=holes.some(h=>h.kind==='hanger'),insert=holes.some(h=>h.kind==='threaded')
  svg+=line(126,149,276.75,149,.28)+txt(130,155.3,wallBack?'Quote riferite al grezzo, comprese le prese in scanalatura.':!holes.length?'Nessun foro dei ganci previsto.':'Fori ciechi   /   Residuo minimo su questa pagina '+fmt(rest)+' mm',3.45,700,'start',142)+
    txt(130,161.4,wallBack?'AS e AD corrispondono alle attaccaglie sui fianchi. Verifica la posizione rispetto alle cave.':insert?'Bussole   /   Con indica il riferimento dell’articolo. Ø indica il preforo.':hanger?'Attaccaglie   /   Qui V parte dal basso. La tavola di posa quota dal cielo esterno.':under?'Centri speculari già convertiti in quote assolute da un’unica origine.':'Il gruppo collega le lavorazioni della stessa cerniera o guida.',3.15,500,'start',142)+
    txt(130,167.5,wallBack?'Controlla il passaggio della ferramenta su entrambi i lati prima del montaggio.':under?'Prefori perpendicolari al fondo. Per fori inclinati usa la dima specifica.':'Ø e profondità sono riferiti al foro, misurati dalla faccia indicata.',3.15,500,'start',142)+
    txt(130,173.6,flared?'Sv. 90° indica il diametro esterno della svasatura. Prova sullo stesso materiale.':insert?'Verifica inserto, residuo della punta e materiale su un campione.':'Profilo generico. Confronta con la scheda della ferramenta e prova su scarto.',3.12,700,'start',142)+
    txt(130,178.5,page.issues.length?'PIANO DOMINO SOSPESO   /   Verifica le interferenze prima di lavorare.':'Usa le quote scritte. Il disegno è fuori scala.',3.02,500,'start',142,sub)
  return svg
}

function cutoutView({piece:o,cutStart:start}){
  const s=Math.min(239/o.a,67/o.b),w=s*o.a,d=s*o.b,x=138-w/2,y=71+d/2
  const items=o.cutouts.slice(start,start+6),last=start+items.length
  const issue=items.find(c=>c.issue)?.issue
  const warning=items.some(c=>!c.checked)
  let svg=txt(4,24,'Scassi passanti   /   Vista dall’alto',4.1,700)+
    txt(273,24,issue?'SCASSI SOSPESI   /   Correggi le interferenze':warning?'PROVVISORIO    /    Verifica la dima prima di tagliare':'Dime confermate nel progetto',3.6,700,'end',145,warning?'#964615':sub)+
    rect(x,y-d,w,d,'#f3f5f4',ink,.4)+dim(x,y-d,w,-6,'A   '+fmt(o.a))+dim(x,y-d,d,7,'B   '+fmt(o.b),90)+
    txt(x,y+5,'0    /    Fronte',3.25,700)+line(x-1.4,y,x+1.4,y,.55)+line(x,y-1.4,x,y+1.4,.55)
  for(const [i,c] of o.cutouts.entries()){
    const u=x+s*c.x,v=y-s*c.y,a=s*c.w,b=s*c.d
    const current=i>=start&&i<last,color=current?ink:soft
    svg+=rect(u-a/2,v-b/2,a,b,'white',color,.32,s*c.r)+line(u-2,v,u+2,v,.2,color)+line(u,v-2,u,v+2,.2,color)
    if(current)svg+=txt(u,v+(v-y+d>7?-3.1:5.5),String(i+1),3.2,700,'middle',0,color)
  }
  const cols=[3,13,72,112,134,156,180,204,222,249,274]
  const row=(list,b,h=false)=>join(list,(a,i)=>txt(i>=3?cols[i+1]-1:cols[i]+1,b,a,h?3.05:3.3,h||i===0||[3,4].includes(i)?700:400,
    i>=3?'end':'start',cols[i+1]-cols[i]-3,h?sub:ink))
  svg+=line(0,112,277,112,.28)+row(['N.','Codice e scasso','Articolo','Centro X','Centro Y','L / Ø','Prof.','Raggio','Sinistra','Fronte'],118,true)
  items.forEach((c,i)=>{
    const v=120+i*7.6,circle=c.w===c.d&&c.r===c.w/2
    svg+=line(3,v,274,v,.2,soft)+row([start+i+1,c.id+' · '+c.label+(c.checked?'':' *'),c.ref?.code||'—',fmt(c.x),fmt(c.y),(circle?'Ø ':'')+fmt(c.w),
      circle?'—':fmt(c.d),circle?'—':fmt(c.r),fmt(c.x-c.w/2),fmt(c.y-c.d/2)],v+5.3)
  })
  return svg+txt(4,172,'X da sinistra, Y dal fronte fino al centro. Le ultime due colonne indicano i lembi fino all’inizio dello scasso. Passante su '+fmt(o.t)+' mm.',3.4,600,'start',268)+
    txt(4,178,issue?'* '+issue:warning?'* Controllare orientamento, ingombri inferiori e raggi sulla dima della variante acquistata. Non usare la stampa come sagoma.':'Le quote sono nette, senza compensazione per boccola o utensile. Usa la dima originale.',3.24,500,'start',268,sub)
}
