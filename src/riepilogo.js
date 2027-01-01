import {designReview,frontSummary} from './percorso-progetto.js'
import {mm,dimsMM,backCaption} from './ingombri.js'
import {esc} from './shop-dati.js'
import {mats,sheetColour,colourName} from './finiture.js'
import {paintedArea} from './colore.js'
import {fmt} from './misure.js'
import {drawerAssembly} from './cassa-cassetto.js'
import {familyCaption} from './famiglie.js'
import {frontZones,zoneName,doorHand} from './spazi.js'
import {bayTitle} from './struttura.js'
import {extra,kv,note,formatCount,names} from './scelte-ui.js'
import {gripChoice,gripOptions} from './scelta-maniglie.js'
import {slideSystems} from './scorrevoli.js'
import {plinthSummary} from './rinforzi.js'
import {inventoryText,machineFor} from './domino.js'
import {smartTypes} from './schiene-progetto.js'
import {backResult} from './schiene-ui.js'
import {insetOf} from './schiena.js'
import {rearCaption,rearSpace,isRear} from './retro.js'
import {cutLabels,circularCut} from './piani.js'

const count=(rows,a,b)=>formatCount(rows.length,a,b)
const measure=q=>dimsMM(q.w,q.h,q.d)
function machining(q){
  const c=q.corrections||{}
  return [
    !q.smartBack&&q.backMode==='dominoInner'&&['Rientro S1',mm(insetOf(q))],
    !q.smartBack&&q.backMode==='groove'&&['Cava S1','Lembo '+mm(q.groove.offset)+' · profondità '+mm(q.groove.depth)+' · fresa Ø '+mm(q.groove.bit)],
    q.backMode==='dominoOuter'&&q.backEnd&&['Estremità S1',q.backEnd==='proud'?'Sporgenti':'Rifilate a filo'],
    ...Object.entries(c.depths||{}).map(([key,d])=>[key,'Profondità locale '+mm(d)]),
    ...Object.entries(c.joints||{}).map(([key,j])=>[key,j.size.replace('x',' × ')+' · asse '+mm(j.at)+' · costa '+mm(j.edge)+' · faccia '+mm(j.face)])
  ]
}
const signature=(q,m)=>q.family?familyCaption(q):q.rows?
  'Ripiani passanti · '+q.rows.bands.map(o=>o.count).join(' / ')+' vani dal basso':
  count(q.bays,'vano','vani')+' · '+count(m.parts.filter(o=>o.role==='shelf'),'ripiano','ripiani')
function unitSummary(q,m){
  const doors=m.parts.filter(o=>o.role==='door'),boxes=m.drawers||[],sheets=m.parts.filter(o=>o.role==='back')
  const fronts=q.bays.flatMap((b,i)=>frontZones(b).map(a=>{
    const where=q.rows||!b.n?'':a.first===a.last?' · spazio '+(a.first+1):' · spazi '+(a.first+1)+'–'+(a.last+1)
    const details=a.doors===1?' · cerniere a '+(doorHand(b,a)==='sx'?'sinistra':'destra'):
      a.covers?.length?' · frontale unico '+a.covers.map(([a,b])=>(a+1)+'–'+(b+1)).join(', '):''
    return [bayTitle(q,i)+where,zoneName(a)+details]
  }))
  const pieces=m.parts.filter(o=>['shelf','divider'].includes(o.role)||isRear(o))
  const options=q.corrections
  // Le due vie del colore, distinte: il foglio già finito e la superficie da dipingere a mano.
  const sheet=sheetColour(q),tinted=m.parts.filter(o=>o.tint&&q.finishes?.[o.id]),coats=paintedArea(m.parts)
  return kv([['Misure esterne',measure(q)],['Vani e ripiani',signature(q,m)],['Materiale',mats[q.mat][0]+' · '+mm(q.t)],
    (sheet||tinted.length)&&['Colore dal foglio',[sheet&&'mobile in '+colourName(sheet),tinted.length&&formatCount(tinted.length,'pezzo','pezzi')+' su foglio colorato'].filter(Boolean).join(' · ')],
    coats.length&&['Da dipingere a mano',coats.map(a=>fmt(a.m2)+' m² '+colourName(a.colour)).join(' · ')],
    q.base&&['Zoccolo',mm(q.base)+(q.floorSides?' · fianchi a terra':'')+(q.plinth?.rails===1?' · a H':'')],
    !q.family&&['Schiena',backCaption(q)],
    q.rearSide&&['Vani sul retro',rearCaption(q)+' · profondità '+mm(rearSpace(q))],
    !q.family&&['Frontali',q.sliding?count(doors,'anta','ante')+' · '+names(q.sliding.system||'strips',slideSystems):
      doors.length||boxes.length?count(doors,'anta','ante')+' · '+count(boxes,'cassetto','cassetti'):'Vani aperti'],
    (doors.length||boxes.length)&&['Presa',names(gripChoice(q),gripOptions(q))],
    ['DOMINO',m.issues.length?'Tracciatura sospesa':m.inventory.length?machineFor(q.domino)+' · '+inventoryText(m.inventory)+' mm':'Nessun tassello'],
    options&&['Correzioni locali',formatCount(Object.keys(options.joints||{}).length,'giunto','giunti')+' · '+formatCount(Object.keys(options.depths||{}).length,'cava','cave')]
  ])+backResult(q,m)+
    extra('Quote e scelte di montaggio',
      (q.base?note(esc(plinthSummary(q))):'')+kv([
        !q.family&&['Cielo',q.topFit==='cover'?'Sopra i fianchi':'Tra i fianchi'],
        !q.family&&['Fondo',q.floorSides||q.bottomFit==='between'?'Tra i fianchi':'Sotto i fianchi'],
        ...machining(q),
        q.sliding&&['Piste',q.sliding.system&&q.sliding.system!=='strips'?'Fondo '+mm(q.sliding.lowCut)+' · cielo '+mm(q.sliding.highCut):'Listelli applicati'],
        ...pieces.map(o=>[o.id+' · '+o.name,dimsMM(o.a,o.b,o.t)]),
        ...sheets.map(o=>[o.id+' · '+(names(o.backKind,smartTypes)||o.name),dimsMM(...o.size)]),
        ...(!q.sliding?q.bays.flatMap((b,i)=>b.n&&frontZones(b).length?[[bayTitle(q,i),frontSummary(b)]]:[]):[]),
        ...fronts,...(q.fittings||[]).map(o=>[o.name,o.quantity??o.count??o.target]),
        doors.length&&['Spessore ante',mm(q.frontT||q.t)],boxes.length&&['Spessore frontali cassetti',mm(q.drawerFrontT||q.frontT||q.t)]
      ])+q.bays.map((b,i)=>b.drawers?note(esc(bayTitle(q,i)+' · '+drawerAssembly(b.drawers))):'').join(''))
}
// Nel percorso unico i promemoria stanno nell'elenco degli avvisi: qui non si ripetono.
export function review(ctx,{warnings:show=true}={}){
  const checks=designReview(ctx),s=ctx.stock||ctx.units[0].q.stock
  const n=checks.reduce((n,c)=>n+c.messages.length,0),blocked=ctx.model.issues.length||ctx.layout.unplaced.length
  const warnings=checks.map(c=>'<strong>'+esc(c.label)+'</strong>'+c.messages.map(t=>note(esc(t))).join('')).join('')
  const heading=blocked?'Lavorazioni da verificare':'Da verificare'
  const notices=n&&show?'<div class="reviewWarnings">'+extra(heading+' · '+n+' · '+checks.map(c=>c.label).join(', '),warnings,n===1&&warnings.length<255)+'</div>':''
  const body=ctx.units.map(({id,q,model})=>{
    const html=unitSummary(q,model)
    return ctx.combined?extra(id+' · '+q.name+' · '+measure(q),html):html
  }).join('')
  // I pannelli in comune non sono di un modulo: la loro superficie da dipingere sta qui.
  const shared=ctx.combined?paintedArea(ctx.shared||[]):[]
  return notices+(ctx.combined?kv([['Composizione',count(ctx.units,'modulo','moduli')+' · '+measure(ctx.view)],
    shared.length&&['Pannelli in comune da dipingere a mano',shared.map(a=>fmt(a.m2)+' m² '+colourName(a.colour)).join(' · ')],
    ...(ctx.file.tops||[]).map((t,i)=>['PT'+(i+1),dimsMM(t.w,t.d,t.t)+' · quota finita '+mm(t.y+t.t)]),
    ...(ctx.file.tops||[]).flatMap((t,i)=>t.cuts.map((c,j)=>['PT'+(i+1)+'-S'+(j+1)+' · '+cutLabels[c.kind],
      (circularCut(c)?'Ø '+mm(c.w):dimsMM(c.w,c.d)+' · R '+mm(c.r))+' · centro '+mm(c.x)+' da sinistra, '+mm(c.y)+' dal fronte'])),
    ctx.file.island?.finishedHeight&&['Quota PT1','Vincolata alle basi a terra']]):'')+
    (ctx.combined&&ctx.units.length>4?extra('Scelte per modulo · '+ctx.units.length,body):body)+
    kv([['Formato fogli',dimsMM(s.w,s.h)+' · rifilo '+mm(s.trim)],['Taglio',count(ctx.model.parts,'pezzo','pezzi')+' · '+count(ctx.layout.sheets,'foglio','fogli')]])+
    note('La conferma salva “'+esc(ctx.file.name)+'” e apre il modello 3D. Le misure e le scelte di montaggio restano modificabili.')
}
