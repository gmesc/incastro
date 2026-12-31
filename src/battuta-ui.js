import {arrangeDoors,doorPair,convertible} from './battuta.js'
import {frontPlan} from './posa.js'
import {boardSlot} from './interni.js'
import {design} from './mobile.js'
import {fmt,round} from './misure.js'
import {toolDialog,applyButton,button,check,pick,grid,bar,num,numberOf} from './strumenti-ui.js'

const mm=v=>fmt(v)+' mm'
const edges=(model,pair)=>{
  const leaves=model.parts.filter(o=>o.role==='door'&&(o.bay===pair.index||pair.across&&o.bay===pair.index+1))
  const [a,b]=leaves,board=pair.across?model.parts.find(o=>o.id===pair.id):model.parts.find(o=>o.role==='partition'&&o.bay===pair.index)
  const left=round(a.xyz[0]+a.size[0]),right=b.xyz[0]
  return {a,b,left,right,gap:round(right-left),board}
}
export function meetingButton(act,q,m,i,k=false){
  const pair=doorPair(q,i)
  if(!pair)return ''
  const {a,b,gap}=edges(m,pair)
  const title=pair.across?'Ante e divisore '+pair.id:'Larghezza e fuga delle ante'
  return '<div class="meet-link">'+act(k?'kMeeting':'meeting',title,'ruler','outline hw-launch','data-bay="'+i+'"')+
    '<small data-meeting="'+a.id+' '+b.id+'">'+fmt(a.size[0])+' + '+mm(b.size[0])+' · fuga '+mm(gap)+'</small></div>'
}

// Due viste distinte. Il prospetto mostra le proporzioni reali, il dettaglio
// in pianta ingrandisce la zona di battuta attorno alla fuga.
function drawing({a,b,left,right,gap,board},before){
  const ratio=a.size[0]/(a.size[0]+b.size[0]),x=14+292*ratio
  const label=(x,y,t)=>'<text x="'+x+'" y="'+y+'">'+t+'</text>'
  const box=(x,y,w,h,fill)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="2" fill="'+fill+'"/>'
  let diagram=box(10,6,x-13,46,'#c7e9fc')+box(x+3,6,307-x,46,'#b3e3da')+
    '<path d="M16 12 L'+(x-8)+' 29 16 46 M304 12 L'+(x+8)+' 29 304 46" fill="none" stroke="#387a9f"/>'+
    label((10+x)/2,33,mm(a.size[0]))+label((310+x)/2,33,mm(b.size[0]))
  let note='Fuga centrale · '+(before.gap===gap?'':fmt(before.gap)+' → ')+mm(gap)
  if(board){
    const l=board.xyz[0],r=l+board.size[0],c=(left+right)/2
    const scale=Math.min(5,115/Math.max(20,c-l,r-c,gap)),X=v=>160+(v-c)*scale
    const pos=round(-board.xyz[2]-board.size[2]),clearance=round(pos+a.xyz[2])
    const front=102-Math.max(-24,Math.min(17,clearance*2))
    if(X(r)>0&&X(l)<320)diagram+=box(X(l),68,board.size[0]*scale,front-68,'#d7b783')
    diagram+=box(10,102,X(left)-10,24,'#c7e9fc')+box(X(right),102,310-X(right),24,'#b3e3da')+
      label(52,88,'Pianta')+label(266,88,mm(gap))+
      '<path d="M'+X(left)+' 99v-6h'+gap*scale+'v6" stroke="#016fa2" stroke-width="1.5" fill="none"/>'
    const aCover=round(left-l),bCover=round(r-right)
    if(aCover>0&&bCover>0)note+='<br>Copertura sul divisore · '+fmt(aCover)+' e '+mm(bCover)
    note+='<br>'+board.id+' · rientro '+mm(pos)+(clearance===0?' · a battuta':clearance>0?' · gioco '+mm(clearance):' · a vista')
  }
  return '<svg viewBox="0 0 320 '+(board?134:60)+'" aria-hidden="true">'+diagram+'</svg><div>'+note+'</div>'
}

export function meetingDialog(api,p,i,save){
  const pair=doorPair(p,i)
  if(!pair)throw Error('Seleziona due ante compatibili.')
  const base=design(p),before=edges(base,pair),flush=frontPlan(p,p.bays[pair.index]).door
  let offset=pair.offset,manual=false,depth=0
  if(pair.across){
    const {owner,index,key}=boardSlot(p,pair.id)
    depth=owner[key]?.[index]||0
    manual=!!depth
  }
  const initial=pair.across&&!pair.linked||p.bays.slice(pair.index,pair.index+(pair.across?2:1)).every(b=>{
    const f=frontPlan(p,b)
    return [f.hinge,f.top,f.bottom].every(g=>g===pair.gap)
  })
  const title=pair.across?'Ante e divisore':'Larghezza e fuga delle ante'
  const mounts=[['join','Ante sul divisore'],['separate','Divisore a vista']]
  if(convertible(p))mounts.push(['inside','Vano unico con separatore'])
  const html='<div class="meet-layout"><div class="meet-view" role="status"></div><div class="meet-edit">'+
    (pair.across?pick('mount','Posa centrale','join',mounts):'')+
    '<div data-linked>'+grid(num('left','Anta sinistra',before.a.size[0])+num('right','Anta destra',before.b.size[0]),2)+
    grid(num('gap',flush?'Fuga centrale':'Fuga del modulo',pair.gap)+button('center','Centra fuga'),2)+
    (flush?check('uniform','Uniforma anche le fughe esterne',initial):'<p>La fuga delle ante sovrapposte vale per il modulo.</p>')+
    '</div>'+(pair.across?grid(num('depth','Profondità '+pair.id,depth||before.board.size[2])+button('auto','Automatica'),2):'')+
    '<p class="meet-help"></p></div></div>'+
    bar(button('cancel','Annulla')+applyButton('Applica alle ante'))
  const update=(form,changed)=>{
    const get=k=>form.elements.namedItem(k),show=form.querySelector('.meet-view')
    const inside=get('mount')?.value==='inside',linked=get('mount')?.value!=='separate'
    const resultPair=inside?{index:0,across:false}:pair
    form.querySelector('[data-linked]').hidden=!linked
    for(const key of ['left','right','gap'])get(key).disabled=!linked
    if(pair.across)get('depth').closest('label').firstChild.textContent=inside?'Profondità SV1.1':'Profondità '+pair.id
    const options={linked,inside,offset,gap:linked?numberOf(get('gap')):pair.gap,uniform:!!get('uniform')?.checked}
    if(pair.across)options.depth=manual?numberOf(get('depth')):0
    let next=arrangeDoors(p,i,options),model=design(next),e=edges(model,resultPair)
    if(linked&&(changed==='left'||changed==='right')){
      const left=changed==='left',delta=numberOf(get(changed))-(left?e.a:e.b).size[0]
      options.offset=round(offset+(left?delta:-delta))
      next=arrangeDoors(p,i,options)
      model=design(next)
      e=edges(model,resultPair)
    }
    const issue=model.issues.find(msg=>!base.issues.includes(msg))||model.hardwareIssues?.find(msg=>!base.hardwareIssues?.includes(msg))
    if(issue)throw Error(issue)
    offset=options.offset
    for(const [key,value] of [['left',e.a.size[0]],['right',e.b.size[0]],['depth',e.board?.size[2]]])
      if(get(key)&&key!==changed)get(key).value=fmt(value)
    show.innerHTML=drawing(e,before)
    form.querySelector('.meet-help').textContent=inside?'I due vani diventano uno. Il separatore sostituisce D1 e mantiene i ripiani laterali.':linked?'Modifica un’anta. L’altra si adatta, le cerniere restano ferme.'+
      (pair.across?' In automatico il divisore segue il retro delle ante.':''):'Ogni anta torna entro il proprio vano.'
    form.querySelector('[type=submit]').disabled=false
    return next
  }
  const fail=(form,message)=>{
    form.querySelector('.meet-view').textContent=message
    form.querySelector('[type=submit]').disabled=true
  }
  let lastInput=''
  const form=toolDialog(api,title,'ixMeeting',html,(cmd,el,f)=>{
    if(cmd==='cancel')return api.close()
    if(cmd==='center')offset=0
    if(cmd==='auto')manual=false
    const changed=cmd==='save'?lastInput:el?.name
    if(changed==='depth')manual=true
    const next=update(f,changed)
    lastInput=''
    if(cmd==='save'&&save(next)!==false)api.close()
  },{liveNumbers:true,onError:()=>fail(form,'Anteprima sospesa')})
  form.addEventListener('input',e=>{lastInput=e.target.name})
  try{update(form)}catch(err){fail(form,err.message)}
}
