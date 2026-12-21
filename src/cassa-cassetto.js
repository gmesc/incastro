import {fmt,round} from './misure.js'

// Gli spessori al valore zero seguono le sponde. Le quote di montaggio
// di una guida a scomparsa hanno precedenza sulla posa del fondo libero.
export const floorMounts=[['applied','Applicato sotto la cassa'],['inside','Tra le quattro pareti']]
export const boxJoints=[['manual','Da definire in laboratorio'],['screws','Viti'],['glue','Incollaggio'],['dowels','Spine e colla']]
export const boxKeys=['innerT','rearT','floorRise','floorMount','boxJoint']
export const boxOptions=r=>Object.fromEntries(boxKeys.filter(k=>r[k]!=null).map(k=>[k,r[k]]))
export function checkBox(r,range){
  for(const [k,label] of [['innerT','controfrontale'],['rearT','retro del cassetto']]){
    if(r[k]!==undefined&&r[k]!==0)range(r[k],4,50,'Spessore '+label)
  }
  if(r.floorRise!==undefined)range(r.floorRise,0,500,'Rialzo del fondo')
  if(r.floorMount!==undefined&&!floorMounts.some(([k])=>k===r.floorMount))throw Error('Posa del fondo cassetto non valida.')
  if(r.boxJoint!==undefined&&!boxJoints.some(([k])=>k===r.boxJoint))throw Error('Scegli l’unione delle pareti del cassetto.')
}
export const innerT=r=>r.innerT||r.sideT
export const rearT=r=>r.rearT||r.sideT
export const floorD=(r,d)=>round(d-innerT(r)-rearT(r))
export const insideFloor=r=>!!r.concealed||r.floorMount==='inside'
export const rise=r=>r.concealed?.rise??r.floorRise??0
export function drawerAssembly(r){
  const join={screws:'Unisci con viti. Stabilisci posizioni e prefori tenendo conto delle guide.',
    glue:'Incolla le pareti dopo la prova a secco e controlla le diagonali.',
    dowels:'Unisci con spine e colla. Definisci la dima evitando i fori delle guide.'}[r.boxJoint]||'Definisci il fissaggio delle quattro pareti.'
  return 'Posa retro e controfrontale fra le sponde. '+join+' '+
    (insideFloor(r)?'Inserisci il fondo fra le pareti '+(rise(r)?'a '+fmt(rise(r))+' mm dal bordo inferiore.':'a filo del bordo inferiore.')+' Verifica il fissaggio.':'Applica il fondo sotto la cassa in squadra.')
}
