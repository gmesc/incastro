import {BufferGeometry,Float32BufferAttribute,ShapeUtils,Vector2,Vector3} from 'three'

// Tutti i solidi hanno origine al centro del loro ingombro. Non viene
// mai applicata una texture per simulare un vuoto. Un fondo cieco, le
// pareti e il foro nella superficie condividono lo stesso anello.
const segments=12
const along=(axis,s)=>new Vector3().setComponent(axis,s)
const shifted=(points,axis,s)=>points.map(p=>p.clone().add(along(axis,s)))
const direction={sx:-1,dx:1,sotto:-1,sopra:1}

function oblong(o,c){
  const r=o.d/2,b=(o.width-o.d)/2,points=[]
  for(const end of [1,-1])for(let i=0;i<=segments;i++){
    const a=Math.PI*i/segments
    const u=end*r*Math.cos(a),z=end*(b+r*Math.sin(a))
    points.push(c.clone().add(along(1-o.axis,u)).add(along(2,z)))
  }
  return points
}

function solid(){
  const vertices=[],normals=[],shade=[],indices=[]
  function polygon(outer,normal,light=1,holes=[]){
    // Si proietta sul piano a massima area. Rimane valido anche per
    // le pareti oblique che approssimano i due archi semicircolari.
    const n=normal.toArray().map(Math.abs),axis=n.indexOf(Math.max(...n))
    const u=(axis+1)%3,v=(axis+2)%3
    const coords=loop=>loop.map(p=>new Vector2(p.getComponent(u),p.getComponent(v)))
    const triangles=ShapeUtils.triangulateShape(coords(outer),holes.map(coords))
    const all=outer.concat(...holes),start=vertices.length/3
    for(const p of all){
      vertices.push(p.x,p.y,p.z)
      normals.push(normal.x,normal.y,normal.z)
      shade.push(light)
    }
    for(const [a,b,c] of triangles){
      const ab=all[b].clone().sub(all[a]),ac=all[c].clone().sub(all[a])
      if(ab.cross(ac).dot(normal)>0)indices.push(start+a,start+b,start+c)
      else indices.push(start+a,start+c,start+b)
    }
  }
  function walls(outer,back,center,inner){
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

export function machinedGeometry(piece,groove,pockets){
  const {polygon,walls,geometry}=solid()
  const midpoint=new Vector3(...piece.xyz.map((v,k)=>v+piece.size[k]/2))
  const cuts=pockets.map(o=>{
    const center=new Vector3(...o.point).sub(midpoint)
    const rim=oblong(o,center),floor=shifted(rim,o.axis,o.sign*o.depth)
    walls(rim,floor,center,true)
    polygon(floor,along(o.axis,-o.sign),.23)
    return {o,rim,center}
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
  let used=0
  function surface(loop,axis,sign,light=1){
    const holes=cuts.filter(({o,center})=>o.axis===axis&&o.sign===-sign&&
      [0,1,2].every(k=>{
        const coords=loop.map(v=>v.getComponent(k)),q=center.getComponent(k)
        return q>=Math.min(...coords)-.001&&q<=Math.max(...coords)+.001
      }))
    used+=holes.length
    polygon(loop,along(axis,sign),light,holes.map(v=>v.rim))
  }
  surface(ends[0],run,-1)
  surface(ends[1],run,1)
  for(const [i,[a,z]] of section.entries()){
    const k=(i+1)%section.length,[b,w]=section[k]
    const axis=a===b?across:2,sign=side*Math.sign(a===b?w-z:a-b)
    surface([ends[0][i],ends[0][k],ends[1][k],ends[1][i]],axis,sign,
      piece.groove&&i>=2&&i<=4?(axis===2?.7:.52):1)
  }
  if(used!==cuts.length)throw Error('Mortase fuori sagoma su '+piece.id+'.')
  return geometry()
}
