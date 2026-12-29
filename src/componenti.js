import {openerOptions} from './aperture.js'
import {bounds,catalogueDetails} from './dettagli.js'
import {frontZones} from './spazi.js'
import {bayTitle,aboveShelf} from './struttura.js'
import {fmt} from './misure.js'
import {worldId} from './quote-modello.js'

const internal=new Set(['shelf','partition','sideShelves','rail','ceilingRail','hanger','desk','pantry','hidden'])
const labels={rail:'Asta tra i fianchi',ceilingRail:'Asta appendiabiti',sideShelves:'Ripiani laterali',casters:'Gruppo ruote'}
const mm=v=>fmt(v)+' mm'
const size=o=>o.size.map(fmt).join(' × ')+' mm'
const same=(op,s)=>op?.variant===s.id&&op.target===s.target
export const location=(unit,i)=>(unit.id?unit.id+' · ':'')+(i==null?'Modulo intero':bayTitle(unit.q,i))
const localParts=u=>u.sharedDetails?[...u.model.parts,...Object.values(u.sharedDetails).map(x=>x.part)]:u.model.parts
export function detailBay(u,s){
  if(/^V\d+\.\d+$/.test(s.target))return Number(s.target.slice(1).split('.')[0])-1
  const o=localParts(u).find(v=>v.id===s.target.split('|')[0])
  if(!o)return
  if(o.bay!=null)return o.bay
  if(o.role==='shelf'&&!u.q.rows)return aboveShelf(u.q,o.id).bay
  if(s.id!=='ceilingRail')return
  const x=o.xyz[0]+(s.x||o.size[0]/2),y=o.xyz[1]
  const at=u.model.detailBays?.find(b=>x-s.length/2>=b.x-.001&&x+s.length/2<=b.x+b.width+.001&&Math.abs(y-b.hi)<.001)
  if(at)return +at.key.slice(1).split('.')[0]-1
}

// Le aste e le staffe appartengono alla lavorazione di un pannello.
// Il riscontro e il clic usano i singoli solidi, senza selezionare il cielo.
function solids(u,s,board){
  const found=[]
  for(const o of localParts(u)){
    let n=u.sharedDetails?.[o.id]?.offset||0
    for(const op of o.operations||[])for(const v of op.solids){
      if(v.kind!=='item')continue
      const id=o.id+'_DT'+(++n)
      if(same(op,s)&&(!board||op.accessory===board))found.push(id)
    }
  }
  return found
}
export function components(u){
  const {q,model:m}=u,list=[]
  function add(key,kind,title,bay,ids,note='',more={}){
    const row={key,kind,title,bay,ids,note,...more}
    row.world=ids.map(id=>{const [parent,item]=id.split('_DT');return worldId(u,parent)+(item?'_DT'+item:'')})
    row.location=location(u,bay)
    list.push(row)
    return row
  }
  for(const [index,s] of (q.details||[]).entries()){
    const type=catalogueDetails[s.id]
    const boards=m.parts.filter(o=>same(o.detailSource,s))
    const bay=detailBay(u,s),items=solids(u,s)
    const targets=s.target.split('|').filter(id=>localParts(u).some(o=>o.id===id))
    const ids=[...boards.map(o=>o.id),...items]
    const base=s.id==='opener'?openerOptions[s.product]:labels[s.id]||type.name
    const name=type.group===0?base+' · '+s.target.replace('|',' + '):base
    const note=s.id==='opener'?'Apertura a pressione · '+s.target:s.id==='ceilingRail'?'Lunghezza '+mm(s.length)+' · Ø '+mm(s.diam):
      s.id==='rail'?'Ø '+mm(s.diam)+(s.y?' · dal basso '+mm(s.y):' · al centro'):
      s.id==='sideShelves'?s.count+' · '+mm(s.length)+' × '+mm(s.depth):s.target.replace('|',' + ')
    if(s.id==='sideShelves'&&boards.length){
      for(const o of boards){
        const {slot}=o.detailSource
        const level=s.start+s.step*(s.slots?.[slot]??slot)
        add(o.id,s.id,'Ripiano laterale '+(slot+1),bay,[o.id,...solids(u,s,o.id)],'Dal basso '+mm(level)+' · due staffe',{index,slot,code:o.id})
      }
      if(boards.length===1)continue
    }
    const group=s.id==='sideShelves'
    add('detail:'+index,s.id,group?'Tutti i ripiani laterali':name,bay,ids.length?ids:targets,note,
      {index,group,code:group?undefined:boards[0]?.id||s.target,work:!ids.length})
  }
  if(q.family||q.builtin)return list
  for(const o of m.parts){
    const {role,id}=o
    if(role==='shelf'){
      const i=aboveShelf(q,id).bay
      add(id,role,o.name,q.rows?undefined:i,[id],size(o),{code:id})
    }else if(role==='partition')add(id,role,'Separatore verticale',o.bay,[id],size(o),{code:id})
    else if(role==='back')add(id,role,o.name,undefined,[id],size(o),{code:id})
    else if(role==='divider'&&!q.sliding){
      const i=Number(id.slice(1))-1
      add(id,role,'Divisorio · unisci i vani',i,[id],bayTitle(q,i)+' + '+bayTitle(q,i+1),{code:id})
    }
  }
  for(const [i,b] of q.bays.entries()){
    if(!q.sliding)for(const z of frontZones(b)){
      if(z.doors){
        const doors=m.parts.filter(o=>o.role==='door'&&o.bay===i&&o.space===z.first)
        const ids=doors.map(o=>o.id)
        if(ids.length)add('doors:'+i+'.'+z.first,'doors',ids.length===2?'Coppia di ante':'Anta',i,ids,
          'Lascia il vano aperto',{first:z.first,code:ids.join(' + ')})
      }else if(z.count){
        const stack=m.drawers.filter(d=>d.bay===i&&d.space===z.first)
        const sides=stack.map(d=>m.parts.filter(o=>o.drawer===d.code).map(o=>o.id))
        for(const [j,d] of stack.entries())add('box:'+d.code,'box','Cassetto '+d.code,i,sides[j],
          'Cassa, guide e frontale'+(z.count>1?' · ridistribuisci la pila':''),{first:z.first,box:d.index,code:d.face||d.right})
        if(z.count>1)add('stack:'+i+'.'+z.first,'stack','Tutti i cassetti',i,sides.flat(),z.count+' casse e relativi frontali',{first:z.first,group:true})
      }
    }
    const inside=interiors(list,i)
    if(inside.length>1)add('clear:'+i,'clear','Svuota gli interni',i,[...new Set(inside.flatMap(a=>a.ids))],
      inside.length+' elementi · conserva le ante e la schiena',{group:true,children:inside.map(a=>a.key)})
  }
  return list.sort((a,b)=>(a.bay??Infinity)-(b.bay??Infinity))
}

export const interiors=(list,bay)=>bay==null?[]:list.filter(o=>o.bay===bay&&internal.has(o.kind)&&!o.group)
export function selection(rows){
  const first=rows[0]
  return {kind:'selection',title:rows.length+(rows.length===1?' interno':' interni'),location:first?.location,
    note:rows.map(o=>o.title+(o.kind==='sideShelves'?' con staffe':'')).join(' · '),bay:first?.bay,world:[...new Set(rows.flatMap(o=>o.world))],children:rows.map(o=>o.key)}
}

export function componentEntries(units){
  return units.flatMap(u=>components(u).map(row=>({
    place:'contents',componentKey:row.key,index:u.index,title:row.title,
    code:row.kind==='sideShelves'&&!row.group?row.world[0]:'',
    hint:row.location+' · '+row.note,icon:'layers',
    extra:'cancella rimuovi elimina componente '+(row.code||'')+
      (row.kind==='rail'||row.kind==='ceilingRail'?' tubo asta appendiabiti traverso':'')+
      (row.kind==='clear'?' svuota vano interno':'')
  })))
}

export function componentFor(list,id,detail){
  if(detail?.board)return list.find(o=>o.key===detail.board)
  if(detail)return list.find(o=>o.kind===detail.variant&&o.index!=null&&o.ids.includes(id))
  return list.find(o=>!o.work&&!o.group&&o.ids.includes(id))
}

export const componentHit=id=>/_DT\d+$/.test(id)?{id,accessory:true}:id

// I solidi accessori usano il sistema locale del pannello. Questi contorni
// rendono selezionabile un’asta anche dal prospetto senza WebGL.
export function componentBoxes(model,selected){
  const boxes=[]
  for(const part of model.parts){
    if(selected?.has(part.id))boxes.push(part)
    let index=0
    for(const op of part.operations||[])for(const s of op.solids){
      if(s.kind!=='item')continue
      const id=part.id+'_DT'+(++index)
      if(selected?!selected.has(id):op.group!==2&&op.variant!=='rail')continue
      const [a,b,x,y]=bounds(s.loop),[u,v]=[[2,1],[0,2],[0,1]][s.axis]
      const start=[],size=[]
      start[s.axis]=s.lo;size[s.axis]=s.hi-s.lo
      start[u]=a;start[v]=b;size[u]=x-a;size[v]=y-b
      const xyz=start.map((n,i)=>part.xyz[i]+(part.turned&&i!==1?part.size[i]-size[i]-n:n))
      const profile=s.axis===2?s.loop.map(([x,y])=>[
        part.xyz[0]+(part.turned?part.size[0]-x:x),part.xyz[1]+y
      ]):null
      boxes.push({id,xyz,size,tint:s.color||'#647c8d',parent:part.id,profile})
    }
  }
  return boxes
}
