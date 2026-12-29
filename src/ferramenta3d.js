import * as T from 'three'
import {movingDoors,slideFactor} from './cucina3d.js'

const V=T.Vector3,Y=new V(0,1,0)
// L'asse si trova sul bordo anteriore della struttura in entrambe le pose.
// I bracci indicano le parti abbinate, senza simulare un
// particolare cinematismo industriale a più fulcri.
// Un valore per ogni fronte, così anche un'inversione a metà corsa
// riparte dalla posa visibile e non da un estremo predefinito.
export function openings(m,fraction,selected=''){
  const ids=Array.isArray(selected)?selected:selected?[selected]:[]
  const picked=new Set(ids)
  const drawers=new Set(m.parts.filter(o=>picked.has(o.id)&&o.drawer).map(o=>o.drawer))
  const pose=new Map()
  const boxes=m.drawers||[]
  for(const box of boxes)pose.set(box.face,box.coveredBy||picked.size&&!drawers.has(box.code)?0:fraction)
  // Un interno non può uscire attraverso il frontale alto. La prima
  // metà della corsa apre il portante, la seconda il solo interno scelto.
  for(const box of boxes)if(box.coveredBy&&drawers.has(box.code)){
    pose.set(box.coveredBy,Math.min(1,fraction*2))
    pose.set(box.face,Math.max(0,fraction*2-1))
  }
  for(const door of movingDoors(m))pose.set(door.id,(picked.size?!picked.has(door.id):door.slide&&!door.slide.active)?0:fraction)
  for(const o of m.parts)if(o.travel)pose.set(o.id,picked.size&&!picked.has(o.id)?0:fraction)
  return pose
}
export function interpolateOpenings(m,start,final,t){
  const values=new Map()
  for(const [k,v] of final)values.set(k,start.get(k)+(v-start.get(k))*t)
  for(const d of m.drawers||[])if(d.coveredBy){
    const a=start.get(d.coveredBy),b=final.get(d.coveredBy)
    const x=start.get(d.face),y=final.get(d.face)
    if(a===b){
      // Passando da un interno all'altro, fai rientrare prima quello in uso.
      if(x!==y&&m.drawers.some(other=>other.coveredBy===d.coveredBy&&
        (start.get(other.face)-final.get(other.face))*(x-y)<0))
        values.set(d.face,x>y?x+(y-x)*Math.min(t*2,1):x+(y-x)*Math.max(0,t*2-1))
      continue
    }
    if(x===y)continue
    const delta=(Math.abs(a-b)+Math.abs(x-y))*t
    if(b>a){
      values.set(d.coveredBy,Math.min(b,a+delta))
      values.set(d.face,Math.max(x,x+delta-(b-a)))
    }else{
      values.set(d.face,Math.max(y,x-delta))
      values.set(d.coveredBy,Math.min(a,a-delta+(x-y)))
    }
  }
  return values
}
export function motions(m,fraction,selected=''){
  const pose=fraction instanceof Map?fraction:openings(m,fraction,selected)
  const moves=new Map()
  for(const item of m.drawers||[]){
    const value=pose.get(item.face)||0
    const move=new T.Matrix4().makeTranslation(0,0,item.travel*value*(item.turned?-1:1))
    for(const key of ['face','left','right','inner','back','floor'])moves.set(item[key],move)
  }
  for(const door of movingDoors(m)){
    const value=pose.get(door.id)||0
    if(door.slide){
      const x=door.slide.direction*door.slide.travel*value*(door.turned?-1:1)
      moves.set(door.id,new T.Matrix4().makeTranslation(x,0,0))
      continue
    }
    if(door.drive?.type==='drop'){
      const [,y,z]=door.xyz,angle=T.MathUtils.degToRad(door.angle||90)*value
      const shift=door.drive.travel*slideFactor(angle,true)
      moves.set(door.id,new T.Matrix4().makeTranslation(0,y,z)
        .multiply(new T.Matrix4().makeRotationX(angle)).multiply(new T.Matrix4().makeTranslation(0,shift-y,-z)))
      continue
    }
    const angle=T.MathUtils.degToRad(door.angle||90)*(door.hand==='dx'?1:-1)*value
    const x=door.pivot??door.xyz[0],z=door.xyz[2]+(!!door.inset!==!!door.turned?door.size[2]:0)
    const transform=new T.Matrix4().makeTranslation(x,0,z)
      .multiply(new T.Matrix4().makeRotationY(angle)).multiply(new T.Matrix4().makeTranslation(-x,0,-z))
    moves.set(door.id,transform)
  }
  for(const o of m.parts)if(o.travel)moves.set(o.id,new T.Matrix4().makeTranslation(0,0,(o.turned?-1:1)*o.travel*(pose.get(o.id)||0)))
  for(const o of m.parts)if(o.moveWith)moves.set(o.id,moves.get(o.moveWith)||new T.Matrix4())
  return moves
}

const Z=new V(0,0,1)
const matrix=(center,size,q=new T.Quaternion())=>new T.Matrix4().compose(center,q,size)
const line=(a,b,w,h)=>{
  const v=b.clone().sub(a)
  return matrix(a.clone().lerp(b,.5),new V(w,h,Math.max(.01,v.length())),new T.Quaternion().setFromUnitVectors(Z,v.normalize()))
}
const surface=(spot,axis,d,length)=>matrix(spot,new V(d,d,length),new T.Quaternion().setFromUnitVectors(Z,axis))
export function finish(article){
  const t=(article?.name||'').toLowerCase()
  const black=/ner[oa]\b|black|onice|antracite/.test(t)
  const light=/bianc[oa]|white/.test(t)
  const warm=/otton|bron[zc]/.test(t)
  return {
    metal:black?0x3c4247:warm?0xb48747:light?0xe0e2de:0x93a2ad,
    rim:black?0x6d7780:warm?0xeac58c:0xd9e0e4,
    dark:black?0x161b22:0x34404b,
    clip:/blum/i.test(article?.maker)?0xe97427:0x38657c,
    peg:/sipo/.test(t)?0x9c5133:0xdeab6a
  }
}

// Un solo lotto per sezione, anche in composizioni con più moduli.
// Per ogni istanza conserviamo la posa chiusa, il pannello di riferimento
// e, se presente, l'identificatore della lavorazione riportata in tavola.
export function hardwareMeshes(root,m,moves,technical=false,articles=new Map(),inspect=null,focus=''){
  if(m.hardwareIssues?.length)return
  if(m.rearHardware?.length){
    const rear=new Set(m.parts.filter(o=>o.turned).map(o=>o.id))
    const forward={parts:m.parts,holes:m.holes.filter(o=>!rear.has(o.part)),hinges:m.hinges.filter(o=>!rear.has(o.door)),slides:m.slides.filter(o=>!rear.has(o.board))}
    const poses=[hardwareMeshes(root,forward,moves,technical,articles,inspect,focus)]
    for(const {c,group} of m.rearHardware){
      if(!group.holes.length)continue
      const frame=new T.Group()
      frame.position.set(...c);frame.rotation.y=Math.PI;frame.updateMatrix();root.add(frame)
      const local=pose=>new Map([...pose].filter(([id])=>rear.has(id)).map(([id,t])=>[id,frame.matrix.clone().multiply(t).multiply(frame.matrix)]))
      const apply=hardwareMeshes(frame,group,local(moves),technical,articles,inspect,focus)
      poses.push(pose=>apply(local(pose)))
    }
    return pose=>poses.forEach(apply=>apply(pose))
  }
  const bars=[],pins=[],joints=[],bushes=new Map()
  const byGroup=new Map(),parts=new Map(m.parts.map(o=>[o.id,o]))
  for(const h of m.holes||[]){
    if(!byGroup.has(h.group))byGroup.set(h.group,[])
    byGroup.get(h.group).push(h)
  }
  let key,article,colors
  function begin(group){
    key=group;article=articles.get(group);colors=finish(article)
    return !inspect||inspect===article&&(!focus||focus===key)
  }
  function put(list,base,color,part='',role='',hole='',factor=1){
    const item={base,color,group:key,article,part,role,hole,factor}
    list.push(item)
    return item
  }
  const bar=(x,y,z,w,h,l,c,part,role,factor)=>{
    if(w>0&&h>0&&l>0)put(bars,matrix(new V(x,y,z),new V(w,h,l)),c,part,role,'',factor)
  }
  const pin=(v,axis,d,l,c,part,role,hole)=>put(pins,surface(v,axis,d,l),c,part,role,hole)
  const offset=(v,x,y,z)=>v.clone().add(new V(x,y,z))
  // Il segno di foratura punta dentro il legno. Gambo e testa sono
  // coassiali anche per una serie libera, un fianco destro o una clip.
  function screw(h,thickness){
    const axis=new V().setComponent(h.axis,h.sign)
    const pt=n=>new V(...h.point).addScaledVector(axis,n)
    const {d,depth,part}=h,cap=Math.max(3.8,Math.min(d*1.95,11))
    const head=inspect?0xe3923e:colors.rim
    const insert=h.kind==='fix'&&/inserta|espansione/i.test(article?.name)||h.kind==='hanger'&&d>=7
    if(insert){
      pin(pt(depth/2),axis,d*.98,depth,colors.dark,part,'insert',h.id)
      for(const k of [.25,.5,.75])pin(pt(depth*k),axis,d,depth*.07,colors.rim,part,'rib')
      pin(pt(-thickness-.2),axis,d*1.17,1,head,part,'head',h.id)
      return
    }
    pin(pt(depth/2),axis,d*.94,depth,colors.dark,part,'shank',h.id)
    pin(pt(-thickness/2),axis,cap+1,thickness,colors.metal,part,'seat')
    pin(pt(-thickness-.55),axis,cap,1.1,head,part,'head',h.id)
    const rot=new T.Quaternion().setFromUnitVectors(Z,axis)
    for(const w of [.14,.64])put(bars,matrix(pt(-thickness-1.15),new V(w*cap,(.78-w)*cap,.12),rot),colors.dark,part,'drive')
  }
  for(const g of m.slides||[]){
    if(!begin(g.group))continue
    const {x,y,z,dir,gap,height:h,length:l,board,hidden:c}=g
    const {metal,rim,dark,clip}=colors
    const holes=byGroup.get(key)||[]
    if(c){
      const top=y+c.axis,seat=x+dir*(gap+c.sideT+c.railOffset+c.railW/2)
      const front=Math.min(z,c.hook[2]+c.depth-c.sideT)
      const from=z-l,span=front-from,mid=(from+front)/2
      bar(x+dir*gap*.15,top-h/2,z-l/2,.3*gap,h,l,metal,'','fixed')
      const lower=Math.min(h*.2,h-c.rise)
      const inner=seat-dir*c.railW/2
      bar((inner+x)/2,top-h+lower/2,mid,Math.abs(inner-x),lower,span,metal)
      bar(seat,top-h*.88,mid,c.railW,h*.24,span,dark,'','fixed')
      bar(seat,top-h*.59,mid,c.railW*.9,h*.34,span,metal,board,'intermediate',.5)
      bar(seat,top-h*.21,(front+c.hook[2])/2,c.railW*.8,h*.42,front-c.hook[2],rim,board,'runner')
      for(const k of [-1,1])bar(seat+k*c.railW*.37,top-h*.4,(front+c.hook[2])/2,c.railW*.06,h*.28,front-c.hook[2],metal,board,'lip')
      if(article){
        const tip=/tip.on|push.to.open/i.test(article.name)
        const wide=/heavy duty/i.test(article.name)
        const width=c.railW*(wide?.8:.56),len=Math.min(72,span*.28)
        // Carter ed estremità del primo stadio, nell’ingombro della guida.
        bar(seat,top-h*.9,front-len/2,width,.23*h,len,metal,'','damper')
        bar(seat,top-h*.89,front-1,width, .27*h,2,tip?0x4486aa:clip,'','end')
      }
      for(const hole of holes){
        if(hole.kind==='case')screw(hole,.3*gap)
        if(hole.kind==='hook'){
          const [hx,hy,hz]=hole.point,base=new V(hx,hy,hz)
          pin(offset(base,0,0,hole.depth/2),Z,hole.d*.94,hole.depth,dark,hole.part,'hook',hole.id)
          put(bars,line(new V(seat,top-h*.2,hz-1.4),offset(base,0,0,-1.4),3,4),metal,hole.part,'hookArm')
          pin(offset(base,0,0,-1.6),Z,hole.d,3.2,metal,hole.part,'hookBoss')
        }
        if(hole.kind==='clip'){
          const [cx,cy,cz]=hole.point,reach=(cx-seat)*dir
          bar((cx+seat)/2,cy-2,cz,Math.abs(reach)+9,4,10,clip,hole.part,'lock')
          screw(hole,4)
        }
      }
    }else{
      const strip=(ratio,high,width,dy,color,part,role,factor)=>
        bar(x+dir*gap*ratio,y+h*dy,z-l/2,gap*width,h*high,l,color,part,role,factor)
      strip(.11,1,.22,0,metal,'','fixed')
      for(const sign of [-1,1])strip(.42,.09,.58,sign*.455,rim)
      strip(.465,.78,.422,0,dark,board,'intermediate',.5)
      strip(.52,.55,.42,0,metal,board,'intermediate',.5)
      strip(.85,.64,.3,0,rim,board,'runner')
      strip(.725,.14,.083,0,dark,board,'lip')
      for(const h of holes)screw(h,gap*(h.kind==='case'?.22:.3))
    }
  }
  for(const h of m.hinges||[]){
    if(!begin(h.group))continue
    const {dir,d,door,plateFront=12}=h
    const {metal,rim,dark}=colors,holes=byGroup.get(key)||[]
    const cup=holes.find(h=>h.kind==='cup')
    if(!cup)continue
    const plate=new V(...h.mount),pos=new V(...cup.point)
    const base=offset(plate,dir*1.5,0,0)
    bar(...base.toArray(),3,16,Math.min(22,plateFront*2),metal,'','plate')
    const a=offset(plate,dir*9,0,Math.min(4,plateFront/2))
    bar(plate.x+dir*6,plate.y,plate.z,7,15,plateFront*2,dark,'','shoe')
    pin(offset(pos,0,0,cup.depth/2),Z,d*.99,cup.depth,metal,door,'cup',cup.id)
    pin(offset(pos,0,0,-1),Z,d+3,2,rim,door,'rim')
    pin(offset(pos,0,0,-2.1),Z,d*.83,.3,dark,door,'well')
    const b=offset(pos,-dir*d*.16,0,-4.7)
    bar(...b.toArray(),d*.44,15,5,metal,door,'pivot')
    if(/blumotion|sensys/i.test(article?.name)){
      const cap=offset(pos,dir*d*.2,0,-3.5)
      bar(...cap.toArray(),d*.21,d*.52,2.8,rim,door,'damper')
      bar(cap.x,cap.y+d*.14,cap.z-1.75,d*.14,d*.14,1,colors.clip,door,'catch')
    }
    for(const hole of holes){
      const v=new V(...hole.point)
      if(hole.kind==='plate'){
        const u=offset(v,dir*1.5,0,0)
        // Ali della basetta direttamente sui punti di fissaggio.
        const delta=u.clone().sub(base)
        if(delta.lengthSq())put(bars,matrix(u.clone().lerp(base,.5),new V(3,11,delta.length()),
          new T.Quaternion().setFromAxisAngle(new V(1,0,0),-Math.atan2(delta.y,delta.z))),metal,'','wing')
        pin(u,new V(1,0,0),11,3,metal,'','wing')
        screw(hole,3)
      }else if(hole.kind==='fix'){
        const u=offset(v,0,0,-1),delta=v.clone().sub(pos)
        put(bars,matrix(u.clone().lerp(offset(pos,0,0,-1),.5),new V(12,delta.length(),2),
          new T.Quaternion().setFromAxisAngle(Z,-Math.atan2(delta.x,delta.y))),rim,door,'wing')
        pin(u,Z,Math.max(12,hole.d+4),2,rim,door,'wing')
        screw(hole,2)
      }
    }
    // Due bielle rigide di uguale lunghezza. Il gomito si ricava
    // dall'intersezione delle circonferenze dei due perni ad ogni posa.
    const o=parts.get(door),x=o.pivot??o.xyz[0],z=o.xyz[2]+(o.inset?o.size[2]:0)
    const radius=(Math.hypot(a.x-x,a.z-z)+Math.hypot(b.x-x,b.z-z))*.505
    const outer=put(bars,null,metal,'','arm'),inner=put(bars,null,rim,'','lever')
    const elbow=pin(a,Y,7,15,dark,'','elbow')
    pin(a,Y,6,16,rim,'','fulcrum')
    pin(b,Y,6,17,rim,door,'axle')
    joints.push(pose=>{
      const end=b.clone()
      if(pose.has(door))end.applyMatrix4(pose.get(door))
      const dx=end.x-a.x,dz=end.z-a.z
      const perpendicular=new V(dir*dz,0,-dir*dx).normalize()
      const reach=Math.sqrt(Math.max(0,radius*radius-(dx*dx+dz*dz)/4))
      const joint=a.clone().lerp(end,.5).addScaledVector(perpendicular,reach)
      outer.base=line(a,joint,10,12)
      inner.base=line(joint,end,7,10)
      elbow.base=surface(joint,Y,7,15)
    })
  }
  for(const [group,holes] of byGroup){
    if(holes[0].kind!=='hanger'||!begin(group))continue
    for(const h of holes)screw(h,3)
  }
  // Bussole cave. Diametro nominale interno e intaglio di montaggio sono
  // rappresentati schematicamente. Il foro nel pannello usa il preforo reale.
  for(const h of m.holes||[]){
    if(h.kind!=='threaded'||!begin(h.group))continue
    const axis=new V().setComponent(h.axis,h.sign)
    const pt=n=>new V(...h.point).addScaledVector(axis,n)
    const inner=+h.nominal.slice(1)/h.body
    if(!bushes.has(inner))bushes.set(inner,[])
    const band=(pos,d,height,color)=>put(bushes.get(inner),surface(pt(pos),axis,d,height),color,h.part,'threaded',h.id)
    band(h.length/2,h.body,h.length,colors.metal)
    band(0,h.body+.2,.48,inspect?0xe3923e:colors.rim)
    for(let i=1;i<=5;i++)band(i*h.length/6,h.body+.1,.24,colors.dark)
  }
  const batches=[]
  for(const [inner,list] of [[-1,bars],[0,pins],...bushes]){
    if(!list.length)continue
    let geometry
    if(inner>0){
      const shape=new T.Shape(),cut=new T.Path()
      shape.absarc(0,0,.5,0,Math.PI*2,false);cut.absarc(0,0,inner/2,0,Math.PI*2,true)
      shape.holes.push(cut)
      geometry=new T.ExtrudeGeometry(shape,{depth:1,curveSegments:20,bevelEnabled:false}).translate(0,0,-.5)
    }else geometry=list===bars?new T.BoxGeometry():new T.CylinderGeometry(.5,.5,1,32).rotateX(Math.PI/2)
    const material=new T.MeshStandardMaterial({roughness:technical?1:.48,metalness:technical?0:.34})
    const mesh=new T.InstancedMesh(geometry,material,list.length)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.userData.hardware=list
    for(const [i,item] of list.entries())mesh.setColorAt(i,new T.Color(item.color))
    root.add(mesh)
    batches.push(mesh)
  }
  const result=new T.Matrix4()
  function pose(transforms){
    for(const update of joints)update(transforms)
    for(const mesh of batches){
      for(const [i,o] of mesh.userData.hardware.entries()){
        const move=transforms.get(o.part)
        result.copy(o.base)
        if(move){
          if(o.factor===.5)result.elements[14]+=move.elements[14]*.5
          else result.premultiply(move)
        }
        mesh.setMatrixAt(i,result)
      }
      mesh.instanceMatrix.needsUpdate=true
      mesh.boundingBox=mesh.boundingSphere=null
    }
  }
  pose(moves)
  return pose
}
