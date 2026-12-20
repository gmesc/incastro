import {catalog,xlCatalog} from './domino.js'
// Ipotesi di preventivo, sostituibili con prezzi e tempi di laboratorio.
// I valori non sono specifiche degli utensili né quotazioni dei materiali.
export const exampleRates=()=>({
  ...Object.fromEntries([...catalog,...xlCatalog].map(o=>['price'+o.key,0])),cutter:3,
  priority:'balance',fits:true,backs:true,saws:true,thickness:true,split:false,
  altT:23,backT:6,bodyPrice:90,altPrice:110,backPrice:30,dowelPrice:.16,backFix:4,extras:0,
  otherPrice:60,hingePrice:4,slidePrice:20,drill:.5,notch:3,
  rate:25,setup:5,tsc:2,dewalt:1.3,csc:1.3,mortise:.6,channel:4,fitBack:8,
  sanding:1.5,assembly:2,offcut:100,rail:0,fence:825,benchMax:1200,cross:0,transfer:1
})
export function checkRates(r){
  if(!r||typeof r!=='object'||Array.isArray(r)||!['balance','stiff','cost','waste','easy'].includes(r.priority))
    throw Error('Controlla i dati dell’assistente.')
  const sample=exampleRates()
  for(const [k,example] of Object.entries(sample)){
    if(typeof example==='boolean'&&typeof r[k]!=='boolean')throw Error('Opzioni di confronto non valide.')
    if(typeof example!=='number')continue
    const v=r[k]
    const [lo,hi,step,label]={
      altT:[8,50,.1,'Spessore alternativo'],backT:[.5,40,.1,'Schiena proposta'],offcut:[0,4000,.1,'Lato minimo del recupero'],
      rail:[0,10000,.1,'Lunghezza utile di taglio'],fence:[1,825,.1,'Limite della guida'],
      benchMax:[1,8000,.1,'Sezione da passare al banco'],
      cross:[0,8000,.1,'Corsa trasversale verificata'],
      dowelPrice:[0,100,.001,'Costo del tassello']
    }[k]||(k.startsWith('price')?[0,100,.001,'Costo del tassello']:[0,100000,.01,'Prezzi e tempi'])
    if(!Number.isFinite(v)||v<lo||v>hi||Math.abs(v/step-Math.round(v/step))>1e-6)
      throw Error(label+' da '+lo+' a '+hi+', passo '+String(step).replace('.',',')+'.')
  }
}
