// Punti nel viewport di PDF.js a scala 1. Origine nell'angolo superiore
// sinistro, come nel canvas. Mai ricavare i mm dalla risoluzione del monitor.
export const mmPoint=25.4/72
const near=(a,b,t=.2)=>Math.abs(a-b)<=t
export const project=([a,b,c,d,e,f],x,y)=>[a*x+c*y+e,b*x+d*y+f]
function multiply(A,[a,b,c,d,e,f]){
  const [p,q,r,s]=A
  return [p*a+r*b,q*a+s*b,p*c+r*d,q*c+s*d,...project(A,e,f)]
}
const bound=points=>{
  let x=Infinity,y=Infinity,x1=-Infinity,y1=-Infinity
  for(const [u,v] of points){x=Math.min(x,u);y=Math.min(y,v);x1=Math.max(x1,u);y1=Math.max(y1,v)}
  return {x,y,x1,y1,w:x1-x,h:y1-y}
}
const within=(b,x,y)=>x>=b.x-.2&&x<=b.x1+.2&&y>=b.y-.2&&y<=b.y1+.2
const identical=(a,b)=>near(a.x,b.x,.65)&&near(a.y,b.y,.65)&&near(a.d||a.w,b.d||b.w,.8)
function add(list,item){
  if(list.length<500&&[item.x,item.y,item.d||item.w].every(Number.isFinite)&&!list.some(o=>identical(o,item)))list.push(item)
}

// I tratti orizzontali del bordo inferiore formano un profilo a gradini.
// Una rientranza deve essere delimitata da due verticali o dal lato del pezzo.
function outline(points,box,out){
  if(box.w<12||box.h<4)return
  const edges=points.map((a,i)=>[a,points[(i+1)%points.length]])
  // Le viste parziali possono terminare su un lato con un segno di
  // interruzione a zig-zag. Lo si tollera solo lontano dal bordo inferiore.
  const skew=edges.filter(([[x,y],[u,v]])=>!near(x,u)&&!near(y,v))
  if(skew.length>4||skew.some(([[x,y],[u,v]])=>Math.max(y,v)>box.y1-.2*box.h||
    Math.abs(u-x)>box.w*.12||Math.abs(y-v)>box.h*.1))return
  if(!edges.some(([[x,y],[u,v]])=>near(y,box.y)&&near(v,box.y)&&Math.abs(x-u)>box.w*.42))return
  if(out.boxes.length<1500)out.boxes.push(box)
  for(const [[x,y],[u,v]] of edges){
    const left=Math.min(x,u),right=Math.max(x,u),w=right-left,h=box.y1-y
    if(!near(y,v)||w<.6||h<.6||w>=box.w*.5||h>=box.h*.92)continue
    const side=a=>near(a,box.x)||near(a,box.x1)||edges.some(([[i,j],[k,l]])=>near(i,a)&&near(k,a)&&near(Math.max(j,l),box.y1)&&near(Math.min(j,l),y))
    if(side(left)&&side(right))add(out.notches,{x:left,y,w,h,box,source:'vettore'})
  }
}
// I vani per le attaccaglie possono aprirsi dall’alto o da un lato.
// Riusa il controllo dei gradini mettendo il bordo in esame in basso.
function wallOutline(points,box,out){
  if(points.length>600||box.w<10||box.h<4)return
  for(const [axis,sign] of [[1,-1],[0,-1],[0,1]]){
    const pts=points.map(p=>[p[1-axis],sign*p[axis]])
    const tmp={boxes:[],notches:[]}
    outline(pts,bound(pts),tmp)
    if(!tmp.boxes.length)continue
    if(!out.boxes.includes(box)&&out.boxes.length<1500)out.boxes.push(box)
    for(const n of tmp.notches){
      const v=sign>0?n.y:-n.y-n.h
      const [x,y,w,h]=axis?[n.x,v,n.w,n.h]:[v,n.x,n.h,n.w]
      add(out.wallCuts,{x,y,w,h,box,source:'vettore'})
    }
  }
}
function trace(points,curves,out,closed){
  if(points.length<3)return
  const box=bound(points)
  if(!curves){
    if(out.arrows?.length<1000&&(points.length===3||points.length===4&&near(points[0][0],points[3][0])&&near(points[0][1],points[3][1]))){
      // Estremità delle quote CAD con frecce triangolari.
      for(let i=0;i<3;i++){
        const [x,y]=points[i],[u,v]=points[(i+1)%3],[a,b]=points[(i+2)%3]
        const axis=near(u,a)&&near(y,(v+b)/2)?'x':near(v,b)&&near(x,(u+a)/2)?'y':null
        if(!axis)continue
        const len=axis==='x'?Math.abs(x-u):Math.abs(y-v),base=Math.hypot(a-u,b-v)
        if(len>=1&&len<=18&&base/len>.13&&base/len<1)out.arrows.push({axis,x,y})
      }
    }
    if(closed||near(points[0][0],points.at(-1)[0])&&near(points[0][1],points.at(-1)[1])){
      box.rectangle=points.length<=5&&points.every(([x,y])=>(near(x,box.x)||near(x,box.x1))&&(near(y,box.y)||near(y,box.y1)))
      if(points.length<601)outline(points,box,out)
      if(!box.rectangle)wallOutline(points,box,out)
    }
    return
  }
  const {w,h}=box,d=(w+h)/2,cx=box.x+w/2,cy=box.y+h/2
  if(curves<2||d<.65||d>225||Math.abs(w-h)>d*.075||points.length<9)return
  if(!points.every(([x,y])=>Math.abs(Math.hypot(x-cx,y-cy)-d/2)<Math.max(.16,d*.035)))return
  add(out.circles,{x:cx,y:cy,d,source:'vettore'})
}
// PDF.js 6.2 restituisce [operazione, [DrawOPS], limiti]. I comandi
// di curva vanno letti prima del render, che li sostituisce con Path2D.
export function vectorShapes(ops,OPS,viewport){
  const stack=[],out={circles:[],notches:[],wallCuts:[],boxes:[],arrows:[]}
  let matrix=viewport.transform,work=0
  for(const [i,op] of ops.fnArray.entries()){
    const args=ops.argsArray[i]
    if(op===OPS.save||op===OPS.paintFormXObjectBegin||op===OPS.beginGroup){
      stack.push(matrix)
      if(op===OPS.paintFormXObjectBegin&&args[0])matrix=multiply(matrix,args[0])
    }else if(op===OPS.restore||op===OPS.paintFormXObjectEnd||op===OPS.endGroup)matrix=stack.pop()||viewport.transform
    else if(op===OPS.transform)matrix=multiply(matrix,args)
    else if(op===OPS.constructPath){
      const data=args[1]?.[0]
      if(!data?.length||args[0]===OPS.endPath)continue
      work+=data.length
      if(work>2500000)break
      let points=[],curves=0,k=0
      const xy=()=>project(matrix,data[k++],data[k++])
      function flush(closed=false){
        trace(points,curves,out,closed);points=[];curves=0
      }
      while(k<data.length){
        const code=data[k++]
        if(code===0){flush();points.push(xy())}
        else if(code===1)points.push(xy())
        else if((code===2||code===3)&&points.length){
          const a=points.at(-1),b=xy(),c=xy(),d=code===2?xy():null
          for(let step=1;step<=6;step++){
            const t=step/6,s=1-t
            points.push(a.map((p,j)=>d?s**3*p+3*s*s*t*b[j]+3*s*t*t*c[j]+t**3*d[j]:s*s*p+2*s*t*b[j]+t*t*c[j]))
          }
          curves++
        }else if(code===4)flush(true)
        else break
      }
      flush([OPS.fill,OPS.eoFill,OPS.closeStroke,OPS.closeFillStroke].includes(args[0]))
    }
  }
  return out
}

// Per le scansioni cerca componenti scure con bordo circolare e sagome
// ortogonali chiuse. È un riconoscimento di forme, senza OCR dei numeri.
export function rasterShapes({width:w,height:h,data},scale){
  const out={circles:[],notches:[],wallCuts:[],boxes:[]}
  const pixels=w*h
  if(pixels>5500000||scale<=0)return out
  const ink=new Uint8Array(pixels),queue=new Int32Array(pixels)
  for(let i=0;i<pixels;i++){
    const j=4*i
    ink[i]=data[j+3]>80&&data[j]+data[j+1]+data[j+2]<455?1:0
  }
  for(let start=0;start<pixels;start++){
    if(ink[start]!==1)continue
    let end=1,left=w,top=h,right=0,bottom=0
    queue[0]=start;ink[start]=2
    for(let k=0;k<end;k++){
      const n=queue[k],x=n%w,y=(n/w)|0
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)
      for(let j=Math.max(0,y-1);j<=Math.min(h-1,y+1);j++)for(let i=Math.max(0,x-1);i<=Math.min(w-1,x+1);i++){
        const pos=j*w+i
        if(ink[pos]===1){ink[pos]=2;queue[end++]=pos}
      }
    }
    const width=right-left+1,height=bottom-top+1
    if(width<8||height<8)continue
    const d=(width+height)/2,cx=(left+right)/2,cy=(top+bottom)/2
    if(Math.abs(width-height)<=Math.max(1,d*.08)&&d<scale*150&&end>=2*d&&end<.88*width*height){
      const radial=new Float32Array(16)
      for(let j=0;j<end;j++){
        const x=queue[j]%w-cx,y=((queue[j]/w)|0)-cy
        const k=Math.floor((Math.atan2(y,x)+Math.PI)*8/Math.PI)%16
        radial[k]=Math.max(radial[k],Math.hypot(x,y))
      }
      if(Math.min(...radial)>d*.38&&Math.max(...radial)<d*.555){
        // Diametro sulla mezzeria del tratto. Approssimiamo l’area
        // dell’anello d'inchiostro con π/4 · (D_est² − D_int²).
        const inner=Math.sqrt(Math.max(0,d*d-4*end/Math.PI))
        if(inner>d*.23)add(out.circles,{x:(cx+.5)/scale,y:(cy+.5)/scale,d:(d+inner)/(2*scale),source:'immagine'})
      }
    }
    if(width<18||height<18||end<width*1.8||end>width*height*.35)continue
    const low=new Int32Array(width),high=new Int32Array(width).fill(bottom)
    const fromLeft=new Int32Array(height).fill(right),fromRight=new Int32Array(height)
    let topCount=0
    for(let i=0;i<end;i++){
      const x=queue[i]%w-left,y=(queue[i]/w)|0
      if(y-top<=2)topCount++
      low[x]=Math.max(low[x],y);high[x]=Math.min(high[x],y)
      fromLeft[y-top]=Math.min(fromLeft[y-top],left+x);fromRight[y-top]=Math.max(fromRight[y-top],left+x)
    }
    const flat=(edge,limit)=>edge.filter(v=>Math.abs(v-limit)<3).length
    if(flat(high,top)<width*.26||flat(low,bottom)<width*.25||flat(fromLeft,left)<height*.3||flat(fromRight,right)<height*.3)continue
    // Stima lo spessore del tratto lungo il bordo superiore e usa
    // il suo asse anche per i riferimenti del pannello.
    const stroke=[]
    for(const t of [.2,.35,.5,.65,.8]){
      let n=0,col=left+Math.floor(t*width)
      while(n<Math.min(height/3,18)&&ink[(high[col-left]+n)*w+col])n++
      stroke.push(n)
    }
    const half=Math.max(1,stroke.sort((a,b)=>a-b)[2])/2
    const box=bound([[(left+half)/scale,(top+half)/scale],[(right+1-half)/scale,(bottom+1-half)/scale]])
    box.rectangle=flat(high,top)>.94*width&&flat(low,bottom)>.94*width&&flat(fromLeft,left)>.94*height&&flat(fromRight,right)>.94*height
    box.source='immagine'
    if(out.boxes.length<1000)out.boxes.push(box)
    for(const [edge,limit,sign] of [[high,top,1],[fromLeft,left,1],[fromRight,right,-1]]){
      for(let i=0;i<edge.length;){
        if(sign*(edge[i]-limit)<5){i++;continue}
        const first=i
        while(i<edge.length&&sign*(edge[i]-limit)>=5)i++
        if(i-first<6||i-first>=edge.length/2)continue
        const level=edge[(i+first)>>1]
        if(edge.slice(first,i).some(v=>Math.abs(v-level)>3))continue
        const horizontal=edge===high
        const lo=(first?first-half:half)/scale,hi=(i<edge.length?i+half:i-half)/scale
        const delta=Math.abs(level-limit)/scale
        if(horizontal)add(out.wallCuts,{x:left/scale+lo,y:box.y,w:hi-lo,h:delta,box,source:'immagine'})
        else add(out.wallCuts,{x:sign>0?box.x:box.x1-delta,y:top/scale+lo,w:delta,h:hi-lo,box,source:'immagine'})
      }
    }
    if(topCount<width*.75)continue
    let x=0
    while(x<width){
      if(bottom-low[x]<5){x++;continue}
      const a=x
      while(x<width&&bottom-low[x]>=5)x++
      if(x-a<6||x-a>=width/2)continue
      const level=low[(a+x)>>1]
      if(level<top+5||low.slice(a,x).some(v=>Math.abs(v-level)>3))continue
      const first=a===0?box.x:(left+a-half)/scale,last=x===width?box.x1:(left+x+half)/scale
      add(out.notches,{x:first,y:(level+1-half)/scale,w:last-first,h:(bottom-level)/scale,box,source:'immagine'})
    }
  }
  return out
}
export function assignShapes(shapes,viewport){
  const area=b=>b.w*b.h
  const boxes=shapes.boxes.filter(b=>area(b)<viewport.width*viewport.height*.95&&b.w>=10&&b.h>=4).sort((a,b)=>area(a)-area(b))
  const circles=shapes.circles.filter(q=>q.x>=0&&q.y>=0&&q.x<=viewport.width&&q.y<=viewport.height)
  for(const c of circles)c.box=boxes.find(b=>within(b,c.x,c.y)&&b.w>=c.d*2.1&&b.h>=c.d)
  const wallCuts=[...(shapes.wallCuts||[])]
  for(const cut of boxes){
    if(!cut.rectangle||cut.w<4||cut.h<4)continue
    // Un rettangolo interno chiuso può essere una finestra passante.
    // In assenza di un pannello contenitore non si inventa un'origine.
    const box=boxes.find(b=>b.w>2*cut.w&&b.h>1.3*cut.h&&cut.x>b.x+.6&&cut.y>b.y+.6&&cut.x1<b.x1-.6&&cut.y1<b.y1-.6)
    if(box)add(wallCuts,{x:cut.x,y:cut.y,w:cut.w,h:cut.h,box,source:cut.source||'vettore'})
  }
  return {boxes,circles,notches:shapes.notches,wallCuts}
}
