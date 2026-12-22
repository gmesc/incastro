import * as T from 'three'

import {bottega} from './arredi.js'
import {ombra} from './legno.js'

// Gli ingombri e gli assi sono quelli di PT1, con un profilo illustrativo
// della vasca. Il progetto conserva gli scassi come dime da confermare.
function anello(w,d,r,h){
  const loop=[]
  for(let j=0;j<4;j++){
    const a=j*Math.PI/2
    const x=(j===0||j===3?1:-1)*(w/2-r)
    const z=(j<2?1:-1)*(d/2-r)
    for(let i=0;i<=12;i++){
      const v=a+i*Math.PI/24
      loop.push([x+Math.cos(v)*r,h,z+Math.sin(v)*r])
    }
  }
  return loop
}
function vasca(w,d,r,h){
  const rows=[
    [w+20,d+20,r+10,.2],[w+19,d+19,r+9.5,1.2],[w+16,d+16,r+8,2.4],
    [w-9,d-9,r-4,2.4],[w-14,d-14,r-6,1.2],[w-19,d-19,r-6,-2],
    [w-20,d-20,r-6,-6],[w-29,d-29,r-3,-h+30],
    [w-34,d-34,r,-h+18],[w-42,d-42,r,-h+11],
    [w-54,d-54,r,-h+7],[w-68,d-68,r,-h+5],[w-84,d-84,r,-h+4]
  ].map(o=>anello(...o))
  const g=new T.BufferGeometry(),points=[],indices=[],n=rows[0].length
  for(const [k,row] of rows.entries()){
    for(const [i,point] of row.entries()){
      points.push(...point)
      if(!k)continue
      const p=k*n+i,q=k*n+(i+1)%n
      indices.push(p-n,p,q-n,p,q,q-n)
    }
  }
  const middle=points.length/3
  points.push(0,-h+2,0)
  for(let i=0;i<n;i++)indices.push(middle-n+i,middle,middle-n+(i+1)%n)
  g.setIndex(indices)
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.computeVertexNormals()
  return g
}
export function lavaggio(root,m){
  const sink=m.devices?.find(o=>o.kind==='sink')
  const tap=m.devices?.find(o=>o.kind==='tap')
  if(!sink||!tap)return
  const centre=o=>new T.Vector3(o.xyz[0]+o.size[0]/2,o.xyz[1],o.xyz[2]+o.size[2]/2)
  const inox=new T.MeshStandardMaterial({color:0xb5bdbe,roughness:.31,metalness:.78,side:T.DoubleSide})
  const bordi=new T.MeshStandardMaterial({color:0xd4d7d6,roughness:.23,metalness:.79})
  const bronzo=new T.MeshStandardMaterial({color:0x43484a,roughness:.27,metalness:.68})
  const scuro=new T.MeshStandardMaterial({color:0x161d20,roughness:.42,metalness:.31})
  const add=(g,mat,pos)=>{
    const o=new T.Mesh(g,mat)
    o.position.copy(pos);o.castShadow=o.receiveShadow=true
    root.add(o)
    return o
  }
  function tubo(mat,da,a,r){
    const mesh=add(new T.CylinderGeometry(r,r,a.distanceTo(da),32),mat,da.clone().lerp(a,.5))
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),a.clone().sub(da).normalize())
    return mesh
  }
  const pos=centre(sink),depth=sink.size[1]
  pos.y+=depth
  add(vasca(...sink.cut,depth),inox,pos)
  const drain=centre(sink)
  drain.z-=sink.size[2]*.19
  const an=(r,h,mat)=>add(new T.CylinderGeometry(r,r,2.4,44),mat,drain.clone().add(new T.Vector3(0,h,0)))
  an(42,5,bordi);an(37,6,scuro);an(31,7,inox);an(6,8,scuro)
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5
    add(new T.CylinderGeometry(3.2,3.2,1,12),scuro,drain.clone().add(new T.Vector3(22*Math.cos(a),8.1,22*Math.sin(a))))
  }
  const c=centre(tap),h=tap.size[1],reach=tap.reach
  const P=(h,dz=0,dx=0)=>c.clone().add(new T.Vector3(dx,h,dz))
  // Rubinetto ad arco, ghiera, aeratore, perno e leva.
  tubo(bronzo,P(0),P(7),29)
  tubo(bordi,P(7),P(10),25)
  tubo(bronzo,P(10),P(134),23)
  tubo(bordi,P(134),P(137),20)
  tubo(bronzo,P(137),P(144),19)
  const r=reach/2,Y=h-r-12
  const path=new T.CurvePath()
  path.add(new T.LineCurve3(P(133),P(Y)))
  path.add(new T.CubicBezierCurve3(P(Y),P(Y+r*4/3),P(Y+r*4/3,reach),P(Y,reach)))
  path.add(new T.LineCurve3(P(Y,reach),P(Y-32,reach)))
  add(new T.TubeGeometry(path,80,12,20,false),bronzo,new T.Vector3())
  tubo(bronzo,P(Y-46,reach),P(Y-20,reach),14)
  tubo(bordi,P(Y-49,reach),P(Y-46,reach),13)
  tubo(scuro,P(Y-50,reach),P(Y-49,reach),11)
  tubo(bronzo,P(81,0,15),P(81,0,46),19)
  tubo(bordi,P(81,0,36),P(81,0,38),20)
  tubo(bronzo,P(87,0,42),P(155,18,42),5)
}

// Scocca continua curvata lungo il profilo del sedile. Una lieve conca
// trasversale e il raccordo allo schienale tengono la superficie tangente.
function scoccaSeduta(o,b){
  const profilo=new T.CatmullRomCurve3([
    [0,197,-26],[0,185,-7],[0,161,2],[0,94,4],[0,-46,0],
    [0,-118,6],[0,-153,28],[0,-169,71],[0,-181,150],[0,-202,228],[0,-207,253]
  ].map(([,z,y])=>new T.Vector3(0,y,z)))
  const punti=profilo.getSpacedPoints(62)
  const tangenti=punti.map((p,i)=>punti[Math.min(i+1,62)].clone().sub(punti[Math.max(i-1,0)]).normalize())
  const div=32,righe=punti.length-1
  function vertice(i,j,spessore){
    const u=i/div*2-1,v=j/righe,p=punti[j],t=tangenti[j]
    const distanza=Math.min(j,righe-j),r=33
    const bordo=distanza<4?r-Math.sqrt(Math.max(0,r*r-(r-distanza*9)**2)):0
    const larghezza=192-18*v-bordo
    const ds=(15+29*v*v)*u*u-spessore
    return [larghezza*u,p.y-t.z*ds,p.z+t.y*ds]
  }
  function superficie(colore,n,m,funzione,rovescia=false){
    const pos=[],uv=[],ind=[]
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      pos.push(...funzione(i,j))
      uv.push(i/n,j/m)
      if(i===n||j===m)continue
      const k=j*(n+1)+i,u=k+n+1
      ind.push(...(rovescia?[k,u,k+1,u,u+1,k+1]:[k,k+1,u,u,k+1,u+1]))
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(ind);g.computeVertexNormals()
    b.forma(o,g,colore,0,0,0)
  }
  const sedile=b.mat(0x5f776a)
  const esterno=b.mat(0xffebc3,'betulla')
  superficie(sedile,div,righe,(i,j)=>vertice(i,j,0))
  superficie(esterno,div,righe,(i,j)=>vertice(i,j,16),true)
  // Sette impiallacciature, compresi i due bordi di testa.
  for(const lato of [0,1])for(let s=0;s<7;s++){
    const tinta=s%2?0x99653c:0xf6d8a4
    superficie(tinta,righe,1,(i,j)=>vertice(div*lato,i,(s+j)*16/7),!!lato)
    superficie(tinta,div,1,(i,j)=>vertice(i,righe*lato,(s+j)*16/7),!lato)
  }
}

function piegato(o,b,mat,punti,raggio,raccordo){
  const linea=new T.CurvePath(),p=punti.map(v=>new T.Vector3(...v))
  let ultimo=p[0]
  for(let j=1;j<p.length-1;j++){
    const a=p[j],r=Math.min(raccordo,a.distanceTo(p[j-1])*.44,a.distanceTo(p[j+1])*.44)
    const da=a.clone().lerp(p[j-1],r/a.distanceTo(p[j-1])),aB=a.clone().lerp(p[j+1],r/a.distanceTo(p[j+1]))
    linea.add(new T.LineCurve3(ultimo,da))
    linea.add(new T.QuadraticBezierCurve3(da,a,aB))
    ultimo=aB
  }
  linea.add(new T.LineCurve3(ultimo,p.at(-1)))
  b.forma(o,new T.TubeGeometry(linea,220,raggio,12,false),mat,0,0,0)
}

// Le due zone, l'interasse e l'altezza sono quelli calcolati da Incastro.
export function sgabelli(root,seats,maps){
  const b=bottega(maps),grafite=b.mat(0x252e2e,'metallo')
  for(const zone of seats.zones)for(const [i,[sx,z,w]] of zone.boxes.entries()){
    const h=seats.seat,x=sx+w*.5
    // Il secondo sgabello è appena sfilato dal piano e ruota con la propria ombra.
    const frame=b.gruppo(root,x,0,z-106-(i===1?105:0),i===1?T.MathUtils.degToRad(-11):0)
    const o=b.gruppo(frame)
    scoccaSeduta(b.gruppo(o,0,h,0),b)
    // Telaio continuo a sbalzo, piegato a slitta, con poggiapiedi trasversale.
    const lato=u=>[[u*140,h-22,-125],[u*140,h-22,120],[u*185,14,191],[u*185,14,-201]]
    piegato(o,b,grafite,[...lato(-1),...lato(1).reverse()],12,48)
    const y=213,v=(y-14)/(h-36),dx=185-45*v,dz=191-71*v
    b.tubo(o,grafite,[-dx,y,dz],[dx,y,dz],12)
    b.box(o,grafite,0,y+7,dz,255,11,31,5)
    for(const u of [-1,1]){
      for(const zz of [-148,120])b.box(o,0x222728,u*185,5,zz,26,10,47,4)
      for(const zz of [-97,71])b.box(o,grafite,u*140,h-11,zz,41,14,51,5)
    }
    b.compatta(o)
    ombra(frame,0,0,528,422,0,true)
  }
}
