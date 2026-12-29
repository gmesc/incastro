// Dimensioni nominali in mm. Fonti e condizioni del costruttore in README.md.
// I modelli LH sono girevoli, quelli BH fissi. Gli interassi sulle piastre
// grandi sono regolabili fra 75 e 80 mm sul lato corto.
const plates={
  small:{width:100,depth:85,pitch:80,min:60,max:60,hole:9},
  large:{width:140,depth:110,pitch:105,min:75,max:80,hole:11}
}
const models=[
  ['alth80','ALTH 80K',80,30,120,45,200],
  ['alth100','ALTH 100K-1',100,40,140,45,350],
  ['alth125','ALTH 125K-1',125,40,165,45,550],
  ['alth150','ALTH 150K',150,50,197,65,650],
  ['alth160','ALTH 160K',160,50,202,65,750],
  ['alth200','ALTH 200K',200,50,245,70,800],
  ['alev100','ALEV 100K-1-EL',100,40,140,45,200],
  ['alev125','ALEV 125K-1-EL',125,40,165,45,250],
  ['alev160','ALEV 160K-EL',160,50,202,65,400],
  ['alev200','ALEV 200K-EL',200,50,245,70,500]
]
export const wheelModels=Object.fromEntries(models.map(([key,code,diam,tread,total,offset,load])=>{
  const rubber=key.startsWith('alev'),plate=diam>125?plates.large:plates.small
  return [key,{key,code,diam,tread,total,offset,load,plate,material:rubber?'Gomma elastica':'Poliuretano',color:rubber?'#252c34':'#bd5428'}]
}))
export const wheelOptions=[['custom','Generica · misure libere'],...Object.values(wheelModels).map(r=>[r.key,'Blickle '+r.code+'  ·  '+r.load+' kg'])]

export function readWheel(s){
  if(!Object.hasOwn(wheelModels,s.model))throw Error('Modello ruota non riconosciuto.')
  const r=wheelModels[s.model]
  if(s.diam!==r.diam||s.total!==r.total||!['swivel','mixed','fixed'].includes(s.mount)||
    !Number.isFinite(s.cross)||s.cross<r.plate.min||s.cross>r.plate.max||
    !['mark','through','pilot'].includes(s.drill)||s.bore>r.plate.hole||
    s.mount==='fixed'&&s.brakes!=='none'||s.mount==='mixed'&&s.brakes==='all')
    throw Error('Controlla piastra, freni e quote di fissaggio del gruppo ruota.')
  return {model:r.key,mount:s.mount,cross:s.cross,drill:s.drill}
}
export const wheelCode=(r,moving)=>'Blickle '+(moving?'LH-':'BH-')+r.code
export function setWheel(s,key){
  const r=wheelModels[key]
  if(!r){
    for(const k of ['model','mount','cross','drill'])delete s[k]
    Object.assign(s,{diam:60,total:85,inset:60,bore:4,brakes:'front'})
  }else{
    Object.assign(s,{model:key,diam:r.diam,total:r.total,drill:'mark',bore:r.plate.hole,mount:'swivel',
      cross:r.plate.min,inset:r.plate.width/2+15,brakes:'none'})
  }
}
