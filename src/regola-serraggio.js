import {contactRef,structuralPair,fixingTypes} from './giunti-locali.js'
import {fastenerPairs,festool,setFastening} from './serraggio.js'
import {cornerPair,bareCorners,commonPanel} from './spigoli-scocca.js'

// Scelte di progetto da confermare in laboratorio: non sono dati Festool.
// twoFrom · sotto questa lunghezza basta un serraggio al centro.
// sideSpan · oltre questa luce un ripiano trattiene il fianco.
// flatSpan · oltre questa luce un divisorio trattiene fondo e cielo.
export const clampRule={twoFrom:200,sideSpan:1200,flatSpan:1200}
// «ess» è la regola proposta a chi sceglie i connettori. Gli altri tre sono le
// basi della sequenza manuale: nei file valgono come sempre, a video hanno il
// nome di ciò che serrano.
export const clampLevels=[['ess','Essenziali'],['min','Solo spigoli'],['mid','Ogni divisorio'],['max','Due per giunto']]
const spans=[...new Set([clampRule.flatSpan,clampRule.sideSpan])].join(' o ')
const help={
  ess:'Due connettori su ogni spigolo della scocca. Divisori e ripiani fissi restano sui tasselli, salvo dove fondo, cielo o fianchi superano '+spans+' mm di luce. Zoccolo e schiena sui tasselli.',
  min:'Serra solo i quattro spigoli della scocca. Divisori, ripiani fissi e zoccolo restano sui tasselli a secco.',
  mid:'Spigoli della scocca, un serraggio su ogni divisorio e sui ripiani allineati ai due lati. Oltre '+clampRule.sideSpan+' mm di luce anche il ripiano a metà fianco.',
  max:'Due serraggi su ogni giunto della scocca, ripiani fissi compresi.'
}
// Essenziali «Senza DOMINO»: non ci sono tasselli su cui lasciare i pannelli interni.
const dryHelp=file=>file?.method==='none'||file?.modules?.some(u=>u.q?.method==='none')?
  ' Dove mancano i tasselli in legno ogni giunto interno e lo zoccolo prendono un connettore: se non entra resta l’avviso.':''
// A «Due per giunto» lo zoccolo segue il sistema: con gli eccentrici si serrava già.
export const clampHelp=(level,file)=>help[level]+(level==='ess'?dryHelp(file):level!=='max'?'':file?.fastening==='cam34'?
  ' Sullo zoccolo un eccentrico dove c’è posto, altrimenti i tasselli.':' Lo zoccolo resta sui tasselli.')
export const clampPlaces={corner:'spigolo di scocca',divider:'divisorio',span:'divisorio che spezza la luce',tie:'ripiano che trattiene il fianco',shelf:'ripiano fisso',plinth:'zoccolo',other:'giunto interno'}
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
// Chi sceglie i connettori, dal passo o dalla finestra del giunto, parte dai
// meccanici essenziali. I progetti già salvati con i connettori restano come
// sono finché non si sceglie un livello; livello e sequenza già scritti nel
// file tornano com'erano.
export const proposesLevel=(file,value)=>!clampable(file)&&clampable({fastening:value})&&!file.clamping&&!file.jointPattern
export function pickFastening(file,value){
  const level=proposesLevel(file,value)
  setFastening(file,value)
  if(level)file.clamping='ess'
  return file
}
export const plinthPair=({a,b})=>a.role==='base'||b.role==='base'
const shell=new Set(['top','bottom']),upright=new Set(['divider','partition'])
// Il divisorio dei vani sul retro va dal fondo al cielo come quello frontale.
upright.add('rearDivider')
// «Essenziali»: a spezzare la luce di fondo e cielo sono solo i divisori
// frontali. Quello del retro sta dietro la schiena: come il suo ripiano non fa
// da tirante, e attivare il retro non sposta i connettori del fronte.
const spanning=new Set(['divider','partition'])
function placeOf({a,b},tie){
  if(plinthPair({a,b}))return 'plinth'
  const is=(one,other)=>one(a.role)&&other(b.role)||one(b.role)&&other(a.role)
  if(is(r=>shell.has(r),r=>r==='side'))return 'corner'
  if(is(r=>shell.has(r),r=>upright.has(r)))return tie?'span':'divider'
  if(a.role==='shelf'||b.role==='shelf')return tie?'tie':'shelf'
  // Un ripiano sul retro non fa da tirante: quello resta scelto fra i frontali.
  if(a.role==='rearShelf'||b.role==='rearShelf')return 'shelf'
  return 'other'
}
// Dove sta un giunto nella cassa, dai ruoli dei due pannelli: serve ai gruppi
// della scelta di più giunti, con qualunque regola.
export const jointPlace=(a,b)=>placeOf({a,b},false)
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
// Il minor numero di pannelli che riporta ogni tratto libero entro `limit`:
// da un capo, ogni volta il più lontano ancora raggiungibile. Dove ne basta
// uno si prende quello più vicino al centro. `open` raccoglie i tratti che
// nessun pannello fisso può spezzare.
function fewest(points,low,high,limit,open,part){
  const list=points.filter(p=>p.lo>=low&&p.hi<=high).sort((a,b)=>a.lo-b.lo),out=[]
  let from=low
  while(high-from>limit){
    const next=list.findLast(p=>p.lo>=from&&p.lo-from<=limit)||list.find(p=>p.lo>=from)
    if(!next)break
    out.push(next);from=next.hi
  }
  if(out.length===1){
    const enough=list.filter(p=>p.lo-low<=limit&&high-p.hi<=limit),middle=(low+high)/2
    const off=p=>Math.abs((p.lo+p.hi)/2-middle)
    if(enough.length)out[0]=enough.reduce((a,b)=>off(b)<off(a)?b:a)
  }
  const cuts=[low,...out.flatMap(p=>[p.lo,p.hi]).sort((a,b)=>a-b),high]
  for(let i=0;i<cuts.length;i+=2)if(cuts[i+1]-cuts[i]>limit)open.push({part:part.id,span:Math.round(cuts[i+1]-cuts[i])})
  return out
}
// Essenziali: i connettori chiudono la scocca e ogni pannello interno resta
// catturato dai tasselli. Un pannello catturato si serra solo dove quello che
// lo trattiene ha una luce libera oltre la soglia: un ripiano fisso ai due
// capi per il fianco, un divisorio per fondo e cielo.
function essentials(pairs,m){
  const found=new Set(),open=[],list=[...pairs.values()].filter(structuralPair)
  const end=(o,k)=>o.xyz[k]+o.size[k],other=(p,o)=>p.a===o?p.b:p.a
  const parts=new Set(list.flatMap(p=>[p.a,p.b]))
  for(const side of parts)if(side.role==='side'){
    const near=list.filter(p=>p.a===side||p.b===side).map(p=>other(p,side))
    const low=Math.max(side.xyz[1],...near.filter(o=>o.role==='bottom').map(o=>end(o,1)))
    const high=Math.min(end(side,1),...near.filter(o=>o.role==='top').map(o=>o.xyz[1]))
    const shelves=list.filter(p=>p.b===side&&p.a.role==='shelf').map(p=>({lo:p.a.xyz[1],hi:end(p.a,1),o:p.a}))
    for(const t of fewest(shelves,low,high,clampRule.sideSpan,open,side))
      for(const p of list)if(p.a===t.o&&p.c.axis===0)found.add(p.ref)
  }
  // Gli spigoli si leggono dalla geometria: valgono anche contro un montante o
  // un passante in comune fra due casse. `bare` sono quelli senza una sede per
  // il connettore (a 45°, a denti): chiudono comunque la luce del pannello.
  const common=commonPanel(m),corners=new Set(list.filter(p=>cornerPair(p,common)).map(p=>p.ref)),spans=new Set(),bare=bareCorners(m.parts,list)
  const flats=new Set([...parts].filter(o=>shell.has(o.role)||o.role==='shelf'&&common(o)))
  for(const o of bare)flats.add(o.flat)
  for(const flat of flats){
    const near=list.filter(p=>p.a===flat||p.b===flat)
    const sides=[...near.filter(p=>corners.has(p.ref)).map(p=>other(p,flat)),...bare.filter(o=>o.flat===flat).map(o=>o.side)]
    if(sides.length<2)continue
    const low=Math.min(...sides.map(o=>end(o,0))),high=Math.max(...sides.map(o=>o.xyz[0]))
    const ups=near.filter(p=>!corners.has(p.ref)&&spanning.has(other(p,flat).role)).map(p=>({lo:other(p,flat).xyz[0],hi:end(other(p,flat),0),ref:p.ref}))
    // Un montante in comune a metà di un passante è già uno spigolo serrato: spezza la luce.
    const cuts=[low,...sides.filter(o=>o.xyz[0]>low&&end(o,0)<high).flatMap(o=>[o.xyz[0],end(o,0)]).sort((a,b)=>a-b),high]
    for(let i=0;i<cuts.length;i+=2)for(const t of fewest(ups,cuts[i],cuts[i+1],clampRule.flatSpan,open,flat)){found.add(t.ref);spans.add(t.ref)}
  }
  return {found,open,corners,spans,bare}
}
function choose(level,place,kit,d8){
  if(level==='ess')return place==='corner'?'two':place==='tie'||place==='span'?'one':'wood'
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
  const needed=level==='ess'?essentials(pairs,m):null
  const tied=needed?.found||ties(pairs),inherited={},refs={}
  const series=(key,layout)=>[{key,at:null,...(layout?{layout}:{})},{key,at:null}]
  for(const [ref,pair] of pairs){
    if(!structuralPair(pair))continue
    const place=needed?.corners.has(ref)?'corner':needed?.spans.has(ref)?'span':placeOf(pair,tied.has(ref)),j=rows.get(ref),kit=kits.get(ref)
    // Essenziali · dry: spigolo senza fila di tasselli («Senza DOMINO»), i due
    // connettori vanno alle quote automatiche. solo: sull'altra faccia del
    // montante non c'è un altro spigolo, quindi niente MSV passante ma due KV.
    const dry=!!needed&&place==='corner'&&!j,solo=!!needed&&place==='corner'&&kit?.key==='msv'&&!needed.corners.has(opposites[ref])
    const through=kit?.key==='msv'&&!solo,mate=through&&opposites[ref],key=solo?'kv':kit?.key
    let choice=choose(level,place,kit,d8)
    if(choice==='wood'&&!j)choice='one'
    // Sullo zoccolo un solo serraggio: se il contatto non lo ospita restano i tasselli.
    if(place==='plinth'&&choice==='one'&&!kit&&j)choice='wood'
    // Al posto dei due tasselli estremi, mai meno di quelli chiesti dal carico.
    const between=j&&Math.max(1,j.marks.length-2,['shelf','rearShelf'].includes(pair.a.role)?j.byLoad:0)
    const span=j&&(j.marks.length>1?j.marks.at(-1)-j.marks[0]:pair.c.length-2*Math.min(50,pair.c.length/4))
    // Un passante sostituisce un tassello anche nella fila opposta.
    // Valuta i due lati insieme prima di proporre la coppia di MSV.
    const opposite=through&&rows.get(mate)
    const short=opposite&&[ref,mate].some(id=>{
      const row=rows.get(id)
      return row&&['shelf','rearShelf'].includes(pairs.get(id).a.role)&&row.marks.length-2<row.byLoad
    })
    // Senza fila di tasselli («Senza DOMINO») non c'è un estremo da sostituire.
    if(choice==='two'&&(short||!kit||!j&&!dry||pair.c.length<clampRule.twoFrom||j&&span/(between+1)<j.pitchMin||
      through&&(!mate||local[mate]||rows.has(mate)===dry)))choice='one'
    // loose · giunti dove la serie agli estremi cadrebbe sulla sede di un
    // dettaglio (ruote, piedini): due serraggi alle quote automatiche.
    const free=choice==='two'&&loose?.some(ids=>ids.includes(pair.a.id)&&ids.includes(pair.b.id))
    refs[ref]={place,choice,...(free?{loose:true}:{})}
    if(local[ref])continue
    // Essenziali, due spigoli allineati sullo stesso montante: guida la fila che
    // parte più vicino al bordo, l'altra cede i tasselli vicini e resta sfalsata.
    const peer=needed&&mate&&j&&rows.get(mate)
    const lead=!through||(peer&&peer.marks[0]!==j.marks[0]?j.marks[0]<peer.marks[0]:kit.main)
    if(choice==='wood')inherited[ref]='domino'
    else if(choice==='two'&&lead){
      inherited[ref]=free||dry?series(key):series(key,'S'+'D'.repeat(between)+'S')
      if(mate)inherited[mate]=series(key)
    }
  }
  return {level,refs,inherited,...(needed?.open.length?{open:needed.open}:{}),
    ...(needed?.bare.length?{bare:needed.bare.map(o=>({edge:o.flat.id,face:o.side.id,mitre:o.mitre}))}:{})}
}
