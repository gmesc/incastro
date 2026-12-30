import {fmt,round} from './misure.js'
import {plinthControl} from './officina.js'
import {baseReference,plinthFields,supportFields,plinthSummary,supportStats} from './rinforzi.js'
import {familyFields,edgeFields} from './progetti-ui.js'
import {familyCaption} from './famiglie.js'
import {isHanging} from './sospensioni.js'
import {isWall} from './cucina.js'
import {esc} from './shop-dati.js'

import {detailPages,detailSVG} from './tavola-dettagli.js'

const wheels=p=>p.details?.find(d=>d.id==='casters')
export const baseName=p=>wheels(p)?'Ruote':p.table?'Piedi':p.volume?'Base':'Zoccolo'
const suspended=(p,k)=>isHanging(p)||k&&isWall(k.type)
export function baseFields(p,ui,k){
  const {section,field,toggle,select,act}=ui
  const key=k?'k.':''
  const module=k?section('Modulo',select('baseModule','Mobile',k.index,k.units.map(u=>[u.index,esc(u.id+' · '+u.q.name)]))+
    (p.family?'':'<p class="note">Le misure valgono per il modulo selezionato. '+(k.mode==='shell'&&!k.locked?'Altezza cassa fissa.':'Altezza totale fissa.')+'</p>')+
    act('toKitchen','Torna alla composizione','kitchen','link')):''
  if(wheels(p))return module+section('Ruote','<p class="note">Quattro gruppi da '+fmt(p.base)+' mm sotto il fondo.</p>'+act(k?'kWheels':'wheelLibrary','Apri libreria ruote','edit','outline'))
  if(p.family){
    const group=p.table?'Sottostruttura':'Forma della base'
    if(k)return module+section(group,act('kEdit','Modifica '+k.id+' nel mobile','edit','outline'))
    return section(group,familyFields(p,ui))+section('Giunzioni',edgeFields(p,ui))
  }
  if(suspended(p,k))return module+section('Sospensione','<p class="note">Il pensile è sospeso. Lo zoccolo è disattivato.</p>')
  if(p.builtin?.kind==='dishwasher')return module+section('Vano libero',field(key+'base','Sotto il frontale',p.base))
  return module+section('Appoggio',toggle(key+'hasBase','Con zoccolo',!!p.base)+
    (k?(k.locked?'<p class="note">Altezza fissata dal piano PT1.</p>':select('k.mode','Mantieni',k.mode,[['shell','Altezza cassa'],['outer','Altezza totale']])):baseReference(p,toggle))+
    (p.base?field(key+'base','Altezza zoccolo',p.base)+plinthControl(p,toggle,key)+plinthFields(p,ui,key):''))+
    (p.base?section('Rinforzi interni',supportFields(p,ui,key))+
      section('Giunzioni',(p.method==='domino'?toggle(key+'baseDomino','DOMINO nello zoccolo',p.baseDomino!==false)+
        (!p.floorSides&&p.baseDomino!==false?toggle(key+'baseToBottom',p.plinth?.rails===1?'Giunta Z1 al fondo':'Giunta Z1 e Z2 al fondo',!!p.baseToBottom):''):'<p class="note">Giunti DOMINO disattivati.</p>')+
        (!p.floorSides&&!p.builtin?act(key?'kEditEdges':'editEdges','Scegli i lati a 45°','edit','link'):''))+
      (k?section('Coprizoccolo',act('kCovers','Regola le fasce comuni','layers','outline')):''):'')
}

// Vista da sotto, con il fronte in basso. I rettangoli derivano dai
// pannelli già calcolati e non da un secondo modello dello zoccolo.
function plan(p,m,parts,active=''){
  const setting=o=>{
    if(p.family)return ''
    if(o.support)return p.supports?.mode==='manual'?'supports.centers':'supports.mode'
    if(o.innerRail)return 'plinth.rails'
    if(o.role!=='base'||p.plinth?.mode==='flush'&&o.id!=='Z2')return 'base'
    return o.id==='Z2'&&p.plinth?.mode==='flush'?'plinth.flushRear':
      ({Z1:'plinth.front',Z2:'plinth.rear',Z3:'plinth.left',Z4:'plinth.right'}[o.id]||'base')
  }
  const d=p.family?p.d:m.D,s=Math.min(680/p.w,265/d),w=p.w*s,h=d*s
  const x=(760-w)/2,y=34
  const rect=(o)=>{
    const a=round(o.size[0]*s),b=round(o.size[2]*s)
    const u=round(x+o.xyz[0]*s),v=round(y+(d+o.xyz[2])*s)
    const c=o.support?'#13979c':o.innerRail?'#1281b3':'#b88a55'
    const label=Math.max(a,b)>o.id.length*8+6&&Math.min(a,b)>11?
      '<text transform="translate('+round(u+a/2)+' '+round(v+b/2)+') rotate('+(b>a?-90:0)+')" dy="4" font-size="12" fill="white">'+o.id+'</text>':''
    const key=setting(o),hit=active==='base'||active==='hasBase'||active==='keepHeight'||active===key&&key||
      active.startsWith('supports.')&&o.support||active==='plinth.rails'&&o.innerRail
    const action=key?' data-base-edit="'+key+'" data-direct-edit role="button" tabindex="0" aria-label="Regola '+esc(o.name)+'"':''
    return '<g data-base-piece="'+o.id+'"'+action+(hit?' class="base-hit"':'')+'><title>'+o.id+' · '+esc(o.name)+'</title><rect x="'+u+'" y="'+v+'" width="'+a+'" height="'+b+'" fill="'+c+'" stroke="#644f3f" stroke-width=".7"/>'+label+'</g>'
  }
  return '<svg role="img" viewBox="0 0 760 '+round(h+78)+'" aria-label="Pianta degli appoggi con fronte in basso" text-anchor="middle" font-size="14" fill="#365264">'+
    '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="#f4f7f9" stroke="#91a3ae" stroke-dasharray="5 3"/>'+
    '<text x="380" y="21">'+fmt(p.w)+' mm</text><text transform="translate('+(x-14)+' '+(y+h/2)+') rotate(-90)">'+fmt(d)+' mm</text>'+
    parts.map(rect).join('')+'<text x="380" y="'+(h+60)+'">Fronte</text></svg>'
}

function baseElevation(p,active){
  const h=round(p.base*.16),y=85-h
  return '<svg class="base-height" role="button" aria-label="Regola altezza zoccolo" tabindex="0" data-base-edit="base" data-direct-edit viewBox="0 0 250 104">'+
    '<path d="M8 85H239" stroke="#68879a" stroke-width="1"/>'+
    '<rect x="17" y="'+(y-12)+'" width="113" height="12" rx="1" fill="#dad0ba" stroke="#a9916c"/>'+
    '<rect x="27" y="'+y+'" width="95" height="'+h+'" fill="'+(active?'#60c8fb':'#e0c49c')+'" stroke="'+(active?'#006ba6':'#9f7647')+'"/>'+
    '<path d="M144 '+y+'V85M135 '+y+'h18M135 85h18" stroke="#0074ad" stroke-width="1.5"/>'+
    '<text x="159" y="'+(87-h/2)+'" font-size="15" font-weight="600" fill="#005e8c">'+fmt(p.base)+' mm</text></svg>'
}

export function basePage(p,m,ui,k,feedback={}){
  const {act,heading,table,multi,cell,warn,dims}=ui
  const name=baseName(p),family=p.family
  if(wheels(p)){
    const o=m.parts.find(o=>o.id==='B1')
    return heading(name,esc(p.name)+' · appoggio su quattro ruote')+(m.detailIssue?warn(esc(m.detailIssue)):
      detailPages(o).filter(d=>d.op.variant==='casters').map(d=>'<div class="card">'+detailSVG(o,d)+'</div>').join(''))
  }
  const list=m.parts.filter(o=>p.table?['leg','foot','apron'].includes(o.role):
    p.volume?o.role==='bottom'||o.xyz[1]===0:o.role==='base'||p.base&&p.floorSides&&o.role==='side')
  const ids=new Set(list.map(o=>o.id))
  const joints=m.joints.filter(o=>ids.has(o.edge)||ids.has(o.face))
  const count=joints.reduce((n,j)=>n+j.marks.length,0)
  const context=k?esc(k.id+' · '+k.q.name):esc(p.name)
  const summary=family?familyCaption(p):suspended(p,k)?'Pensile sospeso. Nessuno zoccolo da tagliare.':
    p.builtin?.kind==='dishwasher'?'Vano libero. La quota sotto il frontale non genera uno zoccolo.':
    p.base?plinthSummary(p):'Senza zoccolo. Attiva «Con zoccolo» nelle impostazioni per aggiungerlo.'
  const supports=family?null:supportStats(p,m)
  const head=heading(name,context+' · '+list.length+' pezzi · '+count+' DOMINO')
  const shown=p.table?list.filter(o=>o.role!=='apron'):list
  const caption=supports?'Luce libera massima tra i traversi · '+fmt(supports.maxGap)+' mm.':''
  const diagram='<div class="card basePlan">'+(list.length?plan(p,m,shown,feedback.key):'')+
    '<div><h2>'+(family?'Appoggi':'Pianta dello zoccolo')+'</h2>'+
    (!family&&p.base&&!p.builtin?baseElevation(p,feedback.key==='base'):'')+
    (feedback.text?'<p role="status" class="base-info" data-kind="'+(feedback.error?'error':'')+'">'+esc(feedback.text)+'</p>':'')+
    '<p>'+summary+'</p>'+
    (supports?'<p>'+caption+'</p>':'')+(k?'':act('guided','Montaggio guidato','cube','outline'))+'</div></div>'
  const notices=[...m.issues,...m.alerts].map(s=>warn(esc(s))).join('')
  const pieces=list.length?'<div class="baseTable">'+table(['Pezzo','Componente','A × B × sp. · mm','Da sinistra','Dal fronte','DOMINO'],multi(list,o=>{
    const n=joints.filter(j=>j.edge===o.id||j.face===o.id).reduce((sum,j)=>sum+j.marks.length,0)
    return '<tr>'+cell(k?o.id:act('drawing',o.id,'ruler','link','data-id="'+o.id+'" title="Tavola di '+o.id+'"'))+cell(esc(o.name))+
      cell(dims(o.a,o.b,o.t))+cell(fmt(o.xyz[0])+' mm')+cell(fmt(round(-o.xyz[2]-o.size[2]))+' mm')+cell(n||'—')+'</tr>'
  }))+'</div><p class="note">Quote dai bordi esterni della cassa al bordo più vicino del pezzo. Ogni DOMINO è contato su entrambi i pezzi interessati.</p>':''
  return head+diagram+notices+pieces
}
