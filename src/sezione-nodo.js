import {channelFaces,routesOf} from './cave.js'
import {esc} from './shop-dati.js'
import {round,fmt} from './misure.js'
import {cmd,kv} from './scelte-ui.js'

// Sezione perpendicolare alla fila nel centro della prima asola che
// incontra la cava. Si possono sovrapporre esattamente i due profili
// rettangolari solo quando il tassello è trasversale alla costa posteriore.
const mm=n=>fmt(n)+' mm'
function geometry(c,m,pocket,profile){
  if(!pocket?.face||!profile)return
  const a=m.parts.find(o=>o.id===c.edge),b=m.parts.find(o=>o.id===c.face)
  const r=b&&routesOf(b,m.groove).find(o=>o.key===c.route.key)
  if(!a||!b||!r)return
  const [axis,normal]=channelFaces[r.face],sign=pocket.sign
  if(pocket.axis!==axis||sign!==normal||c.cross!==2)return
  const rear=b.xyz[2],center=round(pocket.point[2]-rear)
  const from=round(a.xyz[2]-rear),to=round(from+a.size[2])
  const z=round(center-pocket.d/2),end=round(center+pocket.d/2)
  const join=round(Math.min(end,r.offset+r.width)-Math.max(z,r.offset))
  const depth=round(pocket.depth+r.depth-b.t)
  return {part:b.id,edge:a.id,t:b.t,route:r,center,from,to,z,end,length:b.size[2],sign,
    profile,diameter:pocket.d,overlap:[join,depth],gap:round(Math.hypot(Math.min(0,join),Math.min(0,depth)))}
}
export function sectionNodes(m){
  return (m.clashes||[]).flatMap(c=>{
    const original=geometry(c,m,c.pocket,c.profile)
    return original?[{c,original}]:[]
  })
}
export function sectionState(node,m){
  const {c,original}=node
  if(m.clashes?.includes(c))return original
  const j=m.joints.findIndex(o=>o.edge===c.edge&&o.face===c.face)
  const cuts=m.byPart[c.face]?.filter(h=>h.joint===j)
  const h=cuts?.find(h=>h.index===c.pocket.index)??cuts?.[0]
  return geometry(c,m,h,m.joints[j]?.profile)
}

function sectionArt(s,before,after){
  const {t,from,to,profile:f,sign,route:r,center,z,end}=s
  // Le due viste condividono scala e inquadratura anche spostando Z2.
  const window=[before,after].filter(Boolean)
  const left=Math.min(...window.map(o=>Math.min(o.from,o.route.offset)))
  const right=Math.max(...window.map(o=>Math.max(o.to,o.route.offset+o.route.width)))
  const deep=Math.max(...window.map(o=>o.profile.edgeDepth))
  const low=Math.max(0,left-9),high=Math.min(s.length,right+9)
  const scale=Math.min(393/(high-low),216/(t+deep+6))
  const x0=245-(high-low)*scale/2
  const x=a=>round(x0+(a-low)*scale)
  const y=a=>round(143+sign*scale*((t-deep-6)/2-a))
  const rect=(l,b,w,h,fill,stroke='none',extra='')=>'<rect x="'+x(l)+'" y="'+Math.min(y(b+h),y(b))+'" width="'+round(w*scale)+'" height="'+round(h*scale)+'" fill="'+fill+'" stroke="'+stroke+'" '+extra+'/>'
  const line=(x1,y1,x2,y2,attrs='')=>'<path d="M'+x1+' '+y1+'L'+x2+' '+y2+'" fill="none" stroke="#527184" '+attrs+'/>'
  const text=(cx,cy,word,anchor='middle',attrs='')=>'<text x="'+cx+'" y="'+cy+'" text-anchor="'+anchor+'" '+attrs+'>'+esc(word)+'</text>'
  const pin=f.edgeDepth
  const [a,b]=s.overlap,dash='stroke-dasharray="3 3"'
  const collision=s.gap===0,source=r.type==='track'?'Pista ':'Cava '
  const mark=x(Math.max(z,r.offset)+Math.max(a,0)/2),level=y((f.faceDepth+t-r.depth)/2)
  const label=s.edge+' su '+s.part+' · '+source+r.source+' e mortasa Ø '+fmt(s.diameter)+' mm'
  const middle=round((y(0)+y(t))/2)
  const xDim=x(high)+15
  return '<svg class="nodeDiagram" viewBox="0 0 508 286" role="img" aria-label="'+esc(label)+'">'+
    '<g stroke-width="1.35" stroke-linejoin="round">'+
    rect(low,0,high-low,t,'#e9cda5','#987754')+
    rect(from,-pin-6,to-from,pin+6,'#f7e5c8','#987754')+
    rect(r.offset,t-r.depth,r.width,r.depth,'#bce9da','#18735c')+
    rect(z,-pin,end-z,pin+f.faceDepth,'#b9e2fb','#006da1')+
    line(x(center),y(-pin-3),x(center),y(f.faceDepth+1.5),dash)+
    line(xDim,y(0),xDim,y(t))+line(xDim-5,y(0),xDim+5,y(0))+line(xDim-5,y(t),xDim+5,y(t))+
    (low>0?line(x(low),y(0),x(low),y(t),dash):'')+
    (high<s.length?line(x(high),y(0),x(high),y(t),dash):'')+
    (collision?rect(Math.max(z,r.offset),t-r.depth,Math.max(a,.15),Math.max(b,.15),'#d44626','#be3c23')+
      '<circle cx="'+mark+'" cy="'+level+'" r="'+round(Math.hypot(a,b)*scale/2+8)+'" stroke="#bb442b" stroke-width="2.3" fill="none"/>':'')+
    '</g><g font-family="inherit" fill="#213e4f" font-weight="590" font-size="15">'+
    text(xDim+10,middle+5,fmt(t),'start')+
    text(16,sign>0?23:278,'← Retro','start')+text(492,sign>0?23:278,'Fronte →','end')+
    text(x(r.offset+r.width/2),sign>0?23:278,source+r.source,'middle','fill="#116951"')+
    text(x((from+to)/2),sign>0?278:23,s.edge+' · '+mm(round(to-from)))+
    text(x(high)+14,sign>0?y(t)-9:y(t)+19,s.part,'middle','font-size="14"')+'</g></svg>'
}
export function nodeDiagram(nodes,m,index,prior=false,applied=false){
  const node=nodes[index]
  if(!node)return ''
  const {original}=node,after=applied?sectionState(node,m):null
  const s=after&&!prior?after:original
  const {profile:f,route:r}=s
  const title=s.edge+' → '+s.part+' · '+r.source
  const mmGap=s.gap?'Distanza tra gli scavi · '+mm(s.gap):s.overlap.every(n=>n>0)?
    'Sovrapposizione · '+s.overlap.map(fmt).join(' × ')+' mm':'Le lavorazioni si toccano'
  const buttons=nodes.length>1?'<div class="nodeTools">'+nodes.map(({original:o},i)=>cmd('node',o.edge+' / '+o.route.source,
    'data-value="'+i+'" aria-pressed="'+(i===index)+'"')).join('')+'</div>':''
  return '<div class="nodeReview"><div class="nodeTools"><b>'+esc(title)+'</b>'+
    (after?['Prima','Dopo'].map((word,i)=>cmd('viewFix',word,'data-value="'+i+'" aria-pressed="'+(prior===!i)+'"')).join(''):'')+'</div>'+buttons+
    '<div class="nodePicture">'+sectionArt(s,original,after)+'</div>'+
    '<b class="nodeGap" data-clear="'+!!s.gap+'">'+mmGap+'</b>'+
    kv([['Cava · '+r.face,mm(r.width)+' × '+mm(r.depth)+' · dal retro '+mm(r.offset)],
      ['Mortasa Ø '+fmt(s.diameter),'Asse a '+mm(f.fromLow)+' dal fronte di '+s.edge],
      ['Affondi',s.edge+' · '+mm(f.edgeDepth)+' / '+s.part+' · '+mm(f.faceDepth)]])+'</div>'
}
