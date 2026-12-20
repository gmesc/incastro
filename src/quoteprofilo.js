export const readNum=v=>/^[+-]?(?:[0-9]+(?:[.,][0-9]*)?|[.,][0-9]+)$/.test(v.trim())?Number(v.trim().replace(',','.')):NaN
const split=v=>v.trim()?v.trim().split(/[\s;]+/):[]
export function parsePattern(str){
  return split(str).map(token=>{
    const pair=token.split('/')
    const x=readNum(pair[0]),dy=pair.length===1?0:readNum(pair[1])
    if(pair.length>2||!Number.isFinite(x)||!Number.isFinite(dy))throw Error('Formato dei centri non valido. Usa distanze separate da spazi, ad esempio 37 165/-4 293.')
    return [x,dy]
  })
}
export function readProfile(shape,prefix,get,omit=[]){
  for(const key of Object.keys(shape)){
    if(omit.includes(key))continue
    const value=get(prefix+key)
    if(value===undefined&&key.endsWith('N'))continue
    if(key==='hand')shape[key]=value
    else if(key.endsWith('Holes'))shape[key]=parsePattern(value)
    else if(Array.isArray(shape[key]))shape[key]=split(value).map(readNum)
    else shape[key]=readNum(value)
  }
  for(const key of ['case','box','clip']){
    const list=shape[key+'Holes']
    if(list?.length)shape[key+'N']=list.length
  }
  return shape
}
