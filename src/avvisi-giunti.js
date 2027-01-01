import {fmt,round} from './misure.js'
import {esc} from './shop-dati.js'
import {icon} from './icons.js'
import {camPairs,camProfile,camDescription} from './eccentrici.js'
import {chooseJointCam} from './giunti-locali.js'
import {pick,button} from './strumenti-ui.js'

const mm=v=>fmt(v)+' mm'

// Il riferimento è quello stabile dell’assemblaggio, non il numero del
// pulsante a video, che può cambiare dopo una modifica dei moduli.
export function jointLink(m,only){
  const list=(m.connectors?.missing||[]).filter(o=>o.ref&&!o.orphan)
  const manual=m.connectors?.assembly
  if(!only&&!list.length&&manual?.length)return '<button type="button" class="link hw-manual" data-act="editJoints" data-problem="'+esc(manual[0].ref)+'">'+icon('search',15)+'In montaggio · '+manual.length+'</button>'
  const first=only||list[0]
  if(!first?.ref||first.orphan)return ''
  return '<button type="button" class="link hw-locate" data-act="editJoints" data-problem="'+esc(first.ref)+
    '" title="'+esc(first.reason)+'">'+icon('search',15)+(only?'Mostra il giunto':'Giunti da verificare · '+new Set(list.map(o=>o.ref)).size)+'</button>'
}

export function evidenceText(d){
  if(!d)return ''
  const values=[d.label]
  if(Number.isFinite(d.actual)){
    const missing=round(d.required-d.actual)
    if(d.actual<0)values.push('sovrapposizione '+mm(-d.actual))
    else values.push(mm(d.actual)+' disponibili')
    values.push('minimo '+mm(d.required))
    if(missing>0)values.push('mancano '+mm(missing))
  }
  return values.join(' · ')
}
export function cause(q){
  const problem=q.problem
  if(!problem)return ''
  const d=problem.diagnosis
  const lines=[problem.system,problem.detail||problem.reason].filter(Boolean)
  // L'ostacolo si dice con la sua quota, non con la sigla interna del tassello.
  const near=d?.row!=null?(q.start?'accanto al tassello in legno a '+mm(round((d.near[q.c.run]-q.start[q.c.run])*q.direction)):'accanto a un tassello in legno'):d?.obstacle?'vicino a '+d.obstacle:''
  const info=d?[d.part,d.job,near].filter(Boolean).join(' · '):''
  // La quota respinta non è un consiglio: si propone solo la prima libera.
  const note=d?.free!=null?'Prova a '+mm(d.free)+' dall’inizio del giunto.':''
  return '<div class="joint-why" role="status">'+
    (d?'<strong>'+esc(evidenceText(d))+'</strong>':'')+
    (info||note?'<p>'+esc([note,info].filter(Boolean).join(' '))+'</p>':'')+
    '<p>'+esc(lines.join(' · '))+'</p></div>'
}

// Schema in sezione lungo il tirante. B e il filetto L sono due quote
// distinte. La sede è riferita alla faccia di accesso del pezzo di costa.
export function camCut(c,t,other){
  const scale=Math.min(231/(other+c.center+c.diameter/2+6),58/Math.max(t,c.depth,c.axis+c.bore/2))
  const edge=26+other*scale,y=43,axis=y+c.axis*scale,mid=edge+c.center*scale,right=mid+(c.diameter/2+6)*scale
  const box=(x,y,w,h,cls)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" class="'+cls+'"/>'
  const line=d=>'<path d="'+d+'" class="metric"/>'
  const text=(x,y,msg,cls='measure')=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" class="'+cls+'">'+esc(msg)+'</text>'
  const title='Centro B '+mm(c.center)+' · filetto L '+mm(c.thread)+' · asse A '+mm(c.axis)
  return '<svg viewBox="0 0 300 130" class="bore-cut" role="img" aria-label="'+esc(title)+'">'+
    box(26,y-6,other*scale,t*scale+12,'wood')+box(edge,y,right-edge,t*scale,'wood')+
    box(edge-c.pilot*scale,axis-2.5*scale,c.pilot*scale,5*scale,'bore')+
    box(edge,axis-c.bore*scale/2,mid-edge,c.bore*scale,'bore')+
    box(mid-c.diameter*scale/2,y,c.diameter*scale,c.depth*scale,'bore')+
    line('M'+edge+' '+(y+5)+'V24H'+mid+'V'+(y+c.depth*scale+4))+
    text((edge+mid)/2,16,'B '+mm(c.center))+
    line('M'+(edge-c.pilot*scale)+' '+axis+'H'+(right+9)+'V'+y+'H'+right)+
    text(255,32,'A '+mm(c.axis))+text(70,122,'Filetto L '+mm(c.thread),'')+
    text(221,122,'Sede Ø'+fmt(c.diameter)+' × '+mm(c.depth),'')+'</svg>'
}

const pairKey=c=>c.housing+'|'+c.bolt
const pairLabel=c=>'Ø'+c.diameter+' · asse '+fmt(c.axis)+' · B '+c.center+' · L '+c.thread
export function camOptions(file){
  const current=camProfile(file)
  const list=camPairs().filter(c=>pairKey(c)!==pairKey(current))
  return '<details class="cam-compare" data-direct-edit>'+
    '<summary>Prova una coppia diversa</summary>'+
    pick('camTrial','Inserto e tirante · mm','',[['','Scegli per confrontare'],...list.map(c=>[pairKey(c),pairLabel(c)])])+
    '<div data-cam-result aria-live="polite"></div></details>'
}

function figures(model,ref){
  const {missing,cuts}=model.connectors
  const ids=new Set(missing.filter(o=>o.ref&&!o.orphan).map(o=>o.ref))
  return {pending:missing.reduce((n,o)=>n+o.n,0),ids,cuts:cuts.length,active:ids.has(ref)}
}

// Un’unica copia per la prova. Le preferenze di serraggio dei singoli
// giunti restano invariate, anche quando si applica il nuovo profilo.
export function compareCams(ctx,key,active,preview){
  const c=camPairs().find(o=>pairKey(o)===key)
  if(!c)throw Error('Scegli un inserto e un tirante del catalogo.')
  const next=structuredClone(ctx.file)
  next.eccentric={housing:c.housing,bolt:c.bolt}
  const draft=preview(next)
  const a=figures(ctx.model,active.ref),b=figures(draft.model,active.ref)
  const added=[...b.ids].filter(k=>!a.ids.has(k)).length
  const captions=[c.housing+' / '+c.bolt,
    'Connettori da verificare · '+a.pending+' → '+b.pending,
    'Lavorazioni dei connettori · '+a.cuts+' → '+b.cuts]
  if(added)captions.push('Nuovi giunti da verificare · '+added)
  const title=active.edge+' ↔ '+active.face
  if(a.active||b.active)captions.push(title+(b.active?' · da verificare':' · segnalazione risolta'))
  const size=id=>ctx.model.parts.find(v=>v.id===id)?.t
  const t=size(active.edge),other=size(active.face)
  const html='<div class="cam-impact"><b>Prova · intero progetto</b>'+
    (t&&other?camCut(c,t,other):'')+
    captions.map((s,i)=>'<p class="'+(i===1?'cam-count':'')+'">'+esc(s)+'</p>').join('')+
    '<p>Il modello principale resta invariato fino alla conferma.</p>'+
    '<div>'+button('cancel-cam','Annulla','link')+button('apply-cam','Usa nel progetto','primary')+'</div></div>'
  return {file:next,model:draft.model,before:a,after:b,html}
}

// L’inserto locale è selezionabile anche quando la dima generale non
// entra nel giunto. Il controllo della posa usa il modello completo.
export function jointCamFields(file,q,trial){
  const local=q.custom?.[0]?.eccentric
  const used=q.kits.some(g=>g.key==='cam34')||q.problem?.key==='cam34'||local
  const c=trial?.cam||(used?camProfile(file,q.ref):null)
  const pairs=camPairs(),inserts=new Map()
  for(const h of pairs)inserts.set(h.housing,'Ø'+h.diameter+' · da '+h.min+' mm · '+h.housing)
  const general=camProfile(file)
  const empty=used?'Regola generale · Ø'+general.diameter+' · B '+general.center:'Scegli un eccentrico…'
  const options=local?[...inserts]:[['',empty],...inserts]
  const selected=trial||local?c.housing:''
  const screws=c?.housing?pairs.filter(b=>b.housing===c.housing).map(b=>
    [b.bolt,'B '+b.center+' · filetto '+b.thread+' mm · '+b.bolt]):[]
  const controls=pick('jointHousing','Inserto per questo giunto',selected,options)+
    (screws.length?pick('jointBolt','Tirante per questo giunto',c.bolt,screws):'')
  const warning=!used&&Array.isArray(q.custom)?'<p>I connettori di questo giunto diventeranno eccentrici, con la coppia scelta.</p>':''
  return '<div class="joint-scope">Solo questo giunto'+(local?button('choose','Usa regola del progetto','link','data-kind="auto"'):'')+'</div>'+
    controls+warning+(trial?trial.html:local?'<p>'+esc(camDescription(c))+'</p>':'')
}

// fresh · la serie da usare se sul giunto non c'è ancora un eccentrico.
export function tryJointCam(ctx,q,cam,preview,fresh){
  const file=chooseJointCam(ctx.file,q,cam,fresh)
  const {model}=preview(file),plan=model.connectors
  const issue=plan.missing.find(o=>o.ref===q.ref)
  const extra=plan.missing.find(o=>o.ref!==q.ref&&!ctx.model.connectors.missing.some(old=>
    old.ref===o.ref&&old.key===o.key&&old.n>=o.n))
  const blocked=issue||extra
  const part=id=>model.parts.find(o=>o.id===id)
  const t=part(q.edge)?.t,wall=part(q.face)?.t
  const summary=blocked?(issue?'Spazio o posa da verificare':'Conflitto con un altro giunto'):'Coppia compatibile con le quote'
  const html='<div class="joint-test" role="status"><b>'+summary+'</b>'+
    (blocked?cause({problem:blocked}):'')+
    (t&&wall?camCut(cam,t,wall):'')+
    '<p>'+esc(camDescription(cam))+'</p>'+
    '<div class="ix-row">'+button('cancel-joint-cam','Annulla','link')+
    button('apply-joint-cam','Usa su questo giunto','primary',blocked?'disabled':'')+'</div></div>'
  return {file,model,cam,blocked,html}
}
