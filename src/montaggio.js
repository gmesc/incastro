import {fmt,round} from './misure.js'
import {bottomMount,floorSides} from './mobile.js'
import {frontSummary} from './posa.js'

const dim=(...values)=>values.map(fmt).join(' × ')

// Le prove dei sottogruppi si fanno separatamente. Con innesti su assi
// diversi l'ordine di chiusura va verificato prima del montaggio definitivo.
export function montaggio(p,m){
  const steps=[]
  const ids=role=>m.parts.filter(q=>q.role===role).map(q=>q.id)
  const dividers=ids('divider'),doors=ids('door'),base=ids('base')
  const walls=['F1',...dividers,'F2'],frame=[...walls,'B1','C1']
  const g=m.groove
  const joints=filter=>m.joints.flatMap((j,i)=>filter(j)?['G'+(i+1)]:[])
  const step=(title,text,parts=[],links=[])=>steps.push({title,text,parts,links})
  step('Prepara i pezzi',`Controlla i ${m.parts.length} pannelli e i riferimenti di fronte, alto e sinistra guardando il mobile dal davanti. ${m.tenons.length?'Raggruppa i '+m.tenons.length+' tasselli per misura e abbina le sigle G sui due pezzi di ogni giunto.':'Definisci prima le unioni tra pannelli. Il progetto non prevede lavorazioni DOMINO.'} Esegui le prove a secco per gruppi, lasciando liberi gli innesti perpendicolari.`)
  const fit=mode=>mode==='cover'?'copre i fianchi':'entra tra i fianchi'
  step('Orienta il corpo',`Disponi F1 a sinistra e F2 a destra. Il fondo B1 ${fit(bottomMount(p))} e il cielo C1 ${fit(p.topFit)}. ${g?'Rivolgi tutte le cave verso l’interno, a '+fmt(g.offset)+' mm dal retro. ':''}Controlla la profondità del corpo di ${fmt(m.D)} mm.`,['F1','F2','B1','C1'],joints(j=>[j.edge,j.face].some(id=>['F1','F2'].includes(id))&&[j.edge,j.face].some(id=>['B1','C1'].includes(id))))
  if(dividers.length)step('Prova i divisori',`Accosta i divisori a B1 e C1, a filo del fronte. Misura dal lato esterno sinistro del mobile alla faccia sinistra di ciascun divisorio. ${dividers.map((id,i)=>id+' a '+fmt(m.openings[i+1].x-p.t)+' mm').join(' · ')}. Le luci da sinistra sono ${m.openings.map(o=>fmt(o.width)).join(' / ')} mm.`,dividers,joints(j=>dividers.includes(j.edge)))
  function shelves(){
    m.openings.forEach(({ys,width},i)=>{
      if(!ys.length)return
      const panels=ys.map((_,k)=>'R'+(i+1)+'.'+(k+1))
      const place=p.fixed?'Prova gli accoppiamenti tra':'Monta i reggipiani scelti e posa i ripiani con 1 mm di gioco per lato tra'
      step(`${p.fixed?'Prova':'Monta'} i ripiani · vano ${i+1}`,`${place} ${walls[i]} e ${walls[i+1]} (luce ${fmt(width)} mm). Controlla gli arretramenti dei ripiani sul disegno del vano. Misura dalla faccia superiore di B1 al lato inferiore di ogni ripiano. ${panels.map((id,k)=>id+' a '+fmt(ys[k])+' mm').join(' · ')}.${p.fixed?'':' Le forature dipendono dai reggipiani e vanno definite a parte.'}`,panels,joints(j=>panels.includes(j.edge)))
    })
  }
  if(p.fixed)shelves()
  if(g)step('Inserisci la schiena',`Prima di chiudere l’ultimo pannello, inserisci S1 nelle cave dei pannelli già accostati. Dimensioni L × H × s di ${dim(g.backW,g.backH,p.back)} mm. Centra la schiena con ${fmt(g.play)} mm di gioco totale su ciascuna dimensione. Verifica l’innesto sul quarto lato e il distacco di ${fmt(g.relief)} mm dai ripiani e dai divisori.`,['S1'])
  step('Controlla lo squadro',`Completa la prova a secco. Verifica l’allineamento dei fronti, le luci dei vani e le due diagonali del corpo senza zoccolo. Devono coincidere, con misura nominale di ${fmt(Math.round(Math.hypot(p.w,p.h-p.base)*10)/10)} mm su ${dim(p.w,p.h-p.base)} mm. Annota l’ordine di chiusura verificato.`,frame)
  if(p.estimate.sanding)steps.push({title:'Prepara le superfici',sanding:true,parts:[],links:[],
    text:'Dopo la prova a secco separa i pezzi. Controlla le superfici e completa la levigatura prevista per il materiale scelto. Conserva sigle e riferimenti degli incastri.'})
  step('Chiudi il corpo',`Ripeti la sequenza provata con il sistema di giunzione scelto. ${g?'Inserisci di nuovo S1 prima della chiusura. ':''}Controlla lo squadro e il corretto accostamento dei pannelli. Per fissaggi ed eventuale incollaggio segui le indicazioni dei prodotti scelti.`,frame)
  if(p.back&&!g)step('Applica la schiena',`A corpo in squadra allinea S1 al retro, da B1 a C1. Controlla l’ingombro di ${dim(p.w,p.h-p.base,p.back)} mm e verifica nuovamente le diagonali prima del fissaggio. Il progetto non specifica il sistema di fissaggio.`,['S1'])
  if(base.length){
    const through=floorSides(p),supports=m.parts.filter(o=>o.support)
    const sides=through?'tra F1 e F2, prolungati fino al pavimento':'con Z3 a sinistra e Z4 a destra, arretrati di 20 mm dai lati'
    const centers=supports.map(o=>o.id+' a '+fmt(round(o.xyz[0]+o.size[0]/2))+' mm')
    const marks=centers.length?' Centri dei supporti interni dal lato esterno sinistro del mobile · '+centers.join(' · ')+'.':''
    step('Monta lo zoccolo',`Posiziona Z1 davanti e Z2 dietro ${sides}. Altezza ${fmt(p.base)} mm, rientro di 40 mm dal fronte e di 20 mm dal retro del corpo.${marks} Verifica l’appoggio e il fissaggio scelto.`,through?[...base,'F1','F2']:base)
  }
  if(m.mount){
    const wood=m.mount.mode==='cleat'
    const text=wood?'Abbina i biselli di L1 sul pensile e L2 a parete.':'Verifica le attaccaglie sui fianchi, gli eventuali scassi di S1 e la posizione del binario.'
    step('Controlla la sospensione',text+' Confronta la tavola di posa con le quote effettive. Portata, ancoraggi e idoneità della parete richiedono una verifica separata.',wood?ids('cleat'):['F1','F2',...ids('back')])
    steps.at(-1).mount=true
  }
  if(!p.fixed)shelves()
  for(const d of m.drawers){
    const concealed=p.bays[d.bay].drawers.concealed
    const detail=concealed?'Verifica gli scassi, i ganci e la quota del fondo rialzato con le guide a scomparsa.':'Verifica l’interasse dei fori delle guide laterali sulle sponde e nel vano.'
    step('Cassetto '+d.code+' · vano '+(d.bay+1),detail+' Abbina i pezzi della cassa al frontale '+d.face+'. Controlla scorrimento, allineamento e fughe con la ferramenta scelta.',m.parts.filter(o=>o.drawer===d.code).map(o=>o.id))
  }
  if(doors.length)step('Allinea le ante',`Abbina le ante ai vani da sinistra a destra. Verifica cerniere e forature con la ferramenta scelta. Regola allineamento e apertura. ${frontSummary(p)}.`,doors)
  step('Verifica finale',`Controlla l’ingombro L × H × P di ${dim(p.w,p.h,p.d)} mm, l’appoggio e la stabilità. ${doors.length?'Controlla la corsa di ogni anta. ':''}Verifica separatamente fissaggi, ancoraggi e portata prima dell’uso.`)
  return steps
}

// Prospetto frontale, con il retro in trasparenza. Per lo zoccolo
// la vista dall’alto mostra anche i supporti e i fianchi a pavimento.
export function assemblyView(p,m,parts){
  const base=parts.includes('Z1')
  const height=base?m.D:p.h,s=Math.min(490/p.w,264/height)
  const w=p.w*s,h=height*s
  const panels=m.parts.filter(o=>{
    if(base)return o.role==='base'||o.role==='side'&&floorSides(p)
    if(o.drawer)return o.role==='drawerFace'&&parts.includes(o.id)
    if(['cleat','door','back'].includes(o.role))return parts.includes(o.id)
    return o.role!=='base'||o.id==='Z1'
  })
  const priority=q=>q.role==='back'?-1:q.role==='door'?2:parts.includes(q.id)?1:0
  const shapes=panels.sort((a,b)=>priority(a)-priority(b)).map(({id,xyz:[x,y,z],size:[a,b,c]})=>{
    const X=x*s,Y=(base?m.D+z:height-y-b)*s,W=a*s,H=(base?c:b)*s
    const hot=parts.includes(id),label=hot&&Math.max(W,H)>id.length*10+6&&Math.min(W,H)>12&&id!=='S1'
    return `<rect x="${X}" y="${Y}" width="${W}" height="${H}" class="${hot?'hot':''}"/>${label?`<text transform="translate(${X+W/2} ${Y+H/2}) rotate(${W<H?-90:0})" dy=".35em" fill="#fff" font-size="12">${id}</text>`:''}`
  }).join('')
  return `<svg class="assembly" viewBox="0 0 580 324" role="img" aria-label="${base?'Zoccolo in pianta':'Prospetto'} · ${parts.join(', ')||'Mobile completo'}">
    <g transform="translate(${(580-w)/2} ${(320-h)/2})" text-anchor="middle">
    ${base?`<rect width="${w}" height="${h}" stroke-dasharray="5 4"/>`:''}${shapes}
    <text x="${w/2}" y="${h+22}">${base?'Fronte · ':''}${fmt(p.w)} mm</text>
    <text transform="translate(-14 ${h/2}) rotate(-90)">${fmt(round(height))} mm</text></g></svg>`
}
