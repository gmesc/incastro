// Le chiavi delle schiene seguono le coordinate della griglia. Le selezioni
// esplicite non si allargano con i nuovi vani, «tutti» segue il mobile.
export function retainBackCells(q){
  delete q.corrections
  if(!q.smartBack)return 0
  const smart=q.smartBack,groups=smart.groups||[smart]
  let removed=0
  for(const g of groups)if(g.cells){
    const n=g.cells.length
    g.cells=g.cells.filter(key=>{
      const [x,y]=key.split('.').map(Number)
      return q.rows?x<=q.rows.bands[y-1]?.count:y<=q.bays[x-1]?.n+1
    })
    removed+=n-g.cells.length
  }
  const keep=groups.filter(g=>!g.cells||g.cells.length)
  if(!keep.length)clearBackGroups(q)
  else if(smart.groups){
    smart.groups=keep
    q.back=keep[0].t
    q.backInset=keep[0].inset||0
  }
  return removed
}
export function clearBackGroups(q){
  delete q.smartBack
  delete q.backInset
  delete q.backEnd
  delete q.corrections
  q.back=0;q.backMode='applied'
}
