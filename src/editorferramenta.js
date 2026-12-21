import {wallProfile,wallFields} from './profilipensili.js'
import {specDefaults,wallType} from './compatibilita.js'
import {floorD} from './cassa-cassetto.js'
import {fmt,round} from './misure.js'
import {hingePoints,guideCenters,drawerDefaults,hingeDefaults,concealedDefaults} from './ferramenta.js'

const join=(items,f)=>items.map(f).join('')
const prefix=key=>key==='clip'?'c.':'r.'
export const pattern=v=>v.map(([x,y])=>fmt(x)+(y?'/'+fmt(y):'')).join('  ')

// Il campo di testo è uno schema manuale. Il selettore ha il controllo
// della quantità in modalità automatica e riflette la lista in manuale.
export function seriesForm(key,profile,title,controls){
  const pre=prefix(key)+key,clip=key==='clip',centers=profile[key+'Holes'],n=centers.length||profile[key+'N']||0
  const qty=Array.from({length:17},(_,i)=>i)
  return '<div class="hw-series" id="hw-series-'+key+'"><div class="hw-cols">'+
    '<label class="hw-wide">'+title+'<select name="'+pre+'N">'+join(qty,i=>'<option value="'+i+'"'+(n===i?' selected':'')+'>'+i+(i===0?' · esclusi':'')+'</option>')+'</select></label>'+
    controls+
    '<label class="hw-wide">'+(clip?'Centri · dal lato / dal fronte del fondo':'Centri dal retro del frontale · scarto /V')+
    '<input name="'+pre+'Holes" value="'+pattern(centers)+'" placeholder="Automatici" autocomplete="off"></label></div>'+
    '<div class="hw-scheme"></div><div class="hw-center" hidden><div class="hw-cols">'+
      '<label>Centro<select aria-label="Centro '+title+'" data-center-index></select></label>'+
      '<label>'+(clip?'Dal lato':'Da frontale')+'<input type="text" inputmode="decimal" data-coord="0"></label>'+
      '<label>'+(clip?'Dal fronte':'Scarto /V')+'<input type="text" inputmode="decimal" data-coord="1"></label>'+
    '</div></div><div class="hw-row"><small></small><button type="button" class="link" data-auto>Ripartisci</button></div></div>'
}

// Conserva il riferimento iniziale anche se l’anteprima sostituisce l’SVG.
// La cattura avviene sul contenitore, solo dopo l'inizio del trascinamento.
export function drag(host,begin){
  let drag=null
  host.addEventListener('pointerdown',e=>{
    const mark=e.target.closest('[data-point],[data-focus]')
    if(!mark||!e.isPrimary||e.button!==0)return
    const svg=mark.ownerSVGElement,inverse=svg.getScreenCTM().inverse()
    const pos=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(inverse)
    const move=begin(mark.dataset,svg.dataset)
    if(move)drag={id:e.pointerId,move,pos,p:pos(e),x:e.clientX,y:e.clientY,started:false}
  })
  host.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id)return
    if(!(e.buttons&1)){drag=null;return}
    if(!drag.started){
      if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<3)return
      host.setPointerCapture(e.pointerId)
      drag.started=true
    }
    const q=drag.pos(e)
    drag.move(q.x-drag.p.x,drag.p.y-q.y)
  })
  for(const event of ['pointerup','lostpointercapture','pointercancel','pointerleave'])host.addEventListener(event,e=>{
    if(drag?.id===e.pointerId)drag=null
  })
}
const snap=(x,min=0,max=1800)=>Math.max(min,Math.min(max,Math.round(x*10)/10))
function hingeEditor(form,key,preview){
  const host=form.querySelector('#hw-'+key+'-diagram'),fix=key==='fix'
  const field=k=>form.elements.namedItem('h.'+k),text=field(key+'Holes')
  const automatic=form.querySelector('[data-pitch="'+key+'"]')
  let points=[]
  automatic.onclick=()=>{text.value='';preview()}
  drag(host,({point,focus},{scale,edge,shift})=>{
    const i=Number(point),original=points
    return (dx,dy)=>{
      if(focus){
        field(focus).value=fmt(snap(+edge+dx/scale,0,fix?200:1000))
        if(!fix)field('plateShift').value=fmt(snap(+shift+dy/scale,-200,200))
      }else{
        const [u,v]=original[i],list=original.slice()
        list[i]=[snap(u+dx/scale,-500),snap(v+dy/scale,-500,500)]
        text.value=pattern(list)
      }
      preview()
    }
  })
  return h=>{
    if(!h){host.innerHTML='';return}
    points=h[key+'D']?hingePoints(h,key):[]
    automatic.hidden=!h[key+'Holes'].length
    const edge=fix?h.rim:h.plateSetback,shift=fix?0:h.plateShift,r=fix?h.cup/2:0,u=edge+r
    const xMin=Math.min(0,...points.map(([x])=>u+x))
    const xMax=Math.max(65,u+r,...points.map(([x])=>u+x))
    const s=Math.min(340/(xMax-xMin),49/Math.max(27,r,...points.map(([,y])=>Math.abs(y))))
    const X=x=>round(200+s*(x-(xMin+xMax)/2)),Y=y=>round(66-y*s)
    host.innerHTML='<svg viewBox="0 0 400 137" data-scale="'+s+'" data-edge="'+edge+'" data-shift="'+shift+'" aria-label="Forature '+(fix?'tazza':'basetta')+'">'+
      '<rect x="'+X(0)+'" y="4" width="'+(394-X(0))+'" height="119" fill="#e3e9e5" stroke="#678277"/>'+
      '<path d="M'+X(0)+' 66H394M'+X(u)+' 4V123" stroke="#678277" stroke-dasharray="4 3"/>'+
      '<circle data-focus="'+(fix?'rim':'plateSetback')+'" cx="'+X(u)+'" cy="66" r="'+(fix?round(r*s):9)+'" fill="#f7faf8" stroke="#115842"><title>'+(fix?'Sposta tazza':'Sposta basetta')+'</title></circle>'+
      join(points,([x,y],i)=>'<g data-point="'+i+'" transform="translate('+X(u+x)+' '+Y(y)+')"><title>U '+fmt(x)+' · V '+fmt(y)+'</title>'+
        '<circle r="8.5" fill="#115842" stroke="white"/><text y="3.5" text-anchor="middle" font-size="10.5" fill="white">'+(i+1)+'</text></g>')+
      '<text x="200" y="135" text-anchor="middle" font-size="11" fill="#3e554c">'+(fix?'Costa a sinistra · centro tazza a '+fmt(u):'Retro anta a sinistra · basetta a '+fmt(u)+' · V '+fmt(shift))+' mm</text></svg>'
  }
}

function diagram(key,list,drawer,r,index){
  const clip=key==='clip',c=r.concealed||r
  const width=clip?(drawer.boxW/2-r.sideT):drawer.boxD
  const height=clip?floorD(r,drawer.boxD):c.railH
  const len=clip?width:Math.max(width,r.setback+drawer.length)
  const x=u=>round(12+u/len*376)
  const span=clip?Math.min(height,Math.max(65,...list.map(q=>q[1]+10))):height
  const y=v=>round(68-46*v/span),axis=clip?0:r.concealed?height-c.axis:height/2
  const left=clip?0:r.setback,end=clip?width:drawer.length+r.setback
  const row=list[index],tag=clip?'Lato':'Retro frontale'
  return '<svg viewBox="0 0 400 92" data-len="'+len+'" data-span="'+span+'" aria-label="Schema dei centri in mm">'+
    '<rect x="'+x(left)+'" y="22" width="'+round(x(end)-x(left))+'" height="46" rx="2" fill="#e3e9e5" stroke="#678277"/>'+
    (clip?'':'<path d="M12 '+y(axis)+'H388" stroke="#678277" stroke-dasharray="4 3"/>')+
    '<g fill="#3e554c" font-size="11.5"><text x="12" y="14">'+tag+' · 0</text><text x="388" y="14" text-anchor="end">'+fmt(len)+' mm</text>'+
    '<text x="200" y="85" text-anchor="middle">'+(clip?'Clip sinistra · dal lato e dal fronte del fondo':'Quote dal retro del frontale · scarto verso l’alto')+'</text></g>'+
    join(list,([a,b],i)=>{
      const cx=x(a),cy=y(axis+b)
      return '<g data-point="'+i+'" transform="translate('+cx+' '+cy+')"><title>Foro '+(i+1)+' · '+fmt(a)+' / '+fmt(b)+' mm</title>'+
        '<circle r="9" fill="'+(i===index?'#115842':'white')+'" stroke="#115842"/><text y="3.7" text-anchor="middle" font-size="11" fill="'+(i===index?'white':'#115842')+'">'+(i+1)+'</text></g>'
    })+(row?'<text x="200" y="14" text-anchor="middle" fill="#115842" font-weight="600" font-size="12">'+fmt(row[0])+' / '+fmt(row[1])+' mm</text>':'')+'</svg>'
}

function rearDiagram(c,b){
  const w=b.boxW-2*c.sideT,back=c.concealed
  const {notchOffset:a,notchW:l,notchH:h,hookX,hookY,hookD}=back
  const s=Math.min(374/w,70/Math.max(h,hookY+hookD/2,35))
  const X=x=>round(200+s*(x-w/2)),Y=v=>round(88-s*v)
  const top=Y(Math.min(70/s,b.sideH))
  return '<svg viewBox="0 0 400 116" data-scale="'+s+'" aria-label="Scassi e ganci sul retro">'+
    '<text x="200" y="12" fill="#3e554c" font-size="11.4" text-anchor="middle">Retro · dettaglio dal basso · vista posteriore</text>'+
    '<rect x="'+X(0)+'" y="'+top+'" width="'+round(w*s)+'" height="'+round(88-top)+'" fill="#eee2d2" stroke="#92785a"/>'+
    join([false,true],flip=>{
      const q=flip?w-a-l:a,x=flip?w-hookX:hookX
      const dir=' data-dir="'+(flip?-1:1)+'"'
      return '<rect data-focus="notchOffset"'+dir+' x="'+X(q)+'" y="'+Y(h)+'" width="'+round(l*s)+'" height="'+round(h*s)+'" fill="#f7faf8" stroke="#115842"/>'+
        '<rect data-focus="notchW"'+dir+' x="'+(X(flip?q:q+l)-4)+'" y="'+(Y(h)-4)+'" width="8" height="8" fill="#115842" stroke="white"><title>Regola larghezza e altezza</title></rect>'+
        (hookD?'<circle data-focus="hookX"'+dir+' cx="'+X(x)+'" cy="'+Y(hookY)+'" r="'+Math.max(4,round(hookD*s/2))+'" fill="#115842" stroke="#fff"/>':'')
    })+'<text x="200" y="106" fill="#115842" font-size="12" font-weight="600" text-anchor="middle">2 × '+fmt(l)+' × '+fmt(h)+' mm · rientro '+fmt(a)+(hookD?' · gancio Ø '+fmt(hookD):'')+'</text></svg>'
}

export function guideEditor(form,preview,readNum){
  const field=name=>form.elements.namedItem(name)
  const slots=['case','box','clip'].map(key=>{
    const target=form.querySelector('#hw-series-'+key),pre=prefix(key)+key
    const schema=target.querySelector('.hw-scheme'),line=target.querySelector('.hw-center')
    const pick=target.querySelector('[data-center-index]'),inputs=[...line.querySelectorAll('[data-coord]')]
    const text=field(pre+'Holes'),count=field(pre+'N'),reset=target.querySelector('[data-auto]')
    let selected=0,points=[]
    function select(i){
      selected=i
      preview()
    }
    count.addEventListener('input',()=>{text.value='';selected=0})
    reset.addEventListener('click',()=>{text.value='';select(0)})
    pick.addEventListener('input',()=>{selected=+pick.value})
    drag(schema,({point},{len,span})=>{
      const original=points,i=+point,[u,v]=original[i]
      return (dx,dy)=>{
        const list=original.slice()
        list[i]=[snap(u+dx*len/376),snap(v+dy*span/46,key==='clip'?0:-500,key==='clip'?1800:500)]
        text.value=pattern(list)
        select(i)
      }
    })
    schema.addEventListener('click',e=>{
      const point=e.target.closest('[data-point]')
      if(point){select(+point.dataset.point);inputs[0].focus();inputs[0].select()}
    })
    for(const input of inputs)input.addEventListener('input',()=>{
      const coords=inputs.map(el=>readNum(el.value))
      input.setCustomValidity(Number.isFinite(readNum(input.value))?'':'Inserisci una quota in mm.')
      if(!coords.every(Number.isFinite)||!points[selected])return
      const list=points.slice()
      list[selected]=coords
      text.value=pattern(list)
    })
    return (r,box)=>{
      const owner=key==='clip'?r?.concealed:r
      const isActive=owner&&box&&(key!=='box'||!r.concealed)
      if(!isActive){
        for(const input of inputs)input.setCustomValidity('')
        if(!line.contains(document.activeElement))line.hidden=true
        schema.innerHTML=''
        return
      }
      const manual=owner[key+'Holes'].length>0
      points=key==='case'?box.caseCenters:guideCenters(owner,key,key==='clip'?round(box.boxW-2*r.sideT):box.length)
      count.value=String(points.length)
      if(selected>=points.length)selected=0
      const active=!!owner[key+'D']&&points.length>0
      line.hidden=!active
      reset.hidden=!manual
      target.querySelector('.hw-row small').textContent=!active?'Serie esclusa':manual?'Centri manuali':key==='case'&&box.caseAdjusted?'Automatici · adattati alle mortase':'Centri automatici'
      schema.innerHTML=active?diagram(key,points,box,r,selected):''
      if(!active){for(const input of inputs)input.setCustomValidity('');return}
      if(pick.options.length!==points.length)pick.innerHTML=join(points,(_,i)=>'<option value="'+i+'">'+(i+1)+' / '+points.length+'</option>')
      pick.value=String(selected)
      inputs.forEach((input,k)=>{
        if(document.activeElement!==input){
          input.value=fmt(points[selected][k])
          input.setCustomValidity('')
        }
      })
    }
  })
  const rear=form.querySelector('#hw-rear')
  const hinges=['fix','plate'].map(k=>hingeEditor(form,k,preview))
  drag(rear,({focus,dir},{scale})=>{
    const second={hookX:'hookY',notchW:'notchH'}[focus]
    const x=field('c.'+focus),y=second&&field('c.'+second)
    const a=readNum(x.value),b=y&&readNum(y.value),min=focus==='notchW'?.1:0
    return (dx,dy)=>{
      x.value=fmt(snap(a+dir*dx/scale,min,500))
      if(y)y.value=fmt(snap(b+dy/scale,min,500))
      preview()
    }
  })
  rear.addEventListener('click',e=>{
    const key=e.target.dataset.focus
    if(key){field('c.'+key).focus();field('c.'+key).select()}
  })
  return (r,box,h)=>{
    for(const refresh of hinges)refresh(h)
    for(const refresh of slots)refresh(r,box)
    rear.innerHTML=r?.concealed&&box?rearDiagram(r,box):''
  }
}

// I profili riutilizzabili contengono solo parametri della ferramenta.
// Restano nel progetto destinazione i pezzi, le altezze e il numero di
// cassetti, la mano dell'anta e le quote di posa delle cerniere.
const guideKeys=['gap','length','setback','railH','axis','travel','caseN','caseHoles','caseD','caseDepth','boxN','boxHoles','boxD','boxDepth']
const hingeKeys=Object.keys(hingeDefaults()).filter(k=>!['hand','count','centers','low','high'].includes(k))
export function fieldMap(type,hidden){
  if(wallType(type))return wallFields(type)
  const map={}
  function add(prefix,shape,keys=Object.keys(shape)){
    for(const k of keys)map[prefix+k]=shape[k]
  }
  if(type==='hinge')add('h.',hingeDefaults(),hingeKeys)
  else{
    add('r.',drawerDefaults(),guideKeys.filter(k=>!hidden||!['gap','axis','railH'].includes(k)&&!k.startsWith('box')))
    if(hidden)add('c.',concealedDefaults())
  }
  return map
}
export function profileData(bay,type){
  if(wallType(type))return wallProfile(bay,type)
  const hidden=type==='guide'&&!!bay.drawers.concealed
  const values={},schemas={'h':bay.hinge,'r':bay.drawers,'c':bay.drawers?.concealed}
  for(const key of Object.keys(fieldMap(type,hidden))){
    const [prefix,name]=key.split('.'),value=schemas[prefix][name]
    values[key]=Array.isArray(value)?pattern(value):fmt(value)
  }
  return {type,hidden,values,spec:structuredClone((type==='guide'?bay.drawers:bay.hinge).spec||specDefaults(type))}
}
