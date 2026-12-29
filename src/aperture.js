// Le quote si riferiscono alla variante indicata dal codice. Una corsa
// di azionamento non è la luce di posa né la corsa di espulsione.
import {fmt} from './misure.js'

const blum='https://d2.blum.com/services/BEC003/tip0001-ep-234_ep_dok_bau_%24sit-it_%24aof_%24v6.pdf'
const hettich='https://catalog.hettich.com/General/TA_2025/de_DE/catalogs/TA_2025_de_DE/pdf/save/bk_125.pdf#page=1'
const salice='https://www.salice.com/downloads/2853/'
const tip={maker:'Blum',hinge:'Cerniere senza molla',plate:'Piastrina adesiva inclusa',min:2.6,guide:blum+'#page=10'}
const mag={maker:'Hettich',hinge:'Cerniere senza chiusura automatica',plate:'Contropiastra adesiva inclusa',fit:'Sormonto totale',trigger:1.4,guide:hettich}
const ikea={maker:'IKEA',seller:'IKEA Svizzera',hinge:'Verifica le cerniere con le istruzioni IKEA',plate:'Posa interna su supporto'}
export const openers={
  blum956:{...tip,name:'TIP-ON 956 corto',code:'956.1004',depth:50,stroke:17,adapter:'956.1201',fit:'Sormonto fino a 1.300 mm',
    seller:'Galaxus CH',url:'https://www.galaxus.ch/de/s4/product/blum-tip-on-956-zubehoer-moebelbeschlag-25466812'},
  blum956a:{...tip,name:'TIP-ON 956A lungo',code:'956A1004',depth:76,stroke:38,adapter:'956A1201',fit:'A filo o a sormonto da 1.300 mm',
    seller:'Steiner Handel CH',url:'https://www.beschlaege-shop.ch/de/produkt/druckschnaepper-blum-tip-on-956a1004-langversion-10x76-mm-mit-magnet-seidenweiss'},
  hettichShort:{...mag,name:'Push to open Magnet corto',code:'9089631',depth:50,
    url:'https://shop.hettich.com/ch_EN/Hinges/Opening-systems/Push-to-open/Magnet%2C-for-drilling-in%2C-Short-travel%2C-anthracite/p/9089631'},
  hettichLong:{...mag,name:'Push to open Magnet lungo',code:'9089632',depth:70,
    url:'https://shop.hettich.com/it_EN/Hinges/Opening-systems/Push-to-open/Magnet%2C-for-drilling-in%2C-Long-travel%2C-anthracite/p/9089632'},
  salicePush:{maker:'Salice',name:'Push magnetico DPM',code:'DPMSNG',depth:40,plate:'Controcricchetto adesivo DP38XX91 a parte',
    hinge:'Cerniere Salice PUSH con molla di apertura',fit:'Verifica il sormonto con la cerniera PUSH',
    guide:salice+'2142/Salice-Magnetic-Push-applications-ITA.pdf#page=1',seller:'eBeschläge DE',
    url:'https://www.ebeschlaege.de/schnapper-salice-push-dpmsng-grau.html'},
  ikeaUtrusta:{...ikea,name:'UTRUSTA',code:'802.302.24',pack:2,fit:'Apertura a pressione per ante da cucina',
    url:'https://www.ikea.com/ch/it/p/utrusta-sistema-di-apertura-a-pressione-80230224/'},
  ikeaKomplement:{...ikea,name:'KOMPLEMENT',code:'006.300.37',fit:'PAX da 50 cm, esclusi ante da 25 cm e angoli',
    guide:'https://www.ikea.com/ch/it/customer-service/knowledge/articles/188d58fg-3e04-46eg-9c3b-ge989gd6709d.html',
    url:'https://www.ikea.com/ch/de/p/komplement-druckoeffner-00630037/'}
}
export const openerOptions=Object.fromEntries(Object.entries(openers).map(([id,a])=>[id,a.maker+' '+a.name+' · '+a.code]))
export const boreSize=a=>a.depth?'Ø10 × '+a.depth+' mm':'Posa con dima'
export const openerId=a=>'PUSH-'+a.maker.toUpperCase()+'-'+a.code
export const openerKey=id=>Object.keys(openers).find(k=>openerId(openers[k])===id)
export const openerUnit=a=>a.pack?'Confezione da '+a.pack+' pezzi':'1 pezzo'
export const supportOptions={auto:'Automatico',side:'Fianco o divisorio',shelf:'Ripiano fisso',top:'Cielo',bottom:'Fondo'}
export const openerParams={
  product:['Modello', 'blum956',openerOptions],place:['Appoggio','auto',supportOptions],
  mount:['Montaggio','auto',{auto:'Automatico',bore:'Foro in costa',plate:'Su supporto'}],
  y:['Altezza dal basso dell’anta · 0 al centro',0,0,6000],
  offset:['Dal bordo libero sui piani',45,10,2000],play:['Luce dietro l’anta',2.6,1,10]
}
export const adapterInfo=product=>{
  const a=openers[product]
  if(a.adapter)return {maker:a.maker,name:'TIP-ON · supporto diritto',code:a.adapter,url:blum+'#page=11'}
  if(product==='salicePush')return {maker:a.maker,name:'Push · controcricchetto adesivo',code:'DP38XX91',url:salice+'2135/Salice-Magnetic-Push-release-devices-and-retaining-catches-ITA.pdf#page=1'}
}
export function openerCatalogue(){
  return {metadata:{incastro:'cucina-officina-1',valuta:'CHF',tipologia:'Aperture a pressione',unita_misura:'mm'},prodotti:Object.values(openers).map(a=>({
    id:openerId(a),tipo_shop:'opener',aggiornamento:'aperture-1',produttore:a.maker,codice_produttore_mpn:a.code,
    famiglia:'Cricchetto per apertura a pressione',nome_modello:a.name,url_prodotto:a.url,nome_rivenditore:a.seller||'',
    prezzo:{unita_vendita:openerUnit(a)},
    specifiche_tecniche:{anta:a.fit,cerniere:a.hinge,riscontro:a.plate,...(a.stroke?{espulsione_indicativa_mm:a.stroke}:{}),
      ...(a.trigger?{azionamento_mm:a.trigger}:{}),...(a.min?{luce_minima_con_piastra_adesiva_mm:a.min}:{})},
    lavorazioni_montaggio:a.depth?{foro_in_costa_mm:boreSize(a),...(a.adapter?{supporto_alternativo:a.adapter}:{})}:
      {dima:'Usa le istruzioni IKEA. Incastro indica il punto di posa senza generare fori.'}
  }))}
}
// Le due ante dello stesso vano rimangono complanari. Il gioco laterale
// resta quello impostato in Posa e ferramenta.
export function openerGap(p,i){
  let n=0
  for(const s of p.details||[])if(s.id==='opener'&&s.target.startsWith('A'+(i+1)+'.'))n=Math.max(n,s.play)
  return n
}
export function openerFit(a,door,p){
  if(a===openers.blum956&&(door.inset||door.size[1]>1300))return 'Per questa anta scegli il TIP-ON 956A lungo.'
  if(a===openers.blum956a&&!door.inset&&door.size[1]<1300)return 'Per un’anta sovrapposta sotto 1.300 mm scegli il TIP-ON 956 corto.'
  if(a.maker==='Hettich'){
    const edge=door.hand==='sx'?door.xyz[0]:door.xyz[0]+door.size[0]
    if(door.inset||Math.min(edge,p.w-edge)>p.t/2)return 'Per questi due Hettich serve il sormonto totale sul fianco delle cerniere.'
  }
  // La classe nominale PAX viene proposta per confronto. Le misure
  // effettive variano con le fughe, quindi la dima rimane obbligatoria.
  if(a===openers.ikeaKomplement&&Math.round(door.size[0]/100)!==5)return 'KOMPLEMENT è per ante PAX da 50 cm. Controlla la misura nominale o scegli UTRUSTA.'
  return ''
}
export const trialGap=a=>a.min||3
export const openerNote=a=>a.min?'Minimo '+fmt(a.min)+' mm con piastrina adesiva':'Luce di progetto da verificare sulla dima'

// Un apparecchio per battente. Il prezzo, se presente, appartiene
// all'unità di vendita scelta e non entra nelle quote meccaniche.
function offer(a,price=null){
  return {id:openerId(a),kind:'opener',name:a.name,code:a.code,maker:a.maker,
    unit:openerUnit(a),pack:a.pack||1,seller:a.seller||'',url:a.url,price}
}
export function openerNeeds(q,model){
  return (model.openers||[]).flatMap(v=>{
    const a=openers[v.product],s=q.details.find(s=>s.id==='opener'&&s.target===v.target)
    return [{...offer(a,s?.price),target:v.target},...(v.extra?[{...offer(v.extra),target:v.target,extra:true}]:[])]
  })
}
export function openerOrders(units){
  const groups=new Map()
  for(const u of units)for(const a of openerNeeds(u.q,u.model)){
    const key=a.id+'/'+a.price
    if(!groups.has(key))groups.set(key,{...a,targets:[]})
    groups.get(key).targets.push((u.id?u.id+' · ':'')+a.target)
  }
  return [...groups.values()].map(a=>({...a,qty:Math.ceil(a.targets.length/a.pack),
    variant:(a.extra?'Accessorio · ':'')+a.targets.length+(a.targets.length===1?' pezzo':' pezzi')+
      (a.targets.length%a.pack?' · '+(a.pack-a.targets.length%a.pack)+' di scorta':'')}))
}

// Il cilindro è già sottratto nel solido del dettaglio. Riportiamo la
// stessa sede anche nel CSV fori senza sottrarla o lavorarla due volte.
export function edgeBores(o){
  return (o.operations||[]).flatMap((op,i)=>{
    const pose=op.opening
    if(pose?.kind!=='bore')return []
    const cut=op.solids.find(s=>s.kind==='remove')
    if(!cut)return []
    // Il riferimento cambia quando due cieli vengono fusi.
    const n=cut.loop.length/2,first=cut.loop[0],last=cut.loop[n]
    const x=(first[0]+last[0])/2,y=(first[1]+last[1])/2
    const unit=op.sourceModule||o.id.match(/^M\d+-/)?.[0]||''
    const a=openers[pose.product]
    return [{id:o.id+'-AP'+(i+1),part:o.id,other:unit+pose.target,side:'frontEdge',from:'Sinistra guardando il mobile',
      group:'Apertura a pressione',label:a.maker+' '+a.code+' · verso il retro',
      kind:'opener',u:x,v:y,d:10,depth:cut.hi-cut.lo}]
  })
}
export const boreCount=m=>m.holes.length+(m.parts||[]).reduce((n,o)=>n+edgeBores(o).length,0)
