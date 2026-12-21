import {frontPlan,poseName} from './posa.js'
import {fmt,massOf} from './misure.js'

// Le soglie sono dichiarazioni del profilo. Zero significa dato non
// disponibile. Il carico aggiuntivo appartiene al vano e non al catalogo.
export const wallType=type=>type==='hanger'||type==='rail'
export const specDefaults=type=>wallType(type)?{
  maker:'',code:'',name:'',price:0,maxKg:0,...(type==='hanger'?{minT:0,maxT:0}:{minWidth:0,maxWidth:0})
}:({
  maker:'',code:'',name:'',price:0,minT:0,maxT:0,minGap:0,maxGap:0,minWidth:0,maxWidth:0,
  maxKg:0,maxOpen:0,mount:'',...(type==='hinge'?{ratedCount:0,insetShift:0,plateFront:0}:{minReveal:0})
})
export const specText=value=>typeof value==='string'&&value.length<=70&&!/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(value)
export function checkSpec(profile,type,range){
  if(profile.extraKg!==undefined)range(profile.extraKg,0,2000,'Peso aggiuntivo',.01,'kg')
  const s=profile.spec
  if(s===undefined)return
  if(!s||typeof s!=='object'||Array.isArray(s))throw Error('Scheda ferramenta non valida.')
  for(const [k,val] of Object.entries(specDefaults(type))){
    if(['mount','insetShift','plateFront','minReveal'].includes(k)&&s[k]===undefined)continue
    if(k==='mount'){
      if(!['','inset','overlay'].includes(s[k]))throw Error('Posa del profilo non valida.')
    }else if(k==='insetShift')range(s[k],-100,100,'Correzione basetta a filo',.01)
    else if(k==='plateFront')range(s[k],0,250,'Ingombro basetta verso l’anta',.01)
    else if(k==='minReveal')range(s[k],0,50,'Fuga minima frontale',.01)
    else if(typeof val==='string'){
      if(!specText(s[k]))throw Error('Nome, produttore e codice ammettono fino a 70 caratteri ciascuno.')
    }else if(k==='price')range(s[k],0,100000,'Prezzo ferramenta',.01,'CHF')
    else if(k==='ratedCount')range(s[k],0,10,'Cerniere per portata',1)
    else if(k==='maxKg')range(s[k],0,2000,'Portata',.01,'kg')
    else if(k==='maxOpen'&&type==='hinge')range(s[k],0,180,'Apertura massima',.01,'°')
    else range(s[k],0,type==='rail'?6000:5000,'Limite del profilo',.01)
  }
  for(const key of ['T','Width','Gap'])if(s['max'+key]&&s['min'+key]>s['max'+key])
    throw Error('Limiti della ferramenta invertiti. Controlla i minimi e i massimi.')
}

export function checkCompatibility(p,m,drawers){
  const checks=[]
  for(const [bay,b] of p.bays.entries()){
    for(const type of ['guide','hinge']){
      const hinge=type==='hinge',profile=hinge?b.hinge:b.drawers
      if(!profile||hinge&&!b.doors)continue
      const units=hinge?m.parts.filter(o=>o.bay===bay&&o.role==='door'):drawers.filter(o=>o.bay===bay)
      if(!units.length)continue
      const s=profile.spec||specDefaults(type)
      const add=(title,value,limit,ok,placement=false)=>checks.push({bay,type,title,value,limit,placement,state:ok==null?'unknown':ok?'ok':'warn'})
      const between=(title,n,min,max,unit=' mm')=>{
        const bounds=[min?'min '+fmt(min):'',max?'max '+fmt(max):''].filter(Boolean).join(' · ')
        add(title,fmt(n)+unit,bounds?bounds+unit:'Limiti mancanti',min||max?(!min||n>=min)&&(!max||n<=max):null)
      }
      const f=frontPlan(p,b),internal=hinge?f.door:f.drawer,fit=internal?'inset':'overlay'
      if(internal||s.mount)add('Posa',poseName(fit),s.mount?'Profilo per posa '+poseName(s.mount).toLowerCase():'Verifica la ferramenta per posa a filo',s.mount?s.mount===fit:null,true)
      if(!hinge&&internal)between('Fuga laterale frontale',f.side,s.minReveal,0)
      const th=hinge?units[0].t:profile.sideT,width=hinge?units[0].size[0]:units[0].boxW
      between(hinge?'Spessore anta':'Spessore sponda',th,s.minT,s.maxT)
      const widths=hinge?[...new Set(units.map(o=>o.size[0]))]:[width]
      for(const w of widths)between(hinge?'Larghezza anta':'Larghezza cassa',w,s.minWidth,s.maxWidth)
      between(hinge?'Fuga':'Gioco laterale',hinge?(internal?f.hinge:p.gap):(profile.concealed||profile).gap,s.minGap,s.maxGap)
      between(hinge?'Apertura':'Corsa prevista',hinge?profile.angle:units[0].travel,0,s.maxOpen,hinge?'°':' mm')
      const masses=units.map(q=>hinge?massOf(q,p.load):m.parts.reduce((sum,o)=>sum+(o.drawer===q.code?massOf(o,p.load):0),0))
      const kg=Math.max(...masses)+(profile.extraKg||0)
      const match=!hinge||s.ratedCount===profile.count
      const label=hinge?'Portata per anta':'Portata per coppia'
      add(label,fmt(Math.ceil(kg*100)/100)+' kg stimati',!s.maxKg?'Portata mancante':!match?
        (s.ratedCount?'Dato per '+s.ratedCount+' cerniere':'Indica il numero di cerniere'):'max '+fmt(s.maxKg)+' kg',
        !s.maxKg||!match?null:kg<=s.maxKg)
      if(hinge&&s.ratedCount&&s.maxKg)add('Cerniere per anta',String(profile.count),'Scheda per '+s.ratedCount,match)
    }
  }
  if(m.mount?.mode==='rail')for(const type of ['hanger','rail']){
    const s=m.mount[type+'Spec']
    if(!s)continue
    const plate=type==='hanger',key=plate?'T':'Width',n=plate?p.t:m.mount.span
    const lo=s['min'+key],hi=s['max'+key]
    const limit=[lo?'min '+fmt(lo):'',hi?'max '+fmt(hi):''].filter(Boolean).join(' · ')
    checks.push({type,bay:null,title:plate?'Spessore fianco':'Lunghezza binario',value:fmt(n)+' mm',
      limit:limit?limit+' mm':'Limiti mancanti',state:!limit?'unknown':lo&&n<lo||hi&&n>hi?'warn':'ok'})
  }
  return checks
}
export const checkNote=q=>(wallType(q.type)?q.type==='hanger'?'Attaccaglie':'Binario pensile':'Vano '+(q.bay+1)+' · '+(q.type==='guide'?'Guide':'Cerniere'))+' · '+q.title+' '+q.value+' ('+q.limit+').'
