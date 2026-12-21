import {backCells,smartGroups,setSmart} from './schiene-smart.js'
import {dominoMode,setBackMode} from './schiena.js'

export const activeBack=q=>q.smartBack?'smart':dominoMode(q.backMode)?q.backMode:q.back?q.backMode:'none'
export const smartTypes=[['domino','DOMINO'],['groove','Scanalatura'],['manual','Posa manuale']]
export const smartLayout=[['auto','Continua sugli appoggi'],['cells','Un pannello per vano']]
export const byLevel=(q,row)=>backCells(q).filter(c=>Number(c.key.split('.')[1])===row+1).map(c=>c.key)

export function groupDraft(q,kind='domino',cells=[]){
  const g={kind,layout:'auto',cells,t:kind==='domino'?null:6}
  if(kind==='groove')g.groove={...q.groove,bit:Math.min(6,q.groove.bit)}
  else g.inset=0
  return g
}
export function editBack(q,mode){
  delete q.corrections
  delete q.backEnd
  if(mode==='smart'||mode==='mixed'){
    const cells=backCells(q).map(c=>c.key)
    q.fixed=true
    if(mode==='mixed'){
      const bottom=byLevel(q,0),top=cells.filter(k=>!bottom.includes(k))
      if(!top.length)throw Error('Aggiungi almeno un ripiano per separare le due schiene.')
      setSmart(q,[groupDraft(q,'domino',bottom),groupDraft(q,'groove',top)])
    }else{
      const g=groupDraft(q,q.backMode==='groove'?'groove':'domino',cells)
      if(g.kind==='groove'){g.t=q.back;g.groove={...q.groove}}
      setSmart(q,[g])
    }
    return
  }
  if(dominoMode(mode)){
    delete q.smartBack
    q.backMode=mode;q.back=null
    if(mode==='dominoInner')q.backInset=0
    else delete q.backInset
  }else setBackMode(q,mode)
}
export function prepareGroups(q){
  const groups=structuredClone(smartGroups(q))
  for(const group of groups)if(!group.cells)group.cells=backCells(q).map(c=>c.key)
  setSmart(q,groups)
  return groups
}
// Le selezioni sono disgiunte. Passare una cella da A a B cambia solo
// quella cella. Un gruppo vuoto resta modificabile durante la scelta.
export function assignCells(q,index,keys,add){
  const groups=prepareGroups(q),target=groups[index]
  const want=add??!keys.every(k=>target.cells.includes(k)),take=new Set(keys)
  for(const group of groups)if(want||group===target)group.cells=group.cells.filter(k=>!take.has(k))
  if(want)target.cells.push(...keys)
  delete q.corrections
  return groups
}
export function changeGroup(q,i,key,value){
  const groups=prepareGroups(q)
  let g=groups[i]
  if(key==='kind'&&g.kind!==value){
    const next=groupDraft(q,value,g.cells)
    next.layout=g.layout
    if(value!=='domino'&&value!=='groove')next.t=g.t||6
    groups[i]=g=next
  }else if(key.startsWith('groove.'))g.groove[key.slice(7)]=value
  else g[key]=value
  delete q.corrections
  setSmart(q,groups)
}
export function checkBackDraft(q){
  if(q.smartBack){
    for(const [i,g] of smartGroups(q).entries()){
      const title='Gruppo '+(i+1)+' · '
      if(g.cells&&!g.cells.length)return title+'seleziona almeno un vano o elimina il gruppo.'
      if(!g.t)return title+'indica lo spessore della schiena in millimetri.'
    }
  }else if(dominoMode(q.backMode)&&!q.back)return 'Indica lo spessore reale della schiena in millimetri.'
  return ''
}
