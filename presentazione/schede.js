import {finestra,step,mix,lim,foglioScelto} from './regia.js'
import {corsaCava} from './lavorazione.js'

const china='#173d33',accento='#ad4423',avorio='#fffdf7'
const fmt=n=>String(n).replace('.',',')
const daA=(a,b,f)=>a.map((v,i)=>mix(v,b[i],f))

// Tutti i richiami sono proiettati dalle coordinate del progetto. Il filetto
// arancione accompagna F1 dal nido di taglio alle tre tavole di officina.
export function tavoleBanco({c,P,t,W,H,portrait,banco,carta,size,k,text,line,measure,cx,cy,areaW,areaH}){
  const {o,immagini,fila,fori,canale,gruppi,ciclo,trapano}=banco
  const mm=Math.min(areaW/296,areaH/203)
  const x=cx-mm*138.5,y=cy-mm*95,w=mm*277,h=mm*190
  const pt=(u,v)=>[x+u*mm,y+v*mm]
  const inPiano=(a,b)=>P([a,o.t,b-o.b*.5])
  const inizio=inPiano(0,0),fine=inPiano(o.a,o.b)
  const pianoFisico=[...inizio,fine[0]-inizio[0],fine[1]-inizio[1]]
  const riga=(s,centro,fs=size)=>text(s,centro,fs,china,0,avorio,630)
  function mostra(op,fn){
    if(op<=.001)return
    c.save();c.globalAlpha*=op;fn();c.restore()
  }
  function cartaBianca(X=x,Y=y,L=w,A=h){
    c.save()
    c.shadowColor='rgba(53,44,26,.24)'
    c.shadowBlur=21*k;c.shadowOffsetY=6*k
    c.fillStyle='#fff';c.fillRect(X,Y,L,A)
    c.restore();c.strokeStyle='#39463846';c.lineWidth=.75;c.setLineDash([])
    c.strokeRect(X,Y,L,A)
  }
  function segna([X,Y,L,A],piena=.13,bordo=1.5){
    c.save()
    c.fillStyle='rgba(224,117,50,'+piena+')';c.fillRect(X,Y,L,A)
    c.lineWidth=bordo*k;c.strokeStyle=accento;c.setLineDash([])
    c.strokeRect(X,Y,L,A);c.restore()
  }
  function puntino(a,r=3.4,col=accento){
    c.beginPath();c.arc(...a,r*k,0,Math.PI*2);c.fillStyle=col;c.fill()
    c.strokeStyle=avorio;c.lineWidth=1;c.setLineDash([]);c.stroke()
  }
  function tacca(a,r){
    line([a[0]-r,a[1]],[a[0]+r,a[1]],accento,1.08)
    line([a[0],a[1]-r],[a[0],a[1]+r],accento,1.08)
  }
  function foglio(nome){
    cartaBianca()
    c.drawImage(immagini[nome],x,y,w,h)
  }
  if(t<36.15){
    const {s}=carta.fogli[foglioScelto]
    const pezzo=s.items.find(i=>i.id===o.id)
    const unit=Math.max(s.w,s.h)/730
    const ratio=262*mm/(s.w+34*unit)
    const alto=(s.h+34*unit)*ratio
    const sx=x+7.5*mm,top=cy-alto/2
    const posto=(a,b)=>[sx+(32*unit+a)*ratio,top+(32*unit+b)*ratio]
    const ritaglio=[...posto(pezzo.x,pezzo.y),pezzo.w*ratio,pezzo.h*ratio]
    const sc=208/o.a
    const sagoma=[...pt(34.5,61-o.b*sc/2),208*mm,o.b*mm*sc]
    mostra(finestra(t,33.82,34.47,35.2,35.49),()=>{
      cartaBianca()
      const font=Math.max(10,mm*4.6)
      text('PIANO DI TAGLIO',pt(42,10),font,china,0,false,700)
      text('0'+(foglioScelto+1)+' / 0'+carta.fogli.length,pt(252,10),font,china)
      line(pt(7,17.3),pt(270,17.3),china,1)
      c.drawImage(immagini.piano,sx,top,262*mm,alto)
      line(pt(7,172.7),pt(270,172.7),china,.8)
      const dida='Betulla '+s.t+' mm     ·     '+s.items.length+' pezzi     ·     '+s.cuts.length+' tagli'
      text(dida,pt(138.5,181.3),Math.max(9,mm*4.45),china)
      const passa=step(t,34.35,35.16)
      for(const [j,cut] of s.cuts.entries()){
        const f=lim(passa*s.cuts.length-j)
        if(f<=0)continue
        const a=posto(cut.x,cut.y)
        const b=posto(cut.x+(cut.axis==='y'?cut.length:0),cut.y+(cut.axis==='x'?cut.length:0))
        line(a,daA(a,b,f),f<1?'#f68437':'#c1683eb3',f<1?3.7*k:1.27*k)
        if(f<1)puntino(daA(a,b,f))
      }
    })
    mostra(finestra(t,35.23,35.55,35.8,36.06),()=>{
      // La camera e la carta usano la stessa proiezione mentre il profilo
      // riempie il banco. Si allontanano solo le parti esterne del foglio.
      if(t>=35.79){
        const z=pianoFisico[2]/(208*mm)
        c.beginPath();c.rect(x-8,y-8,w+16,h+16);c.clip()
        c.translate(inizio[0],inizio[1]);c.scale(z,z);c.translate(-sagoma[0],-sagoma[1])
      }
      foglio('tagli')
      segna([...pt(4,104),269*mm,7.45*mm],.18,.9)
    })
    mostra(finestra(t,34.38,34.72,35.93,36.13),()=>{
      const viaggio=step(t,35.19,35.56),uscita=step(t,35.79,35.99)
      const box=t<35.79?daA(ritaglio,sagoma,viaggio):pianoFisico
      const [X,Y,L,A]=box
      const centrale=step(t,35.18,35.31)*(1-step(t,35.49,35.65))
      mostra(centrale,()=>{c.fillStyle='#f6e3c9';c.fillRect(...box)})
      segna(box,.045+.16*centrale,1.72)
      mostra(Math.max(centrale,uscita),()=>text(o.id,[X+L/2,Y+A/2],size*1.15,avorio,0,accento,700))
    })
  }
  // La riga relativa a S1 resta leggibile accanto all'utensile.
  mostra(finestra(t,36.01,36.23,36.78,36.95),()=>{
    const a=inPiano(canale.start,o.b-canale.offset-canale.width/2)
    const b=inPiano(canale.start+canale.length,o.b-canale.offset-canale.width/2)
    const f=corsaCava(t)
    line(a,b,'#935125c4',1.1,[4,5])
    line(a,daA(a,b,f),accento,1.7)
    const q=daA(a,b,f)
    puntino(q)
    measure(a,b,portrait?18:32*k,fmt(canale.length)+' mm')
    const larghezza=lim(areaW*.87,0,1100),altezza=larghezza*18/271
    const X=cx-larghezza/2,Y=cy-areaH*.378
    cartaBianca(X-5,Y-4,larghezza+10,altezza+8)
    estratto(immagini.tagli,3,94.6,271,18,X,Y,larghezza,altezza)
    segna([X,Y+altezza*.512,larghezza,altezza*.43],.16,.75)
    riga('F1  /  S1    '+fmt(canale.width)+' × '+canale.depth+' mm',[cx,Y+altezza+size*1.65])
  })
  // La seconda scheda ha la figura verticale. I centri, numerati da 1 a 8,
  // raggiungono il pannello disteso senza invertire fronte e retro.
  if(t>36.74&&t<37.98){
    const op=finestra(t,36.76,36.96,37.055,37.29)
    mostra(op,()=>{foglio('fori');segna([...pt(128,44),147*mm,67.6*mm],.09,.85)})
    mostra(finestra(t,36.94,37.075,37.73,37.89),()=>{
      const f=step(t,37.025,37.2)
      for(const [i,foro] of fori.entries()){
        const scala=103/o.a
        const da=pt(63+(foro.u-o.b/2)*scala,142.5-foro.v*scala)
        const a=daA(da,inPiano(foro.v,foro.u),f)
        if(a[0]<cx-areaW*.5||a[0]>cx+areaW*.5||Math.abs(a[1]-cy)>areaH*.44)continue
        const fatto=i<trapano.i||i===trapano.i&&trapano.scavo>=foro.depth
        const r=(i===trapano.i?7.5:4.9)*k
        if(!fatto)tacca(a,r*1.5)
        c.strokeStyle=fatto?china:accento;c.lineWidth=1.4;c.beginPath()
        c.setLineDash([]);c.arc(...a,r,0,2*Math.PI);c.stroke()
      }
    })
    mostra(finestra(t,37.12,37.32,37.71,37.88),()=>{
      const L=Math.min(areaW*.58,areaH*.82),X=cx-L/2,Y=cy+areaH*.205
      const blocco=trapano.i<4?0:4
      const A=L*8.45/147
      const tabella=()=>{cartaBianca(X-5,Y-5,L+10,5*A+10)
        estratto(immagini.fori,128,36,147,8,X,Y,L,A)
        estratto(immagini.fori,128,44+8.45*blocco,147,8.45*4,X,Y+A,L,4*A)
        segna([X,Y+(trapano.i-blocco+1)*A,L,A],.2,.89)
      }
      if(L>=335)tabella()
      const info=fori[trapano.i]
      riga('F1  /  '+(trapano.i+1)+' di '+fori.length+'    Ø '+fmt(info.d)+' × '+info.depth+' mm',[cx,Y-1.65*size])
      if(L<335)riga('U '+info.u+'   ·   V '+info.v+' mm',[cx,Y+.5*size])
    })
  }
  function estratto(img,a,b,w,h,x,y,L,A){
    const du=img.naturalWidth/277,dv=img.naturalHeight/190
    c.drawImage(img,a*du,b*dv,w*du,h*dv,x,y,L,A)
  }
  // La tavola DOMINO passa dalla carta al legno, sulla stessa faccia.
  if(t>37.74&&t<38.8){
    const f=step(t,38.21,38.45)
    mostra(finestra(t,37.76,37.98,38.21,38.45),()=>{
      foglio('mortase')
      const j=gruppi.findIndex(g=>g.code===fila.code)
      segna([...pt(1,131.55+6.35*j),275*mm,6.35*mm],.22,.98)
    })
    mostra(finestra(t,37.97,38.16,38.35,38.59),()=>{
      const scala=135/o.a
      const sagoma=[...pt(14.5,66-o.b*scala/2),135*mm,o.b*scala*mm]
      const [X,Y,L,A]=sagoma
      const angoli=[[X,Y],[X+L,Y],[X+L,Y+A],[X,Y+A]]
      const legno=[inizio,inPiano(o.a,0),fine,inPiano(0,o.b)]
      const contorno=angoli.map((p,i)=>daA(p,legno[i],f))
      for(const [i,a] of contorno.entries())line(a,contorno[(i+1)%4],accento,1.2*k)
      for(const {z} of fila.centers){
        const a=daA(pt(14.5+fila.at*scala,66+(z-o.b*.5)*scala),inPiano(fila.at,z),f)
        puntino(a,3.3)
        if(f>.1)mostra(f,()=>{
          line(a,[a[0]+24*k,a[1]],accento,1)
          riga(z+' mm',[a[0]+53*k,a[1]])
        })
      }
    })
  }
  mostra(finestra(t,38.58,38.84,41.25,41.54),()=>{
    // Richiamo della riga in corso con lo stesso zero della tavola.
    const X=cx-areaW*.313,Y=cy-areaH*(portrait?.29:.265)
    const L=Math.min(areaW*.272,246*k)
    const px=Math.min(size,L/14)
    if(!portrait&&L>148){
      cartaBianca(X-L/2,Y-3.8*px,L,7.62*px)
      text('F1   /   '+fila.code,[X,Y-2.29*px],px,china,0,false,680)
      const sx=X-L*.405,dx=X+L*.405
      line([sx,Y],[dx,Y],china,.9)
      for(const [i,{z}] of fila.centers.entries()){
        const a=[mix(sx,dx,z/fila.span),Y]
        puntino(a,i===ciclo.i?5:3.4,i===ciclo.i?accento:i<ciclo.n?china:'#adbbb6')
        text(String(z),[a[0],Y+px*1.27],px,i===ciclo.i?accento:china,0,false,650)
      }
      text('mm dal fronte',[X,Y+px*2.62],px*.91,china)
    }
    const r=Math.min(areaW*(portrait?.14:.118),areaH*.176)
    const centro=[cx+areaW*(portrait?.331:.305),cy-areaH*(portrait?.226:.218)]
    const [x0,y0]=centro
    const a=inPiano(fila.at,ciclo.distanza)
    const connettore=[x0-r*.69,y0+r*.72]
    line(a,[a[0]+(x0-a[0])*.55,a[1]],accento,1.14,[3,3])
    line([a[0]+(x0-a[0])*.55,a[1]],connettore,accento,1.14,[3,3])
    puntino(a,3.3)
    sezione({c,centro,r,fila,ciclo,spessore:o.t})
    const fs=Math.min(size,Math.max(9.4,r*.165))
    riga((ciclo.i+1)+' / 3   ·   '+fila.centers[ciclo.i].z+' mm',[x0,y0+r+fs*1.38],fs)
    riga('Ø '+fila.d+' · prof. '+fila.depth,[x0,y0+r+fs*3.05],fs)
  })
  mostra(finestra(t,41.53,41.84,41.97,42.035),()=>{
    const schiena=o.b-canale.offset-canale.width/2
    const bordo=inPiano(0,schiena)
    line(bordo,inPiano(canale.start+canale.length,schiena),'#914927cf',1.5)
    for(const [i,g] of gruppi.entries()){
      const a=inPiano(g.at,g.centers[0].z)
      const b=inPiano(g.at,g.centers.at(-1).z)
      line(a,b,'#a64020a6',.95,[3,3])
      for(const {z} of g.centers)puntino(inPiano(g.at,z),portrait?2.4:3)
      const v=inPiano(g.at,0)
      const label=[v[0],v[1]-Math.min(size*2.6,H*.039)]
      line(a,label,accento,.92)
      text(g.other,label,size,i===1?avorio:china,0,i===1?accento:avorio,650)
    }
    const centro=inPiano(o.a*.5,o.b)
    riga('F1   ·   4 × 3 mortase   ·   8 prefori',[centro[0],centro[1]+size*2.65])
  })
}

// Sezione locale attraverso l'asse della fresa. Il fondo resta fermo durante
// il ritorno della slitta. Il passo delle impiallacciature distingue la betulla.
function sezione({c,centro:[x,y],r,fila,ciclo,spessore}){
  c.save()
  c.translate(x,y)
  c.beginPath();c.arc(0,0,r,0,2*Math.PI)
  c.fillStyle=avorio;c.fill();c.strokeStyle='#274f42';c.setLineDash([]);c.lineWidth=1.4;c.stroke()
  c.clip()
  const s=r/22
  c.scale(s,s)
  c.fillStyle='#24463d';c.fillRect(-24,-24,48,48)
  const superficie=-8.6
  for(let j=0;j<15;j++){
    const q=spessore/15
    c.fillStyle=j%2?'#caa578':'#f6dcb3'
    c.fillRect(-23,superficie+j*q,46,q+.05)
    c.fillStyle='#845231';c.fillRect(-23,superficie+(j+1)*q-.09,46,.15)
  }
  const w=fila.centers[ciclo.i].width
  c.fillStyle='#172925';c.fillRect(-w/2,superficie,w,ciclo.scavo)
  c.strokeStyle='#ef9a65';c.setLineDash([.9,.85]);c.lineWidth=.32
  c.strokeRect(-w/2,superficie,w,fila.depth)
  c.translate(ciclo.oscillazione,superficie+ciclo.profondita-9*ciclo.solleva)
  const gr=c.createLinearGradient(-fila.d/2,0,fila.d/2,0)
  for(const [o,v] of [[0,'#546166'],[.3,'#f7f9f5'],[.52,'#becaca'],[.81,'#dce3de'],[1,'#768480']])gr.addColorStop(o,v)
  c.fillStyle=gr;c.fillRect(-fila.d/2,-40,fila.d,40)
  c.fillStyle='#758489';c.setLineDash([])
  for(let i=0;i<2;i++){
    const a=-2-i*4.8
    c.beginPath();c.moveTo(-4,a-2);c.bezierCurveTo(-1.7,a,1,a+.5,4,a)
    c.lineTo(4,a+1.4);c.bezierCurveTo(.1,a+2,-2,a+1,-4,a-.3);c.fill()
  }
  c.restore()
}
