import {step,mix,finestra,lim} from './regia.js'

// Le pose sono funzioni del tempo, quindi reversibili anche a metà affondo.
export const istanti=[39.10,40,40.90]
export const idFianco='F1'
export function cicloDF(t,fila,spessore=25){
  const i=t<39.55?0:t<40.45?1:2
  const v=t-istanti[i]
  const profondita=fila.depth*finestra(v,-.265,-.042,.064,.27)
  const scavo=fila.depth*step(v,-.265,-.042)
  const assi=fila.centers.map(c=>c.z)
  let distanza=assi[0]
  for(let k=1;k<assi.length;k++){
    distanza=mix(distanza,assi[k],step(t,istanti[k-1]+.30,istanti[k]-.30))
  }
  const ingresso=1-step(t,38.48,38.80),uscita=step(t,41.21,41.64)
  const solleva=finestra(t,39.38,39.48,39.62,39.72)+finestra(t,40.28,40.38,40.52,40.62)
  // Fianco sul banco, faccia interna verso l'alto, bordo frontale a -Z.
  const x=fila.at,y=spessore+640*(ingresso+uscita)+19*solleva,z=distanza-fila.span/2
  const n=istanti.filter(c=>t>=c-.042).length
  const corsa=(fila.centers[i].width-fila.d)/2
  const oscillazione=corsa*Math.sin(v*Math.PI*17)*finestra(v,-.31,-.24,.23,.31)
  return {x,y,z,distanza,profondita,scavo,oscillazione,n,i,
    visibile:t>38.48&&t<41.64,ingresso,uscita,solleva}
}
export function cicloFori(t,fori){
  // La punta si alza prima di passare all'altra basetta. Il tratto
  // lungo fra i due gruppi occupa una finestra separata dalle otto discese.
  const spostamento=step(t,37.36,37.51)
  const prima=t<37.51
  const f=prima?lim((t-37.12)/.24)*4:4+lim((t-37.51)/.24)*4
  const i=prima?Math.min(3,Math.floor(f)):Math.min(fori.length-1,Math.floor(f))
  const h=fori[i],prev=fori[i%4?i-1:i]
  const v=f-i
  const ingresso=1-step(t,37.04,37.12),uscita=step(t,37.75,37.84)
  const y=19*(1-finestra(v,.24,.44,.87,1))+123*(ingresso+uscita)
  const scavo=h.depth*step(v,.44,.67)
  return {i,v,visibile:t>37.04&&t<37.84,scavo,
    x:i===3?mix(mix(prev.v,h.v,step(v,0,.24)),fori[4].v,spostamento):mix(prev.v,h.v,step(v,0,.24)),
    u:i===3?mix(mix(prev.u,h.u,step(v,0,.24)),fori[4].u,spostamento):mix(prev.u,h.u,step(v,0,.24)),
    y:y-h.depth*finestra(v,.44,.67,.72,.87)}
}
export const corsaCava=t=>step(t,36.19,36.74)
