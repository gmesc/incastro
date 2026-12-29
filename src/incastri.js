import {detailedPanel} from './engine/detail-solids.js'
import {routedSurfaces,contains,matchRims} from './solido-cave.js'
import {cutProfile} from './prese.js'
import {turnHole,centerOf} from './rotazione.js'
import {crossedPockets} from './sedi-incrociate.js'
import {engine} from './engine/kernel.js'
import {backContours} from './ferramenta.js'
import {BufferGeometry,Float32BufferAttribute,ShapeUtils,Vector2,Vector3} from 'three'

// Tutti i solidi hanno origine al centro del loro ingombro. Non viene
// mai applicata una texture per simulare un vuoto. Un fondo cieco, le
// pareti e il foro nella superficie condividono lo stesso anello.
const segments=12
const along=(axis,s)=>new Vector3().setComponent(axis,s)
const shifted=(points,axis,s)=>points.map(p=>p.clone().add(along(axis,s)))
const direction={sx:-1,dx:1,sotto:-1,sopra:1}

function cylinder(o,c){
  const u=(o.axis+1)%3,v=(o.axis+2)%3
  return Array.from({length:32},(_,i)=>{
    const a=i*Math.PI/16
    return c.clone().add(along(u,o.d/2*Math.cos(a))).add(along(v,o.d/2*Math.sin(a)))
  })
}
function oblong(o,c){
  const r=o.d/2,b=(o.width-o.d)/2,points=[]
  for(const end of [1,-1])for(let i=0;i<=segments;i++){
    const a=Math.PI*i/segments
    const u=end*r*Math.cos(a),z=end*(b+r*Math.sin(a))
    const run=o.run??2
    points.push(c.clone().add(along(3-run-o.axis,u)).add(along(run,z)))
  }
  return points
}

export function solid(){
  const vertices=[],normals=[],shade=[],indices=[]
  function polygon(outer,normal,light=1,holes=[],match=false){
    // Si proietta sul piano a massima area. Rimane valido anche per
    // le pareti oblique che approssimano i due archi semicircolari.
    const n=normal.toArray().map(Math.abs),axis=n.indexOf(Math.max(...n))
    const u=(axis+1)%3,v=(axis+2)%3
    // Traccia le diagonali alla stessa precisione dei vertici della mesh.
    // Due asole allineate possono altrimenti formare sottili triangoli
    // che collassano durante la conversione in Float32, lasciando un bordo aperto.
    const coords=loop=>loop.map(p=>new Vector2(Math.fround(p.getComponent(u)),Math.fround(p.getComponent(v))))
    const triangles=ShapeUtils.triangulateShape(coords(outer),holes.map(coords))
    const all=outer.concat(...holes),start=vertices.length/3
    for(const p of all){
      vertices.push(p.x,p.y,p.z)
      normals.push(normal.x,normal.y,normal.z)
      shade.push(light)
    }
    // Anche su una faccia piana il ponte fra fori allineati può saltare
    // un vertice di un'asola. Una triangolazione completa ha V + 2F − 2
    // triangoli per V vertici e F fori. Ricuci solo se mancano triangoli.
    const skipped=holes.length>0&&triangles.length<all.length+2*holes.length-2
    for(const [a,b,c] of match||skipped?matchRims(triangles,all,u,v):triangles){
      const ab=all[b].clone().sub(all[a]),ac=all[c].clone().sub(all[a])
      if(ab.cross(ac).dot(normal)>0)indices.push(start+a,start+b,start+c)
      else indices.push(start+a,start+c,start+b)
    }
  }
  function walls(outer,back,center,inner){
    if(engine()){
      const mesh=engine().walls(outer,back,center,inner)
      const start=vertices.length/3
      for(let i=0;i<mesh.position.length;i++){
        vertices.push(mesh.position[i]);normals.push(mesh.normal[i])
      }
      for(let i=0;i<4*outer.length;i++)shade.push(inner?.46:1)
      for(const index of mesh.indices)indices.push(start+index)
      return
    }
    for(const [i,p] of outer.entries()){
      const k=(i+1)%outer.length,q=outer[k]
      const n=q.clone().sub(p).cross(back[i].clone().sub(p)).normalize()
      if((p.clone().sub(center).dot(n)>0)===inner)n.negate()
      polygon([p,q,back[k],back[i]],n,inner?.46:1)
    }
  }
  function geometry(){
    const g=new BufferGeometry()
    g.setIndex(indices)
    g.setAttribute('position',new Float32BufferAttribute(vertices,3))
    g.setAttribute('normal',new Float32BufferAttribute(normals,3))
    g.setAttribute('uv',new Float32BufferAttribute(new Float32Array(shade.length*2),2))
    g.setAttribute('shade',new Float32BufferAttribute(shade,1))
    return g
  }
  return {polygon,walls,geometry}
}

export function tenonGeometry(o){
  const {polygon,walls,geometry}=solid()
  const center=along(o.axis,-o.length/2)
  const start=oblong(o,center),end=shifted(start,o.axis,o.length)
  polygon(start,along(o.axis,-1))
  polygon(end,along(o.axis,1))
  walls(start,end,center,false)
  return geometry()
}

// Sagoma XZ dei fori passanti. Gli stessi vertici formano le due facce e
// la parete di taglio, anche per un'asola che degenera in un cerchio.
export function routerLoop(piece,c,y){
  const [w,,d]=piece.size,r=c.r,x0=c.x-w/2,z0=d/2-c.y
  const points=[]
  for(let i=0;i<4;i++){
    const cx=x0+(i===0||i===3?1:-1)*(c.w/2-r)
    const cz=z0+(i<2?1:-1)*(c.d/2-r)
    for(let j=0;j<=(r?segments:0);j++){
      const a=(i+j/segments)*Math.PI/2
      const v=new Vector3(cx+r*Math.cos(a),y,cz+r*Math.sin(a))
      if(!points.length||points.at(-1).distanceToSquared(v)>1e-12)points.push(v)
    }
  }
  if(points.at(-1).distanceToSquared(points[0])<1e-12)points.pop()
  return points
}

import {axisOf} from './giunti-pannelli.js'

// L'origine resta al centro del grezzo. Il piano a 45° arretra di un
// millimetro per ogni millimetro dalla faccia lunga. Le cavità restano
// nelle loro coordinate fisiche e non vengono deformate con il perimetro.
function bevelSurface(piece,loop,axis,sign){
  const normal=along(axis,sign)
  if(!piece.mitres?.length)return {loop,normal}
  const thickness=axisOf(piece)
  const points=loop.map(v=>v.clone())
  for(const cut of piece.mitres){
    const end=cut.sign*piece.size[cut.axis]/2
    let moved=0
    for(const point of points)if(Math.abs(point.getComponent(cut.axis)-end)<1e-6){
      const depth=piece.t/2-cut.outer*point.getComponent(thickness)
      point.setComponent(cut.axis,end-cut.sign*depth)
      moved++
    }
    if(axis===cut.axis&&moved===points.length)normal.setComponent(thickness,-cut.outer).normalize()
  }
  return {loop:points,normal}
}
function recessLoop(piece,offset,depth){
  const {x,y,w,h,r}=piece.recess,pts=[]
  const cx=x-piece.size[0]/2,cy=y-piece.size[1]/2,z=piece.t/2-depth
  const dx=w/2-r,dy=h/2-r
  const sides=[[1,1],[-1,1],[-1,-1],[1,-1]]
  for(const [k,[ux,uy]] of sides.entries()){
    // Sulle asole, estremi degli archi condivisi senza doppioni.
    const skip=k%2===0?dx===0:dy===0
    for(let i=0;i<segments+(skip?0:1);i++){
      const a=(k+i/segments)*Math.PI/2
      pts.push(new Vector3(cx+ux*dx+(r+offset)*Math.cos(a),cy+uy*dy+(r+offset)*Math.sin(a),z))
    }
  }
  return pts
}
function recessSurfaces(piece,polygon){
  const r=piece.recess
  const rows=cutProfile(r).map(([offset,z])=>recessLoop(piece,offset,z))
  for(const [i,a] of rows.slice(0,-1).entries()){
    const b=rows[i+1]
    for(const [j,p] of a.entries()){
      const k=(j+1)%a.length,q=a[k]
      const normal=b[j].clone().sub(p).cross(q.clone().sub(p)).normalize().negate()
      polygon([p,q,b[k],b[j]],normal,1-.5*i/rows.length)
    }
  }
  if(!r.through)polygon(rows.at(-1),along(2,1),.56)
  return {front:rows[0],back:r.through?rows.at(-1):null}
}
export function machinedGeometry(piece,groove,pockets){
  if(piece.turned)return machinedGeometry({...piece,turned:false},groove,pockets.map(p=>turnHole(p,centerOf(piece)))).rotateY(Math.PI)
  if(piece.operations?.length)return detailedPanel(piece,machinedGeometry({...piece,operations:null},groove,pockets))
  const {polygon,walls,geometry}=solid()
  const midpoint=new Vector3(...piece.xyz.map((v,k)=>v+piece.size[k]/2))
  // Un kit può avere due ingressi sullo stesso pannello. Trattiamo
  // l'incrocio una sola volta, indipendentemente dall'ordine delle sedi.
  const kits=new Map()
  for(const h of pockets)if(h.kit){
    if(!kits.has(h.kit))kits.set(h.kit,[])
    kits.get(h.kit).push(h)
  }
  const cuts=pockets.flatMap(o=>{
    const pair=kits.get(o.kit)
    if(pair?.length===2)return o===pair[0]?crossedPockets(o,pair[1],midpoint,polygon):[]
    const center=new Vector3(...o.point).sub(midpoint)
    const bore=o.round?cylinder(o,center):oblong(o,center),floor=shifted(bore,o.axis,o.sign*o.depth)
    let rim=bore
    if(o.flare){
      // Svasatura con angolo incluso di 90°. La profondità è sempre
      // riferita alla faccia del pannello, anche per un foro conico.
      rim=cylinder({axis:o.axis,d:o.flare},center)
      const transition=shifted(bore,o.axis,o.sign*(o.flare-o.d)/2)
      walls(rim,transition,center,true)
      walls(transition,floor,center,true)
    }else walls(rim,floor,center,true)
    if(o.through)return [{o,rim,center},{o:{...o,sign:-o.sign},rim:floor,center:center.clone().add(along(o.axis,o.sign*o.depth))}]
    polygon(floor,along(o.axis,-o.sign),.23)
    return [{o,rim,center}]
  })
  // Sezione XZ o YZ. In presenza della scanalatura, estrudi direttamente
  // la sagoma concava fino alle due teste, anche quando sono forate.
  const across=piece.kind==='V'?0:1,run=1-across
  const side=piece.groove?direction[piece.groove.face]:1
  const outer=piece.size[across]/2*side,half=piece.size[2]/2
  const section=[[-outer,-half],[outer,-half]]
  if(piece.groove){
    const z=-half+groove.offset,z2=z+groove.width,a=outer-side*groove.depth
    section.push([outer,z],[a,z],[a,z2],[outer,z2])
  }
  section.push([outer,half],[-outer,half])
  const ends=[-1,1].map(s=>section.map(([a,z])=>
    along(run,s*piece.size[run]/2).setComponent(across,a).setZ(z)))
  const through=(piece.cutouts||[]).map(c=>{
    const down=routerLoop(piece,c,-piece.t/2),up=shifted(down,1,piece.t)
    walls(down,up,new Vector3(c.x-piece.size[0]/2,0,half-c.y),true)
    return {down,up}
  })
  const lip=piece.recess?.type==='lip'
  const grip=piece.recess&&!lip?recessSurfaces(piece,polygon):null
  let used=0
  function surface(loop,axis,sign,light=1,windows=[]){
    const u=(axis+1)%3,v=(axis+2)%3
    const contour=piece.routes?.length&&loop.map(a=>[a.getComponent(u),a.getComponent(v)])
    const holes=cuts.filter(({o,center})=>o.axis===axis&&o.sign===-sign&&
      (!contour||contains(contour,center.getComponent(u),center.getComponent(v)))&&
      [0,1,2].every(k=>{
        const coords=loop.map(v=>v.getComponent(k)),q=center.getComponent(k)
        return q>=Math.min(...coords)-.001&&q<=Math.max(...coords)+.001
      }))
    if(axis===1&&through.length&&Math.abs(loop[0].y-sign*piece.t/2)<.001){
      const z=loop.map(v=>v.z)
      for(const row of through){
        const rim=sign===1?row.up:row.down
        if(rim.every(v=>v.z>Math.min(...z)&&v.z<Math.max(...z)))windows.push(rim)
      }
    }
    if(grip&&axis===2&&(sign===1||grip.back))windows.push(sign===1?grip.front:grip.back)
    used+=holes.length
    const surface=bevelSurface(piece,loop,axis,sign)
    polygon(surface.loop,surface.normal,light,[...windows,...holes.map(v=>v.rim)],!!contour)
  }
  if(piece.routes?.length){
    routedSurfaces(piece,groove,surface)
    if(used!==cuts.length)throw Error('Lavorazioni fuori dalle facce di '+piece.id+'.')
    return geometry()
  }
  if(lip){
    // La gola incontra la costa e le due teste. Estrudendo il contorno
    // completo si conserva il sottosquadro anche sui bordi verticali.
    const r=piece.recess,a=r.axis,j=1-a,u=r.sign*piece.size[a]/2
    const profile=[[-u,half],...cutProfile(r).map(([d,z])=>[u-r.sign*d,half-z]),[u,half-r.depth],[u,-half],[-u,-half]]
    const ends=[-1,1].map(s=>profile.map(([v,z])=>along(j,s*piece.size[j]/2).setComponent(a,v).setZ(z)))
    surface(ends[0],j,-1)
    surface(ends[1],j,1)
    for(const [i,[v,z]] of profile.entries()){
      const k=(i+1)%profile.length,[next,d]=profile[k]
      const face=[ends[0][i],ends[0][k],ends[1][k],ends[1][i]]
      if(i===0)surface(face,2,1)
      else if(i===profile.length-2)surface(face,2,-1)
      else if(i===profile.length-3||!k)surface(face,a,!k?-r.sign:r.sign)
      else{
        const n=along(a,r.sign*(z-d)).setZ(r.sign*(next-v)).normalize()
        polygon(face,n,.56+.3*Math.max(0,n.z))
      }
    }
    if(used!==cuts.length)throw Error('Controlla le lavorazioni sulla gola di '+piece.id+'.')
    return geometry()
  }
  if(piece.notches?.length){
    // Estrusione del contorno XY. Le normali degli spigoli rientranti
    // seguono il verso del perimetro, indipendentemente dal baricentro.
    const {outer,inner}=backContours(piece)
    // Due finestre allineate nella stessa triangolazione possono generare
    // spigoli sovrapposti. Le separiamo a metà pannello su entrambe le facce
    // e manteniamo gli stessi vertici anche sulle coste superiore e inferiore.
    const [width,height]=piece.size
    if(inner.length){
      outer.splice(3,0,[width/2,height])
      outer.splice(1,0,[width/2,0])
    }
    const loops=[outer,...inner].map(loop=>loop.map(([u,v])=>new Vector3(u-width/2,v-height/2,-half)))
    const fronts=loops.map(loop=>shifted(loop,2,piece.t))
    for(const [face,sign] of [[loops,-1],[fronts,1]]){
      if(!inner.length)surface(face[0],2,sign)
      else{
        surface([0,1,4,5].map(i=>face[0][i]),2,sign,1,[face[1]])
        surface([1,2,3,4].map(i=>face[0][i]),2,sign,1,[face[2]])
      }
    }
    for(const [k,rear] of loops.entries())for(const [i,p] of rear.entries()){
      const j=(i+1)%rear.length,q=rear[j],front=fronts[k]
      polygon([p,q,front[j],front[i]],new Vector3(q.y-p.y,p.x-q.x,0).normalize())
    }
    if(used!==cuts.length)throw Error('Lavorazioni fuori sagoma su '+piece.id+'.')
    return geometry()
  }
  surface(ends[0],run,-1)
  surface(ends[1],run,1)
  for(const [i,[a,z]] of section.entries()){
    const k=(i+1)%section.length,[b,w]=section[k]
    const axis=a===b?across:2,sign=side*Math.sign(a===b?w-z:a-b)
    surface([ends[0][i],ends[0][k],ends[1][k],ends[1][i]],axis,sign,
      piece.groove&&i>=2&&i<=4?(axis===2?.7:.52):1)
  }
  if(used!==cuts.length)throw Error('Lavorazioni fuori sagoma su '+piece.id+'.')
  return geometry()
}
