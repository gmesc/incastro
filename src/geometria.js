import {engine} from './engine/kernel.js'
import {BoxGeometry, BufferGeometry, BufferAttribute, Float32BufferAttribute} from 'three'

export function boxGeometry(size,divs=[1,1,1]){
  if(!engine())return new BoxGeometry(...size,...divs)
  const {position,normal,indices}=engine().box(size,divs)
  const g=new BufferGeometry()
  g.setIndex(new BufferAttribute(indices,1))
  g.setAttribute('position',new BufferAttribute(position,3))
  g.setAttribute('normal',new BufferAttribute(normal,3))
  g.setAttribute('uv',new BufferAttribute(new Float32Array(2*position.length/3),2))
  return g
}

// u si misura dalla parete verso il mobile. Lo stesso profilo in YZ
// definisce la sezione di controllo e le due teste del listello.
export function cleatSection({size:[,h,s],bevel},u){
  return bevel==='bottom'?[u,h]:[0,h-s+u]
}

export function cleatGeometry(piece){
  const [,h,s]=piece.size
  const g=boxGeometry(piece.size),v=g.attributes.position
  // Le facce della scatola hanno vertici indipendenti. Le due estremità
  // restano piane e i quattro spigoli comuni hanno normali distinte.
  const back=cleatSection(piece,0),front=cleatSection(piece,s)
  for(let i=0;i<v.count;i++){
    const profile=v.getZ(i)<0?back:front
    v.setY(i,profile[v.getY(i)<0?0:1]-h/2)
  }
  g.computeVertexNormals()
  return g
}

// Sezione del pannello nel piano spessore × profondità. La cava è la cella
// centrale della fila interna. Si estrudono solo le facce esposte, con le
// stesse suddivisioni sui bordi comuni per mantenere chiuso il solido.
const faces={dx:[0,1],sx:[0,-1],sopra:[1,1],sotto:[1,-1]}
export function grooveGeometry(piece,groove,detail=true){
  if(piece.turned)return grooveGeometry({...piece,turned:false},groove,detail).rotateY(Math.PI)
  const [across,sign]=faces[piece.groove.face], along=1-across
  const {offset,width,depth}=groove
  const cuts=piece.size.map(length=>[-length/2,length/2])
  cuts[across].splice(1,0,sign*(piece.size[across]/2-depth))
  cuts[2].splice(1,0,cuts[2][0]+offset,cuts[2][0]+offset+width)
  const empty=(i,j)=>i===(sign>0?1:0)&&j===1
  const solid=(i,j)=>i>=0&&i<2&&j>=0&&j<3&&!empty(i,j)
  const vertices=[],normals=[],shade=[],indices=[]
  const cell=[0,0,0]
  const divs=length=>detail?Math.min(65,Math.ceil(length/22)):1
  function face(axis,side,inside=false){
    // Ordine ciclico degli assi per avere normali rivolte verso l'esterno.
    const u=(axis+1)%3,v=(axis+2)%3
    const lo=cuts.map((c,k)=>c[cell[k]]),hi=cuts.map((c,k)=>c[cell[k]+1])
    const m=divs(hi[u]-lo[u]),n=divs(hi[v]-lo[v])
    const start=vertices.length/3,point=[...lo],normal=[0,0,0]
    point[axis]=side>0?hi[axis]:lo[axis]
    normal[axis]=side
    for(let j=0;j<=n;j++){
      point[v]=j===n?hi[v]:lo[v]+(hi[v]-lo[v])*j/n
      for(let i=0;i<=m;i++){
        point[u]=i===m?hi[u]:lo[u]+(hi[u]-lo[u])*i/m
        vertices.push(...point)
        normals.push(...normal)
        shade.push(inside?(axis===2?.72:.5):1)
        if(i===m||j===n)continue
        const a=start+j*(m+1)+i,b=a+1,c=a+m+1,d=c+1
        if(side>0)indices.push(a,b,c,b,d,c)
        else indices.push(a,c,b,b,c,d)
      }
    }
  }
  for(let i=0;i<2;i++)for(let j=0;j<3;j++){
    if(!solid(i,j))continue
    cell[across]=i
    cell[2]=j
    for(const side of [-1,1]){
      face(along,side)
      if(!solid(i+side,j))face(across,side,empty(i+side,j))
      if(!solid(i,j+side))face(2,side,empty(i,j+side))
    }
  }
  const g=new BufferGeometry()
  g.setIndex(indices)
  g.setAttribute('position',new Float32BufferAttribute(vertices,3))
  {
    g.setAttribute('normal',new Float32BufferAttribute(normals,3))
    g.setAttribute('uv',new Float32BufferAttribute(new Float32Array(shade.length*2),2))
    g.setAttribute('shade',new Float32BufferAttribute(shade,1))
  }
  return g
}
