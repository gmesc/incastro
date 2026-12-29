import {design,stockOf} from './mobile.js'
import {fmt,franchi,massOf,round} from './misure.js'
import {plan} from './tagli.js'
import {sawWork} from './seghe.js'
import {drawing} from './tavola.js'
import {shelfCheck} from './verifiche.js'
import {evaluate,materialBalance,solutions} from './assistente.js'
import {esc} from './shop-dati.js'

const mm=v=>fmt(v)+' mm'
const size=(...v)=>v.map(fmt).join(' × ')+' mm'
const svg=content=>'<svg aria-hidden="true" viewBox="0 0 300 80">'+content+'</svg>'
const text=(x,y,t)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle">'+esc(t)+'</text>'
const path=(d,c='marked')=>'<path class="'+c+'" d="'+d+'"/>'
const line=(x,y,X,Y,c)=>path('M'+x+' '+y+'L'+X+' '+Y,c)
const rect=(x,y,w,h,c='wood')=>'<rect class="'+c+'" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="1"/>'
const measure=(a,b,y)=>line(a,y,b,y)+line(a,y-4,a,y+4)+line(b,y-4,b,y+4)

// Le quote nei riquadri sono quelle della bozza. Le dimensioni del
// disegno sono adattate al pannello, come nei dettagli delle tavole.
function cutting(q,m,prior,key,index){
  const stock=stockOf(q),layout=prior||plan(m.parts,stock),n=Math.min(index,layout.sheets.length-1)
  const s=layout.sheets[n],usage=sawWork(layout,stock)
  const width=stock.w-2*stock.trim,height=stock.h-2*stock.trim
  const area='Utile standard '+size(width,height)
  const fit=layout.unplaced.length?'Fuori formato · '+layout.unplaced.slice(0,4).join(', ')+(layout.unplaced.length>4?'…':''):''
  let line=area
  if(key==='estimate.rail')line='Passata più lunga · '+mm(usage.longest)
  else if(/fence/i.test(key))line='Quota massima dal bordo · '+mm(usage.maxStop)
  else if(/cross/i.test(key))line='Trasversale massima · '+mm(usage.maxCross)
  else if(!['stock.w','stock.h','stock.trim','grain'].includes(key))line=usage.passes+' passate · '+fmt(Math.round(1000*layout.yield)/10)+'% di resa'
  return {plot:s?drawing(s,{mini:true}):'',head:s?'Foglio '+(n+1)+' di '+layout.sheets.length:'Nessun foglio utile',
    detail:fit||line,warning:!!fit}
}

function routing(q,m,key,proposed){
  const bottom=m.parts.find(o=>o.id==='B1'),back=m.parts.find(o=>o.id==='S1')
  const g=bottom?.channel||m.groove
  if(!bottom||!back||!g){
    if(!back)return {head:'Schiena assente',detail:'Aggiungi una schiena per vedere l’accoppiamento.'}
    const head='S1 · '+size(back.a,back.b,back.t)
    if(!bottom)return {head,detail:'Sezione senza fondo B1.'}
    const rear=Math.min(bottom.xyz[2],back.xyz[2]),offset=back.xyz[2]-rear
    const k=Math.min(46/bottom.size[1],144/(offset+back.size[2]))
    const x=58+(bottom.xyz[2]-rear)*k,a=58+offset*k,top=27
    const end=top+(bottom.xyz[1]+bottom.size[1]-back.xyz[1])*k
    const plot=rect(x,top,280-x,k*bottom.size[1])+rect(a,2,back.size[2]*k,Math.max(1,end-2),'picked')+
      text(244,19,'B1')+text(a-25,17,'S1')
    const fit=offset?'Rientro '+mm(offset):back.xyz[2]<bottom.xyz[2]?'Esterna':'Interna a filo'
    return {plot:svg(plot),head,detail:fit+' · Profondità interna '+mm(m.innerD)}
  }
  const k=Math.min(46/q.t,177/(g.offset+g.width)),a=12+g.offset*k,b=a+g.width*k
  const base=29,low=base+q.t*k,stop=base+g.depth*k
  const start=12+(back.xyz[2]-bottom.xyz[2])*k,end=base+(bottom.xyz[1]+bottom.size[1]-back.xyz[1])*k
  let plot=path('M12 '+base+'H'+a+'V'+stop+'H'+b+'V'+base+'H281V'+low+'H12Z','wood')+
    rect(start,2,back.size[2]*k,end-2,'picked')+text(244,base+q.t*k/2+4,'B1')
  if(key==='groove.offset')plot+=measure(12,a,18)
  else if(key==='groove.depth')plot+=line(b+12,base,b+12,stop)+line(b,stop,b+16,stop)+line(b+8,base,b+16,base)
  else plot+=measure(a,b,13)
  return {plot:svg(plot),head:(proposed?'Ipotesi con cava':'Cava su B1')+' · '+mm(g.width)+' × '+mm(g.depth),
    detail:'S1 · '+size(back.a,back.b)+' · Residuo '+mm(q.t-g.depth)}
}

function jointLayout(m,original,index,key){
  const selected=original.joints[index],pick=i=>i.edge===selected?.edge&&i.end===selected?.end
  const matches=m.joints.filter(i=>key.startsWith('plinth.')?i.edge==='Z2'||i.face==='Z2':
    key.startsWith('load.')?i.edge.startsWith('R'):true)
  const j=matches.find(pick)||matches[0]||m.joints[0]
  if(!j?.marks?.length)return {head:'Nessuna mortasa attiva',detail:m.issues[0]||'Controlla il tipo di giunzione.',warning:!!m.issues.length}
  const x=v=>14+272*v/j.length,marks=j.marks.map(v=>x(v))
  const holes=marks.map(X=>'<circle cx="'+X+'" cy="35" r="4.5" class="picked"/>').join('')
  const plot=rect(14,22,272,26)+line(14,35,286,35,'axis')+holes+measure(14,marks[0],59)+
    text(150,14,j.edge+' / '+j.face+' · '+mm(j.length))+text(150,75,'Primo centro · '+mm(j.marks[0])+(j.edgeOffset||j.faceOffset?' dal contatto':''))
  const pitch=Math.max(0,...j.marks.slice(1).map((v,n)=>v-j.marks[n]))
  return {plot:svg(plot),head:j.marks.length+' centri · Interasse max '+mm(pitch),detail:m.issues[0]||
    m.tenons.length+' tasselli nel mobile · '+m.mortises.length+' mortase',warning:!!m.issues.length}
}

function bending(q,m){
  const worst=shelfCheck(q,m)[0]
  if(!worst){
    const mass=m.parts.reduce((sum,o)=>sum+massOf(o,q.load),0)
    return {head:m.parts.length+' pannelli · '+fmt(Math.round(10*mass)/10)+' kg stimati',
      detail:q.family?'Ingombro · '+size(q.w,q.h,q.d):'Senza ripiani · nessuna flessione da confrontare.'}
  }
  const {sag,ids}=worst,limit=q.load.limit,k=46/Math.max(.001,sag,limit)
  const target=20+limit*k,dy=sag*k
  const curve='M14 20 Q150 '+(20+2*dy)+' 286 20'
  const note=limit>=sag?'Entro l’obiettivo':'Oltre l’obiettivo'
  return {plot:svg(line(14,20,286,20,'axis')+line(14,target,286,target,'target')+
    path(curve,'curve')+path('M8 29L14 20L20 29ZM280 29L286 20L292 29Z','wood')+
    text(150,13,ids[0]+' · deformazione amplificata')),
    head:'Freccia stimata · '+(sag>0&&sag<.001?'< 0,001 mm':mm(sag)),
    detail:note+' di '+mm(limit)+' · '+fmt(worst.kg)+' kg utili',warning:worst.high}
}

function estimate(q,m,prior,key){
  const stock=stockOf(q)
  if(key==='estimate.offcut'){
    const layout=prior||plan(m.parts,stock),r=materialBalance(layout,stock,q.estimate.offcut)
    const s=layout.sheets.find(s=>s.offcuts.some(a=>Math.min(a.w,a.h)>=q.estimate.offcut))
    return {plot:s?drawing(s,{mini:true}):'',head:r.count+' avanzi recuperabili · '+fmt(r.recoverable)+' m²',
      detail:'Lato minimo '+mm(q.estimate.offcut)+' · sul piano attuale'}
  }
  const variant=['estimate.altT','estimate.altPrice'].includes(key)?'Spessore B':key==='estimate.backT'?'Con schiena':''
  const item=variant?solutions(q).find(o=>key==='estimate.backT'?o.q.back>0:o.q.t===q.estimate.altT):{q}
  if(!item)return {head:'Variante assente',detail:'Controlla lo spessore di confronto.',warning:true}
  const out=evaluate(item)
  if(out.cost==null)return {head:'Stima sospesa',detail:out.reason||'Completa prima il piano di taglio.',warning:true}
  const labour=out.prices.labour,parts=round(out.cost-labour)
  const width=out.cost?260*parts/out.cost:0
  const plot=text(150,18,'Materiali e ferramenta · '+franchi(parts))+
    rect(20,29,width,16,'picked')+rect(20+width,29,260-width,16,'wood')+
    text(150,65,'Lavoro · '+franchi(labour))
  return {plot:svg(plot),head:(variant||'Progetto corrente')+' · '+franchi(out.cost),
    detail:out.sheets+' fogli · '+fmt(out.minutes)+' min stimati · prezzi da verificare'}
}

export function parameterResult({tab,p,m,layout,sheet=0,joint=0},key,q=p){
  const proposed=tab==='groove'&&key.startsWith('groove.')&&q.backMode!=='groove'
  if(proposed)q={...q,backMode:'groove'}
  const model=q===p?m:design(q),prior=q===p?layout:null
  if(tab==='cut'||tab==='assist'&&/^(stock\.|estimate\.(fence|cross|rail|benchMax)$)/.test(key))
    return cutting(q,model,prior,key,sheet)
  if(tab==='groove')return routing(q,model,key,proposed)
  if(tab==='joint')return jointLayout(model,m,joint,key)
  if(tab==='analysis')return bending(q,model)
  if(tab==='assist')return estimate(q,model,prior,key)
}

// Lo spazio è parte della colonna dei controlli, anche a schermo piccolo.
// Il piano e i comandi di esportazione usano sempre il progetto confermato.
export function parameterPanel(side,settings){
  const panel=document.createElement('section')
  panel.className='parameter-result'
  panel.setAttribute('role','status')
  panel.setAttribute('aria-live','polite')
  panel.hidden=true
  side.append(panel)
  let timer=0,source=null,base
  function clear(){
    clearTimeout(timer)
    source=null;base=null
    panel.hidden=true
    panel.replaceChildren()
  }
  function show(el,state,key,title,value,makeDraft){
    clearTimeout(timer)
    const fresh=el!==source
    if(fresh){base=null;source=el}
    function draw(){
      if(source!==el||!el.isConnected||document.activeElement!==el)return
      panel.toggleAttribute('data-trial',!!makeDraft)
      try{
        const result=parameterResult(state,key,makeDraft?.())
        if(!result)return clear()
        const {head,detail,plot='',warning}=result
        if(!makeDraft)base=head
        const caption=makeDraft&&base&&head!==base?'Prima · '+base:makeDraft?'Invio per applicare · Esc per annullare':'Progetto attuale'
        panel.dataset.kind=warning?'warning':''
        panel.innerHTML='<div class="parameter-top">'+(makeDraft?'<em>Anteprima</em>':'')+'<strong>'+esc(title)+'</strong><b>'+esc(value)+'</b></div>'+
          (plot?'<div class="parameter-plot">'+plot+'</div>':'')+'<b>'+esc(head)+'</b><span>'+esc(detail)+'</span><small>'+esc(caption)+'</small>'
      }catch(e){
        panel.dataset.kind='error'
        panel.innerHTML='<strong>'+esc(title)+'</strong><span>'+esc(e.message)+'</span><small>Modifica non valida · Esc per annullare</small>'
      }
      panel.hidden=false
      const box=settings.getBoundingClientRect(),r=el.getBoundingClientRect()
      if(r.bottom>box.bottom-8)settings.scrollTop+=r.bottom-box.bottom+10
      else if(r.top<box.top+8)settings.scrollTop+=r.top-box.top-10
    }
    if(!fresh&&makeDraft&&(state.tab==='assist'||state.tab==='cut'))timer=setTimeout(draw,100)
    else draw()
  }
  return {show,clear}
}
