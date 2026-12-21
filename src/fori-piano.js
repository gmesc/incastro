import {cutForUnit,cutCenter,cutLabels,modifyCut,applyTemplate,refTemplate,webOf,supportFor,circularCut,workTypes} from './piani.js'
import {mapHTML} from './pianta-piano.js'
import {cmd,grid,note,number,select,toggle,kv,alertText} from './scelte-ui.js'
import {mm,dimsMM} from './ingombri.js'
import {esc} from './shop-dati.js'

export const newCutSelection=()=>({top:0,slot:0,kind:'sink'})
const tag=({top,slot})=>'PT'+(top+1)+'-S'+(slot+1)
export function currentCut(file,pick){
  const top=file.tops[pick.top]
  return {top,c:top.cuts[pick.slot]}
}
export function editCut(state,key,value){
  const {file,ctx,index,cut,articles}=state,{top,c}=currentCut(file,cut)
  const unit=ctx.units[index]
  switch(key){
    case 'chooseTop':cut.top=value;cut.slot=0;break
    case 'chooseCut':cut.slot=value;break
    case 'kindCut':cut.kind=value;break
    case 'addCut':{
      if(top.cuts.length>=32)throw Error('Puoi inserire fino a 32 aperture per piano.')
      const built=unit.q.builtin
      let next=cutForUnit(cut.kind,top,unit,cut.top===0&&!!file.island)
      if(built?.kind===cut.kind&&built.ref&&supportFor(top,next,ctx.units)===unit)next=refTemplate(next,built.ref)
      cut.slot=top.cuts.push(next)-1
      break
    }
    case 'removeCut':
      top.cuts.splice(cut.slot,1)
      cut.slot=Math.max(0,Math.min(cut.slot,top.cuts.length-1))
      break
    case 'centerCut':modifyCut(c,'x',cutCenter(top,unit));break
    case 'productCut':
      if(value!==c.ref?.id)top.cuts[cut.slot]=applyTemplate(c,articles().find(o=>o.id===value))
      break
    case 'baseCut':{
      const ref=supportFor(top,c,ctx.units)?.q.builtin?.ref
      if(ref)top.cuts[cut.slot]=refTemplate(c,ref)
      break
    }
    default:modifyCut(c,key.slice(4),value)
  }
}
export function cutoutEditor({file,index,ctx,cut=newCutSelection(),articles}){
  const {top,c}=currentCut(file,cut),base=c&&supportFor(top,c,ctx.units)
  const plans=file.tops.map((t,i)=>[i,'PT'+(i+1)+' · '+dimsMM(t.w,t.d,t.t)])
  let html=(plans.length>1?select('chooseTop','Piano',cut.top,plans):'')+
    grid(select('kindCut','Nuova apertura',cut.kind,workTypes.map(k=>[k,cutLabels[k]]))+
      cmd('addCut','Aggiungi',top.cuts.length>=32?'disabled':'','plus'))
  if(!c)return html+note('Il piano è intero. Per un foro o uno scasso scegli il tipo e premi Aggiungi. La prima posizione segue il modulo selezionato.')
  const circle=circularCut(c),items=articles().filter(o=>o.raw?.categoria_incastro===c.kind)
  const products=[['','Dima personalizzata'],...items.map(o=>[o.id,o.name])]
  if(c.ref&&!items.some(o=>o.id===c.ref.id))products.push([c.ref.id,c.ref.name+' · dal file'])
  const tpl=products.length>1?select('productCut','Articolo dello Shop',c.ref?.id||'',products):''
  html+=grid(select('chooseCut','Apertura sul piano',cut.slot,top.cuts.map((s,i)=>[i,(i+1)+' · '+cutLabels[s.kind]]))+tpl,tpl?2:1)+
    grid(number('cut.x','Centro da sinistra',c.x)+number('cut.y','Centro dal fronte',c.y)+
      number('cut.w',circle?'Diametro':'Larghezza',c.w)+(circle?'':number('cut.d','Profondità',c.d)+number('cut.r','Raggio interno',c.r)),3)+
    '<div class="backTools">'+cmd('centerCut','Centra su '+ctx.units[index].id)+
      (base?.q.builtin?.kind===c.kind&&base.q.builtin.ref?cmd('baseCut','Dima da '+base.id):'')+
      cmd('removeCut','Rimuovi apertura','','minus')+'</div>'+
    toggle('cut.checked','Ho verificato '+tag(cut)+' sulla dima reale',c.checked)+
    note('Le nuove aperture partono da misure di esempio. Controlla lo spazio sotto il piano e verifica la dima dopo ogni modifica.')
  return html
}
export function cutPlan(ctx,cut){
  const {top}=currentCut(ctx.file,cut)
  return '<div class="cutPlan"><b>PT'+(cut.top+1)+' · '+dimsMM(top.w,top.d,top.t)+'</b>'+
    mapHTML(top,ctx.units,cut.slot)+note('Vista dall’alto. Le linee tratteggiate indicano le basi. Il centro si misura da sinistra e dal fronte.')+'</div>'
}
export function cutStatus(ctx,cut){
  const {top,c}=currentCut(ctx.file,cut)
  if(!c)return ''
  const id=tag(cut),u=supportFor(top,c,ctx.units),issue=ctx.model.fitIssues?.find(s=>s.startsWith(id+' ·'))
  return (issue?alertText(esc(issue)):'')+kv([[id+' · '+cutLabels[c.kind],u?'Sopra '+u.id:'Fuori dalle basi'],
    ['Distanza dal bordo più vicino',mm(webOf(top,c))]])
}
