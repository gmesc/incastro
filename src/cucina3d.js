import * as T from 'three'

// Geometrie indicative per ingombro e posa. Il frontale è legno
// solo dove compare nella lista dei pannelli da tagliare.
// Corsa progressiva sulla ribalta e scorrimento laterale sul frigorifero.
// Le due leggi sono indicative, indipendenti dalla durata dell'animazione.
export function slideFactor(angle,vertical){
  const a=Math.min(Math.PI/2,Math.abs(angle))
  return vertical?1-Math.cos(a):Math.sin(a)
}
export function ovenLeaf(a){
  const [x,y,z]=a.xyz,[w,h,d]=a.size
  return {id:a.id+'-SPORT',module:a.module,role:'door',name:'Sportello forno',hand:'sx',angle:88,
    xyz:[x,y,z+d],size:[w,h*.83,a.faceT],drive:{type:'drop',link:'fixed',travel:0}}
}
export const movingDoors=m=>m.parts.filter(o=>o.role==='door').concat((m.devices||[]).filter(a=>a.kind==='oven').map(ovenLeaf))

const steel=0xb9c3ca,dark=0x282d31,glass=0x161e23,strip=0x75858d,white=0xeef1f3
export function applianceMeshes(root,m,flags={}){
  const objects=[],byId=new Map(m.parts.map(o=>[o.id,o]))
  for(const a of m.devices||[]){
    const [x,y,z]=a.xyz,[w,h,d]=a.size,c=x+w/2,f=z+d,k=z+d/2,end=y+h
    const group=new T.Group()
    group.name=a.id
    group.userData.device=a
    root.add(group)
    let parent=group
    const attach=(id,delta)=>{
      parent=new T.Group();parent.name=id
      parent.userData.device=a
      root.add(parent)
      objects.push({node:parent,id,delta})
    }
    function part(geo,x,y,z,col){
      const mat=new T.MeshStandardMaterial({color:col,roughness:col===glass?.18:.53,metalness:col===steel?.26:.09,
        ...(flags.xray?{transparent:true,opacity:.34,depthWrite:false}:{})})
      const mesh=new T.Mesh(geo,mat)
      mesh.position.set(x,y,z)
      parent.add(mesh)
      return mesh
    }
    const box=(x,y,z,w,h,d,col=steel)=>part(new T.BoxGeometry(Math.max(.1,w),Math.max(.1,h),Math.max(.1,d)),x,y,z,col)
    const disk=(x,y,z,r,h,col=steel)=>part(new T.CylinderGeometry(r,r,h,36),x,y,z,col)
    if(a.kind==='oven'){
      const leaf=ovenLeaf(a)
      const b=a.bodyW||w,H=Math.min(h,a.opening)
      box(c,y+H/2,z+10,b,H,20,dark)
      for(const dir of [-1,1])box(c+dir*(b/2-9),y+H/2,k,18,H,d,dark)
      for(const pos of [.025,.975])box(c,y+pos*H,k,b,H*.05,d,dark)
      for(const pos of [.26,.53])box(c,y+pos*H,k,b*.96,7,d*.87,strip)
      box(c,y+h*.915,f+9,w,h*.17,18,steel)
      box(c,y+h*.915,f+19,w*.3,h*.116,2,glass)
      for(const dir of [-1,1])disk(c+dir*w*.37,y+h*.915,f+22,19,14,dark).rotation.x=Math.PI/2
      if(!flags.open){
        attach(leaf.id)
        box(c,y+h*.415,f+a.faceT/2,w,h*.83,a.faceT,glass)
        box(c,y+h*.418,f+a.faceT+.4,w*.82,h*.54,.8,0x334048)
        box(c,y+h*.748,f+36,w*.84,18,22,steel)
        for(const dir of [-1,1])box(c+dir*w*.36,y+h*.748,f+26,22,18,20,strip)
      }
    }else if(a.kind==='fridge'||a.kind==='dishwasher'){
      const fridge=a.kind==='fridge',body=fridge?white:steel,trim=Math.min(24,d*.15,w*.08),gross=d-trim
      const foot=a.toeH||0
      if(foot)box(c,y+foot/2,z+(d-a.toe)/2,w,foot,d-a.toe,strip)
      box(c,y+(h+foot)/2,z+trim/2,w,h-foot,trim,body)
      for(const dir of [-1,1]){
        box(c+dir*(w-trim)/2,y+(h+foot)/2,z+gross/2,trim,h-foot,gross,body)
        box(c,y+(h+foot)/2+dir*(h-foot-trim)/2,z+gross/2,w,trim,gross,body)
      }
      for(let i=1;i<(fridge?6:3);i++){
        const Y=y+h*i/(fridge?6:3)
        box(c,Y,k,w-2*trim,fridge?6:16,d*.73,fridge?0xabbfc7:strip)
        if(!fridge)for(let j=0;j<11;j++)box(c+(j-5)*w*.08,Y+35,k,3,70,d*.68,steel)
      }
      for(const id of a.frontIds||[]){
        const panel=byId.get(id)
        if(!panel||flags.open)continue
        const bottom=Math.max(y,panel.xyz[1]),top=Math.min(end,panel.xyz[1]+panel.size[1]),u=(bottom+top)/2
        const left=panel.hand!=='dx',dir=left?1:-1
        if(a.link==='sliding'){
          attach(id)
          for(const pos of [.19,.81])box(c+dir*(w*.33-a.travel/2),bottom+(top-bottom)*pos,f-2,fridge?a.travel+76:26,fridge?22:a.travel+74,4,strip)
        }
        attach(id,a.link==='sliding'?{axis:fridge?0:1,distance:fridge?-dir*a.travel:-a.travel}:null)
        box(c,u,f-trim/2-4,w-6,top-bottom-4,trim-6,body)
        if(fridge){
          for(const pos of [.2,.5,.8])box(c,bottom+(top-bottom)*pos,f-trim-23,w*.83,40,56,0xcddbe0)
        }else box(c,u,f-trim-2,w*.85,(top-bottom)*.83,6,strip)
      }
    }else if(a.kind==='hood'){
      const [,coreW,cy,coreD]=a.core
      // L'estradosso del bordo poggia sulla faccia inferiore del pannello.
      const offset=a.depthOffset??0,zc=offset-cy
      box(c,y-4,k,w,8,d,steel)
      box(c,y+h/2,zc,coreW-2,h,coreD-2,strip)
      box(c,y-9,k,w*.88,3,d*.74,glass)
      for(let i=0;i<18;i++)box(c,y-11,z+d*(.16+i*.04),w*.85,2,4,strip)
      for(const s of [-1,1])disk(c+s*w*.36,y-10,f-22,12,3,white)
      const [xx,v,diameter,H]=a.duct
      if(diameter>0&&H>h)disk((a.moduleX||0)+xx,end+(H-h)/2,offset-v,diameter/2,H-h,steel)
    }else if(a.kind==='hob'){
      const [cw,cd]=a.cut
      box(c,end-1.5,k,w,4,d,glass)
      box(c,y+(h-4)/2,k,cw-3,h-4,cd-3,dark)
      for(const i of [-1,1])for(const j of [-1,1]){
        const r=Math.min(w,d)*(i===j?.187:.145)
        const coil=part(new T.RingGeometry(r-1.5,r,56),c+i*w*.235,end+.7,k+j*d*.235,strip)
        coil.rotation.x=-Math.PI/2
      }
      for(let i=-3;i<=3;i++)box(c+i*21,end+.9,f-27,11,.9,2,white)
    }else if(a.kind==='sink'){
      const [cw,cd]=a.cut
      const edgeX=Math.max(4,(w-cw)/2+4),edgeD=Math.max(4,(d-cd)/2+4)
      const bowlW=w-2*edgeX,bowlD=d-2*edgeD
      for(const side of [-1,1]){
        box(c+side*(w-edgeX)/2,end,k,edgeX,4,d,steel)
        box(c,end,k+side*(d-edgeD)/2,bowlW,4,edgeD,steel)
        box(c+side*(bowlW+2)/2,y+h/2,k,2,h,bowlD,strip)
        box(c,y+h/2,k+side*(bowlD+2)/2,bowlW+4,h,2,strip)
      }
      box(c,y+2,k,bowlW+4,4,bowlD+4,0x9baab1)
      disk(c,y+5,k-bowlD*.2,34,3,steel)
      disk(c,y+7,k-bowlD*.2,21,2,dark)
    }else if(a.kind==='tap'){
      const color=/nero|ner[oa] |schwarz/i.test(a.name)?dark:steel,R=Math.min(a.reach/2,h*.35)
      disk(c,y+4,k,w*.78,8,color)
      disk(c,y+h*.18,k,20,h*.36,color)
      const path=new T.CurvePath(),y0=end-R-10
      const v=(Y,Z)=>new T.Vector3(c,Y,k+Z)
      path.add(new T.LineCurve3(v(y+20,0),v(y0,0)))
      path.add(new T.CubicBezierCurve3(v(y0,0),v(y0+R*4/3,0),v(y0+R*4/3,a.reach),v(y0,a.reach)))
      path.add(new T.LineCurve3(v(y0,a.reach),v(y0-24,a.reach)))
      part(new T.TubeGeometry(path,64,10,12,false),0,0,0,color)
      disk(c,y0-23,k+a.reach,12,15,strip)
      disk(c+23,y+h*.26,k,15,30,color).rotation.z=Math.PI/2
      disk(c+36,y+h*.26+25,k,4.5,55,color)
    }
  }
  return transforms=>{
    for(const {node,id,delta} of objects){
      const tr=transforms.get(id)
      if(!tr)continue
      node.position.set(0,0,0)
      if(delta){
        const angle=new T.Quaternion().setFromRotationMatrix(tr).angleTo(new T.Quaternion())
        node.position.setComponent(delta.axis,delta.distance*slideFactor(angle,delta.axis===1))
      }
      node.position.applyMatrix4(tr)
      node.quaternion.setFromRotationMatrix(tr)
    }
  }
}
