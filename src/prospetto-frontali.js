import {floorD,insideFloor} from './cassa-cassetto.js'
import {shelfT,bayFrame,bayTitle} from './struttura.js'
import {fmt,round,massOf} from './misure.js'
import {frontPlan,frontThickness} from './posa.js'
import {spaceBounds,zoneAt,spaceName} from './spazi.js'
import {spaceChoices} from './scelta-spazi.js'
import {handleParts} from './maniglie.js'
import {gripSketchFront,hingeEdge} from './scelta-maniglie.js'

const join=(arr,fn)=>arr.map(fn).join('')

// Proiezione Z/Y dei pezzi reali. Il frontale determina la scala,
// così al variare della sponda il riferimento resta fermo.
export function drawerElevation(m,boxes){
  const heights=new Set()
  return join(boxes,b=>{
    if(heights.has(b.sideH))return ''
    heights.add(b.sideH)
    const piece=id=>m.parts.find(p=>p.id===id)
    const side=piece(b.left),floor=piece(b.floor),face=piece(b.face)
    const front=face.xyz[2]+face.size[2],low=Math.min(b.from,floor.xyz[1],side.xyz[1])
    const high=Math.max(b.from+b.faceH,face.xyz[1]+face.size[1],side.xyz[1]+side.size[1])
    const scale=Math.min(213/(front-side.xyz[2]),100/(high-low))
    const x=z=>round(12+(front-z)*scale),y=v=>round(66+((high+low)/2-v)*scale)
    const block=(p,fill,stroke,opacity=1)=>'<rect x="'+x(p.xyz[2]+p.size[2])+'" y="'+y(p.xyz[1]+p.size[1])+
      '" width="'+round(p.size[2]*scale)+'" height="'+round(p.size[1]*scale)+'" fill="'+fill+'" fill-opacity="'+opacity+'" stroke="'+stroke+'"/>'
    const a=y(side.xyz[1]+side.size[1]),z=y(side.xyz[1]),r=x(side.xyz[2])
    const height=fmt(b.sideH)+' mm',title='Vista laterale · '+side.id+' · altezza sponda '+height
    return '<figure class="drawerSideView" aria-label="'+title+'"><figcaption>Vista laterale · '+side.id+'</figcaption>'+
      '<svg viewBox="0 0 310 132" role="img" aria-label="'+title+'">'+
      block(face,'#ecd3ae','#896444')+block(floor,'#e1c59f','#896444')+
      '<g data-side-height="'+b.sideH+'">'+block(side,'#8bd6ef','#0076a1',.58)+'</g>'+
      '<path stroke="#0076a1" fill="none" d="M'+r+' '+a+'H243 M'+r+' '+z+'H243 M238 '+a+'V'+z+
      ' M235 '+(a+3)+'l6 -6 M235 '+(z+3)+'l6 -6"/>'+
      '<text font-size="13" font-weight="600" fill="#005876" x="247" y="'+((a+z)/2+4)+'">'+height+'</text></svg></figure>'
  })
}

export function frontView(p,m,i,space){
  const frame=bayFrame(p,i),base=frame.low-frame.bottomT,height=frame.high+frame.topT-base
  const box=m.openings[i],left=box.x-frame.leftT,right=box.x+box.width+frame.rightT
  const scale=Math.min(255/(right-left),183/height),W=(right-left)*scale,X=(309-W)/2
  const y=value=>round(197-(value-base)*scale)
  const x=value=>round(X+(value-left)*scale)
  const rect=(a,b,w,h,c)=>'<rect x="'+x(a)+'" y="'+y(b+h)+'" width="'+round(w*scale)+'" height="'+round(h*scale)+'" fill="'+c+'" stroke="#685444" stroke-width=".7"/>'
  const drawn=m.parts.filter(o=>o.bay===i&&['door','drawerFace'].includes(o.role))
  const group=Array.isArray(space),idsOf=group?space:space<0?[]:[space]
  const active=new Set(idsOf.map(j=>zoneAt(p.bays[i],j)?.first))
  const selected=o=>!idsOf.length||active.has(o.space)
  const doors=drawn.filter(o=>o.role==='door'&&selected(o))
  const boxes=m.drawers.filter(o=>o.bay===i&&selected(o)),f=frontPlan(p,p.bays[i]),plate=m.hinges.find(h=>doors.some(o=>o.id===h.door))
  const bounds=idsOf.length===1?spaceBounds(p,box.ys,idsOf[0],idsOf[0],i):null
  const ids=new Set(drawn.map(o=>o.id))
  const shell=rect(left,base,right-left,height,'#d9c09e')+
    rect(box.x,frame.low,box.width,frame.high-frame.low,'#f9f6f2')+
    join(box.ys,(z,j)=>rect(box.x,frame.low+z,box.width,shelfT(p,p.bays[i],j),'#d9c09e'))
  const art=shell+join(drawn,o=>{
      const [a,b]=o.xyz,[w,h]=o.size
      const centerGrip=o.handle&&o.handle!=='edge'&&o.role==='drawerFace'
      const title=w*scale>49&&h*scale>(centerGrip?34:16)?'<text x="'+x(a+w/2)+'" y="'+(y(b+h/2)+(centerGrip?-8:3.4))+'">'+o.id+'</text>':''
      return rect(a,b,w,h,!selected(o)?'#ebe7e0':o.role==='door'?'#f1d8b6':'#eac89b')+title+gripSketchFront(o,x,y,scale)+hingeEdge(o,x,y)
    })+join(m.hinges.filter(o=>ids.has(o.door)),a=>'<circle cx="'+x(a.cup[0])+'" cy="'+y(a.cup[1])+'" r="'+Math.max(1.3,a.d*scale/2)+'" fill="#195e49"/>')+
    join(m.slides.filter(o=>o.bay===i),a=>'<path d="M'+x(a.x)+' '+y(a.y)+'h'+(a.dir*7)+'" stroke="#195e49" stroke-width="2.2"/>')
  const mark=join(idsOf,j=>{
    const {low,high}=spaceBounds(p,box.ys,j,j,i)
    if(group)return '<path d="M'+(x(right)+6)+' '+y(high)+'V'+y(low)+'" stroke="#007eb0" stroke-width="4" stroke-linecap="round"/>'
    return '<rect x="'+x(box.x)+'" y="'+y(high)+'" width="'+round(box.width*scale)+'" height="'+round((high-low)*scale)+'" fill="#0ea5e9" fill-opacity=".14" stroke="#037bb5" stroke-width="1.6"/>'
  })
  const handles=drawn.flatMap(handleParts).map(o=>rect(o.xyz[0],o.xyz[1],o.size[0],o.size[1],o.tint)).join('')
  const targets=!p.builtin&&box.ys.length?join(spaceChoices(p,i,false),([j,title])=>{
    const {low,high}=spaceBounds(p,box.ys,j,j,i)
    return '<rect data-space="'+j+'" tabindex="0" role="button" aria-label="'+title+'" aria-pressed="'+idsOf.includes(j)+'" x="'+x(box.x)+'" y="'+y(high)+'" width="'+round(box.width*scale)+'" height="'+round((high-low)*scale)+'"><title>'+title+'</title></rect>'
  }):''
  const shelfNumbers=targets?join(box.ys,(z,j)=>{
    const cy=y(frame.low+z+shelfT(p,p.bays[i],j)/2),cx=x(left)-14
    if(box.ys.some((v,k)=>k!==j&&Math.abs(v-z)*scale<14))return ''
    return '<g pointer-events="none"><path d="M'+cx+' '+cy+'H'+x(group?left:right)+'" stroke="#56788c" stroke-width="1" stroke-dasharray="4 3"/>'+
      '<circle cx="'+cx+'" cy="'+cy+'" r="10" fill="#31566d"/><text x="'+cx+'" y="'+(cy+4.4)+'" fill="white" font-size="13">'+(j+1)+'</text></g>'
  }):''
  const inner=group&&boxes.some(d=>d.coveredBy)
  const sketch=(content,title,active=false)=>{
    const crop=inner?[X-26,0,W+52,210].join(' '):'0 0 309 210'
    return '<svg viewBox="'+crop+'" role="'+(active?'group':'img')+'" aria-label="'+title+'">'+
      '<g fill="#54442d" text-anchor="middle" font-size="11">'+content+'</g></svg>'
  }
  const outside=sketch(art+handles+mark+shelfNumbers+targets,'Ante, cassetti e posizioni della ferramenta',!!targets)
  const figure=inner?'<div class="frontSketch paired"><div>'+outside+'<small>Frontali</small></div><div>'+
    sketch(shell+join(boxes,d=>{
      const o=m.parts.find(part=>part.id===d.inner),[a,b]=o.xyz,[w,h]=o.size
      const fill=d.coveredBy?'#b7e1f6':d.coverCount?'#eac89b':'#f4e3cd'
      return rect(a,b,w,h,fill)+
        (h*scale<11?'':'<text x="'+x(a+w/2)+'" y="'+(y(b+h/2)+4)+'" font-size="13" font-weight="600">'+(d.index+1)+'</text>')
    }),'Casse numerate dal basso, in azzurro i cassetti interni')+'<small>Interni in azzurro</small></div></div>':
    group?'<div class="frontSketch">'+outside+'</div>':outside
  const mass=o=>fmt(Math.round(massOf(o,p.load)*10)/10)
  const row=(label,value)=>'<div><span>'+label+'</span><b>'+value+'</b></div>'
  return '<h3>'+bayTitle(p,i)+' · vista dal fronte</h3>'+(targets?'<small>'+(group?'Seleziona gli spazi anche qui.':'Seleziona la zona sul disegno.')+' Ripiani numerati dal basso.</small>':'')+figure+
    '<div class="hw-data">'+row(bounds?(p.rows?bayTitle(p,i):spaceName(idsOf[0],box.ys.length))+' · L × H':'Luce vano L × H',fmt(box.width)+' × '+fmt(bounds?bounds.high-bounds.low:frame.high-frame.low))+
    row('Profondità utile del corpo',fmt(m.innerD))+
    (group&&doors.length?row('Ante da tagliare',doors.length):'')+
    (group&&boxes.length?row('Casse / frontali visibili',boxes.length+' / '+boxes.filter(b=>b.faceH).length):'')+
    (f.drawer?row('Spazio dietro il frontale',fmt(m.innerD+f.drawerZ))+row('Guida dal fronte mobile',fmt(p.bays[i].drawers.setback-f.drawerZ)):'')+
    (f.door&&m.parts.some(o=>o.id.startsWith('R'+(i+1)+'.')&&o.size[2]<m.innerD)?row('Rientro ripiani',fmt(f.shelfInset)):'')+
    (f.door&&plate?row('Asse basetta dal fronte',fmt(-plate.mount[2]))+
      row('Spazio libero dietro anta',fmt(-plate.mount[2]+f.doorZ-plate.plateFront)):'')+
    (boxes.length?row('Cassa L × P',fmt(boxes[0].boxW)+' × '+fmt(boxes[0].boxD))+
      row('Coppie di guide',boxes.length+' da '+fmt(boxes[0].length))+
      row('Altezze sponde',[...new Set(boxes.map(b=>fmt(b.sideH)))].join(' / '))+
      row('Larghezza frontali',fmt(drawn.find(o=>o.id===boxes[0].face).size[0]))+
      row('Frontali dal basso',boxes.filter(b=>b.faceH).map(b=>fmt(b.faceH)).join(' / '))+
      (boxes.some(b=>b.coveredBy)?row('Cassetti interni',boxes.filter(b=>b.coveredBy).length)+
        row('Gioco dietro il frontale',fmt(boxes.find(b=>b.coverCount).innerGap)+' mm'):''):'')+
    (doors.length?row(doors.length>1?'Ante · altezze':'Anta L × H × s',doors.length>1?[...new Set(doors.map(o=>fmt(o.size[1])))].join(' / '):
      [doors[0].size[0],doors[0].size[1],frontThickness(p)].map(fmt).join(' × '))+
      row(doors.length>1?'Anta più pesante':'Massa per anta','≈ '+mass(doors.reduce((a,b)=>massOf(a,p.load)>=massOf(b,p.load)?a:b))+' kg')+row('Cerniere e basette del vano',m.hinges.filter(h=>h.bay===i).length)+
      join(group&&doors.length>2?[]:doors,o=>{const hinge=m.hinges.find(h=>h.door===o.id);return hinge?row((o.inset?'Fuga cerniera ':'Sormonto ')+o.id,fmt(Math.abs(hinge.overlay))):''}):'')+
    (boxes.length&&insideFloor(p.bays[i].drawers)?row(p.bays[i].drawers.concealed?'Fondo rialzato':'Fondo interno',fmt(boxes[0].boxW-2*p.bays[i].drawers.sideT)+' × '+fmt(floorD(p.bays[i].drawers,boxes[0].boxD))):'')+
    (boxes.length&&p.bays[i].drawers.concealed?
      row('Scassi passanti',m.hardwareIssues.length?'Sospesi':m.notches.filter(n=>!n.mount&&n.bay===i).length):'')+
    row('Fori del vano',m.hardwareIssues.length?'Sospesi':m.holes.filter(o=>o.bay===i).length)+'</div>'
}
