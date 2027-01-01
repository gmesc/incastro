// Catalogo Festool CH. Misure nominali in mm, separate dalle corse e dai solchi
// misurati. Le compatibilità sono esplicite, mai dedotte dal solo diametro.
export const sawModes={tsc:'TSC 55 KEB',mixed:'TSC + DWE',compact:'TSC + CSC SYS 50',dewalt:'DWE 7492'}
export const rails=[
  ...[800,1080,1400,1900,2400,2700,3000,5000].map(length=>['',length]),
  ...[1400,1900].map(length=>['-KP',length]),
  ...[1400,2424].map(length=>['-LR 32',length])
].map(([type,length])=>({name:'FS '+length+'/2'+type,length,perforated:type==='-LR 32'}))
const material={fine:'Legno fine',universal:'Legno universale',rip:'Legno lungo vena',standard:'Legno standard',hpl:'Laminati e HPL',alu:'Alluminio e plastica',abrasive:'Abrasivi'}
const sets={
  tsc:[160,20,1.8,[
    [205550,'PW12','rip'],[500458,'W18','standard'],[205551,'W28','universal'],[205553,'WD42','fine'],
    [205554,'TF52','hpl'],[578699,'DIA TD28','hpl'],[205555,'F/FA52','alu'],[205558,'DIA F4','abrasive']]],
  csc:[168,20,1.8,[
    [205763,'PW16','rip'],[205764,'W28','universal'],[205765,'WD42','fine'],[205766,'TF52','hpl'],[205767,'F/FA52','alu']]],
  ks60:[216,30,2.3,[
    [500124,'W36','universal'],[500125,'W60','fine'],[500123,'WZ/FA60','hpl'],[500122,'TF64','alu']]],
  mitre:[260,30,2.5,[
    [494604,'W60','universal'],[494605,'W80','fine'],[494606,'WZ/FA64','hpl'],[494607,'TF68','alu',2.4]]]
}
export const blades=Object.entries(sets).flatMap(([saw,[d,bore,k,list]])=>
  list.map(([code,tooth,use,kerf=k])=>({saw,d,bore,kerf,code:String(code),tooth,use,label:material[use]})))
export const bladeFor=(fleet,saw)=>blades.find(b=>b.saw===saw&&b.code===fleet['blade_'+saw])
export const locations={lab:'Laboratorio',site:'Cantiere',hire:'Noleggio'}
export const connectors={
  m6:['M6 × 50 · barilotto Ø10 × 14','M6'],cam34:['Eccentrico Ø15 · centro 34','Ø15 / 34'],
  kv:['KV D8 · angolo',203166],msv:['MSV D8 · divisorio',203167],
  kv32:['KV-LR32 D8 · angolo',203168],msv32:['MSV-LR32 D8 · divisorio',203169],
  ev:['SV D14 · angolo','SV-AB + SV-SA + SV-QA'],fv:['SV D14 · piano','SV-DB + 2 SV-QA']
}
// CHF al pezzo, IVA inclusa, come in catalogo-base.json (OPO, rilevazione
// 2026-12-19). Dove il catalogo non ha un prezzo la voce manca: non si stima.
export const connectorPrices={kv:2.79}
export const orderDefaults=()=>({kv:0,msv:0,kv32:0,msv32:0,ev:0,fv:0,wide14:0,extra8:0,extra14:0})
export const fleetDefaults=()=>({
  tsc:true,dewalt:true,csc:true,mitre:true,ks60:true,router:true,drill:true,domino:true,xl:true,jig:true,
  ks:'mitre',width60:305,depth60:60,kerf60:0,time60:1,
  blade_tsc:'',blade_mitre:'',blade_ks60:'',blade_csc:'',rail:'',rail32:'FS 1400/2-LR 32',
  lr32:false,lrTime:.25,ka:false,mfk:false,band:'front',bandHeight:23,bandThickness:1,bandTime:2,flushTime:1,
  rods:false,glue:'Vinilico',grit:'P180',camDepth:0,lrDepth:0,cap8:'none',cap14:'none',xlTime:.8,lockTime:3
})
export const caps8={none:'Senza coperture',brn:'Marrone',slr:'Argento',wht:'Bianco',gr:'Grigio'}
export const caps14={none:'Senza coperture',slr:'Argento',brn1:'Marrone 1',brn2:'Marrone 2'}
const choices={
  ks:['mitre','ks60'],rail:['',...rails.map(r=>r.name)],rail32:rails.filter(r=>r.perforated).map(r=>r.name),
  band:['front','all','fronts'],cap8:Object.keys(caps8),cap14:Object.keys(caps14),
  glue:['Vinilico','Poliuretanico','Nessuno'],grit:['P80','P100','P120','P150','P180','P220','P240','P320']
}
for(const saw of Object.keys(sets))choices['blade_'+saw]=['',...blades.filter(b=>b.saw===saw).map(b=>b.code)]
const ranges={camDepth:[0,28],lrDepth:[0,28],width60:[0,305],depth60:[0,60],kerf60:[0,10],bandHeight:[18,65],bandThickness:[.5,3]}
function accept(v,shape,orders=false){
  if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).some(k=>!Object.hasOwn(shape,k)))throw Error('Voci del parco macchine non valide.')
  for(const [k,value] of Object.entries(v)){
    const [min,max]=ranges[k]||[0,orders?9999:1000]
    if(typeof value!==typeof shape[k]||typeof value==='number'&&(!Number.isFinite(value)||value<min||value>max||orders&&!Number.isInteger(value))||
      typeof value==='string'&&!choices[k]?.includes(value))throw Error(orders?'Inserisci quantità intere da 0 a 9999.':'Valore non ammesso per '+k+' nel parco macchine.')
  }
  return {...shape,...v}
}
export const readFleet=v=>accept(v,fleetDefaults())
export const readOrder=v=>accept(v,orderDefaults(),true)
export function mitreOptionsFor(f,opt){
  const small=f.ks==='ks60'
  return {...opt,mitre:opt.mitre&&f[f.ks],...(small?{mitreMax:f.width60,mitreDepth:f.depth60,ksKerf:f.kerf60,mitreTime:f.time60}:{})}
}
export const cscDefaults=()=>({csc:1.8,cscFence:280,cscCross:0})
export function validateBench(s){
  for(const [key,lo,hi] of [['csc',.1,10],['cscFence',1,280],['cscCross',0,450]]){
    const n=s[key]
    if(n!==undefined&&(!Number.isFinite(n)||n<lo||n>hi||Math.abs(n*100-Math.round(n*100))>.00001))throw Error('CSC SYS 50 · '+key+' da '+lo+' a '+hi+' mm.')
  }
}

