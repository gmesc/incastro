import {fmt,round} from './misure.js'

export const families={
  insert:'Inserti filettati per legno',expansion:'Bussole a espansione',mitre:'Giunti a mitra',tNut:'Dadi a griffa',cross:'Barilotti trasversali',
  cam:'Eccentrici',camKit:'Kit a eccentrico',doublePin:'Tiranti doppi',pin:'Tiranti',sleeve:'Bussole interparete',
  confirmat:'Viti di giunzione diretta',joinBolt:'Viti per bussole',stud:'Prigionieri',detachable:'DOMINO smontabili',
  bracket:'Squadre a 90°',plate:'Piastre piane',tee:'Piastre a T',flatAngle:'Angolari piatti',
  legPlate:'Piastre per gambe',hook:'Giunti a gancio',topTie:'Tiranti per piani',slider:'Slitte per ante',
  trapezoid:'Giunti trapezoidali',press:'Giunti a pressione',magnetic:'Giunti ad azionamento magnetico',
  sleeveKit:'Kit vite e bussola',tableLock:'Chiusure per piani',metric:'Viti metriche',wood:'Viti per legno',misc:'Altre giunzioni'
}
export const connectorKind=a=>['connector','machineScrew','woodScrew'].includes(a.kind)
export function family(a){
  if(!connectorKind(a))return ''
  if(Object.hasOwn(families,a.raw.famiglia))return a.raw.famiglia
  if(a.kind==='machineScrew')return 'metric'
  if(a.kind==='woodScrew')return 'wood'
  if(a.raw.dimensioni?.diametro_barilotto_mm)return 'cam'
  return 'misc'
}
export function thread(a){
  const s=a.raw.specifiche_tecniche||{}
  return String(s.filetto_interno||s.filetto_esterno||s.filetto||'').replaceAll(' ','').toUpperCase().replace(',','.')
}
export function unitCount(a){
  const raw=a.raw.specifiche_tecniche?.pezzi_confezione,n=raw??Number(a.unit.match(/^(\d+)\s+(?:pezz|pz|paia|coppi|giunt|kit|vit|insert|busso|dad|unit)/i)?.[1])
  return Number.isInteger(n)&&n>0&&n<=100000?n:1
}
export function samePitch(a,b){
  const x=a.raw.specifiche_tecniche?.passo_mm,y=b.raw.specifiche_tecniche?.passo_mm
  return !x||!y||x===y
}
export function fastenerMates(a,items){
  const by=a.raw.specifiche_tecniche||{},female=by.filetto_interno,male=by.filetto_esterno||a.kind==='machineScrew'
  if(!thread(a)||!female&&!male)return []
  return items.filter(b=>{
    if(b.id===a.id||thread(a)!==thread(b)||!connectorKind(b)||!samePitch(a,b))return false
    const other=b.raw.specifiche_tecniche||{}
    return female?!!other.filetto_esterno||b.kind==='machineScrew':!!other.filetto_interno
  }).sort((x,y)=>(x.raw.dimensioni?.lunghezza_mm||Infinity)-(y.raw.dimensioni?.lunghezza_mm||Infinity))
}
export function fastenerInfo(a,t){
  const s=a.raw.specifiche_tecniche||{},job=a.raw.lavorazioni_montaggio||{},d=a.raw.dimensioni||{}
  const items=[families[family(a)]],notes=[]
  if(thread(a))items.push((s.filetto_interno?'Interno ':s.filetto_esterno?'Esterno ':'Filetto ')+thread(a))
  if(Number.isFinite(d.diametro_mm))items.push('Ø '+fmt(d.diametro_mm)+' mm')
  if(Number.isFinite(d.lunghezza_mm))items.push('L '+fmt(d.lunghezza_mm)+' mm')
  if(Number.isFinite(s.passo_mm))items.push('Passo '+fmt(s.passo_mm)+' mm')
  if(Number.isFinite(job.foro_diametro_mm))items.push('Foro Ø '+fmt(job.foro_diametro_mm)+' mm')
  if(Number.isFinite(job.asse_mm))items.push('Asse dalla faccia '+fmt(job.asse_mm)+' mm')
  if(Number.isFinite(job.distanza_foratura_mm))items.push('Centro B dalla costa '+fmt(job.distanza_foratura_mm)+' mm')
  if(Number.isFinite(job.passaggio_mm))items.push('Passaggio Ø '+fmt(job.passaggio_mm)+' mm')
  if(Number.isFinite(s.lunghezza_filetto_mm))items.push('Lunghezza filetto '+fmt(s.lunghezza_filetto_mm)+' mm')
  if(Number.isFinite(job.preforo_min_mm)){
    const lo=job.preforo_min_mm,hi=job.preforo_max_mm
    items.push('Preforo Ø '+fmt(lo)+(hi>lo?'–'+fmt(hi):'')+' mm')
  }
  if(Number.isFinite(job.preforo_tenero_min_mm)){
    items.push('Legno tenero da Ø '+fmt(job.preforo_tenero_min_mm)+' mm')
    if(Number.isFinite(job.preforo_duro_min_mm)&&Number.isFinite(job.preforo_duro_max_mm))
      items.push('Legno duro Ø '+fmt(job.preforo_duro_min_mm)+'–'+fmt(job.preforo_duro_max_mm)+' mm')
  }
  if(job.svasatura_gradi===90&&Number.isFinite(job.svasatura_min_mm)&&Number.isFinite(job.svasatura_max_mm))
    items.push('Svasatura 90° · Ø '+fmt(job.svasatura_min_mm)+'–'+fmt(job.svasatura_max_mm)+' mm')
  if(Number.isFinite(job.profondita_min_mm)){
    const rest=round(t-job.profondita_min_mm)
    items.push('Profondità min. '+fmt(job.profondita_min_mm)+' mm')
    notes.push('Pannello da '+fmt(t)+' mm · '+(rest>0?'restano al massimo '+fmt(rest)+' mm dietro il foro. Verifica fondo della punta e margine necessario.':'il foro minimo raggiunge o supera la faccia opposta.'))
  }
  if(['insert','tNut','cross'].includes(family(a))&&!job.preforo_min_mm&&!job.preforo_tenero_min_mm&&!job.foro_diametro_mm)
    notes.push('Preforo da verificare. Il diametro esterno non determina la punta da impiegare.')
  if(s.macchina)notes.push('Attrezzatura indicata · '+s.macchina)
  if(unitCount(a)>1&&Number.isFinite(a.cost))items.push('CHF '+fmt(round(a.cost/unitCount(a)))+' per unità')
  return {items,notes}
}
// Lunghezza da un riferimento coerente con il disegno della vite.
// L'altezza dell'inserto è soltanto un limite superiore alla presa.
export function engagement(insert,screw,stack,extra=0){
  const len=screw.raw.dimensioni?.lunghezza_mm,body=insert.raw.dimensioni?.lunghezza_mm
  if(!samePitch(insert,screw)||thread(insert)!==thread(screw)||!insert.raw.specifiche_tecniche?.filetto_interno||!thread(insert)||!(screw.raw.specifiche_tecniche?.filetto_esterno||screw.kind==='machineScrew'))throw Error('Filetti nominali diversi o non documentati.')
  if(![len,stack,extra].every(n=>Number.isFinite(n)&&n>=0))throw Error('Controlla la lunghezza della vite e gli spessori.')
  const reach=round(len-stack-extra)
  return {reach,body,limit:reach<=0?'La vite non entra nell’inserto.':!Number.isFinite(body)?'Lunghezza dell’inserto mancante.':reach>body?
    'La vite oltrepassa il corpo di '+fmt(reach-body)+' mm. Verifica lo spazio in fondo.':'Verifica filetto utile, passo, testa e presa minima sulla scheda.'}
}

// Indicazioni di scelta per famiglia. Le lavorazioni restano specifiche
// del codice, senza propagare la dima di una variante alle altre.
export const useFor={
  insert:'Fissaggio smontabile con vite metrica nel legno. Verifica il supporto, il preforo e la presa utile.',
  expansion:'Ancoraggio a espansione. Verifica diametro della sede e elemento di serraggio.',
  tNut:'Collegamento passante con griffa sul retro. Occorre accesso alla faccia opposta.',
  cross:'Giunto ad angolo con barilotto. Allinea foro trasversale e vite, compreso l’eventuale decentramento.',
  cam:'Unione di pannelli ad angolo. Abbina l’eccentrico al tirante della stessa serie.',
  camKit:'Unione smontabile. Verifica la dotazione del kit, gli assi e lo spessore del pannello.',
  pin:'Tirante per giunto a eccentrico. Verifica serie, battuta e tipo di attacco.',
  doublePin:'Unione su divisorio comune. Verifica spessore del divisorio e interassi dei due eccentrici.',
  sleeve:'Accostamento di due casse. Verifica pacco, diametro passante e vite complementare.',
  sleeveKit:'Unione di fianchi affiancati. Verifica l’intervallo di serraggio del kit.',
  joinBolt:'Vite di unione. Verifica corrispondenza con la bussola e spessore attraversato.',
  confirmat:'Giunzione diretta sulla costa. Verifica foratura dedicata e margine al bordo.',
  stud:'Collegamento tra legno e componente metrico. Verifica separatamente i due tratti filettati.',
  detachable:'Giunto DOMINO smontabile. Controlla accessori e dima richiesti dal codice.',
  bracket:'Collegamento a squadra. Verifica orientamento, ingombro delle ali e fissaggi.',
  flatAngle:'Unione complanare ad angolo. Verifica il verso della piastra e i centri delle viti.',
  plate:'Unione complanare. Verifica il lato di posa e gli ingombri delle teste.',
  tee:'Unione complanare a T. Verifica assi e spazi per i fissaggi.',
  legPlate:'Attacco per gamba. Verifica filetto, angolo della gamba e fissaggi della piastra.',
  hook:'Unione a gancio. Verifica coppia destra e sinistra e spazio di sgancio.',
  topTie:'Accostamento di piani. Verifica sedi, canale del tirante e accesso alla chiave.',
  slider:'Collegamento di frontale ed elettrodomestico. Verifica corsa, compatibilità e spazio sullo zoccolo.',
  trapezoid:'Giunto in due parti. Verifica il verso di aggancio e il gioco di regolazione.',
  press:'Innesto a pressione. Verifica la controparte e la direzione di inserimento.',
  magnetic:'Serraggio ad azionamento magnetico. Richiede un attuatore specifico da verificare.',
  tableLock:'Bloccaggio di piani accostati. Lascia spazio alla leva e ai dispositivi di centraggio.',
  mitre:'Unione a mitra. Verifica intervallo angolare, perni e foratura sui due pezzi.',
  metric:'Per dado, bussola o sede filettata. Verifica il passo e il riferimento di misura della testa.',
  wood:'Fissaggio nel legno. Verifica supporto, preforo, testa e lunghezza impegnata.',
  misc:'Verifica componenti abbinati e dima del produttore.'
}
export function compareFixing(a,t,qty){
  if(!connectorKind(a)||!Number.isFinite(t)||t<=0||t>500||!Number.isInteger(qty)||qty<1||qty>100000)
    throw Error('Indica uno spessore tra 0 e 500 mm escluso zero e una quantità intera da 1 a 100000.')
  const job=a.raw.lavorazioni_montaggio||{},spec=a.raw.specifiche_tecniche||{},d=a.raw.dimensioni||{}
  const familyKey=family(a),n=unitCount(a),packs=Math.ceil(qty/n)
  const total=a.cost==null?null:Math.round(a.cost*packs*100)/100
  const rest=Number.isFinite(job.profondita_min_mm)?round(t-job.profondita_min_mm):null
  const flags=[]
  if(rest!=null&&rest<=0)flags.push('Fondo raggiunto')
  if(t<spec.spessore_min_mm||t>spec.spessore_max_mm)flags.push('Fuori spessore')
  if(familyKey==='insert'&&(!job.profondita_min_mm||!(job.preforo_min_mm||job.preforo_tenero_min_mm)))flags.push('Quote incomplete')
  return {a,d,job,spec,familyKey,n,packs,total,rest,flags}
}

export function panelTrials(a,support='',t=0){
  const list=a.raw.prove_su_pannello
  if(!Array.isArray(list))return []
  const job=a.raw.lavorazioni_montaggio||{}
  return list.filter(v=>typeof v?.supporto==='string'&&Number.isFinite(v.spessore_mm)&&v.spessore_mm>0&&
    Number.isFinite(v.preforo_mm)&&v.preforo_mm>0&&(!support||v.supporto===support)&&(!t||v.spessore_mm===t)).map(v=>({
    ...v,different:v.preforo_mm<job.preforo_min_mm||v.preforo_mm>job.preforo_max_mm,
    blind:!job.profondita_min_mm?null:job.profondita_min_mm<v.spessore_mm
  }))
}
export function trialLabel(v){
  return v.supporto+' '+fmt(v.spessore_mm)+' mm · Ø '+fmt(v.preforo_mm)+
    (v.different?' · fuori intervallo generale':'')+(v.blind===false?' · fondo insufficiente per foro cieco':'')
}
