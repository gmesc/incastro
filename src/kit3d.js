import {Box3,Matrix4,Vector3,InstancedMesh,Mesh,MeshStandardMaterial,FrontSide,DoubleSide} from 'three'
import {kitInfo} from './kit-domino.js'
import {connectorGeometry} from './connettori3d.js'
import {betweenPanels,freeSpace} from './esploso.js'
import {round} from './misure.js'

const axis=(k,sign)=>new Vector3().setComponent(k,sign)
const shifted=(x,y,z)=>new Matrix4().makeTranslation(x,y,z)
const steel=0xaab8c4,graphite=0x364651,alloy=0x71828f
const capColors={brn:0x82563a,slr:0xbec6c9,wht:0xf3f1ed,gr:0x696e72,brn1:0xb07342,brn2:0x603e2e}

// Il riferimento ortonormale del kit ha X lungo il tirante e Y verso la
// chiave. Z completa la terna anche sul pannello opposto e sui giunti piani.
function frame([pin,cam]){
  const x=axis(pin.axis,pin.sign),y=axis(cam.axis,-cam.sign)
  return new Matrix4().makeBasis(x,y,new Vector3().crossVectors(x,y)).setPosition(...pin.point)
}

export function kitParts(k){
  const {d,flat,middle,lr,anchor}=k,small=d===8,parts=[]
  const gauge=small?'D8':'D14'
  const origin=new Vector3()
  for(const [i,side] of k.sides.entries()){
    const [pin,cam]=side,basis=frame(side)
    const offset=round((cam.point[pin.axis]-pin.point[pin.axis])*pin.sign)
    const height=round((pin.point[cam.axis]-cam.point[cam.axis])*cam.sign)
    const wide=cam.width===30.5,top=Math.min(small?8:12.25,height-1.95)
    const base=Math.max(small?-6.1:-9.41,round(height-cam.depth+.18))
    const gap=small?11:17,central=middle?5:0
    // Nell'esploso di dettaglio il perno esce anche dalla boccola.
    // Le due coppie di semigusci FV si distinguono lungo il perno doppio.
    const travel=middle&&!lr?central+anchor.depth/2+6:central
    const across=(small?19:28)+travel
    // Nell’esploso del mobile i ripiani avanzano insieme. Il gruppo
    // centrale deve uscire anche lateralmente dal passante del divisorio.
    const clearance=middle?anchor.depth/2+8:0
    const mate=flat?k.sides[1-i][0].part:anchor.part
    function add(hole,code,label,shape,color,x,y,inset,separate,flip=false){
      const matrix=basis.clone().multiply(shifted(x,y,0))
      if(flip)matrix.multiply(new Matrix4().makeRotationX(Math.PI))
      const delta=v=>new Vector3(...v).applyMatrix4(basis).sub(origin.setFromMatrixPosition(basis))
      const lift=inset?delta(inset).addScaledVector(axis(pin.axis,pin.sign),clearance):delta([0,height+gap,0])
      parts.push({id:(k.key==='m6'||k.key==='cam34'?'KIT_'+k.id+'_'+k.key.toUpperCase():'DOMINO_'+k.id+'_'+k.key.toUpperCase()+'_'+gauge+'_'+(i+1))+'_'+code,
        kit:k.id,members:k.members,axis:inset?pin.axis:cam.axis,code,label,shape,color,matrix,part:hole.part,hole:hole.id,
        ends:inset?[pin.part,mate]:null,free:delta(separate),lift})
    }
    if(k.key==='cam34'||k.key==='m6'){
      const m6=k.key==='m6'
      add(anchor,m6?'VITE':'TIRANTE',m6?'Vite M6 × 50':'Tirante per eccentrico',
        m6?['m6',anchor.depth]:['camPin',anchor.depth,offset,pin.d],steel,0,0,[-10,0,0],[-46,0,0])
      if(!m6&&!pin.system)add(pin,'BOCCOLA','Boccola del tirante',['camSleeve',8],graphite,0,0,[-10,0,0],[-46,11,0])
      add(cam,m6?'BARILOTTO':'ECCENTRICO',m6?'Barilotto M6 Ø10 × 14':'Eccentrico Ø'+cam.d,
        ['receiver',cam.d,height,cam.depth,pin.d],alloy,offset,0,null,[0,height+10,0])
      continue
    }
    if(anchor&&!lr){
      // Sul divisorio le due metà seguono i rispettivi perni lungo
      // il passante. Un anello unico non potrebbe sfilarsi di lato.
      const shift=middle?[central,0,0]:[-anchor.depth-4,0,0]
      add(anchor,middle?'MSV':small?'KV':'SV_SA',middle?'Boccola MSV '+(i?'B':'A'):'Fermo a espansione'+(small?' KV':' SV-SA'),
        ['anchor',d,middle?anchor.depth/2:anchor.depth],alloy,0,0,shift,shift)
    }
    if(!flat||!i){
      const style=flat?'double':middle?i?'female':'male':lr?'euro':'single'
      const length=flat?0:middle?anchor.depth/2:lr?Math.min(12.1,anchor.depth-.12):anchor.depth-.85
      const label=flat?'Tirante doppio SV-DB':middle?'Perno MSV '+(i?'femmina':'maschio'):lr?'Perno Euro':small?'Tirante KV':'Tirante SV-AB'
      const name=flat?'SV_DB':middle?i?'MSV_F':'MSV_M':lr?'EURO':small?'TIRANTE':'SV_AB'
      add(flat?pin:anchor,name,label,['pin',d,style,length],steel,0,0,[central,0,0],[travel,0,0])
    }
    for(const n of [1,-1])add(pin,n===1?'GUSCIO_A':'GUSCIO_B','Semiguscio '+(n===1?'A':'B'),
      ['shell',d,flat],graphite,0,0,[flat?4:central,n*gap*.61,0],[flat?4:travel,n*gap,0],n===-1)
    add(cam,small?'FERMO':'SV_QA',small?'Fermo trasversale D8':'Fermo trasversale SV-QA',
      ['cam',d,base,top],alloy,offset,0,null,[across,0,0])
    if(wide)for(const n of [1,-1]){
      add(cam,n===1?'SV_V_A':'SV_V_B','Ampliamento SV-V '+(n===1?'A':'B'),
        ['clip',d],graphite,offset,0,null,[across,0,n*10],n===-1)
      parts.at(-1).lift.addScaledVector(axis(pin.run,Math.sign(parts.at(-1).free.getComponent(pin.run))),5)
    }
    add(cam,'VITE','Vite di serraggio',['screw',d],0x526272,offset,top+.16,null,[across,gap*.82,0])
    parts.at(-1).lift.addScaledVector(axis(cam.axis,-cam.sign),gap*.81)
    if(k.cap){
      add(cam,'TAPPO','Tappo '+k.cap,['cap',d],capColors[k.cover],offset,height,null,[across,gap*1.62,0])
      parts.at(-1).lift.addScaledVector(axis(cam.axis,-cam.sign),gap*1.57)
    }
  }
  return parts
}

function explodeKit(parts,kit,offsets,occupied,boxes){
  const sets=new Map()
  for(const part of parts){
    const base=part.ends?betweenPanels(offsets,...part.ends):offsets.panels.get(part.part)
    const p=new Vector3().setFromMatrixPosition(part.matrix).add(base).add(part.lift)
    part.matrix.setPosition(p)
    // Il doppio tirante resta fra le due tavole. Ogni coppia di
    // semigusci segue il perno, ogni tappo segue il suo fermo.
    const key=part.ends?(kit.flat?'bridge':part.ends[0]):part.hole
    if(!sets.has(key))sets.set(key,{box:new Box3(),items:[]})
    const set=sets.get(key),shape=JSON.stringify(part.shape)
    if(!boxes.has(shape)){
      const geometry=connectorGeometry(part.shape)
      geometry.computeBoundingBox()
      boxes.set(shape,geometry.boundingBox)
      geometry.dispose()
    }
    set.box.union(boxes.get(shape).clone().applyMatrix4(part.matrix))
    set.items.push(part)
  }
  for(const {box,items} of sets.values()){
    const move=freeSpace(box,occupied,items[0].axis)
    if(move){
      box.translate(move)
      for(const {matrix} of items)matrix.setPosition(new Vector3().setFromMatrixPosition(matrix).add(move))
    }
    occupied.push(box)
  }
}

export function* placedComponents(plan,offsets=null){
  const occupied=offsets?.obstacles.slice(),boxes=new Map()
  for(const group of plan?.groups||[]){
    const kit=kitInfo(plan,group),parts=kitParts(kit)
    if(offsets)explodeKit(parts,kit,offsets,occupied,boxes)
    yield* parts
  }
}

const material=(part,section=false)=>{
  const metal=!['cap','shell','clip','camSleeve'].includes(part.shape[0])
  return new MeshStandardMaterial({color:part.color,metalness:metal?.37:.04,roughness:metal?.37:.61,side:section?DoubleSide:FrontSide})
}

// I modelli ripetuti condividono la geometria. Nella guida ogni corpo
// conserva una posa indipendente, senza ricostruire le mesh a ogni fotogramma.
export function putConnectors(root,plan,flags,offsets){
  if(!plan?.groups.length||flags.emptyLocks||flags.install)return
  const byShape=new Map()
  for(const part of placedComponents(plan,flags.explode?offsets:null)){
    if(flags.single&&part.part!==flags.single)continue
    const key=JSON.stringify(part.shape)
    if(!byShape.has(key))byShape.set(key,[])
    byShape.get(key).push(part)
  }
  for(const parts of byShape.values()){
    const geometry=connectorGeometry(parts[0].shape)
    if(flags.assembly){
      for(const part of parts){
        const mesh=new Mesh(geometry,material(part))
        mesh.name=part.id
        mesh.userData.stageKit=part
        mesh.applyMatrix4(part.matrix)
        root.add(mesh)
      }
      continue
    }
    const mat=material(parts[0],flags.section)
    if(flags.technical)mat.metalness=0
    const mesh=new InstancedMesh(geometry,mat,parts.length)
    mesh.userData.kits=parts
    for(const [i,part] of parts.entries())mesh.setMatrixAt(i,part.matrix)
    mesh.instanceMatrix.needsUpdate=true
    root.add(mesh)
  }
}

// Esploso locale orientato allo stesso modo per tutte le facce del mobile.
// La scala è reale. Si muovono i corpi, mai i vertici dei componenti.
export function kitDetail(root,kit){
  const model=frame(kit.sides[0]).invert(),parts=kitParts(kit)
  const meshes=parts.map(part=>{
    const mesh=new Mesh(connectorGeometry(part.shape),material(part))
    mesh.name=part.id
    mesh.userData.kitPart=part
    mesh.applyMatrix4(model.clone().multiply(part.matrix))
    const start=mesh.position.clone()
    const motion=part.free.clone().applyMatrix4(model).sub(new Vector3().setFromMatrixPosition(model))
    root.add(mesh)
    return {mesh,start,motion}
  })
  return (amount,selected=-1)=>{
    for(const [i,{mesh,start,motion}] of meshes.entries()){
      mesh.position.copy(start).addScaledVector(motion,amount)
      mesh.material.color.set(i===selected?0x0789c4:parts[i].color)
      mesh.material.emissive.set(i===selected?0x07334b:0)
      // In posizione montata il perno può essere interamente coperto.
      const fade=selected>=0&&i!==selected&&amount<.85
      if(fade!==mesh.material.transparent){
        mesh.material.transparent=fade
        mesh.material.needsUpdate=true
      }
      mesh.material.depthWrite=!fade
      mesh.material.opacity=fade?.22+.78*amount/.85:1
    }
  }
}
