import {fmt,round} from './misure.js'
import {chf} from './shop-dati.js'
import {panelTrials,trialLabel} from './fissaggi.js'
import {design} from './mobile.js'
import {associate} from './shop-progetto.js'
import {faceLabel,drillFace} from './ferramenta.js'
import {readInserts,insertSpec,insertFaces,slotLimits,boreLimits} from './inserti.js'
import {pick,grid,row,check,num,button,bar,notice,toolDialog,applyButton,patch,join,press} from './strumenti-ui.js'

export function seatProject(p,a,seats){
  const existing=p.fittings?.find(r=>r.id===a.id&&r.target==='mobile')
  if(!seats.length){
    const q=structuredClone(p)
    for(const r of q.fittings||[])if(r.id===a.id&&r.target==='mobile')delete r.inserts
    return {q,count:existing?.qty||0,notes:[]}
  }
  const inserts=readInserts({...insertSpec(a),seats})
  const count=Math.max(existing?.qty||0,Math.ceil(seats.length/inserts.pack))
  const q=associate(p,a,count)
  q.fittings.at(-1).inserts=inserts
  const model=design(q)
  if(model.hardwareIssues.length)throw Error(model.hardwareIssues.slice(0,3).join(' '))
  return {q,count,notes:model.hardwareWarnings}
}

function diagram(o,seat,seats){
  const {w,h,reverse}=drillFace(o,seat.side),s=Math.min(630/w,153/h)
  const W=w*s,H=h*s,x=u=>s*(reverse?w-u:u),y=v=>s*(h-v)
  const marks=join(seats,(point,i)=>{
    if(point.part!==o.id||point.side!==seat.side)return ''
    const X=x(point.u),Y=y(point.v),r=Math.max(3,s*(point.flare||point.d)/2)
    return `<g><circle cx="${X}" cy="${Y}" r="${r}" fill="${seat===point?'#00725f':'#b7d7ce'}" stroke="#144138"/>
      <text x="${X}" y="${Y-(Y<17?-r-11:r+4)}">${i+1}</text></g>`
  })
  return `<svg class="ix-map" style="cursor:crosshair;max-height:210px" viewBox="-28 -23 ${W+56} ${H+51}" data-scale="${s}" role="img" aria-label="Pannello e centri. Definisci le coordinate con i campi U e V.">
    <rect width="${W}" height="${H}" fill="#fff" stroke="#253830"/>
    <g fill="#2f4942" text-anchor="middle" font-size="12"><text x="${W/2}" y="-7">${fmt(w)} mm</text>
      <text transform="translate(-9 ${H/2}) rotate(-90)">${fmt(h)} mm</text>
      <circle cx="${x(0)}" cy="${H}" r="3"/><text x="${x(0)}" y="${H+16}">0</text>
      <text x="${W/2}" y="${H+16}">${reverse?'← U':'U →'}</text>${marks}</g></svg>`
}
export function seatDialog(api,a){
  const source=api.state(),kitchen=api.activeKitchen?.()
  const destinations=[{q:source.p,model:source.m,id:'Mobile'},...kitchen?.units||[]]
  const datasets=new Map(),spec=insertSpec(a)
  let dest=0,index=0,copy={amount:2,gap:32,along:'u'}
  function initial(part){
    const side=insertFaces(part)[0],{w,h}=drillFace(part,side)
    return {part:part.id,side,u:round(w/2),v:round(h/2),d:spec.min===spec.max?spec.min:0,depth:spec.limit,
      ...(spec.pilot?{wood:''}:{}),...(spec.countersink?{flare:0}:{})}
  }
  function draw(){
    const {q,model}=destinations[dest]
    const panels=model.parts.filter(o=>insertFaces(o).length)
    const current=q.fittings?.find(f=>f.id===a.id&&f.target==='mobile')
    if(!datasets.has(dest))datasets.set(dest,structuredClone(current?.inserts?.seats||(panels.length?[initial(panels[0])]:[])))
    const seats=datasets.get(dest),slot=seats[index]
    const piece=panels.find(o=>o.id===slot?.part)
    const sides=piece?insertFaces(piece):[]
    const side=slot&&sides.includes(slot.side)?slot.side:''
    const horizontal=side==='under'||side==='upper'
    const labels=horizontal?['U da sinistra','V dal fronte']:side==='inside'?['U da cerniere','V dal basso']:side==='innerFace'?['U da sinistra','V dal basso']:['U dal fronte','V dal basso']
    const options=panels.map(o=>[o.id,o.id+' · '+o.name+' · '+fmt(o.t)+' mm'])
    const head=pick('dest','Destinazione',dest,destinations.map((u,i)=>[i,u.id+' · '+u.q.name]))+
      notice([a.name,spec.thread,slotLimits(spec)].join(' · '))+row(join(seats,(v,i)=>press('point-'+i,(i+1)+' · '+v.part,i===index))+
        (panels.length?button('add','Nuova sede'):'')+(slot?button('remove','Rimuovi sede','link'):''))
    const fields=slot?grid(pick('part','Pannello',slot.part,piece?options:[['','Seleziona il pannello'],...options])+
      pick('side','Faccia di ingresso',side,sides.map(s=>[s,faceLabel[s]])),2)+
      '<div data-map></div>'+
      (spec.pilot||spec.countersink?grid((spec.pilot?pick('wood','Supporto della sede',slot.wood,[['','Scegli il supporto'],['hard','Legno duro'],['soft','Legno tenero'],['custom','Pannello o altro · da prova']]):'')+
        (spec.countersink?num('flare','Ø svasatura 90°',slot.flare):''),2):'')+
      grid(num('u',labels[0],slot.u)+num('v',labels[1],slot.v)+num('d','Ø preforo',slot.d)+num('depth','Profondità',slot.depth),4)+
      '<details><summary>Ripeti in linea</summary>'+grid(num('amount','Totale inclusa la prima',copy.amount,'pz')+num('gap','Interasse con segno',copy.gap)+
        pick('along','Direzione',copy.along,[['u','U'],['v','V']]))+button('repeat','Aggiungi le altre sedi')+'</details>':''
    const html=head+fields+'<div data-status aria-live="polite"></div>'+
      (slot?check('verify','Ho verificato preforo, residuo della punta e materiale sulla scheda e su uno scarto.',false):notice('Il progetto conserva le confezioni acquistate. Le sedi di questa bussola saranno rimosse.'))+
      bar(button('cancel','Annulla')+applyButton(slot?'Applica al pannello':'Salva senza sedi'))
    const form=toolDialog(api,'Sedi per inserti · '+spec.thread,'ixInsert',html,(cmd,el)=>{
      if(cmd==='cancel'){document.getElementById('dialog').close();return}
      if(cmd==='save'){
        const result=seatProject(q,a,seats)
        if(slot&&!form.elements.verify.checked)throw Error('Verifica i dati della sede e conferma il controllo.')
        if(dest)api.saveUnit(dest-1,result.q)
        else if(!api.update(result.q))return
        document.getElementById('dialog').close()
        api.notify(!seats.length?'Sedi rimosse.':(seats.length===1?'Sede aggiornata':seats.length+' sedi aggiornate')+' nel modello e nelle tavole.')
        return
      }
      if(cmd==='change'){
        if(el.name==='dest'){dest=+el.value;index=0;draw();return}
        if(el.name==='verify')return
        if(['gap','amount','along'].includes(el.name)){patch(copy,el);return}
        if(el.name==='part'){
          const panel=panels.find(o=>o.id===el.value)
          if(!panel)throw Error('Indica il pannello di destinazione.')
          seats[index]={...initial(panel),d:spec.pilot?0:slot.d,depth:slot.depth};draw();return
        }
        patch(slot,el)
        if(el.name==='side'){draw();return}
        if(el.name==='wood'){slot.d=0;form.elements.d.value='0'}
        form.elements.verify.checked=false
        preview();return
      }
      if(cmd==='add'){
        if(seats.length>=120)throw Error('Limite di 120 sedi per articolo.')
        seats.push(initial(piece||panels[0]));index=seats.length-1
      }
      if(cmd==='remove'){seats.splice(index,1);index=Math.max(0,Math.min(index,seats.length-1))}
      if(cmd==='repeat'){
        if(!Number.isInteger(copy.amount)||copy.amount<2||copy.amount+seats.length-1>120||!copy.gap)throw Error('Controlla il numero di sedi e l’interasse. Sono ammesse al massimo 120 sedi.')
        const more=Array.from({length:copy.amount-1},(_,i)=>({...slot,[copy.along]:round(slot[copy.along]+(i+1)*copy.gap)}))
        seatProject(q,a,[...seats,...more])
        seats.push(...more)
      }
      if(cmd.startsWith('point-'))index=Number(cmd.slice(6))
      draw()
    })
    function preview(){
      const status=form.querySelector('[data-status]')
      if(piece&&side){
        const map=form.querySelector('[data-map]'),info=drillFace(piece,side)
        const [lo,hi]=boreLimits(spec,slot.wood)
        const tip=slot.wood==='custom'?'Nessuna equivalenza automatica fra legno massello e pannello. Indica il preforo verificato sulla scheda e su un campione.':
          !slot.wood?'':'Preforo indicativo per legno '+(slot.wood==='soft'?'tenero da Ø ':'duro Ø ')+fmt(lo)+(hi?'–'+fmt(hi):'')+' mm. Seleziona la punta dopo la prova.'
        const trials=panelTrials(a,'',piece.t)
        const refs=trials.length?notice('Prove del produttore a questo spessore · '+trials.map(trialLabel).join(' / ')+'. Conferma il supporto effettivo e la dima. Le prove non modificano il preforo.',trials.some(t=>t.different||t.blind===false)):''
        map.innerHTML=diagram(piece,slot,seats)+(tip?notice(tip):'')+refs+notice('Scegli il centro nella vista della faccia o modifica U e V. Spessore '+fmt(piece.t)+' mm · residuo nominale '+fmt(piece.t-slot.depth)+' mm.')
        const svg=map.firstElementChild
        svg.onclick=e=>{
          const v=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse()),s=+svg.dataset.scale
          if(v.x<0||v.y<0||v.x/s>info.w||v.y/s>info.h)return
          slot.u=Math.round(info.reverse?info.w-v.x/s:v.x/s);slot.v=Math.round(info.h-v.y/s)
          form.elements.u.value=fmt(slot.u);form.elements.v.value=fmt(slot.v)
          form.elements.verify.checked=false;preview()
        }
      }
      try{
        const test=seatProject(q,a,seats)
        status.innerHTML=notice((seats.length===1?'1 sede':seats.length+' sedi')+' · '+test.count+' × '+a.unit+' · '+chf(a.cost==null?null:test.count*a.cost))+
          join(test.notes,t=>notice(t,true))
      }catch(e){status.innerHTML=notice(e.message,true)}
    }
    preview()
  }
  draw()
}
