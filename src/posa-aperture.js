import {checkOperations} from './sedi-dettagli.js'
import {arc,prism,rect,ensure,operation} from './dettagli.js'
import {fmt,round} from './misure.js'
import {openers,openerFit,openerGap,openerOptions,boreSize,supportOptions,adapterInfo} from './aperture.js'
import {meetsChannel,meetsMitre} from './interferenze.js'

const end=(o,k)=>round(o.xyz[k]+o.size[k])
const middle=(o,k)=>round(o.xyz[k]+o.size[k]/2)
const margin=(o,k,v)=>round(Math.min(v-o.xyz[k],end(o,k)-v))
const fitsAt=(o,x,y,pad)=>margin(o,0,x)>=pad&&margin(o,1,y)>=pad
const wall=o=>o.role==='side'||o.role==='divider'
const fixed=(p,o)=>['bottom','top'].includes(o.role)||o.role==='shelf'&&(p.fixed||p.rows)
const onPlate=(a,s)=>!a.depth||!!a.adapter&&s.mount!=='bore'

// La posizione è in coordinate del modulo. Il punto deve appoggiarsi
// a un pannello reale, sotto il retro dell'anta e sul lato di presa.
export function openerPositions(s,door,p,m){
  const a=openers[s.product],right=door.hand==='sx',sign=right?1:-1
  const free=right?end(door,0):door.xyz[0],along=round(free-sign*s.offset)
  const aim=round(door.xyz[1]+(s.y||door.size[1]/2))
  const play=openerGap(p,door.bay),z=round(door.xyz[2]-play)
  const list=[],komplement=a===openers.ikeaKomplement
  for(const o of m.parts){
    if(!wall(o)&&!fixed(p,o))continue
    const vertical=wall(o),place=vertical?'side':o.role
    if(s.place!=='auto'&&s.place!==place)continue
    if(komplement&&place!=='side'&&place!=='shelf')continue
    if(komplement&&place==='side'&&m.parts.filter(t=>t.role==='door'&&t.bay===door.bay&&t.space===door.space).length>1)continue
    const front=end(o,2),reach=round(z-o.xyz[2])
    if(vertical&&Math.abs(free-middle(o,0))>o.t+12)continue
    if(!vertical&&Math.abs(end(door,1)-middle(o,1))>o.t+12&&place==='top')continue
    if(!vertical&&Math.abs(door.xyz[1]-middle(o,1))>o.t+12&&place==='bottom')continue
    function add(x,y,kind){
      // Il riscontro adesivo rettangolare segue la costa.
      const [padX,padY]=a===openers.salicePush?(vertical?[7,10]:[10,7]):[7.5,7.5]
      // Se il bordo dell’anta richiede più spazio per il riscontro,
      // sposta solo l'asse trasversale e conserva la quota richiesta.
      if(kind==='bore'){
        if(vertical)x=Math.max(door.xyz[0]+padX,Math.min(x,end(door,0)-padX))
        else y=Math.max(door.xyz[1]+padY,Math.min(y,end(door,1)-padY))
      }
      x=round(x);y=round(y)
      if(margin(door,0,x)<padX||margin(door,1,y)<padY||sign*(free-x)>door.size[0]/2)return
      if(kind==='bore'){
        if(!fitsAt(o,x,y,6.5)||o.size[2]<a.depth+2)return
        const h={axis:2,sign:-1,d:10,width:10,depth:a.depth,point:[x,y,z]}
        if(meetsMitre(o,h)||meetsChannel(o,h,m.groove))return
        for(const cut of o.cutouts||[]){
          if(Math.abs(x-o.xyz[0]-cut.x)<5+cut.w/2&&cut.y+cut.d/2>o.size[2]-a.depth)return
        }
      }else{
        // La dima del produttore determina le viti e l'ingombro finale.
        // Evitiamo di segnare una zona già occupata da un altro pannello.
        if(vertical?margin(o,1,y)<10:margin(o,0,x)<10)return
        if(m.parts.some(v=>v!==o&&v!==door&&(wall(v)||['shelf','top','bottom','accessory'].includes(v.role))&&
          margin(v,0,x)>-7&&margin(v,1,y)>-7&&end(v,2)>z-(a.depth||16)&&v.xyz[2]<z))return
      }
      const score=Math.abs(y-aim)+(vertical?0:10)+(kind==='adapter'?40:0)
      list.push({support:o.id,place,kind,x,y,z,play,score,product:s.product,target:door.id})
    }
    if(a.depth&&s.mount!=='plate'&&front===z)
      add(vertical?middle(o,0):along,vertical?aim:middle(o,1),'bore')
    if(onPlate(a,s)&&s.mount!=='bore'&&front>=z&&reach>=(a.depth||0)+2){
      const x=vertical?(right?o.xyz[0]-12:end(o,0)+12):along
      const y=vertical?aim:place==='bottom'?end(o,1)+12:o.xyz[1]-12
      add(x,y,a.depth?'adapter':'template')
    }
  }
  return list.sort((u,v)=>u.score-v.score)
}

const mark=solid=>({...solid,illustration:true})
const pointLabel=(x,y)=>'X '+fmt(x)+' · Y '+fmt(y)+' mm'
export function fitOpener(s,door,p,m){
  const a=openers[s.product],name=openerOptions[s.product],play=openerGap(p,door.bay)
  const fit=openerFit(a,door,p)
  ensure(!fit,door.id+' · '+fit)
  ensure(!a.min||s.play>=a.min,name+' · Lascia almeno '+fmt(a.min)+' mm dietro l’anta con piastrina adesiva.')
  ensure(!a.trigger||s.play>a.trigger,name+' · La luce deve permettere la corsa di azionamento di '+fmt(a.trigger)+' mm. Verifica la dima.')
  ensure(s.mount!=='plate'||onPlate(a,s),name+' · Per questa variante è previsto il foro in costa.')
  ensure(s.mount!=='bore'||a.depth,name+' · Posa con dima. Scegli il montaggio su supporto.')
  ensure(s.y<door.size[1],door.id+' · L’altezza scelta supera l’anta.')
  const positions=openerPositions(s,door,p,m)
  let pose,boreSolid,firstConflict
  for(const candidate of positions){
    if(candidate.kind!=='bore'){pose=candidate;break}
    const o=m.parts.find(o=>o.id===candidate.support)
    const cut=prism(2,o.size[2]-a.depth,o.size[2],arc(round(candidate.x-o.xyz[0]),round(candidate.y-o.xyz[1]),5,0,Math.PI*2,64))
    try{
      checkOperations(m,[o],{title:'Apertura a pressione',solids:[cut]})
      pose=candidate;boreSolid=cut;break
    }catch(error){
      if(error.obstacle){
        const {x,y,place}=candidate,axis=place==='side'?1:0
        const base=door.xyz[axis]+(!axis&&door.hand==='sx'?door.size[0]:0)
        const key=axis?'y':'offset',value=axis?round(y-base):s.offset
        const [lo,hi]=error.obstacle[axis]
        // Ai due lati dell’ostacolo proviamo il raggio del foro più
        // un mm di margine grafico. La nuova posa va validata per intero.
        const local=n=>!axis&&door.hand==='sx'?base-n:n-base
        const alternatives=[local(lo-6),local(hi+6)].map(round)
          .filter(v=>v>=(axis?8:10)&&v<=(axis?door.size[1]-8:door.size[0]/2))
          .sort((a,b)=>Math.abs(a-value)-Math.abs(b-value))
        error.openerSpot={...candidate,failed:true,key,value,alternatives,
          dx:round(x-door.xyz[0]),dy:round(y-door.xyz[1])}
      }
      if(s.place!=='auto')throw error
      firstConflict??=error
    }
  }
  if(!pose&&firstConflict)throw firstConflict
  const help=a===openers.ikeaKomplement?'Serve un fianco o un ripiano centrale fisso per la coppia PAX.':
    s.mount==='bore'||a.depth&&!a.adapter?'Scegli una costa a '+fmt(play)+' mm dal retro dell’anta, con almeno '+(a.depth+2)+' mm di profondità.':
      'Prova un altro appoggio o avvicina il punto al bordo libero.'
  ensure(pose,door.id+' · Nessun appoggio utile. '+help)
  if(firstConflict)pose.avoided=firstConflict.message
  const {kind,x,y,z,support}=pose,bore=kind==='bore',adapter=kind==='adapter'
  const o=m.parts.find(o=>o.id===support),u=round(x-o.xyz[0]),v=round(y-o.xyz[1]),w=round(z-o.xyz[2])
  const dx=round(x-door.xyz[0]),dy=round(y-door.xyz[1])
  const clash=(m.openers||[]).find(t=>Math.hypot(t.x-x,t.y-y)<(bore&&t.kind==='bore'?12:20)&&Math.abs(t.z-z)<80)
  ensure(!clash,door.id+' · Aperture troppo vicine. Sfalsa i punti di pressione.')
  const warning=name+' · '+a.hinge+'. '+(!a.min?'Conferma la luce di '+fmt(play)+' mm. ':'')+
    (bore?'Prova il riscontro su un campione.':'Usa la dima del produttore per ingombri e fissaggi.')
  if(!m.hardwareWarnings.includes(warning))m.hardwareWarnings.push(warning)
  const tone=a.maker==='Blum'?(s.product==='blum956'?'#34373c':'#f0eee3'):a.maker==='Hettich'?'#354553':'#8499aa'
  const item=(x0,x1,outline,tint=tone)=>mark(prism(2,x0,x1,outline,'item',tint))
  const solids=[]
  let method
  if(bore){
    // Foro vero dal fronte verso il retro, mai dal piano della faccia.
    solids.push(boreSolid)
    method='Foro in costa '+boreSize(a)+' · dal fronte verso il retro · '+pointLabel(u,v)
  }else{
    method=(adapter?'Supporto '+a.adapter:'Posa interna')+' · '+supportOptions[pose.place]+
      ' · dima del produttore, nessun foro automatico'
    if(adapter)solids.push(item(w-a.depth,w,rect(u-7.5,v-7.5,15,15),'#63798a'))
    else solids.push(item(w-2,w,rect(u-7,v-7,14,14),'#1374ad'))
  }
  if(a.depth)solids.push(item(w-a.depth,w+.35,arc(u,v,4.9)))
  solids.push(item(w+(a.depth ? .35 : 0),w+play-.35,arc(u,v,3.8),'#8599a5'))
  const extra=adapter||s.product==='salicePush'?adapterInfo(s.product):null
  const label=name+' · '+method+' · '+door.id+' · luce '+fmt(play)+' mm. '+a.hinge+'.'
  operation(o,s,label,solids,bore?'drill':'bench')
  Object.assign(o.operations.at(-1),{opening:{...pose,u,v,w}})
  delete door.handle
  const contact=a.depth?a.plate:'Zona di pressione indicativa · segui la dima IKEA'
  const outline=s.product==='salicePush'?(wall(o)?rect(dx-7,dy-10,14,20):rect(dx-10,dy-7,20,14)):arc(dx,dy,6)
  operation(door,s,name+' · '+contact+' · retro dell’anta · '+pointLabel(dx,dy)+' · riferito al fronte · '+o.id+
    ' · verifica prima del montaggio.',[item(-.35,0,outline,'#9babb0')],'bench')
  ;(m.openers??=[]).push({...pose,dx,dy,u,v,...(extra?{extra}:{})})
}
