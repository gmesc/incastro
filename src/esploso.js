import {Box3,Vector3} from 'three'
import {mountOffset} from './sospensione3d.js'

// Una sola traslazione per pannello, sia nel modello sia nel file OBJ.
export function explodedOffsets(m,p){
  const [width,height]=p?[p.w,p.h]:[0,1].map(k=>Math.max(...m.parts.map(o=>o.xyz[k]+o.size[k]))-(k?m.originY||0:0))
  const spread=Math.min(width,height)*.16
  const boards=m.parts.filter(o=>o.role==='tabletop')
  const positions=new Map()
  for(const o of m.parts){
    const id=o.id.replace(/^M\d+-/,'')
    const y=o.xyz[1]+o.size[1]/2
    const sx=o.xyz[0]+o.size[0]/2<width/2?-1:1
    const sz=o.xyz[2]+o.size[2]/2< -m.D/2?-1:1
    const f=o.bevel?mountOffset(o):{
      side:[id==='F1'?-1:1,0,0],top:[0,1,0],worktop:[0,1.6,0],level:[0,o.kind==='H'?3:2.2,0],brace:[0,1,0],support:[0,0,1],
      bottom:[0,-1,0],divider:[0,.32,0],partition:[0,.1,1.9],shelf:[0,(y/height-.5)*spread/(height*.003+1)/120,1.5],
      door:[0,0,3.6],drawerFace:[0,0,5.5],drawerInner:[0,0,4.2],drawerBack:[0,0,2.5],drawerBottom:[0,-.65,3.3],
      drawerSide:[id.startsWith('CS')?-.85:.85,0,3.3],back:[0,0,-1.45],base:[0,-2,o.kind==='P'?id==='Z1'?1:-1:0],
      lid:[0,1.8,0],wall:[0,0,sz],apron:[0,.12,sz],foot:[sx,-1,0],
      rearDivider:[0,.32,-2.6],rearShelf:[0,(y/height-.5)*spread/(height*.003+1)/120,-3.8],
      leg:[sx*(o.kind==='V'?1:.56),-.45,o.kind==='F'?sz:0],
      tabletop:[0,1.6,0]
    }[o.role]||[0,0,0]
    const move=new Vector3(...f).multiplyScalar(spread)
    if(o.turned){move.x*=-1;move.z*=-1}
    if(id.startsWith('CZ'))move.set(o.kind==='T'?sx*1.6:0,-1.5,o.kind==='T'?0:sz*1.7).multiplyScalar(spread)
    if(o.role==='tabletop')move.z+=((boards.length-1)/2-boards.indexOf(o))*Math.max(127,spread)
    positions.set(o.id,move)
  }
  const layout={panels:positions,obstacles:[]}
  if(!m.connectors?.groups.length)return layout
  for(const o of m.parts){
    const min=new Vector3(...o.xyz).add(positions.get(o.id))
    layout.obstacles.push(new Box3(min,min.clone().add(new Vector3(...o.size))))
  }
  for(const o of m.tenons){
    const j=m.joints[o.joint],center=betweenPanels(layout,j.edge,j.face).add(new Vector3(...o.center))
    const size=new Vector3().setScalar(o.d).setComponent(o.axis,o.length).setComponent(o.run??2,o.width)
    layout.obstacles.push(new Box3().setFromCenterAndSize(center,size))
  }
  return layout
}

export function betweenPanels({panels},a,b){
  return panels.get(a).clone().lerp(panels.get(b),.5)
}

// Il movimento di due pannelli può essere parallelo al divisorio.
// Se il punto medio cade nel legno, sposta il sottogruppo intero fino
// al primo spazio libero, preferendo la direzione del suo innesto.
export function freeSpace(box,occupied,preferred){
  const probe=box.clone().expandByScalar(2)
  if(!occupied.some(o=>o.intersectsBox(probe)))return null
  const axes=['x','y','z']
  let best=Infinity,move
  for(const axis of axes){
    const spans=[]
    for(const o of occupied){
      if(axes.some(k=>k!==axis&&(o.max[k]<probe.min[k]||o.min[k]>probe.max[k])))continue
      spans.push([o.min[axis]-probe.max[axis],o.max[axis]-probe.min[axis]])
    }
    // Gli intervalli proibiti contengono la distanza zero. Si uniscono
    // quelli contigui prima di confrontare le due uscite.
    let lo,hi=-Infinity
    for(const [a,b] of spans.sort((u,v)=>u[0]-v[0])){
      if(a>hi){
        if(hi>=0)break
        lo=a
      }
      hi=Math.max(hi,b)
    }
    const shift=-lo<hi?lo:hi
    const cost=Math.abs(shift)*(axis===axes[preferred]?1:1.25)
    if(cost<best){
      best=cost
      move=new Vector3()
      move[axis]=shift
    }
  }
  return move
}
