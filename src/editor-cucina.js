import {design} from './mobile.js'
import {mats} from './finiture.js'
import {fmt,round} from './misure.js'
import {esc,chf} from './shop-dati.js'
import {configure,shellOf,generateModule,assemble} from './cucina.js'
import {hingeDefaults} from './ferramenta.js'
import {deviceNames,isApplianceDoor,chooseBuiltin,isCradle} from './incasso.js'
import {worktopFor,extendTop,cutFor,applyTemplate,refTemplate,supportFor,workTypes,cutLabels,readTops} from './piani.js'
import {join,button,press,num,pick,check,grid,row,bar,notice,patch,applyButton,toolDialog} from './strumenti-ui.js'

const catalog=(api,kind,ref)=>{
  const items=api.articles().filter(a=>a.raw.categoria_incastro===kind)
  const list=[['','Su misura · nessun articolo'],...items.map(a=>[a.id,a.name+' · '+a.code+' · '+chf(a.cost)])]
  if(ref&&!items.some(a=>a.id===ref.id))list.push([ref.id,ref.name+' · dal file'])
  return pick('article','Articolo dello Shop',ref?.id||'',list)
}
const byId=(api,id)=>api.articles().find(a=>a.id===id)
function data(ref){
  if(!ref)return ''
  const list=[]
  if(ref.w||ref.h||ref.d)list.push('L × H × P '+[ref.w,ref.h,ref.d].map(v=>v?fmt(v):'—').join(' × '))
  for(const [k,label] of [['minW','L min.'],['maxW','L max.'],['minH','H min.'],['maxH','H max.'],['minD','P min.'],['minBase','Base min.'],['minT','Piano min.'],['maxT','Piano max.'],
    ['cutW','Taglio L'],['cutD','Taglio P'],['radius','R'],['diameter','Foro Ø'],['onSink','Sul lavello Ø']])if(ref[k]!=null)list.push(label+' '+fmt(ref[k]))
  if(ref.link)list.push(ref.link==='fixed'?'Porta fissa':'Scorrimento a traino')
  return notice([ref.code||ref.name,'Scheda in mm',...list].join(' · '))
}
const catalogueShape=(b,q)=>isCradle(b)?'':
  grid(num('w','Apparecchio · L',b.w)+num('h','Altezza',b.h)+num('d','Profondità',b.d))
function builtinFields(b,hinge){
  if(isCradle(b))return num('brace','Profondità traverse',b.brace)+notice('Il riferimento viene proposto nello scasso quando crei il piano. Le dime già posizionate restano indipendenti.')
  if(b.kind==='hood')return '<h3>Scasso nel fondo</h3>'+
    grid(num('cutW','Larghezza',b.cutW)+num('cutD','Profondità',b.cutD)+num('front','Lembo frontale',b.front)+num('r','Raggio angoli',b.r),4)+
    '<h3>Uscita nel cielo</h3>'+grid(num('vent','Ø foro · 0 per ricircolo',b.vent)+num('ventX','Scarto dal centro X',b.ventX)+num('ventY','Asse dal fronte',b.ventY))+
    notice('Corpo centrato sui fianchi. Scarto X positivo verso destra. I valori di prova non sostituiscono la dima.')+
    check('checked','Ho verificato gli scassi con la dima della cappa',b.checked)
  if(b.kind==='oven')return grid(num('opening','Altezza della nicchia',b.opening)+num('lift','Rialzo dal fondo interno',b.lift),2)+
    notice('Il rialzo si misura dal filo superiore del fondo al piano di appoggio del forno. Zero usa il fondo della cassa.')
  const fridge=b.kind==='fridge'
  return '<h3>Movimento del frontale</h3>'+grid(pick('link','Collegamento',b.link,[['fixed','Fisso · solidale'],['sliding',fridge?'A traino · slitta':'Scorrevole in ribalta']])+
    num('angle','Angolo aperto',b.angle,'°')+(b.link==='sliding'?num('travel','Corsa slitta',b.travel):''))+
    (fridge?grid(pick('hand','Apertura · cerniere',b.hand,[['sx','A sinistra'],['dx','A destra']])+pick('doors','Numero frontali',b.doors,[[1,'Intero'],[2,'Due sovrapposti']])+
      (b.doors===2?num('split','Asse fuga dalla base',b.split):'')):'')+
    (fridge&&b.link==='sliding'?check('hinges','Predisponi le cerniere della cassa nell’editor ferramenta',hinge):'')+
    notice('La corsa visualizzata è una stima. Usa le istruzioni del produttore per gli attacchi, le fughe e il peso dell’anta.')
}
export function fitEditor(api,entry,save,item){
  const q=structuredClone(entry.q)
  let b=item?chooseBuiltin(q.builtin,item):structuredClone(q.builtin)
  let shell=shellOf(q),hinge=!!q.bays[0].hinge
  function prepare(){
    const next=structuredClone(q)
    if(hinge&&b.kind==='fridge'&&b.link==='sliding')next.bays[0].hinge={...(q.bays[0].hinge||hingeDefaults()),hand:b.hand}
    else if(isApplianceDoor(b))delete next.bays[0].hinge
    const draft={...b}
    if(b.kind==='hood')delete draft.checkedFor
    return configure({...entry,q:next},{builtin:draft,...shell})
  }
  function draw(){
    const dishwasher=b.kind==='dishwasher',ref=b.ref
    const html=catalog(api,b.kind,ref)+data(ref)+catalogueShape(b,q)+builtinFields(b,hinge)+
      '<h3>'+(dishwasher?'Luce del vano':'Dimensioni della cassa')+'</h3>'+grid(num('shell.w','Larghezza',shell.w)+num('shell.h',dishwasher?'Altezza sopra zoccolo':'Altezza senza zoccolo',shell.h)+num('shell.d','Profondità senza anta',shell.d))+
      (ref?row(button('adapt','Adatta alle quote note')+notice('Verifica sempre tolleranze, ventilazione e dima.')):'')+
      '<div data-live aria-live="polite"></div>'+bar(button('cancel','Annulla')+applyButton('Applica incasso'))
    const form=toolDialog(api,deviceNames[b.kind]+' · Incasso','ixFit',html,(cmd,el)=>{
      if(cmd==='cancel'){api.close();return}
      if(cmd==='save'){save(prepare());api.close();return}
      if(cmd==='adapt'){
        if(b.kind==='hood')b.checked=false
        const step=v=>Math.ceil(v*10)/10
        if(ref.minW)shell.w=step(ref.minW+(dishwasher?0:2*q.t))
        if(ref.minBase)shell.w=Math.max(shell.w,ref.minBase)
        if(ref.base)shell.w=ref.base
        if(ref.minD)shell.d=step(Math.max(shell.d,ref.minD+(q.back?(q.backMode==='groove'?q.groove.offset+q.groove.clearance+q.groove.relief:0)+q.back:0)))
        if(ref.minH){
          if(dishwasher)shell.h=step(ref.minH-q.base)
          else if(b.kind==='fridge')shell.h=step(ref.minH+2*q.t)
          else if(b.kind==='oven'){
            b.opening=ref.minH
            shell.h=step(Math.max(shell.h,ref.minH+2*q.t))
            if(entry.type==='oven')b.lift=round(shell.h-b.opening-2*q.t)
          }
        }
        draw();return
      }
      if(cmd!=='change')return
      if(el.name==='article'){
        b=chooseBuiltin(b,byId(api,el.value))
        draw();return
      }
      if(el.name==='hinges'){hinge=el.checked;live();return}
      if(el.name==='doors')b.doors=Number(el.value)
      else patch(el.name.startsWith('shell.')?{shell}:b,el)
      if('checked' in b&&el.name!=='checked'){b.checked=false;form.elements.checked.checked=false}
      if(['link','doors'].includes(el.name))draw()
      else live()
    })
    function live(){
      try{
        const {niche,fitIssues,issues,hardwareIssues,fitNotes}=design(prepare().q)
        form.querySelector('[data-live]').innerHTML=notice('Vano disponibile · '+[niche.w,niche.h,niche.d].map(fmt).join(' × ')+' mm')+
          join([...fitIssues,...issues,...hardwareIssues],s=>notice(s,true))+join(fitNotes,s=>notice(s))
      }catch(e){form.querySelector('[data-live]').innerHTML=notice(e.message,true)}
    }
    live()
  }
  draw()
}

function mapHTML(a,units,selected){
  const s=Math.min(672/Math.max(80,a.w),215/Math.max(80,a.d)),w=s*a.w,h=s*a.d
  const active='#0b7258'
  return `<svg class="ix-map" role="img" aria-label="Pianta del piano, origine in basso a sinistra sul fronte" viewBox="-20 -22 ${w+40} ${h+48}" data-scale="${s}">
   <rect width="${w}" height="${h}" fill="white" stroke="#293630" stroke-width="1.2"/>
   <text x="${w/2}" y="-7" fill="#52605a" text-anchor="middle" font-size="11">Retro</text>
   <text y="${h+17}" font-size="11">0 · Fronte</text>
   ${join(units.filter(u=>u.end>a.x&&u.x<a.x+a.w&&!u.y),u=>{
    const l=Math.max(0,u.x-a.x)*s,r=Math.min(a.w,u.end-a.x)*s
    return `<path d="M${l},0V${h}M${r},0V${h}" stroke="#82918a" stroke-dasharray="4 4"/><text x="${(l+r)/2}" y="${h-5}" font-size="10" text-anchor="middle" fill="#637069">${u.id}</text>`
   })}
   ${join(a.cuts,(c,i)=>{
    const col=selected===i?active:'#697775'
    return `<g data-move="${i}" transform="translate(${c.x*s},${(a.d-c.y)*s})"><rect x="${-c.w*s/2}" y="${-c.d*s/2}" width="${Math.max(0,c.w*s)}" height="${Math.max(0,c.d*s)}" rx="${Math.max(0,c.r*s)}" stroke="${col}" stroke-width="1.4" fill="${selected===i?'#d3eee7':'#e7edeb'}"/><circle r="10" fill="${col}"/><text y=".34em" font-size="11" text-anchor="middle" fill="white">${i+1}</text></g>`
   })}
  </svg>`
}

export function topEditor(api,file,result,active,index,save,article=null){
  let a=index<0?worktopFor(result.units,active):structuredClone(file.tops[index])
  const unit=result.units[active],built=unit.q.builtin
  let sel=a.cuts.length?0:-1
  const references=new Map()
  function baseOf(c){
    if(!c||!['sink','hob'].includes(c.kind))return null
    const base=supportFor(a,c,result.units)
    if(base?.q.builtin?.kind!==c.kind)return null
    return {id:base.id,index:base.index,ref:references.has(base.index)?references.get(base.index):base.q.builtin.ref}
  }
  const kind=article?.raw.categoria_incastro
  const position=()=>{
    const x=unit.x+unit.q.w/2-a.x
    return x>0&&x<a.w?x:a.w/2
  }
  function add(kind,item){
    const c=cutFor(kind,a,position(),item)
    const fit=kind==='tap'&&a.cuts.find(q=>q.kind==='sink'&&q.x===c.x)
    if(fit){
      const start=fit.y+fit.d/2
      if(a.d-start>c.d)c.y=round((start+a.d)/2)
      else c.x=Math.min(a.w-c.w/2-15,fit.x+fit.w/2+c.w/2+32)
    }
    a.cuts.push(c);sel=a.cuts.length-1
  }
  if(article&&workTypes.includes(kind)){
    const match=a.cuts.findIndex(c=>c.kind===kind&&Math.abs(c.x-position())<unit.q.w/2)
    if(match>=0){sel=match;a.cuts[match]=applyTemplate(a.cuts[match],article)}
    else add(kind,article)
  }else if(index<0&&isCradle(built)){
    add(built.kind,byId(api,built.ref?.id))
    if(!a.cuts[0].ref&&built.ref)a.cuts[0]=refTemplate(a.cuts[0],built.ref)
  }
  const proposed=()=>{
    const draft=structuredClone(file)
    draft.tops??=[]
    if(index<0)draft.tops.push(a)
    else draft.tops[index]=a
    draft.tops=readTops(draft.tops)
    for(const [i,ref] of references){
      const built=draft.modules[i].q.builtin
      if(ref)built.ref=structuredClone(ref)
      else delete built.ref
    }
    return draft
  }
  function draw(restore=false){
    const c=a.cuts[sel],circle=['tap','circle'].includes(c?.kind)
    const html=grid(num('w','Lunghezza',a.w)+num('d','Profondità',a.d)+num('t','Spessore',a.t)+
      num('x','Origine X da sinistra',a.x)+num('y','Sotto piano da terra',a.y)+num('wall','Distacco dalla parete',a.wall))+
      row(pick('mat','Materiale',a.mat,Object.entries(mats).map(([k,v])=>[k,v[0]]))+button('extend','Estendi alle basi in quota'))+
      '<div data-plot></div>'+notice('X da sinistra e Y dal fronte al centro. Trascina le sagome o modifica le quote. Linee tratteggiate sui confini dei moduli.')+
      row(join(workTypes,t=>button('add-'+t,'+ '+cutLabels[t])))+
      (a.cuts.length?row(join(a.cuts,(o,i)=>press('sel-'+i,(i+1)+' · '+cutLabels[o.kind],i===sel))):'')+
      (c?'<div class="ix-summary">'+row('<b>Scasso '+(sel+1)+'</b>'+button('center','Centra su '+unit.id,'link')+button('remove','Elimina scasso','link'))+
        (['tap','hob','sink'].includes(c.kind)?catalog(api,c.kind,c.ref)+data(c.ref):'')+'</div>'+
        grid(num('c.x','Centro X',c.x)+num('c.y','Centro Y',c.y)+num('c.w',circle?'Diametro':'Larghezza',c.w)+
          (circle?'':num('c.d','Profondità',c.d)+num('c.r','Raggio interno',c.r)),circle?3:5)+
        check('c.checked','Ho verificato lo scasso '+(sel+1)+' sulla dima reale',c.checked):'')+
      '<div data-base></div><div data-live role="status"></div>'+bar((index>=0?button('delete','Elimina piano','link'):'')+button('cancel','Annulla')+applyButton('Applica piano'))
    const form=toolDialog(api,'Piano di lavoro','ixTop',html,(cmd,el)=>{
      if(cmd==='save'){save(proposed());api.close();return}
      if(cmd==='cancel'){api.close();return}
      if(cmd==='delete'){
        const draft=structuredClone(file)
        draft.tops.splice(index,1);save(draft);api.close();return
      }
      if(cmd==='change'){
        if(el.name==='article'){
          a.cuts[sel]=applyTemplate(c,byId(api,el.value))
          draw(true);return
        }
        if(el.name.startsWith('c.'))patch({c},el)
        else{
          patch(a,el)
          // Una quota del grezzo può cambiare l'asse reale della lavorazione.
          for(const slot of a.cuts)slot.checked=false
          if(c)form.elements['c.checked'].checked=false
        }
        if(circle&&el.name==='c.w'){c.d=c.w;c.r=c.w/2}
        if(el.name.startsWith('c.')&&el.name!=='c.checked'){c.checked=false;form.elements['c.checked'].checked=false}
        live();return
      }
      if(cmd==='from-base'){
        const base=baseOf(c)
        if(base?.ref)a.cuts[sel]=refTemplate(c,base.ref)
      }
      if(cmd==='to-base'){
        const base=baseOf(c)
        if(base)references.set(base.index,c.ref||null)
      }
      if(cmd==='extend')a=extendTop(a,result.units)
      if(cmd==='center'){c.x=position();c.checked=false}
      if(cmd==='remove'){a.cuts.splice(sel,1);sel=Math.min(sel,a.cuts.length-1)}
      if(cmd.startsWith('add-'))add(cmd.slice(4))
      if(cmd.startsWith('sel-'))sel=Number(cmd.slice(4))
      draw(true)
    })
    function live(){
      const here=form.querySelector('[data-plot]')
      here.innerHTML=mapHTML(a,result.units,sel)
      const svg=here.firstElementChild
      svg.onpointerdown=e=>{
        const g=e.target.closest('[data-move]')
        if(!g||e.button!==0)return
        e.preventDefault()
        const i=+g.dataset.move,item=a.cuts[i]
        const inverse=svg.getScreenCTM().inverse(),s=Number(svg.dataset.scale)
        const point=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(inverse)
        const first=point(e),{x,y}=item
        svg.setPointerCapture(e.pointerId)
        svg.onpointermove=e=>{
          const v=point(e)
          item.x=Math.max(0,Math.min(a.w,Math.round(x+(v.x-first.x)/s)))
          item.y=Math.max(0,Math.min(a.d,Math.round(y-(v.y-first.y)/s)))
          if(item.x!==x||item.y!==y)item.checked=false
          g.setAttribute('transform','translate('+item.x*s+','+(a.d-item.y)*s+')')
        }
        svg.onpointercancel=svg.onpointerup=()=>{sel=i;draw(true)}
      }
      const base=baseOf(c),changed=[...references].map(([i,r])=>result.units[i].id+' · '+(r?.code||'su misura'))
      form.querySelector('[data-base]').innerHTML=(base&&base.ref?.id!==c.ref?.id?notice('La base '+base.id+' usa '+(base.ref?.name||'un incasso su misura')+'.')+
        row((base.ref?button('from-base','Importa la dima da '+base.id):'')+
          button('to-base',c.ref?'Usa questo articolo su '+base.id:'Rimuovi il riferimento da '+base.id)):'')+
        (changed.length?notice('Con il piano aggiornerai anche '+changed.join(', ')+'.'):'')
      const out=form.querySelector('[data-live]')
      try{
        const draft=proposed(),target='PT'+(index<0?draft.tops.length:index+1)
        const next=assemble(draft)
        const notes=next.model.fitNotes.filter(t=>t.startsWith(target+'-')||t.startsWith(target+' ·'))
        const errors=[...next.conflicts,...next.model.fitIssues].filter(t=>t.startsWith(target+'-')||t.startsWith(target+' '))
        out.innerHTML=join(errors,s=>notice(s,true))+join(notes,noticeText=>notice(noticeText))+
          (c?notice('Distanze ai bordi · Sx '+fmt(c.x-c.w/2)+' · Dx '+fmt(a.w-c.x-c.w/2)+' · Fronte '+fmt(c.y-c.d/2)+' · Retro '+fmt(a.d-c.y-c.d/2)+' mm'):'')
      }catch(e){out.innerHTML=notice(e.message,true)}
    }
    live()
    if(restore)form.querySelector('[data-plot]').scrollIntoView({block:'nearest'})
  }
  draw()
}
