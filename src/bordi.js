import {fleetDefaults} from './parco.js'
import {fmt,round} from './misure.js'

// A e B del modello descrivono l'ingombro finito. Il piano parte ogni volta
// da quel riferimento, anche al cambio di vena e al richiamo di una dotazione.
export function edging(part,f){
  if(!f?.ka)return
  const face=['door','drawerFace','front'].includes(part.role)
  if(!face&&!['side','divider','shelf','rearDivider','rearShelf','top','bottom','apron','tabletop','wall','lid'].includes(part.role))return
  const front=f.band==='front'
  if(f.band==='fronts'&&!face||front&&face)return
  if(front&&part.kind&&!['H','V','T'].includes(part.kind))return
  if(part.mitres?.length||part.bevel||part.solid)return {error:'Costa speciale o tavola in massello · bordatura esclusa.'}
  const s=f.bandThickness
  if(part.t>=f.bandHeight)return {error:'Bordo da '+fmt(f.bandHeight)+' mm insufficiente per lo spessore '+fmt(part.t)+' mm e il rifilo.'}
  const alongA=front&&part.kind==='T'
  const a=round(part.a-(front?(alongA?s:0):2*s)),b=round(part.b-(front?(alongA?0:s):2*s))
  if(!(a>0&&b>0))return {error:'Spessore del bordo eccessivo per la misura del pezzo.'}
  // Sul perimetro si applicano prima i lati di lunghezza B, poi i due di lunghezza A.
  const length=round(front?(alongA?b:a):2*(part.a+b))
  // Dietro la schiena la costa a vista è quella posteriore.
  const name=front?(['rearDivider','rearShelf'].includes(part.role)?'Costa sul retro':'Costa anteriore'):'Perimetro'
  return {a,b,length,edges:front?1:4,thickness:s,name,label:name+' · '+fmt(length/1000)+' m · bordo '+fmt(f.bandHeight)+' × '+fmt(s)+' mm'}
}
export function applyBands(parts,f){
  if(f?.ka)f={...fleetDefaults(),...f}
  for(const o of parts){
    delete o.blank
    delete o.bandIssue
    const band=edging(o,f)
    if(band?.error)o.bandIssue=band.error
    else if(band)o.blank=band
  }
}
export const cutSize=o=>o.blank||o
export const cutLabel=o=>fmt(cutSize(o).a)+' × '+fmt(cutSize(o).b)
export const bandNote=o=>o.blank?o.blank.name+' · '+fmt(o.blank.thickness)+' mm · taglio '+cutLabel(o)+' mm':o.bandIssue||''
export const blankPart=o=>o.blank?{...o,a:o.blank.a,b:o.blank.b}:o
