import {operation,range,box,rect,prism,arc,shifted,capsule,ensure,catalogueDetails as types} from './dettagli.js'
import {fitOpener} from './posa-aperture.js'
import {industrialWheels} from './ruote-industriali.js'
import {isHanging} from './sospensioni.js'
import {plane} from './engine/detail-solids.js'
import {fmt,round} from './misure.js'
const metal='#546574',rubber='#242b33'
const axis=o=>o.kind==='H'?1:['V','T'].includes(o.kind)?0:2
const info=(o,s,text,cuts=[],tool='bench')=>operation(o,s,text,cuts,tool)

function wheels(s,o,p,m){
  const [W,t,D]=o.size,{diam:d,inset:i,total:h}=s
  ensure(!isHanging(p)&&!p.floorSides&&p.base===h,'Fondo e gruppo ruota devono essere alla stessa quota. Disattiva fianchi a terra e sospensioni.')
  if(s.model)return industrialWheels(s,o,m)
  ensure(h>=d+16&&Math.min(W,D)>2*i+62&&i>=d/2&&s.bore<=8&&t>=10,'Verifica altezza del gruppo, diametro, prefori e rientro delle ruote.')
  const pilot=Math.min(12,t-5)
  for(const [j,[x,z]] of [[i,D-i],[W-i,D-i],[i,i],[W-i,i]].entries()){
    const brake=s.brakes==='all'||s.brakes==='front'&&j<2
    const through=range(4,n=>prism(1,0,pilot,arc(x+(n%2?21:-21),z+(n<2?17:-17),s.bore/2)))
    const y=d/2-h
    const solids=[...through,box(x-30,-5,z-25,60,5,50,'item',metal),box(x-9,y+d/2,z-9,18,h-d-5,18,'item',metal),
      prism(0,x-12,x+12,arc(z,y,d/2),'item',rubber),prism(0,x-14,x+14,arc(z,y,d*.27),'item',metal)]
    if(brake)solids.push(box(x-14,-14,z+9,28,5,18,'item','#b75837'))
    info(o,s,'Ruota '+(j+1)+(brake?' con freno':' libera')+' Ø '+fmt(d)+' · H '+fmt(h)+' · sotto il fondo · piastra 60 × 50 · interassi 42 × 34 · 4 prefori indicativi Ø '+fmt(s.bore)+' prof. '+fmt(pilot)+'. Verifica dima reale, rotazione e portata.',solids)
  }
}
function openings(s,o){
  const k=axis(o),[u,v]=plane(k),w=o.size[u],h=o.size[v],t=o.size[k]
  const x=s.x||w/2,y=s.offset||s.y||h/2
  const ends=(loop,kind='remove',lo=0,hi=t,color)=>prism(k,lo,hi,loop,kind,color)
  const {diam:d,id}=s,r=d/2,solids=[]
  let note
  if(id==='cable'||id==='exit'){
    ensure(x>r&&x+r<w&&y+r<h&&(id==='exit'||y>r),'Foro passacavi oltre il perimetro del piano.')
    if(id==='exit'){
      solids.push(ends([[x+r,0],...arc(x,y,r,0,Math.PI),[x-r,0]]))
      note='Tacca aperta verso il retro · R '+fmt(r)+' · profondità totale '+fmt(y+r)
    }else{
      ensure(s.width<d-8&&t>=10,'Tappo incompatibile con fessura o spessore.')
      const R=r-1.5,a=Math.asin(s.width/(2*R))
      const disk=[...arc(x,y,R,a,2*Math.PI-a,48),[x,y-s.width/2],[x,y+s.width/2]]
      solids.push(ends(arc(x,y,r)),ends(disk,'item',t-6,t,'#c7a578'))
      for(const sign of [-1,1])solids.push(ends(rect(x+sign*(r-3)-3,y-7,6,14),'item',t-9,t-6,metal))
      note='Passante Ø '+fmt(d)+' · tappo Ø '+fmt(2*R)+' × 6 · uscita verso destra '+fmt(s.width)+' · due supporti interni da verificare.'
    }
  }else{
    const vent=id==='vent',a=vent?s.length:d,b=vent?s.height:d,pitch=vent?s.pitch:s.step
    const W=a+s.spacing*(s.cols-1),H=b+pitch*(s.count-1)
    ensure(a>=b&&x-W/2>0&&x+W/2<w&&y-H/2>0&&y+H/2<h&&(s.cols===1||s.spacing>a)&&(s.count===1||pitch>b),'Griglia fuori pannello o aperture sovrapposte. Controlla i passi e il numero di file.')
    for(let i=0;i<s.cols;i++)for(let j=0;j<s.count;j++){
      const X=x-W/2+a/2+s.spacing*i,Y=y-H/2+b/2+pitch*j
      const loop=vent?shifted(capsule(a,b),X,Y):arc(X,Y,r)
      solids.push(ends(loop))
      if(!vent&&(i+j)%3===0)solids.push(ends(loop,'item',0,t+45))
    }
    note=s.count+' file × '+s.cols+' colonne · passo '+fmt(s.spacing)+' × '+fmt(pitch)+' · '+
      (vent?'asole passanti '+fmt(a)+' × '+fmt(b)+' · R '+fmt(b/2)+' · area geometrica '+fmt(s.count*s.cols*((a-b)*b+Math.PI*b*b/4)/100)+' cm². Verifica il flusso richiesto':
      'fori passanti Ø '+fmt(d)+' · '+Math.floor(solids.length-s.cols*s.count)+' pioli da '+fmt(t+45)+'. Verifica gioco e ritenuta')
  }
  operation(o,s,note+' · centro gruppo '+fmt(x)+' / '+fmt(y),solids)
}

function drawers(s,m,face,board){
  const set=m.parts.filter(o=>o.drawer===face.drawer)
  const find=role=>set.find(o=>o.role===role)
  const a=find('drawerInner'),b=find('drawerBack'),f=find('drawerBottom')
  ensure(a&&b&&f&&!face.drive,'Servono un cassetto completo e un frontale libero.')
  const x=a.xyz[0],w=a.size[0],rear=b.xyz[2]+b.t,depth=a.xyz[2]-rear
  const top=face.xyz[1]+face.size[1],h=f.xyz[1]+f.size[1],t=s.thick
  const upper=Math.min(...set.filter(o=>['drawerSide','drawerInner','drawerBack'].includes(o.role)).map(o=>o.xyz[1]+o.size[1]))
  const solid=s.id==='onDrawer'
  if(s.id==='dividers'){
    const net=(w-t*(s.count-1))/s.count
    const lid=m.parts.find(o=>o.moveWith===face.id||o.coverOf===face.id)
    const height=round(Math.min(upper,lid?.xyz[1]??Infinity)-h-4)
    ensure(net>12&&height>=20&&depth>15,'Luce insufficiente per i divisori.')
    for(let j=1;j<s.count;j++){
      const o=board('Divisorio '+j,x+j*net+(j-1)*t,h,rear+1,t,height,depth-2,'V')
      o.moveWith=face.id
      info(o,s,'Inserire nel cassetto '+face.id+' · luce netta '+fmt(net)+' · posizione dal lato interno sinistro '+fmt(o.xyz[0]-x)+'. Verifica fermo e gioco.')
    }
    return
  }
  const thick=t+4,base=solid?upper-t:top-thick
  ensure(base>h+25,'Cassa troppo bassa per il piano richiesto.')
  if(solid){
    const o=board('Piano sul cassetto',x+1,base,rear+1,w-2,t,depth-2,'H')
    o.moveWith=face.id
    info(o,s,'Piano a filo interno su '+face.id+' · gioco 1 mm per lato. Prevedere appoggi o fissaggi rimovibili ai fianchi. Corsa della guida del cassetto.')
    for(const v of set.filter(o=>o.role==='drawerSide')){
      const lx=v.xyz[0]<x?v.t:-8
      info(v,s,'Due riscontri per piano '+o.id+' · quota inferiore piano '+fmt(base-v.xyz[1])+' dal basso.',
        [.2,.8].map(k=>box(lx,base-v.xyz[1]-5,rear+depth*k-v.xyz[2]-10,8,5,20,'item',metal)))
    }
  }else{
    ensure(!face.operations&&!face.recess&&!face.inset&&!face.slide,'Piano indipendente · scegli un cassetto esterno senza presa fresata sul frontale.')
    const z=face.xyz[2]+face.t
    ensure(s.travel<z-b.xyz[2]-30,'Corsa superiore alla profondità disponibile.')
    for(const v of set){
      const high=v.xyz[1]+v.size[1],end=base-(v===face?0:2)
      if(high<=end)continue
      ensure(end>v.xyz[1]+12,'Taglio incompatibile con la cassa del cassetto.')
      v.trimmedHeight=round(end-v.xyz[1])
      operation(v,s,'Rifila in alto di '+fmt(high-end)+' per il passaggio del piano. Altezza residua '+fmt(end-v.xyz[1])+'.',
        [box(0,end-v.xyz[1],0,v.size[0],high-end,v.size[2])],'tsc')
    }
    const l=face.xyz[0],r=l+face.size[0]
    const walls=m.parts.filter(o=>['side','divider'].includes(o.role)&&o.xyz[1]<=base&&o.xyz[1]+o.size[1]>=top)
    const left=walls.filter(o=>o.xyz[0]+o.t<=x).sort((a,b)=>b.xyz[0]-a.xyz[0])[0]
    const right=walls.filter(o=>o.xyz[0]>=x+w).sort((a,b)=>a.xyz[0]-b.xyz[0])[0]
    ensure(left&&right,'Mancano i montanti per le guide.')
    const X=Math.max(l,left.xyz[0]+left.t),R=Math.min(r,right.xyz[0])
    ensure(R-X-2*s.clearance>60,'Guide troppo larghe.')
    const o=board('Piano indipendente',X+s.clearance,base+2,b.xyz[2],R-X-2*s.clearance,t,z-b.xyz[2],'H')
    o.travel=s.travel;o.coverOf=face.id
    runners(o,s,left,right)
  }
}
function runners(o,s,left,right){
  const [x,y,z]=o.xyz,[w,h,d]=o.size
  info(o,s,'Corsa '+fmt(s.travel)+' · gioco per guida '+fmt(s.clearance)+' per lato · verifica finecorsa e portata. Guide indicative, forature da dima.')
  for(const side of [left,right]){
    const a=side===left?x-s.clearance:x+w
    const rear=Math.max(z,side.xyz[2])+4,front=Math.min(z+d,side.xyz[2]+side.size[2])-4
    info(side,s,'Guida per '+o.id+' · quota asse dal basso '+fmt(y+h/2-side.xyz[1])+' · confermare dima e fissaggi.',
      [box(a-side.xyz[0],y-side.xyz[1],rear-side.xyz[2],s.clearance,h,front-rear,'item',metal)])
  }
}
function ceilingRail(s,panel){
  const [w,,d]=panel.size,{length,diam,drop,offset}=s,r=diam/2
  const x=s.x||w/2,z=d-offset,left=x-length/2,right=x+length/2
  ensure(length>=80&&left>=10&&right<=w-10&&z>=25&&z<=d-25&&drop>r+15,'L’asta o le staffe superano il piano.')
  const solids=[prism(0,left,right,arc(z,-drop,r),'item',metal)]
  for(const cx of [left+20,right-20]){
    solids.push(box(cx-15,-4,z-20,30,4,40,'item',metal),box(cx-5,-drop,z-5,10,drop-4,10,'item',metal))
  }
  info(panel,s,'Asta Ø '+fmt(diam)+' × '+fmt(length)+' · asse '+fmt(drop)+' sotto il piano. Verifica staffe, fissaggi e portata.',solids)
}
function sideShelves(s,m,board){
  const bay=m.detailBays.find(a=>a.key===s.target),right=s.edge==='right'||s.edge==='partitionLeft'
  const inner=s.edge.startsWith('partition')
  const wall=m.parts.find(o=>o.id===(inner?'SV'+s.target.slice(1):bay[right?'right':'left']))
  ensure(wall,'Aggiungi prima il separatore verticale nello spazio scelto.')
  const {length:w,thick:t,depth:d,start,step,count,setback}=s
  const x=inner?(right?wall.xyz[0]-w:wall.xyz[0]+wall.size[0]):(right?bay.x+bay.width-w:bay.x),z=-setback-d
  if(inner)ensure(x>=bay.x&&round(x+w)<=round(bay.x+bay.width)&&z>=wall.xyz[2]&&round(z+d)<=round(wall.xyz[2]+wall.size[2]),'I ripiani devono rimanere entro la profondità e la luce del separatore.')
  ensure(w>=100&&w<bay.width&&d+setback<=bay.depth&&step>t&&start+(s.slots?.at(-1)??count-1)*step+t<bay.hi-bay.lo,'I ripiani laterali superano lo spazio disponibile.')
  const levels=range(count,i=>round(bay.lo+start+(s.slots?.[i]??i)*step))
  const existing=m.parts.slice()
  for(const y of levels){
    ensure(!existing.some(o=>o.xyz[0]<x+w-.001&&o.xyz[0]+o.size[0]>x+.001&&o.xyz[1]<y+t-.001&&o.xyz[1]+o.size[1]>y+.001&&o.xyz[2]<z+d-.001&&o.xyz[2]+o.size[2]>z+.001),
      'Un ripiano laterale incontra un pannello o un frontale.')
    const shelf=board('Ripiano laterale',x,y,z,w,t,d,'H')
    const origin=right?0:wall.t,reach=(right?-1:1)*w*.78,top=y-wall.xyz[1]
    const bracket=[[origin,top],[origin+reach,top],[origin,top-80]]
    const supports=[.2,.8].map(k=>{
      const center=z+d*k-wall.xyz[2]
      return prism(2,center-3,center+3,bracket,'item',metal)
    })
    info(wall,s,shelf.id+' · due mensole di sostegno. Verifica portata e fissaggi al fianco.',supports)
    wall.operations.at(-1).accessory=shelf.id
  }
}
function inBay(s,m,board){
  const b=m.detailBays.find(a=>a.key===s.target),[left,right]=[b.left,b.right].map(id=>m.parts.find(o=>o.id===id))
  const {lo,hi,width:w,x,depth:D}=b,H=hi-lo,t=s.thick,r=s.diam/2
  const tray=s.id==='pantry',desk=s.id==='desk'
  const z=Math.max(left.xyz[2],right.xyz[2],-D)+6,front=Math.min(0,...[left,right].map(o=>o.xyz[2]+o.size[2]))
  const d=front-z
  ensure(d>60&&H>40,'Vano troppo piccolo.')
  function clear(bottom,top){
    const conflict=m.parts.find(o=>o.xyz[0]<x+w-.1&&o.xyz[0]+o.size[0]>x+.1&&
      o.xyz[1]<top-.1&&o.xyz[1]+o.size[1]>bottom+.1&&o.xyz[2]+o.size[2]>z+.1)
    if(!conflict)return
    const name=conflict.detailSource?types[conflict.detailSource.variant].name:conflict.name
    throw Error(s.target+' · '+types[s.id].name+' e '+name+' occupano lo stesso spazio. '+
      'Scegli un altro spazio o rimuovi prima uno dei due da Componenti.')
  }
  if(desk||s.id==='hanger'){
    const rise=desk?t:s.diam,margin=(H-4*s.step)/2
    ensure(margin>rise/2+5&&s.step>rise+4&&d>4*(s.diam||10),'Cinque sedi non entrano nel vano. Riduci il passo o lo spessore.')
    clear(lo,hi)
    const Y=j=>lo+margin+j*s.step,centre=j=>z+d/2+(j%2?1:-1)*d*.1,idx=s.level-1
    const depth=Math.min(7,left.t-4,right.t-4)
    ensure(depth>1,'Fianchi troppo sottili per le sedi.')
    for(const o of [left,right]){
      const X=o===left?o.t-depth:0,Z=z-o.xyz[2],y=j=>Y(j)-o.xyz[1]
      const cuts=range(5,j=>prism(0,X,X+depth,desk?rect(Z,y(j)-t/2-.25,d,t+.5):arc(centre(j)-o.xyz[2],y(j),r+.25)))
      if(!desk){
        for(let j=0;j<4;j++){
          const a=centre(j)-o.xyz[2],v=y(j),dx=centre(j+1)-centre(j),k=(r+.25)/Math.hypot(s.step,dx)
          cuts.push(prism(0,X,X+depth,[[a-k*s.step,v+k*dx],[a+k*s.step,v-k*dx],[a+dx+k*s.step,v+s.step-k*dx],[a+dx-k*s.step,v+s.step+k*dx]]))
        }
        if(o===left)cuts.push(prism(0,X,X+w+2*depth,arc(centre(idx)-o.xyz[2],y(idx),r),'item'))
      }
      operation(o,s,'5 sedi · passo '+fmt(s.step)+' · prof. '+fmt(depth)+' · posizione '+s.level+(desk?' · luce '+fmt(t+.5):' · asta Ø '+fmt(s.diam)+' × '+fmt(w+2*depth)+' · aggiungere arresti e verificare montaggio.'),cuts)
    }
    if(desk){
      const a=board('Scrittoio regolabile',x-depth+.5,Y(idx)-t/2,z,w+2*depth-1,t,d,'H')
      info(a,s,'Inserisci nelle due cave al livello '+s.level+' dal basso. Verifica gioco e ritegno.')
    }
    return
  }
  const g=s.clearance
  ensure(w-2*g>100&&d>s.travel+15,'Giochi o corsa eccessivi per il vano.')
  const y=tray?lo+5:hi-t-3
  clear(tray?lo:y-2,hi)
  const o=board(tray?'Base dispensa':'Piano nascosto',x+g,y,z,w-2*g,t,d-(tray?t+2:2),'H')
  o.travel=s.travel
  runners(o,s,left,right)
  if(tray){
    const pitch=(H-t-10)/(s.count-1)
    ensure(pitch>t+30&&d>t+80,'Riduci il numero o lo spessore dei ripiani.')
    const join=(name,...args)=>{
      const part=board(name,...args);part.moveWith=o.id
      info(part,s,'Fissare al telaio '+o.id+' · corsa comune '+fmt(s.travel)+' · passo ripiani '+fmt(pitch)+' · verificare fissaggi e stabilità.')
    }
    join('Fronte dispensa',x+2,lo+2,front-t-2,w-4,H-4,t,'F')
    join('Schienale dispensa',x+g,y+t,z,w-2*g,H-2*t-10,t,'F')
    for(let j=1;j<s.count;j++)join('Ripiano dispensa '+(j+1),x+g,y+j*pitch,z+(j===s.count-1?0:t),w-2*g,t,d-t-2-(j===s.count-1?0:t),'H')
  }
}
export function accessories(list,p,m,add){
  // Prima prepara i pannelli e i tagli, infine cerca una costa libera.
  const rank=s=>s.id==='opener'?2:s.id==='dividers'?1:0
  const seen=new Set()
  let index=0
  for(const s of list.filter(s=>types[s.id].group===2).sort((a,b)=>rank(a)-rank(b))){
    const key=(['onDrawer','independent'].includes(s.id)?'cover':s.id)+s.target
    ensure(!seen.has(key),'Accessorio duplicato sul pezzo '+s.target+'.')
    seen.add(key)
    const o=m.parts.find(a=>a.id===s.target)
    let slot=0
    const board=(name,x,y,z,w,h,d,kind)=>{
      ensure([w,h,d].every(a=>a>0),'Misure del pannello accessorio incompatibili.')
      const v=add('AC'+(++index),name,'accessory',x,y,z,w,h,d,kind)
      v.detailPart=true
      v.detailSource={variant:s.id,target:s.target,slot:slot++}
      return v
    }
    if(s.id==='opener')fitOpener(s,o,p,m)
    else if(s.id==='casters')wheels(s,o,p,m)
    else if(s.id==='ceilingRail')ceilingRail(s,o)
    else if(s.id==='sideShelves')sideShelves(s,m,board)
    else if(['cable','exit','pegs','vent'].includes(s.id))openings(s,o)
    else if(['dividers','onDrawer','independent'].includes(s.id))drawers(s,m,o,board)
    else inBay(s,m,board)
  }
}
