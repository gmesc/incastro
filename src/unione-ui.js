// Sezione «Unire i moduli» del percorso e le tre finestre di conferma.
import {moduleCode,isWall} from './cucina.js'
import {fmt,widthsOf} from './mobile.js'
import {esc} from './shop-dati.js'
import {icon} from './icons.js'
import {note,formatCount} from './scelte-ui.js'
import {axon} from './viste-composizione.js'
import {neighbours} from './fusione.js'
import {modulePositions} from './composizione.js'
import {supportedWall,contacts} from './struttura-comune.js'
import {pairs,stateOf,stateText,pairName,sharePlan,fusePlan,integratePlan,shareGroups} from './unione.js'
import {toolDialog,button,bar,notice,table,applyButton,check} from './strumenti-ui.js'

export const shareName='Fianco in comune',fuseName='Una cassa sola'
const act=(key,label,symbol,attr='')=>'<button type="button" class="decisionCmd" data-act="'+key+'" '+attr+'>'+(symbol?icon(symbol,16):'')+esc(label)+'</button>'
const row=(...list)=>list.some(Boolean)?'<div class="puActions">'+list.filter(Boolean).join('')+'</div>':''
const both=c=>moduleCode(c.a)+' e '+moduleCode(c.b)
const upper=text=>text[0].toUpperCase()+text.slice(1)
// Una riga di stato per unione: chi è pronta ha il comando, chi si adegua
// offre «Uniforma a», le altre dicono perché no.
function line(name,list,c,ready,uniform){
  const state=stateOf(list)
  return '<div class="puOp" data-state="'+state+'"><p><b>'+name+'</b> · '+esc(stateText(list))+(state==='manual'?'. Da sistemare a mano':'')+'</p>'+
    row(state==='ready'?ready:'',...(state==='fix'?[c.a,c.b].map(uniform):[]))+'</div>'
}
// Le scelte per giunto che dopo l'unione non valgono più si dicono prima della conferma.
function jointsToCheck(r){
  const list=r.model.connectors?.missing||[]
  return list.length?notice(formatCount(list.length,'giunto da verificare','giunti da verificare')+'. '+list[0].reason,true):''
}
export function sharing({file}){
  const units=modulePositions(file,isWall)
  const integrate=u=>act('kIntegrate','Integra '+moduleCode(u.index)+' senza sospensione','joint','data-unit="'+u.index+'"')
  const undo=note('Per separare i moduli dopo un’unione usa Annulla.')
  if(file.sharedPanels)return note('I moduli a contatto hanno il <b>fianco in comune</b>: ogni pannello comune si conta una volta.')+
    row(...units.filter(u=>supportedWall(units,u)).map(integrate))+undo
  const list=pairs(file),intro=note('<b>'+shareName+'</b>: i moduli restano distinti e condividono il pannello a contatto. <b>'+fuseName+'</b>: due moduli diventano uno, con un divisorio.')
  if(!list.length)return intro+note('Nessun modulo si tocca. Per unirli avvicina due moduli e porta a zero lo spazio tra loro.')+
    '<div class="puActions"><button type="button" class="decisionCmd" data-go="ingombro" data-step="posizione">'+icon('move',16)+'Posizione nella composizione</button></div>'
  const stuck=list.filter(c=>['no','manual'].includes(stateOf(c.share)))
  return intro+
    (stuck.length?note('<b>'+shareName+'</b> vale per tutti i contatti insieme e oggi non si può: '+esc(stuck.map(c=>pairName(c)+' '+stateText(c.share)).join('; '))+'. Stacca o togli quei moduli, oppure usa «'+fuseName+'» sulle coppie pronte.'):
      row(act('kUnify',shareName+' su tutti i contatti','layers')))+
    '<ul class="puPairs">'+list.map(c=>{
      const who=', '+both(c)
      return '<li data-pair="'+c.a+','+c.b+'"><h4>'+pairName(c)+'<small>'+(c.kind==='stack'?'uno sopra l’altro':'affiancati')+'</small></h4>'+
        line(shareName,c.share,c,'',
          i=>stuck.length?'':act('kUnify','Uniforma a '+moduleCode(i),'','data-ref="'+i+'" aria-label="Uniforma a '+moduleCode(i)+' e metti il fianco in comune'+who+'"'))+
        (c.kind==='side'?line(fuseName,c.fuse,c,act('kJoin',fuseName,'joint','data-unit="'+c.a+'" data-other="'+c.b+'" aria-label="'+fuseName+who+'"'),
          i=>act('kJoin','Uniforma a '+moduleCode(i),'','data-unit="'+c.a+'" data-other="'+c.b+'" data-ref="'+i+'" aria-label="Uniforma a '+moduleCode(i)+' e unisci in una cassa sola'+who+'"')):'')+
        (c.integrate===null?'':c.integrate?row(integrate(units[c.b])):'<div class="puOp" data-state="no"><p><b>Integra senza sospensione</b> · serve un appoggio sotto tutto '+moduleCode(c.b)+', con la stessa profondità</p></div>')+'</li>'
    }).join('')+'</ul>'+undo
}
// Il titolo del passo si scrive a ogni disegno, anche a sezione chiusa: conta i
// contatti senza le prove a secco di pairs(), che servono solo a sezione aperta.
export const sharingValue=(file,ctx)=>file.sharedPanels?shareName+' · '+formatCount(ctx.shared?.length||0,'pannello comune','pannelli comuni'):
  (n=>n?formatCount(n,'contatto','contatti'):'Nessun contatto')(contacts(file).length)

const dims=(...a)=>a.map(fmt).join(' × ')+' mm'
const cancel=()=>button('cancel','Annulla')
const choose=(key,label,value,items)=>'<label>'+esc(label)+'<select name="'+key+'">'+items.map(([k,v,off])=>'<option value="'+k+'"'+(String(k)===String(value)?' selected':'')+(off?' disabled':'')+'>'+esc(v)+'</option>').join('')+'</select></label>'
const sides=(before,after,unit)=>'<div class="im-pair"><div>'+axon(before)+'<b>Prima · '+before.model.parts.length+' '+unit+'</b></div><div>'+axon(after)+'<b>Dopo · '+after.model.parts.length+' '+unit+'</b></div></div>'
const changed=list=>list.length?'<div class="ix-changes"><h3>Che cosa cambia</h3><dl>'+list.map(o=>'<div><dt>'+esc(o.id)+'</dt><dd>'+o.lines.map(esc).join('<br>')+'</dd></div>').join('')+'</dl></div>':''
const warnings=r=>r.conflicts.map(q=>notice(q,true)).join('')+
  (r.layout.unplaced.length?notice('Pezzi fuori formato · '+r.layout.unplaced.join(', ')+'. Rivedi misure o foglio.',true):'')+
  r.model.fitIssues.map(q=>notice(q,true)).join('')
// L'anteprima ricalcola davvero. Se non riesce, la conferma si spegne e resta il motivo.
function live(form,build){
  const confirm=form.querySelector('button[type=submit]'),box=form.querySelector('[data-preview]')
  let plan=null
  try{const made=build();plan=made.plan;box.innerHTML=made.html}
  catch(e){box.innerHTML=notice(upper(e.message),true)}
  if(confirm){
    confirm.disabled=!plan
    confirm.title=plan?'':'Non si può confermare: leggi il motivo qui sopra.'
  }
  return plan
}
const codeName=(file,i)=>moduleCode(i)+' · '+file.modules[i].q.name

export function shareDialog(api,file,result,save,{ref=-1}={}){
  // Un menu «Uniforma a» per ogni gruppo di moduli collegati che ne ha bisogno.
  const ctx={...result,file},groups=shareGroups(file).filter(g=>g.keys.length)
  const refs=groups.map(g=>g.modules.includes(ref)?ref:g.modules[0])
  let plan,adjust=true
  const form=toolDialog(api,shareName,'ixUnify',
    notice('I moduli restano distinti e modificabili: condividono il pannello a contatto. Vale per tutti i contatti insieme. Lo spessore recuperato si divide fra i vani, i bordi esterni restano fermi.')+
    groups.map((g,k)=>choose(k?'ref'+k:'ref',groups.length>1?'Uniforma '+g.modules.map(moduleCode).join(', ')+' a':'Uniforma a',refs[k],[...g.modules.map(i=>[i,codeName(file,i)]),[-1,'Non uniformare']])).join('')+
    check('adjust','Adatta le cave delle schiene se interferiscono con le mortase',true)+
    '<div data-preview aria-live="polite"></div>'+bar(cancel()+applyButton(shareName)),(cmd,el)=>{
      if(cmd==='cancel'){api.close();return}
      if(cmd==='change'){if(el.name.startsWith('ref'))refs[+el.name.slice(3)]=+el.value;else adjust=el.checked;draw();return}
      if(cmd==='save'&&plan){save(plan.file,plan.message);api.close()}
    })
  function draw(){
    plan=live(form,()=>{
      const next=sharePlan(file,ctx,{adjust,ref:refs}),r=next.result
      return {plan:r.conflicts.length?null:next,html:sides(result,r,'pezzi')+
        notice(dims(r.view.w,r.view.h,r.view.d)+' · '+r.units.length+' moduli · '+formatCount(r.shared.length,'pannello comune','pannelli comuni'))+
        changed(next.changes)+
        table(['Codice','Pezzo','Taglio A × B × s','Quota sotto'],r.shared.map(o=>[o.id,o.name,dims(o.a,o.b,o.t),fmt(o.xyz[1])]))+
        next.notes.map(t=>notice(t)).join('')+warnings(r)+
        jointsToCheck(r)+
        r.issues.slice(0,2).map(t=>notice(t,true)).join('')+r.model.hardwareIssues.slice(0,2).map(t=>notice(t,true)).join('')+
        notice('Per separare i moduli usa Annulla.')}
    })
  }
  draw()
}
export function fuseDialog(api,file,result,index,save,{other,ref=-1}={}){
  const ctx={...result,file},near=neighbours(file,index),rows=pairs(file)
  const why=i=>rows.find(c=>c.kind==='side'&&c.a===Math.min(index,i)&&c.b===Math.max(index,i))?.fuse||[]
  if(!near.includes(other))other=near.find(i=>stateOf(why(i))!=='no')??near[0]
  const intro=notice('I due moduli diventano uno: un divisorio prende il posto dei due fianchi a contatto. L’ingombro resta uguale e la luce recuperata si divide fra i due vani. Per tenerli distinti usa «'+shareName+'».')
  let plan
  if(!near.length){
    toolDialog(api,fuseName,'ixJoin',intro+notice('Nessun modulo tocca '+moduleCode(index)+' nella stessa fila. Avvicinane uno e porta a zero lo spazio tra loro.',true)+bar(cancel()),()=>api.close())
    return
  }
  function open(){
    const list=why(other),fixable=stateOf(list)==='fix'
    if(fixable&&![index,other].includes(ref))ref=Math.min(index,other)
    const form=toolDialog(api,fuseName,'ixJoin',intro+
      choose('other','Unisci '+moduleCode(index)+' con',other,near.map(i=>[i,codeName(file,i)+(stateOf(why(i))==='fix'?' · da uniformare':why(i).some(o=>o.key==='build')?' · non riesce':why(i).length?' · '+stateText(why(i)):''),stateOf(why(i))==='no']))+
      (fixable?choose('ref','Uniforma a',ref,[index,other].sort((a,b)=>a-b).map(i=>[i,codeName(file,i)])):'')+
      '<div data-preview aria-live="polite"></div>'+bar(cancel()+applyButton(fuseName)),(cmd,el)=>{
        if(cmd==='cancel'){api.close();return}
        if(cmd==='change'){
          if(el.name==='ref'){ref=+el.value;draw()}
          else{other=+el.value;ref=-1;open()}
          return
        }
        if(cmd==='save'&&plan){save(plan.file,plan.index,plan.message);api.close()}
      })
    const draw=()=>{
      plan=live(form,()=>{
        const next=fusePlan(file,ctx,index,other,{ref:fixable?ref:-1}),q=next.unit.q
        return {plan:next,html:sides(result,next.result,'pannelli')+
          notice(dims(q.w,q.h,q.d)+' · '+q.bays.length+' vani · luci '+widthsOf(q).map(fmt).join(' / ')+' mm')+changed(next.changes)+warnings(next.result)+jointsToCheck(next.result)+
          notice('Verifica la nuova ferramenta e la sequenza di taglio. Per separare i due moduli usa Annulla.')}
      })
    }
    draw()
  }
  open()
}
export function integrateDialog(api,file,result,index,save){
  let plan
  const form=toolDialog(api,'Integra senza sospensione','ixIntegrate',
    notice(moduleCode(index)+' smette di essere appeso: diventa un modulo in appoggio su quello sotto, alla stessa quota. La sospensione a parete viene tolta.')+
    '<div data-preview aria-live="polite"></div>'+bar(cancel()+applyButton('Integra senza sospensione')),cmd=>{
      if(cmd==='cancel'){api.close();return}
      if(cmd==='save'&&plan){save(plan.file,index,plan.message);api.close()}
    })
  plan=live(form,()=>{
    const next=integratePlan(file,index)
    return {plan:next,html:sides(result,next.result,'pezzi')+changed(next.changes)+warnings(next.result)+notice('Per riappenderlo usa Annulla.')}
  })
}
