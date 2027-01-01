import {dryFit} from './serraggio.js'
import {trackAssembly} from './scorrevoli.js'
import {backSeats} from './cave.js'
import {bayTitle} from './struttura.js'
import {drawerAssembly} from './cassa-cassetto.js'
import {caseSteps,rowSteps} from './montaggio-schiena.js'
import {dominoMode} from './schiena.js'
import {familySteps} from './montaggio-famiglie.js'
import {mitreInstruction} from './coste.js'
import {fmt,round} from './misure.js'
import {bottomMount,floorSides} from './mobile.js'
import {readyKits,kitLabel,kitCaution} from './kit-domino.js'
import {connectorNote} from './consumi.js'
import {inventory,inventoryText} from './domino.js'
import {frontSummary} from './posa.js'
import {plinthSummary} from './rinforzi.js'
import {handleList,handleNote} from './maniglie.js'
import {spaceName,handSummary} from './spazi.js'

const dim=(...values)=>values.map(fmt).join(' × ')

// Le prove dei sottogruppi si fanno separatamente. Con innesti su assi
// diversi l'ordine di chiusura va verificato prima del montaggio definitivo.
export function montaggio(p,m){
  const steps=[],seen=new Set()
  const ids=role=>m.parts.filter(q=>q.role===role).map(q=>q.id)
  const dividers=ids('divider'),doors=ids('door'),base=ids('base')
  const walls=['F1',...dividers,'F2'],frame=[...walls,'B1','C1']
  const g=m.groove
  const joints=filter=>m.joints.flatMap((j,i)=>filter(j)?['G'+(i+1)]:[])
  const step=(title,text,parts=[],links=[])=>{
    const group=links.map(label=>m.joints[Number(label.slice(1))-1])
    if(group.length)text+=' DOMINO · '+inventoryText(inventory(group))+' mm. Abbina '+group.map((j,i)=>links[i]+' ('+j.edge+' ↔ '+j.face+')').join(', ')+'.'
    const fresh=parts.filter(id=>!seen.has(id))
    const kits=readyKits(m.connectors,fresh,seen)
    for(const id of fresh)seen.add(id)
    if(kits.length)text+=' Prova a secco i connettori smontabili. '+kits.map(kitLabel).join('. ')+'. Verifica gli accessi al serraggio sulle schede K.'
    steps.push({title,text,parts,links,kits})
  }
  step('Prepara i pezzi',`Controlla i ${m.parts.length} pannelli e i riferimenti di fronte, alto e sinistra guardando il mobile dal davanti. ${m.tenons.length?'Raggruppa i '+m.tenons.length+' tasselli per misura e abbina le sigle G sui due pezzi di ogni giunto.':m.connectors?.groups.length?'Abbina i codici K dei connettori alle sedi dei pannelli.':'Definisci prima le unioni tra pannelli. Il progetto non prevede lavorazioni DOMINO.'} Esegui le prove a secco per gruppi, lasciando liberi gli innesti perpendicolari.`)
  const note=connectorNote(p.order,m.connectors)
  if(note){
    if(m.connectors?.dominoOnly?.length&&!m.connectors.groups.length)step('Prova i DOMINO a secco',note)
    else step('Prepara i connettori smontabili',note+' '+kitCaution)
  }
  const tasks=new Map()
  for(const o of m.parts)for(const op of o.operations||[]){
    if(!tasks.has(op.title))tasks.set(op.title,new Set())
    tasks.get(op.title).add(o.id)
  }
  for(const [title,ids] of tasks)step('Prova a secco · '+title,'Controlla le tavole di '+[...ids].join(', ')+'. Verifica accoppiamento, giochi, accesso e fissaggi prima di chiudere il corpo.',[...ids])
  const angled=mitreInstruction(m.parts)
  if(angled)steps.push({title:'Controlla le coste a 45°',text:angled,parts:m.parts.filter(o=>o.mitres?.length).map(o=>o.id),links:[]})
  if(p.family){
    for(const s of familySteps(p,m))step(s.title,s.text,s.ids,s.joints.map(i=>'G'+(i+1)))
    step('Verifica finale','Controlla le diagonali, l’appoggio e l’ingombro di '+dim(p.w,p.h,p.d)+' mm. Verifica separatamente fissaggi, stabilità e portata.')
    return steps
  }
  function shelves(){
    m.openings.forEach(({ys,width},i)=>{
      if(!ys.length)return
      const panels=ys.map((_,k)=>'R'+(i+1)+'.'+(k+1))
      const place=p.fixed?'Prova gli accoppiamenti tra':'Monta i reggipiani scelti e posa i ripiani con 1 mm di gioco per lato tra'
      step(`${p.fixed?'Prova':'Monta'} i ripiani · vano ${i+1}`,`${place} ${walls[i]} e ${walls[i+1]} (luce ${fmt(width)} mm). Controlla gli arretramenti dei ripiani sul disegno del vano. Misura dalla faccia superiore di B1 al lato inferiore di ogni ripiano. ${panels.map((id,k)=>id+' a '+fmt(ys[k])+' mm').join(' · ')}.${p.fixed?'':' Le forature dipendono dai reggipiani e vanno definite a parte.'}`,panels,joints(j=>panels.includes(j.edge)))
    })
  }
  const rearJoints=dominoMode(p.backMode)
  if(rearJoints){
    for(const s of caseSteps(p,m))step(s.title,s.text,s.ids,s.joints.map(i=>'G'+(i+1)))
  }else{
    const fit=(mode,id)=>m.parts.find(o=>o.id===id)?.mitres?.length?'segue le coste indicate in tavola':mode==='cover'?'copre i fianchi':'entra tra i fianchi'
    step('Orienta il corpo',`Disponi F1 a sinistra e F2 a destra. Il fondo B1 ${fit(bottomMount(p),'B1')} e il cielo C1 ${fit(p.topFit,'C1')}. ${g?'Rivolgi tutte le cave verso l’interno, a '+fmt(g.offset)+' mm dal retro. ':''}Controlla la profondità del corpo di ${fmt(m.D)} mm.`,['F1','F2','B1','C1'],joints(j=>[j.edge,j.face].some(id=>['F1','F2'].includes(id))&&[j.edge,j.face].some(id=>['B1','C1'].includes(id))))
    if(p.rows){
      for(const s of rowSteps(p,m))step(s.title,s.text,s.ids,joints(j=>s.ids.includes(j.edge)))
    }else if(dividers.length)step('Prova i divisori',`Accosta i divisori a B1 e C1. Controlla la posizione delle coste anteriori. Misura dal lato esterno sinistro del mobile alla faccia sinistra di ciascun divisorio. ${dividers.map((id,i)=>id+' a '+fmt(m.openings[i].x+m.openings[i].width)+' mm').join(' · ')}. Le luci da sinistra sono ${m.openings.map(o=>fmt(o.width)).join(' / ')} mm.`,dividers,joints(j=>dividers.includes(j.edge)))
    if(p.fixed)shelves()
    if(g)step('Inserisci la schiena',`Prima di chiudere l’ultimo pannello, inserisci S1 nelle cave dei pannelli già accostati. Dimensioni L × H × s di ${dim(g.backW,g.backH,p.back)} mm. ${backSeats(g)} Gioco totale di ${fmt(g.play)} mm per dimensione. Verifica l’innesto sul quarto lato e il distacco di ${fmt(g.relief)} mm dai ripiani e dai divisori.`,['S1'])
  }
  function checkInteriors(){
    const recessed=m.parts.filter(o=>['shelf','divider'].includes(o.role)&&round(-o.xyz[2]-o.size[2])>0)
    if(recessed.length)step('Controlla i rientri dal fronte','Dal bordo anteriore della cassa alla costa del pezzo · '+
      recessed.map(o=>o.id+' a '+fmt(-o.xyz[2]-o.size[2])+' mm').join(' · ')+'.',recessed.map(o=>o.id))
    const partitions=m.parts.filter(o=>o.role==='partition')
    if(partitions.length)step('Prova i separatori verticali',partitions.map(o=>o.id+' · '+fmt(o.xyz[0]-m.openings[o.bay].x)+
      ' mm dalla sinistra del vano, profondità '+fmt(o.size[2])+' mm, rientro '+fmt(-o.xyz[2]-o.size[2])+' mm dal fronte.').join(' ')+
      ' Controlla i fissaggi e la chiusura delle ante. Con ripiani mobili verifica gli appoggi separatamente.',
      partitions.map(o=>o.id),joints(j=>partitions.some(o=>o.id===j.edge)))
  }
  if(p.fixed)checkInteriors()
  step('Controlla lo squadro',`Completa la prova a secco. Verifica l’allineamento dei fronti, le luci dei vani e le due diagonali del corpo senza zoccolo. Devono coincidere, con misura nominale di ${fmt(Math.round(Math.hypot(p.w,p.h-p.base)*10)/10)} mm su ${dim(p.w,p.h-p.base)} mm. Annota l’ordine di chiusura verificato.`,frame)
  if(p.estimate.sanding)steps.push({title:'Prepara le superfici',sanding:true,parts:[],links:[],
    text:'Dopo la prova a secco separa i pezzi. Controlla le superfici e completa la levigatura prevista per il materiale scelto. Conserva sigle e riferimenti degli incastri.'})
  step('Chiudi il corpo',`Ripeti la sequenza provata con il sistema di giunzione scelto. ${m.smart?'Riposiziona le schiene prima della chiusura. ':g||p.backMode==='dominoInner'?'Inserisci di nuovo S1 prima della chiusura. ':p.backMode==='dominoOuter'?'Accosta S1 dal retro a cassa in squadra. ':''}Controlla lo squadro e il corretto accostamento dei pannelli. ${dryFit(p)?'Monta a secco. Controlla l’accesso a ciascun serraggio e verifica le istruzioni della ferramenta.':'Per fissaggi ed eventuale incollaggio segui le indicazioni dei prodotti scelti.'}`,frame)
  if(p.back&&!g&&!rearJoints)step('Applica la schiena',`A corpo in squadra allinea S1 al retro, da B1 a C1. Controlla l’ingombro di ${dim(p.w,p.h-p.base,p.back)} mm e verifica nuovamente le diagonali prima del fissaggio. Il progetto non specifica il sistema di fissaggio.`,['S1'])
  if(base.length&&!rearJoints){
    const through=floorSides(p),supports=m.parts.filter(o=>o.support)
    const sides=through?'tra F1 e F2':'con Z3 a sinistra e Z4 a destra'
    const centers=supports.map(o=>o.id+' a '+fmt(round(o.xyz[0]+o.size[0]/2))+' mm')
    const joined=m.joints.some(j=>j.family==='plinth'&&j.face==='B1')
    const fastening=joined?' Verifica i DOMINO fra '+(p.plinth?.rails===1?'Z1':'Z1 e Z2')+' e la faccia inferiore di B1.':' Verifica l’appoggio e il fissaggio scelto.'
    const marks=centers.length?' Centri dei supporti interni dal lato esterno sinistro del mobile · '+centers.join(' · ')+'.':''
    step('Monta lo zoccolo',`${p.plinth?.rails===1?'Centra Z1':'Posiziona Z1 davanti e Z2 dietro'} ${sides}. ${plinthSummary(p)}${marks}${fastening}`,through?[...base,'F1','F2']:base,joints(j=>j.family==='plinth'))
  }
  if(m.mount){
    const wood=m.mount.mode==='cleat'
    const text=wood?'Abbina i biselli di L1 sul pensile e L2 a parete.':'Verifica le attaccaglie sui fianchi, gli eventuali scassi di S1 e la posizione del binario.'
    step('Controlla la sospensione',text+' Confronta la tavola di posa con le quote effettive. Portata, ancoraggi e idoneità della parete richiedono una verifica separata.',wood?ids('cleat'):['F1','F2',...ids('back')])
    steps.at(-1).mount=true
  }
  if(!p.fixed){shelves();checkInteriors()}
  for(const d of m.drawers){
    const concealed=p.bays[d.bay].drawers.concealed
    const detail=concealed?'Verifica gli scassi, i ganci e la quota del fondo rialzato con le guide a scomparsa.':'Verifica l’interasse dei fori delle guide laterali sulle sponde e nel vano.'
    const link=d.coveredBy?' Cassetto interno dietro '+d.coveredBy+'. Verifica la presa sul fronte '+d.inner+'.':
      d.coverCount?' Fissa il frontale alto '+d.face+' solo a questa cassa. Lascia '+fmt(d.innerGap)+' mm di gioco davanti agli interni. Apri prima il portante, poi un interno alla volta.':
      ' Abbina i pezzi della cassa al frontale '+d.face+'.'
    step('Cassetto '+d.code+' · '+(p.rows?bayTitle(p,d.bay):'vano '+(d.bay+1))+(d.space?' · '+spaceName(d.space,p.bays[d.bay].n):''),drawerAssembly(p.bays[d.bay].drawers)+' '+detail+link+' Controlla scorrimento, allineamento e fughe con la ferramenta scelta.',m.parts.filter(o=>o.drawer===d.code).map(o=>o.id))
  }
  if(p.sliding)step('Prova le ante scorrevoli',m.sliding.text+' '+trackAssembly(m.sliding)+' Prova le ante interne per prime, poi le esterne, i pattini, i fermi e il sistema antisgancio.',[...ids('track'),...doors])
  else if(doors.length){
    step('Allinea le ante',handSummary(m)+' Verifica cerniere e forature con la ferramenta scelta. Regola allineamento e apertura. '+frontSummary(p)+'.',doors)
  }
  for(const row of handleList(m))step('Monta le maniglie',row.name+' · '+row.ids.length+' pz. Controlla posizione e apertura sui frontali '+row.ids.join(', ')+'. '+handleNote,row.ids)
  step('Verifica finale',`Controlla l’ingombro L × H × P di ${dim(p.w,p.h,p.d)} mm, l’appoggio e la stabilità. ${doors.length?'Controlla la corsa di ogni anta. ':''}Verifica separatamente fissaggi, ancoraggi e portata prima dell’uso.`)
  return steps
}

// Prospetto frontale, con il retro in trasparenza. Per lo zoccolo
// la vista dall’alto mostra anche i supporti e i fianchi a pavimento.
export function assemblyView(p,m,parts,links=[],kits=[]){
  const base=parts.includes('Z1')
  const height=base?m.D:p.h,s=Math.min(490/p.w,264/height)
  const w=p.w*s,h=height*s
  const panels=m.parts.filter(o=>{
    if(base)return o.role==='base'||o.role==='side'&&floorSides(p)
    if(o.drawer)return o.role==='drawerFace'&&parts.includes(o.id)
    if(['cleat','door','back','rearDivider','rearShelf'].includes(o.role))return parts.includes(o.id)
    return o.role!=='base'||o.id==='Z1'
  })
  const priority=q=>q.role==='back'?-1:q.role==='door'?2:parts.includes(q.id)?1:0
  const shapes=panels.sort((a,b)=>priority(a)-priority(b)).map(({id,xyz:[x,y,z],size:[a,b,c]})=>{
    const X=x*s,Y=(base?m.D+z:height-y-b)*s,W=a*s,H=(base?c:b)*s
    const hot=parts.includes(id),label=hot&&Math.max(W,H)>id.length*10+6&&Math.min(W,H)>12&&id!=='S1'
    return `<rect x="${X}" y="${Y}" width="${W}" height="${H}" class="${hot?'hot':''}"/>${label?`<text transform="translate(${X+W/2} ${Y+H/2}) rotate(${W<H?-90:0})" dy=".35em" fill="#fff" font-size="12">${id}</text>`:''}`
  }).join('')
  const pegs=m.tenons.filter(o=>links.includes('G'+(o.joint+1))).map(o=>{
    const x=o.center[0]*s,y=(base?m.D+o.center[2]:height-o.center[1])*s
    const normal=base?2:1
    const width=Math.max(4,(o.axis===0?o.length:o.d)*s),high=Math.max(4,(o.axis===normal?o.length:o.d)*s)
    return '<g data-domino="'+o.id+'"><title>G'+(o.joint+1)+' · '+o.id+'</title><rect x="'+(x-width/2)+'" y="'+(y-high/2)+'" width="'+width+'" height="'+high+'" rx="1.2" style="fill:#f29e32;stroke:#532e04;stroke-width:.75"/></g>'
  }).join('')
  const marks=kits.map(k=>{
    const points=k.sides.map(([,cam])=>[cam.point[0]*s,(base?m.D+cam.point[2]:height-cam.point[1])*s])
    return '<g data-kit="'+k.id+'"><title>'+kitLabel(k)+'</title>'+points.map(([x,y])=>
      '<circle cx="'+x+'" cy="'+y+'" r="4.2" fill="#0ea5e9" stroke="#06334a" stroke-width="1.1"/>').join('')+'</g>'
  }).join('')
  return `<svg class="assembly" viewBox="0 0 580 324" role="img" aria-label="${base?'Zoccolo in pianta':'Prospetto'} · ${parts.join(', ')||'Mobile completo'}">
    <g transform="translate(${(580-w)/2} ${(320-h)/2})" text-anchor="middle">
    ${base?`<rect width="${w}" height="${h}" stroke-dasharray="5 4"/>`:''}${shapes}${pegs}${marks}
    <text x="${w/2}" y="${h+22}">${base?'Fronte · ':''}${fmt(p.w)} mm</text>
    <text transform="translate(-14 ${h/2}) rotate(-90)">${fmt(round(height))} mm</text></g></svg>`
}
