// Le misure sono quote del profilo di progetto, da provare sul materiale.
// Una parete verticale chiusa da una piastrina non offre un bordo da tirare.
export const return45=6
export const ledge=4
export const plateThickness=2,plateOverlap=4
export const colors={none:['Aperto / naturale',''],yellow:['Ocra','#e39d16'],rust:['Terracotta','#b94d2d'],green:['Bosco','#126457'],blue:['Azzurro','#528eb7'],wood:['Noce','#895637']}
export const shaped=s=>s.type==='pocket'||s.type==='tray'
export const returns=r=>Math.max(r.ease||0,r.exit||0,r.under||0)

// Sul retro di un'intagliatura libera allarghiamo la sezione corta. Il
// bordo esterno di una presa aperta sulla costa rimane fermo. Lo stesso
// fattore genera solido, sezione, foro del controfrontale e vertici CSV.
export function bevelGrip(part,loop,depth){
  const [w,h]=part.size
  const limits=[w,h].map((total,i)=>{
    const points=loop.map(row=>row[i]),min=Math.min(...points),max=Math.max(...points)
    const openLow=min<.001,openHigh=max>total-.001
    const center=openLow?min:openHigh?max:(min+max)/2
    const radius=Math.max(max-center,center-min)
    const extra=Math.min(openLow?Infinity:min,openHigh?Infinity:total-max)
    return {i,min,max,center,radius,extra}
  })
  const axis=limits[0].radius<limits[1].radius?0:1
  const a=limits[axis]
  if(depth<ledge+return45||part.t-depth<0)
    throw Error(part.id+' · Il ritorno a 45° richiede almeno '+(ledge+return45)+' mm in profondità. Scegli una presa passante o aumenta lo spessore.')
  if(a.extra<return45+2||a.max-a.min<8)throw Error(part.id+' · Manca spazio per il ritorno a 45°. Allontana la presa dal bordo o scegli un’apertura passante.')
  const factor=a.radius/(a.radius+return45)
  const rear=loop.map(row=>row.map((v,j)=>j===axis?a.center+(v-a.center)/factor:v))
  return {rear,taper:{axis,center:a.center,factor},under:return45}
}

export function faceLoop(s){
  const a=s.taper
  return a?s.loop.map(row=>row.map((v,j)=>j===a.axis?a.center+(v-a.center)*a.factor:v)):s.loop
}

// Il fondello di una presa globale è una finitura integrata sulla
// superficie in fondo allo scavo. Lo spessore del pezzo non cambia.
export function coatRecess(o,r){
  if(!r.finish||r.finish==='none'||!r.under)return
  const [name,color]=colors[r.finish],loop=[]
  const a=r.w/2-r.r,b=r.h/2-r.r,radius=r.r+r.under
  for(const [j,[u,v]] of [[1,1],[-1,1],[-1,-1],[1,-1]].entries()){
    const n=j%2===0?a:b
    for(let i=0;i<16+Number(n>0);i++){
      const angle=Math.PI/2*(j+i/16)
      loop.push([r.x+u*a+radius*Math.cos(angle),r.y+v*b+radius*Math.sin(angle)])
    }
  }
  const lo=o.t-r.depth
  ;(o.operations??=[]).push({group:0,variant:r.type,target:o.id,tool:'bench',title:'Fondo '+name,
    note:'Finitura integrata sul fondo della presa a 45°. Il ritorno resta libero.',
    solids:[{axis:2,lo,hi:lo+.05,loop,color,kind:'item',illustration:true}]})
}
