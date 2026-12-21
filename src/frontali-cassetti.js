// Gli indici partono dal basso e da zero, come gli spazi del vano.
// Un intervallo [a,b] comprende il cassetto portante a e gli interni
// a+1…b. I cassetti senza intervallo hanno il proprio frontale.
export function checkCovers(stack){
  const list=stack.covers
  if(list===undefined)return
  const fail=()=>{throw Error('I frontali alti devono coprire cassetti consecutivi della stessa pila, senza sovrapposizioni.')}
  if(!Array.isArray(list)||list.length>4)fail()
  let end=-1
  for(const row of list){
    if(!Array.isArray(row)||row.length!==2||!row.every(Number.isInteger))fail()
    const [first,last]=row
    if(first<=end||last<=first||last>=stack.count)fail()
    end=last
  }
}
export function coverFields(r){
  if(!r||r.covers===undefined)return {}
  checkCovers(r)
  return r.covers.length?{covers:r.covers.map(row=>row.slice())}:{}
}
export function resizedCovers(r,count){
  return (r?.covers||[]).filter(([a])=>a<count-1).map(([a,b])=>[a,Math.min(count-1,b)])
}
export function drawerFields(r,count=r.count){
  const covers=resizedCovers(r,count)
  return {count,heights:r.heights.slice(0,count-1),...(covers.length?{covers}:{})}
}
export function setDrawerFields(profile,stack){
  delete profile.covers
  return Object.assign(profile,drawerFields(stack))
}
export function coverRows(count,covers=[]){
  const rows=[]
  checkCovers({count,covers})
  for(let i=0;i<count;i++){
    const end=covers.find(([a])=>a===i)?.[1]??i
    rows.push([i,end])
    i=end
  }
  return rows
}
export function changeCover(count,covers,first,span){
  if(!Number.isInteger(first)||!Number.isInteger(span)||first<0||span<1||first+span>count)
    throw Error('Controlla quali cassetti sono coperti dal frontale.')
  const end=first+span-1
  const result=covers.filter(([a,b])=>b<first||a>end)
  if(span>1)result.push([first,end])
  result.sort(([a],[b])=>a-b)
  checkCovers({count,covers:result})
  return result
}
