import * as T from 'three'

// Si leggono solo le posizioni, gli indici e le matrici. Nessun loader di
// materiali, immagini, URI o codice di terzi viene invocato per questi file.
const MAX_BYTES=32*1024*1024, MAX_FACES=500000
const V=T.Vector3
class ModelError extends Error {}
function check(ok,message='File 3D incompleto o con dati non validi.'){
  if(!ok)throw new ModelError(message)
}
function vector(x,y,z){
  check([x,y,z].every(v=>Number.isFinite(v)&&Math.abs(v)<=1e12),'Coordinate 3D non valide.')
  return new V(x,y,z)
}

// Le quote usano i vertici effettivamente referenziati, in doppia precisione.
// La copia per la GPU è centrata e normalizzata anche per modelli fuori origine.
function triangles(){
  let data=new Float64Array(9*512), used=0, faces=0
  const bounds=new T.Box3(),ab=new V(),ac=new V(),groups=[0],kitTags=[]
  return {
    group(line=''){
      // Mantieni la separazione dei solidi senza fidarti dei nomi del file.
      if(used/9>groups.at(-1))groups.push(used/9)
      const index=groups.length-1
      if(kitTags.at(-1)?.index===index)kitTags.pop()
      const kit=/^o DOMINO_(K[1-9]\d{0,5})_(KV|MSV|KV32|MSV32|EV|FV)_D(8|14)_([12])_([A-Z_]{2,12})$/.exec(line)
      if(kit){
        const [,id,family,d,side,code]=kit
        kitTags.push({index,id,family,d:+d,side:+side,code})
      }
    },
    add(a,b,c){
      check(++faces<=MAX_FACES,'Il modello supera 500.000 triangoli. Esporta una copia più leggera.')
      if(ab.subVectors(b,a).cross(ac.subVectors(c,a)).lengthSq()===0)return
      if(used===data.length){
        const next=new Float64Array(Math.min(data.length*2,MAX_FACES*9))
        next.set(data);data=next
      }
      for(const p of [a,b,c]){
        bounds.expandByPoint(p)
        p.toArray(data,used);used+=3
      }
    },
    finish(){
      check(used>0,'Il file non contiene superfici 3D valide.')
      const center=bounds.getCenter(new V()).toArray(), size=bounds.getSize(new V())
      const scale=2/size.length()
      check(Number.isFinite(scale),'Ingombro 3D non valido.')
      const positions=new Float32Array(used)
      for(let i=0;i<used;i++)positions[i]=(data[i]-center[i%3])*scale
      return {positions,size:size.toArray(),groups,...(kitTags.length?{kitTags}:{})}
    }
  }
}

function* lines(bytes,obj=false){
  let text=new TextDecoder().decode(bytes).replace(/\r\n?/g,'\n')
  if(obj)text=text.replace(/\\\n/g,' ')
  let start=0
  while(start<text.length){
    let end=text.indexOf('\n',start)
    if(end===-1)end=text.length
    check(end-start<=128*1024,'Riga troppo lunga nel file 3D.')
    const line=text.slice(start,end).trim()
    if(line)yield line
    start=end+1
  }
}

function textVertex(fields){
  check(fields.length>=4&&fields.slice(1,4).every(s=>/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s)),
    'Vertice non valido nel file 3D.')
  return vector(+fields[1],+fields[2],+fields[3])
}

function readSTL(bytes,out){
  const view=new DataView(bytes)
  const n=bytes.byteLength>=84?view.getUint32(80,true):0
  if(84+50*n===bytes.byteLength){
    const point=i=>vector(view.getFloat32(i,true),view.getFloat32(i+4,true),view.getFloat32(i+8,true))
    for(let i=96;i<bytes.byteLength;i+=50)out.add(point(i),point(i+12),point(i+24))
    return
  }
  const error='STL non valido o incompleto. Verifica l’esportazione.'
  let phase='', points=[]
  for(const line of lines(bytes)){
    const fields=line.toLowerCase().split(/\s+/)
    switch(fields[0]){
      case 'solid':check(!phase,error);out.group();phase='solid';break
      case 'facet':check(phase==='solid',error);phase='facet';break
      case 'outer':check(phase==='facet'&&fields[1]==='loop',error);phase='loop';break
      case 'vertex':
        check(phase==='loop'&&points.length<3,error)
        points.push(textVertex(fields));break
      case 'endloop':check(phase==='loop'&&points.length===3,error);phase='end';break
      case 'endfacet':
        check(phase==='end',error);out.add(...points);points=[];phase='solid';break
      case 'endsolid':check(phase==='solid',error);phase='';break
      default:throw new ModelError(error)
    }
  }
  check(!phase,error)
}

function readOBJ(bytes,out){
  const vertices=[]
  for(const line of lines(bytes,true)){
    // Ignora anche mtllib e usemtl, senza aprire file collaterali.
    if(/^[og](?:\s|$)/.test(line)){out.group(line);continue}
    if(!/^[vf]\s/.test(line))continue
    const fields=line.split('#',1)[0].trim().split(/\s+/)
    if(fields[0]==='v'){
      check(vertices.length<MAX_FACES*3,'Troppi vertici nel file OBJ.')
      vertices.push(textVertex(fields))
      continue
    }
    check(fields.length>=4&&fields.length<=1025,'Faccia OBJ non valida o troppo complessa. Triangola prima di esportare.')
    const points=fields.slice(1).map(f=>{
      const index=f.split('/',1)[0]
      const i=+index, p=vertices[i<0?vertices.length+i:i-1]
      check(/^[+-]?\d+$/.test(index)&&i!==0&&p,'Indice di vertice OBJ non valido.')
      return p
    })
    if(points.length===3){out.add(...points);continue}
    // Proiezione sul piano di area maggiore, anche per facce concave.
    const normal=new V(),cross=new V()
    for(let i=0;i<points.length;i++)
      normal.add(cross.crossVectors(points[i],points[(i+1)%points.length]))
    const weights=normal.toArray().map(Math.abs)
    const axis=weights.indexOf(Math.max(...weights))
    const polygon=points.map(p=>new T.Vector2(p.getComponent((axis+1)%3),p.getComponent((axis+2)%3)))
    const flip=T.ShapeUtils.isClockWise(polygon)
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(polygon,[]))
      out.add(points[a],points[flip?c:b],points[flip?b:c])
  }
}

const natural=n=>Number.isSafeInteger(n)&&n>=0
function entry(list,i){
  check(Array.isArray(list)&&natural(i)&&i<list.length&&list[i]&&typeof list[i]==='object',
    'Indice GLB non valido.')
  return list[i]
}
function transform(node){
  function array(a,n){check(Array.isArray(a)&&a.length===n&&a.every(Number.isFinite),'Trasformazione GLB non valida.');return a}
  if(node.matrix!==undefined){
    const m=array(node.matrix,16)
    check(m[3]===0&&m[7]===0&&m[11]===0&&m[15]===1,'Matrice GLB non affine.')
    return new T.Matrix4().fromArray(m)
  }
  const q=new T.Quaternion().fromArray(array(node.rotation??[0,0,0,1],4))
  check(Math.abs(q.length()-1)<.001,'Rotazione GLB non valida.')
  return new T.Matrix4().compose(new V(...array(node.translation??[0,0,0],3)),
    q.normalize(),new V(...array(node.scale??[1,1,1],3)))
}

function readGLB(bytes,out){
  const view=new DataView(bytes), uint=i=>view.getUint32(i,true)
  const format='Serve un GLB 2.0 autonomo con geometria non compressa.'
  check(bytes.byteLength>=28&&uint(0)===0x46546c67&&uint(4)===2&&uint(8)===bytes.byteLength&&uint(16)===0x4e4f534a,format)
  const len=uint(12), start=28+len
  check(len>0&&len<=8*1024*1024&&len%4===0&&start<=bytes.byteLength&&uint(start-4)===0x004e4942&&
    start+uint(start-8)===bytes.byteLength,format)
  const doc=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(bytes,20,len)))
  check(doc?.asset?.version==='2.0'&&doc.buffers?.length===1,format)
  const buffer=entry(doc.buffers,0)
  check(buffer.uri===undefined&&(!doc.images||Array.isArray(doc.images)&&doc.images.every(i=>i&&i.uri===undefined)),
    'Il GLB contiene riferimenti a file esterni. Esporta un GLB con tutte le risorse incorporate.')
  check(natural(buffer.byteLength)&&uint(start-8)>=buffer.byteLength&&uint(start-8)-buffer.byteLength<=3,format)

  function accessor(i,position){
    const a=entry(doc.accessors,i)
    check(!a.sparse&&!a.normalized&&natural(a.count)&&a.count>0&&a.count<=MAX_FACES*3&&
      (position?a.type==='VEC3'&&a.componentType===5126:a.type==='SCALAR'&&[5121,5123,5125].includes(a.componentType)),format)
    const v=entry(doc.bufferViews,a.bufferView)
    check(v.buffer===0&&!v.extensions?.EXT_meshopt_compression&&!v.extensions?.KHR_meshopt_compression,format)
    const length=position?12:a.componentType===5121?1:a.componentType===5123?2:4
    const stride=v.byteStride??length, base=v.byteOffset??0, offset=a.byteOffset??0
    check([stride,base,offset,v.byteLength].every(natural)&&stride>=length&&stride<=252&&
      base+v.byteLength<=buffer.byteLength&&offset+(a.count-1)*stride+length<=v.byteLength,
      'Dati geometrici GLB fuori dai limiti del file.')
    return {count:a.count,get(j){
      check(natural(j)&&j<a.count,'Indice di vertice GLB fuori dai limiti.')
      const pos=start+base+offset+j*stride
      if(position)return vector(view.getFloat32(pos,true),view.getFloat32(pos+4,true),view.getFloat32(pos+8,true))
      return length===1?view.getUint8(pos):length===2?view.getUint16(pos,true):uint(pos)
    }}
  }

  let primitives=0
  function draw(primitive,matrix){
    check(++primitives<=50000,'Troppe primitive nel modello GLB.')
    const mode=primitive.mode??4
    if([0,1,2,3].includes(mode))return
    check([4,5,6].includes(mode)&&!primitive.targets?.length&&!primitive.extensions?.KHR_draco_mesh_compression,format)
    const pos=accessor(primitive.attributes?.POSITION,true)
    const indices=primitive.indices===undefined?null:accessor(primitive.indices,false)
    const n=indices?indices.count:pos.count
    check(n>=3&&(mode!==4||n%3===0),'Triangoli GLB incompleti.')
    function vertex(i){
      const p=pos.get(indices?indices.get(i):i).applyMatrix4(matrix)
      check([p.x,p.y,p.z].every(v=>Number.isFinite(v)&&Math.abs(v)<=1e12),'Coordinate GLB non valide.')
      return p
    }
    for(let i=2;i<n;i+=mode===4?3:1){
      const a=mode===6?0:i-2,b=i-1
      const reverse=mode===5&&i%2===1
      out.add(vertex(reverse?b:a),vertex(reverse?a:b),vertex(i))
    }
  }

  const scene=entry(doc.scenes,doc.scene??0),seen=new Set()
  function walk(ids,parent,level){
    check(Array.isArray(ids)&&level<128,'Gerarchia dei nodi GLB non valida o troppo profonda.')
    for(const i of ids){
      check(!seen.has(i)&&seen.size<20000,'Gerarchia GLB ciclica o troppo estesa.')
      seen.add(i)
      const node=entry(doc.nodes,i),matrix=parent.clone().multiply(transform(node))
      check(node.skin===undefined&&!node.extensions?.EXT_mesh_gpu_instancing,
        'Esporta il GLB come geometria statica, senza scheletro o istanze GPU.')
      if(node.mesh!==undefined){
        out.group()
        const {primitives}=entry(doc.meshes,node.mesh)
        check(Array.isArray(primitives)&&primitives.length>0,format)
        for(const primitive of primitives)draw(primitive,matrix)
      }
      walk(node.children??[],matrix,level+1)
    }
  }
  walk(scene.nodes??[],new T.Matrix4(),0)
}

export async function readReference(file){
  const ext=/\.(glb|obj|stl)$/i.exec(file?.name)?.[1]?.toLowerCase()
  check(ext,'Scegli un modello GLB, OBJ o STL.')
  check(file.size>0&&file.size<=MAX_BYTES,'Scegli un modello non vuoto fino a 32 MiB.')
  try{
    const bytes=await file.arrayBuffer()
    check(bytes.byteLength===file.size,'Lettura incompleta del modello.')
    const out=triangles(), read={glb:readGLB,obj:readOBJ,stl:readSTL}[ext]
    read(bytes,out)
    return {...out.finish(),unit:ext==='glb'?1000:1,up:ext==='stl'?'Z':'Y'}
  }catch(e){
    if(e instanceof ModelError)throw e
    throw new ModelError('Impossibile leggere il file '+ext.toUpperCase()+'. Verifica il formato e l’integrità del modello.')
  }
}
