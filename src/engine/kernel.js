// Ogni worker possiede la propria istanza. Le viste dell'arena durano una sola
// chiamata sincrona. I risultati che escono dal modulo sono copie indipendenti.
let current=null
export const engine=()=>current
export async function installEngine(bytes){
  const {instance}=await WebAssembly.instantiate(bytes)
  const api=instance.exports
  if(api.version()!==1)throw Error('Versione del motore non compatibile.')
  const base=(Number(api.__heap_base)+15)&-16
  let revision=0
  function arena(n){
    revision++
    if(!Number.isSafeInteger(n)||n<0||n>384*1024*1024-base)throw RangeError('Memoria del motore insufficiente.')
    const missing=base+n-api.memory.buffer.byteLength
    if(missing>0)api.memory.grow(Math.ceil(missing/65536))
    return api.memory.buffer
  }
  function putBox(mem,i,box){
    box.center.toArray(mem,i)
    mem.set(box.half,i+3)
    for(let k=0;k<3;k++)box.local[k].toArray(mem,i+6+3*k)
  }
  const adapter={
    renderer(packet){
      if(!(packet instanceof Uint8Array)||packet.length<128||packet.length>84*1024*1024)throw Error('Scena non valida.')
      const size=packet.length
      new Uint8Array(arena(size),base,size).set(packet)
      const need=api.needed(base,size)
      if(!need)throw Error('Scena incompleta o fuori limite.')
      const buffer=arena(size+need)
      const output=api.prepare(base,size,base+size,need)
      if(!output)throw Error('Scena con valori non validi.')
      const config=new Float32Array(buffer,base,32)
      const width=config[2],height=config[3],samples=config[4],active=revision
      let pass=0,row=0
      return {width,height,samples,
        rows(first,end,sample){
          if(revision!==active||!Number.isInteger(first)||first!==row||!Number.isInteger(end)||end<=first||
            end>height||sample!==pass||sample>=samples)throw RangeError('Sequenza di rendering non valida.')
          api.trace(first,end,sample)
          if(end===height){pass++;row=0}else row=end
        },
        image(){
          if(revision!==active||!pass||row)throw Error('Fotogramma incompleto.')
          api.resolveFrame(pass)
          return new Uint8ClampedArray(buffer,output,width*height*4).slice()
        }
      }
    },
    relief(pixels,w,h,gain){
      if(!Number.isInteger(w)||!Number.isInteger(h)||w<=0||h<=0||w*h>4194304||pixels.length!==w*h*4||
        !Number.isFinite(gain)||gain<0||gain>8)throw RangeError('Mappa materiale non valida.')
      const size=pixels.length,mem=arena(2*size)
      new Uint8Array(mem,base,size).set(pixels)
      api.relief(base,w,h,gain,base+size)
      return new Uint8Array(mem,base+size,size).slice()
    },
    surface(o){
      const n=o.position.length/3,boxes=o.neighbors.length
      if(!Number.isInteger(n)||o.normal.length!==n*3||o.shade&&o.shade.length!==n||
        ![0,1,2].includes(o.axis)||o.edge!=null&&![0,1,2].includes(o.edge))throw Error('Superficie non valida.')
      const lo=base+22*8,p=lo+boxes*48,normal=p+12*n,shade=normal+12*n
      const uv=shade+(o.shade?4*n:0),ply=uv+8*n,colors=ply+(o.edge==null?0:4*n)
      const mem=arena(colors-base+(o.physical?0:n*12))
      const parameters=[o.axis,o.scale,o.edge??-1,o.t,o.layers,...o.offset,+!!o.origin,...(o.origin||[0,0]),
        o.side,...o.center,...o.extent,+!!o.open,+!!o.back,+!!o.rear,+!!o.foot]
      new Float64Array(mem,base,22).set(parameters)
      const bounds=new Float64Array(mem,lo,boxes*6)
      for(let j=0;j<boxes;j++){
        const {xyz,size}=o.neighbors[j]
        for(let i=0;i<3;i++){bounds[6*j+i]=xyz[i];bounds[6*j+3+i]=xyz[i]+size[i]}
      }
      new Float32Array(mem,p,3*n).set(o.position)
      new Float32Array(mem,normal,3*n).set(o.normal)
      if(o.shade)new Float32Array(mem,shade,n).set(o.shade)
      api.surface(base,lo,boxes,n,p,normal,o.shade?shade:0,uv,o.edge==null?0:ply,o.physical?0:colors)
      return {uv:new Float32Array(mem,uv,n*2).slice(),ply:o.edge==null?null:new Float32Array(mem,ply,n).slice(),
        colors:o.physical?null:new Float32Array(mem,colors,n*3).slice()}
    },
    walls(outer,back,center,inner){
      const n=outer.length
      if(n<3||n>4096||back.length!==n)throw RangeError('Profilo non valido.')
      const c=base+48*n,p=c+24,v=p+48*n,k=v+48*n
      const mem=arena(k-base+24*n)
      const data=new Float64Array(mem,base,6*n+3)
      for(let i=0;i<n;i++){
        outer[i].toArray(data,i*3)
        back[i].toArray(data,(i+n)*3)
      }
      center.toArray(data,6*n)
      if(!api.walls(base,n,c,+inner,p,v,k))throw Error('Profilo senza spessore.')
      return {position:new Float32Array(mem,p,n*12).slice(),normal:new Float32Array(mem,v,n*12).slice(),
        indices:new Uint32Array(mem,k,n*6).slice()}
    },
    box(size,divs=[1,1,1]){
      if(size.length!==3||size.some(x=>!Number.isFinite(x)||x<=0)||
        divs.length!==3||divs.some(x=>!Number.isInteger(x)||x<1||x>128))throw RangeError('Formato non valido.')
      const [x,y,z]=divs
      const triangles=4*(x*y+x*z+y*z)
      const values=6*((x+1)*(y+1)+(x+1)*(z+1)+(y+1)*(z+1))
      const normals=base+values*4,offset=normals+values*4
      const mem=arena(offset-base+triangles*12)
      api.boxMesh(...size,...divs,base,normals,offset)
      const idx=new Uint32Array(mem,offset,triangles*3)
      return {position:new Float32Array(mem,base,values).slice(),normal:new Float32Array(mem,normals,values).slice(),
        indices:values/3<65535?new Uint16Array(idx):idx.slice()}
    },
    edges(vertices,indices,degrees){
      if(vertices.length%3||indices.length%3||indices.length>1500000)throw RangeError('Triangoli non validi.')
      const capacity=2**Math.ceil(Math.log2(Math.max(2,indices.length*2)))
      const offset=base+vertices.length*4,table=offset+indices.length*4,out=table+capacity*24
      const mem=arena(out-base+indices.length*24)
      new Float32Array(mem,base,vertices.length).set(vertices)
      new Uint32Array(mem,offset,indices.length).set(indices)
      const n=api.creases(base,vertices.length/3,offset,indices.length,table,capacity,out,Math.cos(degrees*Math.PI/180))
      if(n<0)throw RangeError('Indice fuori dalla geometria.')
      return new Float32Array(mem,out,n*3).slice()
    },
    bending({a,b,t},modulus,mass,kg,center,gravity,steps=64){
      if(![a,b,t,modulus,gravity].every(v=>Number.isFinite(v)&&v>0)||![mass,kg].every(v=>Number.isFinite(v)&&v>=0)||
        !Number.isInteger(steps)||steps<2||steps>1024)throw RangeError('Parametri di flessione non validi.')
      const mem=arena((steps+1)*8)
      api.bending(a,b,t,modulus,mass*gravity,kg*gravity,+center,steps,base)
      return new Float64Array(mem,base,steps+1).slice()
    },
    contacts(active,rest,margin,individual){
      const n=active.length,m=rest.length,total=n+m+(individual?n:0)
      // Il volume massimo di risultati è limitato. Per scene più grandi
      // si usa la verifica per coppie senza una matrice quadratica.
      if(!n||n*(m+n)>250000||!Number.isFinite(margin))return null
      const groups=new Map(active.map(({group},i)=>[group,i+1]))
      const ids=active.map(q=>groups.get(q.group))
      const count=n*(m+n),byteSize=(19*total+count*3)*8,offset=base+total*19*8
      let buf,out,epoch=-1
      function set(i,box,group){
        putBox(buf,19*i,box)
        buf.set(box.bounds,19*i+15)
        buf[19*i+18]=group
      }
      const mapped=[...active.map(q=>q.o),...rest.map(q=>q.o),...(individual?active.map(q=>q.o):[])]
      return (moved,record,planes)=>{
        if(moved.length!==n)throw RangeError('Numero di corpi non valido.')
        if(epoch!==revision){
          const mem=arena(byteSize)
          epoch=revision
          buf=new Float64Array(mem,base,19*total)
          out=new Float64Array(mem,offset,count*3)
          for(let i=0;i<m;i++)set(n+i,rest[i],0)
          if(individual)for(let i=0;i<n;i++)set(n+m+i,active[i].home,ids[i])
        }
        for(let i=0;i<n;i++)set(i,moved[i].box,ids[i])
        const found=api.contacts(base,n,m,+individual,margin,offset,count)
        if(found<0)throw RangeError('Troppe interferenze.')
        let next=0
        for(let i=0;i<n;i++){
          while(next<found&&out[next*3]===i){
            record(mapped[i],mapped[out[next*3+1]],out[next*3+2])
            next++
          }
          planes(moved[i].box)
        }
      }
    },
    separation(a,b,limit=Infinity){
      const buf=new Float64Array(arena(240),base,30)
      putBox(buf,0,a);putBox(buf,15,b)
      return api.separation(base,limit)
    }
  }
  current=adapter
  return adapter
}
