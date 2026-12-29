import {fmt,round} from './misure.js'
import {colors,returns} from './profilo-presa.js'
import {cutProfile,gripLabel,toolsOf} from './prese.js'

// A sinistra faccia in opera. La sezione a destra attraversa il lato corto
// nel centro della presa. Coordinate ricavate dagli stessi anelli del 3D.
export function gripFrame(o){
  const r=o.recess,[w,h]=o.size
  const s=Math.min(98/w,76/h),x=60-w*s/2,y=70-h*s/2
  const face={s,x,y,cx:x+s*r.x,cy:y+s*(h-r.y)}
  const half=Math.min(r.w,r.h)/2,full=half+returns(r)+12
  const section=r.type==='lip'?{k:Math.min(56/o.t,4),base:227,front:39}:
    {k:Math.min(138/(2*full),39/o.t),half,full,mid:194,fy:44}
  return {face,section}
}
export function gripView(o,zoom=false){
  const r=o.recess,[w,h]=o.size
  const ink='#233f46',accent='#007164',sub='#56666b'
  const t=(x,y,label,size=3.6,c=ink,anchor='start',weight=500)=>zoom&&(y<27||y>86)?'':`<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${c}" text-anchor="${anchor}">${label}</text>`
  const line=(a,b,c,d,dash='')=>`<path d="M${a} ${b}L${c} ${d}" fill="none" stroke="${accent}" stroke-width=".28" stroke-dasharray="${dash}"/>`
  const {face:{s,x,y,cx,cy},section}=gripFrame(o)
  const rim=d=>`<rect x="${cx-(r.w/2+d)*s}" y="${cy-(r.h/2+d)*s}" width="${(r.w+2*d)*s}" height="${(r.h+2*d)*s}" rx="${(r.r+d)*s}" fill="${d?'#b5dcd4':'white'}" stroke="${accent}" stroke-width=".3"/>`
  let svg=t(5,25,'PRESA FRESATA    /    '+gripLabel(r),4.5,ink,'start',700)+
    t(119,25,r.type==='lip'?'SEZIONE    /    Costa '+r.side:'SEZIONE CENTRALE    /    Lato corto',4.2,ink,'start',700)+
    `<rect x="${x}" y="${y}" width="${w*s}" height="${h*s}" fill="#f2e7d5" stroke="${ink}" stroke-width=".42"/>`+
    (r.type==='lip'?rim(0):(r.ease?rim(r.ease):'')+rim(0))+line(cx,y-3,cx,y+h*s+3,'2 1')+line(x-3,cy,x+w*s+3,cy,'2 1')+
    `<circle cx="${x}" cy="${y+h*s}" r="1.3" fill="${accent}"/>`+
    t(60,116,'Fronte   '+fmt(w)+' × '+fmt(h)+' mm',3.7,ink,'middle',700)+
    t(60,122,r.type==='lip'?'Gola su tutta la costa '+r.side:'Centro   X '+fmt(r.x)+' da sinistra   /   Y '+fmt(r.y)+' dal basso',3.4,accent,'middle')
  if(r.type==='lip'){
    // La costa è a destra del dettaglio, la faccia esterna in alto.
    const {k,base,front}=section,back=front+k*o.t
    const pts=cutProfile(r,20).map(([a,z])=>[base-k*a,front+k*z])
    const xs=pts.map(p=>p.map(round).join(' ')).join('L')
    const depth=front+r.depth*k,limit=base-r.width*k
    svg+=`<path d="M146 ${front}L${xs}H${base}V${back}H146Z" fill="#f2e7d5" stroke="${ink}" stroke-width=".42"/>`+
      line(base,front-2,base,depth,'1 1')+line(base+3,front,base+12,front)+line(base+3,depth,base+12,depth)+line(base+8,front,base+8,depth)+
      t(base+11,(front+depth)/2+1,'16 mm',3.6,accent,'start',700)+
      line(limit,front-5,base,front-5)+line(limit,front-7,limit,front-2)+line(base,front-7,base,front-2)+
      t((base+limit)/2,32,fmt(r.width),3.6,accent,'middle',700)+t(148,36,'Fronte',3.6,sub)+
      t(194,104,'Lunghezza '+fmt(r.axis?r.w:r.h)+'   /   Spessore '+fmt(o.t)+'   /   Residuo '+fmt(round(o.t-r.depth))+' mm',3.85,ink,'middle',700)+
      t(194,112,'Labbro R2,5   /   Sottosquadro R6   /   Costa '+r.side,3.75,accent,'middle')+
      t(194,120,'A destra il bordo libero. Tratteggio sul limite del grezzo.',3.4,sub,'middle')+
      line(5,128,272,128)+t(5,136,'PROFILO DI STUDIO    /    UTENSILE DI RIFERIMENTO',3.75,ink,'start',700)+
      t(5,145,toolsOf(r)[0].title,3.7,accent,'start',700)+t(54,145,toolsOf(r)[0].size)+
      t(5,155,'Misura la fuga a frontali chiusi e verifica che il labbro sia raggiungibile con la mano.')+
      t(5,164,'Controlla la tenuta del labbro, gli strati e il materiale residuo su un provino dello stesso pannello.')+
      t(5,173,'Raccordi nominali. Confronta la sezione con la fresa e la guida effettive prima di definire la lavorazione.',3.6,ink,'start',700)
    return svg
  }
  const {half,full,k,mid,fy}=section,by=fy+k*o.t
  const profile=cutProfile(r,12)
  const trace=(sign,reverse=false)=>(reverse?[...profile].reverse():profile).map(([d,z])=>[mid+sign*(half+d)*k,fy+z*k])
  const xx=side=>mid+side*full*k
  const path=points=>`<path d="M${points.map(a=>a.map(round).join(' ')).join('L')}Z" stroke="${ink}" stroke-width=".42" fill="#f2e7d5" stroke-linejoin="round"/>`
  if(r.through)for(const sign of [-1,1])svg+=path([[xx(sign),fy],...trace(sign),[xx(sign),by]])
  else svg+=path([[xx(-1),fy],...trace(-1),...trace(1,true),[xx(1),fy],[xx(1),by],[xx(-1),by]])
  if(r.under){
    const y=fy+k*r.depth,span=(half+r.under)*k
    svg+=`<path d="M${mid-span} ${y}h${2*span}" fill="none" stroke="${colors[r.finish||'none'][1]||accent}" stroke-width="1.2"/>`
    for(const dir of [-1,1]){
      const x=mid+dir*half*k
      svg+=line(x,fy+r.ease*k,x,y,'1.2 1')
    }
  }
  svg+=line(mid-half*k,36,mid+half*k,36)+line(mid-half*k,34,mid-half*k,42)+line(mid+half*k,34,mid+half*k,42)+
    t(mid,34,'Luce '+fmt(2*half),3.5,accent,'middle',700)+
    t(mid,91,'Imbocco R '+fmt(r.ease)+(r.through?'    /    Uscita R '+fmt(r.exit):'    /    Ritorno a 45° di '+fmt(r.under)+' per lato'),4,ink,'middle',700)+
    t(mid,99,(r.through?'Passante  '+fmt(o.t):'Scavo  '+fmt(r.depth)+'    /    Residuo  '+fmt(round(o.t-r.depth)))+' mm',4,accent,'middle',700)+
    t(mid,110,'Luce in pianta   '+fmt(r.w)+' × '+fmt(r.h)+'    /    angoli R '+fmt(r.r),3.9,ink,'middle')+
    t(mid,117,'Ingombro alla bocca   '+fmt(r.w+2*r.ease)+' × '+fmt(r.h+2*r.ease)+' mm',3.6,sub,'middle')+
    line(5,128,272,128)+t(5,136,'UTENSILI DI RIFERIMENTO',3.75,ink,'start',700)
  for(const [i,f] of toolsOf(r).entries())svg+=t(5,144+7*i,f.title,3.6,accent,'start',700)+t(54,144+7*i,f.size,3.6)
  svg+=t(5,161,r.inner?'Allinea i due centri a frontale montato. Raccorda il lato interno del cassetto.':o.drawer&&r.through?
    'Controlla la corrispondenza con la tavola del controfrontale. Il raccordo posteriore è sul secondo pezzo.':
    !r.through?'Il fondo è più largo della bocca. Verifica accesso, sottosquadro e tenuta del labbro sul campione.':
    'Controlla il passaggio della guida e del cuscinetto nella luce. Verifica gli ingombri sul retro e la posizione delle cerniere.',3.55)+
    t(5,170,'Esegui un campione sul pannello scelto. Prova la presa con le dita e verifica bordi, sfogliature e spessore residuo.',3.65,ink,'start',700)+
    t(5,177,'Quote del pezzo finito. Definisci dima, utensili, pinze e passate secondo le istruzioni del costruttore.',3.35,sub)
  return svg
}
export const gripSketch=o=>'<svg xmlns="http://www.w3.org/2000/svg" class="im-sketch" viewBox="0 19 277 108" role="img" aria-label="Prospetto e sezione della presa fresata" font-family="Arial, sans-serif">'+gripView(o)+'</svg>'
