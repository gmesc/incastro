import {Vector3,Group,Color} from 'three'
import {kitDetail} from './kit3d.js'

// L'HTML di banco deve funzionare anche senza GPU. Proiettiamo i solidi
// dell'esploso su un disegno vettoriale condiviso tra le schede identiche.
function illustration(kit){
  const root=new Group()
  kitDetail(root,kit)(1)
  root.updateMatrixWorld()
  const eye=new Vector3(.36,.5,1).normalize(),right=new Vector3(eye.z,0,-eye.x).normalize()
  const up=eye.clone().cross(right),sun=new Vector3(-.47,.84,.38).normalize()
  const project=v=>[right.dot(v),-up.dot(v),eye.dot(v)]
  const triangles=[],labels=[]
  for(const [i,mesh] of root.children.entries()){
    const g=mesh.geometry,{position}=g.attributes,index=g.index.array
    g.computeBoundingBox()
    const mid=g.boundingBox.getCenter(new Vector3()).applyMatrix4(mesh.matrixWorld)
    const {code}=mesh.userData.kitPart
    const upper=['TAPPO','VITE','GUSCIO_A','SV_V_B'].includes(code)
    labels.push({point:project(mid),id:i+1,upper,code})
    const xyz=Array.from({length:position.count},(_,j)=>new Vector3().fromBufferAttribute(position,j).applyMatrix4(mesh.matrixWorld))
    for(let j=0;j<index.length;j+=3){
      const a=xyz[index[j]],b=xyz[index[j+1]],c=xyz[index[j+2]]
      const normal=b.clone().sub(a).cross(c.clone().sub(a)).normalize()
      if(normal.dot(eye)<=1e-6)continue
      const colour=new Color().copy(mesh.material.color).multiplyScalar(.53+.64*Math.max(normal.dot(sun),0))
      const points=[a,b,c].map(project)
      triangles.push({points,z:points.reduce((v,p)=>v+p[2],0),fill:'#'+colour.getHexString()})
    }
    mesh.material.dispose()
    mesh.geometry.dispose()
  }
  const points=triangles.flatMap(t=>t.points)
  const [x,y]=[0,1].map(k=>Math.min(...points.map(p=>p[k])))
  const [w,h]=[0,1].map(k=>Math.max(...points.map(p=>p[k]))-[x,y][k])
  const scale=Math.min(558/w,216/h)
  const screen=([u,v])=>[Math.round((290+(u-x-w/2)*scale)*10)/10,Math.round((148+(v-y-h/2)*scale)*10)/10]
  const paths=[]
  for(const t of triangles.sort((a,b)=>a.z-b.z)){
    if(paths.at(-1)?.fill!==t.fill)paths.push({fill:t.fill,d:''})
    paths.at(-1).d+='M'+t.points.map(screen).join('L')+'Z'
  }
  const drawing=paths.map(({fill,d})=>'<path fill="'+fill+'" stroke="'+fill+'" stroke-width=".32" d="'+d+'"/>').join('')
  let marks=''
  for(const upper of [true,false]){
    const line=labels.filter(o=>o.upper===upper).map(item=>{
      const [cx,cy]=screen(item.point),out=cx<290?-1:1
      const shift=item.code==='VITE'?out*31:item.code==='GUSCIO_B'?out*17:0
      return {...item,cx,cy,target:cx+shift}
    }).sort((a,b)=>a.cx-b.cx||a.target-b.target)
    let previous=0
    const top=upper?15:282
    for(const [i,item] of line.entries()){
      const {cx,cy}=item
      const x=Math.round(Math.max(i?previous+29:14,Math.min(item.target,566-(line.length-i-1)*29)))
      previous=x
      marks+='<path d="M'+cx+' '+cy+'L'+x+' '+top+'" stroke="#2682ac" stroke-width=".86"/>'+
        '<circle cx="'+cx+'" cy="'+cy+'" r="2.4" fill="#ebfcff" stroke="#086586"/>'+
        '<circle cx="'+x+'" cy="'+top+'" r="10.5" fill="#086586"/>'+
        '<text x="'+x+'" y="'+(top+4)+'" font-size="11.5" font-weight="650" text-anchor="middle" fill="white">'+item.id+'</text>'
    }
  }
  return drawing+marks
}

export function kitDrawings(){
  const drawing=new Map()
  return {
    ref(k){
      const id='kit-'+k.key+'-'+k.sides.map(([,cam])=>Number(cam.width===30.5)).join('')
      if(!drawing.has(id))drawing.set(id,illustration(k))
      return '<svg class="assembly" role="img" aria-label="Esploso schematico '+k.id+'" viewBox="0 0 580 297"><use href="#'+id+'"/></svg>'
    },
    definitions(){
      if(!drawing.size)return ''
      return '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>'+
        [...drawing].map(([id,html])=>'<g id="'+id+'">'+html+'</g>').join('')+'</defs></svg>'
    }
  }
}
