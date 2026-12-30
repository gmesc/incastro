import {readKitchen,assemble,isWall,moduleCode,followStack,configure} from './cucina.js'
import {mats,fmt,round,widthsOf} from './mobile.js'
import {palette} from './finiture.js'
import {coverAlign,coverSplit} from './zoccolo-comune.js'
import {joinStructure} from './struttura-comune.js'
import {plinthDefaults,plinthDimensions,railFixings} from './rinforzi.js'
import {edgeNames,coverNames,defaultCover,defaultIsland,levelNames,modulePositions,underTop,footprint,resizeLinked,seatLabel,seatExtension,readIsland} from './composizione.js'
import {axon,planView,sharedSummary,coverDetail} from './viste-composizione.js'
import {patterns,makePattern} from './modelli-modulari.js'
import {fuseModules,neighbours} from './fusione.js'
import {esc} from './shop-dati.js'
import {join,toolDialog,num,button,press,grid,bar,row,notice,pick,table,patch,applyButton,check} from './strumenti-ui.js'

const materials=Object.entries(mats).map(([k,v])=>[k,v[0]])
const dims=(...a)=>a.map(fmt).join(' × ')+' mm'
const cancel=()=>button('cancel','Annulla')
const stats=r=>dims(r.view.w,r.view.h,r.view.d)+' · '+r.model.parts.length+' pannelli'
const notes=r=>r.conflicts.map(q=>notice(q,true)).join('')+
  (r.layout.unplaced.length?notice('Pezzi fuori formato · '+r.layout.unplaced.join(', ')+'. Rivedi misure o foglio.',true):'')+
  r.model.fitIssues.map(q=>notice(q,true)).join('')
const commonRows=items=>table(['Codice','Pezzo','Taglio A × B × s','Quota sotto'],items.map(o=>[o.id,o.name,dims(o.a,o.b,o.t),fmt(o.xyz[1])]))
const preview=(form,build)=>{
  const container=form.querySelector('[data-preview]')
  try{container.innerHTML=build()}catch(e){container.innerHTML=notice(e.message,true)}
}
export function patternDialog(api,current,file,save){
  let category='Isole',id='tavola',back=false
  const cache=new Map()
  function example(key){
    if(cache.has(key))return cache.get(key)
    const project=makePattern(key,current),r=assemble(project)
    const entry={project,r}
    cache.set(key,entry)
    return entry
  }
  const categories=[...new Set(patterns.map(q=>q.category))]
  function draw(){
    const {project,r}=example(id)
    const m=patterns.find(a=>a.id===id)
    const list=patterns.filter(v=>v.category===category)
    const html=row(join(categories,c=>press('cat-'+c,c,c===category)))+
      '<div class="im-layout"><div class="im-picker">'+join(list,o=>{
        const result=example(o.id).r
        return `<button type="button" class="im-choice" data-ix="pat-${o.id}" aria-pressed="${o.id===id}">${axon(result)}<span><b>${esc(o.name)}</b><small>${result.units.length} moduli · ${fmt(result.view.w)} mm</small></span></button>`
      })+'</div><div class="im-detail">'+
      row('<h3>'+esc(m.name)+'</h3>'+button('turn',back?'Mostra fronte':'Mostra retro','link'))+
      '<div class="im-main">'+axon(r,back)+'</div><b>'+stats(r)+'</b>'+
      '<p>'+esc(m.detail)+'</p>'+
      (r.common.length?notice(sharedSummary(r)):'')+
      notes(r)+
      '<div class="im-extract">'+pick('unit','Preleva un solo modulo',0,r.units.map(u=>[u.index,u.id+' · '+u.q.name+' · '+fmt(u.q.w)+' mm']))+
      button('one','Aggiungi modulo')+'</div>'+
      notice('Aggiungi alla composizione «'+file.name+'» oppure utilizza l’intero modello. Puoi annullare dalla cronologia.')+
      '</div></div>'+bar(cancel()+button('append','Aggiungi tutti i moduli')+applyButton('Usa come nuova composizione'))
    const form=toolDialog(api,'Composizioni modulari','ixPatterns',html,(cmd,el)=>{
      if(cmd==='cancel'){api.close();return}
      if(cmd==='save'){save(project,0);return}
      if(cmd==='one'||cmd==='append'){
        const next=structuredClone(file),index=next.modules.length
        const list=cmd==='one'?[project.modules[Number(form.elements.unit.value)]]:project.modules
        for(const original of list){
          const entry=structuredClone(original)
          if(cmd==='one'){entry.space=0;delete entry.rise}
          next.modules.push(entry)
        }
        save(next,index);return
      }
      if(cmd==='turn'){back=!back;draw();return}
      if(cmd.startsWith('cat-')){category=cmd.slice(4);id=patterns.find(o=>o.category===category).id}
      else if(cmd.startsWith('pat-'))id=cmd.slice(4)
      else return
      back=false;draw()
    },{cls:'ix-wide'})
  }
  draw()
}
export function unifiedDialog(api,file,result,index,save){
  let proposal
  const form=toolDialog(api,'Fondi la struttura','ixUnify',
    notice('I moduli restano modificabili. Divido lo spessore recuperato fra i vani e tengo fermi i bordi esterni. Il cielo e il fondo terminano tra le sponde.')+
    check('adjust','Adatta le cave delle schiene se interferiscono con le mortase',true)+
    '<div data-preview aria-live="polite"></div>'+bar(cancel()+applyButton('Condividi pannelli')),(cmd,el)=>{
      if(cmd==='cancel'){api.close();return}
      if(cmd==='change'){live(el.checked);return}
      if(cmd==='save'&&proposal){save(proposal.file,index);api.close()}
    })
  function live(adjust){
    const confirm=form.querySelector('button[type=submit]')
    confirm.disabled=true
    proposal=null
    preview(form,()=>{
      const next=joinStructure(file,adjust),r=next.result
      const missing=r.model.connectors?.missing.length||0
      const html='<div class="im-pair"><div>'+axon(result)+'<b>Prima · '+result.model.parts.length+' pezzi</b></div><div>'+axon(r)+'<b>Dopo · '+r.model.parts.length+' pezzi</b></div></div>'+
        notice(dims(r.view.w,r.view.h,r.view.d)+' · '+r.units.length+' moduli')+
        commonRows(r.shared)+next.notes.map(t=>notice(t)).join('')+notes(r)+
        (missing?notice(missing+' giunti da verificare. '+r.model.connectors.missing[0].reason,true):'')+
        r.issues.slice(0,2).map(t=>notice(t,true)).join('')+r.model.hardwareIssues.slice(0,2).map(t=>notice(t,true)).join('')
      proposal=next
      confirm.disabled=!!r.conflicts.length
      return html
    })
  }
  live(true)
}

export function fusionDialog(api,file,result,index,save){
  const choices=neighbours(file,index),current=result.units[index]
  let other=choices[0]
  const description='La fusione conserva l’ingombro e ricostruisce fondo, cielo, schiena, divisorio e, se presente, zoccolo. La luce recuperata si divide fra i due vani al giunto.'
  function draw(){
    const html=(!file.sharedPanels?button('unify','Condividi pannelli e mantieni i moduli'):'')+notice(description)+(!choices.length?notice('Nessun vicino a contatto. Avvicina due casse nella stessa fila e porta a zero lo spazio tra loro.',true):
      pick('other','Unisci '+current.id+' con',other,choices.map(i=>[i,moduleCode(i)+' · '+file.modules[i].q.name]))+
      '<div data-preview></div>')+
      bar(cancel()+(choices.length?applyButton('Fondi in una cassa'):''))
    const form=toolDialog(api,'Fondi due moduli','ixJoin',html,(cmd,el)=>{
      if(cmd==='cancel'){api.close();return}
      if(cmd==='unify'){unifiedDialog(api,file,result,index,save);return}
      if(cmd==='change'){other=Number(el.value);live();return}
      if(cmd==='save'){const r=fuseModules(file,index,other);save(r.file,r.index);api.close()}
    })
    function live(){
      if(!choices.length)return
      preview(form,()=>{
        const r=fuseModules(file,index,other),q=r.unit.q
        const before=current.model.parts.length+result.units[other].model.parts.length
        return '<div class="im-pair"><div>'+axon(result)+'<b>Prima · '+before+' pannelli</b></div><div>'+axon(r.result)+'<b>Dopo · '+r.unit.model.parts.length+' pannelli</b></div></div>'+
          notice(dims(q.w,q.h,q.d)+' · '+q.bays.length+' vani · luci '+widthsOf(q).map(fmt).join(' / ')+' mm')+notes(r.result)+
          notice('Verifica la nuova ferramenta e la sequenza di taglio. Annulla per ripristinare i due moduli.')
      })
    }
    live()
  }
  draw()
}
export function coverDialog(api,file,result,index,save){
  const options=structuredClone(file.cover||defaultCover(file.island?'all':'front'))
  const colours=palette.map(([name,hex])=>[hex,hex?name:'Come il materiale'])
  const fronts=[...new Set(result.units.flatMap(u=>u.model.parts.filter(o=>o.tint&&['drawerFace','door'].includes(o.role)).map(o=>o.tint)))]
  for(const hex of fronts)if(!colours.some(c=>c[0]===hex))colours.push([hex,'Frontali · '+hex.toUpperCase()])
  if(!colours.some(c=>c[0]===options.tint))colours.push([options.tint,'Attuale · '+options.tint.toUpperCase()])
  const bases=result.units.filter(u=>u.q.base&&!u.y&&!u.wall&&!u.q.family&&u.q.builtin?.kind!=='dishwasher')
  const seed=(bases.find(u=>u.index===index)||bases[0])?.q
  if(!seed)throw Error('Imposta prima lo zoccolo in almeno un modulo a terra.')
  const z=seed.plinth||plinthDefaults()
  const state={sync:false,height:seed.base,floor:!!seed.floorSides,settings:{...z,...plinthDimensions(seed),floorJoint:z.floorJoint||'sides'}}
  const wash=file.modules.some(o=>o.q.builtin?.kind==='dishwasher')
  const floor=()=>state.sync?state.floor:bases.some(u=>u.q.floorSides)
  options.align??=floor()&&options.mode==='none'?'flush':'frame'
  options.split??='single'
  const locked=!!file.island?.finishedHeight
  function proposed(){
    let f=structuredClone(file)
    if(options.mode==='none')delete f.cover
    else f.cover={...options}
    if(state.sync){
      for(const {index:i} of bases){
        const a=f.modules[i],q=a.q.plinth||plinthDefaults()
        const plinth={...q,mode:'inset',rails:+state.settings.rails,
          ...Object.fromEntries(['front','rear','left','right'].map(k=>[k,state.settings[k]]))}
        if(state.floor)plinth.floorJoint=state.settings.floorJoint
        f.modules[i]=configure(a,{plinth,base:locked?a.q.base:state.height,floorSides:state.floor},'shell')
      }
      for(const {index:i} of bases)f=followStack(f,result,i)
    }
    return readKitchen(f)
  }
  function draw(){
    const enabled=options.mode!=='none'
    if(floor()&&enabled)options.mode='front'
    const flush=enabled&&options.align==='flush'
    const html='<h3>1 · Zoccolo</h3>'+
      check('sync','Usa lo stesso zoccolo per le basi a terra',state.sync)+
      (state.sync?grid((locked?'':num('height','Altezza',state.height))+
        pick('settings.rails','Traverse',state.settings.rails,[[1,'Una centrale'],[2,'Due'],[3,'Tre'],[4,'Quattro'],[5,'Cinque'],[6,'Sei']])+
        check('floor','Sponde fino a terra',state.floor)+
        (state.floor?pick('settings.floorJoint','Fissaggio traverse',state.settings.floorJoint,railFixings):''))+
        grid((flush?notice('Rientro frontale automatico'):num('settings.front','Rientro frontale',state.settings.front))+
          num('settings.rear','Rientro retro',state.settings.rear)+
          (floor()?'':num('settings.left','Sinistra',state.settings.left)+num('settings.right','Destra',state.settings.right)))+
        notice(locked?'Altezza vincolata al piano.':'L’altezza delle casse resta invariata. I moduli appoggiati seguono la base.'):
        notice(bases.map(b=>b.id+' · '+fmt(b.q.base)+' mm').join('   /   ')))+
      '<h3>2 · Coprizoccolo</h3>'+grid(pick('mode','Fasce',options.mode,Object.entries(coverNames).filter(([k])=>!floor()||k==='none'||k==='front'))+
        (enabled?pick('align','Posa',options.align,Object.entries(coverAlign))+
          (floor()?pick('split','Tra le sponde',options.split,Object.entries(coverSplit)):''):''))+
      (enabled?grid(num('t','Spessore',options.t)+num('clear','Luce dal pavimento',options.clear)+pick('mat','Materiale',options.mat,materials))+
        row(pick('tint','Tinta uniforme',options.tint,colours))+
        (wash?'<h3>Rientro sotto la lavastoviglie</h3>'+grid(num('toe','Profondità libera',options.toe)+num('toeH','Altezza libera',options.toeH),2)+notice('Riporta le due quote del costruttore. Controlla la corsa dello sportello e la ventilazione.'):'')+
        (floor()?notice('Con sponde fino a terra la fascia è solo frontale. Le sponde esterne restano intere.'):''):'')+
      '<div data-preview aria-live="polite"></div>'+bar(cancel()+applyButton('Applica alla composizione'))
    const form=toolDialog(api,'Zoccolo e coprizoccolo','ixCover',html,(cmd,el)=>{
      if(cmd==='cancel'){api.close();return}
      if(cmd==='save'){save(proposed());api.close();return}
      if(cmd!=='change')return
      patch(Object.hasOwn(state,el.name.split('.')[0])?state:options,el)
      if(['sync','mode','floor','align'].includes(el.name)){draw();return}
      live()
    },{liveNumbers:true})
    function live(){
      const confirm=form.querySelector('button[type=submit]')
      confirm.disabled=true
      preview(form,()=>{
        const r=assemble(proposed()),first=r.covers[0]
        const fronts=r.covers.filter(o=>o.kind==='P'&&o.id!==(options.mode==='all'?'CZ4':''))
        const tone=options.tint||mats[options.mat][1]
        const inset=first?round(-first.xyz[2]-first.t):0
        const msg=first?'<div class="im-tone"><i aria-hidden="true" style="background:'+tone+'"></i>'+esc(mats[options.mat][0])+' · '+esc(colours.find(c=>c[0]===options.tint)[1])+'</div>'+
          notice('Fronte '+fronts.map(o=>fmt(o.a)).join(' + ')+' mm · '+(flush?'telaio arretrato di '+fmt(first.t)+' mm':(inset<0?'sporgenza ':'rientro ')+fmt(Math.abs(inset))+' mm')):''
        const html=msg+coverDetail(r)+planView(r,true)+(first?commonRows(r.covers):'')+notes(r)+
          r.model.fitNotes.filter(s=>/CZ1|Coprizoccolo|Fascia esterna/.test(s)).map(q=>notice(q)).join('')+
          (r.model.connectors?.missing.length?notice(r.model.connectors.missing.length+' giunti da verificare. '+r.model.connectors.missing[0].reason,true):'')
        confirm.disabled=!!r.conflicts.length
        return html+r.issues.slice(0,2).map(t=>notice(t,true)).join('')
      })
    }
    live()
  }
  draw()
}

export function islandDialog(api,file,save){
  const top=file.tops?.[0],bed=footprint(modulePositions(file,isWall))
  const s=structuredClone(file.island||defaultIsland())
  if(top&&!file.island)Object.assign(s,{left:0,back:0,front:Math.max(0,round(top.d-bed.d)),right:Math.max(0,round(top.w-bed.w))})
  const data={t:top?.t||36,mat:top?.mat||'rovere',gap:file.jointGap||0}
  const finished=()=>s.finishedHeight??round(bed.h+data.t)
  const length=()=>round(bed.w+s.left+s.right),depth=()=>round(bed.d+s.front+s.back)
  const haveRear=file.modules.some(u=>u.side==='rear')
  const currentBed=()=>footprint(modulePositions({...file,jointGap:data.gap},isWall))
  const fromMeasures=()=>({w:length(),d:round(depth()+currentBed().d-bed.d)})
  let goal=0,feedback=''
  function target(){
    if(goal)return goal
    try{
      const {seats}=assemble(build())
      return seats.count||Math.max(1,Math.floor(seats.span/s.pitch))
    }catch{return 1}
  }
  function build(){
    const settings=readIsland(s)
    const f=resizeLinked({...file,jointGap:data.gap},settings,data.t,data.mat,isWall)
    return readKitchen(f)
  }
  function draw(){
    const barLevel=s.level==='bar',raised=s.level!=='none'
    const m=fromMeasures()
    const html='<div class="im-island"><div class="im-controls"><h3>Piano principale · PT1</h3>'+
      grid(num('totalW','Lunghezza finita',m.w)+num('totalD','Profondità finita',m.d)+num('t','Spessore piano',data.t)+pick('mat','Materiale',data.mat,materials),4)+
      row(check('lockHeight','Mantieni la quota finita di PT1',s.finishedHeight!==undefined)+
        (s.finishedHeight!==undefined?num('finishedHeight','Da terra al sopra piano',s.finishedHeight):''))+
      (s.finishedHeight!==undefined?notice('Tutte le basi a terra sotto PT1 si allineano alla quota scelta. Lo spessore del piano e lo zoccolo determinano l’altezza di ciascuna cassa.'):'')+
      grid(join(['left','right','back','front'],k=>num(k,'Sbalzo · '+edgeNames[k].toLowerCase(),s[k])),4)+
      notice('Le misure finite regolano lo sbalzo destro e posteriore. Se ridimensioni le basi, gli sbalzi restano fissi. Verifica appoggi, carico e fissaggi.')+
      (haveRear?grid(num('gap','Intercapedine tra le file',data.gap),2):'')+
      grid(pick('level','Profilo',s.level,Object.entries(levelNames))+pick('edge','Lato per rialzo o sedute',s.edge,Object.entries(edgeNames)),2)+
      (raised?grid(num('height','Quota finita da terra',s.height)+num('length','Lunghezza · 0 fino in fondo',s.length)+num('offset','Inizio sul lato',s.offset)+
        num('wallT',barLevel?'Spessore sostegni':'Spessore bordo',s.wallT)+pick('secondary','Finitura del rialzo',s.mat,materials))+
        (barLevel?grid(num('depth','Profondità bar',s.depth)+num('extension','Sbalzo oltre PT1',s.extension)+num('thick','Spessore piano bar',s.thick))+
        notice('Il resto della profondità del bar poggia sul primo piano con due fianchi e una traversa. Controlla l’ancoraggio.'): '')+
        notice('Sui lati lunghi misura l’inizio da sinistra, sulle testate dal retro. Il riferimento resta quello della pianta.'):'')+
      (s.level==='rim'?'':'<h3>Area per le sedute</h3>'+
        grid(num('pitch','Larghezza per posto',s.pitch)+num('knee','Spazio richiesto per le gambe',s.knee)+num('seat','Quota seduta',s.seat))+
        '<div class="im-extract">'+num('places','Posti desiderati',target(),'')+
        button('fit','Adatta lo sbalzo alle gambe','outline')+'</div>')+
      '</div><div class="im-study"><div data-preview aria-live="polite"></div>'+
      (s.level==='rim'?'':notice('Le zone verdi indicano lo spazio per le sedute a frontali chiusi. Il comando «Adatta lo sbalzo» conserva le misure sufficienti e può allungare il lato a destra o verso il fronte. Verifica ingombri, aperture e passaggi.'))+'</div></div>'+
      bar((file.island?button('unlink','Scollega piano e rimuovi rialzo','link'):'')+cancel()+applyButton('Applica piano e livelli'))
    const form=toolDialog(api,'Isola e piano su misura','ixIsland',html,(cmd,el)=>{
      if(cmd==='cancel'){api.close();return}
      if(cmd==='unlink'){
        const f=structuredClone(file)
        delete f.island
        if(f.tops?.[0]){
          const t=f.tops[0]
          t.x=0;t.wall=0
          for(const c of t.cuts)c.checked=false
        }
        save(readKitchen(f));api.close();return
      }
      if(cmd==='save'){save(build());api.close();return}
      if(cmd==='fit'){
        if(!form.reportValidity())return
        const before={...s},want=Number(form.elements.places.value)
        if(!Number.isInteger(want)||want<1)throw Error('Indica un numero intero di posti, almeno uno.')
        goal=want
        try{
          const size=round(want*s.pitch),lateral=['left','right'].includes(s.edge)
          const end=lateral?'front':'right',span=lateral?fromMeasures().d:fromMeasures().w
          const more=round(Math.max(0,size+(barLevel?s.offset:0)-span))
          s[end]=round(s[end]+more)
          const longer=barLevel&&s.length>0&&s.length<size
          if(longer)s.length=size
          const r=assemble(build())
          const extra=seatExtension(s,r.worktops[0],r.model,want)
          if(barLevel){
            s.extension=round(s.extension+extra)
            s.depth=round(s.depth+extra)
          }else s[s.edge]=round(s[s.edge]+extra)
          const check=assemble(build())
          if(check.seats.count<want)throw Error('Non è possibile ricavare tutti i posti. Verifica gli ostacoli lungo il bordo.')
          feedback=[more?'Lato allungato di '+fmt(more)+' mm':'',longer?'Bancone lungo '+fmt(size)+' mm':'',
            extra?'Sbalzo aumentato di '+fmt(extra)+' mm':''].filter(Boolean).join(' · ')||'Lo spazio richiesto è già disponibile. Misure invariate.'
        }catch(e){Object.assign(s,before);throw e}
        draw();return
      }
      if(cmd!=='change')return
      feedback=''
      if(el.name==='lockHeight'){
        if(el.checked)s.finishedHeight=round(bed.h+data.t)
        else delete s.finishedHeight
        draw()
        return
      }
      if(el.name==='places'){goal=Number(el.value);live();return}
      if(el.name==='secondary')s.mat=el.value
      else if(el.name==='totalW'||el.name==='totalD'){
        const box={totalW:m.w,totalD:m.d}
        patch(box,el)
        if(el.name==='totalW')s.right=round(box.totalW-s.left-bed.w)
        else s.back=round(box.totalD-s.front-currentBed().d)
      }else patch(Object.hasOwn(data,el.name)?data:s,el)
      if(el.name==='level'){
        if(s.level==='rim')s.height=finished()+80
        if(s.level==='bar'){
          s.height=Math.max(1080,finished()+185);s.seat=750
        }
        if(s.level==='none')s.seat=640
        draw();return
      }
      const m2=fromMeasures()
      for(const [k,v] of Object.entries({totalW:m2.w,totalD:m2.d,right:s.right,back:s.back}))
        form.elements[k].value=fmt(v)
      live()
    },{cls:'ix-wide'})
    const seatFields=form.querySelector('.pathSeats')
    if(seatFields)seatFields.addEventListener('toggle',live)
    function live(){
      preview(form,()=>{
        const r=assemble(build()),a=r.worktops[0]
        const showSeats=s.level!=='rim'&&(!seatFields||seatFields.open||barLevel||s[s.edge]>80||r.seats?.count||feedback)
        return '<div class="im-facts">'+
          '<b>Piano '+dims(a.a,a.b,a.t)+' · quota '+fmt(a.xyz[1]+a.t)+' mm</b>'+
          (barLevel?'<b>Bar · '+fmt(s.height)+' mm</b>':'')+'</div>'+
          (s.finishedHeight!==undefined?table(['Base','Zoccolo','Cassa','Piano','Finita'],r.units.filter(underTop).map(({id,q})=>
            [id,fmt(q.base),fmt(q.h-q.base),fmt(a.t),fmt(s.finishedHeight)])):'')+
          (showSeats?notice(seatLabel(r.seats))+(feedback?notice(feedback):''):'')+
          '<div class="im-pair">'+planView(r)+axon(r,s.edge==='back'||s.edge==='left')+'</div>'+
          notes(r)+(r.levels.length?commonRows(r.levels):'')+
          (showSeats&&!r.seats?.count?notice('Con queste quote non entra un posto completo. Prova ad adattare lo sbalzo allo spazio richiesto.',true):'')+
          (top?.cuts.length?notice('Le modifiche del piano possono richiedere una nuova conferma delle dime. Le quote degli scassi restano riferite alle basi.'): '')
      })
    }
    live()
  }
  draw()
}

export function positionDialog(api,file,active,save){
  let next=structuredClone(file),i=active
  function move(trial,reflow=false){
    const before=assemble(readKitchen(next))
    next=readKitchen(followStack(trial,before,i,reflow))
  }
  function draw(){
    const units=modulePositions(next,isWall),u=units[i]
    const html=pick('selected','Volume da posare',i,units.map(v=>[v.index,moduleCode(v.index)+' · '+v.q.name]))+
      grid(num('space','Spazio a sinistra',u.space)+(u.wall?num('level','Base comune pensili',next.level):
        (u.q.builtin?'':pick('side','Orientamento',u.side||'front',[['front','Fronte'],['rear','Retro · 180°']]))+
        num('out','Distacco dal dorso',u.out||0)+(!u.q.base?num('rise','Quota da terra',u.rise||0):'')),2)+
      (!u.wall&&!u.q.base?row(button('floor','A terra','link')+button('stack','Sopra il volume precedente','link')):'')+
      (!u.wall?num('jointGap','Intercapedine fra le file',next.jointGap||0):'')+
      notice('I moduli alla stessa quota si accostano da sinistra nella loro fila. Il distacco sposta la cassa verso l’esterno. Per sovrapporre una cassa togli prima il suo zoccolo. I moduli in appoggio seguono la quota del volume sottostante.')+
      '<div data-preview aria-live="polite"></div>'+bar(cancel()+applyButton('Applica posizioni'))
    const form=toolDialog(api,'Disponi i volumi','ixPosition',html,(cmd,el)=>{
      if(cmd==='save'){save(readKitchen(next),i);api.close();return}
      if(cmd==='cancel'){api.close();return}
      const entry=next.modules[i]
      if(cmd==='floor'||cmd==='stack'){
        const trial=structuredClone(next)
        if(cmd==='stack'){
          const snapshot=modulePositions(next,isWall),prev=snapshot[i-1]
          if(!prev||prev.wall)throw Error('Serve prima un volume di appoggio.')
          const rise=next.sharedPanels?round(prev.top-prev.q.t):prev.top
          Object.assign(trial.modules[i],{side:prev.side||'front',rise,out:prev.out||0,space:0})
          const place=modulePositions(trial,isWall)[i]
          const cursor=next.sharedPanels&&place.x&&place.x!==prev.x?round(place.x+entry.q.t):place.x
          if(cursor>prev.x)throw Error('Un altro volume occupa la fila sopra il precedente.')
          trial.modules[i].space=round(prev.x-cursor)
        }else delete trial.modules[i].rise
        move(trial,true)
        draw();return
      }
      if(cmd!=='change')return
      if(el.name==='selected'){i=Number(el.value);draw();return}
      if(el.name==='rise'){
        const trial=structuredClone(next)
        trial.modules[i].rise??=0
        try{
          patch(trial.modules[i],el)
          move(trial)
          form.elements.space.value=fmt(next.modules[i].space)
          live()
        }catch(e){el.setCustomValidity(e.message);throw e}
        return
      }
      const target=['jointGap','level'].includes(el.name)?next:entry
      if(!Object.hasOwn(target,el.name))target[el.name]=0
      patch(target,el);live()
    })
    function live(){
      preview(form,()=>{
        const r=assemble(readKitchen(next))
        return '<div class="im-pair">'+planView(r)+axon(r,u.side==='rear')+'</div>'+notes(r)+
          table(['Modulo','Fila','X','Y','Z','Quota superiore'],r.units.map(a=>[a.id,a.wall?'Pensili':a.side==='rear'?'Retro':'Fronte',...[a.x,a.y,a.z,a.top].map(fmt)]))
      })
    }
    live()
  }
  draw()
}
