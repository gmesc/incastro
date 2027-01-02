// La versione descrive il documento su disco. La forma interna rimane unica:
// v1 per il mobile e versione 1 o 2 per le composizioni con pannelli comuni.
// I lettori precedenti rifiutano i nuovi numeri prima di scartare proprietà.
const plainD8=p=>['d8','mixedD8'].includes(p.fastening)&&!p.clamping&&!p.jointPattern&&(Array.isArray(p.modules)?p.modules.some(m=>m?.q?.base):p.base)
const raisedSeat=p=>p.cover?.mode==='front'&&p.cover.clear>=10&&p.cover.split!=='split'&&Array.isArray(p.modules)&&p.modules.filter(m=>m?.q?.floorSides&&m.q.base).length>1
const needsVersion=p=>!!(p.legacyD8||plainD8(p)||raisedSeat(p)||p.rearSide||p.sheetTint||p.paint||p.clamping||p.mitresBefore||
  p.plinth?.rearBefore||p.supports?.modeBefore||p.cover?.wide||p.cover?.seat||
  Object.values(p.fastenerOverrides||{}).some(v=>v?.mode==='wood'||v?.[0]?.wood))

// Solo ai confini con un documento precedente. Il motore usa gli stessi
// oggetti anche per le prove intermedie, che non sono aperture da disco.
export function documentForOpen(file){
  if(!file||!(file.format==='incastro-cucina'?[1,2].includes(file.version):file.v===1))return file
  if(file.rearSide||file.paint||file.sheetTint||file.clamping||Array.isArray(file.modules)&&file.modules.some(m=>m?.q?.rearSide||m?.q?.paint||m?.q?.sheetTint))return file
  let next=file
  if(plainD8(file))next={...next,legacyD8:true}
  if(raisedSeat(file)&&!file.cover.seat)next={...next,cover:{...file.cover,seat:'ground'}}
  return next
}
export function documentForSave(file){
  if(file.format!=='incastro-cucina')return needsVersion(file)?{...file,v:2}:file
  if(!needsVersion(file)&&!file.modules.some(m=>needsVersion(m.q)))return file
  return {...file,version:3,modules:file.modules.map(m=>({...m,q:documentForSave(m.q)}))}
}
