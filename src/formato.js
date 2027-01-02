// La versione descrive il documento su disco. La forma interna rimane unica:
// v1 per il mobile e versione 1 o 2 per le composizioni con pannelli comuni.
// I lettori precedenti rifiutano i nuovi numeri prima di scartare proprietà.
const needsVersion=p=>!!(p.rearSide||p.sheetTint||p.paint||p.clamping||p.mitresBefore||
  p.plinth?.rearBefore||p.supports?.modeBefore||p.cover?.wide||p.cover?.seat||
  Object.values(p.fastenerOverrides||{}).some(v=>v?.mode==='wood'||v?.[0]?.wood))

export function documentForSave(file){
  if(file.format!=='incastro-cucina')return needsVersion(file)?{...file,v:2}:file
  if(!needsVersion(file)&&!file.modules.some(m=>needsVersion(m.q)))return file
  return {...file,version:3,modules:file.modules.map(m=>({...m,q:documentForSave(m.q)}))}
}
