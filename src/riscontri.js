import {routesOf} from './cave.js'
import {cutProfile,gripLabel,toolsOf} from './prese.js'
import {round,fmt} from './misure.js'
import {panelPages} from './tavole.js'
import {faceLabel,drillFace} from './ferramenta.js'

// Millimetri reali nel disegno e in stampa. Una banda segue soltanto B.
// Le quote trasversali A (faccia) e C (costa) si riportano sul pezzo.
const SPAN=240,STEP=200,LEFT=18
const esc=s=>String(s).replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const all=(a,f)=>a.map(f).join('')
const from=s=>s==='basso'?'dal basso':s==='fronte'?'dal fronte':'da sinistra'
const text=(x,y,s,size=3.3,weight=400,align='start',light=false)=>'<text x="'+round(x)+'" y="'+round(y)+'" text-anchor="'+align+'" font-size="'+size+'" font-weight="'+weight+'" fill="'+(light?'#666':'#111')+'">'+esc(s)+'</text>'
const path=(d,w=.25,extras='')=>'<path d="'+d+'" stroke="#111" stroke-width="'+w+'" fill="none" '+extras+'/>'
const line=(x,y,u,v,w=.25,extras)=>path('M'+round(x)+' '+round(y)+'L'+round(u)+' '+round(v),w,extras)
const box=(x,y,w,h,r=0,fill='none')=>'<rect x="'+round(x)+'" y="'+round(y)+'" width="'+round(w)+'" height="'+round(h)+'" rx="'+round(r)+'" fill="'+fill+'" stroke="#111" stroke-width=".28"/>'

export function strips(p,m,piece){
  if(m.issues.length)return []
  const panels=panelPages(p,m,piece)
  const rows=panels.flatMap(pg=>pg.groups)
  for(const groove of routesOf(piece,m.groove)){
    const face=faceLabel[groove.face]||groove.face
    rows.push({groove,face:groove.source+' · '+face})
  }
  if(!rows.length)return []
  const sheets=[]
  let batch=0
  for(const swapped of [false,true]){
    const selected=rows.filter(r=>!!r.swap===swapped),length=swapped?piece.a:piece.b
    const total=Math.max(1,Math.ceil(round(length-SPAN)/STEP)+1)
    for(let i=0;i<selected.length;i+=3){
      const group=selected.slice(i,i+3)
      batch++
      for(let n=0;n<total;n++){
        const start=n*STEP,end=Math.min(length,start+SPAN)
        sheets.push({piece,name:p.name,group,n,total,start,end,length,along:swapped?'A':'B',
          lo:n?start+20:0,hi:n===total-1?end:end-20,batch})
      }
    }
  }
  return sheets.map((v,i)=>({...v,index:i+1,count:sheets.length}))
}

function stripLane(page,row,index){
  const {piece,start,end,n,total,lo,hi}=page
  const axis=z=>round(LEFT+z-start)
  const y=37+index*40,center=y+21
  const clip='inc-lane-'+page.index+'-'+index
  const x=axis(start),u=axis(end)
  let svg=box(1,y,274,38)+line(x,center,u,center,.18,'stroke-dasharray="4 1 .75 1"')
  const num=page.batch*3-2+index
  const title=row.groove?(row.groove.type==='back'?'OF 1400    /    ':'')+row.face+'    /    Cava da '+fmt(row.groove.width)+'   ·   Prof. '+fmt(row.groove.depth)+'   ·   Lembo posteriore '+fmt(row.groove.offset):
    (row.machine==='xl'?'DF 700 XL':'DF 500')+'    /    '+row.code+'   '+row.label+' con '+row.other+'    /    Asse '+(row.face?row.swap?'B':'A':'C')+' '+fmt(row.at)+' '+from(row.from)+'   ·   Ø '+fmt(row.d)+'   ·   Prof. '+fmt(row.depth)+(row.through?'   ·   Passante':'   ·   Battuta '+fmt(row.stop))
  svg+=text(4,y+5.8,piece.id+'    /    Riga '+num+'    ·    '+title,3.34,700)
  svg+=text(272,y+5.8,'Tratto '+(n+1)+' / '+total,3.22,700,'end')
  svg+=text(4,y+11.5,n?'Da '+page.along+' '+fmt(start):(row.start||'Fronte').toUpperCase()+'   0',3.05,700)
  svg+=text(272,y+11.5,n===total-1?(row.end||'Retro').toUpperCase()+'   '+fmt(end):'Fino a '+page.along+' '+fmt(end),3.05,700,'end')
  for(const a of [x,u])svg+=line(a,center-6.5,a,center+6.5,.38)
  // I due crocini omologhi restano esterni al profilo delle asole.
  for(const z of [n>0?lo:null,n+1<total?hi:null].filter(a=>a!==null)){
    const c=axis(z)
    for(const s of [-1,1])svg+=line(c-3,center+s*9,c+3,center+s*9,.23)+line(c,center+s*9-2.5,c,center+s*9+2.5,.23)
    svg+=text(c,y+10.3,page.along+' '+fmt(z),3,700,'middle')
  }
  svg+='<defs><clipPath id="'+clip+'"><rect x="'+x+'" y="'+(center-7)+'" width="'+round(u-x)+'" height="14"/></clipPath></defs><g clip-path="url(#'+clip+')">'
  if(row.groove){
    const r=round(piece.b-row.groove.offset),l=round(r-row.groove.width)
    svg+=box(axis(l),center-6,row.groove.width,12,0,'#d9dedd')
    svg+='</g>'+text(138,y+35.5,'Limiti B dal fronte   '+fmt(l)+'  e  '+fmt(r)+'   ·   '+(row.groove.start||row.groove.length!==piece.a?'A da '+fmt(row.groove.start)+' a '+fmt(row.groove.start+row.groove.length)+(piece.kind==='V'?' dal basso':' da sinistra'):'Lunghezza della cava '+fmt(piece.a)),3.22,500,'middle')
  }else{
    const visible=row.centers.filter(c=>c.z+c.width/2>start&&c.z-c.width/2<end)
    const main=c=>c.z>=lo&&(c.z<hi||hi===page.length)
    for(const c of visible){
      const a=axis(c.z)
      svg+='<g data-center="'+esc(c.id)+'" opacity="'+(main(c)?1:.38)+'">'+box(a-c.width/2,center-row.d/2,c.width,row.d,row.d/2)+line(a,center-7,a,center+7,.24)+line(a-3,center,a+3,center,.25)+'</g>'
    }
    svg+='</g>'
    for(const c of visible.filter(main))svg+=text(axis(c.z),y+35.5,fmt(c.z),3.75,700,'middle')
  }
  return svg
}
export function stripSVG(page){
  if(page.grip)return gripSVG(page)
  if(page.drill)return drillSVG(page)
  const {piece:o,index,count,name}=page
  const label=o.id+'   '+o.name+'    /    Tracciatura lungo '+page.along
  return '<svg class="tp-strip" xmlns="http://www.w3.org/2000/svg" width="276mm" height="189mm" viewBox="0 0 276 189" font-family="Arial,Helvetica,sans-serif" role="img" aria-label="'+esc(label)+'">'+
    box(.35,.35,275.3,188.3,0,'white')+text(4,8,label,5.45,700)+text(272,8,'1:1    /    '+index+' di '+count,4.55,700,'end')+
    text(4,14.4,(name.length>45?name.slice(0,43)+'…':name)+'    ·    A × B × s    '+[o.a,o.b,o.t].map(fmt).join(' × ')+' mm',3.46,500)+
    line(1,17,275,17)+text(4,23,'Stampa A4 orizzontale al 100%, senza adattamento.',3.7,700)+
    text(4,28.1,'Misura la barra di 100 mm e il quadrato di 10 mm.',3.4)+
    text(4,33.2,'Se non coincidono con il metro, usa solo le quote scritte.',3.4,700)+
    '<g data-calibration="100">'+line(140,26,240,26,.28)+line(140,22,140,30,.28)+line(240,22,240,30,.28)+
    text(190,24.2,'100 mm',3.55,700,'middle')+'</g>'+box(254,20,10,10)+text(259,34,'10 × 10',3.15,500,'middle')+
    all(page.group,(row,i)=>stripLane(page,row,i))+
    text(4,162.5,'1    Riporta sul pezzo la quota indicata. Appoggia l’asse tratteggiato sulla linea, con lo zero a sinistra.',3.5,600)+
    text(4,169.4,'2    Per più tratti della stessa riga sovrapponi i crocini con la stessa quota. I segni grigi ripetono parte del tratto vicino.',3.5)+
    text(4,176.3,'3    Misura i centri dall’origine indicata e controlla il lembo opposto. Rimuovi la carta prima della lavorazione.',3.5)+
    line(1,180,275,180)+text(4,185.5,'INCASTRO    /    '+o.id+'    /    Riferimenti in mm',3.4,700)+text(272,185.5,'Striscia di riscontro    ·    Verifica le quote sul pezzo',3.3,500,'end')+'</svg>'
}
export const stripCSS='@page{size:A4 landscape;margin:10mm} @media print{.ts-sheet{display:block;break-inside:avoid;page-break-inside:avoid;width:276mm;height:189mm;padding:0;margin:0}.ts-sheet+.ts-sheet{break-before:page;page-break-before:always}.ts-sheet .tp-strip{display:block;width:276mm;height:189mm;max-width:none;max-height:none}}'
export const printStrips=pages=>all(pages,p=>'<div class="ts-sheet">'+stripSVG(p)+'</div>')
export function standaloneStrips(p,pages){
  return '<!doctype html><html lang="it"><meta charset="UTF-8"><title>'+esc(p.name)+' · Strisce di riscontro</title><style>body{margin:0} @media screen{body{background:#e2e6e4}.ts-sheet{margin:16px auto;max-width:1150px;padding:8px}.tp-strip{width:100%;height:auto;display:block}}'+stripCSS+'</style><body>'+printStrips(pages)+'</body></html>'
}

// Riscontri per il singolo abbinamento. Ciascun foglio si posiziona da
// due quote assolute del pannello, senza sommare tratti o deformare i fori.
// Mostra ogni foro intero una volta sola, anche per guide molto lunghe.
export function drillStrips(p,m,piece){
  if(m.hardwareIssues?.length||m.issues.length)return []
  const groups=new Map(),sheets=[]
  for(const h of m.holesByPart?.[piece.id]||[]){
    if(!groups.has(h.group))groups.set(h.group,[])
    groups.get(h.group).push(h)
  }
  const width=232,height=104
  const start=(value,diameter,span)=>value+diameter/2<=span?0:Math.max(0,Math.floor((value-diameter/2-6)/5)*5)
  for(const [group,items] of groups){
    const side=items[0].side,{w:pw,h:ph,reverse}=drillFace(piece,side)
    const D=o=>o.flare||o.d
    let rest=[...items].sort((a,b)=>a.u-D(a)/2-(b.u-D(b)/2)||a.v-b.v)
    while(rest.length){
      const first=rest[0],u0=round(Math.min(Math.max(0,pw-width),start(first.u,D(first),width)))
      const row=rest.filter(o=>o.u+D(o)/2<=u0+width+.00001)
      const low=Math.min(...row.map(o=>o.v-D(o)/2)),high=Math.max(...row.map(o=>o.v+D(o)/2))
      const v0=high<=height?0:high-low<=height?round(Math.max(0,(low+high-height)/2)):
        start(first.v,D(first),height)
      const holes=row.filter(h=>h.v-D(h)/2>=v0-.00001&&h.v+D(h)/2<=v0+height+.00001)
      if(!holes.length)throw Error('La zona di foratura supera il riscontro A4.')
      rest=rest.filter(h=>!holes.includes(h))
      const w=round(Math.min(width,pw-u0)),h=round(Math.min(height,ph-v0))
      sheets.push({piece,name:p.name,group,face:{side,label:'Faccia '+faceLabel[side]},holes,
        reverse,u0,v0,w,h,drill:true})
    }
  }
  return sheets.map((o,i)=>({...o,index:i+1,count:sheets.length}))
}
function drillSVG(page){
  const {piece,group,face,holes,u0,v0,w,h,reverse,name,index,count}=page
  const label=piece.id+'   '+piece.name+'    /    '+face.label+'    /    '+group
  const front=holes[0].from,sign=reverse?-1:1,under=face.side==='under'||face.side==='upper'
  const x=130-w/2,y=95-h/2,X=x+w,Y=y+h,origin=reverse?X:x
  const U=v=>round(origin+sign*(v-u0)),V=v=>round(Y-v+v0)
  const title=name.length>39?name.slice(0,37)+'…':name
  const notches=all(piece.notches||[],n=>{
    // La zona tratteggiata è visibile solo per intero. Nessuno scasso
    // può essere confuso con un taglio troncato dal margine A4.
    if(n.group!==group||n.u<u0||n.u+n.w>u0+w+1e-6||v0||n.h>h)return ''
    const a=U(n.u+n.w),b=V(n.h)
    return '<g data-notch="'+esc(n.id)+'">'+box(a,b,n.w,n.h)+line(a,b,a+n.w,Y,.16)+line(a,Y,a+n.w,b,.16)+'</g>'
  })
  const marks=all(holes,o=>{
    const u=U(o.u),v=V(o.v),r=o.d/2,len=Math.max(1.6,(o.flare||o.d)/2+.8)
    return '<g data-hole="'+esc(o.id)+'"><circle cx="'+u+'" cy="'+v+'" r="'+r+'" stroke="#111" stroke-width=".19" fill="none"/>'+
      (o.flare?'<circle cx="'+u+'" cy="'+v+'" r="'+o.flare/2+'" stroke="#111" stroke-width=".19" stroke-dasharray=".8 .4" fill="none"/>':'')+
      line(u-len,v,u+len,v,.14)+line(u,v-len,u,v+len,.14)+'</g>'
  })
  return '<svg class="tp-strip" xmlns="http://www.w3.org/2000/svg" width="276mm" height="189mm" viewBox="0 0 276 189" font-family="Arial,Helvetica,sans-serif" role="img" aria-label="'+esc(label)+'">'+
    box(.35,.35,275.3,188.3,0,'white')+text(4,8,label,5,700)+text(272,8,'1:1    /    '+index+' di '+count,4.55,700,'end')+
    text(4,14.4,title+'    ·    '+holes.length+(holes.length===1?' foro':' fori')+'    ·    con '+holes[0].other+'    ·    Quote in mm',3.36,500)+
    line(1,17,275,17)+text(4,23,'Riscontro di foratura   /   '+piece.id,4.2,700)+
    text(4,29,'Stampa A4 orizzontale al 100%, senza adattamento.',3.43,600)+
    text(4,34,'Verifica entrambe le barre da 100 mm prima del tracciamento.',3.35)+
    '<g data-calibration="100">'+line(154,27,254,27,.22)+line(154,23,154,31,.22)+line(254,23,254,31,.22)+
    text(204,25,'100 mm',3.55,700,'middle')+line(264,45,264,145,.22)+line(260,45,268,45,.22)+line(260,145,268,145,.22)+
    '<g transform="translate(270 95) rotate(-90)">'+text(0,0,'100 mm',3.55,700,'middle')+'</g></g>'+
    text(130,40,(under?'RETRO':piece.notches?'ALTO   ·   prima degli scassi':'ALTO')+'    /    '+face.label,3.35,600,'middle')+
    box(x,y,w,h)+line(origin,y,origin,Y,.5)+line(x,Y,X,Y,.5)+notches+marks+
    '<circle cx="'+origin+'" cy="'+Y+'" r=".8" fill="#111"/>'+
    text(origin,Y+5.4,'U '+fmt(u0)+'   ·   V '+fmt(v0),3.35,700,reverse?'end':'start')+
    line(1,156,275,156)+text(4,162,'Punto pieno    /    U '+fmt(u0)+' da '+front.toLowerCase()+'    ·    V '+fmt(v0)+(under?' dal fronte del fondo':' dal basso')+'    /    U verso '+(reverse?'sinistra':'destra')+', V verso l’alto.',3.3,700)+
    text(4,168,'Riporta queste due quote sul pezzo. Allinea il punto pieno al loro incrocio e i tratti forti alle linee di riferimento.',3.37,500)+
    text(4,174,holes[0].flare?'Linea continua · preforo Ø '+fmt(holes[0].d)+' mm. Tratteggio · svasatura a 90° Ø '+fmt(holes[0].flare)+' mm. Verifica la tavola e rimuovi la carta.':'Controlla centri, diametri e profondità sulla tavola quotata e sulla ferramenta. Rimuovi la carta prima della lavorazione.',3.37,500)+
    line(1,180,275,180)+text(4,185.6,'INCASTRO    /    '+piece.id+'    /    '+group,3.4,700)+
    text(272,185.6,'Se una barra non misura 100 mm, usa solo le quote scritte.',3.28,600,'end')+'</svg>'
}

// La sagoma di una presa segue le dimensioni finite del pezzo. Anche se
// suddivisa su più fogli, ciascuna pagina mantiene il rapporto 1 mm : 1 mm.
const faceW=232,faceH=104,common=20
function windows(size,span){
  const count=Math.max(1,Math.ceil((size-common)/(span-common)))
  return Array.from({length:count},(_,i)=>i*(span-common))
}
export function gripStrips(p,m,piece){
  const r=piece.recess
  if(!r||piece.recessIssue||m.hardwareIssues?.length||m.issues?.length)return []
  const pages=[]
  if(r.type!=='lip'){
    // Lato lungo sul lato lungo del foglio. Ruota il foglio di un quarto
    // di giro per leggere la sagoma verticale nella direzione del mobile.
    const vertical=r.h>r.w,w=Math.max(r.w,r.h),h=Math.min(r.w,r.h),rim=Math.max(r.ease,r.exit)
    const u=windows(w+2*rim,faceW),v=windows(h+2*rim,faceH)
    for(const [i,x] of u.entries())for(const [j,y] of v.entries())
      pages.push({w,h,rim,vertical,u,v,i,j,x,y,group:u.length*v.length>1?'Fronte '+(i+1)+' / '+(j+1):'Fronte'})
  }
  pages.push({section:true,group:'Sezione'})
  return pages.map((page,i)=>({...page,piece,name:p.name,grip:true,index:i+1,count:pages.length}))
}
function gripSVG(page){
  const {piece:o,index,count,name,section}=page,r=o.recess
  const label=o.id+'    /    '+gripLabel(r)+'    /    '+(section?'Sezione':'Sagoma')
  const title=(name.length>46?name.slice(0,44)+'…':name)+'    ·    '+o.name+'    ·    '+o.size.map(fmt).join(' × ')+' mm'
  const scale='<g data-calibration="100">'+line(150,27,250,27)+line(150,23,150,31)+line(250,23,250,31)+text(200,25,'100 mm',3.55,700,'middle')+
    line(264,45,264,145)+line(260,45,268,45)+line(260,145,268,145)+
    '<g transform="translate(270 95) rotate(-90)">'+text(0,0,'100 mm',3.55,700,'middle')+'</g></g>'
  let svg='<svg class="tp-strip" xmlns="http://www.w3.org/2000/svg" width="276mm" height="189mm" viewBox="0 0 276 189" font-family="Arial,Helvetica,sans-serif" role="img" aria-label="'+esc(label)+'">'+
    box(.35,.35,275.3,188.3,0,'white')+text(4,8,label,5,700)+text(272,8,'1:1    /    '+index+' di '+count,4.55,700,'end')+
    text(4,14.4,title,3.42,500)+line(1,17,275,17)+
    text(4,24,'Stampa A4 orizzontale al 100%, senza adattamento.',3.6,700)+
    text(4,30,'Verifica le due barre da 100 mm. In caso di scarto usa solo le quote.',3.45)+scale
  if(section){
    const lip=r.type==='lip',mid=131,y=94-o.t/2,Y=y+o.t
    const profile=cutProfile(r,28),xy=pts=>pts.map(a=>a.map(round).join(' ')).join('L')
    const stock=pts=>'<path d="M'+xy(pts)+'Z" fill="#f5ead8" stroke="#111" stroke-width=".22"/>'
    const half=Math.min(r.w,r.h)/2
    const offset=12
    const trace=sign=>profile.map(([d,z])=>[mid+sign*(half+d),y+z])
    const edge=sign=>mid+sign*(half+offset)
    const face=lip?'Costa '+r.side+' a destra, fronte in alto. Tratteggio sul limite del grezzo.':'Taglio centrale sul lato corto, fronte in alto. La parte chiara è il materiale rimasto.'
    svg+=text(mid,42,face,3.75,700,'middle')
    if(lip){
      const x=mid+28
      svg+=stock([[x-56,y],...profile.map(([d,z])=>[x-d,y+z]),[x,y+r.depth],[x,Y],[x-56,Y]])+
        line(x,y-3,x,y+r.depth,.2,'stroke-dasharray="2 1"')+
        text(mid,55,'Gola lunga '+fmt(r.axis?r.w:r.h)+'    /    Estensione dalla costa '+fmt(r.width)+'    /    R2,5 e R6',3.8,500,'middle')
    }else{
      if(r.through)for(const sign of [-1,1])svg+=stock([[edge(sign),y],...trace(sign),[edge(sign),Y]])
      else svg+=stock([[edge(-1),y],...trace(-1),...trace(1).reverse(),[edge(1),y],[edge(1),Y]])
      svg+=text(mid,55,'Luce '+fmt(2*half)+'    /    Imbocco R'+fmt(r.ease)+(r.under?'    /    Ritorno a 45° di '+fmt(r.under):'    /    Uscita R'+fmt(r.exit)),3.8,500,'middle')
    }
    svg+=text(mid,132,'Spessore '+fmt(o.t)+' mm    /    '+(r.through?'Passante':'Profondità '+fmt(r.depth)+' mm    /    Residuo '+fmt(o.t-r.depth)+' mm'),4,700,'middle')+
      text(mid,141,'Verifica su un provino dello stesso pannello, con il rivestimento previsto.',3.5,500,'middle')+
      line(1,153,275,153)+text(4,160,'Frese di riferimento',3.6,700)+
      all(toolsOf(r),(bit,i)=>text(4,167+6*i,bit.title+'    /    '+bit.size,3.38))+
      text(271,160,'Da provare sul pezzo',3.6,700,'end')+
      text(271,167,lip?'Accesso alla gola e tenuta del labbro':r.through?'Lato di uscita e spazio per la mano':'Labbro, appiglio e fondo residuo',3.4,500,'end')+
      text(271,173,'Controlla dima, sporgenza e guida reali.',3.4,500,'end')
  }else svg+=gripFace(page)
  return svg+line(1,180,275,180)+text(4,185.5,'INCASTRO    /    '+o.id+'    /    Riscontro in mm',3.4,700)+
    text(272,185.5,'Profilo finito. Definisci a parte il percorso della fresa e rimuovi la carta.',3.25,500,'end')+'</svg>'
}

function gripFace(page){
  const {piece:o,w,h,rim,vertical,u,v,i,j,x,y,index}=page,r=o.recess
  const width=w+2*rim,height=h+2*rim
  const a=round(131-Math.min(faceW,width)/2),b=round(97-Math.min(faceH,height)/2)
  const X=d=>round(a-x+d),Y=d=>round(b-y+d),cx=X(width/2),cy=Y(height/2)
  const ref='grip-'+o.id.replace(/[^a-zA-Z0-9]/g,'-')+'-'+index
  const cross=(U,V,k=2)=>line(U-k,V,U+k,V)+line(U,V-k,U,V+k)
  const enlarged=r.ease?'imbocco':'uscita'
  const span=vertical?'Ruota il foglio di 90° in senso antiorario.':'Il lato alto del foglio corrisponde al lato alto del pezzo.'
  const part=u.length*v.length>1?'Colonna '+(i+1)+' di '+u.length+'    /    Riga '+(j+1)+' di '+v.length+'    /    Sovrapposizione fra fogli 20 mm.':span
  let svg=text(131,39,part,3.65,700,'middle')+
    '<defs><clipPath id="'+ref+'"><rect x="'+round(a-.2)+'" y="'+round(b-.2)+'" width="'+(faceW+.4)+'" height="'+(faceH+.4)+'"/></clipPath></defs>'+
    '<g clip-path="url(#'+ref+')">'+
    '<rect x="'+X(0)+'" y="'+Y(0)+'" width="'+round(width)+'" height="'+round(height)+'" rx="'+round(r.r+rim)+'" fill="none" stroke="#505050" stroke-width=".2" stroke-dasharray="2 1"/>'+
    box(X(rim),Y(rim),w,h,r.r)+cross(cx,cy,5)
  const ticks=(n,pos,span)=>[...(pos?[common/2]:[]),...(pos<n-1?[span-common/2]:[])]
  for(const d of ticks(u.length,i,faceW))for(const e of [5,Math.min(height-y,faceH)-5])svg+=cross(a+d,b+e)
  for(const d of ticks(v.length,j,faceH))for(const e of [5,Math.min(width-x,faceW)-5])svg+=cross(a+e,b+d)
  svg+='</g>'+line(1,154,275,154)+
    text(4,160,'Luce sul pezzo   '+fmt(r.w)+' × '+fmt(r.h)+' mm    /    Centro X '+fmt(r.x)+' da sinistra, Y '+fmt(r.y)+' dal basso, guardando il fronte.',3.58,700)+
    text(4,166.6,'Linea continua per la luce utile, tratteggio per il raccordo di '+enlarged+' R'+fmt(rim)+'. '+
      (r.inner?'Il raccordo è sul retro del controfrontale.':o.drawer&&r.through?'Verifica il passaggio sul controfrontale.':'Verifica il verso e il centro sul pannello finito.'),3.42)+
    text(4,173.2,u.length*v.length>1?'Sovrapponi i crocini delle pagine adiacenti prima di provare la sagoma. '+span:
      'Confronta la sagoma con la mano, poi prova sullo scarto il raccordo indicato nella sezione.',3.42)
  return svg
}
