import {Vector3} from 'three'
import {tavoleBanco} from './schede.js'
import {overlayCerniera} from './riporto.js'
import {arrivo} from './pezzi.js'
import {finestra,step,lim,mix,foglioScelto} from './regia.js'

const graphite='#314e44',oxide='#a64020',paper='#f6f5ee'
const mono='"SFMono-Regular",Consolas,"Liberation Mono",monospace'
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const between=(a,b,f)=>[mix(a[0],b[0],f),mix(a[1],b[1],f)]
export function disegna({pen:c,project:P,t,parts,models,W,H,portrait,abitata,carta,banco,area,env,focus,pan,tavola}){
  const k=lim(W/1300,.86,1.55)
  const size=portrait?11:12*k
  function line(a,b,color=graphite,weight=.9,dash=[]){
    c.beginPath();c.moveTo(...a);c.lineTo(...b)
    c.lineWidth=weight;c.strokeStyle=color;c.setLineDash(dash);c.stroke()
  }
  function text(s,p,px=size,color=graphite,ang=0,bg=false,weight=500){
    c.save();c.translate(...p);c.rotate(ang)
    c.font=weight+' '+px+'px '+mono
    c.textAlign='center';c.textBaseline='middle'
    if(bg){
      const w=c.measureText(s).width+px*.93
      c.fillStyle=bg===true?paper:bg
      c.fillRect(-w/2,-px*.77,w,px*1.54)
    }
    c.fillStyle=color;c.fillText(s,0,.5)
    c.restore()
  }
  function measure(a,b,offset,label,opacity=1,small=false){
    const d=dist(a,b)
    if(d<1)return
    const theta=Math.atan2(b[1]-a[1],b[0]-a[0]),x=Math.cos(theta),y=Math.sin(theta)
    const shift=(p,l)=>[p[0]-y*l,p[1]+x*l]
    const A=shift(a,offset),B=shift(b,offset)
    c.save();c.globalAlpha*=opacity
    for(const p of [a,b])line(shift(p,Math.sign(offset)*4),shift(p,offset+5*Math.sign(offset)),'#586e628c',.8)
    line(A,B,'#526d60b3',.8)
    for(const p of [A,B])line([p[0]-3,p[1]+3],[p[0]+3,p[1]-3],graphite,1.25)
    if(label)text(label,between(A,B,.5),small?size*.9:size,graphite,theta,true)
    c.restore()
  }
  function tag(point,offset,label,op,align=1){
    const a=P(point),b=[a[0]+offset[0]*k,a[1]+offset[1]*k],d=[b[0]+24*k*align,b[1]]
    c.save()
    c.globalAlpha*=op
    c.beginPath();c.arc(...a,3.7*k,0,Math.PI*2);c.fillStyle=oxide
    c.fill();c.lineWidth=1;c.strokeStyle=paper;c.stroke()
    line(a,b,oxide,1);line(b,d,oxide,1)
    const middle=[d[0]+(label.length*size*.32+7)*align,d[1]]
    text(label,middle,size,graphite,0,paper)
    c.restore()
  }
  const richiami=document.querySelector('#richiami')
  richiami.hidden=!env.richiami
  if(env.richiami){
    const {cx,cy,areaW,areaH}=area
    const {punti,opacita}=env.richiami
    // Il rettangolo utile cambia con le barre e le aree sicure del telefono.
    // Tieni libera anche la zona dei comandi quando si ruota lo schermo.
    const copia=document.querySelector('#copia').getBoundingClientRect()
    const sopra=(portrait?copia:document.querySelector('header').getBoundingClientRect()).bottom+8
    const sottoBarra=document.querySelector('#controlli').getBoundingClientRect().top-8
    const sx=Math.max(cx-areaW*.47,portrait?8:copia.right+8)
    richiami.style.opacity=String(opacita)
    c.save();c.globalAlpha=opacita
    for(const [i,el] of Array.from(richiami.children).entries()){
      el.hidden=!punti[i]
      if(el.hidden)continue
      const a=P(punti[i])
      const sotto=i===1
      const lato=focus===4?1:focus===3&&i===0?1:sotto&&focus===1?1:-1
      const ax=portrait?Math.min(W*.12,60):Math.min(W*.044,84)
      const ay=Math.min(H*(portrait?.091:.164),W*(portrait?.19:.111))
      const dx=el.offsetWidth/2,dy=el.offsetHeight/2
      const x=lim(a[0]+lato*ax,sx+dx,cx+areaW*.47-dx)
      const y=lim(a[1]+(sotto?ay:-ay),Math.max(cy-areaH*.42,sopra+dy),Math.min(cy+areaH*.429,sottoBarra-dy))
      el.style.left=x+'px';el.style.top=y+'px'
      const r=portrait?6:8*k
      const angolo=Math.atan2(y-a[1],x-a[0])
      const start=[a[0]+r*Math.cos(angolo),a[1]+r*Math.sin(angolo)]
      line(start,[x,y],paper,2.6)
      line(start,[x,y],graphite,1)
      c.beginPath();c.arc(...a,r,0,2*Math.PI)
      c.strokeStyle=paper;c.lineWidth=3.3;c.stroke()
      c.strokeStyle=graphite;c.lineWidth=1.25;c.stroke()
    }
    c.restore()
  }
  if(env.accessorio?.f>.85){
    const {punti,guida,f}=env.accessorio
    const nomi=guida?['Lato scocca','Lato cassetto']:['Basetta','Tazza']
    const sopra=guida?0:1
    for(const [i,pos] of punti.entries()){
      const a=P(pos),s=i===sopra?-1:1
      const b=[a[0]+s*11*k,a[1]+s*Math.min((portrait?.1:.21)*H,W*(portrait?.17:.136))]
      c.save();c.globalAlpha=step(f,.85,1)
      line(a,b,oxide,1.1)
      c.fillStyle=oxide;c.beginPath();c.arc(...a,2.9*k,0,2*Math.PI);c.fill()
      text(nomi[i],b,size,graphite,0,true,600)
      c.restore()
    }
  }
  if(env.dettaglio?.f>.87){
    const {sedi,f}=env.dettaglio
    const op=step(f,.88,1)
    for(const [i,{pos,id,profondita}] of sedi.entries()){
      const lato=i?1:-1
      const label=(portrait||W<1150?'':id+' · ')+'Mortasa '+profondita+' mm'
      const [x,y]=P(pos)
      const dx=lato*Math.min(portrait?11:24*k,W*.035)
      const dy=portrait?Math.min(34,H*.043):Math.min(61*k,H*.084)
      const b=[x+dx,y+dy]
      const centro=[b[0]+lato*(portrait?10:22*k),b[1]+size*1.25]
      c.save();c.globalAlpha=op
      c.beginPath();c.arc(x,y,3.1*k,0,Math.PI*2)
      c.fillStyle=oxide;c.fill()
      line([x,y],b,oxide,1.15)
      line(b,[centro[0],b[1]],oxide,1.15)
      text(label,centro,size,graphite,0,true)
      c.restore()
    }
  }
  if(env.baseH?.f>.86){
    const {root,f}=env.baseH
    const basi=models[3].m.parts.filter(o=>o.role==='base')
    const traversa=basi.find(o=>o.id==='Z1'),fianco=basi.find(o=>o.id==='Z3')
    const [x,,z]=fianco.xyz,[,h,d]=fianco.size
    const mondo=(x,y,z)=>root.localToWorld(new Vector3(x,y,z))
    c.save();c.globalAlpha=step(f,.87,1)
    const basso=P(mondo(x,0,z+d)),alto=P(mondo(x,h,z+d))
    const sx=alto[0]-(portrait?17:35*k)
    line(alto,[sx-5,alto[1]],graphite)
    line(basso,[sx-5,basso[1]],graphite)
    line([sx,alto[1]],[sx,basso[1]],graphite)
    text(h+' mm',[sx-size*2.5,(alto[1]+basso[1])/2],size,graphite,0,true)
    if(!portrait){
      const [a,,b]=traversa.xyz
      tag(mondo(a+traversa.size[0]*.47,h,b+traversa.size[2]/2),[31,63],'Traversa centrale',1)
    }
    c.restore()
  }
  if(focus===5&&env.quota>.88){
    const {p}=models[4],r=p.plinth.front,h=p.base,l=p.plinth.left
    const a=step(env.quota,.88,1)
    const mondo=(x,y,z)=>env.riferimento.localToWorld(new Vector3(x,y,z))
    const u=P(mondo(l,0,-r)),v=P(mondo(l,h,-r))
    c.save();c.globalAlpha=a
    const striscia=portrait?18:40*k
    measure(u,v,-striscia,h+' mm',1,true)
    const fronte=P(mondo(l,h,0))
    line(v,fronte,oxide,1.6)
    tag(mondo(l,h,-r/2),[portrait?32:72,portrait?37:63],'Rientro '+r+' mm',1)
    c.restore()
  }
  const first=(abitata?step(t,1.9,3.55):1)*(1-step(t,5.1,6.25))
  const project=step(t,1,3.85)
  if(first>.001){
    const d=portrait?17:27*k
    measure(P([0,0,0]),P([3000,0,0]),d,'3.000 mm',first)
    measure(P([0,1800,0]),P([0,0,0]),d,'1.800 mm',first)
    const a=P([3000,1800,0]),b=P([3000,1800,-400])
    const depth=first*(1-step(t,.75,2.05))
    if(depth>.01&&!portrait)tag([3000,1800,-210],[-29,-46],'400 mm',depth,-1)
    if(project*first>.001){
      c.save();c.globalAlpha=project*first
      const l=P([0,1800,0]),r=P([3000,1800,0])
      let last=25
      for(const w of [536,520,718,532,544]){
        measure(P([last,1800,0]),P([last+w,1800,0]),-d,String(w),1,true)
        last+=w+25
      }
      if(!portrait)text('PROSPETTO   /   MISURE IN MM',[(l[0]+r[0])/2,l[1]-d*2.23],size*.86)
      c.restore()
    }
  }
  if(t>14.85&&t<18.75){
    overlayCerniera({c,P,t,W,H,portrait,tavola,parts,size,k,line,text,measure})
    const a=finestra(t,17.33,17.65,18.05,18.47)
    if(!portrait)tag([28,783,-68],[32,-58],'Basetta · 4 viti',a)
  }
  if(t>19&&t<23.5){
    const op=finestra(t,19.1,19.7,21.97,22.38)
    const find=id=>parts.get(id)
    const shift=find('F1').mesh.position.x-find('F1').home.x
    const a=25+shift,b=25
    for(const z of [-50,-200,-350])line(P([a,1287.5,z]),P([b,1287.5,z]),'rgba(104,46,15,'+op*.7+')',1,[4,4])
    const x=b-arrivo(t)
    if(!portrait){
      tag([x,1291,-50],[-47,-82],'DOMINO · 8 × 40 mm',op,-1)
      const f=finestra(t,21.05,21.32,21.96,22.28)
      if(f>.001){
        const u=P([x-20,1287,-50]),v=P([x,1287,-50]),w=P([x+20,1287,-50])
        measure(u,v,39*k,'20 mm',f,true)
        measure(v,w,39*k,'20 mm',f,true)
      }
    }
  }
  if(t>28.9&&t<33.92){
    const all=finestra(t,29.8,30.8,32.2,33.92)
    for(const [i,{s,point}] of carta.fogli.entries()){
      const alpha=all
      if(alpha<.001)continue
      c.save();c.globalAlpha=alpha
      const a=P(point(0,0)),b=P(point(s.w,0)),d=P(point(0,s.h)),z=P(point(s.w,s.h))
      const head=(s.material.startsWith('MDF')?'MDF':'Betulla')+'  '+s.t+' mm'
      if(all>.01){
        const f=portrait?9.3:size*.89
        const label=portrait?s.t+' mm':String(i+1).padStart(2,'0')+'   '+head
        text(label,[(a[0]+b[0])/2,a[1]-size*1.05],f,i===foglioScelto?oxide:graphite)
      }
      for(const [l,r] of [[a,b],[a,d],[z,b],[z,d]])line(l,r,'#30473698',.9)
      c.restore()
    }
  }
  if(t>33.51&&t<42.35)tavoleBanco({c,P,t,W,H,portrait,banco,carta,size,k,text,line,measure,...area})
  if(t>=42.6&&t<47.91){
    const a=finestra(t,42.6,43.16,46.22,47.9)
    const fianco=parts.get('F1').mesh
    const centro=fianco.position.clone()
    const k=step(t,41.7,43)
    const punto=P(centro)
    c.save()
    c.globalAlpha=a
    if(k>.01)line(punto,[punto[0],punto[1]-33*k],oxide,1.25)
    text('F1',[punto[0],punto[1]-33*k],portrait?10:size,paper,0,oxide,650)
    c.restore()
  }
}
