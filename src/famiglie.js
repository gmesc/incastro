import {round,fmt} from './misure.js'
import {legNames,legFaces,volumeOrder,validateEdges} from './coste.js'

export const legTypes={spalle:'Due spalle piene',elle:'Quattro gambe a L',scatola:'Quattro gambe scatolari',cavalletto:'Due cavalletti con pattini'}
export const fixTypes={clip:'Clip a Z',otto:'Piastrine a otto',asola:'Staffe con asole'}
export const jointTypes={lamella:'Lamelle di allineamento',spina:'Spine di allineamento',colla:'Solo incollaggio'}
export const solidWoods={rovere:'Rovere naturale',noce:'Noce americano'}
export const tableDefaults=()=>({legs:'elle',top:'panel',wood:'rovere',topT:28,inset:90,width:110,apron:100,boards:5,
  fixing:'asola',joining:'lamella',travel:0,movement:0,fasteners:6,aligners:3,feet:false,brackets:true})
const invalid=msg=>{throw Error(msg)}
const one=(v,keys)=>typeof v==='string'&&Object.hasOwn(keys,v)
export function familyData(p,range){
  const data={}
  if(p.family!==undefined){
    if(!['volume','table'].includes(p.family))invalid('Categoria di progetto non riconosciuta.')
    if(p.bays.length!==1||p.bays[0].n||p.bays[0].drawers||p.bays[0].doors||p.base||p.back||
      p.floorSides||p.hanging||p.supports||p.builtin||p.backMode==='groove'||p.matching)
      invalid('La categoria richiede pannelli indipendenti senza vani, zoccolo o schiena aggiuntivi.')
    data.family=p.family
    if(p.family==='volume'){
      const {faces,opening,lid}=p.volume||{}
      if(![4,5,6].includes(faces)||!['top','bottom'].includes(opening)||typeof lid!=='boolean'||
        lid&&(faces===4||faces===5&&opening!=='bottom'))invalid('Controlla il numero di facce, l’apertura e il coperchio.')
      if(Math.min(p.w,p.h,p.d)<2*p.t+40)invalid('Lascia almeno 40 mm di luce tra le pareti.')
      data.volume={faces,opening,lid}
    }else{
      const v=p.table||{}
      if(!one(v.legs,legTypes)||!['panel','solid'].includes(v.top)||!one(v.fixing,fixTypes)||!one(v.joining,jointTypes)||
         typeof v.feet!=='boolean'||typeof v.brackets!=='boolean')invalid('Scegli la sottostruttura, il piano e i fissaggi.')
      if(v.wood!==undefined&&!one(v.wood,solidWoods))invalid('Scegli l’essenza del piano in massello.')
      if(v.top==='solid')for(const [id,f] of Object.entries(p.finishes||{})){
        if(/^P\d+$/.test(id)&&+id.slice(1)<=v.boards&&(!f?.grain||!one(f.mat,solidWoods)||f.layers||f.offer&&!f.offer.solid))
          invalid(id+' · Il piano in massello richiede legno con vena. Rimuovi la finitura incompatibile dal pezzo prima di cambiare piano.')
      }
      range(v.topT,8,100,'Spessore del piano')
      range(v.inset,0,600,'Sbalzo del piano')
      range(v.width,40,600,'Larghezza gamba o pattino')
      range(v.apron,40,400,'Altezza delle fasce')
      range(v.boards,2,24,'Tavole del piano',1)
      range(v.travel,0,100,'Corsa trasversale da verificare')
      if(v.movement!==undefined)range(v.movement,0,100,'Movimento stagionale previsto')
      range(v.fasteners,2,100,'Fissaggi del piano',1)
      range(v.aligners,1,50,'Riferimenti per giunzione',1)
      const post=v.legs==='cavalletto',side=v.legs==='spalle',clear=p.w-2*v.inset
      if(clear<2*(side?p.t:v.width)+80||p.d-2*v.inset<2*(side||post?p.t:v.width)+60)
        invalid('Sottostruttura troppo grande. Riduci lo sbalzo o la larghezza delle gambe.')
      if(!side&&v.width<(post?p.t+20:3*p.t+20))
        invalid('Aumenta la larghezza delle gambe per separare i pannelli e le fasce.')
      if(p.h-v.topT-(post?p.t:0)<v.apron+40)invalid('Altezza insufficiente sotto le fasce.')
      if(v.top==='solid'&&p.d/v.boards<40)invalid('Lascia almeno 40 mm di larghezza per tavola.')
      data.table=Object.fromEntries(Object.keys(tableDefaults()).map(k=>[k,v[k]]))
      data.table.movement??=0
      data.table.wood??=p.mat==='noce'?'noce':'rovere'
    }
  }else if(p.volume!==undefined||p.table!==undefined)invalid('Categoria mancante.')
  return {...data,...validateEdges(p)}
}

// Ogni involucro parte dagli ingombri esterni. Le due facce dello stesso
// asse non si intersecano. Le successive sono comprese fra le precedenti.
function shell(p,add,faces,origin,extent,links,prefix=''){
  const low=[...origin],size=[...extent],prior=[]
  for(const f of faces){
    const {axis,sign,id}=f,xyz=[...low],dims=[...size]
    if(sign>0)xyz[axis]+=size[axis]-p.t
    dims[axis]=p.t
    const part=add(id,prefix+f.label,f.role,...xyz,...dims,['V','H','F'][axis])
    for(const other of prior)if(other.axis!==axis)links.push([id,other.id])
    if(sign<0)low[axis]+=p.t
    size[axis]-=p.t
    prior.push(f)
    if(f.role==='leg')part.leg=+id.slice(1,2)
  }
}
function volume(p,add){
  const links=[],{w,h,d,t}=p
  const height=h-(p.volume.lid?t:0)
  shell(p,add,volumeOrder(p),[0,0,-d],[w,height,d],links)
  if(p.volume.lid)add('CO1','Coperchio rimovibile','lid',0,height,-d,w,t,d,'H')
  return {links}
}

export const tableItems={
  asola:['topFix','Staffa asolata per piano','Orienta la corsa trasversalmente alla vena e verifica le viti sulla scheda.'],
  clip:['topFix','Clip a Z per piano','Verifica le quote della scanalatura sulla fascia e la libertà di scorrimento.'],
  otto:['topFix','Piastrina a otto per piano','Controlla lo spazio di rotazione e le quote della sede.'],
  squadra:['frameFix','Squadra di rinforzo per fascia','Scegli viti e rinforzi in base a materiale, spessore e carico.'],
  inserto:['frameFix','Boccola filettata e bullone per gamba','Per una sottostruttura smontabile, verifica filetto e profondità.'],
  piede:['tableFoot','Piedino regolabile','Verifica appoggio e portata. Compensa la quota di posa nella misura delle gambe.'],
  spina:['plankJoin','Spina per allineamento tavole','Allineamento delle coste prima dell’incollaggio. Verifica la foratura.'],
  lamella:['plankJoin','Lamella per allineamento tavole','Allineamento delle coste prima dell’incollaggio. Verifica la fresatura.']
}
export const tableId=key=>'incastro-tavolo-'+key
export function tableHardware(p){
  const v=p.table,lines=[]
  const line=(key,qty)=>{
    const [kind,name,note]=tableItems[key]
    lines.push({id:tableId(key),kind,name,note,qty})
  }
  line(v.fixing,v.fasteners)
  if(v.brackets)line('squadra',4)
  if(v.feet)line('piede',4)
  if(v.top==='solid'&&v.joining!=='colla')line(v.joining,(v.boards-1)*v.aligners)
  return lines
}
function table(p,add){
  const links=[],{w,h,d,t}=p,v=p.table,H=round(h-v.topT)
  const {legs,inset:s,width:b,apron}=v
  const side=legs==='spalle',post=legs==='cavalletto',depth=d-2*s
  const count=v.top==='solid'?v.boards:1
  for(let i=0;i<count;i++){
    const first=round(Math.round(d*10*i/count)/10),next=round(Math.round(d*10*(i+1)/count)/10)
    const top=add('P'+(i+1),count===1?'Piano':'Tavola '+(i+1)+' del piano','tabletop',0,H,-next,w,v.topT,next-first,'H')
    if(count>1)top.solid=true
  }
  let start,end,offset,joins
  if(side||post){
    start=s+(post?(b+t)/2:t);end=w-start
    for(let i=0;i<2;i++){
      const id='G'+(i+1),x=i?end:start-t,y=post?t:0
      add(id,'Spalla '+(i?'destra':'sinistra'),'leg',x,y,-d+s,t,H-y,depth,'V').leg=i+1
      if(post){
        add('PT'+(i+1),'Pattino '+(i?'destro':'sinistro'),'foot',i?w-s-b:s,0,-d+s,b,t,depth,'H').leg=i+1
        links.push([id,'PT'+(i+1)])
      }
    }
    offset=s+t
    joins=[['G1','G2'],['G1','G2']]
  }else{
    start=s+b;end=w-start
    for(const [i,label] of legNames.entries()){
      const origin=[i%2?w-s-b:s,0,i<2?-s-b:-d+s]
      shell(p,add,legFaces(p,i),origin,[b,H,b],links,'Gamba '+label+' · ')
    }
    offset=s+(b-t)/2
    joins=[['G1.2','G2.1'],['G3.2','G4.1']]
  }
  for(const [i,pair] of joins.entries()){
    const id='FT'+(i+1)
    add(id,'Fascia '+(i?'posteriore':'anteriore'),'apron',start,H-apron,i?-d+offset:-offset-t,end-start,apron,t,'P')
    for(const other of pair)links.push([id,other])
  }
  return {links,tableHardware:tableHardware(p)}
}
export function makeFamily(p,add){
  return p.family==='volume'?volume(p,add):table(p,add)
}
export function familyCaption(p){
  if(p.family==='volume'){
    const v=p.volume
    return v.faces+' facce · '+(v.faces===4?'aperto sopra e sotto':v.faces===5?v.opening==='top'?'contenitore aperto':'aperto sotto':'volume chiuso')+
      (v.lid?' · coperchio rimovibile':'')
  }
  if(p.family==='table')return legTypes[p.table.legs]+' · '+(p.table.top==='solid'?p.table.boards+' tavole in massello':'piano a pannello')
  return ''
}
export function movementText(p){
  const v=p.table
  return fixTypes[v.fixing]+' · '+v.fasteners+' fissaggi previsti. '+(v.top==='solid'?
    'La vena corre lungo la larghezza. Lascia libero il movimento stagionale in profondità. '+
    (v.movement?'Movimento previsto '+fmt(v.movement)+' mm. ':'Stima il movimento in base a essenza, umidità e larghezza. ')+
    (v.travel?'Corsa utile '+fmt(v.travel)+' mm da verificare. ':'Verifica la corsa utile dei fissaggi. ')+
    (v.travel&&v.movement>v.travel?'Corsa insufficiente rispetto al movimento previsto. ':''):'')+
    'Verifica sedi, fissaggi e portata sulla ferramenta scelta.'
}

export const tableKinds={frameFix:'Tavoli · strutture e gambe',topFix:'Tavoli · fissaggi mobili del piano',plankJoin:'Tavoli · giunzioni del massello',tableFoot:'Tavoli · piedini e livellatori'}
export const tableKey=id=>Object.keys(tableItems).find(k=>tableId(k)===id)
export function tableCatalogue(){
  return {metadata:{incastro:'cucina-officina-1',valuta:'CHF',tipologia:'Ferramenta tavoli',
    avvertenze:'Riferimenti generici da quotare. Verificare misure, portata, forature e compatibilità sulla scheda del prodotto scelto.'},
    prodotti:Object.entries(tableItems).map(([key,[kind,name,note]])=>({id:tableId(key),tipo_shop:kind,nome_modello:name,
      produttore:'Generico',aggiornamento:'tavoli-1',lavorazioni_montaggio:{verifica:note},prezzo:{unita_vendita:'1 pezzo'}}))}
}
export function packSize(unit){
  if(/\bcoppia\b/i.test(unit))return 2
  const pieces=Number(String(unit).match(/\b(\d{1,5})\s*(?:pezz[oi]|pz)\b/i)?.[1])
  return pieces||1
}
export function tableNeeds(p){
  if(p.family!=='table')return []
  return tableHardware(p).flatMap(r=>{
    const supplied=(p.fittings||[]).filter(o=>o.id===r.id||o.kind===r.kind&&o.target==='mobile'&&!tableKey(o.id))
      .reduce((s,o)=>s+o.qty*packSize(o.unit),0)
    const qty=r.qty-supplied
    return qty>0?[{...r,qty,unit:'1 pezzo',code:'',maker:'Generico',price:null}]:[]
  })
}
export function useTableItem(p,key){
  if(p.family!=='table'||!Object.hasOwn(tableItems,key))throw Error('Apri un progetto Tavoli per configurare la sottostruttura.')
  const q=structuredClone(p)
  if(Object.hasOwn(fixTypes,key))q.table.fixing=key
  else if(Object.hasOwn(jointTypes,key)){
    if(q.table.top!=='solid')throw Error('Scegli prima un piano in massello in Struttura.')
    q.table.joining=key
  }
  else if(key==='piede')q.table.feet=true
  else if(key==='squadra')q.table.brackets=true
  return q
}
