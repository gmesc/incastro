import {Vector3} from 'three'
import {mix,step,sagomaCerniera,riportoCerniera} from './regia.js'

const verde='#163c32',ruggine='#b4461a',carta='#f9f8f0'
const interp=(a,b,f)=>a.map((v,i)=>mix(v,b[i],f))

// Dal profilo della ferramenta ai fori effettivi del modello, senza immagini
// esterne. Il passaggio dal disegno piano alle due superfici resta reversibile.
export function overlayCerniera({c,P,t,W,H,portrait,tavola,parts,size,k,line,text,measure}){
  const disegno=sagomaCerniera(t),centri=riportoCerniera(t)
  if(Math.max(disegno,centri)<.001)return
  const {piastra,flangia,h,fori}=tavola
  const centro=[W*(portrait?.5:.678),H*(portrait?(H<670?.674:.638):.499)]
  const scala=Math.min(W*(portrait?.936:.542)/160,H*(portrait?.39:.63)/108)
  const pt=(x,y)=>[centro[0]+x*scala,centro[1]-y*scala]
  const da=(x,y)=>pt(-34+x,y),a=(x,y)=>pt(34+x,y)
  const font=Math.max(9,Math.min(size,scala*3.31))
  const punto=(o,dx=0,dy=0)=>{
    const {mesh,home}=parts.get(o.part)
    const v=new Vector3(...o.point)
    if(o.kind==='plate')v.z-=dx
    else v.x-=dx
    v.y+=dy
    return P(v.sub(home).applyQuaternion(mesh.quaternion).add(mesh.position))
  }
  const quote=fori.map(o=>{
    const [x,y,z]=o.point
    const sulFianco=o.kind==='plate'
    const u=sulFianco?h.mount[2]-z:h.cup[0]-x
    const v=y-(sulFianco?h.mount:h.cup)[1]
    return {o,u,v,piano:(sulFianco?a:da)(u,v),pezzo:punto(o)}
  })
  const viti=quote.filter(q=>q.o.kind==='plate')
  const attacchi=quote.filter(q=>q.o.kind==='fix')
  const tazza=quote.find(q=>q.o.kind==='cup')
  const interasse=(righe,asse)=>Math.max(...righe.map(r=>r[asse]))-Math.min(...righe.map(r=>r[asse]))
  const passoX=interasse(viti,'u'),passoY=interasse(viti,'v'),passoTazza=interasse(attacchi,'v')
  const cerchio=(p,r,stroke,fill,sp=1)=>{
    c.beginPath();c.arc(...p,r,0,Math.PI*2);c.setLineDash([])
    if(fill){c.fillStyle=fill;c.fill()}
    c.lineWidth=sp;c.strokeStyle=stroke;c.stroke()
  }
  if(disegno>.001){
    c.save()
    c.globalAlpha=disegno
    const [x,y]=pt(-80,54),w=scala*160,altezza=scala*108
    c.shadowColor='#142b2330';c.shadowBlur=24*k;c.shadowOffsetY=9*k
    c.fillStyle=carta;c.fillRect(x,y,w,altezza)
    c.shadowBlur=0;c.shadowOffsetY=0;c.shadowColor='transparent'
    for(let i=-75;i<=75;i+=5)line(pt(i,36),pt(i,-36),'#355d4a17',.62)
    for(let i=-35;i<=35;i+=5)line(pt(-75,i),pt(75,i),'#355d4a17',.62)
    for(const v of [-38,38])line(pt(-75,v),pt(75,v),verde,.87)
    text(portrait?'CERNIERA  /  Ø 35':'CERNIERA INTERNA   /   TAZZA Ø 35',pt(-42,46),font,verde,0,false,650)
    text('DISEGNO   ·   mm',pt(56,46),font,verde)
    text('ANTA   /   '+h.door,pt(-34,-45.8),font,verde)
    text('FIANCO   /   '+h.wall,pt(34,-45.8),font,verde)
    const profilo=(punti,centro)=>{
      c.beginPath()
      punti.forEach(({x,y},i)=>c[i?'lineTo':'moveTo'](...centro(x,y)))
      c.closePath();c.setLineDash([]);c.lineWidth=1.5*k
      c.fillStyle='#e9eee5';c.fill();c.strokeStyle=verde;c.stroke()
    }
    profilo(flangia,da);profilo(piastra,a)
    for(const {o,piano} of quote){
      const cup=o.kind==='cup'
      cerchio(piano,scala*(cup?o.d/2:4.72),verde,carta,1.12*k)
      cerchio(piano,scala*(cup?o.d/2-1.8:3.4),verde,null,.77*k)
    }
    const rect=(u,v,l,d,r=1,fill='#f9faf4')=>{
      c.beginPath();c.roundRect(...pt(u,v),l*scala,d*scala,r*scala)
      c.fillStyle=fill;c.fill();c.lineWidth=1.12*k;c.strokeStyle=verde;c.setLineDash([]);c.stroke()
    }
    rect(15,9.7,38,19.4,1.48,'#d2ded6')
    rect(-31,6,51,12,1.6)
    rect(-31,10,9,20,1.2,'#e9eee5')
    rect(-13,4.1,13,8.2)
    rect(7.1,8.5,38.5,17,2.1)
    rect(9.34,6.21,32,12.42,1.55)
    for(const u of [15,31.5,46.1]){
      cerchio(pt(u,0),3.72*scala,verde,carta,k)
      line(pt(u-2,2),pt(u+2,-2),verde,k)
    }
    line(pt(-58,0),pt(58,0),'#28534092',.8,[9,3,2,3])
    const dim=(u,v,txt)=>measure(u,v,0,txt,1,true)
    for(const j of [-1,1]){
      line(da(-9.5,j*passoTazza/2),da(-33,j*passoTazza/2),'#2c574eaa',.8)
      line(a(passoX/2,j*passoY/2),a(33,j*passoY/2),'#2c574eaa',.8)
      line(a(j*passoX/2,passoY/2),a(j*passoX/2,32),'#2c574eaa',.8)
    }
    dim(da(-31,-passoTazza/2),da(-31,passoTazza/2),String(passoTazza))
    dim(a(31,-passoY/2),a(31,passoY/2),String(passoY))
    dim(a(-passoX/2,30),a(passoX/2,30),String(passoX))
    line(da(7,14),da(16,26),ruggine,k)
    text('Ø '+tazza.o.d,da(21,27),font,ruggine,0,carta,650)
    c.restore()
  }
  if(centri<.001)return
  const f=step(t,15.88,16.54)
  const moved=({piano,pezzo})=>interp(piano,pezzo,f)
  c.save()
  c.globalAlpha=centri
  for(const gruppo of [viti,attacchi]){
    const rett=gruppo.map(moved)
    if(rett.length===4)[rett[2],rett[3]]=[rett[3],rett[2]]
    for(let j=0;j<rett.length;j++)line(rett[j],rett[(j+1)%rett.length],ruggine,1.18*k,[5,4])
  }
  for(const q of quote){
    const {o}=q
    const centro=moved(q)
    const cerchioTazza=o.kind==='cup'
    if(cerchioTazza){
      c.beginPath()
      for(let j=0;j<=72;j++){
        const theta=j*Math.PI/36,dx=Math.cos(theta)*o.d/2,dy=Math.sin(theta)*o.d/2
        const pos=interp(da(dx,dy),punto(o,dx,dy),f)
        c[j?'lineTo':'moveTo'](...pos)
      }
      c.fillStyle='#b948162c';c.fill()
      c.setLineDash([]);c.lineWidth=2*k;c.strokeStyle='#fdeaaf';c.stroke()
    }
    const r=cerchioTazza?6:Math.max(3.2,o.d*scala*.65)
    cerchio(centro,r+2.1*k,carta,'#b24418',1.4*k)
    for(const [a,b] of [[1,0],[0,1]]){
      const q=r+5*k
      const da=[centro[0]-a*q,centro[1]-b*q],aB=[centro[0]+a*q,centro[1]+b*q]
      line(da,aB,ruggine,1.9*k)
      line(da,aB,carta,.93*k)
    }
  }
  if(f>.15){
    c.globalAlpha*=step(f,.15,.96)
    const descrivi=(p,s)=>{
      const base=p[1]+(portrait?H*.100:H*.211)
      line(p,[p[0],base],ruggine,1,[3,3])
      text(s,[p[0],base],portrait?10:size,verde,0,carta,600)
    }
    descrivi(punto(tazza.o,0,-tazza.o.d/2),portrait?'Ø 35 + 2 fori':'Tazza Ø 35   ·   2 fissaggi')
    descrivi(punto(viti[0].o,-viti[0].u,0),portrait?'4 fori':'4 prefori   ·   '+passoX+' × '+passoY+' mm')
  }
  c.restore()
}
