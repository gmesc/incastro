import {esc} from './shop-dati.js'
import {fmt} from './misure.js'
import {readNum} from './quoteprofilo.js'
import {titleOf} from './pdfquote.js'
import {checkedProfile} from './catalogo.js'
import {distinctHoles} from './dime-ferramenta.js'

const labels={
  'h.angle':'Apertura di progetto (°)','h.envelope':'Ingombro verticale','h.plateShift':'Scarto verticale basetta',
  'r.axis':'Asse dal basso','r.travel':'Corsa','c.axis':'Asse sotto il fondo',
  'r.caseN':'N. fori sul fianco','r.boxN':'N. fori sulla sponda','c.clipN':'N. prefori per clip',
  'r.gap':'Gioco per lato','c.gap':'Gioco per lato','c.railH':'Altezza binario',
  'c.railW':'Larghezza binario','c.railOffset':'Rientro binario',
  'r.caseHoles':'Centri sul fianco','r.boxHoles':'Centri sulla sponda',
  'h.fixHoles':'Centri viti tazza','h.plateHoles':'Centri basetta','c.clipHoles':'Centri clip',
  'a.railHoles':'Centri sul binario','a.plateHoles':'Centri attaccaglia',
  'c.clipDepth':'Profondità preforo clip','c.hookDepth':'Profondità per il gancio',
  'r.caseDepth':'Profondità sul fianco','r.boxDepth':'Profondità sulla sponda',
  'c.clipD':'Ø preforo clip','r.caseD':'Ø sul fianco','r.boxD':'Ø sulla sponda',
  'h.plateD':'Ø basetta','h.fixD':'Ø vite tazza','h.cup':'Ø tazza','h.rim':'Distanza dal bordo alla tazza',
  'h.plateSetback':'Asse basetta dal retro anta','h.plateDepth':'Profondità basetta',
  'h.fixDepth':'Profondità viti tazza','h.cupDepth':'Profondità tazza'
}
export function fieldTitle(p,k){
  const h=p.type==='hinge',rail=p.type==='rail'
  const spec={
    maxKg:(h?'Portata per anta':rail?'Portata':'Portata per coppia')+' (kg)',
    maxOpen:h?'Apertura massima (°)':'Corsa massima',ratedCount:'N. cerniere per portata',
    mount:'Posa prevista',minReveal:'Fuga frontale minima',insetShift:'Correzione a filo',plateFront:'Ingombro verso l’anta'
  }
  const target=h?'anta':p.type==='hanger'?'fianco':'sponda'
  for(const [prefix,txt] of [['min','min.'],['max','max.']]){
    spec[prefix+'T']='Spessore '+target+' '+txt
    spec[prefix+'Width']=(rail?'Lunghezza':h?'Larghezza anta':'Larghezza cassa')+' '+txt
    spec[prefix+'Gap']=(h?'Fuga':'Gioco per lato')+' '+txt
  }
  return labels[k]||spec[k.split('.')[1]]||titleOf[k]||k
}

const limits='minT maxT minWidth maxWidth minGap maxGap maxKg ratedCount maxOpen'
const sets={
  hinge:[
    ['Tazza e viti','h.cup h.cupDepth h.rim h.angle h.envelope h.fixPitch h.fixOffset h.fixD h.fixDepth h.fixHoles'],
    ['Basetta e posa','h.plateSetback h.platePitch h.plateShift h.plateD h.plateDepth mount insetShift plateFront h.plateHoles']
  ],
  guide:[
    ['Guida e posa','r.length r.setback r.travel r.gap r.axis r.railH c.gap c.axis c.rise c.railW c.railH c.railOffset mount minReveal'],
    ['Fori e clip','r.caseD r.caseDepth r.caseN r.caseHoles r.boxD r.boxDepth r.boxN r.boxHoles c.clipD c.clipDepth c.clipN c.clipHoles'],
    ['Retro del cassetto','c.hookX c.hookY c.hookD c.hookDepth c.notchOffset c.notchW c.notchH']
  ],
  hanger:[
    ['Fori sul fianco','a.plateURear a.plateV a.platePitch a.plateD a.plateDepth a.plateHoles'],
    ['Scasso su S1','a.cutSide a.cutTop a.cutW a.cutH']
  ],
  rail:[['Binario','a.railHeight a.railDepth a.railTop a.railD a.railHoles']]
}
export function fieldGroups(p){
  return [...sets[p.type],['Limiti e portata',limits]].map(([title,keys])=>[title,
    keys.split(' ').filter(k=>Object.hasOwn(p.values,k)||Object.hasOwn(p.spec,k)).map(k=>k.includes('.')?k:p.type+'.'+k)
  ]).filter(([,keys])=>keys.length)
}

function field(p,k){
  const name=fieldTitle(p,k),v=p.values[k]??p.spec[k.split('.')[1]]
  if(k.endsWith('.mount'))return '<label>'+name+'<select name="'+k+'" data-technical>'+
    [['','Da verificare'],['overlay','Sovrapposta'],['inset','A filo']].map(([a,title])=>
      '<option value="'+a+'"'+(v===a?' selected':'')+'>'+title+'</option>').join('')+'</select></label>'
  const holes=k.endsWith('Holes')
  return '<label'+(holes?' class="fitLong"':'')+'>'+name+
    '<input data-technical name="'+k+'" type="text" '+(holes?'maxlength="500" placeholder="Automatici"':'inputmode="decimal"')+
    ' value="'+esc(typeof v==='number'?fmt(v):v)+'"></label>'
}

export function technicalForm(p,index=0){
  const list=fieldGroups(p),group=Math.min(index,list.length-1)
  return '<div class="fitGroups" role="group" aria-label="Specifiche tecniche">'+list.map(([name],i)=>
    '<button type="button" data-fit-group="'+i+'" aria-pressed="'+(i===group)+'">'+name+'</button>').join('')+
    '</div><div class="fitSpecs">'+list.map(([title,keys],i)=>{
      const hint=title==='Limiti e portata'?'Indica i limiti dichiarati dal produttore. Lascia 0 quando la scheda non indica il valore.':
        keys.some(k=>k.endsWith('Holes'))?'Ogni coppia X/Y indica un foro in mm. Separa i centri con spazi. Per il disegno e i riferimenti degli assi apri Dima e ricalco.':
        title==='Scasso su S1'?'Scasso passante specchiato sui due lati della schiena. Azzera sia larghezza sia altezza se non occorre.':
        title==='Retro del cassetto'?'Il gancio e lo scasso partono dall’angolo inferiore del retro. Il modello specchia la lavorazione sul lato opposto.':
        'Lunghezza e corsa a 0 seguono la profondità del cassetto. Controlla gli ingombri con le quote del produttore.'
      return '<div data-spec-group="'+i+'"'+(i===group?'':' hidden')+'><div class="fitGrid">'+keys.map(k=>field(p,k)).join('')+
        '</div><p>'+hint+' Quote in mm salvo dove indicato.</p></div>'
    }).join('')+'</div>'
}

// Le misure per la generazione automatica restano memorizzate ma non
// possono confondersi con l’interasse effettivo di una serie manuale.
export function lockAutomatic(form){
  for(const [series,keys] of Object.entries({'h.fix':['Pitch','Offset'],'h.plate':['Pitch'],'a.plate':['Pitch','URear','V'],
    'r.case':['N'],'r.box':['N'],'c.clip':['N']})){
    const points=form.elements.namedItem(series+'Holes')
    if(!points)continue
    const active=!!points.value.trim()
    for(const k of keys){
      const n=form.elements.namedItem(series+k)
      n.disabled=active
      n.closest('label').hidden=active
    }
    const holder=points.parentElement.querySelector('small')
    if(!holder)points.insertAdjacentHTML('afterend','<small>Centri manuali attivi. Svuota il campo per ripristinare lo schema automatico.</small>')
    points.parentElement.querySelector('small').hidden=!active
  }
}

export function readTechnical(form,profile){
  const next=structuredClone(profile)
  for(const field of form.querySelectorAll('[data-technical]')){
    const k=field.name,s=field.value.trim(),spec=k.split('.')[1]
    if(!k.endsWith('Holes')&&!k.endsWith('.mount')&&!Number.isFinite(readNum(s)))
      throw Error('Completa il campo «'+fieldTitle(profile,k)+'».')
    if(Object.hasOwn(next.values,k))next.values[k]=s
    else next.spec[spec]=k.endsWith('.mount')?s:readNum(s)
  }
  return distinctHoles(checkedProfile(next))
}
