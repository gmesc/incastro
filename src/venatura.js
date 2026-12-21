import {applyBands} from './bordi.js'
import {round,fmt} from './misure.js'

export const isFront=o=>o.role==='door'||o.role==='drawerFace'
export function readMatching(v){
  const valid=Array.isArray(v?.ids)&&v.ids.length<=600&&v.ids.every(s=>typeof s==='string'&&/^(M\d\d-)?(?:A|CF)\d{1,2}\.\d{1,2}$/.test(s))
  if(!valid||!['x','y'].includes(v.axis)||!['all','bay','selection'].includes(v.scope))throw Error('Controlla il gruppo di venatura dei frontali.')
  return {axis:v.axis,scope:v.scope,ids:[...new Set(v.ids)]}
}
export function annotateGrain(pref,parts,stock,fleet){
  applyBands(parts,fleet)
  if(!pref)return
  const groups=new Map()
  for(const o of parts.filter(isFront)){
    delete o.sequence;delete o.grainOrigin
    if(pref.scope==='selection'&&!pref.ids.includes(o.id))continue
    const group=(o.turned?'RET-':'')+(pref.scope==='bay'?(o.module!=null?'M'+(o.module+1)+'-':'')+'V'+(o.bay+1):'V1')
    if(!groups.has(group))groups.set(group,[])
    groups.get(group).push(o)
  }
  for(const [id,items] of groups){
    if(items.length<2)continue
    for(const o of items){
      o.sequence=id
      const horizontal=pref.axis==='x'
      o.kind=horizontal?'P':'F'
      o.a=o.size[horizontal?0:1];o.b=o.size[horizontal?1:0]
      o.grain=true
    }
    applyBands(items,fleet)
    const block=grainTree(items,stock.kerf)
    if(block.error)continue
    const setOrigin=(tree,x,y)=>{
      if(tree.item){
        tree.item.grainOrigin=[round(x+tree.w/2),round(y+tree.h/2)]
        return
      }
      setOrigin(tree.left,x,y)
      const u=tree.axis==='x'
      setOrigin(tree.right,x+(u?tree.left.w+stock.kerf:0),y+(u?0:tree.left.h+stock.kerf))
    }
    setOrigin(block,0,0)
  }
}

// Nel foglio X segue la fibra. Guardando la faccia a vista, con fibra
// orizzontale si procede da sinistra in alto. Con fibra verticale da
// sinistra in basso verso l'alto. Non ribaltare il pezzo fra due passate.
function grainTree(list,kerf){
  const first=list[0]
  const material=o=>JSON.stringify([o.t,o.material,o.tint,o.layers,o.offer?.id,o.offer?.w,o.offer?.h,o.offer?.price,o.kind])
  if(list.some(o=>material(o)!==material(first)))return {error:'Materiali, formati, direzioni o spessori diversi nello stesso gruppo.'}
  const vertical=first.kind==='F'
  const rects=list.map(o=>({item:o,w:o.blank?.a??o.a,h:o.blank?.b??o.b,x:vertical?o.xyz[1]:o.xyz[0],y:vertical?o.xyz[0]:-o.xyz[1]-o.size[1]}))
  const pad=(a,b)=>round(Math.max(a,b)+(Math.abs(a-b)>.0001&&Math.abs(a-b)+.0001<kerf?kerf:0))
  const split=pieces=>{
    if(pieces.length===1)return pieces[0]
    // Tagli che separano le sagome senza attraversare alcun frontale.
    // Prima i varchi più ampi, a parità preferiamo divisioni bilanciate.
    let best=null
    for(const k of ['x','y']){
      const order=[...pieces].sort((a,b)=>a[k]-b[k])
      let end=-Infinity
      for(let i=1;i<order.length;i++){
        end=Math.max(end,order[i-1][k]+order[i-1][k==='x'?'w':'h'])
        const span=round(order[i][k]-end)
        if(span<0)continue
        const score=span-Math.abs(2*i-order.length)*.00001
        if(!best||score>best.score)best={score,k,i,order}
      }
    }
    if(!best)return null
    const {order,k,i}=best
    const left=split(order.slice(0,i)),right=split(order.slice(i))
    if(!left||!right)return null
    const w=k==='x'?round(left.w+kerf+right.w):pad(left.w,right.w)
    const h=k==='y'?round(left.h+kerf+right.h):pad(left.h,right.h)
    return {axis:k,w,h,left,right}
  }
  return split(rects)||{error:'Questi frontali sovrapposti non sono separabili con tagli rettilinei.'}
}
export function grainBlanks(parts,stock){
  const singles=[],groups=new Map(),blanks=new Map(),errors=[]
  for(const p of parts){
    if(!p.sequence){singles.push(p);continue}
    if(!groups.has(p.sequence))groups.set(p.sequence,[])
    groups.get(p.sequence).push(p)
  }
  for(const [id,list] of groups){
    if(list.length===1){singles.push(list[0]);continue}
    const tree=grainTree(list,stock.kerf),key='@'+id
    if(tree.error){
      errors.push({id,parts:list.map(o=>o.id),error:tree.error})
      continue
    }
    const board={...list[0],id:key,a:tree.w,b:tree.h,grain:true}
    singles.push(board)
    blanks.set(key,{tree,id,ids:list.map(o=>o.id)})
  }
  return {singles,blanks,errors}
}
export function expandGrain(sheet,blanks,stock){
  const kerf=stock.kerf,items=[]
  for(const item of sheet.items){
    const block=blanks.get(item.id)
    if(!block){items.push(item);continue}
    const {id,tree}=block
    const cut=(section,axis,size)=>{
      const {x,y,w,h}=section,across=axis==='x'
      const length=across?h:w
      const at={x:round(x+(across?size:0)),y:round(y+(across?0:size))}
      const pass={axis,...at,size,length,section,sequence:id}
      if(stock.saw==='mixed'){pass.saw='tsc';pass.kerf=kerf}
      sheet.cuts.push(pass)
      return [{x,y,w:across?size:w,h:across?h:size},across?
        {x:round(at.x+kerf),y,w:round(w-size-kerf),h}:
        {x,y:round(at.y+kerf),w,h:round(h-size-kerf)}]
    }
    const place=(t,box)=>{
      for(const [key,axis] of [['w','x'],['h','y']])if(box[key]-t[key]>.0001){
        const [piece,scrap]=cut(box,axis,t[key])
        if(scrap[key]>.0001)sheet.offcuts.push(scrap)
        box=piece
      }
      if(t.item){
        items.push({id:t.item.id,grain:true,rotated:false,sequence:id,...box})
        return
      }
      const [left,right]=cut(box,t.axis,t.axis==='x'?t.left.w:t.left.h)
      place(t.left,left);place(t.right,right)
    }
    ;(sheet.sequences??=[]).push({id,x:item.x,y:item.y,w:item.w,h:item.h,parts:block.ids})
    place(tree,{x:item.x,y:item.y,w:item.w,h:item.h})
  }
  sheet.items=items
}
export function grainSummary(layout){
  const matched=layout.sheets.flatMap((s,i)=>(s.sequences||[]).map(g=>g.id+' · foglio '+(i+1)+' · '+fmt(g.w)+' × '+fmt(g.h)+' mm · '+s.items.filter(o=>o.sequence===g.id).map(o=>o.id).join(' / ')))
  return [...matched,...(layout.grainErrors||[]).map(g=>g.id+' · '+g.error)]
}
