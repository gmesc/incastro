import {arc,prism,rect,operation,ensure} from './dettagli.js'
import {fmt,round} from './misure.js'

// Riferimento sul contatto. U cresce dalla spalla verso il fondo della
// sede, V attraversa lo spessore del pezzo entrante, Z va verso il fronte.
export function joinPanels(s,parts,contact){
  const find=id=>parts.find(o=>o.id===id)
  const a=find(contact.edge),b=find(contact.face)
  const k=a.kind==='H'?0:1,j=1-k
  const sign=['sx','basso'].includes(contact.end)?-1:1
  const u=a.xyz[k]+(sign===1?a.size[k]:0)
  const v=a.xyz[j],t=a.t,T=b.t
  const front=Math.min(...[a,b].map(o=>o.xyz[2]+o.size[2])),rear=Math.max(a.xyz[2],b.xyz[2]),L=front-rear
  const U=(o,x)=>u+sign*x-o.xyz[k],V=(o,y)=>v+y-o.xyz[j],Z=(o,z)=>z-o.xyz[2]
  const profile=(o,loop,kind,lo=rear,hi=front)=>prism(2,Z(o,lo),Z(o,hi),
    loop.map(([x,y])=>k?[V(o,y),U(o,x)]:[U(o,x),V(o,y)]),kind)
  const section=(o,loop,kind,v0=0,v1=t)=>prism(j,V(o,v0),V(o,v1),
    loop.map(([x,z])=>k?[Z(o,z),U(o,x)]:[U(o,x),Z(o,z)]),kind)
  const drill=(o,x0,x1,z,r,kind)=>prism(k,...[U(o,x0),U(o,x1)].sort((x,y)=>x-y),
    arc(z,t/2,r).map(([z,y])=>k?[V(o,y),Z(o,z)]:[Z(o,z),V(o,y)]),kind)
  let ext=0,info='',tool='router'
  const A=[],B=[]
  const match=(loop,lo,hi)=>{
    A.push(profile(a,loop,'add',lo,hi))
    B.push(profile(b,loop,'remove',lo,hi))
  }
  ensure(L>10&&[a,b].every(o=>!o.bevel&&!o.mitres?.length&&!o.blank),'Il contatto richiede coste piane libere da smussi e bordi applicati.')
  const {id,depth:d}=s
  if(['groove','upright','rebate','tail'].includes(id)){
    ensure(d<T,'La sede supera lo spessore di '+b.id+'.')
    ext=d
    if(id==='tail'){
      const h=t*.2
      match([[0,h],[d,0],[d,t],[0,t-h]])
      info='Sede scorrevole · imbocco '+fmt(t-2*h)+' · fondo '+fmt(t)+' · prof. '+fmt(d)+' · inserimento lungo Z.'
    }else{
      match(rect(0,0,d,t))
      info='Sede '+fmt(t)+' × '+fmt(d)+' · residuo '+fmt(T-d)+' · sviluppo '+fmt(L)+'.'
    }
  }else if(['tenon','wedge'].includes(id)){
    const w=s.width,z=(front+rear-w)/2,th=round(t*.55)
    ensure(w<L-12,'Tenone troppo largo per la profondità disponibile.')
    ext=T+s.projection
    const tab=rect(0,(t-th)/2,ext,th)
    A.push(profile(a,tab,'add',z,z+w))
    B.push(profile(b,rect(0,(t-th)/2,T,th),'remove',z,z+w))
    info='Tenone '+[ext,th,w].map(fmt).join(' × ')+' · sporgenza '+fmt(s.projection)+' · mortasa passante.'
    if(id==='wedge'){
      const size=Math.min(18,w*.5),start=z+(w-size)/2
      const taper=[[T,-12],[T+6,-12],[T+10,t+12],[T,t+12]]
      A.push(profile(a,taper,'remove',start,start+size),profile(a,taper,'item',start,start+size))
      info+=' Cuneo a contrasto · sezione 6–10 · lunghezza '+fmt(t+24)+' · larghezza '+fmt(size)+' · adattare la tenuta su provino.'
    }
  }else if(id==='lap'){
    ext=T
    match(rect(0,0,T,t),rear,rear+L/2)
    info='Sovrapposizione a mezzo legno · metà posteriore sul pezzo entrante e metà anteriore sul ricevente · arresto a '+fmt(L/2)+' dal retro comune.'
  }else if(id==='miter'||id==='spline'){
    ensure(t===T,'I due spessori devono coincidere per il taglio a 45°.')
    const high=Math.abs(v+t-b.xyz[j]-b.size[j])<.001
    const map=loop=>loop.map(([x,y])=>[x,high?y:t-y])
    ext=T
    match(map([[0,0],[T,t],[0,t]]))
    info='Punte lunghe all’esterno · tagli complementari a 45° su entrambi i pezzi.'
    tool='bevel'
    if(id==='spline'){
      const h=s.band/Math.sqrt(2),r=t*.88
      ensure(h<t*.4,'Chiave troppo spessa per il contatto.')
      const key=map([[0,r-h],[r-h,0],[r+h,0],[0,r+h]])
      const z=front-Math.min(L/2,24)
      A.push(profile(a,key,'remove',z,front))
      B.push(profile(b,key,'remove',z,front),profile(b,key,'item',z,front))
      info+=' Chiave diagonale '+fmt(s.band)+' · sede frontale prof. '+fmt(front-z)+' · sagoma in tavola.'
    }
  }else if(['finger','dovetail'].includes(id)){
    ext=T
    const pitch=L/s.teeth,fl=id==='finger'?0:Math.min(T*.2,pitch*.2)
    ensure(pitch>=5,'Passo troppo ridotto. Diminuisci le suddivisioni.')
    for(let i=0;i<s.teeth;i+=2){
      const z=rear+pitch*i,e=z+pitch
      const shape=[[0,z],[T,i?z-fl:z],[T,i+1===s.teeth?front:e+fl],[0,e]]
      A.push(section(a,shape,'add'))
      B.push(section(b,shape,'remove'))
    }
    info=fmt(s.teeth)+' suddivisioni · passo '+fmt(pitch)+' · sviluppo '+fmt(L)+' · profondità '+fmt(T)+(fl?' · allargamento per lato '+fmt(fl):'')+'.'
  }else if(id==='peg'){
    const depth=Math.min(20,a.size[k]/3)
    ensure(s.diam<t&&s.spacing+s.diam<L&&s.spacing>s.diam,'Spine incompatibili con spessore o interasse.')
    for(const dir of [-1,1]){
      const z=(front+rear+s.spacing*dir)/2
      A.push(drill(a,-depth,0,z,s.diam/2,'remove'))
      B.push(drill(b,0,T,z,s.diam/2,'remove'),drill(b,-depth,T,z,s.diam/2,'item'))
    }
    info='Due spine Ø '+fmt(s.diam)+' × '+fmt(T+depth)+' · interasse '+fmt(s.spacing)+' · '+b.id+' passante · '+a.id+' cieco '+fmt(depth)+'.'
    tool='bench'
  }else{
    info='Testa a vista su spigolo a squadra. Verificare fissaggio e tenuta prima del montaggio.'
    tool='bench'
  }
  if(ext){
    a.a=round(a.a+ext)
    a.detailExtension??=[0,0]
    a.detailExtension[sign>0?1:0]=ext
  }
  const link=a.id+' ↔ '+b.id+' · '
  operation(a,s,link+'Costa '+contact.end+' · '+info+(ext?' Maggiorazione '+fmt(ext)+' sul grezzo.':''),A,tool)
  operation(b,s,link+'Faccia '+contact.side+' · '+info,B,tool)
}
export function crossRail(s,m){
  const bay=m.detailBays.find(a=>a.key===s.target),[a,b]=[bay.left,bay.right].map(id=>m.parts.find(o=>o.id===id))
  const y=bay.lo+(s.y||((bay.hi-bay.lo)/2)),z=-s.offset,r=s.diam/2
  ensure(y-r>bay.lo&&y+r<bay.hi&&s.offset>r&&s.offset+r<bay.depth,'Traverso fuori dal vano.')
  const length=bay.width+a.t+b.t
  for(const o of [a,b]){
    const path=arc(z-o.xyz[2],y-o.xyz[1],r)
    const cuts=[prism(0,0,o.t,path)]
    if(o===a)cuts.push(prism(0,0,length,path,'item'))
    operation(o,s,'Traverso '+a.id+' ↔ '+b.id+' · Ø '+fmt(s.diam)+' × '+fmt(length)+' · foro passante, centro dal basso '+fmt(y-o.xyz[1])+' · dal fronte '+fmt(s.offset),cuts,'bench')
  }
}
