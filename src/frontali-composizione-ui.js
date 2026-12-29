import {spotLink} from './avvisi-modello.js'
import {insideControls} from './interni-ui.js'
import {frontType,doorCount} from './frontali-composizione.js'
import {drawerElevation} from './prospetto-frontali.js'
import {design} from './mobile.js'
import {handOptions,zoneAt,doorHand,spaceBounds,zoneName} from './spazi.js'
import {bayTitle} from './struttura.js'
import {drawerLimit,spaceChoices} from './scelta-spazi.js'
import {gripOptions,gripChoice} from './scelta-maniglie.js'
import {frontPart} from './ferramenta.js'
import {colourOf} from './finiture.js'
import {fmt} from './misure.js'
import {frontPlan} from './posa.js'
import {esc} from './shop-dati.js'

const kinds=[
  ['open','Aperto','<path stroke-dasharray="3 3" d="M7 6h18v16H7z"/>'],
  ['single','Anta','<path d="M7 6h18v16H7zM21 13v3"/>'],
  ['double','Due ante','<path d="M7 6h18v16H7zM16 6v16M13 13v3m6-3v3"/>'],
  ['drawers','Cassetti','<path d="M7 6h18v16H7zM7 14h18m-11-4h4m-4 8h4"/>']
]
function choices(act,type){
  return '<div class="km-kinds" role="group" aria-label="Tipo di frontale">'+kinds.map(([key,title,path])=>
    act('kFrontType','<svg aria-hidden="true" viewBox="0 0 32 28" stroke="currentColor" fill="none" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">'+path+'</svg>'+title,
      null,'','data-kind="'+key+'" aria-pressed="'+(key===type)+'"')).join('')+'</div>'
}

function sideView(model,i,j){
  return drawerElevation(model,model.drawers.filter(d=>d.bay===i&&d.space===j))
}

// Durante la digitazione aggiorna soltanto il disegno. La conferma
// della quota nel modello rimane una sola operazione annullabile.
export function previewSide(q,i,j,height){
  const view=document.querySelector('#settings [data-drawer-elevation]')
  if(!view||!q.bays[i]?.drawers)return
  const draft=structuredClone(q)
  draft.bays[i].drawers.height=height
  delete draft.bays[i].sideHeights
  try{view.innerHTML=sideView(design(draft),i,j)}
  catch(e){view.textContent=e.message}
}

export function frontInspector(ui,file,result,active,i,j){
  const {act,field,select}=ui
  const {q,model,id}=result.units[active]
  const controls=select('k.module','Modulo',active,result.units.map(u=>[u.index,esc(u.id+' · '+u.q.name)]))
  const doors=doorCount(file)
  const remove=doors?act('kClearDoors','Rimuovi tutte le ante ('+doors+')',null,'link km-clear'):''
  const b=q.bays[i],z=zoneAt(b,j),type=frontType(z)
  const {width,ys}=model.openings[i]
  const {low,high}=spaceBounds(q,ys,j,j,i)
  const pickBay=select('k.bay','Vano',i,q.bays.map((v,k)=>[k,bayTitle(q,k)+' · '+zoneName(zoneAt(v,0))]))
  const space=b.n?select('k.spaceIndex','Spazio',j,spaceChoices(q,i,false)):''
  const leaf=model.parts.find(o=>frontPart(o)&&o.bay===i&&o.space===(z?.first??j))
  let options=''
  if(z?.doors===1)options+=select('k.front.hand','Cerniere',doorHand(b,z),handOptions)
  if(z?.count){
    const limit=Math.max(z.count,drawerLimit(q,i,j))
    options+=select('k.front.count','Numero di cassetti',z.count,Array.from({length:limit},(_,n)=>[n+1,n+1]))
    options+=field('k.front.sideH','Altezza sponde',b.drawers.height)+
      '<p>0 per l’altezza automatica. Vale per i cassetti del vano.</p>'+
      '<div data-drawer-elevation aria-live="polite">'+sideView(model,i,z.first)+'</div>'
  }
  if(leaf&&['betulla','mdf'].includes(leaf.mat||q.mat)){
    const colour=colourOf(leaf,q)
    options+='<label class="line"><span>Colore frontale</span><span class="km-colour">'+colour.toUpperCase()+
      '<input type="color" aria-label="Colore frontale" value="'+colour+'" data-field="k.front.colour"></span></label>'
  }
  const fit=frontPlan(q,b)
  const flush=leaf&&(z?.count?fit.drawer:fit.door)
  if(flush){
    const gap=(key,label,value)=>field('k.front.'+key,label,value)
    options+='<details class="km-gaps"><summary>Fughe del vano</summary>'+
      gap('topGap','Sopra',fit.top)+gap('bottomGap','Sotto',fit.bottom)+
      (z.doors?gap('hingeGap','Lato cerniere',fit.hinge):'')+
      (z.doors===2?'':gap('sideGap',z.count?'Ai lati':'Lato libero',fit.side))+
      (z.doors===2||z.count>1?gap('between','Tra i frontali',fit.between):'')+
      '<p>Inserisci 0 per usare la fuga del modulo ('+fmt(q.gap)+' mm).</p></details>'
  }
  const frontSettings=leaf?'<div class="km-group"><h3>Frontali del modulo '+id+'</h3>'+
    act('kHandleGroups','Posiziona maniglie e prese…','edit','outline hw-launch')+
    select('k.front.grip','Presa di base',gripChoice(q),gripOptions(q))+
    (z?.doors?act('kOpening','Apertura a pressione…','doors','outline hw-launch'):'')+
    (q.recess?act('kGrips','Regola presa fresata','edit','link'):'')+
    field('k.front.thickness',z?.count?'Spessore frontali':'Spessore ante',z?.count?q.drawerFrontT||q.frontT||q.t:q.frontT||q.t)+
    (flush?'':field('k.front.gap','Fuga',q.gap))+'</div>':''
  const issue=model.recessIssues?.[0]||model.hardwareIssues?.[0]||leaf?.recessNote||model.hardwareWarnings?.[0]
  return '<div class="km-panel"><div class="km-group">'+controls+pickBay+space+
    '<p class="km-measure">Luce netta · '+fmt(width)+' × '+fmt(high-low)+' mm</p></div>'+
    '<div class="km-group"><h3>Frontale del vano</h3>'+choices(act,type)+
    (z?.last>z?.first?'<p>La modifica interessa questo spazio e divide l’anta continua.</p>':'')+options+
    act('kHardware','Posa e ferramenta','edit','outline','data-bay="'+i+'" data-space="'+j+'"')+
    (issue?ui.warn(String(issue).replaceAll('&','&amp;').replaceAll('<','&lt;')):'')+spotLink(model,active)+'</div>'+
    '<div class="km-group km-inside">'+insideControls(ui,q,model,i,j,true)+'</div>'+frontSettings+'<div class="km-group">'+act('kModuleStructure','Modifica struttura','edit','outline')+remove+'</div></div>'
}
