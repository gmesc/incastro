import {fmt} from './misure.js'

// Codici del catalogo Häfele Minifix senza bordo. A è l'asse del
// tirante dalla faccia di accesso, B è il centro della sede dalla costa.
// La lunghezza filettata L non è né B né la lunghezza totale del pezzo.
const housings=[
  {housing:'262.26.033',diameter:15,min:16,axis:8,depth:12.5},
  {housing:'262.17.020',diameter:12,min:12,axis:6,depth:9.5},
  {housing:'262.26.035',diameter:15,min:19,axis:9.5,depth:14}
]
const bolts=[
  {bolt:'262.28.928',center:34,thread:11,bore:8},
  {bolt:'262.27.921',center:24,thread:11,bore:8},
  {bolt:'262.28.920',center:34,thread:8,bore:8},
  {bolt:'262.27.920',center:24,thread:8,bore:8},
  {bolt:'262.28.188',center:34,thread:12,bore:5}
]
// Il canale in costa deve terminare completamente dentro la sede.
// Per Ø12 è previsto il tirante con testa piccola. La profondità del
// preforo comprende mezzo millimetro di gioco di progetto da verificare.
const matches=(h,b)=>b.bore===(h.diameter===12?5:8)&&b.bore/2<h.depth-h.axis
const prior={diameter:15,min:16,axis:9.5,depth:13.7,center:34,bore:8,thread:11,pilot:11.5}
export function camProfile(file,ref){
  const pair=file.fastenerOverrides?.[ref]?.[0]?.eccentric??file.eccentric
  if(pair===undefined)return prior
  const h=housings.find(h=>h.housing===pair?.housing),b=bolts.find(b=>b.bolt===pair?.bolt)
  if(!h||!b||!matches(h,b))throw Error('Scegli un eccentrico e un tirante compatibili dal catalogo.')
  return {...h,...b,pilot:b.thread+.5}
}
export const camPairs=()=>housings.flatMap(h=>bolts.filter(b=>matches(h,b)).map(b=>
  ({...h,...b,pilot:b.thread+.5})))
export const camSetting=k=>k==='camHousing'||k==='camBolt'
// Un progetto con sedi generiche conserva la sua dima anche quando
// si aggiunge un altro punto. Il primo eccentrico nuovo usa il catalogo.
export function firstCam(file){
  if(file.eccentric||file.fastening==='cam34'||file.fastening==='mixed')return
  const active=Object.values(file.fastenerOverrides||{}).some(v=>
    v==='cam34'||Array.isArray(v)&&!v[0]?.eccentric&&v.some(o=>o.key==='cam34'))
  if(!active)setCam(file,'camHousing',housings[0].housing)
}
export function setCam(file,key,value){
  if(key==='camHousing'&&value==='legacy'){
    delete file.eccentric
    return file
  }
  const h=housings.find(h=>h.housing===(key==='camHousing'?value:file.eccentric?.housing))
  if(!h)throw Error('Scegli un inserto dal catalogo.')
  const available=bolts.filter(b=>matches(h,b))
  const bolt=key==='camBolt'?value:available.find(b=>b.bolt===file.eccentric?.bolt)?.bolt||available[0].bolt
  const eccentric={housing:h.housing,bolt}
  camProfile({eccentric})
  file.eccentric=eccentric
  return file
}
export const camName=c=>'Eccentrico Ø'+c.diameter+' · centro '+c.center
export function camDescription(c){
  return (c.housing?'Häfele Minifix · '+c.housing+' / '+c.bolt+'. ':'Dima generica. ')+
    'Sede Ø'+c.diameter+' × '+fmt(c.depth)+' mm, asse a '+fmt(c.axis)+' mm dalla faccia. Centro a '+c.center+
    ' mm dalla costa (B). Passaggio Ø'+c.bore+', preforo Ø5 × '+fmt(c.pilot)+' mm.'+
    (c.housing?' Verifica su provino il gioco di 0,5 mm del preforo.':'')
}
export function camFields(file,select,show=false){
  if(!show&&file.fastening!=='cam34'&&file.fastening!=='mixed')return ''
  const c=camProfile(file)
  const choices=housings.map(h=>[h.housing,'Ø'+h.diameter+' · da '+h.min+' mm · '+h.housing])
  if(!c.housing)choices.unshift(['legacy','Ø15 · dima generica'])
  return select('camHousing','Eccentrico · Häfele Minifix',c.housing||'legacy',choices)+
    (c.housing?select('camBolt','Tirante S100',c.bolt,bolts.filter(b=>matches(c,b)).map(b=>
      [b.bolt,'B '+b.center+' · filetto '+b.thread+' mm · '+b.bolt])):'')
}

// Lo Shop e la configurazione dei giunti usano le stesse varianti.
// Solo codici con forature note, indipendenti dai prezzi del rivenditore.
const article=code=>'HAFELE-MINIFIX-'+code
export function camSample(id){
  const h=housings.find(h=>article(h.housing)===id)
  if(h)return ['receiver',h.diameter,h.axis,h.depth,bolts.find(b=>matches(h,b)).bore]
  const b=bolts.find(b=>article(b.bolt)===id)
  if(b)return ['camPin',b.thread+.5,b.center,b.bore]
}
export function camCatalogue(){
  const item=(code,famiglia,nome_modello,url,dimensioni,specifiche_tecniche,lavorazioni_montaggio)=>({
    id:article(code),tipo_shop:'connector',aggiornamento:'minifix-1',produttore:'Häfele',codice_produttore_mpn:code,
    famiglia,nome_modello,url_prodotto:url,dimensioni,specifiche_tecniche,lavorazioni_montaggio
  })
  return {metadata:{incastro:'cucina-officina-1',valuta:'CHF',tipologia:'Giunzioni Minifix',unita_misura:'mm'},prodotti:[
    ...housings.map(h=>item(h.housing,'cam','Minifix · eccentrico Ø'+h.diameter+' da '+h.min+' mm',
      h.diameter===12?'https://www.hafele.com/us/en/product/haefele-connector-housing-minifix-12-zinc-alloy-without-rim/P-00861331/':
        'https://www.hafele.com.de/en/product/connector-housing-haefele-minifix-15-zinc-alloy-without-rim/P-00861333/',
      {diametro_mm:h.diameter},{spessore_min_mm:h.min},{foro_diametro_mm:h.diameter,profondita_min_mm:h.depth,asse_mm:h.axis})),
    ...bolts.map(b=>item(b.bolt,'pin','Minifix S100 · tirante B '+b.center+' mm · filetto '+b.thread+' mm',
      b.bore===5?'https://www.mooblifurnituur.ee/media/mfurnituur/files/Minifix%20bolt%20kataloogi%20lehek%C3%BCljed%20cataloguse%20pages.pdf#page=6':
      'https://www.haefele.de/de/produkt/verbindungsbolzen-haefele-minifix-s100-fuer-bohrloch-5-mm-mit-spezialgewinde/P-00861784/',
      {},{lunghezza_filetto_mm:b.thread},{foro_diametro_mm:5,distanza_foratura_mm:b.center,passaggio_mm:b.bore}))
  ]}
}
