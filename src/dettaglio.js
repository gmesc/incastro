import {fmt} from './mobile.js'
import {axisName,featureName,relationName} from './riconoscimento.js'

const ms=n=>fmt(n)+' mm'
const point=(x,y,text,anchor='middle',color='#23372e')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" fill="'+color+'">'+text+'</text>'
const path=(d,fill='none',stroke='#745535',dash='')=>'<path d="'+d+'" stroke="'+stroke+'" fill="'+fill+'" stroke-linejoin="round" stroke-dasharray="'+dash+'"/>'
const svg=(title,body)=>'<svg viewBox="0 0 392 121" role="img" aria-label="'+title+'" font-size="12" font-weight="550">'+body+'</svg>'
const xy=(p,f)=>f.center.map((n,i)=>i===f.axis?'':axisName[i]+' '+fmt(n-p.lo[i])).filter(Boolean).join(' · ')
function groove(o){
  const {a,b,g,depth}=o
  // Il gioco è enfatizzato per restare leggibile sullo schermo. Quote
  // sempre calcolate dai due solidi reali, anche se la presa è decentrata.
  const left=a.lo[g.cross]-g.lo[g.cross],right=g.hi[g.cross]-a.hi[g.cross]
  const x=148+Math.min(20,Math.max(0,left*28)),z=217-Math.min(20,Math.max(0,right*28))
  const y=42+depth/g.depth*50
  const section=svg('Sezione della cava e del pannello inserito',
    path('M9 42H148V92H217V42H383V113H9Z','#efd3ac')+
    path('M'+x+' 5H'+z+'V'+y+'H'+x+'Z','#89c5a8','#267758')+
    point(182,26,a.id)+point(42,86,b.id)+
    path('M112 42V92M108 42H116M108 92H116','none','#624620')+point(101,71,ms(g.depth),'end')+
    path('M217 42H259M'+z+' '+y+'H259','none','#73572d','3 3')+
    path('M253 42V'+y+'M249 42H257M249 '+y+'H257','none','#73572d')+
    point(263,60,'Presa','start')+point(263,77,ms(depth),'start')+
    point(180,108,'Cava '+ms(g.width)))
  return section+'<p>'+a.id+' da '+ms(a.t)+' · gioco sui due lati '+fmt(Math.max(0,left))+' / '+ms(Math.max(0,right))+
    ' · spazio al fondo '+ms(Math.max(0,g.depth-depth))+'.</p>'
}
function pocket(o){
  const {a,b}=o,{f,g}=o.pairs[0]
  const span=Math.max(f.depth,g.depth),x=196-121*f.depth/span,z=196+121*g.depth/span
  const section=svg('Sezione degli scavi allineati',
    path('M8 9H196V42H'+x+'V76H196V108H8Z','#a0d3bc','#356a50')+
    path('M384 9H196V42H'+z+'V76H196V108H384Z','#efce99')+
    path('M196 4V116','none','#58665a','4 3')+
    point(35,29,a.id)+point(357,29,b.id)+
    point(145,29,ms(f.depth))+point(247,29,ms(g.depth))+
    path('M'+x+' 36V22H108M'+z+' 36V22H284','none','#655532','2 3')+
    point(196,64,'Asse comune')+
    point(196,98,featureName[f.type]+' · '+fmt(f.w)+' × '+ms(f.h)))
  const centers=o.pairs.slice(0,6).map(({f,g,play,insert},i)=>'<p><b>'+(i+1)+'</b> · '+a.id+' ('+xy(a,f)+') → '+b.id+' ('+xy(b,g)+')'+(play?' · differenza '+ms(play):'')+(insert?' · tassello '+fmt(insert.d)+' × '+ms(insert.length):'')+'</p>').join('')
  return section+'<p>Centri in mm dai bordi locali di ciascun pezzo. La sezione mostra la prima coppia.</p>'+centers+
    (o.pairs.length>6?'<p>Elenco completo nel CSV.</p>':'')
}
export function jointDetail(o){
  const text=o.g?groove(o):o.pairs?pocket(o):''
  if(!text)return ''
  return '<div class="ref-evidence"><div><b>'+relationName[o.type]+'</b><small>Sezione indicativa · fuori scala</small></div>'+text+'</div>'
}
