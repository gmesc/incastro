import {contactRef,structuralPair,fixingTypes} from './giunti-locali.js'
import {fastenerPairs,festool,setFastening} from './serraggio.js'

// Scelte di progetto da confermare in laboratorio: non sono dati Festool.
// twoFrom · sotto questa lunghezza basta un serraggio al centro.
// sideSpan · oltre questa luce un ripiano a metà trattiene il fianco.
export const clampRule={twoFrom:200,sideSpan:1200}
export const clampLevels=[['min','Minimo'],['mid','Equilibrato'],['max','Massimo']]
const help={
  min:'Serra solo i quattro spigoli della scocca. Divisori, ripiani fissi e zoccolo restano sui tasselli a secco.',
  mid:'Spigoli della scocca, un serraggio su ogni divisorio e sui ripiani allineati ai due lati. Oltre '+clampRule.sideSpan+' mm di luce anche il ripiano a metà fianco.',
  max:'Due serraggi su ogni giunto della scocca, ripiani fissi compresi.'
}
// A «Massimo» lo zoccolo segue il sistema: con gli eccentrici si serrava già.
export const clampHelp=(level,file)=>help[level]+(level!=='max'?'':file?.fastening==='cam34'?
  ' Sullo zoccolo un eccentrico dove c’è posto, altrimenti i tasselli.':' Lo zoccolo resta sui tasselli.')
export const clampPlaces={corner:'spigolo di scocca',divider:'divisorio',tie:'ripiano a metà fianco',shelf:'ripiano fisso',plinth:'zoccolo',other:'giunto interno'}
export function readClamping(value){
  if(!clampLevels.some(([key])=>key===value))throw Error('Scegli un livello di serraggio valido.')
  return value
}
// Il livello vale dove la regola è stata provata. Con M6 l'accesso alla
// vite decide già da solo quali giunti si possono serrare.
export const clampable=file=>file?.fastening==='d8'||file?.fastening==='cam34'
export const clampActive=file=>!!file?.clamping&&clampable(file)
// Una sola regola generale: il livello sostituisce la sequenza personalizzata.
export function setClamping(file,level){
  file.clamping=readClamping(level)
  delete file.jointPattern
  return file
}
// Chi sceglie KV/MSV D8 dal pannello parte dal livello equilibrato.
// I progetti già salvati con D8 restano come sono finché non si sceglie un livello.
export function pickFastening(file,value){
  const before=file.fastening
  setFastening(file,value)
  if(value==='d8'&&before!=='d8'&&!file.clamping&&!file.jointPattern)file.clamping='mid'
  return file
}
export const plinthPair=({a,b})=>a.role==='base'||b.role==='base'
const shell=new Set(['top','bottom']),upright=new Set(['divider','partition'])
// Il divisorio dei vani sul retro va dal fondo al cielo come quello frontale.
upright.add('rearDivider')
function placeOf({a,b},tie){
  if(plinthPair({a,b}))return 'plinth'
  const is=(one,other)=>one(a.role)&&other(b.role)||one(b.role)&&other(a.role)
  if(is(r=>shell.has(r),r=>r==='side'))return 'corner'
  if(is(r=>shell.has(r),r=>upright.has(r)))return 'divider'
  if(a.role==='shelf'||b.role==='shelf')return tie?'tie':'shelf'
  // Un ripiano sul retro non fa da tirante: quello resta scelto fra i frontali.
  if(a.role==='rearShelf'||b.role==='rearShelf')return 'shelf'
  return 'other'
}
// Il ripiano più vicino a metà della luce fra fondo e cielo, uno per fianco.
function ties(pairs){
  const found=new Set(),end=o=>o.xyz[1]+o.size[1]
  const list=[...pairs.values()]
  for(const side of new Set(list.filter(p=>p.b.role==='side').map(p=>p.b))){
    const near=list.filter(p=>p.a===side||p.b===side).map(p=>p.a===side?p.b:p.a)
    const low=Math.max(side.xyz[1],...near.filter(o=>o.role==='bottom').map(end))
    const high=Math.min(end(side),...near.filter(o=>o.role==='top').map(o=>o.xyz[1]))
    if(high-low<=clampRule.sideSpan)continue
    const middle=(low+high)/2,offset=p=>Math.abs(p.a.xyz[1]+p.a.t/2-middle)
    const shelves=list.filter(p=>p.b===side&&p.a.role==='shelf')
    if(shelves.length)found.add(shelves.reduce((a,b)=>offset(b)<offset(a)?b:a).ref)
  }
  return found
}
function choose(level,place,kit,d8){
  if(place==='plinth')return d8||level!=='max'?'wood':'one'
  if(level==='max'||place==='corner')return 'two'
  if(level==='mid'&&(place==='divider'||place==='tie'||place==='shelf'&&kit?.key==='msv'))return 'one'
  return 'wood'
}

// Regola ereditata come lo schema generale: decide per ruolo e lunghezza
// sul mobile corrente e non scrive eccezioni nel progetto. I tasselli
// fra due serraggi restano quelli chiesti da interasse e carico.
export function clampLayouts(file,m,base,across,loose=null){
  const level=file.clamping,local=file.fastenerOverrides||{},d8=festool(file)
  const {pairs,opposites}=fastenerPairs(m,across)
  const rows=new Map(m.joints.map(j=>[contactRef(m,j.edge,j.face),j]))
  const kits=new Map()
  for(const {members:[edge,face,other],key} of base.groups){
    if(!fixingTypes.includes(key))continue
    for(const [id,main] of [[edge,true],[other,false]]){
      const ref=id&&contactRef(m,id,face)
      if(ref&&!kits.has(ref))kits.set(ref,{key,main})
    }
  }
  const tied=ties(pairs),inherited={},refs={}
  const series=(key,layout)=>[{key,at:null,...(layout?{layout}:{})},{key,at:null}]
  for(const [ref,pair] of pairs){
    if(!structuralPair(pair))continue
    const place=placeOf(pair,tied.has(ref)),j=rows.get(ref),kit=kits.get(ref)
    const through=kit?.key==='msv',mate=through&&opposites[ref]
    let choice=choose(level,place,kit,d8)
    if(choice==='wood'&&!j)choice='one'
    // Sullo zoccolo un solo serraggio: se il contatto non lo ospita restano i tasselli.
    if(place==='plinth'&&choice==='one'&&!kit&&j)choice='wood'
    // Al posto dei due tasselli estremi, mai meno di quelli chiesti dal carico.
    const between=j&&Math.max(1,j.marks.length-2,['shelf','rearShelf'].includes(pair.a.role)?j.byLoad:0)
    const span=j&&(j.marks.length>1?j.marks.at(-1)-j.marks[0]:pair.c.length-2*Math.min(50,pair.c.length/4))
    // Senza fila di tasselli («Senza DOMINO») non c'è un estremo da sostituire.
    if(choice==='two'&&(!kit||!j||pair.c.length<clampRule.twoFrom||span/(between+1)<j.pitchMin||
      through&&(!mate||local[mate]||!rows.has(mate))))choice='one'
    // loose · giunti dove la serie agli estremi cadrebbe sulla sede di un
    // dettaglio (ruote, piedini): due serraggi alle quote automatiche.
    const free=choice==='two'&&loose?.some(ids=>ids.includes(pair.a.id)&&ids.includes(pair.b.id))
    refs[ref]={place,choice,...(free?{loose:true}:{})}
    if(local[ref])continue
    if(choice==='wood')inherited[ref]='domino'
    else if(choice==='two'&&(!through||kit.main)){
      inherited[ref]=free?series(kit.key):series(kit.key,'S'+'D'.repeat(between)+'S')
      if(mate)inherited[mate]=series(kit.key)
    }
  }
  return {level,refs,inherited}
}
