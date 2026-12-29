import {round,fmt} from './misure.js'
import {catalogueDetails as types,initialDetail,originalHandles,bounds} from './dettagli.js'
import {anchors,effectiveHandle,isUpper,spansLevel,atEdge,isCorner,across} from './posizione-prese.js'
import {handleParts} from './maniglie.js'

// Le coordinate locali sono quelle di officina del frontale, anche per la fila posteriore.
export function gripSource(u,o){
  const [w,h]=o.size
  let s=u.q.details?.find(d=>types[d.id].group===0&&d.target.split('|').includes(o.id))
  const op=o.operations?.find(v=>v.group===0)
  const r=o.recess
  if(s)s=effectiveHandle(s,u.model.parts.find(v=>v.id===s.target.split('|')[0]),u.y)
  else if(r){
    const type=r.type
    if(type==='lip'){
      s=initialDetail('lip',o.id)
      s.side=r.axis?(r.sign>0?'top':'bottom'):(r.sign>0?'right':'left')
      s.width=r.width
    }else{
      s={...initialDetail(originalHandles[type],o.id),original:type,x:r.x,y:r.y}
      if(type==='round')s.diam=r.w
      else{
        s.orient=r.w<r.h?'v':'h';s.length=Math.max(r.w,r.h);s.height=Math.min(r.w,r.h)
        if(!r.through){s.depth=r.depth;if(r.finish)s.finish=r.finish}
      }
    }
  }else if(o.handle&&o.handle!=='none'){
    const door=o.role==='door',knob=o.handle==='knob',edge=o.handle==='edge'
    s={...initialDetail(originalHandles[o.handle],o.id),original:o.handle}
    if(edge){s.side=door?(o.hand==='dx'?'left':'right'):'top';s.length=round(Math.min(180,(door?h:w)*.8))}
    else{
      if(knob)s.diam=round(Math.min(28,w*.68,h*.68))
      else{s.orient=door?'v':'h';s.length=round(Math.min(144,(door?h:w)*.76));s.height=12}
      const d=Math.min(w*.28,42)
      s.x=door?(o.hand==='dx'?d:w-d):w/2;s.y=h/2
    }
  }
  if(!s)return null
  const boxes=handleParts(o).map(z=>({lo:z.xyz.map((v,k)=>v-o.xyz[k]),size:z.size}))
  const outline=op?.solids.find(v=>v.kind==='remove'&&v.axis===2)?.loop
  const [l,b,R,T]=outline?bounds(outline):r?[r.x-r.w/2,r.y-r.h/2,r.x+r.w/2,r.y+r.h/2]:[0,0,w,h]
  let x=s.x||w/2,y=s.y||h/2,seam=0,gap=0
  if(across(s)){
    const [a,c]=s.target.split('|').map(id=>u.model.parts.find(v=>v.id===id))
    gap=c.xyz[0]-a.xyz[0]-a.size[0]
    seam=(c.xyz[0]+a.xyz[0]+a.size[0])/2-o.xyz[0]
    x=seam+s.shift
  }else if(isCorner(s)){
    x=(l+R)/2;y=(b+T)/2
  }else if(atEdge(s)){
    x=s.side==='left'?0:s.side==='right'?w:s.start||w/2
    y=s.side==='bottom'?0:s.side==='top'?h:s.start||h/2
  }
  return {u,o,s,x,y,gap,seam,boxes,outline,rect:[l,b,R,T],ids:s.target.split('|')}
}

const clip=(v,l,h)=>Math.max(l,Math.min(v,h))
function center(v,max,margin,snap){
  if(Math.abs(v-max/2)<=snap)return max/2
  // Arrotonda la quota dal bordo scelto, anche con larghezze frazionarie.
  const inset=clip(Math.round(Math.min(v,max-v)),margin,max/2)
  return v<max/2?inset:round(max-inset)
}
function extents(s){
  let x=s.length||s.diam,y=s.height||s.diam
  if(s.orient==='v')[x,y]=[y,x]
  const pad=['bridge','rod','knob'].includes(s.id)?0:s.original?9:6
  return [x/2+pad,y/2+pad]
}

// Lo zero della corsa è il punto dove si è afferrata la maniglia, non il suo centro.
export function dragPlacement(source,dx,dy,snap=2){
  const {s:original,o,u,seam,gap}=source,[w,h]=o.size
  const s={...original},a={...anchors(),...s.anchor,origin:u.y}
  const batch=s.anchor?.batch
  delete s.anchor
  let x=source.x+dx,y=source.y+dy
  const lateral=atEdge(s)&&['left','right'].includes(s.side)
  const corner=isCorner(s),pair=across(s)
  if(corner){
    x=x<w/2?0:w;y=y<h/2?0:h
  }else if(atEdge(s)){
    const half=s.id==='lip'?0:(s.diam||(s.id==='hook'?s.height:s.length))/2
    if(lateral){
      x=x<w/2?0:w
      y=s.id==='lip'?h/2:center(y,h,half,snap)
    }else{
      y=y<h/2?0:h
      x=s.id==='lip'?w/2:center(x,w,half,snap)
    }
  }else{
    const [mx,my]=extents(s)
    if(pair){
      const max=Math.min(600,(s.diam||s.length)/2-gap/2-1)
      s.shift=Math.abs(x-seam)<=snap?0:round(clip(Math.round(x-seam),-max,max))
      x=seam+s.shift
    }else x=center(x,w,mx,snap)
    y=center(y,h,my,snap)
  }
  const left=x<w/2,top=y>h/2
  a.horizontal=x===w/2?'center':o.role==='door'?(left===(o.hand==='dx')?'free':'hinge'):left?'left':'right'
  a.vertical=y===h/2?'center':top?'top':'bottom'
  const autoSide=top!==isUpper(o,u.y,a.split)
  if(a.vertical!=='center'&&autoSide&&(corner||atEdge(s)&&!lateral||!spansLevel(o,u.y,a.split)))a.vertical='auto'
  if(!pair)a.dx=round(Math.min(x,w-x))
  a.dy=round(Math.min(y,h-y))
  const labelX=pair?'Fuga '+(s.shift>0?'+':'')+fmt(s.shift)+' mm':a.horizontal==='center'?'Centrata':(left?'Sinistra ':'Destra ')+fmt(a.dx)+' mm'
  const labelY=a.vertical==='center'?'A metà altezza':(top?'Alto ':'Basso ')+fmt(a.dy)+' mm'
  const label=corner?(top?'Alto':'Basso')+(left?' a sinistra':' a destra'):
    atEdge(s)?(lateral?(left?'Sinistra':'Destra')+(s.id==='lip'?'':' · '+labelY):(top?'Alto':'Basso')+(s.id==='lip'?'':' · '+labelX)):
    labelX+' · '+labelY
  return {s,a,x,y,label,batch,keys:source.ids.map(id=>u.index+'/'+id),index:u.index,bay:o.bay,source:o.id}
}
