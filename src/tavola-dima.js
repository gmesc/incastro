import {pointAt,mmAt} from './dime-ferramenta.js'
import {fmt} from './misure.js'
import {whenClosed} from './runtime/dialog.js'

// Lo zoom è soltanto fotografico. Nessuna conversione di pixel in mm
// passa dal rapporto fra dimensione della finestra e pagina stampata.
function bounds({jig,frame,source,profile}){
  if(source){
    const {width:w,height:h}=source.sheet.view
    return {x:w/2,y:h/2,w,h}
  }
  const guide=['case','box'].includes(jig.key),r=jig.cup?jig.cup/2:0
  const {x=0,y=0,w=0,h=0}=jig.cut||{}
  const pts=[...jig.points,[-r,-r],[r,r],[x+w,y+h],[0,0]]
  if(guide)pts.push([Number(String(profile.values['r.length']).replace(',','.'))||300,0])
  if(jig.key==='cup')pts.push([jig.points[0][0]+jig.diameter/2,-jig.diameter/2],[0,jig.diameter/2])
  if(jig.key==='rail')pts.push([220,36])
  const coords=pts.map(pt=>pointAt(frame,pt))
  const xs=coords.map(q=>q[0]),ys=coords.map(q=>q[1])
  const left=Math.min(...xs),top=Math.min(...ys),right=Math.max(...xs),bottom=Math.max(...ys)
  return {x:(left+right)/2,y:(top+bottom)/2,w:Math.max(70,(right-left)*1.2),h:Math.max(60,(bottom-top)*1.15)}
}

export function drawingBoard(canvas,{tap,drag,describe,onZoom}){
  const ctx=canvas.getContext('2d')
  let state,box,zoom=1,w=0,h=0,s=1,pan,focus,hover,ghost
  const screen=([x,y])=>[w/2+(x-box.x)*s,h/2+(y-box.y)*s]
  const point=([x,y])=>[box.x+(x-w/2)/s,box.y+(y-h/2)/s]
  const eventPoint=e=>{
    const r=canvas.getBoundingClientRect()
    return [(e.clientX-r.left)*w/r.width,(e.clientY-r.top)*h/r.height]
  }
  const ink='#164669',active='#006da1',mark='#067553',copper='#ad4912'
  function path(points,color,width=1,dash=[],fill=''){
    ctx.beginPath()
    points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y))
    if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill()}
    ctx.setLineDash(dash);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
    ctx.setLineDash([])
  }
  function label(x,y,t,color=ink,bg='rgba(255,255,255,.9)'){
    ctx.font='500 12px system-ui, sans-serif'
    ctx.textAlign='center';ctx.textBaseline='middle'
    const n=ctx.measureText(t).width
    ctx.fillStyle=bg;ctx.fillRect(x-n/2-3,y-8,n+6,16)
    ctx.fillStyle=color;ctx.fillText(t,x,y)
  }
  function ring(p,r,color,fill='',lw=1.6,dash=[]){
    ctx.beginPath();ctx.arc(...p,Math.max(1.8,r),0,2*Math.PI)
    if(fill){ctx.fillStyle=fill;ctx.fill()}
    ctx.strokeStyle=color;ctx.lineWidth=lw;ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([])
  }
  const plot=uv=>screen(pointAt(state.frame,uv))
  function grid(){
    const step=[.1,.2,.5,1,2,5,10,20,25,50,100,200,500,1000,2000].find(n=>n*s>=38)||5000
    const [left,top]=point([0,0]),[right,bottom]=point([w,h])
    for(let i=Math.ceil(left/step);i<=Math.floor(right/step);i++){
      const [x]=screen([step*i,0])
      path([[x,0],[x,h]],'#e1eaf0')
      if(i)label(x,h-12,fmt(step*i),'#51738a')
    }
    for(let j=Math.ceil(top/step);j<=Math.floor(bottom/step);j++){
      const y=screen([0,step*j])[1]
      path([[0,y],[w,y]],'#e1eaf0')
      if(j&&y<h-25)label(24,y,fmt(step*j*(state.frame.down?1:-1)),'#51738a')
    }
    label(23,h-12,'mm')
  }
  function axes(){
    const {frame,source}=state,o=plot([0,0])
    for(const [i,name] of ['X','Y'].entries()){
      const unit=plot(i?[0,1]:[1,0]),angle=Math.atan2(unit[1]-o[1],unit[0]-o[0])
      const shift=(d,a=0)=>[o[0]+d*Math.cos(angle+a),o[1]+d*Math.sin(angle+a)]
      const r=Math.max(w,h)*4
      path([shift(-r),shift(r)],source?'#0476a9aa':'#6590ad',1.2,[6,4])
      path([shift(0),shift(33)],active,1.8)
      path([shift(26,-.13),shift(33),shift(26,.13)],active,1.8)
      label(...shift(46),name,active)
    }
    ring(o,3.5,active,'white')
  }
  function draw(){
    if(!state||!canvas.clientWidth||!canvas.clientHeight)return
    const factor=Math.min(devicePixelRatio||1,2)
    w=canvas.clientWidth;h=canvas.clientHeight
    if(canvas.width!==Math.round(w*factor)||canvas.height!==Math.round(h*factor)){
      canvas.width=Math.round(w*factor);canvas.height=Math.round(h*factor)
    }
    ctx.setTransform(factor,0,0,factor,0,0)
    const {source,jig,frame,selected,first,mode,snap,measured}=state
    s=Math.max(.00001,Math.min(Math.max(1,w-48)/box.w,Math.max(1,h-36)/box.h)*zoom)
    ctx.fillStyle=source?'#edf2f6':'#fff';ctx.fillRect(0,0,w,h)
    if(source){
      const {width,height}=source.sheet.view
      ctx.drawImage(source.canvas,...screen([0,0]),width*s,height*s)
      if(snap&&mode!=='pan')for(const q of source.sheet.circles){
        const p=screen([q.x,q.y])
        if(p[0]<0||p[0]>w||p[1]<0||p[1]>h)continue
        ring(p,2.3,'#1575ac','#fff',1)
      }
    }else grid()
    if(frame.origin&&frame.mm>0){
      const pixels=s/frame.mm
      axes()
      if(jig.cup){
        const p=plot([0,0]),r=jig.cup/2*pixels
        ring(p,r,ink,'#54819d13',1.6,[5,3])
        if(!source)label(p[0],p[1]+r*.6,'Ø '+fmt(jig.cup))
      }
      if(jig.key==='cup'){
        const x=jig.points[0][0],p=plot([x,0]),r=jig.diameter/2*pixels
        if(!source)path([plot([0,-jig.diameter*.75]),plot([0,jig.diameter*.75])],ink,2)
        path([plot([0,0]),p],copper,1.5,[5,3])
        ring(p,r,mark,'#14876324',1.8)
        ring(p,2,mark,mark,1)
        if(!source){
          label(p[0],p[1]-r*.52,'Ø '+fmt(jig.diameter))
          label(p[0],p[1]+r*.52,'X '+fmt(x))
        }
      }else if(jig.cut){
        const {x,y,w:a,h:b}=jig.cut
        if(a&&b){
          path([[x,y],[x+a,y],[x+a,y+b],[x,y+b],[x,y]].map(plot),copper,2,[],'#ffb45b42')
          label(...plot([x+a/2,y+b/2]),fmt(a)+' × '+fmt(b),copper)
        }
      }else if(!source||!jig.auto)jig.points.forEach((uv,i)=>{
        const p=i===focus?.index&&ghost?screen(ghost):plot(uv)
        const r=Math.max(3,jig.diameter*pixels/2),current=selected===i
        const color=current?copper:jig.auto?'#57738a':mark
        if(current)ring(p,r+4,copper,'#e989220f',1.3)
        ring(p,r,color,current?'#ed89263d':'#14876329',1.8,jig.auto?[3,2]:[])
        ring(p,1,color,color,1)
        label(p[0]+Math.max(11,Math.min(35,r+7)),p[1]-10,''+(i+1),color)
        if(current&&!source)label(p[0]-43,p[1]-14,uv.map(fmt).join(' / '),color)
      })
    }
    const pair=first?[first,hover]:measured
    if(pair?.[0]){
      const [a,b]=pair
      if(b){
        if(first&&mode==='trace'&&jig.cut&&frame.origin){
          const [x,y]=mmAt(frame,a),[u,v]=mmAt(frame,b)
          path([[x,y],[u,y],[u,v],[x,v],[x,y]].map(plot),copper,1.5,[5,3])
        }else{
          if(first&&mode==='trace'&&jig.key==='cup')ring(screen(a),s*Math.hypot(b[0]-a[0],b[1]-a[1]),copper,'#ffb45b24',1.5,[4,3])
          path([screen(a),screen(b)],copper,1.8,[6,3])
        }
        ring(screen(b),4,copper,'white')
      }
      ring(screen(a),4,copper,'white')
    }
    if(hover&&source&&mode!=='pan')ring(screen(hover),6,active,'#18a3e620',1)
  }
  function show(next,reset=false){
    state=next
    if(reset||!box){box=bounds(state);zoom=1;hover=ghost=null;onZoom(zoom)}
    canvas.dataset.mode=state.mode
    draw()
  }
  function changeZoom(factor,where=[w/2,h/2]){
    if(!state)return
    if(!factor)return show(state,true)
    const a=point(where),newZoom=Math.min(40,Math.max(.35,zoom*factor))
    box.x=a[0]-(a[0]-box.x)*zoom/newZoom
    box.y=a[1]-(a[1]-box.y)*zoom/newZoom
    zoom=newZoom
    onZoom(zoom);draw()
  }
  function snapTo(p){
    if(!state.source||!state.snap||state.jig.key==='cup'&&state.mode==='trace'&&state.first)return p
    let best=10/s,closest=p
    for(const {x,y} of state.source.sheet.circles){
      const d=Math.hypot(x-p[0],y-p[1])
      if(d<best){best=d;closest=[x,y]}
    }
    return closest
  }
  canvas.addEventListener('wheel',e=>{
    e.preventDefault()
    changeZoom(e.deltaY>0?.83:1.2,eventPoint(e))
  },{passive:false})
  canvas.onpointerdown=e=>{
    if(!state||!e.isPrimary||e.button===2)return
    const p=eventPoint(e),{jig,mode,frame}=state
    canvas.setPointerCapture(e.pointerId)
    if(mode==='pan'||e.shiftKey||e.button===1){pan={p,x:box.x,y:box.y};return}
    let index=-1,best=10
    if(mode==='trace'&&jig.key!=='cup'&&frame.origin&&(!state.source||!jig.auto))jig.points.forEach((uv,i)=>{
      const [x,y]=plot(uv),d=Math.hypot(x-p[0],y-p[1])
      if(d<best){best=d;index=i}
    })
    focus={p,index}
  }
  canvas.onpointermove=e=>{
    if(!state||!e.isPrimary)return
    const p=eventPoint(e)
    if(pan){
      box.x=pan.x-(p[0]-pan.p[0])/s;box.y=pan.y-(p[1]-pan.p[1])/s
      hover=null
    }else{
      hover=snapTo(point(p))
      if(focus?.index>=0)ghost=hover
      describe(state.frame.origin?mmAt(state.frame,hover):null)
    }
    draw()
  }
  canvas.onpointerup=e=>{
    if(!e.isPrimary)return
    const q=focus,p=eventPoint(e)
    focus=pan=ghost=null
    if(!q||!state)return
    const d=Math.hypot(p[0]-q.p[0],p[1]-q.p[1]),at=snapTo(point(p))
    if(q.index>=0&&d>=4)drag(q.index,at)
    else if(d<6)tap(at,q.index)
    draw()
  }
  canvas.onpointercancel=()=>{focus=pan=ghost=null;draw()}
  canvas.onpointerleave=()=>{if(!pan&&!focus){hover=null;describe(null);draw()}}
  const observer=new ResizeObserver(draw)
  observer.observe(canvas)
  whenClosed(canvas,()=>{observer.disconnect();state=null})
  return {show,zoom:changeZoom}
}
