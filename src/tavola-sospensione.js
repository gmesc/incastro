import {fmt,round} from './misure.js'

// Una pagina di posa per modulo, associata a un pezzo esistente. Il fascicolo
// della cucina aggiunge il prefisso del modulo a piece.id durante la raccolta.
export function mountPage(p,m){
  const mount=m.mount,wood=mount.mode==='cleat'
  const piece=m.parts.find(o=>o.id===(wood?'L2':'F1'))
  return {mount,piece,index:m.parts.indexOf(piece)+1,panels:m.parts.length,number:1,total:1,
    face:{label:'Sospensione · '+(wood?'French cleat':'Binario metallico')},project:p.name,
    groups:[],lines:[],issues:m.issues,blocked:m.hardwareIssues?.[0]||''}
}

// Sezione in posizione di montaggio, da sinistra a destra lungo +Z.
// Altezza h del grezzo, spessore s. La diagonale sale verso il fronte.
function profile(x,y,h,s,bottom,{path,ink}){
  const a=round(x),b=round(x+s),c=round(y),d=round(y+h)
  const left=bottom?d:round(y+s),right=bottom?round(y+h-s):c
  return path('M'+a+' '+left+'L'+b+' '+right+'V'+(bottom?c:d)+'H'+a+'Z',.4,ink,bottom?'#e9eeeb':'#b8c7bf')
}

export function cleatSection(o,pen){
  const {txt,path,dim,soft,sub}=pen
  const bottom=o.bevel==='bottom',short=fmt(o.b-o.t),long=fmt(o.b)
  const x=202,y=32,h=29,s=h*o.t/o.b,X=x+s,Y=y+h
  return txt(176,23.8,'Sezione a 45°    /    '+(bottom?'Lato mobile':'Lato parete'),3.8,700)+
    path('M'+x+' '+y+'h'+round(s)+'v'+h+'H'+x+'Z',.24,soft,'none','stroke-dasharray="1 .7"')+
    profile(x,y,h,s,bottom,pen)+
    dim(x,Y,bottom?h:h-s,-5.2,bottom?long:short,-90)+
    dim(X,bottom?Y-s:Y,bottom?h-s:h,5.2,bottom?short:long,-90)+
    dim(x,Y,s,4.9,fmt(o.t))+
    txt(190,47,'Parete',3.28,700,'end')+txt(X+12,47,'Fronte',3.28,700)+
    txt(190,52,bottom?'Lato lungo':'Lato corto',2.95,500,'end',14,sub)+
    txt(X+12,52,bottom?'Lato corto':'Lato lungo',2.95,500,'start',22,sub)+
    txt(176,28.5,'Rifilo '+(bottom?'inferiore':'superiore')+' lungo tutta A   ·   '+fmt(o.a)+' mm',3.14,600,'start',97,sub)+
    txt(273,70,'Tratteggio = grezzo',3.05,500,'end',31,sub)
}

// Vista del muro dalla stanza. X da sinistra, dislivelli positivi verso
// il basso a partire dalla quota prevista del cielo esterno del pensile.
function elevation(a,id,points,{txt,rect,dim,line,ink,sub}){
  const wood=a.mode==='cleat',s=Math.min(100/a.w,59/a.h),w=a.w*s,h=a.h*s
  const x=69-w/2,y=70-h/2,X=x+w,Y=y+h
  const left=x+a.margin*s,top=y+a.top*s,span=a.span*s,height=(wood?a.height:a.railHeight)*s
  let svg=txt(4,24.3,'Parete vista di fronte',4.3,700)+
    txt(4,30.4,'Origine 0 allo spigolo esterno in alto a sinistra del pensile.',3.23,500,'start',128,sub)+
    rect(x,y,w,h,'#fafbfa',ink,.4)+rect(left,top,span,height,'#b8c7bf')+
    '<circle cx="'+round(x)+'" cy="'+round(y)+'" r="1" fill="'+ink+'"/>'+txt(x-1.6,y-1.6,'0',3.1,700,'end')+
    dim(x,Y,w,6.8,fmt(a.w))+dim(X,Y,h,6,fmt(a.h),-90)+
    dim(left,y,span,-4.3,(wood?id('L2')+'   ':'Binario   ')+fmt(a.span))+
    dim(x,top,top-y,-5,fmt(a.top),-90)
  // La numerazione segue l’ordine di inserimento. Si distribuiscono
  // solo i rimandi, senza spostare i punti o dedurre un passo.
  const below=Y-top-height,above=top-y
  const labelY=below>=above?top+height+7:top-7
  const spanMarks=Math.min(80,w-6)
  const marks=points.map(([u,v],i)=>({cx:x+s*u,cy:y+s*v,n:i+1})).sort((p,q)=>p.cx-q.cx)
  if(Math.max(above,below)>10&&spanMarks>=(marks.length-1)*4.5){
    for(const [i,{cx,cy,n}] of marks.entries()){
      const ax=marks.length===1?cx:69+spanMarks*(i/(marks.length-1)-.5)
      svg+=line(cx,cy,ax,labelY+(below>=above?-2:2),.2,sub)+txt(ax,labelY+1,n,3.1,700,'middle')
    }
  }
  for(const {cx,cy,n} of marks)
    svg+='<circle data-wall-point="'+n+'" cx="'+round(cx)+'" cy="'+round(cy)+'" r=".82" fill="'+ink+'"/>'
  return svg
}

function cleatPair(a,id,pen){
  const {txt,line,dim,sub,dimensions}=pen
  // Il punto più alto di L2 è sul fronte. Da qui al bordo alto di L1
  // rimane H − S. La zona di sovrapposizione dei grezzi è alta S.
  const H=a.height,S=a.thickness,s=Math.min(57/(2*H-S),25/S),h=H*s,t=S*s
  const x=164,y=70.5-(h-t/2),Y=70.5+(h-t/2)
  return txt(142,24.3,'Sezione dell’incastro in legno',4.3,700)+
    txt(142,30.4,'Listelli in presa    /    muro a sinistra, fronte a destra',3.23,500,'start',129,sub)+
    line(x,y-4,x,Y+3,.93,sub)+profile(x,y,h,t,true,pen)+profile(x,y+h-t,h,t,false,pen)+
    dim(x,Y,Y-y,-6,fmt(2*H-S),-90)+dim(x,Y,t,6,fmt(S))+
    line(x+t/2,70.5,195,70.5,.32)+txt(198,71.6,'45°   ·   Rifili complementari',3.52,700,'start',74)+
    txt(198,44,id('L1')+'   /   Mobile',3.93,700,'start',74)+
    txt(198,50.6,'Grezzo   '+dimensions(a.w-2*a.t,H,S),3.36,600,'start',74)+
    txt(198,57.2,'Bordo alto a '+fmt(a.top-H+S)+' dal cielo.',3.25,500,'start',74)+
    txt(198,86,id('L2')+'   /   Parete',3.93,700,'start',74)+
    txt(198,92.6,'Grezzo   '+dimensions(a.span,H,S),3.36,600,'start',74)+
    txt(198,99.2,'Bordo basso a '+fmt(a.top+H)+' dal cielo.',3.25,500,'start',74)
}

function railSide(a,id,blocked,{txt,rect,path,line,dim,sub,soft,ink}){
  // Vista del fianco destro dall’interno. U ha origine sul fronte, mentre
  // il dislivello parte dal cielo del mobile e non dalla testa del fianco.
  const s=Math.min(98/a.D,47/Math.max(a.top+a.railHeight,blocked?0:Math.max(...a.centers.map(q=>q[1]))))
  const x=157,y=41,X=x+s*a.D,Y=y+49
  let svg=txt(142,24.3,'Binario e attaccaglie',4.3,700)+
    txt(142,30.4,'Fianco destro visto dall’interno   /   Riferimento superiore sul cielo esterno',3.21,500,'start',129,sub)+
    txt(x,38,'Parete',3.13,700)+txt(X,38,'Fronte',3.13,700,'end')+
    line(x,y,x,Y,.83)+line(x,y,X,y)+line(X,y,X,Y)+line(x+a.recess*s,y,x+a.recess*s,Y,.28,sub)+
    rect(x,y+a.top*s,a.railDepth*s,a.railHeight*s,'#b8c7bf')+
    dim(x,y+a.top*s,a.top*s,-6.3,fmt(a.top),-90)
  if(blocked)return svg+txt(142,101,'FORATURE SOSPESE   /   Verifica il modello prima della posa.',3.73,700,'start',129)
  if(a.plateHoles?.length){
    for(const [u,v] of a.centers){
      const cx=x+u*s,cy=y+v*s
      svg+='<circle cx="'+round(cx)+'" cy="'+round(cy)+'" r="'+round(a.plateD*s/2)+'" fill="white" stroke="'+ink+'" stroke-width=".25"/>'+
        line(cx-1,cy,cx+1,cy,.2)+line(cx,cy-1,cx,cy+1,.2)
    }
    return svg+txt(142,98,a.centers.length+' prefori per fianco   ·   Ø '+fmt(a.plateD)+'   ·   Prof. '+fmt(a.plateDepth)+'   ·   Quote sulle tavole '+id('F1')+' e '+id('F2'),3.45,700,'start',129)+
      txt(142,105,'Centri dal retro e dal cielo esterno ↓   ·   Sui fianchi U parte dal fronte e V dal basso.',3.12,500,'start',129,sub)+
      (a.cutW?txt(142,111,'Schiena '+id('S1')+'   ·   2 scassi passanti '+fmt(a.cutW)+' × '+fmt(a.cutH)+' mm.',3.16,600):'')
  }
  const cx=X-a.plateU*s,levels=[a.plateV,a.plateV+a.platePitch].map(v=>round(y+v*s))
  const axes='M'+round(cx)+' '+levels[0]+'V'+Y+levels.map(cy=>'M'+round(X)+' '+cy+'H'+round(cx)).join('')
  svg+=path(axes,.2,soft,'none','stroke-dasharray="1.4 .8"')
  for(const cy of levels){
    svg+='<circle cx="'+round(cx)+'" cy="'+round(cy)+'" r="'+round(a.plateD*s/2)+'" fill="white" stroke="'+ink+'" stroke-width=".25"/>'+
      line(cx-1,cy,cx+1,cy,.2)+line(cx,cy-1,cx,cy+1,.2)
  }
  return svg+dim(cx,Y,X-cx,4.5,'U   '+fmt(a.plateU)+' dal fronte')+
    dim(X,y+a.plateV*s,a.plateV*s,6,fmt(a.plateV),-90)+
    dim(X,y+(a.plateV+a.platePitch)*s,a.platePitch*s,13,fmt(a.platePitch),-90)+
    txt(142,105,id('F1')+' e '+id('F2')+'   /   Due prefori interni a '+fmt(a.D-a.plateU)+' dal retro   ·   Ø '+fmt(a.plateD)+'   ·   Prof. '+fmt(a.plateDepth),3.42,700,'start',129)+
    txt(142,111,'Dal cielo ↓ '+fmt(a.plateV)+' e '+fmt(a.plateV+a.platePitch)+'   ·   Sulle tavole dei fianchi V parte dal basso.',3.19,500,'start',129,sub)
}

export function mountView({mount:a,piece,blocked},pen){
  const {line,txt,rect,sub}=pen
  const wood=a.mode==='cleat',id=code=>piece.id.slice(0,-2)+code
  const points=blocked?[]:(a.wallPoints||[]).map(([x,y])=>[round(a.margin+x),round(a.top+y)])
  const reference=wood?id('L2')+' sul muro':'Binario metallico'
  const rows=[
    'Da sinistra → '+fmt(a.margin)+' fino a '+fmt(a.margin+a.span)+'   ·   Margine destro '+fmt(a.margin),
    'Dal cielo esterno ↓ '+fmt(a.top)+(wood?' fino alla punta alta del listello':' fino al bordo alto del binario'),
    wood?'Faccia lunga di '+id('L2')+' verso il fronte, faccia corta a parete.':
      'Binario lungo '+fmt(a.span)+'   ·   Altezza '+fmt(a.railHeight)+'   ·   Sporgenza '+fmt(a.railDepth)+(!blocked&&a.railD?'   ·   Fori Ø '+fmt(a.railD):''),
    'Dal muro all’inizio della cava della schiena   '+fmt(a.recess),
    'Spazio libero sopra il pensile per l’aggancio   '+fmt(a.lift),
  ]
  const checks=[
    'Verifica parete, fissaggi e carichi previsti con un tecnico.',
    wood?'Verifica il fissaggio di '+id('L1')+' alla struttura portante del pensile.':a.cutW&&!blocked?'Controlla gli scassi sulla tavola della schiena '+id('S1')+'.':'Confronta il profilo con la scheda della ferramenta reale.',
    points.length?'Verifica i punti inseriti con la scheda e il supporto reale.':'Definisci i fori a muro secondo il supporto e i fissaggi scelti.',
    'Controlla livello, corsa di aggancio e presa su entrambi i lati.',
    'Verifica il dispositivo antisgancio prima di caricare il mobile.'
  ]
  let svg=line(138,17.25,138,181.5,.28)+line(.25,115.5,276.75,115.5,.4)+
    elevation(a,id,points,pen)+(wood?cleatPair(a,id,pen):railSide(a,id,blocked,pen))+
    txt(4,123,reference+'   /   Quote di posa',4,700,'start',129)+
    txt(142,123,'Controlli di montaggio',4,700)
  for(const [i,row] of rows.entries()){
    const y=132+i*8.6
    svg+=txt(4,points.length?129.5+i*6:y,row,3.44,i===4?700:500,'start',129)+
      rect(142,y-3.1,3.5,3.5)+txt(149,y,checks[i],3.31,500,'start',123)
  }
  if(points.length){
    svg+=line(4,156,134,156,.22,sub)+
      txt(4,161,'Punti a muro inseriti   ·   X → / Y ↓ dall’angolo esterno alto sinistro del pensile',3.1,700,'start',129)
    for(const [i,[x,y]] of points.entries()){
      const left=4+(i%4)*32.7,base=168+Math.floor(i/4)*8
      svg+=txt(left,base,i+1,3.15,700)+txt(left+4,base,fmt(x)+' / '+fmt(y),3.15,500,'start',27.5)
    }
  }else svg+=txt(4,176,'Le quote si riferiscono al mobile nella posizione finale.',3.15,500,'start',129,sub)
  return svg+txt(142,176,'Schema di posa. Portata e ancoraggi alla parete da dimensionare.',3.21,700,'start',129,sub)
}
